import { describe, expect, it } from "vitest";

import { layoutRoadmap, SERVICE_SIZE, type Box } from "./layout";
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
      expect(a.x + a.width).toBeLessThanOrEqual(layout.width);
      expect(a.y + a.height).toBeLessThanOrEqual(layout.height);
      boxes.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false));
    });
  });

  it("orders stages top to bottom and joins each to the next", () => {
    const tops = layout.stages.map((s) => s.box.y);

    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(layout.edges.filter((e) => e.kind === "trunk")).toHaveLength(roadmap.stages.length - 1);
  });

  it("puts at most four services in a row", () => {
    const rows = new Map<number, number>();
    for (const { box } of layout.services) rows.set(box.y, (rows.get(box.y) ?? 0) + 1);

    expect(Math.max(...rows.values())).toBeLessThanOrEqual(4);
    expect(layout.services[0]?.box.height).toBe(SERVICE_SIZE.height);
  });
});
