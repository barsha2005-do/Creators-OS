import { sendMessageSchema } from "@postroom/shared";
import { Router } from "express";
import { idParam } from "../../lib/params";
import { currentUser, currentWorkspace, requireRole } from "../../middleware/auth";
import * as audience from "./service";

const WHAT = "That conversation";

export const audienceRoutes = Router()
  .get("/", async (req, res) => {
    res.json(await audience.listThreads(currentWorkspace(req).id));
  })
  .get("/:id/messages", async (req, res) => {
    res.json(await audience.listThreadMessages(currentWorkspace(req).id, idParam(req, WHAT)));
  })
  .post("/:id/messages", requireRole("editor"), async (req, res) => {
    const { body } = sendMessageSchema.parse(req.body);
    await audience.replyToThread(currentWorkspace(req), currentUser(req), idParam(req, WHAT), body);
    res.status(204).end();
  })
  // A viewer opening a thread must not hide it from the people who answer.
  .post("/:id/read", requireRole("editor"), async (req, res) => {
    await audience.markThreadRead(currentWorkspace(req).id, idParam(req, WHAT));
    res.status(204).end();
  });
