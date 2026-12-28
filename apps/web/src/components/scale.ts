/** Evenly spaced, round axis values that cover the range. */
export function ticksBetween(min: number, max: number, target = 4): number[] {
  if (max <= min) return [min, min + 1];
  const rough = (max - min) / target;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const factor = [1, 2, 5, 10].find((candidate) => candidate * magnitude >= rough) ?? 10;
  // Counts and percentages read best as whole numbers.
  const step = Math.max(1, factor * magnitude);
  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}

export const niceTicks = (max: number) => ticksBetween(0, max);
