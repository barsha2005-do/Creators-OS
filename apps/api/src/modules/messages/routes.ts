import { sendMessageSchema, startConversationSchema } from "@postroom/shared";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { AppError } from "../../lib/errors";
import { idParam } from "../../lib/params";
import { currentUser, requireVerifiedEmail } from "../../middleware/auth";
import * as messages from "./service";

const WHAT = "That conversation";

const sendLimit = rateLimit({
  windowMs: 60_000,
  limit: 30,
  keyGenerator: (req) => currentUser(req).id,
  handler: () => {
    throw new AppError(429, "too_many_messages", "You are sending messages too quickly. Wait a minute.");
  },
});

export const conversationRoutes = Router()
  .get("/", async (req, res) => {
    res.json(await messages.listConversations(currentUser(req).id));
  })
  .post("/", requireVerifiedEmail, sendLimit, async (req, res) => {
    const { handle, body } = startConversationSchema.parse(req.body);
    res.status(201).json(await messages.startConversation(currentUser(req), handle, body));
  })
  .get("/:id/messages", async (req, res) => {
    res.json(await messages.listMessages(currentUser(req).id, idParam(req, WHAT)));
  })
  .post("/:id/messages", requireVerifiedEmail, sendLimit, async (req, res) => {
    const id = idParam(req, WHAT);
    const { body } = sendMessageSchema.parse(req.body);
    await messages.sendMessage(currentUser(req), id, body);
    res.status(204).end();
  })
  .post("/:id/read", async (req, res) => {
    await messages.markConversationRead(currentUser(req).id, idParam(req, WHAT));
    res.status(204).end();
  });

export const peopleRoutes = Router().get("/", async (req, res) => {
  const term = z.string().trim().min(2).max(80).safeParse(req.query.q);
  res.json(term.success ? await messages.searchPeople(currentUser(req).id, term.data) : []);
});
