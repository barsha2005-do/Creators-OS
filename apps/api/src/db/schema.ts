import { NOTIFICATION_TYPES, PLATFORM_IDS, POST_STATUSES, ROLES, TEAM_ROLES } from "@postroom/shared";
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const emailPurposeEnum = pgEnum("email_purpose", ["verify_email", "reset_password"]);
export const roleEnum = pgEnum("role", ROLES);
export const platformEnum = pgEnum("platform", PLATFORM_IDS);
export const mediaKindEnum = pgEnum("media_kind", ["image", "video"]);
export const postStatusEnum = pgEnum("post_status", POST_STATUSES);
export const targetStatusEnum = pgEnum("target_status", ["pending", "published", "failed"]);
export const notificationTypeEnum = pgEnum("notification_type", NOTIFICATION_TYPES);
export const teamRoleEnum = pgEnum("team_role", TEAM_ROLES);

const id = () => uuid("id").primaryKey().defaultRandom();
const instant = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => instant("created_at").notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  handle: text("handle").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: instant("email_verified_at"),
  role: roleEnum("role").notNull(),
  emailNotifications: boolean("email_notifications").notNull().default(true),
  createdAt: createdAt(),
});

/** For workspace data this is the workspace owner; for personal data, the person. */
const ownerId = () =>
  uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the cookie token, so a leaked table cannot be used to sign in. */
    tokenHash: text("token_hash").primaryKey(),
    userId: ownerId(),
    /** The workspace last switched to. Membership is checked again on every request. */
    workspaceId: uuid("workspace_id").references(() => users.id, { onDelete: "set null" }),
    expiresAt: instant("expires_at").notNull(),
  },
  (t) => [index().on(t.userId)],
);

/** People who may work in a creator's workspace. A row without a user is an open invitation. */
export const teamMembers = pgTable(
  "team_members",
  {
    id: id(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: teamRoleEnum("role").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique().on(t.workspaceId, t.email),
    unique().on(t.workspaceId, t.userId),
    index().on(t.userId),
    index().on(t.email),
  ],
);

/** What people did in a workspace, newest first on the Team page. */
export const activity = pgTable(
  "activity",
  {
    id: id(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Kept as text so the history survives deleted accounts. */
    actor: text("actor").notNull(),
    summary: text("summary").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.workspaceId, t.createdAt)],
);

/** Single-use links sent by email. Only the hash of each token is stored. */
export const emailTokens = pgTable(
  "email_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: ownerId(),
    purpose: emailPurposeEnum("purpose").notNull(),
    expiresAt: instant("expires_at").notNull(),
  },
  (t) => [index().on(t.userId, t.purpose)],
);

export const channels = pgTable(
  "channels",
  {
    id: id(),
    userId: ownerId(),
    platform: platformEnum("platform").notNull(),
    handle: text("handle").notNull(),
    /** The rest is only set for accounts connected to the real platform. */
    accountId: text("account_id"),
    /** Encrypted. Null once the platform has rejected the sign-in. */
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    tokenExpiresAt: instant("token_expires_at"),
    destinationId: text("destination_id"),
    destinationName: text("destination_name"),
    createdAt: createdAt(),
  },
  (t) => [unique().on(t.userId, t.platform)],
);

/** Follower count of an account, one row per UTC day. */
export const followerSnapshots = pgTable(
  "follower_snapshots",
  {
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    followers: integer("followers").notNull(),
  },
  (t) => [primaryKey({ columns: [t.channelId, t.day] })],
);

export const media = pgTable(
  "media",
  {
    id: id(),
    userId: ownerId(),
    kind: mediaKindEnum("kind").notNull(),
    mimeType: text("mime_type").notNull(),
    storageKey: text("storage_key").notNull(),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.userId)],
);

export const posts = pgTable(
  "posts",
  {
    id: id(),
    userId: ownerId(),
    /** The teammate who wrote it. */
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull().default(""),
    body: text("body").notNull().default(""),
    community: text("community").notNull().default(""),
    /** YouTube requires every upload to declare this. */
    madeForKids: boolean("made_for_kids").notNull().default(false),
    status: postStatusEnum("status").notNull().default("draft"),
    scheduledAt: instant("scheduled_at"),
    /** When a worker picked the post up; used to spot interrupted runs. */
    claimedAt: instant("claimed_at"),
    createdAt: createdAt(),
    updatedAt: instant("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index().on(t.userId, t.status),
    index().on(t.status, t.scheduledAt),
    check("scheduled_needs_time", sql`${t.status} = 'draft' or ${t.scheduledAt} is not null`),
  ],
);

export const postMedia = pgTable(
  "post_media",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => media.id),
    position: integer("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.mediaId] }), index().on(t.mediaId)],
);

export const postTargets = pgTable(
  "post_targets",
  {
    id: id(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    platform: platformEnum("platform").notNull(),
    status: targetStatusEnum("status").notNull().default("pending"),
    error: text("error"),
    externalId: text("external_id"),
    url: text("url"),
    publishedAt: instant("published_at"),
  },
  (t) => [unique().on(t.postId, t.platform)],
);

/** Running totals reported by the platform, one row per target per UTC day. */
export const metricSnapshots = pgTable(
  "metric_snapshots",
  {
    targetId: uuid("target_id")
      .notNull()
      .references(() => postTargets.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    views: integer("views").notNull(),
    likes: integer("likes").notNull(),
    comments: integer("comments").notNull(),
  },
  (t) => [primaryKey({ columns: [t.targetId, t.day] })],
);

export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    /** The pair is stored in id order, so two people share one conversation. */
    userAId: uuid("user_a_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userBId: uuid("user_b_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastMessageAt: instant("last_message_at").notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.userAId, t.userBId),
    index().on(t.userBId),
    check("ordered_pair", sql`${t.userAId} < ${t.userBId}`),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    readAt: instant("read_at"),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.conversationId, t.createdAt)],
);

/** Conversations with followers on a platform, as opposed to other Postroom accounts. */
export const audienceThreads = pgTable(
  "audience_threads",
  {
    id: id(),
    userId: ownerId(),
    platform: platformEnum("platform").notNull(),
    contactName: text("contact_name").notNull(),
    contactHandle: text("contact_handle").notNull(),
    lastMessageAt: instant("last_message_at").notNull().defaultNow(),
  },
  (t) => [unique().on(t.userId, t.platform, t.contactHandle), index().on(t.userId, t.lastMessageAt)],
);

export const audienceMessages = pgTable(
  "audience_messages",
  {
    id: id(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => audienceThreads.id, { onDelete: "cascade" }),
    /** False for replies from the workspace. */
    received: boolean("received").notNull(),
    body: text("body").notNull(),
    readAt: instant("read_at"),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.threadId, t.createdAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: ownerId(),
    type: notificationTypeEnum("type").notNull(),
    platform: platformEnum("platform"),
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href").notNull(),
    readAt: instant("read_at"),
    /** Set once an email about it was sent, or deliberately skipped. */
    emailedAt: instant("emailed_at"),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.userId, t.createdAt)],
);

export type Channel = typeof channels.$inferSelect;
export type User = typeof users.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type PostTarget = typeof postTargets.$inferSelect;
export type Media = typeof media.$inferSelect;

export const postRelations = relations(posts, ({ many }) => ({
  attachments: many(postMedia),
  targets: many(postTargets),
}));

export const postMediaRelations = relations(postMedia, ({ one }) => ({
  post: one(posts, { fields: [postMedia.postId], references: [posts.id] }),
  media: one(media, { fields: [postMedia.mediaId], references: [media.id] }),
}));

export const postTargetRelations = relations(postTargets, ({ one }) => ({
  post: one(posts, { fields: [postTargets.postId], references: [posts.id] }),
}));
