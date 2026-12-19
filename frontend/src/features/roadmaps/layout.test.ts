import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  BADGE_ID,
  canvasWidth,
  columnsFor,
  GAP,
  layoutRoadmap,
  perRow,
  type Box,
  type Columns,
} from "./layout";
import { findRoadmap, ROADMAPS } from "./registry";

const roadmap = findRoadmap("dva-c03")!; // the file ships with the app

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

describe.each<Columns>([2, 1])("layoutRoadmap with %i column(s) a side", (columns) => {
  const layout = layoutRoadmap(roadmap, new Set(), columns);
  const middle = canvasWidth(columns) / 2;
  const boxes = [
    layout.badge,
    ...layout.stages.map((s) => s.box),
    ...layout.services.map((s) => s.box),
  ];

  it("places every stage and service once, all stages open by default", () => {
    const serviceCount = roadmap.stages.reduce((n, s) => n + s.services.length, 0);

    expect(layout.stages).toHaveLength(roadmap.stages.length);
    expect(layout.stages.every((s) => s.isOpen)).toBe(true);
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

  it("puts the badge on top and hangs every stage from it on one spine, in order", () => {
    const spine = layout.edges.filter((e) => e.kind === "spine");
    const tops = layout.stages.map((s) => s.box.y);

    expect(layout.badge.x + layout.badge.width / 2).toBe(middle);
    expect(layout.badge.y).toBeLessThan(tops[0] ?? 0);
    for (const { box } of layout.stages) expect(box.x + box.width / 2).toBe(middle);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(spine.map((e) => e.id)).toEqual(
      roadmap.stages.map((s, i) => `${i === 0 ? BADGE_ID : roadmap.stages[i - 1]?.id}->${s.id}`),
    );
  });

  it("keeps the spine clear: services sit wholly left or right of the middle", () => {
    for (const { box, side } of layout.services) {
      if (side === "left") expect(box.x + box.width).toBeLessThanOrEqual(middle - GAP.spine);
      else expect(box.x).toBeGreaterThanOrEqual(middle + GAP.spine);
    }
  });

  it("puts at most one card per column in a row, below their stage", () => {
    const rows = new Map<number, number>();
    for (const { box } of layout.services) rows.set(box.y, (rows.get(box.y) ?? 0) + 1);
    const stageBottom = new Map(layout.stages.map((s) => [s.stageId, s.box.y + s.box.height]));

    expect(Math.max(...rows.values())).toBeLessThanOrEqual(perRow(columns));
    for (const s of layout.services)
      expect(s.box.y).toBeGreaterThan(stageBottom.get(s.stageId) ?? 0);
  });

  it("drops one line into the top middle of every card", () => {
    const drops = layout.edges.filter((e) => e.kind === "drop");

    expect(drops).toHaveLength(layout.services.length);
    for (const { serviceId, box } of layout.services) {
      const drop = drops.find((e) => e.serviceId === serviceId);
      expect(drop?.path).toMatch(new RegExp(`^M ${box.x + box.width / 2} \\S+ V ${box.y}$`));
    }
  });
});

describe("columnsFor", () => {
  it("uses one column a side on a phone and two on a laptop", () => {
    expect(columnsFor(375)).toBe(1);
    expect(columnsFor(1024)).toBe(2);
  });
});

describe("layoutRoadmap on a narrow screen", () => {
  it("is narrower than the wide layout and taller, with the same cards", () => {
    const wide = layoutRoadmap(roadmap);
    const narrow = layoutRoadmap(roadmap, new Set(), 1);

    expect(narrow.width).toBeLessThan(wide.width / 1.8);
    expect(narrow.height).toBeGreaterThan(wide.height);
    expect(narrow.services.map((s) => s.serviceId)).toEqual(wide.services.map((s) => s.serviceId));
  });
});

describe("layoutRoadmap with closed stages", () => {
  const first = roadmap.stages[0]!; // DVA-C03 has ten stages
  const open = layoutRoadmap(roadmap);
  const layout = layoutRoadmap(roadmap, new Set([first.id]));

  it("hides a closed stage's services and their lines, and keeps its count", () => {
    const stage = layout.stages[0];

    expect(stage?.isOpen).toBe(false);
    expect(stage?.serviceCount).toBe(first.services.length);
    expect(layout.services.some((s) => s.stageId === first.id)).toBe(false);
    expect(layout.edges.some((e) => e.id.startsWith(`${first.id}:`))).toBe(false);
  });

  it("moves the stages below up and keeps the spine whole", () => {
    expect(layout.stages[1]?.box.y).toBeLessThan(open.stages[1]?.box.y ?? 0);
    expect(layout.height).toBeLessThan(open.height);
    expect(layout.edges.filter((e) => e.kind === "spine")).toHaveLength(roadmap.stages.length);
  });

  it("shows only the badge and the stages when every stage is closed", () => {
    const allClosed = layoutRoadmap(roadmap, new Set(roadmap.stages.map((s) => s.id)));

    expect(allClosed.services).toEqual([]);
    expect(allClosed.edges.every((e) => e.kind === "spine")).toBe(true);
  });
});

describe("certification badges", () => {
  it("ships the badge file of every roadmap in public/cert-badges/", () => {
    for (const { badge } of ROADMAPS) {
      expect(existsSync(path.join(process.cwd(), "public", "cert-badges", badge))).toBe(true);
    }
  });
});
