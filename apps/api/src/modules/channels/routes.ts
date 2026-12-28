import { chooseDestinationSchema, connectChannelSchema, PLATFORMS, platformSchema } from "@postroom/shared";
import { parseCookie } from "cookie";
import { Router, type CookieOptions, type Request } from "express";
import { db } from "../../db/client";
import { env } from "../../env";
import { notFound } from "../../lib/errors";
import { idParam } from "../../lib/params";
import { findUnavailable } from "../../platforms";
import { currentUser, currentWorkspace, hasRole } from "../../middleware/auth";
import { findSession } from "../auth/service";
import { readSessionToken } from "../auth/session-cookie";
import { ATTEMPT_LIFETIME_MS, ConnectFailure, finishConnecting, startConnecting } from "./oauth";
import { logActivity } from "../team/activity";
import { listWorkspaces, pickWorkspace } from "../team/workspaces";
import * as channels from "./service";

const WHAT = "That channel";
const ATTEMPT_COOKIE = "postroom_connect";
const attemptCookie: CookieOptions = {
  httpOnly: true,
  // Lax, because the platform sends the browser back from another site.
  sameSite: "lax",
  secure: env.NODE_ENV === "production",
  path: "/api/oauth",
};

function platformParam(req: Request) {
  const platform = platformSchema.safeParse(req.params.platform);
  if (!platform.success) throw notFound("That platform");
  return platform.data;
}

export const channelRoutes = Router()
  .get("/", async (req, res) => {
    res.json(await channels.listChannels(currentWorkspace(req).id));
  })
  .get("/unavailable", (_req, res) => {
    res.json(findUnavailable());
  })
  .put("/", async (req, res) => {
    const { platform, handle } = connectChannelSchema.parse(req.body);
    res.json(await channels.addPracticeChannel(currentWorkspace(req).id, platform, handle));
  })
  .post("/:platform/authorize", (req, res) => {
    const { url, attempt } = startConnecting(
      { userId: currentUser(req).id, workspaceId: currentWorkspace(req).id },
      platformParam(req),
    );
    res.cookie(ATTEMPT_COOKIE, attempt, { ...attemptCookie, maxAge: ATTEMPT_LIFETIME_MS });
    res.json({ url });
  })
  .get("/:id/destinations", async (req, res) => {
    res.json(await channels.listDestinations(currentWorkspace(req).id, idParam(req, WHAT)));
  })
  .put("/:id/destination", async (req, res) => {
    const { destinationId } = chooseDestinationSchema.parse(req.body);
    res.json(await channels.chooseDestination(currentWorkspace(req).id, idParam(req, WHAT), destinationId));
  })
  .delete("/:id", async (req, res) => {
    await channels.disconnectChannel(currentWorkspace(req).id, idParam(req, WHAT));
    res.status(204).end();
  });

const textParam = (value: unknown) => (typeof value === "string" && value ? value : undefined);

/** Where platforms send the browser back. Always answers with a page, never JSON. */
export const oauthRoutes = Router().get("/:platform/callback", async (req, res) => {
  const platform = platformParam(req);
  const sessionToken = readSessionToken(req);
  const session = sessionToken ? await findSession(sessionToken) : null;
  if (!session) return res.redirect(303, `${env.WEB_ORIGIN}/login`);
  const { user } = session;
  const workspace = pickWorkspace(await listWorkspaces(user), session.workspaceId);
  if (!workspace || !hasRole(workspace, "admin")) return res.redirect(303, env.WEB_ORIGIN);

  const result = new URLSearchParams({ platform });
  try {
    await finishConnecting({
      userId: user.id,
      workspaceId: workspace.id,
      platform,
      code: textParam(req.query.code),
      state: textParam(req.query.state),
      sealedAttempt: parseCookie(req.headers.cookie ?? "")[ATTEMPT_COOKIE],
    });
    const summary = `connected ${PLATFORMS[platform].name}`;
    await logActivity(db, { workspaceId: workspace.id, actor: user.name, summary });
  } catch (error) {
    if (!(error instanceof ConnectFailure)) req.log.error(error);
    result.set("error", error instanceof ConnectFailure ? error.reason : "failed");
  }
  res.clearCookie(ATTEMPT_COOKIE, attemptCookie);
  res.redirect(303, `${env.WEB_ORIGIN}/settings?${result}`);
});
