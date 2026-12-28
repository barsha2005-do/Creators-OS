import { listNotificationsSchema, markReadSchema } from "@postroom/shared";
import { Router } from "express";
import { currentUser } from "../../middleware/auth";
import * as notifications from "./service";

export const notificationRoutes = Router()
  .get("/", async (req, res) => {
    res.json(await notifications.listNotifications(currentUser(req).id, listNotificationsSchema.parse(req.query)));
  })
  .get("/unread", async (req, res) => {
    res.json(await notifications.getUnreadCounts(currentUser(req).id, req.workspace?.id));
  })
  .post("/read", async (req, res) => {
    const { href } = markReadSchema.parse(req.body ?? {});
    await notifications.markRead(currentUser(req).id, href);
    res.status(204).end();
  });
