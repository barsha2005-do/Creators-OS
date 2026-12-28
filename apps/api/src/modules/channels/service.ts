import { PLATFORMS, type ChannelDto, type DestinationDto, type PlatformId } from "@postroom/shared";
import { and, count, eq, inArray } from "drizzle-orm";
import { db } from "../../db/client";
import { channels, posts, postTargets, type Channel } from "../../db/schema";
import { isLive } from "../../env";
import { AppError, conflict, invalid, notFound } from "../../lib/errors";
import { integrations } from "../../platforms";
import { PublishError } from "../../publishing/publisher";
import { openAccount } from "./accounts";

/** In live mode, an account added in practice mode still needs a real sign-in. */
export const isUsable = (channel: Channel) => !isLive() || (channel.accountId !== null && channel.accessToken !== null);

function toChannelDto(channel: Channel): ChannelDto {
  const { id, platform, handle, tokenExpiresAt, destinationId, destinationName } = channel;
  const renews = Boolean(integrations[platform]?.renewal);
  return {
    id,
    platform,
    handle,
    status: isUsable(channel) ? "connected" : "reconnect",
    expiresAt: isLive() && !renews ? (tokenExpiresAt?.toISOString() ?? null) : null,
    destination: destinationId && destinationName ? { id: destinationId, name: destinationName } : null,
  };
}

export async function listChannels(userId: string): Promise<ChannelDto[]> {
  const rows = await db.select().from(channels).where(eq(channels.userId, userId)).orderBy(channels.platform);
  return rows.map(toChannelDto);
}

/** Adds an account by name alone, which is only enough in practice mode. */
export async function addPracticeChannel(userId: string, platform: PlatformId, handle: string): Promise<ChannelDto> {
  if (isLive()) throw new AppError(409, "sign_in_required", `Sign in to ${PLATFORMS[platform].name} to connect it`);
  const [channel] = await db
    .insert(channels)
    .values({ userId, platform, handle })
    .onConflictDoUpdate({ target: [channels.userId, channels.platform], set: { handle } })
    .returning();
  return toChannelDto(channel!);
}

async function findChannel(userId: string, channelId: string): Promise<Channel> {
  const [channel] = await db
    .select()
    .from(channels)
    .where(and(eq(channels.id, channelId), eq(channels.userId, userId)));
  if (!channel) throw notFound("That channel");
  return channel;
}

export async function listDestinations(userId: string, channelId: string): Promise<DestinationDto[]> {
  const channel = await findChannel(userId, channelId);
  const list = integrations[channel.platform]?.listDestinations;
  if (!isLive() || !list) return [];
  try {
    const account = await openAccount(channel.id);
    return await list(account.accessToken);
  } catch (error) {
    if (error instanceof PublishError) throw new AppError(502, "platform_error", error.message);
    throw error;
  }
}

export async function chooseDestination(userId: string, channelId: string, destinationId: string): Promise<ChannelDto> {
  const destination = (await listDestinations(userId, channelId)).find(({ id }) => id === destinationId);
  if (!destination) throw invalid("That choice is no longer available");
  const [channel] = await db
    .update(channels)
    .set({ destinationId: destination.id, destinationName: destination.name })
    .where(and(eq(channels.id, channelId), eq(channels.userId, userId)))
    .returning();
  if (!channel) throw notFound("That channel");
  return toChannelDto(channel);
}

export async function disconnectChannel(userId: string, channelId: string): Promise<void> {
  const channel = await findChannel(userId, channelId);
  const [waiting] = await db
    .select({ total: count() })
    .from(postTargets)
    .innerJoin(posts, eq(posts.id, postTargets.postId))
    .where(
      and(
        eq(posts.userId, userId),
        eq(postTargets.platform, channel.platform),
        inArray(posts.status, ["scheduled", "publishing"]),
      ),
    );
  if (waiting && waiting.total > 0) {
    const { name } = PLATFORMS[channel.platform];
    throw conflict(`${name} still has ${waiting.total} scheduled. Reschedule or delete those posts first.`);
  }
  await db.delete(channels).where(eq(channels.id, channel.id));
}
