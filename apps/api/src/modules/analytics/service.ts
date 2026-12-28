import type { AnalyticsDays, AnalyticsDto, EngagementRate, PlatformId, Totals } from "@postroom/shared";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../../db/client";
import { getFollowers } from "./followers";

const DAY_MS = 86_400_000;
const toDay = (time: number) => new Date(time).toISOString().slice(0, 10);

const SUMS = sql`
  coalesce(sum(views), 0)::int as views,
  coalesce(sum(likes), 0)::int as likes,
  coalesce(sum(comments), 0)::int as comments`;

/** Reactions per view. Platforms that hide views would push it far too high, so they are left out. */
const RATE = sql`(sum(engaged)::float8 / nullif(sum(views) filter (where counted), 0)) as rate`;

/** Days per point of the engagement chart. Single days are too noisy over longer periods. */
const ENGAGEMENT_STEP: Record<AnalyticsDays, number> = { 7: 1, 30: 5, 90: 15 };

/** Platforms report running totals, so each day's gain is the change since the last snapshot. */
const gains = (userId: string): SQL => sql`
  gains as (
    select
      p.id as post_id,
      t.platform,
      s.day,
      s.views - coalesce(lag(s.views) over w, 0) as views,
      s.likes - coalesce(lag(s.likes) over w, 0) as likes,
      s.comments - coalesce(lag(s.comments) over w, 0) as comments,
      s.views > 0 as counted,
      case when s.views > 0
        then s.likes + s.comments - coalesce(lag(s.likes + s.comments) over w, 0)
        else 0
      end as engaged
    from metric_snapshots s
    join post_targets t on t.id = s.target_id
    join posts p on p.id = t.post_id
    where p.user_id = ${userId}
    window w as (partition by s.target_id order by s.day)
  )`;

async function query<Row>(statement: SQL): Promise<Row[]> {
  const result = await db.execute(statement);
  return result.rows as Row[];
}

export async function getAnalytics(userId: string, days: AnalyticsDays, now = Date.now()): Promise<AnalyticsDto> {
  const from = toDay(now - (days - 1) * DAY_MS);
  const to = toDay(now);
  const previousFrom = toDay(now - (2 * days - 1) * DAY_MS);
  const inRange = sql`day between ${from}::date and ${to}::date`;

  const step = ENGAGEMENT_STEP[days];

  const [daily, [previous], [current], byPlatform, rates, topPosts, followers] = await Promise.all([
    query<{ day: string } & Totals>(sql`
      with ${gains(userId)}
      select to_char(d, 'YYYY-MM-DD') as day, ${SUMS}
      from generate_series(${from}::date, ${to}::date, interval '1 day') d
      left join gains on gains.day = d::date
      group by d order by d`),
    query<{ rate: EngagementRate } & Totals>(sql`
      with ${gains(userId)}
      select ${SUMS}, ${RATE} from gains where day >= ${previousFrom}::date and day < ${from}::date`),
    query<{ rate: EngagementRate }>(sql`
      with ${gains(userId)}
      select ${RATE} from gains where ${inRange}`),
    query<{ platform: PlatformId; rate: EngagementRate } & Totals>(sql`
      with ${gains(userId)}
      select platform, ${SUMS}, ${RATE} from gains where ${inRange}
      group by platform order by views desc`),
    query<{ day: string; platform: PlatformId; rate: EngagementRate }>(sql`
      with ${gains(userId)}
      select
        to_char(${from}::date + (day - ${from}::date) / ${step}::int * ${step}::int, 'YYYY-MM-DD') as day,
        platform,
        ${RATE}
      from gains where ${inRange}
      group by 1, platform order by 1`),
    query<{ id: string; label: string; platforms: PlatformId[]; rate: EngagementRate } & Totals>(sql`
      with ${gains(userId)}
      select
        p.id,
        coalesce(nullif(p.title, ''), nullif(left(p.body, 120), ''), 'Untitled post') as label,
        array_agg(distinct gains.platform::text) as platforms,
        ${SUMS},
        ${RATE}
      from gains join posts p on p.id = gains.post_id
      where ${inRange}
      group by p.id order by views desc limit 5`),
    getFollowers(userId, { from, to, weekAgo: toDay(now - 7 * DAY_MS) }),
  ]);

  const totals = daily.reduce<Totals>(
    (sum, day) => ({
      views: sum.views + day.views,
      likes: sum.likes + day.likes,
      comments: sum.comments + day.comments,
    }),
    { views: 0, likes: 0, comments: 0 },
  );
  const { rate: previousRate, ...previousTotals } = previous!;
  const engagementOverTime = [...Map.groupBy(rates, ({ day }) => day)].map(([day, rows]) => ({
    day,
    rates: Object.fromEntries(
      rows.filter(({ rate }) => rate !== null).map(({ platform, rate }) => [platform, rate]),
    ) as AnalyticsDto["engagementOverTime"][number]["rates"],
  }));
  return {
    days,
    totals,
    previous: previousTotals,
    engagement: { rate: current!.rate, previous: previousRate },
    daily,
    byPlatform,
    engagementOverTime,
    engagementStep: step,
    topPosts,
    followers,
  };
}
