import type { WorkspaceDto } from "@postroom/shared";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/client";
import { sessions, teamMembers, users, type User } from "../../db/schema";
import { notFound } from "../../lib/errors";
import { hashToken } from "../auth/tokens";

/** Every workspace the person can open, their own first. */
export async function listWorkspaces(user: User): Promise<WorkspaceDto[]> {
  const joined = await db
    .select({ id: users.id, name: users.name, role: teamMembers.role })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.workspaceId))
    .where(eq(teamMembers.userId, user.id))
    .orderBy(users.name);
  return user.role === "creator" ? [{ id: user.id, name: user.name, role: "owner" }, ...joined] : joined;
}

/**
 * The workspace to act in: the one last switched to while the person still
 * belongs to it, otherwise their first.
 */
export function pickWorkspace(workspaces: WorkspaceDto[], chosenId: string | null): WorkspaceDto | null {
  return workspaces.find(({ id }) => id === chosenId) ?? workspaces[0] ?? null;
}

export async function switchWorkspace(user: User, sessionToken: string, workspaceId: string): Promise<void> {
  const allowed = (await listWorkspaces(user)).some(({ id }) => id === workspaceId);
  if (!allowed) throw notFound("That workspace");
  await db
    .update(sessions)
    .set({ workspaceId })
    .where(and(eq(sessions.tokenHash, hashToken(sessionToken)), eq(sessions.userId, user.id)));
}
