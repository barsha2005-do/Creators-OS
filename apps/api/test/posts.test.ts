import type { NotificationDto, PostDto } from "@postroom/shared";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../src/db/client";
import { metricSnapshots, posts, postTargets } from "../src/db/schema";
import { startDuePosts } from "../src/publishing/publish-due-posts";
import { PublishError, type Publisher, type PublisherLookup } from "../src/publishing/publisher";
import { connect, inOneHour, now, resetDatabase, signUp, type Agent } from "./helpers";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

const publishDuePosts = async (lookup?: PublisherLookup) => Promise.all(await startDuePosts(10, lookup));

let agent: Agent;
beforeEach(async () => {
  await resetDatabase();
  agent = await signUp("maya");
  await connect(agent, "x");
  await connect(agent, "linkedin");
});

const save = (body: object) =>
  agent.post("/api/posts").send({ body: "Hello", platforms: ["x"], scheduledAt: null, ...body });
const load = async (id: string) => (await agent.get(`/api/posts/${id}`).expect(200)).body as PostDto;
const latestNotification = async () => ((await agent.get("/api/notifications")).body as NotificationDto[])[0];

function fakePublisher(publish: Publisher["publish"]) {
  const publisher: Publisher = {
    publish: vi.fn(publish),
    fetchMetrics: async () => ({ views: 0, likes: 0, comments: 0 }),
    fetchFollowers: async () => null,
  };
  return { publisher, lookup: () => publisher };
}

describe("scheduling", () => {
  it("schedules one post to several platforms", async () => {
    const { body } = await save({ platforms: ["x", "linkedin"], scheduledAt: inOneHour() }).expect(201);
    expect(body.status).toBe("scheduled");
    expect(body.targets).toHaveLength(2);
  });

  it("explains what each platform is missing", async () => {
    await connect(agent, "instagram");
    const { body } = await save({ platforms: ["x", "instagram", "youtube"], scheduledAt: inOneHour() }).expect(422);
    expect(body.error.fields).toEqual({
      "platforms.instagram": "Attach a photo or video",
      "platforms.youtube": "Connect YouTube first",
    });
  });

  it("rejects a past time and an empty platform list", async () => {
    await save({ scheduledAt: "2020-01-01T00:00:00Z" }).expect(422);
    await save({ platforms: [], scheduledAt: inOneHour() }).expect(422);
  });

  it("allows an unfinished draft", async () => {
    const { body } = await save({ body: "", platforms: ["youtube"] }).expect(201);
    expect(body.status).toBe("draft");
  });

  it("hides posts from other people", async () => {
    const { body } = await save({}).expect(201);
    const other = await signUp("noah");
    await other.get(`/api/posts/${body.id}`).expect(404);
    await other.delete(`/api/posts/${body.id}`).expect(404);
  });

  it("keeps a channel connected while posts depend on it", async () => {
    await save({ scheduledAt: inOneHour() }).expect(201);
    const { body: channels } = await agent.get("/api/channels");
    const x = channels.find((channel: { platform: string }) => channel.platform === "x");
    await agent.delete(`/api/channels/${x.id}`).expect(409);
  });
});

describe("publishing", () => {
  it("sends only posts that are due, and notifies the creator", async () => {
    const due = (await save({ scheduledAt: now() }).expect(201)).body;
    const later = (await save({ scheduledAt: inOneHour() }).expect(201)).body;
    await publishDuePosts();

    expect((await load(due.id)).status).toBe("published");
    expect((await load(later.id)).status).toBe("scheduled");
    expect(await latestNotification()).toMatchObject({ type: "post_published", title: "Posted to X (Twitter)" });
    await agent
      .put(`/api/posts/${due.id}`)
      .send({ body: "Edited", platforms: ["x"], scheduledAt: null })
      .expect(409);
  });

  it("sends each post once when several workers run together", async () => {
    await save({ scheduledAt: now() }).expect(201);
    const { publisher, lookup } = fakePublisher(async () => ({ externalId: "1", url: null }));
    await Promise.all([publishDuePosts(lookup), publishDuePosts(lookup), publishDuePosts(lookup)]);
    expect(publisher.publish).toHaveBeenCalledTimes(1);
  });

  it("reports a partial failure and retries only what failed", async () => {
    const { body } = await save({ platforms: ["x", "linkedin"], scheduledAt: now() }).expect(201);
    const good = fakePublisher(async () => ({ externalId: "1", url: null })).publisher;
    const bad = fakePublisher(async () => {
      throw new PublishError("Reconnect the account");
    }).publisher;
    await publishDuePosts((platform) => (platform === "x" ? bad : good));

    const post = await load(body.id);
    expect(post.status).toBe("partially_published");
    expect(post.targets.find((target) => target.platform === "x")?.error).toBe("Reconnect the account");

    await agent.post(`/api/posts/${body.id}/retry`).expect(200);
    const retry = fakePublisher(async () => ({ externalId: "2", url: null }));
    await publishDuePosts(retry.lookup);
    expect(retry.publisher.publish).toHaveBeenCalledTimes(1);
    expect((await load(body.id)).status).toBe("published");
  });

  it("repeats an attempt only when the platform certainly has nothing", async () => {
    await save({ scheduledAt: now() }).expect(201);
    const unsure = fakePublisher(async () => {
      throw new Error("socket hang up");
    });
    await publishDuePosts(unsure.lookup);
    expect(unsure.publisher.publish).toHaveBeenCalledTimes(1);

    const { body } = await save({ scheduledAt: now() }).expect(201);
    let calls = 0;
    const busy = fakePublisher(async () => {
      if (++calls === 1) throw new PublishError("Busy", true);
      return { externalId: "1", url: null };
    });
    await publishDuePosts(busy.lookup);
    expect((await load(body.id)).status).toBe("published");
  });

  it("fails an interrupted post rather than sending it again", async () => {
    const { body } = await save({ scheduledAt: now() }).expect(201);
    await db
      .update(posts)
      .set({ status: "publishing", claimedAt: new Date(Date.now() - 3_600_000) })
      .where(eq(posts.id, body.id));
    const { publisher, lookup } = fakePublisher(async () => ({ externalId: "1", url: null }));
    await publishDuePosts(lookup);
    expect(publisher.publish).not.toHaveBeenCalled();
    expect((await load(body.id)).status).toBe("failed");
  });
});

describe("media", () => {
  it("accepts a photo and only shows it to its owner", async () => {
    const { body: item } = await agent.post("/api/media").attach("file", PNG, "pot.png").expect(201);
    expect(item.kind).toBe("image");
    await agent
      .get(item.url)
      .expect("Content-Type", /image\/png/)
      .expect(200);
    await (await signUp("noah")).get(item.url).expect(404);

    await connect(agent, "instagram");
    await save({ platforms: ["instagram"], mediaIds: [item.id], scheduledAt: inOneHour() }).expect(201);
  });

  it("keeps several files in the chosen order", async () => {
    const upload = async (name: string) =>
      (await agent.post("/api/media").attach("file", PNG, name).expect(201)).body.id as string;
    const [first, second, third] = [await upload("1.png"), await upload("2.png"), await upload("3.png")];
    const { body: post } = await save({ mediaIds: [third, first] }).expect(201);
    expect(post.media.map((item: { name: string }) => item.name)).toEqual(["3.png", "1.png"]);

    const edited = await agent
      .put(`/api/posts/${post.id}`)
      .send({ body: "Hi", platforms: ["x"], scheduledAt: null, mediaIds: [second, third, first] })
      .expect(200);
    expect(edited.body.media.map((item: { name: string }) => item.name)).toEqual(["2.png", "3.png", "1.png"]);
  });

  it("does not attach another person's file", async () => {
    const { body: item } = await agent.post("/api/media").attach("file", PNG, "pot.png").expect(201);
    const other = await signUp("noah");
    await other
      .post("/api/posts")
      .send({ platforms: [], scheduledAt: null, mediaIds: [item.id] })
      .expect(404);
  });

  it("rejects a script renamed to look like a photo", async () => {
    await agent.post("/api/media").attach("file", Buffer.from("<script>alert(1)</script>"), "pot.png").expect(422);
  });
});

describe("analytics", () => {
  it("turns running totals into daily gains and compares periods", async () => {
    const { body: post } = await save({ scheduledAt: now() }).expect(201);
    const [target] = await db.select().from(postTargets).where(eq(postTargets.postId, post.id));
    const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
    await db.insert(metricSnapshots).values([
      { targetId: target!.id, day: day(8), views: 100, likes: 10, comments: 1 },
      { targetId: target!.id, day: day(1), views: 150, likes: 12, comments: 1 },
      { targetId: target!.id, day: day(0), views: 175, likes: 15, comments: 2 },
    ]);

    const { body } = await agent.get("/api/analytics?days=7").expect(200);
    expect(body.totals).toEqual({ views: 75, likes: 5, comments: 1 });
    expect(body.previous).toEqual({ views: 100, likes: 10, comments: 1 });
    expect(body.daily).toHaveLength(7);
    expect(body.daily.at(-1)).toMatchObject({ day: day(0), views: 25 });
    expect(body.byPlatform).toEqual([{ platform: "x", views: 75, likes: 5, comments: 1, rate: 6 / 75 }]);
    expect(body.engagement).toEqual({ rate: 6 / 75, previous: 11 / 100 });
    expect(body.engagementOverTime.at(-1)).toEqual({ day: day(0), rates: { x: 4 / 25 } });
    expect(body.topPosts[0]).toMatchObject({ id: post.id, platforms: ["x"] });
    await agent.get("/api/analytics?days=12").expect(422);
  });
});
