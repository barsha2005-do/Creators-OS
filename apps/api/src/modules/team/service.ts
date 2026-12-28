import type { InvitationDto, MemberDto, TeamRole, WorkspaceDto } from "@postroom/shared";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { posts, teamMembers, users, type User } from "../../db/schema";
import { env } from "../../env";
import { AppError, conflict, notFound } from "../../lib/errors";
import { logger } from "../../lib/logger";
import { sendMail } from "../../lib/mailer";
import { notify } from "../notifications/service";
import { logActivity } from "./activity";

const MAX_MEMBERS = 50;

export async function listMembers(workspaceId: string, viewer: User): Promise<MemberDto[]> {
  // Names the table itself: Drizzle leaves it out in queries without a join, and "id" would mean the post's.
  const written = sql<number>`(
    select count(*)::int from ${posts} p where p.user_id = ${workspaceId} and p.created_by_id = ${users}.id
  )`;
  const [[owner], members] = await Promise.all([
    db
      .select({ id: users.id, name: users.name, email: users.email, posts: written })
      .from(users)
      .where(eq(users.id, workspaceId)),
    db
      .select({
        id: teamMembers.id,
        userId: teamMembers.userId,
        invitedEmail: teamMembers.email,
        role: teamMembers.role,
        name: users.name,
        email: users.email,
        posts: written,
      })
      .from(teamMembers)
      .leftJoin(users, eq(users.id, teamMembers.userId))
      .where(eq(teamMembers.workspaceId, workspaceId))
      .orderBy(teamMembers.createdAt),
  ]);
  if (!owner) throw notFound("That workspace");
  return [
    { ...owner, role: "owner", joined: true, isYou: owner.id === viewer.id },
    ...members.map(({ userId, invitedEmail, email, ...member }) => ({
      ...member,
      email: email ?? invitedEmail,
      joined: userId !== null,
      isYou: userId === viewer.id,
    })),
  ];
}

export async function inviteMember(workspace: WorkspaceDto, actor: User, email: string, role: TeamRole) {
  const [owner] = await db.select({ email: users.email }).from(users).where(eq(users.id, workspace.id));
  if (owner?.email === email) throw conflict("That is the owner's address", { email: "Already on the team" });

  await db.transaction(async (tx) => {
    // Locking the owner keeps two invitations from both passing the size check.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, workspace.id)).for("update");
    if ((await tx.$count(teamMembers, eq(teamMembers.workspaceId, workspace.id))) >= MAX_MEMBERS) {
      throw conflict(`A team can have up to ${MAX_MEMBERS} people`);
    }
    const [created] = await tx
      .insert(teamMembers)
      .values({ workspaceId: workspace.id, email, role })
      .onConflictDoNothing()
      .returning({ id: teamMembers.id });
    if (!created) throw conflict("That person is already invited", { email: "Already on the team or invited" });
    await logActivity(tx, { workspaceId: workspace.id, actor: actor.name, summary: `invited ${email} as ${role}` });
  });

  // The invitation also waits in the app, so a mail outage must not undo it.
  sendMail({
    to: email,
    subject: `${actor.name} invited you to ${workspace.name} on Postroom`,
    text: `${actor.name} invited you to help with ${workspace.name}'s social posts, as ${role}.\n\nSign in or create an account with this email address, then open the Team page to accept:\n${env.WEB_ORIGIN}/team\n\nIf you were not expecting this, ignore this email.`,
  }).catch((error: unknown) => logger.error({ err: error }, "Could not send an invitation"));
}

async function findMember(workspaceId: string, memberId: string) {
  const [member] = await db
    .select()
    .from(teamMembers)
    .where(and(eq(teamMembers.id, memberId), eq(teamMembers.workspaceId, workspaceId)));
  if (!member) throw notFound("That person");
  return member;
}

export async function changeRole(workspace: WorkspaceDto, actor: User, memberId: string, role: TeamRole) {
  const member = await findMember(workspace.id, memberId);
  await db.transaction(async (tx) => {
    await tx.update(teamMembers).set({ role }).where(eq(teamMembers.id, member.id));
    await logActivity(tx, { workspaceId: workspace.id, actor: actor.name, summary: `made ${member.email} ${role}` });
  });
}

/** Admins can remove anyone; everybody can remove themselves. */
export async function removeMember(workspace: WorkspaceDto, actor: User, memberId: string) {
  const member = await findMember(workspace.id, memberId);
  const isLeaving = member.userId === actor.id;
  if (!isLeaving && workspace.role !== "owner" && workspace.role !== "admin") {
    throw new AppError(403, "not_allowed", "Only admins can remove people");
  }
  await db.transaction(async (tx) => {
    await tx.delete(teamMembers).where(eq(teamMembers.id, member.id));
    await logActivity(tx, {
      workspaceId: workspace.id,
      actor: actor.name,
      summary: isLeaving ? "left the team" : `removed ${member.email}`,
    });
  });
}

/** Only a confirmed address proves that the invitation was meant for this person. */
export async function listInvitations(user: User): Promise<InvitationDto[]> {
  if (!user.emailVerifiedAt) return [];
  return db
    .select({ id: teamMembers.id, workspaceName: users.name, role: teamMembers.role })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.workspaceId))
    .where(and(eq(teamMembers.email, user.email), isNull(teamMembers.userId)));
}

const openInvitation = (user: User, id: string) =>
  and(eq(teamMembers.id, id), eq(teamMembers.email, user.email), isNull(teamMembers.userId));

export async function acceptInvitation(user: User, id: string): Promise<string> {
  if (!user.emailVerifiedAt) throw new AppError(403, "email_unverified", "Confirm your email address first");
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(teamMembers).where(openInvitation(user, id)).for("update");
    if (!existing) throw notFound("That invitation");
    const { workspaceId } = existing;
    // They may already have joined with an earlier address.
    const isMember = await tx.$count(
      teamMembers,
      and(eq(teamMembers.workspaceId, workspaceId), eq(teamMembers.userId, user.id)),
    );
    if (isMember || workspaceId === user.id) throw conflict("You are already on this team");
    await tx.update(teamMembers).set({ userId: user.id }).where(eq(teamMembers.id, id));
    await logActivity(tx, { workspaceId, actor: user.name, summary: "joined the team" });
    await notify(tx, {
      userId: workspaceId,
      type: "team",
      title: `${user.name} joined your team`,
      body: `They can work as ${existing.role}`,
      href: "/team",
    });
    return workspaceId;
  });
}

export async function declineInvitation(user: User, id: string): Promise<void> {
  if (!user.emailVerifiedAt) throw notFound("That invitation");
  const declined = await db.delete(teamMembers).where(openInvitation(user, id)).returning();
  if (declined.length === 0) throw notFound("That invitation");
}
