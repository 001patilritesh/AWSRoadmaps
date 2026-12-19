import type { Roadmap } from "./schema";

/**
 * Positions for the roadmap tree on the canvas (pure, so it is unit-tested).
 *
 * Stages run down the left as the trunk, in learning order. Each stage's services branch off to
 * its right in rows of four: the stage joins the first service of each row with an elbow line,
 * and services in a row are joined left to right.
 */

export const STAGE_SIZE = { width: 260, height: 96 } as const;
export const SERVICE_SIZE = { width: 196, height: 72 } as const;
const COLUMNS = 4;
const GAP = { column: 20, row: 18, branch: 72, stage: 56 } as const;
export const PADDING = 32;

export type Box = { x: number; y: number; width: number; height: number };
export type StageLayout = { stageId: string; index: number; box: Box };
export type ServiceLayout = { serviceId: string; stageId: string; box: Box };
export type Edge = { id: string; kind: "trunk" | "branch"; path: string };

export type RoadmapLayout = {
  stages: StageLayout[];
  services: ServiceLayout[];
  edges: Edge[];
  width: number;
  height: number;
};

export function layoutRoadmap(roadmap: Roadmap): RoadmapLayout {
  const stages: StageLayout[] = [];
  const services: ServiceLayout[] = [];
  const edges: Edge[] = [];
  const servicesLeft = PADDING + STAGE_SIZE.width + GAP.branch;
  let top = PADDING;

  roadmap.stages.forEach((stage, index) => {
    const rows = Math.ceil(stage.services.length / COLUMNS);
    const gridHeight = rows * SERVICE_SIZE.height + (rows - 1) * GAP.row;
    const blockHeight = Math.max(STAGE_SIZE.height, gridHeight);
    const stageBox = { x: PADDING, y: top, ...STAGE_SIZE };
    stages.push({ stageId: stage.id, index, box: stageBox });

    stage.services.forEach((service, i) => {
      const box = {
        x: servicesLeft + (i % COLUMNS) * (SERVICE_SIZE.width + GAP.column),
        y: top + Math.floor(i / COLUMNS) * (SERVICE_SIZE.height + GAP.row),
        ...SERVICE_SIZE,
      };
      const left = i % COLUMNS === 0 ? undefined : services.at(-1);
      services.push({ serviceId: service.id, stageId: stage.id, box });
      edges.push(
        left
          ? { id: `${left.serviceId}->${service.id}`, kind: "branch", path: along(left.box, box) }
          : { id: `${stage.id}->${service.id}`, kind: "branch", path: branch(stageBox, box) },
      );
    });

    const previous = stages[index - 1];
    if (previous) {
      edges.push({
        id: `${previous.stageId}->${stage.id}`,
        kind: "trunk",
        path: trunk(previous.box, stageBox),
      });
    }
    top += blockHeight + GAP.stage;
  });

  const width = servicesLeft + COLUMNS * SERVICE_SIZE.width + (COLUMNS - 1) * GAP.column + PADDING;
  return { stages, services, edges, width, height: top - GAP.stage + PADDING };
}

/** From the bottom of one stage straight down to the top of the next. */
function trunk(from: Box, to: Box): string {
  const x = from.x + from.width / 2;
  return `M ${x} ${from.y + from.height} L ${x} ${to.y}`;
}

/** From the stage's right side across to a service's left side, bending halfway. */
function branch(stage: Box, service: Box): string {
  const startX = stage.x + stage.width;
  const startY = stage.y + stage.height / 2;
  const endY = service.y + service.height / 2;
  const bendX = startX + GAP.branch / 2;
  return `M ${startX} ${startY} H ${bendX} V ${endY} H ${service.x}`;
}

/** Between two neighbours in a row. */
function along(left: Box, right: Box): string {
  const y = left.y + left.height / 2;
  return `M ${left.x + left.width} ${y} H ${right.x}`;
}
