import type { PostDto } from "@postroom/shared";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/button";
import { EmptyState, Panel } from "@/components/panel";
import { PlatformIcons } from "@/components/platform-icon";
import { QueryBoundary } from "@/components/query-boundary";
import { usePostsBetween } from "@/lib/queries";
import { addMonths, isSameDay, monthGrid, startOfMonth } from "./calendar";
import { postLabel } from "./post-label";
import { statusLabel } from "./post-status";

const monthName = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
const dayName = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long" });
const weekday = new Intl.DateTimeFormat("en", { weekday: "short" });
const time = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });

const LOOKS: Record<PostDto["status"], string> = {
  draft: "bg-sunken",
  scheduled: "bg-accent-wash text-accent",
  publishing: "bg-accent-wash text-accent",
  published: "bg-primary-wash text-primary",
  partially_published: "bg-danger-wash text-danger",
  failed: "bg-danger-wash text-danger",
};

const postsOn = (posts: PostDto[], day: Date) => posts.filter((post) => isSameDay(new Date(post.scheduledAt!), day));

function CalendarPost({ post }: { post: PostDto }) {
  return (
    <Link
      href={`/posts/${post.id}`}
      title={`${postLabel(post)} (${statusLabel(post.status)})`}
      className={`block truncate rounded px-1.5 py-0.5 text-xs hover:underline ${LOOKS[post.status]}`}
    >
      <span className="sr-only">{statusLabel(post.status)}, </span>
      <span className="tabular-nums">{time.format(new Date(post.scheduledAt!))}</span> {postLabel(post)}
    </Link>
  );
}

function MonthTable({ month, days, posts }: { month: Date; days: Date[]; posts: PostDto[] }) {
  const today = new Date();
  const weeks = Array.from({ length: days.length / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7));
  return (
    <table className="hidden w-full table-fixed md:table">
      <caption className="sr-only">Posts in {monthName.format(month)}</caption>
      <thead>
        <tr>
          {weeks[0]!.map((day) => (
            <th key={day.getDay()} scope="col" className="text-muted pb-2 text-xs font-medium">
              {weekday.format(day)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0]!.getTime()}>
            {week.map((day) => {
              const isToday = isSameDay(day, today);
              return (
                <td
                  key={day.getTime()}
                  className={`border-line h-28 border p-1.5 align-top ${day.getMonth() === month.getMonth() ? "" : "bg-sunken/40"}`}
                >
                  <time
                    dateTime={day.toDateString()}
                    aria-current={isToday ? "date" : undefined}
                    className={`mb-1 grid size-6 place-items-center rounded-full text-xs tabular-nums ${isToday ? "bg-primary text-on-primary font-semibold" : "text-muted"}`}
                  >
                    {day.getDate()}
                  </time>
                  <div className="max-h-20 space-y-1 overflow-y-auto">
                    {postsOn(posts, day).map((post) => (
                      <CalendarPost key={post.id} post={post} />
                    ))}
                  </div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Phones are too narrow for a month table, so they list the days that have posts. */
function Agenda({ month, days, posts }: { month: Date; days: Date[]; posts: PostDto[] }) {
  const busy = days.filter((day) => day.getMonth() === month.getMonth() && postsOn(posts, day).length > 0);
  if (busy.length === 0) {
    return (
      <div className="md:hidden">
        <EmptyState title="No posts this month">Look at another month, or schedule something.</EmptyState>
      </div>
    );
  }
  return (
    <ol className="space-y-5 md:hidden">
      {busy.map((day) => (
        <li key={day.getTime()}>
          <h3 className="mb-2 text-sm">{dayName.format(day)}</h3>
          <ul className="space-y-2">
            {postsOn(posts, day).map((post) => (
              <li key={post.id}>
                <Link href={`/posts/${post.id}`} className="well block text-sm">
                  <span className="block truncate font-medium">{postLabel(post)}</span>
                  <span className="text-muted flex items-center gap-3 text-xs">
                    {time.format(new Date(post.scheduledAt!))} · {statusLabel(post.status)}
                    <PlatformIcons platforms={post.targets.map(({ platform }) => platform)} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

export function PostCalendar() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const days = monthGrid(month);
  const last = days.at(-1)!;
  const posts = usePostsBetween(days[0]!, new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1));
  return (
    <Panel
      title={monthName.format(month)}
      action={
        <div className="flex items-center gap-1">
          <Button variant="quiet" size="small" onClick={() => setMonth(startOfMonth(new Date()))}>
            Today
          </Button>
          <Button variant="secondary" size="small" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
            <ChevronLeft aria-hidden className="size-4" />
          </Button>
          <Button variant="secondary" size="small" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight aria-hidden className="size-4" />
          </Button>
        </div>
      }
    >
      <QueryBoundary query={posts}>
        {(items) => (
          <div className={posts.isPlaceholderData ? "opacity-60" : ""}>
            <MonthTable month={month} days={days} posts={items} />
            <Agenda month={month} days={days} posts={items} />
          </div>
        )}
      </QueryBoundary>
    </Panel>
  );
}
