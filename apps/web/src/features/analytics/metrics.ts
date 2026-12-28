import type { Totals } from "@postroom/shared";

export type Metric = keyof Totals;

export const METRICS: { id: Metric; label: string }[] = [
  { id: "views", label: "Views" },
  { id: "likes", label: "Likes" },
  { id: "comments", label: "Comments" },
];

export const metricLabel = (metric: Metric) => METRICS.find(({ id }) => id === metric)!.label;
