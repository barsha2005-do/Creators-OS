const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en");

export const formatCount = (value: number) => (Math.abs(value) < 10_000 ? full : compact).format(value);
export const formatFull = (value: number) => full.format(value);

const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
/** Takes a fraction: 0.048 becomes "4.8%". */
export const formatPercent = (fraction: number) => percent.format(fraction);

const signed = new Intl.NumberFormat("en", { signDisplay: "exceptZero" });
export const formatChange = (value: number) => signed.format(value);

const dateTime = new Intl.DateTimeFormat("en", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

/** Metric days are UTC calendar days, so they are formatted in UTC. */
const utcDay = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
export const formatDay = (day: string) => utcDay.format(new Date(`${day}T00:00:00Z`));

export function formatAgo(iso: string, now: number): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / (24 * 60))}d ago`;
}

/** "2d 4h", "3h 12m", "4m 09s": the two units that matter most. */
export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
  return `${seconds}s`;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Value for a datetime-local input, in the viewer's own time zone. */
export const toLocalInput = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

export type Change = { percent: number; direction: "up" | "down" | "flat" } | null;

/** Null when there is no earlier period to compare with. */
export function changeSince(current: number, previous: number): Change {
  if (previous <= 0) return null;
  const percent = Math.round(((current - previous) / previous) * 100);
  return { percent: Math.abs(percent), direction: percent > 0 ? "up" : percent < 0 ? "down" : "flat" };
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const weekdayName = (weekday: number) => WEEKDAYS[weekday]!;

export const formatHour = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

/** The next time a weekday and hour come around, in the viewer's time zone. */
export function nextOccurrence(weekday: number, hour: number, now = new Date()): Date {
  const date = new Date(now);
  date.setHours(hour, 0, 0, 0);
  date.setDate(date.getDate() + ((weekday - now.getDay() + 7) % 7));
  if (date <= now) date.setDate(date.getDate() + 7);
  return date;
}
