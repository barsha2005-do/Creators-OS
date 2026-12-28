import { describe, expect, it } from "vitest";
import { changeSince, formatAgo, formatCount, formatCountdown, formatHour, nextOccurrence, toLocalInput } from "./format";

const MINUTE = 60_000;

describe("format", () => {
  it("counts down in the two largest units", () => {
    expect(formatCountdown(26 * 60 * MINUTE)).toBe("1d 2h");
    expect(formatCountdown(192 * MINUTE)).toBe("3h 12m");
    expect(formatCountdown(4 * MINUTE + 9_000)).toBe("4m 09s");
    expect(formatCountdown(-5)).toBe("0s");
  });

  it("shortens only large counts", () => {
    expect(formatCount(1284)).toBe("1,284");
    expect(formatCount(12_900)).toBe("12.9K");
  });

  it("describes how long ago something happened", () => {
    const now = Date.parse("2026-01-02T12:00:00Z");
    expect(formatAgo("2026-01-02T11:59:40Z", now)).toBe("now");
    expect(formatAgo("2026-01-02T09:00:00Z", now)).toBe("3h ago");
  });

  it("round-trips a local time through the date input", () => {
    const date = new Date(2026, 0, 5, 9, 30);
    expect(new Date(toLocalInput(date)).getTime()).toBe(date.getTime());
  });

  it("has no change to report without an earlier period", () => {
    expect(changeSince(50, 0)).toBeNull();
    expect(changeSince(50, 100)).toEqual({ percent: 50, direction: "down" });
  });

  it("finds the next time a weekly slot comes around", () => {
    const wednesdayNoon = new Date(2026, 0, 7, 12, 0);
    expect(nextOccurrence(3, 17, wednesdayNoon)).toEqual(new Date(2026, 0, 7, 17));
    expect(nextOccurrence(3, 9, wednesdayNoon)).toEqual(new Date(2026, 0, 14, 9));
    expect(nextOccurrence(1, 9, wednesdayNoon)).toEqual(new Date(2026, 0, 12, 9));
  });

  it("writes hours on a twelve-hour clock", () => {
    expect([0, 9, 12, 17].map(formatHour)).toEqual(["12 AM", "9 AM", "12 PM", "5 PM"]);
  });
});
