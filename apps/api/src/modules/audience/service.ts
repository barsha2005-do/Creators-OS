import type { AudienceThreadDto, MessageDto, PlatformId, WorkspaceDto } from "@postroom/shared";
import { PLATFORMS } from "@postroom/shared";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { audienceMessages, audienceThreads, type User } from "../../db/schema";
import { isLive } from "../../env";
import { AppError, notFound } from "../../lib/errors";
import { markRead, notifyOnce } from "../notifications/service";
import { logActivity } from "../team/activity";

const MESSAGE_LIMIT = 200;
const PREVIEW_LENGTH = 140;

const threadHref = (threadId: string) => `/inbox/audience/${threadId}`;

export async function listThreads(workspaceId: string): Promise<AudienceThreadDto[]> {
  const latest = db
    .select({ body: audienceMessages.body })
    .from(audienceMessages)
    .where(eq(audienceMessages.threadId, audienceThreads.id))
    .orderBy(desc(audienceMessages.createdAt))
    .limit(1)
    .as("latest");
  const rows = await db
    .select({
      id: audienceThreads.id,
      platform: audienceThreads.platform,
      contact: { name: audienceThreads.contactName, handle: audienceThreads.contactHandle },
      lastMessage: latest.body,
      lastMessageAt: audienceThreads.lastMessageAt,
      unread: sql<number>`(
        select count(*)::int from ${audienceMessages} m
        where m.thread_id = ${audienceThreads.id} and m.received and m.read_at is null
      )`,
    })
    .from(audienceThreads)
    .innerJoinLateral(latest, sql`true`)
    .where(eq(audienceThreads.userId, workspaceId))
    .orderBy(desc(audienceThreads.lastMessageAt))
    .limit(100);
  return rows.map((row) => ({
    ...row,
    lastMessage: row.lastMessage.slice(0, PREVIEW_LENGTH),
    lastMessageAt: row.lastMessageAt.toISOString(),
  }));
}

async function findThread(workspaceId: string, threadId: string) {
  const [thread] = await db
    .select()
    .from(audienceThreads)
    .where(and(eq(audienceThreads.id, threadId), eq(audienceThreads.userId, workspaceId)));
  if (!thread) throw notFound("That conversation");
  return thread;
}

export async function listThreadMessages(workspaceId: string, threadId: string): Promise<MessageDto[]> {
  await findThread(workspaceId, threadId);
  const rows = await db
    .select()
    .from(audienceMessages)
    .where(eq(audienceMessages.threadId, threadId))
    .orderBy(desc(audienceMessages.createdAt))
    .limit(MESSAGE_LIMIT);
  return rows.reverse().map(({ id, body, received, createdAt }) => ({
    id,
    body,
    mine: !received,
    createdAt: createdAt.toISOString(),
  }));
}

export async function replyToThread(workspace: WorkspaceDto, author: User, threadId: string, body: string) {
  const thread = await findThread(workspace.id, threadId);
  const { name } = PLATFORMS[thread.platform];
  // These threads are practice data. Saving a reply in live mode would look like it was sent.
  if (isLive()) throw new AppError(409, "not_supported", `Postroom cannot send replies to ${name} yet`);
  await db.transaction(async (tx) => {
    await tx.insert(audienceMessages).values({ threadId, received: false, body });
    await tx.update(audienceThreads).set({ lastMessageAt: new Date() }).where(eq(audienceThreads.id, threadId));
    await logActivity(tx, {
      workspaceId: workspace.id,
      actor: author.name,
      summary: `replied to ${thread.contactName} on ${name}`,
    });
  });
}

export async function markThreadRead(workspaceId: string, threadId: string): Promise<void> {
  await findThread(workspaceId, threadId);
  await db
    .update(audienceMessages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(audienceMessages.threadId, threadId),
        eq(audienceMessages.received, true),
        isNull(audienceMessages.readAt),
      ),
    );
  await markRead(workspaceId, threadHref(threadId));
}

export interface Incoming {
  workspaceId: string;
  platform: PlatformId;
  contact: { name: string; handle: string };
  body: string;
  receivedAt?: Date;
}

/** Records something a follower wrote and tells the workspace owner. */
export async function receive({ workspaceId, platform, contact, body, receivedAt = new Date() }: Incoming) {
  await db.transaction(async (tx) => {
    const [thread] = await tx
      .insert(audienceThreads)
      .values({
        userId: workspaceId,
        platform,
        contactName: contact.name,
        contactHandle: contact.handle,
        lastMessageAt: receivedAt,
      })
      .onConflictDoUpdate({
        target: [audienceThreads.userId, audienceThreads.platform, audienceThreads.contactHandle],
        set: { lastMessageAt: receivedAt },
      })
      .returning({ id: audienceThreads.id });
    await tx.insert(audienceMessages).values({ threadId: thread!.id, received: true, body, createdAt: receivedAt });
    await notifyOnce(tx, {
      userId: workspaceId,
      type: "comment",
      platform,
      title: `${contact.name} commented`,
      body: body.slice(0, PREVIEW_LENGTH),
      href: threadHref(thread!.id),
    });
  });
}
