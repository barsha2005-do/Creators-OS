import { expect, it } from "vitest";
import { addMonths, monthGrid } from "./calendar";

it("fills whole weeks around a month", () => {
  const days = monthGrid(new Date(2026, 1, 14));
  expect(days).toHaveLength(28);
  expect(days[0]).toEqual(new Date(2026, 1, 1));

  const august = monthGrid(new Date(2026, 7, 31));
  expect(august).toHaveLength(42);
  expect(august[0]).toEqual(new Date(2026, 6, 26));
  expect(august.at(-1)).toEqual(new Date(2026, 8, 5));
});

it("steps over year ends and short months", () => {
  expect(addMonths(new Date(2026, 11, 31), 1)).toEqual(new Date(2027, 0, 1));
  expect(addMonths(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 1));
});
