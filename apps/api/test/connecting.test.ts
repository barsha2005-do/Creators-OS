import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../src/db/client";
import { channels, notifications } from "../src/db/schema";
import { env } from "../src/env";
import { openAccount } from "../src/modules/channels/accounts";
import { fakeFetch } from "./fake-fetch";
import { inOneHour, resetDatabase, signUp, type Agent } from "./helpers";

const X = "https://api.x.com/2";
const profile = { json: { data: { id: "42", username: "maya_x" } } };
const freshToken = { json: { access_token: "access-1", refresh_token: "refresh-1", expires_in: 7200 } };

let agent: Agent;
beforeEach(async () => {
  Object.assign(env, { PUBLISHING_MODE: "live", X_CLIENT_ID: "id", X_CLIENT_SECRET: "secret" });
  Object.assign(env, { PINTEREST_CLIENT_ID: "id", PINTEREST_CLIENT_SECRET: "secret" });
  await resetDatabase();
  agent = await signUp("maya");
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => void Object.assign(env, { PUBLISHING_MODE: "sandbox" }));

/** Starts connecting and returns the address the browser would be sent to. */
async function begin(platform = "x", who = agent) {
  const { body } = await who.post(`/api/channels/${platform}/authorize`).expect(200);
  return new URL(body.url);
}
async function comeBack(query: Record<string, string>, platform = "x", who = agent) {
  const { headers } = await who.get(`/api/oauth/${platform}/callback`).query(query).expect(303);
  return new URL(headers.location!);
}
async function connectX() {
  fakeFetch([
    ["POST", `${X}/oauth2/token`, freshToken],
    ["GET", `${X}/users/me`, profile],
  ]);
  const state = (await begin()).searchParams.get("state")!;
  await comeBack({ code: "code", state });
  const [channel] = await db.select().from(channels);
  return channel!;
}

describe("connecting an account", () => {
  it("completes the sign-in and stores the tokens encrypted", async () => {
    const sent = fakeFetch([
      ["POST", `${X}/oauth2/token`, freshToken],
      ["GET", `${X}/users/me`, profile],
    ]);
    const url = await begin();
    expect(url.origin + url.pathname).toBe("https://x.com/i/oauth2/authorize");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: "id",
      redirect_uri: "http://localhost:3100/api/oauth/x/callback",
      code_challenge_method: "S256",
    });

    const result = await comeBack({ code: "code", state: url.searchParams.get("state")! });
    expect(result.pathname + result.search).toBe("/settings?platform=x");
    expect(sent[0]!.body).toMatchObject({ code: "code", code_verifier: expect.any(String) });

    const [channel] = await db.select().from(channels);
    expect(channel).toMatchObject({ accountId: "42", handle: "maya_x" });
    expect(channel!.accessToken).not.toContain("access-1");
    const { body } = await agent.get("/api/channels");
    expect(body).toMatchObject([{ platform: "x", status: "connected", expiresAt: null }]);
    expect(JSON.stringify(body)).not.toContain("oken");
  });

  it("rejects a forged state, a cancelled sign-in and another person's attempt", async () => {
    fakeFetch([]);
    const state = (await begin()).searchParams.get("state")!;
    expect((await comeBack({ code: "code", state: "forged" })).searchParams.get("error")).toBe("expired");
    // The attempt is spent, even with the right state.
    expect((await comeBack({ code: "code", state })).searchParams.get("error")).toBe("expired");

    const again = (await begin()).searchParams.get("state")!;
    expect((await comeBack({ error: "access_denied", state: again })).searchParams.get("error")).toBe("denied");
    const other = await signUp("noah");
    const third = (await begin()).searchParams.get("state")!;
    expect((await comeBack({ code: "code", state: third }, "x", other)).searchParams.get("error")).toBe("expired");
    expect(await db.select().from(channels)).toHaveLength(0);
  });

  it("needs a board on Pinterest, and lets the creator change it", async () => {
    let boards = [] as { id: string; name: string }[];
    fakeFetch([
      [
        "POST",
        "https://api.pinterest.com/v5/oauth/token",
        { json: { access_token: "a", refresh_token: "r", expires_in: 2_592_000 } },
      ],
      ["GET", "https://api.pinterest.com/v5/user_account", { json: { username: "maya" } }],
      ["GET", "https://api.pinterest.com/v5/boards", () => ({ json: { items: boards } })],
    ]);
    const attempt = async () =>
      comeBack({ code: "c", state: (await begin("pinterest")).searchParams.get("state")! }, "pinterest");
    expect((await attempt()).searchParams.get("error")).toBe("no_destination");

    boards = [
      { id: "b1", name: "Mugs" },
      { id: "b2", name: "Bowls" },
    ];
    expect((await attempt()).searchParams.has("error")).toBe(false);
    const [channel] = (await agent.get("/api/channels")).body;
    expect(channel.destination).toEqual({ id: "b1", name: "Mugs" });
    const changed = await agent
      .put(`/api/channels/${channel.id}/destination`)
      .send({ destinationId: "b2" })
      .expect(200);
    expect(changed.body.destination.name).toBe("Bowls");
    await agent.put(`/api/channels/${channel.id}/destination`).send({ destinationId: "nope" }).expect(422);
  });

  it("says why a platform is unavailable", async () => {
    const { body } = await agent.get("/api/channels/unavailable").expect(200);
    expect(body).toMatchObject({ tiktok: expect.stringContaining("not supported"), youtube: expect.any(String) });
    expect(body).not.toHaveProperty("x");
    await agent.post("/api/channels/tiktok/authorize").expect(409);
    await agent.put("/api/channels").send({ platform: "x", handle: "me" }).expect(409);
  });
});

describe("staying connected", () => {
  const expireNow = (id: string) => db.update(channels).set({ tokenExpiresAt: new Date() }).where(eq(channels.id, id));

  it("renews once even when two posts need the account together", async () => {
    const { id } = await connectX();
    await expireNow(id);
    const sent = fakeFetch([
      [
        "POST",
        `${X}/oauth2/token`,
        { json: { access_token: "access-2", refresh_token: "refresh-2", expires_in: 7200 } },
      ],
    ]);
    const accounts = await Promise.all([openAccount(id), openAccount(id)]);
    expect(accounts.map(({ accessToken }) => accessToken)).toEqual(["access-2", "access-2"]);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.body).toMatchObject({ grant_type: "refresh_token", refresh_token: "refresh-1" });
  });

  it("asks the creator to reconnect once the platform refuses", async () => {
    const { id } = await connectX();
    await expireNow(id);
    fakeFetch([["POST", `${X}/oauth2/token`, { status: 400, json: { error: "invalid_grant" } }]]);
    await expect(openAccount(id)).rejects.toThrow("Reconnect X (Twitter)");

    expect((await agent.get("/api/channels")).body[0].status).toBe("reconnect");
    expect(await db.select().from(notifications)).toMatchObject([{ type: "channel_expired", href: "/settings" }]);
    const { body } = await agent
      .post("/api/posts")
      .send({ body: "Hi", platforms: ["x"], scheduledAt: inOneHour() })
      .expect(422);
    expect(body.error.fields["platforms.x"]).toBe("Connect X (Twitter) first");
  });

  it("keeps the account through an outage", async () => {
    const { id } = await connectX();
    await expireNow(id);
    fakeFetch([["POST", `${X}/oauth2/token`, { status: 503 }]]);
    await expect(openAccount(id)).rejects.toMatchObject({ temporary: true });
    expect((await agent.get("/api/channels")).body[0].status).toBe("connected");
  });
});
