import express, { Router } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { logger, withoutQuery } from "./lib/logger";
import { requireRoleToWrite, requireSameOrigin, requireUser, requireWorkspace } from "./middleware/auth";
import { errorHandler, routeNotFound } from "./middleware/error-handler";
import { aiRoutes } from "./modules/ai/routes";
import { analyticsRoutes } from "./modules/analytics/routes";
import { audienceRoutes } from "./modules/audience/routes";
import { authRoutes } from "./modules/auth/routes";
import { channelRoutes, oauthRoutes } from "./modules/channels/routes";
import { mediaRoutes, publicMediaRoutes } from "./modules/media/routes";
import { conversationRoutes, peopleRoutes } from "./modules/messages/routes";
import { notificationRoutes } from "./modules/notifications/routes";
import { postRoutes } from "./modules/posts/routes";
import { searchRoutes } from "./modules/search/routes";
import { invitationRoutes, teamRoutes, workspaceRoutes } from "./modules/team/routes";

export function createApp() {
  const api = Router()
    .use(requireSameOrigin)
    .get("/health", (_req, res) => {
      res.json({ ok: true });
    })
    .use("/auth", authRoutes)
    .use("/oauth", oauthRoutes)
    .use("/public-media", publicMediaRoutes)
    .use(requireUser)
    .use("/conversations", conversationRoutes)
    .use("/people", peopleRoutes)
    .use("/notifications", notificationRoutes)
    .use("/invitations", invitationRoutes)
    .use("/workspace", workspaceRoutes)
    .use("/search", searchRoutes)
    .use("/audience", requireWorkspace, audienceRoutes)
    .use("/team", requireWorkspace, teamRoutes)
    .use("/channels", requireWorkspace, requireRoleToWrite("admin"), channelRoutes)
    .use("/media", requireWorkspace, requireRoleToWrite("editor"), mediaRoutes)
    .use("/posts", requireWorkspace, requireRoleToWrite("editor"), postRoutes)
    .use("/ai", requireWorkspace, requireRoleToWrite("editor"), aiRoutes)
    .use("/analytics", requireWorkspace, analyticsRoutes);

  return (
    express()
      // The web app proxies to this server from the same machine.
      .set("trust proxy", "loopback")
      .use(
        pinoHttp({
          logger,
          serializers: { req: withoutQuery },
          autoLogging: { ignore: (req) => req.url === "/api/health" },
        }),
      )
      .use(helmet())
      .use(express.json({ limit: "256kb" }))
      .use("/api", api)
      .use(routeNotFound)
      .use(errorHandler)
  );
}
