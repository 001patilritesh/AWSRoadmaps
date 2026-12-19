import dvaC03 from "./data/dva-c03.json";
import { roadmapSchema, type Roadmap } from "./schema";

/**
 * Every certification roadmap, in display order. To add one: write `data/<id>.json` (see
 * schema.ts) and add it here. Parsing fails loudly on a mistake in a file.
 */
const ROADMAP_FILES: readonly unknown[] = [dvaC03];

export const ROADMAPS: readonly Roadmap[] = ROADMAP_FILES.map((file) => roadmapSchema.parse(file));

export function findRoadmap(id: string): Roadmap | undefined {
  return ROADMAPS.find((roadmap) => roadmap.id === id);
}
