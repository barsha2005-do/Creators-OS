import { callJson, toTokens, withQuery, type TokenResponse } from "./http";
import { DAY_MS, type Integration } from "./integration";
import { findPermalink, publishContainer } from "./meta-containers";

const HOST = "https://graph.instagram.com";
const API = `${HOST}/v27.0`;

/** Some Instagram endpoints wrap their one result in a list. */
type MaybeWrapped<T> = T | { data: T[] };
const unwrap = <T extends object>(body: MaybeWrapped<T>): T =>
  "data" in body && Array.isArray(body.data) ? body.data[0]! : (body as T);

export const instagram: Integration = {
  authorize: {
    url: "https://www.instagram.com/oauth/authorize",
    params: {
      scope: "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights",
    },
    pkce: false,
  },
  needsPublicAddress: true,

  async exchangeCode({ code, redirectUri }, { clientId, clientSecret }) {
    const short = unwrap(
      await callJson<MaybeWrapped<TokenResponse>>("instagram", "https://api.instagram.com/oauth/access_token", {
        form: {
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          client_id: clientId,
          client_secret: clientSecret,
        },
      }),
    );
    const url = withQuery(`${HOST}/access_token`, {
      grant_type: "ig_exchange_token",
      client_secret: clientSecret,
      access_token: short.access_token,
    });
    return toTokens(await callJson<TokenResponse>("instagram", url));
  },

  renewal: {
    // Tokens last 60 days and renew only while still valid.
    aheadMs: 30 * DAY_MS,
    async renew({ accessToken }) {
      const url = withQuery(`${HOST}/refresh_access_token`, {
        grant_type: "ig_refresh_token",
        access_token: accessToken,
      });
      return toTokens(await callJson<TokenResponse>("instagram", url));
    },
  },

  async fetchProfile(token) {
    const profile = unwrap(
      await callJson<MaybeWrapped<{ user_id: string | number; username: string }>>(
        "instagram",
        withQuery(`${API}/me`, { fields: "user_id,username" }),
        { token },
      ),
    );
    return { id: String(profile.user_id), handle: profile.username };
  },
  listDestinations: null,

  async publish(request) {
    const id = await publishContainer(
      {
        platform: "instagram",
        base: API,
        createPath: "media",
        publishPath: "media_publish",
        statusField: "status_code",
        textParam: "caption",
        singleVideoType: "REELS",
        labelsImages: false,
      },
      request,
    );
    return { externalId: id, url: await findPermalink("instagram", `${API}/${id}`, request.account.accessToken) };
  },

  async fetchMetrics({ externalId, account }) {
    const token = account.accessToken;
    const [counts, insights] = await Promise.all([
      callJson<{ like_count?: number; comments_count?: number }>(
        "instagram",
        withQuery(`${API}/${externalId}`, { fields: "like_count,comments_count" }),
        { token },
      ),
      callJson<{ data: { values: { value: number }[] }[] }>(
        "instagram",
        withQuery(`${API}/${externalId}/insights`, { metric: "views" }),
        { token },
      ),
    ]);
    const views = insights.data[0]?.values[0]?.value;
    if (views === undefined) return null;
    return { views, likes: counts.like_count ?? 0, comments: counts.comments_count ?? 0 };
  },

  async fetchFollowers({ accessToken }) {
    const url = withQuery(`${API}/me`, { fields: "followers_count" });
    const profile = unwrap(
      await callJson<MaybeWrapped<{ followers_count?: number }>>("instagram", url, { token: accessToken }),
    );
    return profile.followers_count ?? null;
  },
};
