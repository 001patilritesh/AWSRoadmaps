import { http } from "@/lib/http";

import type { ExploredService, ProgressSummary, RoadmapProgress } from "./types";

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
