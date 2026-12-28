import {
  forgotPasswordSchema,
  loginSchema,
  preferencesSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
  type SessionDto,
  type WorkspaceDto,
} from "@postroom/shared";
import { Router, type Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import type { User } from "../../db/schema";
import { env } from "../../env";
import { AppError } from "../../lib/errors";
import { listWorkspaces, pickWorkspace } from "../team/workspaces";
import { currentUser, requireUser } from "../../middleware/auth";
import * as emailLinks from "./email-links";
import * as auth from "./service";
import { clearSessionCookie, readSessionToken, setSessionCookie } from "./session-cookie";

const attemptLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  // Keyed by address and email, so one person cannot lock out another.
  keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? "")}:${String(req.body?.email ?? "").toLowerCase()}`,
  handler: () => {
    throw new AppError(429, "too_many_attempts", "Too many attempts. Try again in 15 minutes.");
  },
});

/** Guards the password check behind an email change. */
const profileLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  keyGenerator: (req) => currentUser(req).id,
  handler: () => {
    throw new AppError(429, "too_many_attempts", "Too many attempts. Try again in 15 minutes.");
  },
});

/** Counts every request, since each one can send an email. */
const emailLimit = rateLimit({
  windowMs: 60 * 60_000,
  limit: 5,
  keyGenerator: (req) =>
    `${ipKeyGenerator(req.ip ?? "")}:${String(req.body?.email ?? req.user?.id ?? "").toLowerCase()}`,
  handler: () => {
    throw new AppError(429, "too_many_emails", "Too many emails sent. Check your inbox, or try again in an hour.");
  },
});

const toSessionDto = (user: User, workspaces: WorkspaceDto[], workspace: WorkspaceDto | null): SessionDto => ({
  user: auth.toUserDto(user),
  publishingMode: env.PUBLISHING_MODE,
  workspace,
  workspaces,
  aiEnabled: env.ANTHROPIC_API_KEY !== undefined,
});

async function startSession(res: Response, user: User): Promise<SessionDto> {
  const { token, expiresAt } = await auth.createSession(user.id);
  setSessionCookie(res, token, expiresAt);
  const workspaces = await listWorkspaces(user);
  return toSessionDto(user, workspaces, pickWorkspace(workspaces, null));
}

export const authRoutes = Router()
  .post("/register", attemptLimit, async (req, res) => {
    const user = await auth.register(registerSchema.parse(req.body));
    emailLinks.sendVerificationInBackground(user);
    res.status(201).json(await startSession(res, user));
  })
  .post("/login", attemptLimit, async (req, res) => {
    const user = await auth.login(loginSchema.parse(req.body));
    res.json(await startSession(res, user));
  })
  .post("/logout", async (req, res) => {
    const token = readSessionToken(req);
    if (token) await auth.deleteSession(token);
    clearSessionCookie(res);
    res.status(204).end();
  })
  .post("/verify-email", async (req, res) => {
    await emailLinks.verifyEmail(verifyEmailSchema.parse(req.body).token);
    res.status(204).end();
  })
  .post("/verify-email/resend", requireUser, emailLimit, async (req, res) => {
    await emailLinks.sendVerification(currentUser(req));
    res.status(204).end();
  })
  .post("/forgot-password", emailLimit, (req, res) => {
    emailLinks.requestPasswordReset(forgotPasswordSchema.parse(req.body).email);
    res.status(204).end();
  })
  .post("/reset-password", async (req, res) => {
    const { token, password } = resetPasswordSchema.parse(req.body);
    await emailLinks.resetPassword(token, password);
    clearSessionCookie(res);
    res.status(204).end();
  })
  .get("/me", requireUser, (req, res) => {
    res.json(toSessionDto(currentUser(req), req.workspaces ?? [], req.workspace ?? null));
  })
  .put("/me", requireUser, profileLimit, async (req, res) => {
    const before = currentUser(req);
    const user = await auth.updateProfile(before, updateProfileSchema.parse(req.body));
    if (user.email !== before.email) emailLinks.sendVerificationInBackground(user);
    res.json(auth.toUserDto(user));
  })
  .put("/preferences", requireUser, async (req, res) => {
    const { emailNotifications } = preferencesSchema.parse(req.body);
    await auth.updatePreferences(currentUser(req).id, emailNotifications);
    res.status(204).end();
  });
