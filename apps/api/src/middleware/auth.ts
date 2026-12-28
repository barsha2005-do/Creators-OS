import type { WorkspaceDto, WorkspaceRole } from "@postroom/shared";
import type { Request, RequestHandler } from "express";
import type { User } from "../db/schema";
import { env } from "../env";
import { AppError } from "../lib/errors";
import { readSessionToken } from "../modules/auth/session-cookie";
import { findSession } from "../modules/auth/service";
import { listWorkspaces, pickWorkspace } from "../modules/team/workspaces";

declare global {
  // Express only exposes its request type for extension through this namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
      workspaces?: WorkspaceDto[];
      workspace?: WorkspaceDto | null;
    }
  }
}

export const requireUser: RequestHandler = async (req, _res, next) => {
  const token = readSessionToken(req);
  const session = token ? await findSession(token) : null;
  if (!session) throw new AppError(401, "signed_out", "Sign in to continue");
  req.user = session.user;
  req.workspaces = await listWorkspaces(session.user);
  req.workspace = pickWorkspace(req.workspaces, session.workspaceId);
  next();
};

export const requireWorkspace: RequestHandler = (req, _res, next) => {
  if (!req.workspace) {
    throw new AppError(403, "no_workspace", "Only creators and their teams can do this");
  }
  next();
};

const RANK: Record<WorkspaceRole, number> = { viewer: 0, editor: 1, admin: 2, owner: 3 };

export const hasRole = (workspace: WorkspaceDto, role: WorkspaceRole) => RANK[workspace.role] >= RANK[role];

export const requireRole =
  (role: WorkspaceRole): RequestHandler =>
  (req, _res, next) => {
    if (!hasRole(currentWorkspace(req), role)) {
      throw new AppError(403, "not_allowed", `Your role on this team does not allow this. Ask for ${role} access.`);
    }
    next();
  };

/** Everyone in the workspace may look; changing things takes at least this role. */
export const requireRoleToWrite = (role: WorkspaceRole): RequestHandler => {
  const check = requireRole(role);
  return (req, res, next) => (SAFE_METHODS.has(req.method) ? next() : check(req, res, next));
};

/** Keeps throwaway sign-ups from messaging people. */
export const requireVerifiedEmail: RequestHandler = (req, _res, next) => {
  if (!currentUser(req).emailVerifiedAt) {
    throw new AppError(403, "email_unverified", "Confirm your email address before sending messages");
  }
  next();
};

export function currentUser(req: Request): User {
  if (!req.user) throw new Error("currentUser used on a route without requireUser");
  return req.user;
}

export function currentWorkspace(req: Request): WorkspaceDto {
  if (!req.workspace) throw new Error("currentWorkspace used on a route without requireWorkspace");
  return req.workspace;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Blocks cross-site writes. Backs up the SameSite cookie. */
export const requireSameOrigin: RequestHandler = (req, _res, next) => {
  if (!SAFE_METHODS.has(req.method) && req.get("origin") !== env.WEB_ORIGIN) {
    throw new AppError(403, "bad_origin", "This request came from an unexpected site");
  }
  next();
};
