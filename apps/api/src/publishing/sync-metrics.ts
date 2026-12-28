import { PLATFORMS, type PlatformId } from "@postroom/shared";
import { and, eq, gt, like, max, notLike } from "drizzle-orm";
import { db } from "../db/client";
import { channels, followerSnapshots, metricSnapshots, posts, postTargets, type Post } from "../db/schema";
import { isLive } from "../env";
import { logger } from "../lib/logger";
import { openAccount } from "../modules/channels/accounts";
import { isUsable } from "../modules/channels/service";
import { notify } from "../modules/notifications/service";
import { getPublisher } from "./lookup";
import type { Account } from "./publisher";
import { SANDBOX_PREFIX } from "./sandbox";

/** Older posts barely move, so they stop using up API quota. */
const TRACK_FOR_MS = 90 * 86_400_000;

/** Simulated posts are only counted in practice mode, and real ones only in live mode. */
function findTargets() {
  const simulated = `${SANDBOX_PREFIX}%`;
  return db
    .select({ target: postTargets, post: posts, channelId: channels.id })
    .from(postTargets)
    .innerJoin(posts, eq(posts.id, postTargets.postId))
    .innerJoin(channels, and(eq(channels.userId, posts.userId), eq(channels.platform, postTargets.platform)))
    .where(
      and(
        eq(postTargets.status, "published"),
        gt(postTargets.publishedAt, new Date(Date.now() - TRACK_FOR_MS)),
        isLive() ? notLike(postTargets.externalId, simulated) : like(postTargets.externalId, simulated),
      ),
    );
}

const MILESTONES = [1_000_000, 100_000, 10_000, 1_000];
const compact = new Intl.NumberFormat("en", { notation: "compact" });

/** Celebrates the highest round number of views passed since the last check. */
async function celebrate(post: Post, targetId: string, platform: PlatformId, views: number): Promise<void> {
  const [last] = await db
    .select({ views: max(metricSnapshots.views) })
    .from(metricSnapshots)
    .where(eq(metricSnapshots.targetId, targetId));
  const passed = MILESTONES.find((milestone) => (last?.views ?? 0) < milestone && views >= milestone);
  if (!passed) return;
  await notify(db, {
    userId: post.userId,
    type: "milestone",
    platform,
    title: `${compact.format(passed)} views on ${PLATFORMS[platform].name}`,
    body: post.title || post.body.slice(0, 80) || "Untitled post",
    href: `/posts/${post.id}`,
  });
}

async function syncFollowers(day: string, open: (channelId: string) => Promise<Account>): Promise<void> {
  for (const channel of (await db.select().from(channels)).filter(isUsable)) {
    try {
      const followers = await getPublisher(channel.platform).fetchFollowers(await open(channel.id));
      if (followers === null) continue;
      await db
        .insert(followerSnapshots)
        .values({ channelId: channel.id, day, followers })
        .onConflictDoUpdate({ target: [followerSnapshots.channelId, followerSnapshots.day], set: { followers } });
    } catch (error) {
      logger.warn({ err: error, channelId: channel.id }, "Could not refresh followers");
    }
  }
}

export async function syncMetrics(): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const accounts = new Map<string, Promise<Account>>();
  const open = (channelId: string) => {
    const account = accounts.get(channelId) ?? openAccount(channelId);
    accounts.set(channelId, account);
    return account;
  };
  await syncFollowers(day, open);

  for (const { target, post, channelId } of await findTargets()) {
    const { id, platform, externalId, publishedAt } = target;
    if (!externalId || !publishedAt) continue;
    try {
      const account = await open(channelId);
      const totals = await getPublisher(platform).fetchMetrics({ externalId, publishedAt, account });
      if (!totals) continue;
      await celebrate(post, id, platform, totals.views);
      await db
        .insert(metricSnapshots)
        .values({ targetId: id, day, ...totals })
        .onConflictDoUpdate({ target: [metricSnapshots.targetId, metricSnapshots.day], set: totals });
    } catch (error) {
      logger.warn({ err: error, targetId: id }, "Could not refresh metrics");
    }
  }
}
