import type { FollowersDto } from "@postroom/shared";
import { LineChart } from "@/components/line-chart";
import { EmptyState } from "@/components/panel";
import { formatCount, formatDay, formatFull } from "@/lib/format";

export function FollowerChart({ followers }: { followers: FollowersDto }) {
  if (followers.daily.length === 0) {
    return (
      <EmptyState title="No follower counts yet">
        Connect an account in Settings. Postroom checks its followers every hour.
      </EmptyState>
    );
  }
  return (
    <LineChart
      label="Followers across all accounts, by day"
      points={followers.daily.map(({ day }) => formatDay(day))}
      pointHeading="Day"
      series={[
        {
          id: "followers",
          label: "Followers",
          color: "var(--color-primary)",
          values: followers.daily.map((entry) => entry.followers),
        },
      ]}
      format={formatFull}
      formatTick={formatCount}
      zoomed
    />
  );
}
