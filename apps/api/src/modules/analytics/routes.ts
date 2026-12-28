import { analyticsQuerySchema, insightsQuerySchema } from "@postroom/shared";
import { Router } from "express";
import { currentWorkspace } from "../../middleware/auth";
import { getInsights } from "./insights";
import { getAnalytics } from "./service";

export const analyticsRoutes = Router()
  .get("/", async (req, res) => {
    const { days } = analyticsQuerySchema.parse(req.query);
    res.json(await getAnalytics(currentWorkspace(req).id, days));
  })
  .get("/insights", async (req, res) => {
    const { timeZone } = insightsQuerySchema.parse(req.query);
    res.json(await getInsights(currentWorkspace(req).id, timeZone));
  });
