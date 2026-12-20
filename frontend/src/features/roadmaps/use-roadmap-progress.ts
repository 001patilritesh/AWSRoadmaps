"use client";

import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import { useQuery } from "@/lib/use-query";

import { getRoadmapProgress, markExplored, unmarkExplored } from "./api";
import { milestoneFor, saveErrorMessage, type Milestone } from "./progress";
import type { Roadmap } from "./schema";
import type { ExploredService, RoadmapProgress } from "./types";

/**
 * The signed-in user's progress through one roadmap, and a toggle that marks a service as
 * explored or not. The screen changes at once and is put back if the server says no; finishing a
 * stage or the whole roadmap calls `onMilestone`; so does each newly explored service.
 */
export function useRoadmapProgress(
  roadmap: Roadmap,
  onMilestone: (milestone: NonNullable<Milestone>) => void,
) {
  const load = useCallback(
    (signal: AbortSignal) => getRoadmapProgress(roadmap.id, signal),
    [roadmap.id],
  );
  const { data, error, reload, setData } = useQuery(load);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());

  const exploredAt = useMemo(
    () => new Map((data?.explored ?? []).map((e) => [e.service_id, e.explored_at])),
    [data],
  );
  const explored = useMemo(() => new Set(exploredAt.keys()), [exploredAt]);

  function update(change: (items: ExploredService[]) => ExploredService[]) {
    setData((current: RoadmapProgress | null) =>
      current ? { ...current, explored: change(current.explored) } : current,
    );
  }

  async function toggle(serviceId: string) {
    if (pending.has(serviceId) || data === null) return;
    const wasExplored = explored.has(serviceId);
    const milestone = wasExplored ? null : milestoneFor(roadmap, explored, serviceId);
    const without = (items: ExploredService[]) => items.filter((e) => e.service_id !== serviceId);
    const optimistic = { service_id: serviceId, explored_at: new Date().toISOString() };

    setPending((p) => new Set(p).add(serviceId));
    update((items) => (wasExplored ? without(items) : [...without(items), optimistic]));
    try {
      if (wasExplored) {
        await unmarkExplored(roadmap.id, serviceId);
      } else {
        const saved = await markExplored(roadmap.id, serviceId);
        update((items) => [...without(items), saved]);
        if (milestone) onMilestone(milestone);
      }
    } catch (err) {
      update((items) => (wasExplored ? [...without(items), optimistic] : without(items)));
      toast.error("Could not save your progress", { description: saveErrorMessage(err) });
    } finally {
      setPending((p) => {
        const next = new Set(p);
        next.delete(serviceId);
        return next;
      });
    }
  }

  return {
    explored,
    exploredAt,
    /** Progress could not be loaded (e.g. the roadmaps service is down). */
    error,
    /** Load the progress again, e.g. after an error. */
    reload,
    isLoaded: data !== null,
    pending,
    toggle,
  };
}
