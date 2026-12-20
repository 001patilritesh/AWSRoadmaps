import { z } from "zod";

import catalogFile from "./data/certifications.json";
import { LEVEL_IDS, type LevelId } from "./levels";
import { ROADMAPS } from "./registry";
import type { Roadmap } from "./schema";

/**
 * Every current AWS certification (data/certifications.json), taken from AWS's official exam
 * guides. Contributors build roadmaps from these guides only. A certification is "ready" when a
 * roadmap with the same exam code is registered in registry.ts; every other one is open for
 * contributions.
 */

const certificationSchema = z.object({
  code: z.string().regex(/^[A-Z]{3}-C\d{2}$/, "an exam code such as SAA-C03"),
  name: z.string().min(1),
  level: z.enum(LEVEL_IDS),
  badge: z.string().regex(/^[a-z0-9-]+\.(png|svg)$/, "a .png or .svg file name"),
  guideUrl: z.url(),
  pdfUrl: z.url(),
  note: z.string().min(1).optional(),
  domains: z.array(z.object({ name: z.string().min(1), weight: z.number().min(0).max(100) })),
});

export const catalogSchema = z.object({ certifications: z.array(certificationSchema).min(1) });

export type Certification = z.infer<typeof certificationSchema> & {
  /** The roadmap for this exam, or undefined while it is still wanted. */
  roadmap: Roadmap | undefined;
};

export const CERTIFICATIONS: readonly Certification[] = catalogSchema
  .parse(catalogFile)
  .certifications.map((cert) => ({
    ...cert,
    roadmap: ROADMAPS.find((roadmap) => roadmap.code === cert.code),
  }));

export function certificationsAt(level: LevelId): readonly Certification[] {
  return CERTIFICATIONS.filter((cert) => cert.level === level);
}

export const READY_COUNT = CERTIFICATIONS.filter((cert) => cert.roadmap).length;
