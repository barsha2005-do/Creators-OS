import { PublishError, type Attachment } from "../publishing/publisher";
import { loadFile } from "./files";
import { basicAuth, call, callJson, toTokens, withQuery, type TokenResponse } from "./http";
import { SHORT_TOKEN_MARGIN_MS, type Integration } from "./integration";

const API = "https://oauth.reddit.com";
const TOKEN_URL = "https://www.reddit.com/api/v1/access_token";
/** Reddit blocks clients that do not identify themselves. */
const HEADERS = { "User-Agent": "web:postroom:v0.1.0" };
const SOCKET_TIMEOUT_MS = 60_000;

interface SubmitResponse {
  json: { errors: [code: string, message: string, field?: string][]; data?: { url?: string; websocket_url?: string } };
}

async function uploadImage(attachment: Attachment, token: string, signal: AbortSignal) {
  const file = await loadFile(attachment, ["image/jpeg", "image/png", "image/gif"]);
  const lease = await callJson<{
    args: { action: string; fields: { name: string; value: string }[] };
    asset: { asset_id: string };
  }>("reddit", `${API}/api/media/asset.json`, {
    token,
    signal,
    headers: HEADERS,
    form: { filepath: file.name, mimetype: file.type },
  });

  const uploadUrl = `https:${lease.args.action}`;
  const form = new FormData();
  for (const { name, value } of lease.args.fields) form.set(name, value);
  form.set("file", file);
  await call("reddit", uploadUrl, { signal, body: form });

  const key = lease.args.fields.find(({ name }) => name === "key")?.value;
  return { assetId: lease.asset.asset_id, url: `${uploadUrl}/${key}` };
}

/** Photo posts are created in the background; Reddit announces the link on a socket. */
function waitForPostUrl(socketUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(socketUrl);
    const finish = (settle: () => void) => {
      clearTimeout(timer);
      socket.close();
      settle();
    };
    const timer = setTimeout(
      () => finish(() => reject(new Error("Reddit did not confirm the post"))),
      SOCKET_TIMEOUT_MS,
    );
    socket.onerror = () => finish(() => reject(new Error("Lost the connection to Reddit")));
    socket.onmessage = (event) => {
      const update = JSON.parse(String(event.data)) as { type: string; payload?: { redirect?: string } };
      const url = update.payload?.redirect;
      if (update.type === "failed") finish(() => reject(new PublishError("Reddit could not process the photo")));
      else if (url) finish(() => resolve(url));
    };
  });
}

function toReceipt(url: string) {
  const id = /\/comments\/(\w+)/.exec(url)?.[1];
  if (!id) throw new Error("Reddit answered without a link to the post");
  return { externalId: `t3_${id}`, url };
}

export const reddit: Integration = {
  authorize: {
    url: "https://www.reddit.com/api/v1/authorize",
    params: { scope: "identity submit read", duration: "permanent" },
    pkce: false,
  },
  needsPublicAddress: false,

  async exchangeCode({ code, redirectUri }, credentials) {
    const response = await callJson<TokenResponse>("reddit", TOKEN_URL, {
      headers: { ...HEADERS, Authorization: basicAuth(credentials) },
      form: { grant_type: "authorization_code", code, redirect_uri: redirectUri },
    });
    return toTokens(response);
  },

  renewal: {
    aheadMs: SHORT_TOKEN_MARGIN_MS,
    async renew({ refreshToken }, credentials) {
      const response = await callJson<TokenResponse>("reddit", TOKEN_URL, {
        headers: { ...HEADERS, Authorization: basicAuth(credentials) },
        form: { grant_type: "refresh_token", refresh_token: refreshToken ?? "" },
      });
      return toTokens(response, refreshToken);
    },
  },

  async fetchProfile(token) {
    const profile = await callJson<{ id: string; name: string }>("reddit", `${API}/api/v1/me`, {
      token,
      headers: HEADERS,
    });
    return { id: profile.id, handle: profile.name };
  },
  listDestinations: null,

  async publish({ account, title, body, community, media, signal }) {
    const token = account.accessToken;
    const images = [];
    for (const attachment of media) images.push(await uploadImage(attachment, token, signal));

    const post = { sr: community, title, text: body };
    const final = { token, signal, commits: true, headers: HEADERS };
    const submit = (fields: Record<string, string>) =>
      callJson<SubmitResponse>("reddit", `${API}/api/submit`, {
        ...final,
        form: { api_type: "json", resubmit: "true", sendreplies: "true", ...post, ...fields },
      });

    const { json } =
      images.length > 1
        ? await callJson<SubmitResponse>("reddit", `${API}/api/submit_gallery_post.json`, {
            ...final,
            json: {
              api_type: "json",
              show_error_list: true,
              sendreplies: true,
              ...post,
              items: images.map(({ assetId }) => ({ media_id: assetId, caption: "", outbound_url: "" })),
            },
          })
        : await submit(images[0] ? { kind: "image", url: images[0].url } : { kind: "self" });

    const [error] = json.errors;
    if (error) throw new PublishError(`Reddit said: ${error[1]}`);
    const url = json.data?.websocket_url ? await waitForPostUrl(json.data.websocket_url) : (json.data?.url ?? "");
    return toReceipt(url);
  },

  async fetchMetrics({ externalId, account }) {
    const listing = await callJson<{ data: { children: { data: { score: number; num_comments: number } }[] } }>(
      "reddit",
      withQuery(`${API}/api/info`, { id: externalId }),
      { token: account.accessToken, headers: HEADERS },
    );
    const post = listing.data.children[0]?.data;
    return post ? { views: 0, likes: post.score, comments: post.num_comments } : null;
  },

  // Posts go to subreddits, whose members are not the creator's followers.
  fetchFollowers: async () => null,
};
