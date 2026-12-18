/** The four levels of AWS certification, from first step to deepest. */
export type CertificationLevel = {
  id: "foundational" | "associate" | "professional" | "specialty";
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
    summary: "Deep knowledge of one area, such as security or machine learning.",
  },
];
