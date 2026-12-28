import type { PlatformId } from "@postroom/shared";
import { z } from "zod";

/** Platforms with a real integration. TikTok has none yet. */
export const LIVE_PLATFORMS = [
  "instagram",
  "youtube",
  "x",
  "linkedin",
  "reddit",
  "facebook",
  "threads",
  "pinterest",
] as const satisfies PlatformId[];
type LivePlatform = (typeof LIVE_PLATFORMS)[number];

const credential = z.string().optional();
type CredentialKey = `${Uppercase<LivePlatform>}_CLIENT_${"ID" | "SECRET"}`;
const credentialShape = Object.fromEntries(
  LIVE_PLATFORMS.flatMap((platform) => [
    [`${platform.toUpperCase()}_CLIENT_ID`, credential],
    [`${platform.toUpperCase()}_CLIENT_SECRET`, credential],
  ]),
) as Record<CredentialKey, typeof credential>;

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().default(4100),
    WEB_ORIGIN: z.url().default("http://localhost:3100"),
    DATABASE_URL: z.string().min(1),
    UPLOAD_DIR: z.string().default("./uploads"),
    PUBLISHING_MODE: z.enum(["sandbox", "live"]).default("sandbox"),
    ENCRYPTION_KEY: z
      .string()
      .refine((value) => Buffer.from(value, "base64").length === 32, "Must be 32 bytes in base64")
      .optional(),
    SMTP_URL: z.url().optional(),
    /** Turns on the caption writer. */
    ANTHROPIC_API_KEY: credential,
    MAIL_FROM: z.string().default("Postroom <no-reply@localhost>"),
    ...credentialShape,
  })
  .superRefine((value, context) => {
    const requireKey = (key: "ENCRYPTION_KEY" | "SMTP_URL", reason: string) => {
      if (!value[key]) context.addIssue({ code: "custom", path: [key], message: `Required ${reason}` });
    };
    if (value.PUBLISHING_MODE === "live") requireKey("ENCRYPTION_KEY", "when PUBLISHING_MODE is live");
    if (value.NODE_ENV === "production") requireKey("SMTP_URL", "in production");
  });

// "KEY=" in an env file means the key is not set.
const provided = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ""));
const parsed = envSchema.safeParse(provided);
if (!parsed.success) {
  throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
export const isLive = () => env.PUBLISHING_MODE === "live";

export interface Credentials {
  clientId: string;
  clientSecret: string;
}

export function credentialsFor(platform: PlatformId): Credentials | null {
  const values = env as Record<string, unknown>;
  const clientId = values[`${platform.toUpperCase()}_CLIENT_ID`];
  const clientSecret = values[`${platform.toUpperCase()}_CLIENT_SECRET`];
  return typeof clientId === "string" && typeof clientSecret === "string" ? { clientId, clientSecret } : null;
}
