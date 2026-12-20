"use client";

import { FlameIcon, RotateCwIcon, TrophyIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef } from "react";

import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@/lib/use-query";

import { getActivity } from "../api";
import { buildWeeks, monthLabels, streaks, type Level } from "../calendar";

/** Cell colors: the app's primary color, stronger with more services explored that day. */
const LEVEL_CLASS: Record<Level, string> = {
  0: "bg-muted",
  1: "bg-[color-mix(in_oklab,var(--primary)_30%,var(--color-muted))]",
  2: "bg-[color-mix(in_oklab,var(--primary)_55%,var(--color-muted))]",
  3: "bg-[color-mix(in_oklab,var(--primary)_80%,var(--color-muted))]",
  4: "bg-primary",
};
const LEVELS: readonly Level[] = [0, 1, 2, 3, 4];
/** Monday, Wednesday and Friday are labelled, as on GitHub. */
const WEEKDAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];
const DAY = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** A year of the user's learning, one square per day, like GitHub's contribution calendar. */
export function ActivityCalendar() {
  const load = useCallback((signal: AbortSignal) => getActivity(signal), []);
  const { data: activity, error, reload } = useQuery(load);
  const isLoading = !activity && !error;
  const scroller = useRef<HTMLDivElement>(null);

  const weeks = useMemo(
    () => (activity ? buildWeeks(activity.start, activity.end, activity.days) : []),
    [activity],
  );
  const months = useMemo(() => monthLabels(weeks), [weeks]);
  const streak = activity ? streaks(activity.days, activity.end) : null;

  // Show the latest weeks first when the year does not fit, as GitHub does.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollLeft = element.scrollWidth;
  }, [weeks]);

  return (
    <Card className="mb-6">
      <CardHeader className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="text-lg">Your activity</CardTitle>
          <CardDescription aria-live="polite">
            {activity
              ? `${plural(activity.total, "service")} explored in the last year`
              : error
                ? "Your activity can't be shown right now."
                : "Loading your year…"}
          </CardDescription>
        </div>
        {error && !activity && (
          <Button size="sm" variant="outline" onClick={reload}>
            <RotateCwIcon aria-hidden />
            Try again
          </Button>
        )}
        {streak && (
          <dl className="flex gap-2 text-sm">
            <Stat icon={<FlameIcon className="size-4 text-primary" />} label="Current streak">
              {plural(streak.current, "day")}
            </Stat>
            <Stat icon={<TrophyIcon className="size-4 text-primary" />} label="Longest streak">
              {plural(streak.longest, "day")}
            </Stat>
          </dl>
        )}
      </CardHeader>
      <CardContent>
        <div ref={scroller} className="overflow-x-auto pb-1">
          <div
            role="img"
            aria-label={
              activity
                ? `Activity calendar: ${plural(activity.total, "service")} explored from ${DAY.format(Date.parse(activity.start))} to ${DAY.format(Date.parse(activity.end))}`
                : isLoading
                  ? "Activity calendar loading"
                  : "Activity calendar unavailable"
            }
            className={cn(
              "inline-grid grid-cols-[auto_1fr] gap-x-2 text-[0.65rem] text-muted-foreground",
              isLoading && "motion-safe:animate-pulse",
              error && !activity && "opacity-50",
            )}
          >
            <span />
            <div className="relative h-4">
              {months.map(({ week, label }) => (
                <span key={`${week}-${label}`} className="absolute" style={{ left: week * 14 }}>
                  {label}
                </span>
              ))}
            </div>
            <div className="grid grid-rows-7 gap-[3px]">
              {WEEKDAY_LABELS.map((label, i) => (
                <span key={i} className="h-[11px] leading-[11px]">
                  {label}
                </span>
              ))}
            </div>
            <div className="flex gap-[3px]">
              {!activity &&
                PLACEHOLDER_WEEKS.map((w) => (
                  <div key={w} className="grid grid-rows-7 gap-[3px]">
                    {WEEKDAY_LABELS.map((_, d) => (
                      <span key={d} className="size-[11px] rounded-[3px] bg-muted" />
                    ))}
                  </div>
                ))}
              {weeks.map((week, w) => (
                <div key={w} className="grid grid-rows-7 gap-[3px]">
                  {week.map((cell, d) =>
                    cell ? (
                      <span
                        key={cell.date}
                        title={`${plural(cell.count, "service")} on ${DAY.format(Date.parse(cell.date))}`}
                        className={cn("size-[11px] rounded-[3px]", LEVEL_CLASS[cell.level])}
                      />
                    ) : (
                      <span key={`empty-${d}`} className="size-[11px]" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div
          aria-hidden
          className="mt-2 flex items-center justify-end gap-1 text-xs text-muted-foreground"
        >
          Less
          {LEVELS.map((level) => (
            <span key={level} className={cn("size-[11px] rounded-[3px]", LEVEL_CLASS[level])} />
          ))}
          More
        </div>
      </CardContent>
    </Card>
  );
}

/** Week columns of plain grey squares, in the calendar's shape, until the year is loaded. */
const PLACEHOLDER_WEEKS = Array.from({ length: 53 }, (_, w) => w);

function Stat({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl border px-3 py-1.5">
      {icon}
      <div>
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="font-semibold">{children}</dd>
      </div>
    </div>
  );
}
