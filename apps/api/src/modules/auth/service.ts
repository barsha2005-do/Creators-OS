import { randomBytes } from "node:crypto";
import type { loginSchema, registerSchema, updateProfileSchema, UserDto } from "@postroom/shared";
import { and, eq, gt, lt, or } from "drizzle-orm";
import type { z } from "zod";
import { db } from "../../db/client";
import { emailTokens, sessions, users, type User } from "../../db/schema";
import { AppError, conflict, invalid } from "../../lib/errors";
import { hashPassword, verifyPassword } from "../../lib/password";
import { createToken, hashToken } from "./tokens";

const SESSION_DAYS = 30;

export const toUserDto = ({ id, name, handle, email, role, emailVerifiedAt, emailNotifications }: User): UserDto => ({
  id,
  name,
  handle,
  email,
  role,
  emailVerified: emailVerifiedAt !== null,
  emailNotifications,
});

export async function register(input: z.output<typeof registerSchema>): Promise<User> {
  const { password, ...profile } = input;
  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(users)
    .values({ ...profile, passwordHash })
    .onConflictDoNothing()
    .returning();
  if (user) return user;

  const [taken] = await db
    .select({ email: users.email })
    .from(users)
    .where(or(eq(users.email, input.email), eq(users.handle, input.handle)));
  throw taken?.email === input.email
    ? conflict("An account with this email already exists", { email: "Already registered. Sign in instead." })
    : conflict("That handle is taken", { handle: "Taken. Try another." });
}

// Verified when the email is unknown, so both cases take equally long.
const decoyHash = hashPassword(randomBytes(16).toString("hex"));

export async function login(input: z.output<typeof loginSchema>): Promise<User> {
  const [user] = await db.select().from(users).where(eq(users.email, input.email));
  const matches = await verifyPassword(input.password, user?.passwordHash ?? (await decoyHash));
  if (!user || !matches) throw new AppError(401, "bad_login", "That email and password do not match");
  return user;
}

/** Changing the email takes the password, since whoever holds the address can reset it. */
export async function updateProfile(user: User, input: z.output<typeof updateProfileSchema>): Promise<User> {
  const { name, email, currentPassword } = input;
  const emailChanged = email !== user.email;
  if (emailChanged && !(await verifyPassword(currentPassword ?? "", user.passwordHash))) {
    throw invalid("Enter your current password to change your email", { currentPassword: "That is not your password" });
  }
  return db.transaction(async (tx) => {
    const [taken] = emailChanged ? await tx.select().from(users).where(eq(users.email, email)) : [];
    if (taken) throw conflict("That email is already in use", { email: "Used by another account" });
    // Links already sent to the old address must stop working.
    if (emailChanged) await tx.delete(emailTokens).where(eq(emailTokens.userId, user.id));
    const [updated] = await tx
      .update(users)
      .set({ name, email, ...(emailChanged && { emailVerifiedAt: null }) })
      .where(eq(users.id, user.id))
      .returning();
    return updated!;
  });
}

export async function updatePreferences(userId: string, emailNotifications: boolean): Promise<void> {
  await db.update(users).set({ emailNotifications }).where(eq(users.id, userId));
}

export async function createSession(userId: string) {
  const token = createToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())));
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

export async function findSession(token: string): Promise<{ user: User; workspaceId: string | null } | null> {
  const [row] = await db
    .select({ user: users, workspaceId: sessions.workspaceId })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return row ?? null;
}

export const deleteSession = (token: string) => db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
