import type { PlatformId } from "@postroom/shared";
import { PublishError, type Attachment, type PublishRequest } from "../publishing/publisher";
import { publicLink } from "./files";
import { callJson, waitUntil, withQuery } from "./http";

/*
 * Instagram and Threads publish the same way: describe the post in a
 * "container", wait while Meta downloads the files, then publish it.
 */

interface ContainerApi {
  platform: PlatformId;
  /** Base URL of the API, including the version. */
  base: string;
  createPath: string;
  publishPath: string;
  statusField: "status" | "status_code";
  /** Name of the caption parameter. */
  textParam: "caption" | "text";
  /** How a video is described when it is the whole post. */
  singleVideoType: "REELS" | "VIDEO";
  /** Whether single photos state their media type. */
  labelsImages: boolean;
}

export async function publishContainer(
  api: ContainerApi,
  { account, body, media, signal }: PublishRequest,
): Promise<string> {
  const { platform, base, statusField } = api;
  const token = account.accessToken;

  const create = async (params: Record<string, string>): Promise<string> => {
    const { id } = await callJson<{ id: string }>(platform, `${base}/${account.id}/${api.createPath}`, {
      token,
      signal,
      form: params,
    });
    return id;
  };
  const waitForContainer = (id: string) =>
    waitUntil(signal, async () => {
      const container = await callJson<Record<string, string | undefined>>(
        platform,
        withQuery(`${base}/${id}`, { fields: statusField }),
        { token, signal },
      );
      const status = container[statusField];
      if (status === "ERROR" || status === "EXPIRED") {
        throw new PublishError("The platform could not process these files. Check their size, shape and length.");
      }
      return status === "FINISHED";
    });
  const describe = ({ id, kind }: Attachment, videoType: string): Record<string, string> => {
    if (kind === "video") return { media_type: videoType, video_url: publicLink(id) };
    return { ...(api.labelsImages && { media_type: "IMAGE" }), image_url: publicLink(id) };
  };

  const caption = body ? { [api.textParam]: body } : {};
  const [first] = media;
  let containerId: string;
  if (!first) {
    containerId = await create({ media_type: "TEXT", ...caption });
  } else if (media.length === 1) {
    containerId = await create({ ...describe(first, api.singleVideoType), ...caption });
  } else {
    const children: string[] = [];
    for (const attachment of media) {
      children.push(await create({ ...describe(attachment, "VIDEO"), is_carousel_item: "true" }));
    }
    for (const child of children) await waitForContainer(child);
    containerId = await create({ media_type: "CAROUSEL", children: children.join(","), ...caption });
  }
  await waitForContainer(containerId);

  const { id } = await callJson<{ id: string }>(platform, `${base}/${account.id}/${api.publishPath}`, {
    token,
    signal,
    commits: true,
    form: { creation_id: containerId },
  });
  return id;
}

/** The post is already public, so failing to read its link must not fail it. */
export async function findPermalink(platform: PlatformId, url: string, token: string): Promise<string | null> {
  try {
    const { permalink } = await callJson<{ permalink?: string }>(platform, withQuery(url, { fields: "permalink" }), {
      token,
    });
    return permalink ?? null;
  } catch {
    return null;
  }
}
