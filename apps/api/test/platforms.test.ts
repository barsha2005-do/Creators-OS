import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import sharp from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { publicLink } from "../src/platforms/files";
import { pace } from "../src/platforms/http";
import { facebook } from "../src/platforms/facebook";
import { instagram } from "../src/platforms/instagram";
import { escapeCommentary, linkedin } from "../src/platforms/linkedin";
import { pinterest } from "../src/platforms/pinterest";
import { reddit } from "../src/platforms/reddit";
import { threads } from "../src/platforms/threads";
import { x } from "../src/platforms/x";
import { youtube } from "../src/platforms/youtube";
import { PublishError, type Attachment, type PublishRequest } from "../src/publishing/publisher";
import { fakeFetch } from "./fake-fetch";
import { app, resetDatabase, signUp } from "./helpers";

const CHUNK = 4 * 1024 * 1024;
let photo: Attachment;
let webp: Attachment;
let video: Attachment;

beforeAll(async () => {
  pace.pollMs = 1;
  await resetDatabase();
  const folder = await mkdtemp(path.join(os.tmpdir(), "postroom-platforms-"));
  const image = sharp({ create: { width: 40, height: 30, channels: 3, background: "teal" } });
  const files = {
    png: await image.png().toBuffer(),
    webp: await image.webp().toBuffer(),
    mp4: Buffer.alloc(CHUNK + 5),
  };
  for (const [name, bytes] of Object.entries(files)) await writeFile(path.join(folder, name), bytes);
  photo = { id: "photo", path: path.join(folder, "png"), mimeType: "image/png", kind: "image" };
  webp = { id: "webp", path: path.join(folder, "webp"), mimeType: "image/webp", kind: "image" };
  video = { id: "video", path: path.join(folder, "mp4"), mimeType: "video/mp4", kind: "video" };
});
afterEach(() => vi.unstubAllGlobals());

const post = (overrides: Partial<PublishRequest> = {}): PublishRequest => ({
  targetId: "target",
  account: { id: "42", handle: "maya", accessToken: "token", destinationId: "dest" },
  title: "Title",
  body: "Hello",
  community: "pottery",
  madeForKids: false,
  media: [],
  signal: AbortSignal.timeout(5_000),
  ...overrides,
});

describe("X", () => {
  const API = "https://api.x.com/2";
  it("uploads a video in chunks, waits for it, then posts", async () => {
    let checks = 0;
    const sent = fakeFetch([
      ["POST", `${API}/media/upload/initialize`, { json: { data: { id: "m1" } } }],
      ["POST", `${API}/media/upload/m1/append`, {}],
      [
        "POST",
        `${API}/media/upload/m1/finalize`,
        { json: { data: { id: "m1", processing_info: { state: "pending" } } } },
      ],
      [
        "GET",
        `${API}/media/upload?command=STATUS&media_id=m1`,
        () => ({
          json: { data: { id: "m1", processing_info: { state: ++checks < 2 ? "in_progress" : "succeeded" } } },
        }),
      ],
      ["POST", `${API}/tweets`, { status: 201, json: { data: { id: "99" } } }],
    ]);
    const receipt = await x.publish(post({ media: [video] }));
    expect(receipt).toEqual({ externalId: "99", url: "https://x.com/maya/status/99" });
    expect(sent[0]!.body).toEqual({ media_type: "video/mp4", total_bytes: CHUNK + 5, media_category: "tweet_video" });
    expect(sent.filter(({ url }) => url.endsWith("/append"))).toHaveLength(2);
    expect(sent.at(-1)!.body).toEqual({ text: "Hello", media: { media_ids: ["m1"] } });
    expect(sent.at(-1)!.headers.get("authorization")).toBe("Bearer token");
  });

  it("tells a refusal apart from an unknown outcome", async () => {
    fakeFetch([["POST", `${API}/tweets`, { status: 403, json: { detail: "Duplicate content" } }]]);
    await expect(x.publish(post())).rejects.toMatchObject({
      message: "X (Twitter) said: Duplicate content",
      temporary: false,
    });

    fakeFetch([["POST", `${API}/tweets`, { status: 503 }]]);
    const error = await x.publish(post()).catch((reason: unknown) => reason);
    expect(error).not.toBeInstanceOf(PublishError);
  });

  it("may repeat an upload that failed before anything was posted", async () => {
    fakeFetch([["POST", `${API}/media/upload/initialize`, { status: 503 }]]);
    await expect(x.publish(post({ media: [photo] }))).rejects.toMatchObject({ temporary: true });
  });
});

describe("LinkedIn", () => {
  const API = "https://api.linkedin.com/rest";
  it("escapes markup characters", () => {
    expect(escapeCommentary("Mug (blue) #1_a")).toBe("Mug \\(blue\\) \\#1\\_a");
  });

  it("posts several photos, converting formats it does not take", async () => {
    let count = 0;
    const sent = fakeFetch([
      [
        "POST",
        `${API}/images?action=initializeUpload`,
        () => ({ json: { value: { uploadUrl: `https://upload.example/${++count}`, image: `urn:li:image:${count}` } } }),
      ],
      ["PUT", "https://upload.example/", { status: 201 }],
      ["POST", `${API}/posts`, { status: 201, headers: { "x-restli-id": "urn:li:share:7" } }],
    ]);
    const receipt = await linkedin.publish(post({ media: [photo, webp] }));
    expect(receipt.externalId).toBe("urn:li:share:7");
    const uploads = sent.filter(({ method }) => method === "PUT").map(({ body }) => (body as File).type);
    expect(uploads).toEqual(["image/png", "image/jpeg"]);
    expect(sent.at(-1)!.body).toMatchObject({
      author: "urn:li:person:42",
      content: { multiImage: { images: [{ id: "urn:li:image:1" }, { id: "urn:li:image:2" }] } },
    });
  });

  it("uploads a video in the parts it is told to", async () => {
    const sent = fakeFetch([
      [
        "POST",
        `${API}/videos?action=initializeUpload`,
        {
          json: {
            value: {
              video: "urn:li:video:1",
              uploadToken: "",
              uploadInstructions: [
                { uploadUrl: "https://upload.example/a", firstByte: 0, lastByte: CHUNK - 1 },
                { uploadUrl: "https://upload.example/b", firstByte: CHUNK, lastByte: CHUNK + 4 },
              ],
            },
          },
        },
      ],
      ["PUT", "https://upload.example/", ({ url }) => ({ headers: { etag: `"${url.at(-1)}"` } })],
      ["POST", `${API}/videos?action=finalizeUpload`, {}],
      ["GET", `${API}/videos/urn%3Ali%3Avideo%3A1`, { status: 403 }],
      ["POST", `${API}/posts`, { status: 201, headers: { "x-restli-id": "urn:li:ugcPost:8" } }],
    ]);
    await linkedin.publish(post({ media: [video] }));
    expect(sent.filter(({ method }) => method === "PUT").map(({ body }) => (body as Blob).size)).toEqual([CHUNK, 5]);
    expect(sent.find(({ url }) => url.includes("finalize"))!.body).toMatchObject({
      finalizeUploadRequest: { uploadedPartIds: ["a", "b"] },
    });
  });
});

describe("YouTube", () => {
  it("starts an upload session, sends the file and passes on the audience choice", async () => {
    const sent = fakeFetch([
      ["POST", "https://www.googleapis.com/upload/", { headers: { location: "https://upload.example/session" } }],
      ["PUT", "https://upload.example/session", { status: 201, json: { id: "vid" } }],
    ]);
    const receipt = await youtube.publish(post({ title: "A <b> title", madeForKids: true, media: [video] }));
    expect(receipt.url).toBe("https://www.youtube.com/watch?v=vid");
    expect(sent[0]!.body).toMatchObject({
      snippet: { title: "A b title" },
      status: { privacyStatus: "public", selfDeclaredMadeForKids: true },
    });
    expect((sent[1]!.body as Blob).size).toBe(CHUNK + 5);
  });
});

describe("Instagram and Threads", () => {
  it("publishes a carousel after every part is ready", async () => {
    const API = "https://graph.instagram.com/v27.0";
    let created = 0;
    let checks = 0;
    const sent = fakeFetch([
      ["POST", `${API}/42/media_publish`, { json: { id: "final" } }],
      ["POST", `${API}/42/media`, () => ({ json: { id: `c${++created}` } })],
      ["GET", `${API}/c`, () => ({ json: { status_code: ++checks === 1 ? "IN_PROGRESS" : "FINISHED" } })],
      ["GET", `${API}/final`, { json: { permalink: "https://www.instagram.com/p/abc/" } }],
    ]);
    const receipt = await instagram.publish(post({ media: [photo, video] }));
    expect(receipt).toEqual({ externalId: "final", url: "https://www.instagram.com/p/abc/" });
    const containers = sent.filter(({ url }) => url === `${API}/42/media`).map(({ body }) => body);
    expect(containers).toEqual([
      { image_url: expect.stringContaining("/api/public-media/photo?"), is_carousel_item: "true" },
      { media_type: "VIDEO", video_url: expect.stringContaining("/video?"), is_carousel_item: "true" },
      { media_type: "CAROUSEL", children: "c1,c2", caption: "Hello" },
    ]);
    expect(sent.find(({ url }) => url.endsWith("media_publish"))!.body).toEqual({ creation_id: "c3" });
  });

  it("posts plain text to Threads and stops when processing fails", async () => {
    const API = "https://graph.threads.com/v1.0";
    const routes = (status: string) =>
      fakeFetch([
        ["POST", `${API}/42/threads_publish`, { json: { id: "t1" } }],
        ["POST", `${API}/42/threads`, { json: { id: "c1" } }],
        ["GET", `${API}/c1`, { json: { status } }],
        ["GET", `${API}/t1`, { status: 500 }],
      ]);
    const sent = routes("FINISHED");
    // The link could not be read, but the post is out.
    expect(await threads.publish(post())).toEqual({ externalId: "t1", url: null });
    expect(sent[0]!.body).toEqual({ media_type: "TEXT", text: "Hello" });

    routes("ERROR");
    await expect(threads.publish(post())).rejects.toBeInstanceOf(PublishError);
  });

  it("reads tokens and profiles whether or not they are wrapped in a list", async () => {
    fakeFetch([
      ["POST", "https://api.instagram.com/oauth/access_token", { json: { data: [{ access_token: "short" }] } }],
      ["GET", "https://graph.instagram.com/access_token", { json: { access_token: "long", expires_in: 5_183_944 } }],
      ["GET", "https://graph.instagram.com/v27.0/me", { json: { user_id: 42, username: "maya" } }],
    ]);
    const grant = { code: "c", redirectUri: "r", verifier: "v" };
    const tokens = await instagram.exchangeCode(grant, { clientId: "id", clientSecret: "secret" });
    expect(tokens.accessToken).toBe("long");
    expect(await instagram.fetchProfile("long")).toEqual({ id: "42", handle: "maya" });
  });

  it("serves files as JPEG, but only through a valid link", async () => {
    const agent = await signUp("maya");
    const { body: file } = await agent.post("/api/media").attach("file", photo.path, "pot.png").expect(201);
    const { pathname, search } = new URL(publicLink(file.id));
    await request(app).get(`${pathname}${search}`).expect("Content-Type", "image/jpeg").expect(200);
    await request(app).get(pathname).expect(404);
    await request(app)
      .get(`${pathname}${search.replace(/expires=\d/, "expires=9")}`)
      .expect(404);
  });
});

describe("Facebook", () => {
  const API = "https://graph.facebook.com/v27.0";
  const pages = { json: { data: [{ id: "dest", name: "Studio", access_token: "page-token" }] } };
  it("posts several photos as the chosen Page", async () => {
    let count = 0;
    const sent = fakeFetch([
      ["GET", `${API}/me/accounts`, pages],
      ["POST", `${API}/dest/photos`, () => ({ json: { id: `p${++count}` } })],
      ["POST", `${API}/dest/feed`, { json: { id: "dest_1" } }],
    ]);
    const receipt = await facebook.publish(post({ media: [photo, webp] }));
    expect(receipt.externalId).toBe("dest_1");
    expect(sent.at(-1)!.headers.get("authorization")).toBe("Bearer page-token");
    expect(sent.at(-1)!.body).toEqual({
      message: "Hello",
      "attached_media[0]": '{"media_fbid":"p1"}',
      "attached_media[1]": '{"media_fbid":"p2"}',
    });
  });

  it("asks to reconnect when the Page is gone", async () => {
    fakeFetch([["GET", `${API}/me/accounts`, { json: { data: [] } }]]);
    await expect(facebook.publish(post())).rejects.toThrow(/Reconnect/);
  });
});

describe("Reddit", () => {
  const API = "https://oauth.reddit.com/api";
  const url = "https://www.reddit.com/r/pottery/comments/abc12/title/";
  it("posts text, and shows the reason when the subreddit refuses", async () => {
    const sent = fakeFetch([["POST", `${API}/submit`, { json: { json: { errors: [], data: { url } } } }]]);
    expect(await reddit.publish(post())).toEqual({ externalId: "t3_abc12", url });
    expect(sent[0]!.body).toMatchObject({ kind: "self", sr: "pottery", title: "Title", text: "Hello" });

    const errors = [["SUBREDDIT_NOTALLOWED", "you aren't allowed to post there", "sr"]];
    fakeFetch([["POST", `${API}/submit`, { json: { json: { errors } } }]]);
    await expect(reddit.publish(post())).rejects.toThrow("Reddit said: you aren't allowed to post there");
  });

  it("posts several photos as a gallery", async () => {
    let count = 0;
    const sent = fakeFetch([
      [
        "POST",
        `${API}/media/asset.json`,
        () => ({
          json: {
            args: { action: "//uploads.example", fields: [{ name: "key", value: "k" }] },
            asset: { asset_id: `a${++count}` },
          },
        }),
      ],
      ["POST", "https://uploads.example", { status: 201 }],
      ["POST", `${API}/submit_gallery_post.json`, { json: { json: { errors: [], data: { url } } } }],
    ]);
    await reddit.publish(post({ media: [photo, photo] }));
    expect(sent.at(-1)!.body).toMatchObject({ items: [{ media_id: "a1" }, { media_id: "a2" }] });
  });
});

describe("Pinterest", () => {
  const API = "https://api.pinterest.com/v5";
  it("pins photos to the chosen board", async () => {
    const sent = fakeFetch([["POST", `${API}/pins`, { status: 201, json: { id: "pin" } }]]);
    const receipt = await pinterest.publish(post({ media: [photo, webp] }));
    expect(receipt.url).toBe("https://www.pinterest.com/pin/pin/");
    expect(sent[0]!.body).toMatchObject({
      board_id: "dest",
      media_source: {
        source_type: "multiple_image_base64",
        items: [{ content_type: "image/png" }, { content_type: "image/jpeg" }],
      },
    });
  });

  it("uploads a video without sending the token to the storage server", async () => {
    const sent = fakeFetch([
      [
        "POST",
        `${API}/media`,
        { json: { media_id: "m1", upload_url: "https://uploads.example", upload_parameters: { key: "k" } } },
      ],
      ["POST", "https://uploads.example", { status: 204 }],
      ["GET", `${API}/media/m1`, { json: { status: "succeeded" } }],
      ["POST", `${API}/pins`, { status: 201, json: { id: "pin" } }],
    ]);
    await pinterest.publish(post({ media: [video] }));
    expect(sent[1]!.headers.get("authorization")).toBeNull();
    expect(sent.at(-1)!.body).toMatchObject({ media_source: { source_type: "video_id", media_id: "m1" } });
  });
});

describe("numbers", () => {
  it("maps each platform's fields to views, likes and comments", async () => {
    const ask = (externalId: string) => ({ externalId, publishedAt: new Date(), account: post().account });
    fakeFetch([
      [
        "GET",
        "https://api.x.com/2/tweets/1",
        { json: { data: { public_metrics: { impression_count: 9, like_count: 3, reply_count: 1 } } } },
      ],
      [
        "GET",
        "https://www.googleapis.com/youtube/v3/videos",
        { json: { items: [{ statistics: { viewCount: "9", likeCount: "3", commentCount: "1" } }] } },
      ],
      ["GET", "https://api.pinterest.com/v5/pins/1", { json: { pin_metrics: null } }],
    ]);
    const expected = { views: 9, likes: 3, comments: 1 };
    expect(await x.fetchMetrics(ask("1"))).toEqual(expected);
    expect(await youtube.fetchMetrics(ask("1"))).toEqual(expected);
    expect(await pinterest.fetchMetrics(ask("1"))).toBeNull();
    expect(await linkedin.fetchMetrics(ask("1"))).toBeNull();
  });

  it("reads follower counts, or null where the platform does not share them", async () => {
    fakeFetch([
      ["GET", "https://www.googleapis.com/youtube/v3/channels", { json: { items: [{ statistics: { subscriberCount: "12" } }] } }],
      ["GET", "https://api.x.com/2/users/me", { json: { data: { public_metrics: { followers_count: 34 } } } }],
      ["GET", "https://graph.instagram.com/", { json: { data: [{ followers_count: 56 }] } }],
      ["GET", "https://graph.threads.com/", { json: { data: [{ total_value: { value: 78 } }] } }],
      ["GET", "https://graph.facebook.com/v27.0/me/accounts", { json: { data: [{ id: "dest", name: "P", access_token: "p" }] } }],
      ["GET", "https://graph.facebook.com/v27.0/dest", { json: { followers_count: 90 } }],
      ["GET", "https://api.pinterest.com/v5/user_account", { json: { follower_count: 0 } }],
    ]);
    const { account } = post();
    const counts = await Promise.all(
      [youtube, x, instagram, threads, facebook, pinterest, linkedin, reddit].map((it) => it.fetchFollowers(account)),
    );
    expect(counts).toEqual([12, 34, 56, 78, 90, 0, null, null]);
  });
});
