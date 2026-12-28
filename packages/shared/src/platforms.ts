export const PLATFORM_IDS = [
  "instagram",
  "youtube",
  "x",
  "linkedin",
  "reddit",
  "facebook",
  "tiktok",
  "threads",
  "pinterest",
] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];
export type MediaKind = "image" | "video";

export interface PlatformRules {
  id: PlatformId;
  name: string;
  /** Longest post body the platform accepts, in characters. */
  maxBody: number;
  /** Longest title; null when the platform has no title field. */
  maxTitle: number | null;
  /** Which attachment the platform insists on, if any. */
  requiresMedia: MediaKind | "any" | null;
  requiresCommunity: boolean;
  media: {
    images: number;
    videos: number;
    /** Whether photos and videos can share a post. */
    mixed: boolean;
    videoTypes: readonly string[];
  };
  /** Told to creators when the platform reports incomplete numbers. */
  metricsNote: string | null;
}

/** Most attachments any platform takes in one post. */
export const MAX_ATTACHMENTS = 20;

const MP4_MOV = ["video/mp4", "video/quicktime"];

export const PLATFORMS: Record<PlatformId, PlatformRules> = {
  instagram: {
    id: "instagram",
    name: "Instagram",
    maxBody: 2200,
    maxTitle: null,
    requiresMedia: "any",
    requiresCommunity: false,
    media: { images: 20, videos: 20, mixed: true, videoTypes: MP4_MOV },
    metricsNote: null,
  },
  youtube: {
    id: "youtube",
    name: "YouTube",
    maxBody: 5000,
    maxTitle: 100,
    requiresMedia: "video",
    requiresCommunity: false,
    media: { images: 0, videos: 1, mixed: false, videoTypes: [...MP4_MOV, "video/webm"] },
    metricsNote: null,
  },
  x: {
    id: "x",
    name: "X (Twitter)",
    maxBody: 280,
    maxTitle: null,
    requiresMedia: null,
    requiresCommunity: false,
    media: { images: 20, videos: 1, mixed: false, videoTypes: MP4_MOV },
    metricsNote: null,
  },
  linkedin: {
    id: "linkedin",
    name: "LinkedIn",
    maxBody: 3000,
    maxTitle: null,
    requiresMedia: null,
    requiresCommunity: false,
    media: { images: 20, videos: 1, mixed: false, videoTypes: ["video/mp4"] },
    metricsNote: "LinkedIn does not share views or likes with apps, so these posts are missing from your numbers.",
  },
  reddit: {
    id: "reddit",
    name: "Reddit",
    maxBody: 40000,
    maxTitle: 300,
    requiresMedia: null,
    requiresCommunity: true,
    media: { images: 20, videos: 0, mixed: false, videoTypes: [] },
    metricsNote: "Reddit shares likes and comments, but not views.",
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    maxBody: 63206,
    maxTitle: null,
    requiresMedia: null,
    requiresCommunity: false,
    media: { images: 10, videos: 1, mixed: false, videoTypes: MP4_MOV },
    metricsNote: "Facebook videos are missing from your numbers.",
  },
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    maxBody: 2200,
    maxTitle: null,
    requiresMedia: "video",
    requiresCommunity: false,
    media: { images: 0, videos: 1, mixed: false, videoTypes: MP4_MOV },
    metricsNote: null,
  },
  threads: {
    id: "threads",
    name: "Threads",
    maxBody: 500,
    maxTitle: null,
    requiresMedia: null,
    requiresCommunity: false,
    media: { images: 20, videos: 20, mixed: true, videoTypes: MP4_MOV },
    metricsNote: null,
  },
  pinterest: {
    id: "pinterest",
    name: "Pinterest",
    maxBody: 800,
    maxTitle: 100,
    requiresMedia: "any",
    requiresCommunity: false,
    media: { images: 5, videos: 1, mixed: false, videoTypes: MP4_MOV },
    metricsNote: null,
  },
};

export interface PostContent {
  title: string;
  body: string;
  community: string;
  media: { kind: MediaKind; mimeType: string }[];
}

function findMediaIssues({ media: limits, requiresMedia }: PlatformRules, media: PostContent["media"]): string[] {
  const videos = media.filter((item) => item.kind === "video");
  const images = media.length - videos.length;

  if (requiresMedia === "any" && media.length === 0) return ["Attach a photo or video"];
  if (requiresMedia === "video" && videos.length === 0) return ["Attach a video"];
  if (limits.videos === 0 && videos.length > 0) return ["Remove the video. Only photos work here"];
  if (limits.images === 0 && images > 0) return ["Remove the photos. Only a video works here"];
  if (!limits.mixed && images > 0 && videos.length > 0) return ["Use photos or a video, not both"];

  const issues: string[] = [];
  if (videos.length > limits.videos)
    issues.push(limits.videos === 1 ? "Keep one video" : `Keep up to ${limits.videos} videos`);
  if (images > limits.images) issues.push(`Keep up to ${limits.images} photos`);
  if (videos.some((video) => !limits.videoTypes.includes(video.mimeType))) {
    issues.push(limits.videoTypes.length === 1 ? "Use an MP4 video" : "Use an MP4 or MOV video");
  }
  return issues;
}

/** Reasons a post cannot go to a platform. An empty list means it is ready. */
export function findPlatformIssues(platform: PlatformId, content: PostContent): string[] {
  const rules = PLATFORMS[platform];
  const issues: string[] = [];
  const title = content.title.trim();
  // Count code points so an emoji is not counted as two characters.
  const bodyLength = [...content.body.trim()].length;

  if (rules.maxTitle !== null) {
    if (!title) issues.push("Add a title");
    else if ([...title].length > rules.maxTitle) issues.push(`Shorten the title to ${rules.maxTitle} characters`);
  }
  if (bodyLength > rules.maxBody) {
    issues.push(`Cut ${bodyLength - rules.maxBody} characters from the caption`);
  }
  issues.push(...findMediaIssues(rules, content.media));
  if (rules.requiresCommunity && !content.community.trim()) issues.push("Choose a subreddit");
  if (rules.maxTitle === null && bodyLength === 0 && content.media.length === 0) issues.push("Write a caption");

  return issues;
}
