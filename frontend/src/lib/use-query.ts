"use client";

import { useCallback, useEffect, useState } from "react";

import { errorMessage } from "./http";

type Loader<T> = (signal: AbortSignal) => Promise<T>;

/**
 * Loads data now and whenever `load` changes (memoize it with `useCallback`). The previous data
 * stays visible meanwhile; an answer that arrives too late is dropped.
 */
export function useQuery<T>(load: Loader<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settled, setSettled] = useState<Loader<T> | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    load(signal)
      .then((loaded) => {
        if (signal.aborted) return;
        setData(loaded);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!signal.aborted) setError(errorMessage(err));
      })
      .finally(() => {
        if (!signal.aborted) setSettled(() => load);
      });
    return () => controller.abort();
  }, [load, version]);

  return {
    data,
    error,
    /** The shown data answers an earlier question. */
    isStale: settled !== load,
    reload: useCallback(() => setVersion((v) => v + 1), []),
    setData,
  };
}
