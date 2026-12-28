import type { listNotificationsSchema, NotificationDto, UnreadCountsDto } from "@postroom/shared";
import { and, count, desc, eq, isNull, ne, or } from "drizzle-orm";
import type { z } from "zod";
import { db, type Executor } from "../../db/client";
import { audienceMessages, audienceThreads, conversations, messages, notifications } from "../../db/schema";

type NewNotification = Pick<
  typeof notifications.$inferInsert,
  "userId" | "type" | "platform" | "title" | "body" | "href"
>;

export async function notify(executor: Executor, notification: NewNotification): Promise<void> {
  await executor.insert(notifications).values(notification);
}

/** Replaces an unread notification about the same thing instead of piling up. */
export async function notifyOnce(executor: Executor, notification: NewNotification): Promise<void> {
  const refreshed = await executor
    .update(notifications)
    .set({ ...notification, createdAt: new Date() })
    .where(
      and(
        eq(notifications.userId, notification.userId),
        eq(notifications.href, notification.href),
        isNull(notifications.readAt),
      ),
    )
    .returning({ id: notifications.id });
  if (refreshed.length === 0) await notify(executor, notification);
}

export async function listNotifications(
  userId: string,
  { unread, limit, offset }: z.output<typeof listNotificationsSchema>,
): Promise<NotificationDto[]> {
  const rows = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, userId), unread ? isNull(notifications.readAt) : undefined))
    .orderBy(desc(notifications.createdAt))
    .limit(limit)
    .offset(offset);
  return rows.map(({ id, type, platform, title, body, href, readAt, createdAt }) => ({
    id,
    type,
    platform,
    title,
    body,
    href,
    read: readAt !== null,
    createdAt: createdAt.toISOString(),
  }));
}

/** Marks everything read, or only what points at one page. */
export async function markRead(userId: string, href?: string): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.userId, userId),
        isNull(notifications.readAt),
        href ? eq(notifications.href, href) : undefined,
      ),
    );
}

export async function getUnreadCounts(userId: string, workspaceId?: string): Promise<UnreadCountsDto> {
  const [[unreadNotifications], [unreadMessages], [unreadAudience]] = await Promise.all([
    db
      .select({ total: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt))),
    db
      .select({ total: count() })
      .from(messages)
      .innerJoin(conversations, eq(conversations.id, messages.conversationId))
      .where(
        and(
          or(eq(conversations.userAId, userId), eq(conversations.userBId, userId)),
          ne(messages.senderId, userId),
          isNull(messages.readAt),
        ),
      ),
    workspaceId
      ? db
          .select({ total: count() })
          .from(audienceMessages)
          .innerJoin(audienceThreads, eq(audienceThreads.id, audienceMessages.threadId))
          .where(
            and(
              eq(audienceThreads.userId, workspaceId),
              eq(audienceMessages.received, true),
              isNull(audienceMessages.readAt),
            ),
          )
      : [],
  ]);
  return {
    notifications: unreadNotifications!.total,
    messages: unreadMessages!.total + (unreadAudience?.total ?? 0),
  };
}
