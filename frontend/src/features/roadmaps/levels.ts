/** Every level of AWS certification, in display order. */
export const LEVEL_IDS = [
  "foundational",
  "associate",
  "professional",
  "specialty",
  "business",
] as const;

export type LevelId = (typeof LEVEL_IDS)[number];

/**
 * The levels of AWS certification: four technical steps, from first to deepest, then the
 * business track, which stands apart from them.
 */
export type CertificationLevel = {
  id: LevelId;
  name: string;
  summary: string;
};

export const CERTIFICATION_LEVELS: readonly CertificationLevel[] = [
  {
    id: "foundational",
    name: "Foundational",
    summary: "Cloud basics and the core AWS services. No hands-on experience needed.",
  },
  {
    id: "associate",
    name: "Associate",
    summary: "Build, run and secure workloads on AWS for a chosen role.",
  },
  {
    id: "professional",
    name: "Professional",
    summary: "Design and operate complex systems across many AWS services.",
  },
  {
    id: "specialty",
    name: "Specialty",
    summary: "Deep knowledge of one area, such as security or networking.",
  },
  {
    id: "business",
    name: "Business",
    summary: "For people who shape AI strategy and adoption alongside technical teams.",
  },
];
