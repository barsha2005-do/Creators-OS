import { rm } from "node:fs/promises";
import path from "node:path";
import type { MediaDto, MediaKind } from "@postroom/shared";
import { and, eq, inArray, lt, notExists, sql } from "drizzle-orm";
import { fileTypeFromFile } from "file-type";
import { db } from "../../db/client";
import { media, postMedia, type Media } from "../../db/schema";
import { env } from "../../env";
import { invalid, notFound } from "../../lib/errors";

export const uploadRoot = path.resolve(env.UPLOAD_DIR);

const ALLOWED_TYPES: Record<string, MediaKind> = {
  "image/jpeg": "image",
  "image/png": "image",
  "image/webp": "image",
  "image/gif": "image",
  "video/mp4": "video",
  "video/quicktime": "video",
  "video/webm": "video",
};

export const mediaPath = (item: Pick<Media, "storageKey">) => path.join(uploadRoot, item.storageKey);

export const toMediaDto = (item: Media): MediaDto => ({
  id: item.id,
  kind: item.kind,
  mimeType: item.mimeType,
  name: item.name,
  url: `/api/media/${item.id}`,
});

/** Records an uploaded file, trusting its contents rather than its claimed type. */
export async function saveUpload(userId: string, file: { filename: string; originalname: string }): Promise<MediaDto> {
  const storageKey = file.filename;
  try {
    const type = await fileTypeFromFile(mediaPath({ storageKey }));
    const kind = type && ALLOWED_TYPES[type.mime];
    if (!kind) throw invalid("Upload a JPEG, PNG, WebP or GIF photo, or an MP4, MOV or WebM video");
    const [item] = await db
      .insert(media)
      .values({ userId, kind, mimeType: type.mime, storageKey, name: file.originalname.slice(0, 200) })
      .returning();
    return toMediaDto(item!);
  } catch (error) {
    await rm(mediaPath({ storageKey }), { force: true });
    throw error;
  }
}

export async function findMedia(userId: string, id: string): Promise<Media> {
  const [item] = await db
    .select()
    .from(media)
    .where(and(eq(media.id, id), eq(media.userId, userId)));
  if (!item) throw notFound("That file");
  return item;
}

/** Finds a file whoever owns it. Only for requests that carry a valid signed link. */
export async function findLinkedMedia(id: string): Promise<Media> {
  const [item] = await db.select().from(media).where(eq(media.id, id));
  if (!item) throw notFound("That file");
  return item;
}

/** The user's files in the order asked for. */
export async function findAllMedia(userId: string, ids: string[]): Promise<Media[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select()
    .from(media)
    .where(and(inArray(media.id, ids), eq(media.userId, userId)));
  return ids.map((id) => {
    const item = rows.find((row) => row.id === id);
    if (!item) throw notFound("One of those files");
    return item;
  });
}

/** Deletes uploads that no post has used for a day. */
export async function removeOrphanedMedia(now = new Date()): Promise<void> {
  const removed = await db
    .delete(media)
    .where(
      and(
        lt(media.createdAt, new Date(now.getTime() - 86_400_000)),
        notExists(
          db
            .select({ one: sql`1` })
            .from(postMedia)
            .where(eq(postMedia.mediaId, media.id)),
        ),
      ),
    )
    .returning();
  await Promise.all(removed.map((item) => rm(mediaPath(item), { force: true })));
}
