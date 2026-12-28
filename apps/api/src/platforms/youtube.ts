import { PublishError } from "../publishing/publisher";
import { loadFile } from "./files";
import { call, callJson, toTokens, withQuery, type TokenResponse } from "./http";
import { SHORT_TOKEN_MARGIN_MS, type Integration } from "./integration";

const API = "https://www.googleapis.com/youtube/v3";
const UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
/** "People & Blogs", YouTube's own default. */
const CATEGORY_ID = "22";

/** YouTube rejects angle brackets in titles and descriptions. */
const clean = (text: string) => text.replace(/[<>]/g, "");

export const youtube: Integration = {
  authorize: {
    url: "https://accounts.google.com/o/oauth2/v2/auth",
    params: {
      scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
      // Both are needed for Google to issue a refresh token every time.
      access_type: "offline",
      prompt: "consent",
    },
    pkce: true,
  },
  needsPublicAddress: false,

  async exchangeCode({ code, redirectUri, verifier }, { clientId, clientSecret }) {
    const response = await callJson<TokenResponse>("youtube", TOKEN_URL, {
      form: {
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: verifier,
        client_id: clientId,
        client_secret: clientSecret,
      },
    });
    return toTokens(response);
  },

  renewal: {
    aheadMs: SHORT_TOKEN_MARGIN_MS,
    async renew({ refreshToken }, { clientId, clientSecret }) {
      const response = await callJson<TokenResponse>("youtube", TOKEN_URL, {
        form: {
          grant_type: "refresh_token",
          refresh_token: refreshToken ?? "",
          client_id: clientId,
          client_secret: clientSecret,
        },
      });
      return toTokens(response, refreshToken);
    },
  },

  async fetchProfile(token) {
    const { items = [] } = await callJson<{ items?: { id: string; snippet: { title: string; customUrl?: string } }[] }>(
      "youtube",
      withQuery(`${API}/channels`, { part: "snippet", mine: "true" }),
      { token },
    );
    const [channel] = items;
    if (!channel) throw new PublishError("This Google account has no YouTube channel");
    return { id: channel.id, handle: channel.snippet.customUrl?.replace(/^@/, "") ?? channel.snippet.title };
  },
  listDestinations: null,

  async publish({ account, title, body, madeForKids, media, signal }) {
    const [video] = media;
    if (!video) throw new PublishError("YouTube needs a video");
    const file = await loadFile(video, []);
    const session = await call("youtube", UPLOAD_URL, {
      token: account.accessToken,
      signal,
      headers: { "X-Upload-Content-Length": String(file.size), "X-Upload-Content-Type": file.type },
      json: {
        snippet: { title: clean(title), description: clean(body), categoryId: CATEGORY_ID },
        status: { privacyStatus: "public", selfDeclaredMadeForKids: madeForKids },
      },
    });
    const uploadUrl = session.headers.get("location");
    if (!uploadUrl) throw new PublishError("YouTube did not accept the upload", true);

    const { id } = await callJson<{ id: string }>("youtube", uploadUrl, {
      method: "PUT",
      token: account.accessToken,
      signal,
      commits: true,
      headers: { "Content-Type": file.type },
      body: file,
    });
    return { externalId: id, url: `https://www.youtube.com/watch?v=${id}` };
  },

  async fetchMetrics({ externalId, account }) {
    const { items = [] } = await callJson<{
      items?: { statistics: { viewCount?: string; likeCount?: string; commentCount?: string } }[];
    }>("youtube", withQuery(`${API}/videos`, { part: "statistics", id: externalId }), { token: account.accessToken });
    const statistics = items[0]?.statistics;
    if (!statistics) return null;
    const { viewCount = 0, likeCount = 0, commentCount = 0 } = statistics;
    return { views: Number(viewCount), likes: Number(likeCount), comments: Number(commentCount) };
  },

  async fetchFollowers({ accessToken }) {
    const { items = [] } = await callJson<{
      items?: { statistics: { subscriberCount?: string; hiddenSubscriberCount?: boolean } }[];
    }>("youtube", withQuery(`${API}/channels`, { part: "statistics", mine: "true" }), { token: accessToken });
    const statistics = items[0]?.statistics;
    if (!statistics?.subscriberCount || statistics.hiddenSubscriberCount) return null;
    return Number(statistics.subscriberCount);
  },
};
