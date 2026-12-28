import { describe, expect, it } from "vitest";
import { findPlatformIssues, type PostContent } from "./platforms";
import { savePostSchema } from "./schemas";

const content = (overrides: Partial<PostContent> = {}): PostContent => ({
  title: "",
  body: "Hello",
  community: "",
  media: [],
  ...overrides,
});

const photo = { kind: "image", mimeType: "image/png" } as const;
const video = { kind: "video", mimeType: "video/mp4" } as const;
const photos = (count: number) => Array.from({ length: count }, () => photo);

describe("findPlatformIssues", () => {
  it("accepts a short text post on X", () => {
    expect(findPlatformIssues("x", content())).toEqual([]);
  });

  it("says how many characters to cut", () => {
    expect(findPlatformIssues("x", content({ body: "a".repeat(283) }))).toEqual(["Cut 3 characters from the caption"]);
  });

  it("counts an emoji as one character", () => {
    expect(findPlatformIssues("x", content({ body: "🎬".repeat(280) }))).toEqual([]);
  });

  it("requires media on Instagram and a video plus title on YouTube", () => {
    expect(findPlatformIssues("instagram", content())).toEqual(["Attach a photo or video"]);
    expect(findPlatformIssues("youtube", content({ media: [photo] }))).toEqual(["Add a title", "Attach a video"]);
  });

  it("requires a title and subreddit on Reddit", () => {
    expect(findPlatformIssues("reddit", content())).toEqual(["Add a title", "Choose a subreddit"]);
  });

  it("allows several photos up to each platform's limit", () => {
    expect(findPlatformIssues("instagram", content({ media: photos(20) }))).toEqual([]);
    expect(findPlatformIssues("pinterest", content({ title: "Mug", media: photos(6) }))).toEqual([
      "Keep up to 5 photos",
    ]);
  });

  it("knows where photos and videos can be combined", () => {
    expect(findPlatformIssues("instagram", content({ media: [photo, video] }))).toEqual([]);
    expect(findPlatformIssues("x", content({ media: [photo, video] }))).toEqual(["Use photos or a video, not both"]);
    expect(findPlatformIssues("reddit", content({ title: "Mug", community: "pottery", media: [video] }))).toEqual([
      "Remove the video. Only photos work here",
    ]);
  });

  it("checks the video format", () => {
    const webm = { kind: "video", mimeType: "video/webm" } as const;
    expect(findPlatformIssues("youtube", content({ title: "Mug", media: [webm] }))).toEqual([]);
    expect(findPlatformIssues("linkedin", content({ media: [webm] }))).toEqual(["Use an MP4 video"]);
  });
});

describe("savePostSchema", () => {
  it("strips the r/ prefix and duplicate platforms", () => {
    const post = savePostSchema.parse({ community: "r/photography", platforms: ["x", "x"], scheduledAt: null });
    expect(post.community).toBe("photography");
    expect(post.platforms).toEqual(["x"]);
  });
});
