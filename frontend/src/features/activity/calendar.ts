import type { ActivityDay } from "./types";

/**
 * The activity calendar's grid and numbers (pure, so it is unit-tested). Like GitHub's: one
 * column per week, Sunday at the top, the year ending today on the right.
 *
 * Dates are "YYYY-MM-DD" strings and all date arithmetic is done in UTC, so a user's time zone
 * or a daylight-saving change can never shift a day.
 */

export type Level = 0 | 1 | 2 | 3 | 4;
export type Cell = { date: string; count: number; level: Level };
/** Seven slots, Sunday to Saturday; `null` before the first day or after the last. */
export type Week = (Cell | null)[];
export type MonthLabel = { week: number; label: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_IN_WEEK = 7;
const MONTH = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });

function toTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function toDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** 0 for no activity, then four steps relative to the busiest day, as on GitHub. */
export function levelFor(count: number, max: number): Level {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4))) as Level;
}

/** Every day from `start` to `end`, grouped into weeks that start on Sunday. */
export function buildWeeks(start: string, end: string, days: readonly ActivityDay[]): Week[] {
  const counts = new Map(days.map((d) => [d.date, d.count]));
  const max = Math.max(0, ...counts.values());
  const first = toTime(start);
  const last = toTime(end);
  const weeks: Week[] = [];
  let week: Week = Array.from({ length: new Date(first).getUTCDay() }, () => null);

  for (let time = first; time <= last; time += DAY_MS) {
    const date = toDate(time);
    const count = counts.get(date) ?? 0;
    week.push({ date, count, level: levelFor(count, max) });
    if (week.length === DAYS_IN_WEEK) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    weeks.push([...week, ...Array.from({ length: DAYS_IN_WEEK - week.length }, () => null)]);
  }
  return weeks;
}

/** A month's short name over the first week that holds its 1st (none for a partial first month). */
export function monthLabels(weeks: readonly Week[]): MonthLabel[] {
  const labels: MonthLabel[] = [];
  weeks.forEach((week, index) => {
    const first = week.find((cell) => cell?.date.endsWith("-01"));
    if (first) labels.push({ week: index, label: MONTH.format(toTime(first.date)) });
  });
  return labels;
}

/**
 * The current streak (consecutive active days up to today, or up to yesterday while today is
 * still empty) and the longest streak in the range.
 */
export function streaks(
  days: readonly ActivityDay[],
  today: string,
): { current: number; longest: number } {
  const active = new Set(days.filter((d) => d.count > 0).map((d) => d.date));
  const sorted = [...active].sort();
  let longest = 0;
  let run = 0;
  let previous = Number.NaN;
  for (const date of sorted) {
    const time = toTime(date);
    run = time - previous === DAY_MS ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = time;
  }

  let cursor = toTime(today);
  if (!active.has(today)) cursor -= DAY_MS;
  let current = 0;
  while (active.has(toDate(cursor))) {
    current += 1;
    cursor -= DAY_MS;
  }
  return { current, longest };
}
