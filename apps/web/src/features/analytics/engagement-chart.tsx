import { PLATFORMS, type AnalyticsDto, type PlatformId } from "@postroom/shared";
import { useState } from "react";
import { LineChart } from "@/components/line-chart";
import { EmptyState } from "@/components/panel";
import { formatDay, formatPercent } from "@/lib/format";
import { platformLine } from "./platform-colors";

/** More lines than this cannot be told apart. */
const MAX_LINES = 5;

export function EngagementChart({ analytics }: { analytics: AnalyticsDto }) {
  const { engagementOverTime, engagementStep, byPlatform } = analytics;
  const available = byPlatform.filter(({ rate }) => rate !== null).map(({ platform }) => platform);
  const [chosen, setChosen] = useState<PlatformId[] | null>(null);
  const shown = (chosen ?? available.slice(0, 4)).filter((platform) => available.includes(platform));

  if (engagementOverTime.length === 0 || available.length === 0) {
    return <EmptyState title="Nothing to compare yet">Lines show up once your posts have views.</EmptyState>;
  }
  const toggle = (platform: PlatformId) =>
    setChosen(shown.includes(platform) ? shown.filter((id) => id !== platform) : [...shown, platform]);

  return (
    <>
      <div role="group" aria-label="Platforms to compare" className="mb-4 flex flex-wrap gap-2">
        {available.map((platform) => {
          const isShown = shown.includes(platform);
          return (
            <button
              key={platform}
              type="button"
              aria-pressed={isShown}
              disabled={isShown ? shown.length === 1 : shown.length >= MAX_LINES}
              onClick={() => toggle(platform)}
              className="border-line aria-pressed:bg-sunken not-aria-pressed:text-muted flex min-h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium disabled:cursor-not-allowed not-aria-pressed:disabled:opacity-50"
            >
              <span
                aria-hidden
                className="size-2.5 rounded-full border-2"
                style={{
                  borderColor: platformLine(platform).color,
                  background: isShown ? platformLine(platform).color : undefined,
                }}
              />
              {PLATFORMS[platform].name}
            </button>
          );
        })}
      </div>
      <LineChart
        label="Likes and comments per view, by platform"
        points={engagementOverTime.map(({ day }) => formatDay(day))}
        pointHeading={engagementStep === 1 ? "Day" : `${engagementStep} days from`}
        series={shown.map((platform) => ({
          id: platform,
          label: PLATFORMS[platform].name,
          ...platformLine(platform),
          // The chart's scale works in whole percents.
          values: engagementOverTime.map(({ rates }) => (rates[platform] === undefined ? null : rates[platform] * 100)),
        }))}
        format={(value) => formatPercent(value / 100)}
        formatTick={(value) => `${value}%`}
      />
      {available.length > MAX_LINES && (
        <p className="text-muted mt-2 text-sm">Compare up to {MAX_LINES} platforms at a time.</p>
      )}
    </>
  );
}
