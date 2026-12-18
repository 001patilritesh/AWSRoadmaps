import type { ZodType } from "zod";

export type LocalStore<T> = {
  get: () => T;
  set: (value: T) => void;
  subscribe: (listener: () => void) => () => void;
  /** The storage key changed: read again. */
  refresh: () => void;
};

/**
 * A small JSON value in localStorage, shared by every tab; use it with `useSyncExternalStore`.
 * `getKey` returning null means "nowhere to store yet": reads give `fallback`, writes are dropped.
 */
export function createLocalStore<T>(
  getKey: () => string | null,
  schema: ZodType<T>,
  fallback: T,
): LocalStore<T> {
  const listeners = new Set<() => void>();
  // React needs the same object back while nothing changed.
  let cache: { raw: string | null; value: T } = { raw: null, value: fallback };

  function parse(raw: string | null): T {
    if (raw === null) return fallback;
    try {
      const parsed = schema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : fallback;
    } catch {
      return fallback; // Not JSON: someone edited it.
    }
  }

  function refresh() {
    listeners.forEach((listener) => listener());
  }

  return {
    get() {
      const key = getKey();
      let raw: string | null = null;
      try {
        raw = key === null ? null : localStorage.getItem(key);
      } catch {
        // The browser blocks storage: carry on without it.
      }
      if (raw !== cache.raw) cache = { raw, value: parse(raw) };
      return cache.value;
    },
    set(value) {
      const key = getKey();
      if (key === null) return;
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Blocked or full: the value is a convenience, not worth an error.
      }
      refresh();
    },
    subscribe(listener) {
      listeners.add(listener);
      window.addEventListener("storage", listener); // Fired by changes in other tabs.
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    refresh,
  };
}
