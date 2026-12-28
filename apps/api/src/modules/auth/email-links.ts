import type { UserDto } from "@postroom/shared";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { db } from "../../db/client";
import { emailTokens, sessions, users, type User } from "../../db/schema";
import { env } from "../../env";
import { AppError } from "../../lib/errors";
import { logger } from "../../lib/logger";
import { sendMail, type Mail } from "../../lib/mailer";
import { hashPassword } from "../../lib/password";
import { createToken, hashToken } from "./tokens";

type Purpose = (typeof emailTokens.$inferSelect)["purpose"];

const LIFETIME_MS: Record<Purpose, number> = { verify_email: 24 * 3_600_000, reset_password: 3_600_000 };

function compose(purpose: Purpose, user: User, token: string): Mail {
  // The token sits after "#", which browsers never send to servers or in referrers.
  if (purpose === "verify_email") {
    return {
      to: user.email,
      subject: "Confirm your email for Postroom",
      text: `Hello ${user.name},\n\nConfirm this email address:\n${env.WEB_ORIGIN}/verify-email#${token}\n\nThe link works for 24 hours. If you did not create a Postroom account, ignore this email.`,
    };
  }
  return {
    to: user.email,
    subject: "Reset your Postroom password",
    text: `Hello ${user.name},\n\nChoose a new password:\n${env.WEB_ORIGIN}/reset-password#${token}\n\nThe link works for one hour. If you did not ask for this, ignore this email and your password stays the same.`,
  };
}

/** Sends a fresh link and retires any earlier one for the same purpose. */
async function sendLink(user: User, purpose: Purpose): Promise<void> {
  const token = createToken();
  await db.transaction(async (tx) => {
    await tx.delete(emailTokens).where(and(eq(emailTokens.userId, user.id), eq(emailTokens.purpose, purpose)));
    await tx.insert(emailTokens).values({
      tokenHash: hashToken(token),
      userId: user.id,
      purpose,
      expiresAt: new Date(Date.now() + LIFETIME_MS[purpose]),
    });
  });
  await sendMail(compose(purpose, user, token));
}

const usedLink = () =>
  new AppError(410, "link_expired", "This link has expired or was already used. Ask for a new one.");

export async function sendVerification(user: User): Promise<void> {
  if (!user.emailVerifiedAt) await sendLink(user, "verify_email");
}

/** Sign-up must not fail because of the mail server; the person can ask for another. */
export function sendVerificationInBackground(user: User): void {
  sendVerification(user).catch((error: unknown) => logger.error({ err: error }, "Could not send verification email"));
}

export async function verifyEmail(token: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [link] = await tx
      .delete(emailTokens)
      .where(
        and(
          eq(emailTokens.tokenHash, hashToken(token)),
          eq(emailTokens.purpose, "verify_email"),
          gt(emailTokens.expiresAt, new Date()),
        ),
      )
      .returning();
    if (!link) throw usedLink();
    await tx
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(and(eq(users.id, link.userId), isNull(users.emailVerifiedAt)));
  });
}

/** Runs in the background so the reply does not reveal whether the account exists. */
export function requestPasswordReset(email: UserDto["email"]): void {
  const run = async () => {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    if (user) await sendLink(user, "reset_password");
  };
  run().catch((error: unknown) => logger.error({ err: error }, "Could not send password reset email"));
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  await db.transaction(async (tx) => {
    const [link] = await tx
      .delete(emailTokens)
      .where(
        and(
          eq(emailTokens.tokenHash, hashToken(token)),
          eq(emailTokens.purpose, "reset_password"),
          gt(emailTokens.expiresAt, new Date()),
        ),
      )
      .returning();
    if (!link) throw usedLink();
    const [user] = await tx.select().from(users).where(eq(users.id, link.userId));
    await tx
      .update(users)
      // Opening the link also proves the address is theirs.
      .set({ passwordHash, emailVerifiedAt: user?.emailVerifiedAt ?? new Date() })
      .where(eq(users.id, link.userId));
    // Whoever knew the old password is signed out everywhere.
    await tx.delete(sessions).where(eq(sessions.userId, link.userId));
  });
}

export async function removeExpiredLinks(): Promise<void> {
  await db.delete(emailTokens).where(lt(emailTokens.expiresAt, new Date()));
}
