import type { InvitationDto, MemberDto, SessionDto, TeamRole } from "@postroom/shared";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../src/db/client";
import { users } from "../src/db/schema";
import { startDuePosts } from "../src/publishing/publish-due-posts";
import { connect, now, resetDatabase, signUp, type Agent } from "./helpers";

vi.mock("../src/lib/mailer", () => ({ sendMail: vi.fn(async () => {}) }));

let owner: Agent;
beforeEach(async () => {
  await resetDatabase();
  owner = await signUp("maya");
  await connect(owner, "x");
});

const session = async (agent: Agent) => (await agent.get("/api/auth/me").expect(200)).body as SessionDto;
const invitations = async (agent: Agent) => (await agent.get("/api/invitations").expect(200)).body as InvitationDto[];
const members = async (agent = owner) => (await agent.get("/api/team").expect(200)).body as MemberDto[];

async function join(handle: string, role: TeamRole, accountRole: "creator" | "collaborator" = "collaborator") {
  await owner.post("/api/team/invitations").send({ email: `${handle}@example.com`, role }).expect(204);
  const agent = await signUp(handle, accountRole);
  const [invitation] = await invitations(agent);
  await agent.post(`/api/invitations/${invitation!.id}/accept`).expect(204);
  return agent;
}
const draft = (agent: Agent) => agent.post("/api/posts").send({ body: "Hi", platforms: ["x"], scheduledAt: null });

describe("teams", () => {
  it("lets each role do only what it should", async () => {
    const editor = await join("eddy", "editor");
    const viewer = await join("vivi", "viewer");
    const admin = await join("addy", "admin");
    const { body: post } = await draft(editor).expect(201);

    // Everyone sees the workspace's post, not one of their own.
    for (const agent of [owner, editor, viewer, admin]) await agent.get(`/api/posts/${post.id}`).expect(200);
    await draft(viewer).expect(403);
    await viewer.delete(`/api/posts/${post.id}`).expect(403);
    await viewer.post(`/api/posts/${post.id}/retry`).expect(403);
    await viewer.post("/api/media").expect(403);
    await viewer.post("/api/ai/captions").send({ topic: "Pots" }).expect(403);

    await editor.put("/api/channels").send({ platform: "threads", handle: "me" }).expect(403);
    await editor.post("/api/channels/x/authorize").expect(403);
    await editor.post("/api/team/invitations").send({ email: "a@example.com", role: "admin" }).expect(403);
    const target = (await members()).find(({ email }) => email === "vivi@example.com")!;
    await editor.put(`/api/team/${target.id}`).send({ role: "admin" }).expect(403);
    await editor.delete(`/api/team/${target.id}`).expect(403);

    await connect(admin, "threads");
    await admin.put(`/api/team/${target.id}`).send({ role: "editor" }).expect(204);
    await draft(viewer).expect(201);
  });

  it("keeps outsiders out, and removed people lose access at once", async () => {
    const { body: post } = await draft(owner).expect(201);
    const { body: me } = await owner.get("/api/auth/me");
    const outsider = await signUp("noah", "collaborator");
    await outsider.get("/api/posts").expect(403);
    await outsider.get("/api/team").expect(403);
    await outsider.put("/api/workspace").send({ workspaceId: me.user.id }).expect(404);

    const editor = await join("eddy", "editor");
    await editor.get(`/api/posts/${post.id}`).expect(200);
    const row = (await members()).find(({ email }) => email === "eddy@example.com")!;
    await owner.delete(`/api/team/${row.id}`).expect(204);
    await editor.get(`/api/posts/${post.id}`).expect(403);
    expect((await session(editor)).workspace).toBeNull();
  });

  it("only offers an invitation to the confirmed address it was sent to", async () => {
    await owner.post("/api/team/invitations").send({ email: "eddy@example.com", role: "editor" }).expect(204);
    await owner.post("/api/team/invitations").send({ email: "eddy@example.com", role: "admin" }).expect(409);
    await owner.post("/api/team/invitations").send({ email: "maya@example.com", role: "admin" }).expect(409);

    const pending = (await members()).find(({ joined }) => !joined)!;
    const other = await signUp("noah");
    expect(await invitations(other)).toEqual([]);
    await other.post(`/api/invitations/${pending.id}/accept`).expect(404);

    const claimed = await signUp("eddy", "collaborator", { verified: false });
    expect(await invitations(claimed)).toEqual([]);
    await claimed.post(`/api/invitations/${pending.id}/accept`).expect(403);
    await claimed.delete(`/api/invitations/${pending.id}`).expect(404);
  });

  it("switches between a creator's own workspace and a team", async () => {
    const guest = await join("gus", "editor", "creator");
    const joined = await session(guest);
    expect(joined.workspace).toMatchObject({ name: "maya", role: "editor" });
    expect(joined.workspaces).toHaveLength(2);

    await guest.put("/api/workspace").send({ workspaceId: joined.user.id }).expect(204);
    expect((await session(guest)).workspace).toMatchObject({ name: "gus", role: "owner" });
    expect((await guest.get("/api/channels")).body).toEqual([]);
  });

  it("lets a member leave, and records what happened", async () => {
    const editor = await join("eddy", "editor");
    const self = (await members(editor)).find(({ isYou }) => isYou)!;
    await editor.delete(`/api/team/${self.id}`).expect(204);
    const { body } = await owner.get("/api/team/activity").expect(200);
    expect(body.map((entry: { summary: string }) => entry.summary)).toEqual([
      "left the team",
      "joined the team",
      "invited eddy@example.com as editor",
    ]);
  });

  it("tells both the owner and the author how a post went", async () => {
    const editor = await join("eddy", "editor");
    await draft(owner).expect(201);
    await draft(owner).expect(201);
    await editor.post("/api/posts").send({ body: "Hi", platforms: ["x"], scheduledAt: now() }).expect(201);
    await Promise.all(await startDuePosts(10));
    for (const agent of [owner, editor]) {
      const { body } = await agent.get("/api/notifications").expect(200);
      expect(body[0]).toMatchObject({ type: "post_published", platform: "x" });
    }
    expect((await members()).map(({ posts }) => posts)).toEqual([2, 1]);
  });
});

describe("profile", () => {
  it("needs the password to change the email, which must then be confirmed again", async () => {
    const save = (body: object) => owner.put("/api/auth/me").send({ name: "Maya", ...body });
    await save({ email: "maya@example.com" }).expect(200);
    await save({ email: "new@example.com" }).expect(422);
    await save({ email: "new@example.com", currentPassword: "wrong" }).expect(422);
    const { body } = await save({ email: "new@example.com", currentPassword: "long-enough-password" }).expect(200);
    expect(body).toMatchObject({ name: "Maya", email: "new@example.com", emailVerified: false });

    await signUp("noah");
    await save({ email: "noah@example.com", currentPassword: "long-enough-password" }).expect(409);
    const [user] = await db.select().from(users).where(eq(users.handle, "maya"));
    expect(user!.email).toBe("new@example.com");
  });
});
