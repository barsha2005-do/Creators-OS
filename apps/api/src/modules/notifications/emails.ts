import type { NotificationType } from "@postroom/shared";
import { and, eq, gt, inArray, isNotNull, isNull, lt } from "drizzle-orm";
import { db } from "../../db/client";
import { notifications, users } from "../../db/schema";
import { env } from "../../env";
import { logger } from "../../lib/logger";
import { sendMail } from "../../lib/mailer";

/** The ones that need an answer or a fix. The rest can wait in the app. */
const EMAILED: NotificationType[] = ["post_failed", "channel_expired", "message", "team"];
/** Time to see it in the app first. */
const GRACE_MS = 2 * 60_000;
/** After an outage, old news is not worth an email. */
const STALE_MS = 24 * 3_600_000;
const BATCH = 50;

export async function sendNotificationEmails(now = Date.now()): Promise<void> {
  // Marked before sending: a crash loses an email rather than sending it twice.
  const waiting = await db
    .update(notifications)
    .set({ emailedAt: new Date(now) })
    .where(
      inArray(
        notifications.id,
        db
          .select({ id: notifications.id })
          .from(notifications)
          .innerJoin(users, eq(users.id, notifications.userId))
          .where(
            and(
              isNull(notifications.emailedAt),
              isNull(notifications.readAt),
              inArray(notifications.type, EMAILED),
              lt(notifications.createdAt, new Date(now - GRACE_MS)),
              gt(notifications.createdAt, new Date(now - STALE_MS)),
              eq(users.emailNotifications, true),
              isNotNull(users.emailVerifiedAt),
            ),
          )
          .limit(BATCH)
          .for("update", { of: notifications, skipLocked: true }),
      ),
    )
    .returning();
  if (waiting.length === 0) return;

  const people = await db
    .select()
    .from(users)
    .where(inArray(users.id, [...new Set(waiting.map(({ userId }) => userId))]));
  for (const { userId, title, body, href } of waiting) {
    const person = people.find(({ id }) => id === userId);
    if (!person) continue;
    await sendMail({
      to: person.email,
      subject: title,
      text: `${title}\n${body}\n\n${env.WEB_ORIGIN}${href}\n\nTurn these emails off in Settings: ${env.WEB_ORIGIN}/settings`,
    }).catch((error: unknown) => logger.error({ err: error }, "Could not send a notification email"));
  }
}
