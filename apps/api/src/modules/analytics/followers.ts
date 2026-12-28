import type { FollowersDto } from "@postroom/shared";
import { sql } from "drizzle-orm";
import { db } from "../../db/client";

/** Sums each account's growth since a day, starting from its first count if it was connected later. */
const growthSince = (workspaceId: string, day: string) => sql`
  select coalesce(sum(newest.followers - baseline.followers), 0)::int
  from channels c
  join lateral (
    select followers from follower_snapshots where channel_id = c.id order by day desc limit 1
  ) newest on true
  join lateral (
    (select followers, 0 as rank from follower_snapshots
      where channel_id = c.id and day <= ${day}::date order by day desc limit 1)
    union all
    (select followers, 1 as rank from follower_snapshots where channel_id = c.id order by day limit 1)
    order by rank limit 1
  ) baseline on true
  where c.user_id = ${workspaceId}`;

export async function getFollowers(
  workspaceId: string,
  period: { from: string; to: string; weekAgo: string },
): Promise<FollowersDto> {
  const { from, to, weekAgo } = period;
  const [growth, series] = await Promise.all([
    db.execute<{ change: number; weekly: number }>(sql`
      select (${growthSince(workspaceId, from)}) as change, (${growthSince(workspaceId, weekAgo)}) as weekly`),
    // A day without a count keeps the last known one.
    db.execute<{ day: string; followers: number }>(sql`
      select to_char(d, 'YYYY-MM-DD') as day, sum(known.followers)::int as followers
      from generate_series(${from}::date, ${to}::date, interval '1 day') d
      join channels c on c.user_id = ${workspaceId}
      join lateral (
        select followers from follower_snapshots
        where channel_id = c.id and day <= d::date order by day desc limit 1
      ) known on true
      group by d order by d`),
  ]);
  const { change, weekly } = growth.rows[0]!;
  return { current: series.rows.at(-1)?.followers ?? null, change, weeklyChange: weekly, daily: series.rows };
}
