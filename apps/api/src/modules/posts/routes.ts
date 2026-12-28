import { listPostsSchema, savePostSchema } from "@postroom/shared";
import { Router } from "express";
import { idParam } from "../../lib/params";
import { currentUser, currentWorkspace } from "../../middleware/auth";
import * as posts from "./service";

const WHAT = "That post";

export const postRoutes = Router()
  .get("/", async (req, res) => {
    res.json(await posts.listPosts(currentWorkspace(req).id, listPostsSchema.parse(req.query)));
  })
  .post("/", async (req, res) => {
    res.status(201).json(await posts.savePost(currentWorkspace(req).id, currentUser(req), savePostSchema.parse(req.body)));
  })
  .get("/counts", async (req, res) => {
    res.json(await posts.countPosts(currentWorkspace(req).id));
  })
  .get("/:id", async (req, res) => {
    res.json(await posts.getPost(currentWorkspace(req).id, idParam(req, WHAT)));
  })
  .put("/:id", async (req, res) => {
    const id = idParam(req, WHAT);
    res.json(await posts.savePost(currentWorkspace(req).id, currentUser(req), savePostSchema.parse(req.body), id));
  })
  .delete("/:id", async (req, res) => {
    await posts.deletePost(currentWorkspace(req).id, currentUser(req), idParam(req, WHAT));
    res.status(204).end();
  })
  .post("/:id/retry", async (req, res) => {
    res.json(await posts.retryFailedTargets(currentWorkspace(req).id, idParam(req, WHAT)));
  });
