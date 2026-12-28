"use client";

import { PLATFORMS, type AnalyticsDto } from "@postroom/shared";
import { CalendarClock, FileText, Heart, Plus, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { PlatformBadges } from "@/components/badge";
import { ButtonLink } from "@/components/button";
import { EmptyState, PageHeader, Panel, ViewAll } from "@/components/panel";
import { PlatformIcon } from "@/components/platform-icon";
import { QueryBoundary } from "@/components/query-boundary";
import { FollowerChart } from "@/features/analytics/follower-chart";
import { NotificationRow } from "@/features/notifications/notification-row";
import { postLabel } from "@/features/posts/post-label";
import { formatChange, formatCount, formatDateTime, formatPercent } from "@/lib/format";
import { useAnalytics, useNotifications, usePostCounts, usePosts, usePostsBetween } from "@/lib/queries";
import { useNow } from "@/lib/use-now";
import { useSession } from "@/lib/use-session";

function StatCard({
  label,
  value,
  note,
  icon: Icon,
  index,
}: {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  index: number;
}) {
  return (
    <div className="card animate-rise" style={{ "--i": index }}>
      <dt className="text-muted flex items-center justify-between text-sm">
        {label}
        <span className="bg-primary-wash text-primary grid size-8 place-items-center rounded-lg">
          <Icon aria-hidden className="size-4" />
        </span>
      </dt>
      <dd className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{value}</dd>
      <dd className="text-muted mt-1 text-sm">{note}</dd>
    </div>
  );
}

function Stats({ analytics }: { analytics: AnalyticsDto | undefined }) {
  const counts = usePostCounts().data;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const dueToday = usePostsBetween(today, tomorrow).data?.filter(({ status }) => status === "scheduled").length;

  const { followers, engagement } = analytics ?? {};
  const change =
    engagement?.rate != null && engagement.previous != null
      ? Math.round((engagement.rate - engagement.previous) * 1000) / 10
      : null;
  return (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        index={0}
        icon={Users}
        label="Total Followers"
        value={followers?.current == null ? "–" : formatCount(followers.current)}
        note={followers?.current == null ? "Counted within an hour" : `${formatChange(followers.weeklyChange)} this week`}
      />
      <StatCard
        index={1}
        icon={Heart}
        label="Engagement"
        value={engagement?.rate == null ? "–" : formatPercent(engagement.rate)}
        note={change === null ? "Last 30 days" : `${formatChange(change)} pts vs. previous 30 days`}
      />
      <StatCard
        index={2}
        icon={FileText}
        label="Total Posts"
        value={counts ? formatCount(counts.published + counts.partially_published) : "–"}
        note={counts ? `${counts.draft} in drafts` : "Published"}
      />
      <StatCard
        index={3}
        icon={CalendarClock}
        label="Scheduled Posts"
        value={counts ? formatCount(counts.scheduled) : "–"}
        note={dueToday === undefined ? "In the queue" : `${dueToday} today`}
      />
    </dl>
  );
}

function EngagementBars({ byPlatform }: Pick<AnalyticsDto, "byPlatform">) {
  const rows = byPlatform.filter(({ rate }) => rate !== null).sort((a, b) => b.rate! - a.rate!);
  if (rows.length === 0) {
    return <EmptyState title="No engagement yet">Likes and comments per view show up after your first posts.</EmptyState>;
  }
  const highest = Math.max(...rows.map(({ rate }) => rate!), 0.0001);
  return (
    <ul className="space-y-3">
      {rows.map(({ platform, rate }) => (
        <li key={platform} className="grid grid-cols-[7.5rem_minmax(0,1fr)_3rem] items-center gap-3 text-sm">
          <span className="flex items-center gap-2">
            <PlatformIcon platform={platform} className="text-muted size-3.5" />
            <span className="truncate">{PLATFORMS[platform].name}</span>
          </span>
          <span aria-hidden className="h-4">
            <span
              className="bg-primary block h-full min-w-0.5 rounded-r"
              style={{ width: `${(rate! / highest) * 100}%` }}
            />
          </span>
          <span className="text-right font-medium tabular-nums">{formatPercent(rate!)}</span>
        </li>
      ))}
    </ul>
  );
}

function RecentNotifications() {
  const now = useNow(30_000);
  return (
    <Panel
      title="Recent Notifications"
      action={<ViewAll href="/notifications" label="View all notifications" />}
      className="animate-rise"
    >
      <QueryBoundary query={useNotifications({ limit: 4 })}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState title="All quiet">Alerts about your posts and messages show up here.</EmptyState>
          ) : (
            <ul className="-mx-3">
              {items.map((item) => (
                <li key={item.id}>
                  <NotificationRow item={item} now={now} />
                </li>
              ))}
            </ul>
          )
        }
      </QueryBoundary>
    </Panel>
  );
}

function UpcomingPosts() {
  const { canEdit } = useSession();
  return (
    <Panel
      title="Upcoming Posts"
      action={<ViewAll href="/scheduled" label="View all scheduled posts" />}
      className="animate-rise"
    >
      <QueryBoundary query={usePosts("scheduled")}>
        {(posts) =>
          posts.length === 0 ? (
            <EmptyState title="Nothing scheduled">
              {canEdit ? (
                <ButtonLink href="/create" className="mt-3">
                  Create a post
                </ButtonLink>
              ) : (
                "Posts waiting to go out show up here."
              )}
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {posts.slice(0, 4).map((post) => (
                <li key={post.id}>
                  <Link
                    href={`/posts/${post.id}`}
                    className="well hover:bg-sunken flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
                  >
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="block truncate text-sm font-medium">{postLabel(post)}</span>
                      <span className="text-muted text-xs tabular-nums">{formatDateTime(post.scheduledAt!)}</span>
                    </span>
                    <PlatformBadges platforms={post.targets.map(({ platform }) => platform)} />
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryBoundary>
    </Panel>
  );
}

export function Dashboard() {
  const { canEdit } = useSession();
  const analytics = useAnalytics(30);
  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Your creator command center"
        action={
          canEdit && (
            <ButtonLink href="/create">
              <Plus aria-hidden className="size-4" />
              Create Post
            </ButtonLink>
          )
        }
      />
      <div className="space-y-5">
        <Stats analytics={analytics.data} />
        <div className="grid items-start gap-5 lg:grid-cols-3">
          <Panel title="Follower Growth" className="animate-rise lg:col-span-2">
            <QueryBoundary query={analytics}>{({ followers }) => <FollowerChart followers={followers} />}</QueryBoundary>
          </Panel>
          <Panel title="Engagement by Platform" className="animate-rise">
            <QueryBoundary query={analytics}>{(data) => <EngagementBars byPlatform={data.byPlatform} />}</QueryBoundary>
          </Panel>
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <RecentNotifications />
          <UpcomingPosts />
        </div>
      </div>
    </>
  );
}
