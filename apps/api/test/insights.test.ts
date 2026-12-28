import type { AnalyticsDto, AudienceThreadDto, NotificationDto } from "@postroom/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../src/db/client";
import { channels, followerSnapshots, metricSnapshots, notifications, postTargets } from "../src/db/schema";
import { env } from "../src/env";
import { sendMail } from "../src/lib/mailer";
import {
  findBestTimes,
  forecastEngagement,
  rankHashtags,
  writeTips,
  type PostResult,
} from "../src/modules/analytics/insights";
import { sendNotificationEmails } from "../src/modules/notifications/emails";
import { startDuePosts } from "../src/publishing/publish-due-posts";
import { syncMetrics } from "../src/publishing/sync-metrics";
import { fakeFetch } from "./fake-fetch";
import { connect, inOneHour, now, resetDatabase, signUp, type Agent } from "./helpers";

vi.mock("../src/lib/mailer", () => ({ sendMail: vi.fn(async () => {}) }));
const mails = vi.mocked(sendMail).mock;

let agent: Agent;
beforeEach(async () => {
  await resetDatabase();
  agent = await signUp("maya");
  await connect(agent, "x");
});
afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(env, { ANTHROPIC_API_KEY: undefined, PUBLISHING_MODE: "sandbox" });
});

const publish = async (body = "Hello") => {
  const saved = await agent.post("/api/posts").send({ body, platforms: ["x"], scheduledAt: now() }).expect(201);
  await Promise.all(await startDuePosts(10));
  return saved.body.id as string;
};
const dayAgo = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);

const result = (overrides: Partial<PostResult> & { rate?: number } = {}): PostResult => {
  const { rate = 0.05, ...rest } = overrides;
  const views = 1000;
  return {
    body: "",
    publishedAt: new Date("2026-01-07T12:00:00Z"),
    hasMedia: false,
    views,
    engaged: views * rate,
    byPlatform: [{ platform: "x", views, engaged: views * rate }],
    ...rest,
  };
};

describe("advice", () => {
  it("finds the best hours in the creator's own time zone", () => {
    const noon = Array.from({ length: 3 }, () => result({ rate: 0.1 }));
    const morning = Array.from({ length: 3 }, () => result({ publishedAt: new Date("2026-01-05T03:30:00Z") }));
    const [best, second] = findBestTimes([...noon, ...morning], "Asia/Kolkata");
    expect(best).toMatchObject({ weekday: 3, hour: 17, posts: 3, level: "very_high" });
    expect(second).toMatchObject({ weekday: 1, hour: 9, level: "average" });
  });

  it("stays quiet when there is too little to go on", () => {
    const few = [result(), result()];
    expect(findBestTimes(few, "UTC")).toEqual([]);
    expect(forecastEngagement(few)).toBeNull();
    expect(writeTips(few, { connected: ["x"], scheduled: 1, failed: 0 }, few[0]!.publishedAt.getTime())).toEqual([]);
  });

  it("forecasts from recent posts and compares them with earlier ones", () => {
    const earlier = Array.from({ length: 10 }, () => result({ rate: 0.04 }));
    const recent = Array.from({ length: 10 }, () => result({ rate: 0.08 }));
    expect(forecastEngagement([...earlier, ...recent])).toMatchObject({ typical: 0.08, trend: "above" });
  });

  it("ranks the creator's hashtags without counting a repeated one twice", () => {
    const ranked = rankHashtags([result({ body: "#Clay #clay", rate: 0.1 }), result({ body: "#mugs", rate: 0.02 })]);
    expect(ranked).toEqual([
      { tag: "#clay", posts: 1, rate: 0.1 },
      { tag: "#mugs", posts: 1, rate: 0.02 },
    ]);
  });

  it("rejects an unknown time zone", async () => {
    await agent.get("/api/analytics/insights?timeZone=Asia/Kolkata").expect(200);
    await agent.get("/api/analytics/insights?timeZone=Mars/Base").expect(422);
  });
});

describe("followers", () => {
  it("does not count a newly connected account as growth", async () => {
    await connect(agent, "threads");
    const rows = await db.select().from(channels);
    const id = (platform: string) => rows.find((row) => row.platform === platform)!.id;
    await db.insert(followerSnapshots).values([
      { channelId: id("x"), day: dayAgo(40), followers: 100 },
      { channelId: id("x"), day: dayAgo(3), followers: 130 },
      { channelId: id("threads"), day: dayAgo(2), followers: 5000 },
      { channelId: id("threads"), day: dayAgo(0), followers: 5010 },
    ]);
    const { followers } = (await agent.get("/api/analytics?days=30").expect(200)).body as AnalyticsDto;
    expect(followers).toMatchObject({ current: 5140, change: 40, weeklyChange: 40 });
    expect(followers.daily[0]).toEqual({ day: dayAgo(29), followers: 100 });
  });

  it("is recorded with the other numbers", async () => {
    await syncMetrics();
    await syncMetrics();
    const rows = await db.select().from(followerSnapshots);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.followers).toBeGreaterThan(0);
  });
});

describe("milestones", () => {
  it("are announced once", async () => {
    await publish();
    const old = new Date(Date.now() - 30 * 86_400_000);
    await db.update(postTargets).set({ publishedAt: old });
    await syncMetrics();
    await syncMetrics();
    const milestones = (await db.select().from(notifications)).filter(({ type }) => type === "milestone");
    expect(milestones).toHaveLength(1);
    expect(milestones[0]!.title).toMatch(/views on X/);
    expect((await db.select().from(metricSnapshots))[0]!.views).toBeGreaterThan(1000);
  });
});

describe("audience inbox", () => {
  it("shows a practice comment, takes a reply and clears its alert", async () => {
    await publish();
    const { body: threads } = await agent.get("/api/audience").expect(200);
    const [thread] = threads as AudienceThreadDto[];
    expect(thread).toMatchObject({ platform: "x", unread: 1 });
    expect((await agent.get("/api/notifications/unread")).body).toEqual({ notifications: 2, messages: 1 });

    await agent.post(`/api/audience/${thread!.id}/read`).expect(204);
    expect((await agent.get("/api/notifications/unread")).body).toEqual({ notifications: 1, messages: 0 });
    await agent.post(`/api/audience/${thread!.id}/messages`).send({ body: "Thanks!" }).expect(204);
    const { body: messages } = await agent.get(`/api/audience/${thread!.id}/messages`).expect(200);
    expect(messages.map((message: { mine: boolean }) => message.mine)).toEqual([false, true]);

    const other = await signUp("noah");
    await other.get(`/api/audience/${thread!.id}/messages`).expect(404);
    await other.post(`/api/audience/${thread!.id}/messages`).send({ body: "Hi" }).expect(404);

    env.PUBLISHING_MODE = "live";
    await agent.post(`/api/audience/${thread!.id}/messages`).send({ body: "Not sent" }).expect(409);
  });
});

describe("notification emails", () => {
  const later = () => sendNotificationEmails(Date.now() + 5 * 60_000);
  beforeEach(async () => {
    const brand = await signUp("acme", "brand");
    await brand.post("/api/conversations").send({ handle: "maya", body: "Hello" }).expect(201);
    mails.calls.length = 0;
  });

  it("go out once, and only for what is still unread after a while", async () => {
    await sendNotificationEmails();
    expect(mails.calls).toHaveLength(0);
    await Promise.all([later(), later()]);
    await later();
    expect(mails.calls).toHaveLength(1);
    expect(mails.calls[0]![0]).toMatchObject({ to: "maya@example.com", subject: "acme sent you a message" });
  });

  it("respect the setting", async () => {
    await agent.put("/api/auth/preferences").send({ emailNotifications: false }).expect(204);
    await later();
    expect(mails.calls).toHaveLength(0);
  });
});

describe("lists and search", () => {
  it("filters posts by month and counts them by status", async () => {
    await agent.post("/api/posts").send({ body: "Soon", platforms: ["x"], scheduledAt: inOneHour() }).expect(201);
    await agent.post("/api/posts").send({ body: "Draft", platforms: [], scheduledAt: null }).expect(201);
    const range = (from: number, to: number) =>
      agent
        .get("/api/posts")
        .query({
          from: new Date(Date.now() + from * 3_600_000).toISOString(),
          to: new Date(Date.now() + to * 3_600_000).toISOString(),
        })
        .expect(200);
    expect((await range(0, 2)).body).toHaveLength(1);
    expect((await range(2, 4)).body).toHaveLength(0);
    expect((await agent.get("/api/posts/counts")).body).toMatchObject({ draft: 1, scheduled: 1, failed: 0 });
  });

  it("only finds what the person may see", async () => {
    await agent.post("/api/posts").send({ body: "Raku firing", platforms: [], scheduledAt: null }).expect(201);
    expect((await agent.get("/api/search?q=raku")).body.posts).toHaveLength(1);
    expect((await agent.get("/api/search?q=%25%25")).body.posts).toHaveLength(0);
    const other = await signUp("noah", "brand");
    expect((await other.get("/api/search?q=raku").expect(200)).body).toEqual({ posts: [], conversations: [] });
  });

  it("pages and filters notifications", async () => {
    await publish();
    await agent.post("/api/notifications/read").send({}).expect(204);
    expect((await agent.get("/api/notifications?unread=true")).body).toEqual([]);
    const { body } = await agent.get("/api/notifications?limit=1&offset=1").expect(200);
    expect(body as NotificationDto[]).toHaveLength(1);
  });
});

describe("caption writer", () => {
  const ask = () => agent.post("/api/ai/captions").send({ topic: "New mugs", platforms: ["x"] });
  const answer = (overrides: object = {}) => ({
    headers: { "Content-Type": "application/json" },
    json: {
      id: "msg_1",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-6",
      stop_reason: "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
      content: [
        { type: "text", text: JSON.stringify({ captions: ["One", "Two", "Three"], hashtags: ["#mugs", "hand made"] }) },
      ],
      ...overrides,
    },
  });

  it("says when it is not set up", async () => {
    const { body } = await ask().expect(409);
    expect(body.error.code).toBe("ai_not_set_up");
  });

  it("returns captions and tidy hashtags", async () => {
    env.ANTHROPIC_API_KEY = "test-key";
    const sent = fakeFetch([["POST", "https://api.anthropic.com/v1/messages", answer()]]);
    const { body } = await ask().expect(200);
    expect(body).toEqual({ captions: ["One", "Two", "Three"], hashtags: ["#mugs", "#handmade"] });
    expect(JSON.stringify(sent[0]!.body)).toContain("hashtags that may be added later: 280");
  });

  it("explains a refusal and a bad key without leaking details", async () => {
    env.ANTHROPIC_API_KEY = "test-key";
    fakeFetch([["POST", "https://api.anthropic.com/", answer({ stop_reason: "refusal", content: [] })]]);
    expect((await ask().expect(502)).body.error.code).toBe("ai_failed");
    fakeFetch([["POST", "https://api.anthropic.com/", { status: 401, json: { error: { message: "secret detail" } } }]]);
    const { body } = await ask().expect(502);
    expect(body.error.message).not.toContain("secret");
  });
});

