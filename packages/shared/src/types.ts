import type { MediaKind, PlatformId } from "./platforms";
import type { POST_STATUSES, ROLES, TEAM_ROLES } from "./schemas";

/* Shapes of API responses. Dates are ISO 8601 strings. */

export type Role = (typeof ROLES)[number];
export type PostStatus = (typeof POST_STATUSES)[number];
export type TargetStatus = "pending" | "published" | "failed";

export interface UserDto {
  id: string;
  name: string;
  handle: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  emailNotifications: boolean;
}

export type TeamRole = (typeof TEAM_ROLES)[number];
export type WorkspaceRole = "owner" | TeamRole;

/** A creator's posts, channels and numbers. Its id is the creator's user id. */
export interface WorkspaceDto {
  id: string;
  name: string;
  role: WorkspaceRole;
}

export interface SessionDto {
  user: UserDto;
  /** "sandbox" means posts are simulated and never reach a real platform. */
  publishingMode: "sandbox" | "live";
  /** The workspace in use. Null for brands and collaborators who are on no team. */
  workspace: WorkspaceDto | null;
  workspaces: WorkspaceDto[];
  /** Whether this server can write captions. */
  aiEnabled: boolean;
}

export interface MemberDto {
  id: string;
  name: string | null;
  email: string;
  role: WorkspaceRole;
  /** False until the invitation is accepted. */
  joined: boolean;
  isYou: boolean;
  posts: number;
}

export interface InvitationDto {
  id: string;
  workspaceName: string;
  role: TeamRole;
}

export interface ActivityDto {
  id: string;
  actor: string;
  summary: string;
  createdAt: string;
}

export interface ChannelDto {
  id: string;
  platform: PlatformId;
  handle: string;
  /** "reconnect" means the platform no longer accepts the saved sign-in. */
  status: "connected" | "reconnect";
  /** When the creator must sign in again; null if it renews by itself. */
  expiresAt: string | null;
  /** The Facebook Page or Pinterest board that posts go to. */
  destination: DestinationDto | null;
}

export interface DestinationDto {
  id: string;
  name: string;
}

/** Platforms that cannot be connected right now, with the reason. */
export type UnavailablePlatforms = Partial<Record<PlatformId, string>>;

/** Result codes the connect flow passes to the Settings page. */
export type ConnectError = "denied" | "expired" | "no_destination" | "failed";

export interface MediaDto {
  id: string;
  kind: MediaKind;
  mimeType: string;
  name: string;
  url: string;
}

export interface PostTargetDto {
  platform: PlatformId;
  status: TargetStatus;
  error: string | null;
  url: string | null;
}

export interface PostDto {
  id: string;
  title: string;
  body: string;
  community: string;
  status: PostStatus;
  scheduledAt: string | null;
  updatedAt: string;
  media: MediaDto[];
  madeForKids: boolean;
  targets: PostTargetDto[];
}

export interface Totals {
  views: number;
  likes: number;
  comments: number;
}

/**
 * Likes and comments per view, as a fraction. Null when nothing was viewed.
 * Posts on platforms that do not report views are left out.
 */
export type EngagementRate = number | null;

export interface AnalyticsDto {
  days: number;
  totals: Totals;
  previous: Totals;
  engagement: { rate: EngagementRate; previous: EngagementRate };
  daily: ({ day: string } & Totals)[];
  byPlatform: ({ platform: PlatformId; rate: EngagementRate } & Totals)[];
  /** Engagement per platform over time. Each entry covers `engagementStep` days from `day`. */
  engagementOverTime: { day: string; rates: Partial<Record<PlatformId, number>> }[];
  engagementStep: number;
  topPosts: ({ id: string; label: string; platforms: PlatformId[]; rate: EngagementRate } & Totals)[];
  followers: FollowersDto;
}

export interface FollowersDto {
  /** Null until a platform has reported a count. */
  current: number | null;
  /** Growth of accounts already connected at the time, so a new account does not look like growth. */
  change: number;
  weeklyChange: number;
  daily: { day: string; followers: number }[];
}

export interface InsightsDto {
  /** Posts the advice is based on. */
  sampleSize: number;
  /** Best first, in the requested time zone. Weekday 0 is Sunday. */
  bestTimes: { weekday: number; hour: number; rate: number; posts: number; level: "very_high" | "high" | "average" }[];
  forecast: { low: number; typical: number; high: number; trend: "above" | "usual" | "below" } | null;
  /** From the creator's own captions, best performing first. */
  hashtags: { tag: string; posts: number; rate: EngagementRate }[];
  tips: { title: string; detail: string }[];
}

export interface CaptionsDto {
  captions: string[];
  hashtags: string[];
}

export type PostCountsDto = Record<PostStatus, number>;

export interface SearchDto {
  posts: { id: string; label: string; status: PostStatus }[];
  conversations: { href: string; name: string; preview: string }[];
}

export interface ContactDto {
  name: string;
  handle: string;
  role: Role;
}

export interface ConversationDto {
  id: string;
  contact: ContactDto;
  lastMessage: string;
  lastMessageAt: string;
  unread: number;
}

/** Someone from a platform's audience who commented or wrote to the workspace. */
export interface AudienceThreadDto {
  id: string;
  platform: PlatformId;
  contact: { name: string; handle: string };
  lastMessage: string;
  lastMessageAt: string;
  unread: number;
}

export interface MessageDto {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string;
}

export const NOTIFICATION_TYPES = [
  "post_published",
  "post_failed",
  "message",
  "channel_expired",
  "comment",
  "milestone",
  "team",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationDto {
  id: string;
  type: NotificationType;
  platform: PlatformId | null;
  title: string;
  body: string;
  href: string;
  read: boolean;
  createdAt: string;
}

export interface UnreadCountsDto {
  notifications: number;
  messages: number;
}

export interface ApiErrorBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}
