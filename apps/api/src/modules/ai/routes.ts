import { captionRequestSchema } from "@postroom/shared";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { AppError } from "../../lib/errors";
import { currentUser, currentWorkspace } from "../../middleware/auth";
import { writeCaptions } from "./captions";

/** Every request costs money. */
const captionLimit = rateLimit({
  windowMs: 60 * 60_000,
  limit: 30,
  keyGenerator: (req) => currentUser(req).id,
  handler: () => {
    throw new AppError(429, "too_many_captions", "You have asked for many captions. Try again in an hour.");
  },
});

export const aiRoutes = Router().post("/captions", captionLimit, async (req, res) => {
  res.json(await writeCaptions(currentWorkspace(req).id, captionRequestSchema.parse(req.body)));
});
