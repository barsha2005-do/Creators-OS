import { PLATFORMS } from "@postroom/shared";
import { and, eq, inArray, lt, lte } from "drizzle-orm";
import { setTimeout as sleep } from "node:timers/promises";
import { db, type Transaction } from "../db/client";
import { channels, media, postMedia, posts, postTargets, teamMembers, users, type Post, type PostTarget } from "../db/schema";
import { logger } from "../lib/logger";
import { openAccount } from "../modules/channels/accounts";
import { mediaPath } from "../modules/media/service";
import { notify } from "../modules/notifications/service";
import { logActivity } from "../modules/team/activity";
import { getPublisher } from "./lookup";
import { PublishError, type Attachment, type PublisherLookup } from "./publisher";
import { SANDBOX_PREFIX } from "./sandbox";
import { simulateComment } from "./simulate-audience";

const MAX_ATTEMPTS = 3;
/** Covers every attempt, including large uploads and slow video processing. */
const TARGET_TIMEOUT_MS = 12 * 60_000;
/** Longer than any healthy run, so only a crashed one is treated as interrupted. */
const INTERRUPTED_AFTER_MS = 30 * 60_000;

/** SKIP LOCKED lets several servers share the queue without sending twice. */
async function claimDuePosts(limit: number): Promise<Post[]> {
  const now = new Date();
  return db.transaction(async (tx) => {
    const due = await tx
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.status, "scheduled"), lte(posts.scheduledAt, now)))
      .orderBy(posts.scheduledAt)
      .limit(limit)
      .for("update", { skipLocked: true });
    if (due.length === 0) return [];
    return tx
      .update(posts)
      .set({ status: "publishing", claimedAt: now })
      .where(
        inArray(
          posts.id,
          due.map((post) => post.id),
        ),
      )
      .returning();
  });
}

async function publishTarget(post: Post, target: PostTarget, attachments: Attachment[], lookup: PublisherLookup) {
  const [channel] = await db
    .select({ id: channels.id })
    .from(channels)
    .where(and(eq(channels.userId, post.userId), eq(channels.platform, target.platform)));
  if (!channel) throw new PublishError("This account is no longer connected");

  const publisher = lookup(target.platform);
  const signal = AbortSignal.timeout(TARGET_TIMEOUT_MS);
  for (let attempt = 1; ; attempt++) {
    try {
      return await publisher.publish({
        targetId: target.id,
        account: await openAccount(channel.id),
        title: post.title,
        body: post.body,
        community: post.community,
        madeForKids: post.madeForKids,
        media: attachments,
        signal,
      });
    } catch (error) {
      const canRetry = error instanceof PublishError && error.temporary;
      if (!canRetry || attempt === MAX_ATTEMPTS) throw error;
      await sleep(500 * 2 ** attempt);
    }
  }
}

async function runTarget(post: Post, target: PostTarget, attachments: Attachment[], lookup: PublisherLookup) {
  let isSimulated = false;
  try {
    const receipt = await publishTarget(post, target, attachments, lookup);
    isSimulated = receipt.externalId.startsWith(SANDBOX_PREFIX);
    await db
      .update(postTargets)
      .set({ status: "published", publishedAt: new Date(), error: null, ...receipt })
      .where(eq(postTargets.id, target.id));
  } catch (error) {
    logger.error({ err: error, targetId: target.id }, "Publishing failed");
    const reason =
      error instanceof PublishError
        ? error.message
        : `Could not confirm the post. Check ${PLATFORMS[target.platform].name} before retrying.`;
    await db.update(postTargets).set({ status: "failed", error: reason }).where(eq(postTargets.id, target.id));
  }
  if (isSimulated) {
    await simulateComment(post, target).catch((error: unknown) =>
      logger.error({ err: error, targetId: target.id }, "Could not simulate a comment"),
    );
  }
}

/** The workspace owner, plus the teammate who wrote the post while they are still on the team. */
async function findRecipients(tx: Transaction, post: Post): Promise<{ recipients: string[]; author: string }> {
  const [owner] = await tx.select({ name: users.name }).from(users).where(eq(users.id, post.userId));
  const [teammate] = post.createdById
    ? await tx
        .select({ id: users.id, name: users.name })
        .from(teamMembers)
        .innerJoin(users, eq(users.id, teamMembers.userId))
        .where(and(eq(teamMembers.workspaceId, post.userId), eq(teamMembers.userId, post.createdById)))
    : [];
  return {
    recipients: teammate ? [post.userId, teammate.id] : [post.userId],
    author: teammate?.name ?? owner?.name ?? "Postroom",
  };
}

/** Settles the post's status from its targets and tells the creator. */
async function finishPost(post: Post): Promise<void> {
  await db.transaction(async (tx) => {
    const targets = await tx.select().from(postTargets).where(eq(postTargets.postId, post.id));
    const names = (status: PostTarget["status"]) =>
      targets
        .filter((target) => target.status === status)
        .map((target) => PLATFORMS[target.platform].name)
        .join(", ");
    const published = names("published");
    const failed = names("failed");

    const status = !failed ? "published" : published ? "partially_published" : "failed";
    // The status check keeps two workers from both finishing an interrupted post.
    const finished = await tx
      .update(posts)
      .set({ status, claimedAt: null })
      .where(and(eq(posts.id, post.id), eq(posts.status, "publishing")))
      .returning({ id: posts.id });
    if (finished.length === 0) return;

    const label = post.title || post.body.slice(0, 80) || "Untitled post";
    const { recipients, author } = await findRecipients(tx, post);
    for (const userId of recipients) {
      await notify(tx, {
        userId,
        type: failed ? "post_failed" : "post_published",
        platform: targets.length === 1 ? targets[0]!.platform : null,
        title: failed ? `Did not post to ${failed}` : `Posted to ${published}`,
        body: label,
        href: `/posts/${post.id}`,
      });
    }
    if (published) {
      await logActivity(tx, { workspaceId: post.userId, actor: author, summary: `published a post to ${published}` });
    }
  });
}

async function publishPost(post: Post, lookup: PublisherLookup): Promise<void> {
  const [targets, files] = await Promise.all([
    db
      .select()
      .from(postTargets)
      .where(and(eq(postTargets.postId, post.id), eq(postTargets.status, "pending"))),
    db
      .select({ media })
      .from(postMedia)
      .innerJoin(media, eq(media.id, postMedia.mediaId))
      .where(eq(postMedia.postId, post.id))
      .orderBy(postMedia.position),
  ]);
  const attachments = files.map(({ media: file }) => ({
    id: file.id,
    path: mediaPath(file),
    mimeType: file.mimeType,
    kind: file.kind,
  }));
  await Promise.all(targets.map((target) => runTarget(post, target, attachments, lookup)));
  await finishPost(post);
}

/**
 * A crash mid-publish leaves no record of whether the platform got the post.
 * Fail it visibly instead of retrying, which could post twice.
 */
async function failInterruptedPosts(): Promise<void> {
  const stale = await db
    .select()
    .from(posts)
    .where(and(eq(posts.status, "publishing"), lt(posts.claimedAt, new Date(Date.now() - INTERRUPTED_AFTER_MS))));
  for (const post of stale) {
    await db
      .update(postTargets)
      .set({ status: "failed", error: "Interrupted while posting. Check the platform before retrying." })
      .where(and(eq(postTargets.postId, post.id), eq(postTargets.status, "pending")));
    await finishPost(post);
  }
}

/** Claims up to `limit` due posts and returns their runs without waiting for them. */
export async function startDuePosts(limit: number, lookup: PublisherLookup = getPublisher): Promise<Promise<void>[]> {
  await failInterruptedPosts();
  const due = await claimDuePosts(limit);
  return due.map((post) => publishPost(post, lookup));
}
