"use client";

import { useState } from "react";

/** Ticked rows of a list. They stay ticked on other pages and under other filters. */
export function useSelection() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  return {
    selected,
    /** Tick or untick some rows; the others stay as they are. */
    toggle: (ids: readonly string[], isOn: boolean) =>
      setSelected((current) => {
        const next = new Set(current);
        for (const id of ids) {
          if (isOn) next.add(id);
          else next.delete(id);
        }
        return next;
      }),
    clear: () => setSelected(new Set()),
  };
}
