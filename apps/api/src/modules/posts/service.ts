import {
  findPlatformIssues,
  PLATFORMS,
  POST_STATUSES,
  type listPostsSchema,
  type PostCountsDto,
  type PostDto,
  type PostStatus,
  type SavePostData,
} from "@postroom/shared";
import { and, count, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { z } from "zod";
import { db, type Transaction } from "../../db/client";
import { channels, postMedia, posts, postTargets, type Media, type Post, type PostTarget, type User } from "../../db/schema";
import { conflict, invalid, notFound } from "../../lib/errors";
import { isUsable } from "../channels/service";
import { logActivity, platformNames } from "../team/activity";
import { findAllMedia, toMediaDto } from "../media/service";

/** How far in the past a time may be and still mean "now". */
const CLOCK_SLACK_MS = 60_000;
/** Statuses where nothing has gone out yet, so the post may still change. */
const CHANGEABLE: readonly PostStatus[] = ["draft", "scheduled", "failed"];

type PostWithRelations = Post & { targets: PostTarget[]; attachments: { media: Media }[] };

const toPostDto = (post: PostWithRelations): PostDto => ({
  id: post.id,
  title: post.title,
  body: post.body,
  community: post.community,
  status: post.status,
  scheduledAt: post.scheduledAt?.toISOString() ?? null,
  updatedAt: post.updatedAt.toISOString(),
  media: post.attachments.map(({ media }) => toMediaDto(media)),
  madeForKids: post.madeForKids,
  targets: post.targets.map(({ platform, status, error, url }) => ({ platform, status, error, url })),
});

const withRelations = {
  attachments: { with: { media: true }, orderBy: postMedia.position },
  targets: { orderBy: postTargets.platform },
} as const;

export async function listPosts(
  userId: string,
  { status, from, to, limit, offset }: z.output<typeof listPostsSchema>,
): Promise<PostDto[]> {
  const rows = await db.query.posts.findMany({
    where: and(
      eq(posts.userId, userId),
      status && eq(posts.status, status),
      from ? gte(posts.scheduledAt, new Date(from)) : undefined,
      to ? lt(posts.scheduledAt, new Date(to)) : undefined,
    ),
    // Soonest first for the queue, newest first for everything else.
    orderBy: status === "scheduled" || from ? posts.scheduledAt : sql`coalesce(${posts.scheduledAt}, ${posts.updatedAt}) desc`,
    with: withRelations,
    limit,
    offset,
  });
  return rows.map(toPostDto);
}

export async function countPosts(userId: string): Promise<PostCountsDto> {
  const rows = await db
    .select({ status: posts.status, total: count() })
    .from(posts)
    .where(eq(posts.userId, userId))
    .groupBy(posts.status);
  const totals = new Map(rows.map(({ status, total }) => [status, total]));
  return Object.fromEntries(POST_STATUSES.map((status) => [status, totals.get(status) ?? 0])) as PostCountsDto;
}

export async function getPost(userId: string, postId: string): Promise<PostDto> {
  const row = await db.query.posts.findFirst({
    where: and(eq(posts.id, postId), eq(posts.userId, userId)),
    with: withRelations,
  });
  if (!row) throw notFound("That post");
  return toPostDto(row);
}

/** Checks everything that would make the post fail once its time comes. */
async function assertCanSchedule(userId: string, input: SavePostData, scheduledAt: Date, media: Media[]) {
  if (scheduledAt.getTime() < Date.now() - CLOCK_SLACK_MS) {
    throw invalid("That time has passed", { scheduledAt: "Pick a time in the future" });
  }
  if (input.platforms.length === 0) {
    throw invalid("Choose where to post", { platforms: "Choose at least one platform" });
  }

  const connected = await db
    .select()
    .from(channels)
    .where(and(eq(channels.userId, userId), inArray(channels.platform, input.platforms)));
  const connectedIds = new Set(connected.filter(isUsable).map((channel) => channel.platform));

  const fields: Record<string, string> = {};
  for (const platform of input.platforms) {
    const issues = connectedIds.has(platform)
      ? findPlatformIssues(platform, { ...input, media })
      : [`Connect ${PLATFORMS[platform].name} first`];
    if (issues.length > 0) fields[`platforms.${platform}`] = issues.join(". ");
  }
  if (Object.keys(fields).length > 0) throw invalid("Some platforms cannot take this post yet", fields);
}

/** Locks the row, so an edit and the publisher cannot act on it together. */
async function lockPost(tx: Transaction, userId: string, postId: string): Promise<Post> {
  const [post] = await tx
    .select()
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.userId, userId)))
    .for("update");
  if (!post) throw notFound("That post");
  return post;
}

function assertChangeable(post: Post) {
  if (!CHANGEABLE.includes(post.status)) throw conflict("This post is already going out, so it can no longer change");
}

export async function savePost(
  userId: string,
  author: User,
  input: SavePostData,
  existingId?: string,
): Promise<PostDto> {
  const attached = await findAllMedia(userId, input.mediaIds);
  const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
  if (scheduledAt) await assertCanSchedule(userId, input, scheduledAt, attached);

  const values = {
    title: input.title,
    body: input.body,
    community: input.community,
    madeForKids: input.madeForKids,
    status: scheduledAt ? ("scheduled" as const) : ("draft" as const),
    scheduledAt,
  };

  const postId = await db.transaction(async (tx) => {
    let id = existingId;
    if (id) {
      assertChangeable(await lockPost(tx, userId, id));
      await tx.update(posts).set(values).where(eq(posts.id, id));
      await tx.delete(postTargets).where(eq(postTargets.postId, id));
      await tx.delete(postMedia).where(eq(postMedia.postId, id));
    } else {
      const [created] = await tx
        .insert(posts)
        .values({ ...values, userId, createdById: author.id })
        .returning({ id: posts.id });
      id = created!.id;
    }
    const savedId = id;
    if (input.platforms.length > 0) {
      await tx.insert(postTargets).values(input.platforms.map((platform) => ({ postId: savedId, platform })));
    }
    if (attached.length > 0) {
      await tx
        .insert(postMedia)
        .values(attached.map(({ id: mediaId }, position) => ({ postId: savedId, mediaId, position })));
    }
    await logActivity(tx, {
      workspaceId: userId,
      actor: author.name,
      summary: scheduledAt
        ? `scheduled a post to ${platformNames(input.platforms)}`
        : existingId
          ? "edited a draft"
          : "created a draft",
    });
    return savedId;
  });
  return getPost(userId, postId);
}

export async function deletePost(userId: string, actor: User, postId: string): Promise<void> {
  await db.transaction(async (tx) => {
    assertChangeable(await lockPost(tx, userId, postId));
    await tx.delete(posts).where(eq(posts.id, postId));
    await logActivity(tx, { workspaceId: userId, actor: actor.name, summary: "deleted a post" });
  });
}

/** Queues only the platforms that failed; the ones that worked are left alone. */
export async function retryFailedTargets(userId: string, postId: string): Promise<PostDto> {
  await db.transaction(async (tx) => {
    const post = await lockPost(tx, userId, postId);
    if (post.status !== "failed" && post.status !== "partially_published") {
      throw conflict("This post has nothing to retry");
    }
    await tx
      .update(postTargets)
      .set({ status: "pending", error: null })
      .where(and(eq(postTargets.postId, postId), eq(postTargets.status, "failed")));
    await tx.update(posts).set({ status: "scheduled", scheduledAt: new Date() }).where(eq(posts.id, postId));
  });
  return getPost(userId, postId);
}
