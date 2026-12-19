import type { Roadmap } from "./schema";

/**
 * Positions for the vertical roadmap on the canvas (pure, so it is unit-tested).
 *
 * A spine runs straight down the middle. Each stage sits on it as a milestone, in learning
 * order, and its services fan out below it in rows of up to four: two cards on each side of the
 * spine, joined to the milestone by curved lines.
 */

export const STAGE_SIZE = { width: 320, height: 88 } as const;
export const SERVICE_SIZE = { width: 228, height: 76 } as const;
export const PER_ROW = 4;
const GAP = { column: 20, row: 18, spine: 40, belowStage: 44, betweenStages: 72 } as const;
export const PADDING = 48;

export type Box = { x: number; y: number; width: number; height: number };
export type StageLayout = { stageId: string; index: number; box: Box };
export type ServiceLayout = {
  serviceId: string;
  stageId: string;
  side: "left" | "right";
  box: Box;
};
/** `serviceId` is set on branches, so they can take the service's category color. */
export type Edge = { id: string; kind: "spine" | "branch"; path: string; serviceId?: string };

export type RoadmapLayout = {
  stages: StageLayout[];
  services: ServiceLayout[];
  edges: Edge[];
  width: number;
  height: number;
};

const HALF_WIDTH = GAP.spine + 2 * SERVICE_SIZE.width + GAP.column;
export const CANVAS_WIDTH = 2 * (HALF_WIDTH + PADDING);
const CENTER_X = CANVAS_WIDTH / 2;

/** Slots in a row, nearest the spine first: inner left, inner right, outer left, outer right. */
const SLOTS: readonly { side: "left" | "right"; column: 0 | 1 }[] = [
  { side: "left", column: 0 },
  { side: "right", column: 0 },
  { side: "left", column: 1 },
  { side: "right", column: 1 },
];

export function layoutRoadmap(roadmap: Roadmap): RoadmapLayout {
  const stages: StageLayout[] = [];
  const services: ServiceLayout[] = [];
  const edges: Edge[] = [];
  let top = PADDING;

  roadmap.stages.forEach((stage, index) => {
    const stageBox = { x: CENTER_X - STAGE_SIZE.width / 2, y: top, ...STAGE_SIZE };
    stages.push({ stageId: stage.id, index, box: stageBox });
    const previous = stages[index - 1];
    if (previous) {
      edges.push({
        id: `${previous.stageId}->${stage.id}`,
        kind: "spine",
        path: spine(previous.box, stageBox),
      });
    }

    const rowsTop = top + STAGE_SIZE.height + GAP.belowStage;
    stage.services.forEach((service, i) => {
      const slot = SLOTS[i % PER_ROW] ?? SLOTS[0];
      const box = {
        x: slotX(slot),
        y: rowsTop + Math.floor(i / PER_ROW) * (SERVICE_SIZE.height + GAP.row),
        ...SERVICE_SIZE,
      };
      services.push({ serviceId: service.id, stageId: stage.id, side: slot.side, box });
      edges.push({
        id: `${stage.id}->${service.id}`,
        kind: "branch",
        path: branch(stageBox, box, slot.side),
        serviceId: service.id,
      });
    });

    const rows = Math.ceil(stage.services.length / PER_ROW);
    top = rowsTop + rows * SERVICE_SIZE.height + (rows - 1) * GAP.row + GAP.betweenStages;
  });

  return {
    stages,
    services,
    edges,
    width: CANVAS_WIDTH,
    height: top - GAP.betweenStages + PADDING,
  };
}

function slotX({ side, column }: { side: "left" | "right"; column: 0 | 1 }): number {
  const offset = GAP.spine + column * (SERVICE_SIZE.width + GAP.column);
  return side === "right" ? CENTER_X + offset : CENTER_X - offset - SERVICE_SIZE.width;
}

/** Straight down the middle from one milestone to the next. */
function spine(from: Box, to: Box): string {
  return `M ${CENTER_X} ${from.y + from.height} L ${CENTER_X} ${to.y}`;
}

/** A smooth curve from the bottom of the milestone to the side of the card facing the spine. */
function branch(stage: Box, card: Box, side: "left" | "right"): string {
  const startY = stage.y + stage.height;
  const endX = side === "right" ? card.x : card.x + card.width;
  const endY = card.y + card.height / 2;
  return `M ${CENTER_X} ${startY} C ${CENTER_X} ${endY}, ${CENTER_X} ${endY}, ${endX} ${endY}`;
}
