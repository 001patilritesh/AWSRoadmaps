import { ApiError, http } from "@/lib/http";

import type { ExploredService, LabNote, ProgressSummary, RoadmapProgress } from "./types";

const NOT_FOUND = 404;

const PROGRESS = "/progress";

function servicePath(roadmapId: string, serviceId: string): string {
  return `${PROGRESS}/${encodeURIComponent(roadmapId)}/services/${encodeURIComponent(serviceId)}`;
}

/** The services the signed-in user has explored in one roadmap. */
export function getRoadmapProgress(roadmapId: string, signal?: AbortSignal) {
  return http<RoadmapProgress>(`${PROGRESS}/${encodeURIComponent(roadmapId)}`, { signal });
}

/** How many services the signed-in user explored in each roadmap they started. */
export function listProgress(signal?: AbortSignal) {
  return http<ProgressSummary[]>(PROGRESS, { signal });
}

/** Idempotent: a service explored before keeps its first date. */
export function markExplored(roadmapId: string, serviceId: string) {
  return http<ExploredService>(servicePath(roadmapId, serviceId), { method: "PUT" });
}

export function unmarkExplored(roadmapId: string, serviceId: string) {
  return http<void>(servicePath(roadmapId, serviceId), { method: "DELETE" });
}

const LAB_NOTES = "/lab-notes";

function labNotePath(serviceId: string): string {
  return `${LAB_NOTES}/${encodeURIComponent(serviceId)}`;
}

/** The signed-in user's copy of a lab, or null when they haven't changed it. */
export async function getLabNote(serviceId: string, signal?: AbortSignal): Promise<LabNote | null> {
  try {
    return await http<LabNote>(labNotePath(serviceId), { signal });
  } catch (err) {
    if (err instanceof ApiError && err.status === NOT_FOUND) return null;
    throw err;
  }
}

export function saveLabNote(serviceId: string, content: string) {
  return http<LabNote>(labNotePath(serviceId), {
    method: "PUT",
    body: JSON.stringify({ content }),
  });
}

/** Drops the user's copy, so the original lab shows again. */
export function resetLabNote(serviceId: string) {
  return http<void>(labNotePath(serviceId), { method: "DELETE" });
}
