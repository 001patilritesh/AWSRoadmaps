import { ApiError } from "@/lib/http";

import type { Roadmap } from "./schema";

/**
 * Progress through a roadmap, from the ids of the explored services (pure, so it is
 * unit-tested). Ids that are not in the roadmap, e.g. a service since removed from its JSON, do
 * not count.
 */

export type Tally = { explored: number; total: number; percent: number; isComplete: boolean };

/**
 * What exploring one more service completed: the celebration to show, biggest first. Every new
 * service is a small win; finishing its stage or the whole roadmap is a bigger one.
 */
export type Milestone =
  | { kind: "roadmap" }
  | { kind: "stage"; stageId: string; stageIndex: number }
  | { kind: "service"; serviceId: string; overall: Tally }
  | null;

function tally(serviceIds: readonly string[], explored: ReadonlySet<string>): Tally {
  const done = serviceIds.filter((id) => explored.has(id)).length;
  const total = serviceIds.length;
  return {
    explored: done,
    total,
    percent: total === 0 ? 0 : Math.floor((done / total) * 100),
    isComplete: total > 0 && done === total,
  };
}

export function stageTally(
  roadmap: Roadmap,
  stageId: string,
  explored: ReadonlySet<string>,
): Tally {
  const stage = roadmap.stages.find((s) => s.id === stageId);
  return tally(stage?.services.map((s) => s.id) ?? [], explored);
}

export function roadmapTally(roadmap: Roadmap, explored: ReadonlySet<string>): Tally {
  return tally(
    roadmap.stages.flatMap((s) => s.services.map((service) => service.id)),
    explored,
  );
}

/** Progress for a roadmap from a count alone (the list page has counts, not ids). */
export function tallyFromCount(roadmap: Roadmap, exploredCount: number): Tally {
  const total = roadmap.stages.reduce((n, s) => n + s.services.length, 0);
  const done = Math.min(exploredCount, total);
  return {
    explored: done,
    total,
    percent: total === 0 ? 0 : Math.floor((done / total) * 100),
    isComplete: total > 0 && done === total,
  };
}

/**
 * The milestone reached by exploring `serviceId`: the whole roadmap if that finished it, else its
 * stage if that finished the stage, else the service itself with the progress it brings. Nothing
 * for a service explored before.
 */
export function milestoneFor(
  roadmap: Roadmap,
  before: ReadonlySet<string>,
  serviceId: string,
): Milestone {
  if (before.has(serviceId)) return null;
  const after = new Set(before).add(serviceId);
  if (roadmapTally(roadmap, after).isComplete) return { kind: "roadmap" };
  const stageIndex = roadmap.stages.findIndex((s) => s.services.some((x) => x.id === serviceId));
  const stage = roadmap.stages[stageIndex];
  if (stage && stageTally(roadmap, stage.id, after).isComplete) {
    return { kind: "stage", stageId: stage.id, stageIndex };
  }
  return { kind: "service", serviceId, overall: roadmapTally(roadmap, after) };
}

/** Shown when the roadmaps service is down or failing, instead of its bare status text. */
export const PROGRESS_UNAVAILABLE =
  "Progress tracking is unavailable right now. Try again in a moment.";

/** The server's reason for a refusal; a generic line when it could not answer at all. */
export function saveErrorMessage(err: unknown): string {
  return err instanceof ApiError && err.status < 500 ? err.message : PROGRESS_UNAVAILABLE;
}
