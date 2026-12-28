import { z } from "zod";
import { MAX_ATTACHMENTS, PLATFORM_IDS } from "./platforms";

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value.replace(/^@/, ""))
  .pipe(z.string().regex(/^[a-z0-9_.]{3,30}$/, "Use 3–30 letters, numbers, dots or underscores"));

export const ROLES = ["creator", "brand", "collaborator"] as const;

const newPasswordSchema = z.string().min(10, "Use at least 10 characters").max(200);
const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: emailSchema,
  handle: handleSchema,
  password: newPasswordSchema,
  role: z.enum(ROLES),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(200),
});

const emailTokenSchema = z.string().min(1).max(100);
export const verifyEmailSchema = z.object({ token: emailTokenSchema });
export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({ token: emailTokenSchema, password: newPasswordSchema });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: emailSchema,
  /** Only needed when the email changes. */
  currentPassword: z.string().max(200).optional(),
});
export const preferencesSchema = z.object({ emailNotifications: z.boolean() });

/** What a teammate may do. The workspace owner can do everything. */
export const TEAM_ROLES = ["admin", "editor", "viewer"] as const;
export const teamRoleSchema = z.object({ role: z.enum(TEAM_ROLES) });
export const inviteSchema = teamRoleSchema.extend({ email: emailSchema });
export const switchWorkspaceSchema = z.object({ workspaceId: z.uuid() });

export const platformSchema = z.enum(PLATFORM_IDS);
export const chooseDestinationSchema = z.object({ destinationId: z.string().min(1).max(200) });

export const connectChannelSchema = z.object({
  platform: z.enum(PLATFORM_IDS),
  handle: z
    .string()
    .trim()
    .transform((value) => value.replace(/^@/, ""))
    .pipe(z.string().min(1, "Enter the account name").max(100)),
});

export const savePostSchema = z.object({
  title: z.string().trim().max(300).default(""),
  body: z.string().trim().max(63206).default(""),
  community: z
    .string()
    .trim()
    .transform((value) => value.replace(/^\/?r\//i, ""))
    .pipe(z.string().regex(/^(\w{2,21})?$/, "Enter a subreddit name such as r/photography"))
    .default(""),
  mediaIds: z
    .array(z.uuid())
    .max(MAX_ATTACHMENTS, `Attach up to ${MAX_ATTACHMENTS} files`)
    .transform((ids) => [...new Set(ids)])
    .default([]),
  madeForKids: z.boolean().default(false),
  platforms: z
    .array(z.enum(PLATFORM_IDS))
    .max(PLATFORM_IDS.length)
    .transform((ids) => [...new Set(ids)]),
  /** Null saves a draft; a time schedules the post. */
  scheduledAt: z.iso.datetime({ offset: true }).nullable(),
});

export const POST_STATUSES = [
  "draft",
  "scheduled",
  "publishing",
  "published",
  "partially_published",
  "failed",
] as const;

export const listPostsSchema = z.object({
  status: z.enum(POST_STATUSES).optional(),
  /** Limits the list to posts timed within a period, such as one calendar month. */
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const ANALYTICS_RANGES = [7, 30, 90] as const;
export const analyticsQuerySchema = z.object({
  days: z.coerce
    .number()
    .pipe(z.union([z.literal(7), z.literal(30), z.literal(90)]))
    .default(30),
});

function isTimeZone(value: string): boolean {
  try {
    return Boolean(new Intl.DateTimeFormat("en", { timeZone: value }));
  } catch {
    return false;
  }
}
export const insightsQuerySchema = z.object({
  timeZone: z.string().max(64).refine(isTimeZone, "Unknown time zone").default("UTC"),
});

export const CAPTION_TONES = ["friendly", "professional", "playful", "bold"] as const;
export const captionRequestSchema = z.object({
  topic: z.string().trim().min(3, "Say what the post is about").max(4000),
  tone: z.enum(CAPTION_TONES).default("friendly"),
  platforms: z.array(z.enum(PLATFORM_IDS)).max(PLATFORM_IDS.length).default([]),
});

export const searchQuerySchema = z.object({ q: z.string().trim().min(2).max(80) });

export const listNotificationsSchema = z.object({
  unread: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).default(0),
});

export const startConversationSchema = z.object({
  handle: handleSchema,
  body: z.string().trim().min(1, "Write a message").max(4000),
});
export const sendMessageSchema = startConversationSchema.pick({ body: true });

/** Without an href, everything is marked read. */
export const markReadSchema = z.object({ href: z.string().max(200).optional() });

export type RegisterInput = z.input<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;
export type SavePostInput = z.input<typeof savePostSchema>;
export type SavePostData = z.output<typeof savePostSchema>;
export type CaptionRequest = z.input<typeof captionRequestSchema>;
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;
export type AnalyticsDays = (typeof ANALYTICS_RANGES)[number];
