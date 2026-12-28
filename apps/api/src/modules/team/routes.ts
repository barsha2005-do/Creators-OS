import { inviteSchema, switchWorkspaceSchema, teamRoleSchema } from "@postroom/shared";
import { Router, type Request } from "express";
import { rateLimit } from "express-rate-limit";
import { AppError } from "../../lib/errors";
import { idParam } from "../../lib/params";
import { currentUser, currentWorkspace, requireRole, requireVerifiedEmail } from "../../middleware/auth";
import { readSessionToken } from "../auth/session-cookie";
import { listActivity } from "./activity";
import * as team from "./service";
import { switchWorkspace } from "./workspaces";

const PERSON = "That person";
const INVITATION = "That invitation";

const inviteLimit = rateLimit({
  windowMs: 60 * 60_000,
  limit: 20,
  keyGenerator: (req) => currentUser(req).id,
  handler: () => {
    throw new AppError(429, "too_many_invites", "Too many invitations sent. Try again in an hour.");
  },
});

export const teamRoutes = Router()
  .get("/", async (req, res) => {
    res.json(await team.listMembers(currentWorkspace(req).id, currentUser(req)));
  })
  .get("/activity", async (req, res) => {
    res.json(await listActivity(currentWorkspace(req).id));
  })
  .post("/invitations", requireRole("admin"), requireVerifiedEmail, inviteLimit, async (req, res) => {
    const { email, role } = inviteSchema.parse(req.body);
    await team.inviteMember(currentWorkspace(req), currentUser(req), email, role);
    res.status(204).end();
  })
  .put("/:id", requireRole("admin"), async (req, res) => {
    const { role } = teamRoleSchema.parse(req.body);
    await team.changeRole(currentWorkspace(req), currentUser(req), idParam(req, PERSON), role);
    res.status(204).end();
  })
  .delete("/:id", async (req, res) => {
    await team.removeMember(currentWorkspace(req), currentUser(req), idParam(req, PERSON));
    res.status(204).end();
  });

const openWorkspace = (req: Request, workspaceId: string) =>
  switchWorkspace(currentUser(req), readSessionToken(req)!, workspaceId);

/** Invitations addressed to the signed-in person. */
export const invitationRoutes = Router()
  .get("/", async (req, res) => {
    res.json(await team.listInvitations(currentUser(req)));
  })
  .post("/:id/accept", async (req, res) => {
    await openWorkspace(req, await team.acceptInvitation(currentUser(req), idParam(req, INVITATION)));
    res.status(204).end();
  })
  .delete("/:id", async (req, res) => {
    await team.declineInvitation(currentUser(req), idParam(req, INVITATION));
    res.status(204).end();
  });

export const workspaceRoutes = Router().put("/", async (req, res) => {
  await openWorkspace(req, switchWorkspaceSchema.parse(req.body).workspaceId);
  res.status(204).end();
});
