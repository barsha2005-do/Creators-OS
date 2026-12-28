import { PLATFORM_IDS, type PlatformId } from "@postroom/shared";

/** Each platform keeps its color whichever others are shown. The ninth has no hue of its own and is dashed. */
export function platformLine(platform: PlatformId): { color: string; dash?: string } {
  const slot = PLATFORM_IDS.indexOf(platform) + 1;
  return slot <= 8 ? { color: `var(--color-chart-${slot})` } : { color: "var(--color-muted)", dash: "5 5" };
}
