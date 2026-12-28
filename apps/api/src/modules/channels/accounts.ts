import { PLATFORMS } from "@postroom/shared";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, type Transaction } from "../../db/client";
import { channels, type Channel } from "../../db/schema";
import { credentialsFor, isLive } from "../../env";
import { logger } from "../../lib/logger";
import { decrypt, encrypt } from "../../lib/secrets";
import { integrations } from "../../platforms";
import { PlatformError } from "../../platforms/http";
import type { Tokens } from "../../platforms/integration";
import { PublishError, type Account } from "../../publishing/publisher";
import { notifyOnce } from "../notifications/service";

export const sealTokens = ({ accessToken, refreshToken, expiresAt }: Tokens) => ({
  accessToken: encrypt(accessToken),
  refreshToken: refreshToken && encrypt(refreshToken),
  tokenExpiresAt: expiresAt,
});

const openTokens = (channel: Channel & { accessToken: string }): Tokens => ({
  accessToken: decrypt(channel.accessToken),
  refreshToken: channel.refreshToken && decrypt(channel.refreshToken),
  expiresAt: channel.tokenExpiresAt,
});

const wasRefused = (error: unknown) =>
  error instanceof PlatformError && error.status >= 400 && error.status < 500 && error.status !== 429;

/** Returns tokens that are good to use, or null when the creator must sign in again. */
async function renewIfNeeded(tx: Transaction, channel: Channel & { accessToken: string }): Promise<Tokens | null> {
  const tokens = openTokens(channel);
  const remaining = tokens.expiresAt ? tokens.expiresAt.getTime() - Date.now() : Infinity;
  const renewal = integrations[channel.platform]?.renewal;
  const credentials = credentialsFor(channel.platform);
  if (!renewal || !credentials) return remaining > 0 ? tokens : null;
  if (remaining > renewal.aheadMs) return tokens;

  try {
    const renewed = await renewal.renew(tokens, credentials);
    await tx.update(channels).set(sealTokens(renewed)).where(eq(channels.id, channel.id));
    return renewed;
  } catch (error) {
    if (wasRefused(error)) return null;
    // An outage is no reason to stop while the current token still works.
    if (remaining > 0) return tokens;
    throw error;
  }
}

async function markExpired(tx: Transaction, channel: Channel): Promise<void> {
  await tx.update(channels).set({ accessToken: null, refreshToken: null }).where(eq(channels.id, channel.id));
  const { name } = PLATFORMS[channel.platform];
  await notifyOnce(tx, {
    userId: channel.userId,
    type: "channel_expired",
    platform: channel.platform,
    title: `Reconnect ${name}`,
    body: `${name} signed Postroom out. Scheduled posts will fail until you reconnect.`,
    href: "/settings",
  });
}

/** The account to act as. In practice mode no tokens are involved. */
export async function openAccount(channelId: string): Promise<Account> {
  // The lock stops two workers from spending the same single-use refresh token.
  const result = await db.transaction(async (tx) => {
    const [channel] = await tx.select().from(channels).where(eq(channels.id, channelId)).for("update");
    if (!channel) throw new PublishError("This account is no longer connected");
    const { handle, destinationId, accountId, accessToken } = channel;
    if (!isLive()) return { id: channel.id, handle, destinationId, accessToken: "" };

    if (accountId && accessToken) {
      const tokens = await renewIfNeeded(tx, { ...channel, accessToken });
      if (tokens) return { id: accountId, handle, destinationId, accessToken: tokens.accessToken };
      await markExpired(tx, channel);
    }
    return PLATFORMS[channel.platform].name;
  });
  // Thrown out here so the changes above are kept.
  if (typeof result === "string") throw new PublishError(`Reconnect ${result} in Settings, then retry`);
  return result;
}

/** Keeps idle accounts signed in, and spots expired ones before a post is due. */
export async function renewAccounts(): Promise<void> {
  if (!isLive()) return;
  const connected = await db
    .select({ id: channels.id })
    .from(channels)
    .where(and(isNotNull(channels.accessToken), isNotNull(channels.accountId)));
  for (const { id } of connected) {
    await openAccount(id).catch((error: unknown) => logger.warn({ err: error, channelId: id }, "Could not renew"));
  }
}
