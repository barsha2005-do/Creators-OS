import { PublishError, type Attachment } from "../publishing/publisher";
import { loadFile } from "./files";
import { call, callJson, PlatformError, toTokens, waitUntil, type TokenResponse } from "./http";
import type { Integration } from "./integration";

const API = "https://api.linkedin.com/rest";
const HEADERS = { "LinkedIn-Version": "202611", "X-Restli-Protocol-Version": "2.0.0" };

/** LinkedIn reads these characters as markup unless they are escaped. */
export const escapeCommentary = (text: string) => text.replace(/[|{}@[\]()<>#\\*_~]/g, "\\$&");

interface Upload {
  token: string;
  owner: string;
  signal: AbortSignal;
}

async function uploadImage(attachment: Attachment, { token, owner, signal }: Upload): Promise<string> {
  const file = await loadFile(attachment, ["image/jpeg", "image/png", "image/gif"]);
  const { value } = await callJson<{ value: { uploadUrl: string; image: string } }>(
    "linkedin",
    `${API}/images?action=initializeUpload`,
    { token, signal, headers: HEADERS, json: { initializeUploadRequest: { owner } } },
  );
  await call("linkedin", value.uploadUrl, { method: "PUT", token, signal, body: file });
  return value.image;
}

async function uploadVideo(attachment: Attachment, { token, owner, signal }: Upload): Promise<string> {
  const file = await loadFile(attachment, []);
  const { value } = await callJson<{
    value: {
      video: string;
      uploadToken: string;
      uploadInstructions: { uploadUrl: string; firstByte: number; lastByte: number }[];
    };
  }>("linkedin", `${API}/videos?action=initializeUpload`, {
    token,
    signal,
    headers: HEADERS,
    json: {
      initializeUploadRequest: { owner, fileSizeBytes: file.size, uploadCaptions: false, uploadThumbnail: false },
    },
  });

  const uploadedPartIds: string[] = [];
  for (const { uploadUrl, firstByte, lastByte } of value.uploadInstructions) {
    const response = await call("linkedin", uploadUrl, {
      method: "PUT",
      signal,
      headers: { "Content-Type": "application/octet-stream" },
      body: file.slice(firstByte, lastByte + 1),
    });
    uploadedPartIds.push((response.headers.get("etag") ?? "").replaceAll('"', ""));
  }
  await call("linkedin", `${API}/videos?action=finalizeUpload`, {
    token,
    signal,
    headers: HEADERS,
    json: { finalizeUploadRequest: { video: value.video, uploadToken: value.uploadToken, uploadedPartIds } },
  });

  await waitUntil(signal, async () => {
    try {
      const { status } = await callJson<{ status: string }>(
        "linkedin",
        `${API}/videos/${encodeURIComponent(value.video)}`,
        { token, signal, headers: HEADERS },
      );
      if (status === "PROCESSING_FAILED") throw new PublishError("LinkedIn could not process the video");
      return status === "AVAILABLE";
    } catch (error) {
      // Apps without read access cannot check. LinkedIn also accepts videos it is still processing.
      if (error instanceof PlatformError && error.status === 403) return true;
      throw error;
    }
  });
  return value.video;
}

async function buildContent(media: Attachment[], upload: Upload): Promise<object | undefined> {
  const [first] = media;
  if (!first) return undefined;
  if (first.kind === "video") return { media: { id: await uploadVideo(first, upload) } };
  const images: { id: string }[] = [];
  for (const attachment of media) images.push({ id: await uploadImage(attachment, upload) });
  return images.length === 1 ? { media: images[0] } : { multiImage: { images } };
}

export const linkedin: Integration = {
  authorize: {
    url: "https://www.linkedin.com/oauth/v2/authorization",
    params: { scope: "openid profile w_member_social" },
    pkce: false,
  },
  needsPublicAddress: false,

  async exchangeCode({ code, redirectUri }, { clientId, clientSecret }) {
    const response = await callJson<TokenResponse>("linkedin", "https://www.linkedin.com/oauth/v2/accessToken", {
      form: {
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
      },
    });
    return toTokens(response);
  },
  // LinkedIn only offers renewal to selected partners. Sign-ins last 60 days.
  renewal: null,

  async fetchProfile(token) {
    const profile = await callJson<{ sub: string; name: string }>("linkedin", "https://api.linkedin.com/v2/userinfo", {
      token,
    });
    return { id: profile.sub, handle: profile.name };
  },
  listDestinations: null,

  async publish({ account, body, media, signal }) {
    const token = account.accessToken;
    const owner = `urn:li:person:${account.id}`;
    const content = await buildContent(media, { token, owner, signal });
    const response = await call("linkedin", `${API}/posts`, {
      token,
      signal,
      commits: true,
      headers: HEADERS,
      json: {
        author: owner,
        commentary: escapeCommentary(body),
        visibility: "PUBLIC",
        distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
        ...(content && { content }),
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      },
    });
    const urn = response.headers.get("x-restli-id") ?? "";
    return { externalId: urn, url: urn ? `https://www.linkedin.com/feed/update/${urn}/` : null };
  },

  // Post statistics need a permission LinkedIn grants case by case.
  fetchMetrics: async () => null,

  // Follower counts need a partner agreement with LinkedIn.
  fetchFollowers: async () => null,
};
