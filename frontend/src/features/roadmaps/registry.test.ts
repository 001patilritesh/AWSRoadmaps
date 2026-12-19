import { describe, expect, it } from "vitest";

import { findRoadmap, ROADMAPS } from "./registry";
import { roadmapSchema } from "./schema";

describe("ROADMAPS", () => {
  it("has DVA-C03 with ten stages in learning order", () => {
    const roadmap = findRoadmap("dva-c03");

    expect(roadmap?.code).toBe("DVA-C03");
    expect(roadmap?.stages.map((s) => s.id)).toEqual([
      "foundations",
      "core",
      "data",
      "serverless",
      "integration",
      "security",
      "containers",
      "delivery",
      "observability",
      "ai",
    ]);
  });

  it("gives every roadmap's domain weights a total of 100", () => {
    for (const roadmap of ROADMAPS) {
      expect(roadmap.domains.reduce((sum, d) => sum + d.weight, 0)).toBe(100);
    }
  });

  it("returns undefined for an unknown roadmap", () => {
    expect(findRoadmap("nope")).toBeUndefined();
  });
});

describe("roadmapSchema", () => {
  const valid = {
    id: "x",
    code: "X",
    name: "X",
    level: "associate",
    summary: "s",
    examGuideUrl: "https://example.com",
    badge: "x.png",
    theme: { color: "#2025D6", accent: "#3C92F9" },
    domains: [{ id: "d1", name: "D", weight: 100 }],
    categories: { compute: { label: "Compute", color: "#ED7100" } },
    stages: [
      {
        id: "s1",
        title: "S",
        summary: "s",
        services: [
          { id: "a", name: "A", category: "compute", icon: "a", domains: ["d1"], why: "w" },
        ],
      },
    ],
  };

  it("accepts a valid file", () => {
    expect(roadmapSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects a badge that is not a .png or .svg file name, and colors that are not #RRGGBB", () => {
    const result = roadmapSchema.safeParse({
      ...valid,
      badge: "../x.gif",
      theme: { color: "blue", accent: "#3C92F9" },
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path.join("."))).toEqual(
      expect.arrayContaining(["badge", "theme.color"]),
    );
  });

  it("rejects unknown categories, unknown domains and repeated services", () => {
    const service = { id: "a", name: "A", category: "nope", icon: "a", domains: ["d9"], why: "w" };
    const broken = {
      ...valid,
      stages: [{ ...valid.stages[0], services: [service, { ...service, category: "compute" }] }],
    };

    const result = roadmapSchema.safeParse(broken);

    expect(result.success).toBe(false);
    const messages = result.error?.issues.map((i) => i.message) ?? [];
    expect(messages).toEqual(
      expect.arrayContaining([
        'Unknown category "nope"',
        'Unknown domain "d9"',
        'Service "a" appears twice',
      ]),
    );
  });
});
