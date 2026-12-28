import type { InsightsDto } from "@postroom/shared";
import Link from "next/link";
import { Badge } from "@/components/badge";
import { EmptyState } from "@/components/panel";
import { formatHour, formatPercent, nextOccurrence, weekdayName } from "@/lib/format";
import { useSession } from "@/lib/use-session";

const LEVELS = { very_high: "Very high", high: "High", average: "Average" };

const plural = (count: number) => `${count} ${count === 1 ? "post" : "posts"}`;

/** Each slot opens the composer with that time filled in. */
export function BestTimes({ insights }: { insights: InsightsDto }) {
  const { canEdit } = useSession();
  if (insights.bestTimes.length === 0) {
    return (
      <EmptyState title="Not enough posts yet">
        Publish at least five posts that get views, and your best hours show up here.
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {insights.bestTimes.map(({ weekday, hour, rate, posts, level }) => (
          <li key={`${weekday}-${hour}`} className="well text-center">
            <p className="text-muted text-sm">{weekdayName(weekday)}</p>
            <p className="my-1 text-xl font-bold tracking-tight">{formatHour(hour)}</p>
            <Badge tone={level === "very_high" ? "primary" : "neutral"}>{LEVELS[level]}</Badge>
            <p className="text-muted mt-2 text-xs">
              {formatPercent(rate)} from {plural(posts)}
            </p>
            {canEdit && (
              <Link
                href={`/create?at=${nextOccurrence(weekday, hour).getTime()}`}
                className="text-primary mt-1 inline-block text-xs font-medium underline"
              >
                Schedule for then
              </Link>
            )}
          </li>
        ))}
      </ul>
      <p className="text-muted mt-3 text-sm">
        Based on your last {plural(insights.sampleSize)}. Slots with a single post are only a hint.
      </p>
    </>
  );
}
