import { createHash } from "node:crypto";
import type { Totals } from "@postroom/shared";
import type { Publisher } from "./publisher";

const DAY_MS = 86_400_000;

/** Marks posts that never left Postroom. */
export const SANDBOX_PREFIX = "sandbox-";

/** Made-up but repeatable growth: quick at first, then levelling off. */
export function simulateTotals(seed: string, ageMs: number): Totals {
  const bytes = createHash("sha256").update(seed).digest();
  const fraction = (index: number) => bytes[index]! / 255;
  const reach = 1_500 + fraction(0) ** 2 * 26_000;
  const progress = 1 - Math.exp(-Math.max(ageMs, 0) / DAY_MS / (2 + fraction(1) * 4));
  const views = Math.round(reach * progress);
  const likes = Math.round(views * (0.03 + fraction(2) * 0.07));
  return { views, likes, comments: Math.round(likes * (0.04 + fraction(3) * 0.1)) };
}

/** A steady climb that ends at the same count for everyone who asks on the same day. */
export function simulateFollowers(seed: string, time: number): number {
  const bytes = createHash("sha256").update(seed).digest();
  const fraction = (index: number) => bytes[index]! / 255;
  const day = Math.floor(time / DAY_MS) - 20_500;
  const start = 6_000 + fraction(4) ** 2 * 60_000;
  const daily = 8 + fraction(5) * 70;
  const wobble = Math.sin(day / 5 + fraction(6) * 6) * daily * 2;
  return Math.max(0, Math.round(start + day * daily + wobble));
}

/** Accepts every post and sends nothing anywhere. */
export const sandboxPublisher: Publisher = {
  async publish({ targetId }) {
    return { externalId: `${SANDBOX_PREFIX}${targetId}`, url: null };
  },
  async fetchMetrics({ externalId, publishedAt }) {
    return simulateTotals(externalId, Date.now() - publishedAt.getTime());
  },
  async fetchFollowers({ id }) {
    return simulateFollowers(id, Date.now());
  },
};
