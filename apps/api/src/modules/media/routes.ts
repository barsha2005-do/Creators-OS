import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { Router } from "express";
import multer from "multer";
import { invalid, notFound } from "../../lib/errors";
import { idParam } from "../../lib/params";
import { currentWorkspace } from "../../middleware/auth";
import { isLinkValid, loadLinkedImage } from "../../platforms/files";
import * as media from "./service";

const MAX_BYTES = 100 * 1024 * 1024;

mkdirSync(media.uploadRoot, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: media.uploadRoot,
    // Never derived from the client's file name.
    filename: (_req, _file, done) => done(null, randomUUID()),
  }),
  limits: { fileSize: MAX_BYTES, files: 1 },
});

export const mediaRoutes = Router()
  .post("/", upload.single("file"), async (req, res) => {
    if (!req.file) throw invalid("Choose a file to upload");
    res.status(201).json(await media.saveUpload(currentWorkspace(req).id, req.file));
  })
  .get("/:id", async (req, res) => {
    const item = await media.findMedia(currentWorkspace(req).id, idParam(req, "That file"));
    res.type(item.mimeType).set("Cache-Control", "private, max-age=3600");
    res.sendFile(item.storageKey, { root: media.uploadRoot, cacheControl: false });
  });

/** Files for platforms to download while publishing. The signature replaces a session. */
export const publicMediaRoutes = Router().get("/:id", async (req, res) => {
  const id = idParam(req, "That file");
  const { expires, signature } = req.query;
  if (!isLinkValid(id, String(expires), String(signature))) throw notFound("That file");
  const item = await media.findLinkedMedia(id);
  if (item.kind === "image") {
    res.type("image/jpeg").send(await loadLinkedImage(media.mediaPath(item)));
  } else {
    res.type(item.mimeType).sendFile(item.storageKey, { root: media.uploadRoot });
  }
});
