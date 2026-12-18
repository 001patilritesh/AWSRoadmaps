import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

type SelectionBarProps = {
  count: number;
  /** How many rows match the filters, and how to select them all. */
  matching?: { total: number; onSelect: () => void };
  onClear: () => void;
  /** The actions on the selected rows. */
  children: ReactNode;
};

/** Stays in view while rows are ticked. */
export function SelectionBar({ count, matching, onClear, children }: SelectionBarProps) {
  if (count === 0) return null;
  return (
    <div
      role="region"
      aria-label="Selected companies"
      className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2 pl-4 text-card-foreground shadow-md motion-safe:animate-drop"
    >
      <p className="mr-auto text-sm font-medium" aria-live="polite">
        {count.toLocaleString()} selected
      </p>
      {matching && matching.total > count && (
        <Button type="button" size="sm" variant="link" onClick={matching.onSelect}>
          Select all {matching.total.toLocaleString()} results
        </Button>
      )}
      {children}
      <Button type="button" size="sm" variant="ghost" onClick={onClear}>
        Clear
      </Button>
    </div>
  );
}
