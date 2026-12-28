import { PublishError } from "../publishing/publisher";
import { loadFile } from "./files";
import { callJson, toTokens, withQuery, type TokenResponse } from "./http";
import type { Integration } from "./integration";

const VERSION = "v27.0";
const API = `https://graph.facebook.com/${VERSION}`;
const VIDEO_API = `https://graph-video.facebook.com/${VERSION}`;
const VIDEO_PREFIX = "video:";

interface Page {
  id: string;
  name: string;
  access_token: string;
}

async function listPages(token: string): Promise<Page[]> {
  const url = withQuery(`${API}/me/accounts`, { fields: "id,name,access_token", limit: "100" });
  return (await callJson<{ data: Page[] }>("facebook", url, { token })).data;
}

/** Posting as a Page needs that Page's own token. */
async function findPage(userToken: string, pageId: string | null): Promise<Page> {
  const page = (await listPages(userToken)).find(({ id }) => id === pageId);
  if (!page)
    throw new PublishError("Postroom can no longer use this Facebook Page. Reconnect it in Settings.");
  return page;
}

export const facebook: Integration = {
  authorize: {
    url: `https://www.facebook.com/${VERSION}/dialog/oauth`,
    params: { scope: "pages_show_list,pages_read_engagement,pages_manage_posts,read_insights" },
    pkce: false,
  },
  needsPublicAddress: false,

  async exchangeCode({ code, redirectUri }, { clientId, clientSecret }) {
    const app = { client_id: clientId, client_secret: clientSecret };
    const short = await callJson<TokenResponse>(
      "facebook",
      withQuery(`${API}/oauth/access_token`, { ...app, redirect_uri: redirectUri, code }),
    );
    const long = await callJson<TokenResponse>(
      "facebook",
      withQuery(`${API}/oauth/access_token`, {
        ...app,
        grant_type: "fb_exchange_token",
        fb_exchange_token: short.access_token,
      }),
    );
    return toTokens(long);
  },
  // Facebook asks people to sign in again every 60 days.
  renewal: null,

  async fetchProfile(token) {
    const profile = await callJson<{ id: string; name: string }>(
      "facebook",
      withQuery(`${API}/me`, { fields: "id,name" }),
      { token },
    );
    return { id: profile.id, handle: profile.name };
  },
  listDestinations: async (token) => (await listPages(token)).map(({ id, name }) => ({ id, name })),

  async publish({ account, title, body, media, signal }) {
    const page = await findPage(account.accessToken, account.destinationId);
    const token = page.access_token;

    if (media[0]?.kind === "video") {
      const form = new FormData();
      form.set("source", await loadFile(media[0], []));
      form.set("description", body);
      if (title) form.set("title", title);
      const { id } = await callJson<{ id: string }>("facebook", `${VIDEO_API}/${page.id}/videos`, {
        token,
        signal,
        commits: true,
        body: form,
      });
      return { externalId: `${VIDEO_PREFIX}${id}`, url: `https://www.facebook.com/${page.id}/videos/${id}` };
    }

    const photos: Record<string, string> = {};
    for (const [index, attachment] of media.entries()) {
      const form = new FormData();
      form.set("source", await loadFile(attachment, ["image/jpeg", "image/png", "image/gif"]));
      form.set("published", "false");
      const { id } = await callJson<{ id: string }>("facebook", `${API}/${page.id}/photos`, {
        token,
        signal,
        body: form,
      });
      photos[`attached_media[${index}]`] = JSON.stringify({ media_fbid: id });
    }
    const { id } = await callJson<{ id: string }>("facebook", `${API}/${page.id}/feed`, {
      token,
      signal,
      commits: true,
      form: { message: body, ...photos },
    });
    return { externalId: id, url: `https://www.facebook.com/${id}` };
  },

  async fetchMetrics({ externalId, account }) {
    if (externalId.startsWith(VIDEO_PREFIX)) return null;
    // A post id starts with the id of its Page, which may not be the current one.
    const page = await findPage(account.accessToken, externalId.split("_")[0]!);
    const token = page.access_token;
    const [counts, insights] = await Promise.all([
      callJson<{ reactions?: { summary: { total_count: number } }; comments?: { summary: { total_count: number } } }>(
        "facebook",
        withQuery(`${API}/${externalId}`, {
          fields: "reactions.limit(0).summary(total_count),comments.limit(0).summary(total_count)",
        }),
        { token },
      ),
      callJson<{ data: { values: { value: number }[] }[] }>(
        "facebook",
        `${API}/${externalId}/insights/post_media_view`,
        { token },
      ),
    ]);
    return {
      views: insights.data[0]?.values[0]?.value ?? 0,
      likes: counts.reactions?.summary.total_count ?? 0,
      comments: counts.comments?.summary.total_count ?? 0,
    };
  },

  async fetchFollowers({ accessToken, destinationId }) {
    const page = await findPage(accessToken, destinationId);
    const url = withQuery(`${API}/${page.id}`, { fields: "followers_count" });
    const { followers_count } = await callJson<{ followers_count?: number }>("facebook", url, {
      token: page.access_token,
    });
    return followers_count ?? null;
  },
};
