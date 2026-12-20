/** Shapes of the roadmaps service's progress API (services/roadmaps, snake_case as sent). */

export type ExploredService = { service_id: string; explored_at: string };

export type RoadmapProgress = { roadmap_id: string; explored: ExploredService[] };

export type ProgressSummary = {
  roadmap_id: string;
  explored_count: number;
  last_explored_at: string;
};

/** The signed-in user's own copy of a lab guide: HTML with their edits, highlights and images. */
export type LabNote = { service_id: string; content: string; updated_at: string };
