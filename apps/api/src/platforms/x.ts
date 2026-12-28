import type { Attachment } from "../publishing/publisher";
import { PublishError } from "../publishing/publisher";
import { loadFile } from "./files";
import { basicAuth, call, callJson, toTokens, waitUntil, withQuery, type TokenResponse } from "./http";
import { SHORT_TOKEN_MARGIN_MS, type Integration } from "./integration";

const API = "https://api.x.com/2";
const CHUNK_BYTES = 4 * 1024 * 1024;

interface UploadState {
  data: { id: string; processing_info?: { state: "pending" | "in_progress" | "succeeded" | "failed" } };
}

function category({ kind, mimeType }: Attachment) {
  if (kind === "video") return "tweet_video";
  return mimeType === "image/gif" ? "tweet_gif" : "tweet_image";
}

async function uploadMedia(attachment: Attachment, token: string, signal: AbortSignal): Promise<string> {
  const file = await loadFile(attachment, ["image/jpeg", "image/png", "image/webp", "image/gif"]);
  const started = await callJson<UploadState>("x", `${API}/media/upload/initialize`, {
    token,
    signal,
    json: { media_type: file.type, total_bytes: file.size, media_category: category(attachment) },
  });
  const { id } = started.data;

  for (let index = 0; index * CHUNK_BYTES < file.size; index++) {
    const body = new FormData();
    body.set("segment_index", String(index));
    body.set("media", file.slice(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES), "chunk");
    await call("x", `${API}/media/upload/${id}/append`, { token, signal, body });
  }

  const isProcessed = ({ data }: UploadState) => {
    if (data.processing_info?.state === "failed") throw new PublishError("X could not process the file");
    return !data.processing_info || data.processing_info.state === "succeeded";
  };
  const finished = await callJson<UploadState>("x", `${API}/media/upload/${id}/finalize`, {
    method: "POST",
    token,
    signal,
  });
  if (!isProcessed(finished)) {
    const statusUrl = withQuery(`${API}/media/upload`, { command: "STATUS", media_id: id });
    await waitUntil(signal, async () => isProcessed(await callJson<UploadState>("x", statusUrl, { token, signal })));
  }
  return id;
}

export const x: Integration = {
  authorize: {
    url: "https://x.com/i/oauth2/authorize",
    params: { scope: "tweet.read tweet.write users.read media offline.access" },
    pkce: true,
  },
  needsPublicAddress: false,

  async exchangeCode({ code, redirectUri, verifier }, credentials) {
    const response = await callJson<TokenResponse>("x", `${API}/oauth2/token`, {
      headers: { Authorization: basicAuth(credentials) },
      form: { grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: verifier },
    });
    return toTokens(response);
  },

  renewal: {
    aheadMs: SHORT_TOKEN_MARGIN_MS,
    async renew({ refreshToken }, credentials) {
      const response = await callJson<TokenResponse>("x", `${API}/oauth2/token`, {
        headers: { Authorization: basicAuth(credentials) },
        form: { grant_type: "refresh_token", refresh_token: refreshToken ?? "" },
      });
      return toTokens(response, refreshToken);
    },
  },

  async fetchProfile(token) {
    const { data } = await callJson<{ data: { id: string; username: string } }>("x", `${API}/users/me`, { token });
    return { id: data.id, handle: data.username };
  },
  listDestinations: null,

  async publish({ account, body, media, signal }) {
    const token = account.accessToken;
    const mediaIds: string[] = [];
    for (const attachment of media) mediaIds.push(await uploadMedia(attachment, token, signal));

    const { data } = await callJson<{ data: { id: string } }>("x", `${API}/tweets`, {
      token,
      signal,
      commits: true,
      json: { text: body, ...(mediaIds.length > 0 && { media: { media_ids: mediaIds } }) },
    });
    return { externalId: data.id, url: `https://x.com/${account.handle}/status/${data.id}` };
  },

  async fetchMetrics({ externalId, account }) {
    const url = withQuery(`${API}/tweets/${externalId}`, { "tweet.fields": "public_metrics" });
    const { data } = await callJson<{
      data: { public_metrics: { impression_count: number; like_count: number; reply_count: number } };
    }>("x", url, { token: account.accessToken });
    const { impression_count, like_count, reply_count } = data.public_metrics;
    return { views: impression_count, likes: like_count, comments: reply_count };
  },

  async fetchFollowers({ accessToken }) {
    const url = withQuery(`${API}/users/me`, { "user.fields": "public_metrics" });
    const { data } = await callJson<{ data: { public_metrics?: { followers_count: number } } }>("x", url, {
      token: accessToken,
    });
    return data.public_metrics?.followers_count ?? null;
  },
};
