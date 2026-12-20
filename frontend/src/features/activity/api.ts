import { http } from "@/lib/http";

import type { Activity } from "./types";

/** The user's own time zone, so "today" and each day's count match their calendar. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Services explored per day over the last year, in the browser's time zone. */
export function getActivity(signal?: AbortSignal) {
  const params = new URLSearchParams({ tz: browserTimeZone() });
  return http<Activity>(`/activity?${params}`, { signal });
}
