import { callJson, toTokens, withQuery, type TokenResponse } from "./http";
import { DAY_MS, type Integration } from "./integration";
import { findPermalink, publishContainer } from "./meta-containers";

const HOST = "https://graph.threads.com";
const API = `${HOST}/v1.0`;

export const threads: Integration = {
  authorize: {
    url: "https://threads.com/oauth/authorize",
    params: { scope: "threads_basic,threads_content_publish,threads_manage_insights" },
    pkce: false,
  },
  needsPublicAddress: true,

  async exchangeCode({ code, redirectUri }, { clientId, clientSecret }) {
    const short = await callJson<TokenResponse>("threads", `${HOST}/oauth/access_token`, {
      form: {
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
      },
    });
    const url = withQuery(`${HOST}/access_token`, {
      grant_type: "th_exchange_token",
      client_secret: clientSecret,
      access_token: short.access_token,
    });
    return toTokens(await callJson<TokenResponse>("threads", url));
  },

  renewal: {
    // Tokens last 60 days and renew only while still valid.
    aheadMs: 30 * DAY_MS,
    async renew({ accessToken }) {
      const url = withQuery(`${HOST}/refresh_access_token`, {
        grant_type: "th_refresh_token",
        access_token: accessToken,
      });
      return toTokens(await callJson<TokenResponse>("threads", url));
    },
  },

  async fetchProfile(token) {
    const url = withQuery(`${API}/me`, { fields: "id,username" });
    const profile = await callJson<{ id: string; username: string }>("threads", url, { token });
    return { id: profile.id, handle: profile.username };
  },
  listDestinations: null,

  async publish(request) {
    const id = await publishContainer(
      {
        platform: "threads",
        base: API,
        createPath: "threads",
        publishPath: "threads_publish",
        statusField: "status",
        textParam: "text",
        singleVideoType: "VIDEO",
        labelsImages: true,
      },
      request,
    );
    return { externalId: id, url: await findPermalink("threads", `${API}/${id}`, request.account.accessToken) };
  },

  async fetchMetrics({ externalId, account }) {
    const url = withQuery(`${API}/${externalId}/insights`, { metric: "views,likes,replies" });
    const { data } = await callJson<{ data: { name: string; values: { value: number }[] }[] }>("threads", url, {
      token: account.accessToken,
    });
    const read = (name: string) => data.find((metric) => metric.name === name)?.values[0]?.value ?? 0;
    return { views: read("views"), likes: read("likes"), comments: read("replies") };
  },

  async fetchFollowers({ accessToken }) {
    const url = withQuery(`${API}/me/threads_insights`, { metric: "followers_count" });
    const { data } = await callJson<{ data: { total_value?: { value: number } }[] }>("threads", url, {
      token: accessToken,
    });
    return data[0]?.total_value?.value ?? null;
  },
};
