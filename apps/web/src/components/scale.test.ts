import { expect, it } from "vitest";
import { niceTicks, ticksBetween } from "./scale";

it("covers the maximum with round steps", () => {
  expect(niceTicks(870)).toEqual([0, 500, 1000]);
  expect(niceTicks(4000)).toEqual([0, 1000, 2000, 3000, 4000]);
});

it("handles empty and tiny ranges without fractions", () => {
  expect(niceTicks(0)).toEqual([0, 1]);
  expect(niceTicks(2)).toEqual([0, 1, 2]);
});

it("can start above zero when only the change matters", () => {
  expect(ticksBetween(312_400, 320_700)).toEqual([310_000, 315_000, 320_000, 325_000]);
});
