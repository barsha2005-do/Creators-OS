import { openAsBlob } from "node:fs";
import sharp from "sharp";
import { env } from "../env";
import { isSignatureValid, sign } from "../lib/secrets";
import type { Attachment } from "../publishing/publisher";

const LINK_LIFETIME_MS = 60 * 60_000;
/** The widest image Instagram stores. */
const MAX_LINKED_WIDTH = 1440;

/** Turns a photo the right way up and drops its metadata, including any location. */
export const toJpeg = (path: string, maxWidth?: number): Promise<Buffer> =>
  sharp(path)
    .rotate()
    .resize({ width: maxWidth, withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90 })
    .toBuffer();

/** The file's contents, converted to JPEG if the platform does not take its format. */
export async function loadFile({ path, mimeType, kind }: Attachment, acceptedImages: string[]): Promise<File> {
  if (kind === "image" && !acceptedImages.includes(mimeType)) {
    return new File([new Uint8Array(await toJpeg(path))], "photo.jpg", { type: "image/jpeg" });
  }
  const blob = await openAsBlob(path, { type: mimeType });
  return new File([blob], `upload.${mimeType === "video/quicktime" ? "mov" : mimeType.split("/")[1]}`, {
    type: mimeType,
  });
}

const signedText = (mediaId: string, expires: string) => `media:${mediaId}:${expires}`;

/** A short-lived link for platforms that download files themselves. */
export function publicLink(mediaId: string): string {
  const expires = String(Date.now() + LINK_LIFETIME_MS);
  const query = new URLSearchParams({ expires, signature: sign(signedText(mediaId, expires)) });
  return `${env.WEB_ORIGIN}/api/public-media/${mediaId}?${query}`;
}

export const isLinkValid = (mediaId: string, expires: string, signature: string) =>
  Number(expires) > Date.now() && isSignatureValid(signedText(mediaId, expires), signature);

export const loadLinkedImage = (path: string) => toJpeg(path, MAX_LINKED_WIDTH);
