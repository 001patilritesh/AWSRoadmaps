import { describe, expect, it } from "vitest";

import { CANVAS_WIDTH, layoutRoadmap, PER_ROW, type Box } from "./layout";
import { findRoadmap } from "./registry";

const roadmap = findRoadmap("dva-c03")!; // the file ships with the app

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

describe("layoutRoadmap", () => {
  const layout = layoutRoadmap(roadmap);
  const boxes = [...layout.stages.map((s) => s.box), ...layout.services.map((s) => s.box)];

  it("places every stage and service once", () => {
    const serviceCount = roadmap.stages.reduce((n, s) => n + s.services.length, 0);

    expect(layout.stages).toHaveLength(roadmap.stages.length);
    expect(layout.services).toHaveLength(serviceCount);
  });

  it("never overlaps two nodes and keeps them inside the canvas", () => {
    boxes.forEach((a, i) => {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width).toBeLessThanOrEqual(layout.width);
      expect(a.y + a.height).toBeLessThanOrEqual(layout.height);
      boxes.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false));
    });
  });

  it("centres every stage on the spine, top to bottom, joined in order", () => {
    for (const { box } of layout.stages) expect(box.x + box.width / 2).toBe(CANVAS_WIDTH / 2);
    const tops = layout.stages.map((s) => s.box.y);

    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(layout.edges.filter((e) => e.kind === "spine")).toHaveLength(roadmap.stages.length - 1);
  });

  it("keeps the spine clear: services sit wholly left or right of the middle", () => {
    const middle = CANVAS_WIDTH / 2;
    for (const { box, side } of layout.services) {
      if (side === "left") expect(box.x + box.width).toBeLessThan(middle);
      else expect(box.x).toBeGreaterThan(middle);
    }
  });

  it("puts at most four services in a row, below their stage", () => {
    const rows = new Map<number, number>();
    for (const { box } of layout.services) rows.set(box.y, (rows.get(box.y) ?? 0) + 1);
    const stageBottom = new Map(layout.stages.map((s) => [s.stageId, s.box.y + s.box.height]));

    expect(Math.max(...rows.values())).toBeLessThanOrEqual(PER_ROW);
    for (const s of layout.services)
      expect(s.box.y).toBeGreaterThan(stageBottom.get(s.stageId) ?? 0);
  });
});
