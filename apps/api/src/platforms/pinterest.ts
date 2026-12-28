import { PublishError, type Attachment } from "../publishing/publisher";
import { loadFile } from "./files";
import { basicAuth, call, callJson, toTokens, waitUntil, withQuery, type TokenResponse } from "./http";
import { DAY_MS, type Integration } from "./integration";

const API = "https://api.pinterest.com/v5";

async function encodeImage(attachment: Attachment) {
  const file = await loadFile(attachment, ["image/jpeg", "image/png"]);
  return { content_type: file.type, data: Buffer.from(await file.arrayBuffer()).toString("base64") };
}

async function uploadVideo(attachment: Attachment, token: string, signal: AbortSignal): Promise<string> {
  const upload = await callJson<{ media_id: string; upload_url: string; upload_parameters: Record<string, string> }>(
    "pinterest",
    `${API}/media`,
    { token, signal, json: { media_type: "video" } },
  );
  const form = new FormData();
  for (const [name, value] of Object.entries(upload.upload_parameters)) form.set(name, value);
  form.set("file", await loadFile(attachment, []));
  await call("pinterest", upload.upload_url, { signal, body: form });

  await waitUntil(signal, async () => {
    const url = `${API}/media/${upload.media_id}`;
    const { status } = await callJson<{ status: string }>("pinterest", url, { token, signal });
    if (status === "failed") throw new PublishError("Pinterest could not process the video");
    return status === "succeeded";
  });
  return upload.media_id;
}

async function buildSource(media: Attachment[], token: string, signal: AbortSignal): Promise<object> {
  const [first] = media;
  if (!first) throw new PublishError("Pinterest needs a photo or video");
  if (first.kind === "video") {
    const mediaId = await uploadVideo(first, token, signal);
    return { source_type: "video_id", media_id: mediaId, cover_image_key_frame_time: 0 };
  }
  const images = await Promise.all(media.map(encodeImage));
  return images.length === 1
    ? { source_type: "image_base64", ...images[0] }
    : { source_type: "multiple_image_base64", items: images };
}

export const pinterest: Integration = {
  authorize: {
    url: "https://www.pinterest.com/oauth/",
    params: { scope: "boards:read,boards:write,pins:read,pins:write,user_accounts:read" },
    pkce: false,
  },
  needsPublicAddress: false,

  async exchangeCode({ code, redirectUri }, credentials) {
    const response = await callJson<TokenResponse>("pinterest", `${API}/oauth/token`, {
      headers: { Authorization: basicAuth(credentials) },
      form: { grant_type: "authorization_code", code, redirect_uri: redirectUri },
    });
    return toTokens(response);
  },

  renewal: {
    // Tokens last 30 days.
    aheadMs: 7 * DAY_MS,
    async renew({ refreshToken }, credentials) {
      const response = await callJson<TokenResponse>("pinterest", `${API}/oauth/token`, {
        headers: { Authorization: basicAuth(credentials) },
        form: { grant_type: "refresh_token", refresh_token: refreshToken ?? "" },
      });
      return toTokens(response, refreshToken);
    },
  },

  async fetchProfile(token) {
    const { username } = await callJson<{ username: string }>("pinterest", `${API}/user_account`, { token });
    return { id: username, handle: username };
  },
  async listDestinations(token) {
    const url = withQuery(`${API}/boards`, { page_size: "250" });
    const { items } = await callJson<{ items: { id: string; name: string }[] }>("pinterest", url, { token });
    return items.map(({ id, name }) => ({ id, name }));
  },

  async publish({ account, title, body, media, signal }) {
    const token = account.accessToken;
    const { id } = await callJson<{ id: string }>("pinterest", `${API}/pins`, {
      token,
      signal,
      commits: true,
      json: {
        board_id: account.destinationId,
        title,
        description: body,
        media_source: await buildSource(media, token, signal),
      },
    });
    return { externalId: id, url: `https://www.pinterest.com/pin/${id}/` };
  },

  async fetchMetrics({ externalId, account }) {
    const url = withQuery(`${API}/pins/${externalId}`, { pin_metrics: "true" });
    const { pin_metrics } = await callJson<{
      pin_metrics?: { lifetime_metrics?: { impression?: number; reaction?: number; comment?: number } } | null;
    }>("pinterest", url, { token: account.accessToken });
    const totals = pin_metrics?.lifetime_metrics;
    if (!totals) return null;
    return { views: totals.impression ?? 0, likes: totals.reaction ?? 0, comments: totals.comment ?? 0 };
  },

  async fetchFollowers({ accessToken }) {
    const { follower_count } = await callJson<{ follower_count?: number }>("pinterest", `${API}/user_account`, {
      token: accessToken,
    });
    return follower_count ?? null;
  },
};
