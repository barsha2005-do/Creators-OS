import { PLATFORMS, type EngagementRate, type InsightsDto, type PlatformId } from "@postroom/shared";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { channels, posts } from "../../db/schema";
import { countPosts } from "../posts/service";

const LOOKBACK_DAYS = 90;
/** Advice from fewer posts than this would be guesswork. */
const MIN_POSTS = 5;
/** Each side of a comparison needs this many posts. */
const MIN_COMPARED = 3;
/** How much better something must do before it is worth mentioning. */
const NOTABLE = 1.2;
const DAY_MS = 86_400_000;

/** A published post and what it earned on platforms that report views. */
export interface PostResult {
  body: string;
  publishedAt: Date;
  hasMedia: boolean;
  views: number;
  engaged: number;
  byPlatform: { platform: PlatformId; views: number; engaged: number }[];
}

async function loadResults(workspaceId: string): Promise<PostResult[]> {
  const { rows } = await db.execute<{
    id: string;
    body: string;
    published_at: string;
    has_media: boolean;
    platform: PlatformId;
    views: number;
    engaged: number;
  }>(sql`
    select
      p.id,
      p.body,
      to_char(t.published_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as published_at,
      exists(select 1 from post_media m where m.post_id = p.id) as has_media,
      t.platform,
      s.views,
      s.likes + s.comments as engaged
    from post_targets t
    join posts p on p.id = t.post_id
    join lateral (
      select views, likes, comments from metric_snapshots
      where target_id = t.id order by day desc limit 1
    ) s on s.views > 0
    where p.user_id = ${workspaceId}
      and t.status = 'published'
      and t.published_at > now() - make_interval(days => ${LOOKBACK_DAYS})
    order by t.published_at`);

  const results = new Map<string, PostResult>();
  for (const { id, body, published_at, has_media, platform, views, engaged } of rows) {
    const result = results.get(id) ?? {
      body,
      publishedAt: new Date(published_at),
      hasMedia: has_media,
      views: 0,
      engaged: 0,
      byPlatform: [],
    };
    result.views += views;
    result.engaged += engaged;
    result.byPlatform.push({ platform, views, engaged });
    results.set(id, result);
  }
  return [...results.values()];
}

/** Pools the posts, so one with a handful of views cannot swing the result. */
function rateOf(items: { views: number; engaged: number }[]): EngagementRate {
  const views = items.reduce((sum, item) => sum + item.views, 0);
  return views > 0 ? items.reduce((sum, item) => sum + item.engaged, 0) / views : null;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function findBestTimes(results: PostResult[], timeZone: string): InsightsDto["bestTimes"] {
  const overall = rateOf(results);
  if (results.length < MIN_POSTS || !overall) return [];
  const format = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "numeric", hourCycle: "h23" });
  const slots = Map.groupBy(results, ({ publishedAt }) => {
    const parts = Object.fromEntries(format.formatToParts(publishedAt).map(({ type, value }) => [type, value]));
    return WEEKDAYS.indexOf(parts.weekday!) * 24 + Number(parts.hour);
  });
  return [...slots]
    .map(([slot, items]) => {
      const rate = rateOf(items)!;
      const ratio = rate / overall;
      return {
        weekday: Math.floor(slot / 24),
        hour: slot % 24,
        rate,
        posts: items.length,
        level: ratio >= NOTABLE ? ("very_high" as const) : ratio >= 1 ? ("high" as const) : ("average" as const),
      };
    })
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 4);
}

const quantile = (sorted: number[], fraction: number) => sorted[Math.round((sorted.length - 1) * fraction)]!;

/** The middle half of the last ten posts, compared with everything before them. */
export function forecastEngagement(results: PostResult[]): InsightsDto["forecast"] {
  if (results.length < MIN_POSTS) return null;
  const recent = results.slice(-10);
  const rates = recent.map(({ engaged, views }) => engaged / views).sort((a, b) => a - b);
  const typical = quantile(rates, 0.5);
  const earlier = rateOf(results.slice(0, -10));
  const ratio = earlier ? typical / earlier : 1;
  return {
    low: quantile(rates, 0.25),
    typical,
    high: quantile(rates, 0.75),
    trend: ratio >= 1.1 ? "above" : ratio <= 0.9 ? "below" : "usual",
  };
}

const HASHTAG = /#[\p{L}\p{N}_]+/gu;
const tagsIn = (body: string) => new Set(body.toLowerCase().match(HASHTAG) ?? []);

export function rankHashtags(results: PostResult[]): InsightsDto["hashtags"] {
  const tagged = results.flatMap((result) => [...tagsIn(result.body)].map((tag) => ({ tag, result })));
  return [...Map.groupBy(tagged, ({ tag }) => tag)]
    .map(([tag, uses]) => ({ tag, posts: uses.length, rate: rateOf(uses.map(({ result }) => result)) }))
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))
    .slice(0, 8);
}

const times = (ratio: number) => `${ratio.toFixed(1)}×`;

/** Splits the posts in two and reports the first group if it clearly does better. */
function compare(results: PostResult[], isFirst: (result: PostResult) => boolean): number | null {
  const first = results.filter(isFirst);
  const second = results.filter((result) => !isFirst(result));
  const [a, b] = [rateOf(first), rateOf(second)];
  if (first.length < MIN_COMPARED || second.length < MIN_COMPARED || !a || !b) return null;
  return a / b >= NOTABLE ? a / b : null;
}

export function writeTips(
  results: PostResult[],
  state: { connected: PlatformId[]; scheduled: number; failed: number },
  now = Date.now(),
): InsightsDto["tips"] {
  const tips: InsightsDto["tips"] = [];
  if (state.failed > 0) {
    tips.push({
      title: state.failed === 1 ? "Retry the post that failed" : `Retry the ${state.failed} posts that failed`,
      detail: "Scheduled Posts shows what went wrong on each platform.",
    });
  }
  if (state.scheduled === 0) {
    tips.push({ title: "Fill your queue", detail: "Nothing is scheduled. Queue a few posts so a busy day is no gap." });
  }

  const overall = rateOf(results);
  if (results.length >= MIN_POSTS && overall) {
    const shares = Map.groupBy(
      results.flatMap(({ byPlatform }) => byPlatform),
      ({ platform }) => platform,
    );
    const [best] = [...shares]
      .filter(([, items]) => items.length >= MIN_COMPARED)
      .map(([platform, items]) => ({ platform, ratio: rateOf(items)! / overall }))
      .sort((a, b) => b.ratio - a.ratio);
    if (best && best.ratio >= NOTABLE) {
      const { name } = PLATFORMS[best.platform];
      tips.push({
        title: `Post more on ${name}`,
        detail: `Your ${name} posts get ${times(best.ratio)} the engagement of your average post.`,
      });
    }
    const media = compare(results, ({ hasMedia }) => hasMedia);
    if (media) {
      tips.push({ title: "Add a photo or video", detail: `Your posts with media get ${times(media)} the engagement.` });
    }
    const tags = compare(results, ({ body }) => tagsIn(body).size > 0);
    if (tags) {
      tips.push({ title: "Keep using hashtags", detail: `Your posts with hashtags get ${times(tags)} the engagement.` });
    }
    const short = compare(results, ({ body }) => body.length <= 120);
    if (short) {
      tips.push({
        title: "Keep captions short",
        detail: `Your captions up to 120 characters get ${times(short)} the engagement.`,
      });
    }
  }

  const lastPosted = new Map(
    results.flatMap(({ byPlatform, publishedAt }) =>
      byPlatform.map(({ platform }) => [platform, publishedAt.getTime()] as const),
    ),
  );
  const [quiet] = state.connected
    .map((platform) => ({ platform, last: lastPosted.get(platform) }))
    .filter((entry): entry is { platform: PlatformId; last: number } => entry.last !== undefined)
    .map(({ platform, last }) => ({ platform, days: Math.floor((now - last) / DAY_MS) }))
    .filter(({ days }) => days >= 10)
    .sort((a, b) => b.days - a.days);
  if (quiet) {
    const { name } = PLATFORMS[quiet.platform];
    tips.push({ title: `Come back to ${name}`, detail: `Your last post there went out ${quiet.days} days ago.` });
  }
  return tips.slice(0, 4);
}

export async function getInsights(workspaceId: string, timeZone: string): Promise<InsightsDto> {
  const [results, connected, counts] = await Promise.all([
    loadResults(workspaceId),
    db.select({ platform: channels.platform }).from(channels).where(eq(channels.userId, workspaceId)),
    countPosts(workspaceId),
  ]);
  return {
    sampleSize: results.length,
    bestTimes: findBestTimes(results, timeZone),
    forecast: forecastEngagement(results),
    hashtags: rankHashtags(results),
    tips: writeTips(results, {
      connected: connected.map(({ platform }) => platform),
      scheduled: counts.scheduled,
      failed: counts.failed + counts.partially_published,
    }),
  };
}

/** Examples of the creator's voice for the caption writer. */
export async function listBestCaptions(workspaceId: string): Promise<string[]> {
  const rows = await db
    .select({ body: posts.body })
    .from(posts)
    .where(
      and(
        eq(posts.userId, workspaceId),
        inArray(posts.status, ["published", "partially_published"]),
        sql`length(${posts.body}) between 20 and 600`,
      ),
    )
    .orderBy(
      sql`(select sum(s.likes) from post_targets t join metric_snapshots s on s.target_id = t.id
           where t.post_id = ${posts.id}) desc nulls last`,
    )
    .limit(5);
  return [...new Set(rows.map(({ body }) => body))];
}
