"use client";

import { useEffect } from "react";

/**
 * Runs `task` now and then every `intervalMs`, one at a time. A failed run is skipped: the next
 * one asks again. Pass a stable function; null pauses it.
 */
export function usePolling(task: (() => Promise<void>) | null, intervalMs: number): void {
  useEffect(() => {
    if (task === null) return;
    const run = task;
    let isActive = true;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      await run().catch(() => undefined);
      if (isActive) timer = setTimeout(() => void poll(), intervalMs);
    }

    void poll();
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [task, intervalMs]);
}
