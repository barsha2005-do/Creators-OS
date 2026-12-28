"use client";

import { ANALYTICS_RANGES, PLATFORMS, type AnalyticsDays, type AnalyticsDto } from "@postroom/shared";
import { CalendarDays, Clock, TrendingUp, Trophy, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PlatformBadges } from "@/components/badge";
import { ChoiceTabs } from "@/components/choice-tabs";
import { LineChart } from "@/components/line-chart";
import { EmptyState, PageHeader, Panel } from "@/components/panel";
import { QueryBoundary } from "@/components/query-boundary";
import {
  changeSince,
  formatChange,
  formatCount,
  formatDay,
  formatFull,
  formatHour,
  formatPercent,
  weekdayName,
} from "@/lib/format";
import { useAnalytics, useInsights } from "@/lib/queries";
import { BestTimes } from "./best-times";
import { EngagementChart } from "./engagement-chart";
import { FollowerChart } from "./follower-chart";
import { METRICS, metricLabel, type Metric } from "./metrics";

function Highlight({
  icon: Icon,
  label,
  value,
  note,
  index,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  note: string;
  index: number;
}) {
  return (
    <div className="card animate-rise flex items-center gap-4" style={{ "--i": index }}>
      <span className="bg-primary-wash text-primary grid size-11 shrink-0 place-items-center rounded-lg">
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="min-w-0">
        <dt className="text-muted text-sm">{label}</dt>
        <dd className="text-lg font-bold tracking-tight">{value}</dd>
        <dd className="text-muted text-xs">{note}</dd>
      </div>
    </div>
  );
}

function Highlights({ analytics }: { analytics: AnalyticsDto }) {
  const insights = useInsights().data;
  const [best] = analytics.byPlatform.filter(({ rate }) => rate !== null).sort((a, b) => b.rate! - a.rate!);
  const { followers } = analytics;
  const earlier = (followers.current ?? 0) - followers.weeklyChange;
  const slot = insights?.bestTimes[0];
  return (
    <dl className="grid gap-4 md:grid-cols-3">
      <Highlight
        index={0}
        icon={Trophy}
        label="Best Platform"
        value={best ? PLATFORMS[best.platform].name : "–"}
        note={best ? `${formatPercent(best.rate!)} engagement` : "Needs posts with views"}
      />
      <Highlight
        index={1}
        icon={TrendingUp}
        label="Weekly Growth"
        value={followers.current !== null && earlier > 0 ? formatPercent(followers.weeklyChange / earlier) : "–"}
        note={
          followers.current === null ? "Needs a follower count" : `${formatChange(followers.weeklyChange)} followers`
        }
      />
      <Highlight
        index={2}
        icon={Clock}
        label="Best Time to Post"
        value={slot ? `${weekdayName(slot.weekday)} ${formatHour(slot.hour)}` : "–"}
        note={slot ? `${formatPercent(slot.rate)} engagement` : "Needs at least five posts"}
      />
    </dl>
  );
}

function Performance({ analytics }: { analytics: AnalyticsDto }) {
  const [metric, setMetric] = useState<Metric>("views");
  return (
    <Panel title="Performance" className="animate-rise">
      <div role="group" aria-label="Metric" className="mb-5 grid grid-cols-3 gap-2 sm:gap-3">
        {METRICS.map(({ id, label }) => {
          const change = changeSince(analytics.totals[id], analytics.previous[id]);
          const sign = change?.direction === "down" ? "−" : "+";
          return (
            <button
              key={id}
              type="button"
              aria-pressed={metric === id}
              onClick={() => setMetric(id)}
              className="well aria-pressed:ring-primary text-left aria-pressed:ring-2"
            >
              <span className="text-muted block text-sm">{label}</span>
              <span className="block text-lg font-bold tracking-tight tabular-nums sm:text-xl">
                {formatCount(analytics.totals[id])}
              </span>
              <span className="text-muted block text-xs">
                {change ? `${change.direction === "flat" ? "" : sign}${change.percent}% vs. previous` : "First period"}
              </span>
            </button>
          );
        })}
      </div>
      <LineChart
        label={`${metricLabel(metric)} gained per day`}
        points={analytics.daily.map(({ day }) => formatDay(day))}
        pointHeading="Day"
        series={[
          {
            id: metric,
            label: metricLabel(metric),
            color: "var(--color-primary)",
            values: analytics.daily.map((entry) => entry[metric]),
          },
        ]}
        format={formatFull}
        formatTick={formatCount}
      />
    </Panel>
  );
}

function Leaderboard({ topPosts }: Pick<AnalyticsDto, "topPosts">) {
  if (topPosts.length === 0) {
    return <EmptyState title="No posts yet">Your best posts of this period are ranked here.</EmptyState>;
  }
  const ranked = topPosts.toSorted((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
  return (
    <ol className="space-y-3">
      {ranked.map(({ id, label, platforms, rate, views }, index) => (
        <li key={id}>
          <Link href={`/posts/${id}`} className="well hover:bg-sunken flex items-center gap-3 sm:gap-4">
            <span className="text-primary w-7 shrink-0 text-lg font-bold tabular-nums">#{index + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="mb-1 block truncate text-sm font-medium">{label}</span>
              <PlatformBadges platforms={platforms} />
            </span>
            <span className="shrink-0 text-right text-sm">
              <span className="block font-semibold tabular-nums">{rate === null ? "–" : formatPercent(rate)}</span>
              <span className="text-muted text-xs tabular-nums">{formatCount(views)} views</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function Analytics() {
  const [days, setDays] = useState<AnalyticsDays>(30);
  const analytics = useAnalytics(days);
  const insights = useInsights();
  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="Data-driven insights across platforms"
        action={
          <ChoiceTabs
            label="Period"
            value={days}
            onChange={setDays}
            options={ANALYTICS_RANGES.map((range) => ({ value: range, label: `${range} days` }))}
          />
        }
      />
      <div className={`space-y-5 ${analytics.isPlaceholderData ? "opacity-60" : ""}`}>
        <QueryBoundary query={analytics}>
          {(data) => (
            <>
              <Highlights analytics={data} />
              <Performance analytics={data} />
              <div className="grid items-start gap-5 lg:grid-cols-2">
                <Panel title="Engagement Comparison" className="animate-rise">
                  <EngagementChart analytics={data} />
                </Panel>
                <Panel title="Follower Growth" className="animate-rise">
                  <FollowerChart followers={data.followers} />
                </Panel>
              </div>
              <Panel title="Post Engagement Leaderboard" className="animate-rise">
                <p className="text-muted -mt-2 mb-4 text-sm">Your most viewed posts, ranked by engagement.</p>
                <Leaderboard topPosts={data.topPosts} />
              </Panel>
            </>
          )}
        </QueryBoundary>
        <Panel title="Best Times to Post" icon={CalendarDays} className="animate-rise">
          <QueryBoundary query={insights}>{(data) => <BestTimes insights={data} />}</QueryBoundary>
        </Panel>
      </div>
    </>
  );
}
