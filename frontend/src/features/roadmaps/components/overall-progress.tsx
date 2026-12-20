import { TrophyIcon } from "lucide-react";

import type { Tally } from "../progress";

type OverallProgressProps = {
  code: string;
  tally: Tally;
};

/**
 * The user's progress through the whole certification, pinned above the badge: how many
 * services are explored and a bar in the certification's colors that grows with each one.
 */
export function OverallProgress({ code, tally }: OverallProgressProps) {
  const filled = tally.total === 0 ? 0 : (tally.explored / tally.total) * 100;
  return (
    <section
      aria-label={`${code} progress`}
      className="absolute inset-x-3 top-3 z-10 mx-auto max-w-lg rounded-2xl border bg-background/90 px-4 py-2.5 shadow-lg backdrop-blur motion-safe:animate-drop"
    >
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-1.5 truncate font-semibold">
          {tally.isComplete && (
            <TrophyIcon aria-hidden className="size-4 shrink-0 text-[var(--cert-accent)]" />
          )}
          {tally.isComplete ? `${code} roadmap complete` : `${code} progress`}
        </span>
        <span className="shrink-0 text-muted-foreground tabular-nums">
          {tally.explored} / {tally.total} services ·{" "}
          <strong className="text-foreground">{tally.percent}%</strong>
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Services explored"
        aria-valuemin={0}
        aria-valuemax={tally.total}
        aria-valuenow={tally.explored}
        aria-valuetext={`${tally.explored} of ${tally.total} services explored`}
        className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,var(--cert),var(--cert-accent))] motion-safe:transition-[width] motion-safe:duration-700 motion-safe:ease-out"
          style={{ width: `${filled}%` }}
        />
      </div>
    </section>
  );
}
