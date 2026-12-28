export const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
export const addMonths = (date: Date, months: number) => new Date(date.getFullYear(), date.getMonth() + months, 1);
export const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** The days shown for a month: whole weeks from Sunday, including days of the months around it. */
export function monthGrid(month: Date): Date[] {
  const first = startOfMonth(month);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((first.getDay() + daysInMonth) / 7) * 7;
  // Counting by calendar day stays right when clocks change.
  return Array.from({ length: cells }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1 - first.getDay()));
}
