import type { Roadmap } from "./schema";

/**
 * Positions for the vertical roadmap on the canvas (pure, so it is unit-tested).
 *
 * The certification badge sits at the top as the root. A spine runs straight down the middle
 * from it through every stage, in learning order. An open stage shows its services below it in
 * rows of up to four, two cards on each side of the spine, like an org chart: a trunk drops from
 * the stage, a bus runs across above each row, and a short line drops into the top of each card,
 * so every card is visibly connected and no line runs behind another card. A closed stage shows
 * no services and the stages below move up.
 */

export const BADGE_SIZE = { width: 176, height: 176 } as const;
export const STAGE_SIZE = { width: 340, height: 88 } as const;
export const SERVICE_SIZE = { width: 248, height: 84 } as const;
export const PER_ROW = 4;
/** `spine` is the clear space between the middle and the nearest card, on each side. */
export const GAP = {
  column: 20,
  row: 36,
  spine: 40,
  belowBadge: 56,
  betweenStages: 64,
} as const;
export const PADDING = 48;
/** The id of the badge, as the start of the first spine edge. */
export const BADGE_ID = "badge";

export type Box = { x: number; y: number; width: number; height: number };
export type StageLayout = {
  stageId: string;
  index: number;
  box: Box;
  isOpen: boolean;
  serviceCount: number;
};
export type ServiceLayout = {
  serviceId: string;
  stageId: string;
  side: "left" | "right";
  box: Box;
};
/**
 * `spine` joins the badge and the stages; `trunk`, `bus` and `drop` join an open stage to its
 * services. `serviceId` is set on drops, so they can take the service's category color.
 */
export type Edge = {
  id: string;
  kind: "spine" | "trunk" | "bus" | "drop";
  path: string;
  serviceId?: string;
};

export type RoadmapLayout = {
  badge: Box;
  stages: StageLayout[];
  services: ServiceLayout[];
  edges: Edge[];
  width: number;
  height: number;
};

const HALF_WIDTH = GAP.spine + 2 * SERVICE_SIZE.width + GAP.column;
export const CANVAS_WIDTH = 2 * (HALF_WIDTH + PADDING);
const CENTER_X = CANVAS_WIDTH / 2;

type Slot = { side: "left" | "right"; column: 0 | 1 };
/** Slots in a row, nearest the spine first: inner left, inner right, outer left, outer right. */
const SLOTS: readonly Slot[] = [
  { side: "left", column: 0 },
  { side: "right", column: 0 },
  { side: "left", column: 1 },
  { side: "right", column: 1 },
];

/**
 * @param closed ids of the stages whose services are hidden; every other stage is open.
 */
export function layoutRoadmap(
  roadmap: Roadmap,
  closed: ReadonlySet<string> = new Set(),
): RoadmapLayout {
  const badge = centered(PADDING, BADGE_SIZE);
  const stages: StageLayout[] = [];
  const services: ServiceLayout[] = [];
  const edges: Edge[] = [];
  let previous = { id: BADGE_ID, box: badge };
  let top = PADDING + BADGE_SIZE.height + GAP.belowBadge;

  roadmap.stages.forEach((stage, index) => {
    const box = centered(top, STAGE_SIZE);
    const isOpen = !closed.has(stage.id);
    stages.push({ stageId: stage.id, index, box, isOpen, serviceCount: stage.services.length });
    edges.push({
      id: `${previous.id}->${stage.id}`,
      kind: "spine",
      path: vertical(bottom(previous.box), box.y),
    });
    previous = { id: stage.id, box };
    top = bottom(box) + GAP.betweenStages;
    if (!isOpen) return;

    const placed = stage.services.map((service, i) => ({
      serviceId: service.id,
      stageId: stage.id,
      side: slotAt(i).side,
      box: {
        x: slotX(slotAt(i)),
        y: bottom(box) + GAP.row + Math.floor(i / PER_ROW) * (SERVICE_SIZE.height + GAP.row),
        ...SERVICE_SIZE,
      },
    }));
    services.push(...placed);
    edges.push(...connect(stage.id, box, placed));
    const last = placed.at(-1);
    if (last) top = bottom(last.box) + GAP.betweenStages;
  });

  return {
    badge,
    stages,
    services,
    edges,
    width: CANVAS_WIDTH,
    height: top - GAP.betweenStages + PADDING,
  };
}

/** The trunk, one bus per row and one drop per card, for an open stage. */
function connect(stageId: string, stage: Box, placed: readonly ServiceLayout[]): Edge[] {
  const rows = new Map<number, ServiceLayout[]>();
  for (const service of placed)
    rows.set(service.box.y, [...(rows.get(service.box.y) ?? []), service]);
  const busYs = [...rows.keys()].map((rowTop) => rowTop - GAP.row / 2);
  const lastBus = busYs.at(-1);
  if (lastBus === undefined) return [];

  const edges: Edge[] = [
    { id: `${stageId}:trunk`, kind: "trunk", path: vertical(bottom(stage), lastBus) },
  ];
  [...rows.values()].forEach((row, r) => {
    const busY = busYs[r] ?? lastBus;
    const xs = [CENTER_X, ...row.map((s) => middle(s.box))];
    edges.push({
      id: `${stageId}:bus${r}`,
      kind: "bus",
      path: `M ${Math.min(...xs)} ${busY} H ${Math.max(...xs)}`,
    });
    for (const { serviceId, box } of row) {
      edges.push({
        id: `${stageId}->${serviceId}`,
        kind: "drop",
        path: `M ${middle(box)} ${busY} V ${box.y}`,
        serviceId,
      });
    }
  });
  return edges;
}

function slotAt(i: number): Slot {
  return SLOTS[i % PER_ROW] ?? { side: "left", column: 0 };
}

function slotX({ side, column }: Slot): number {
  const offset = GAP.spine + column * (SERVICE_SIZE.width + GAP.column);
  return side === "right" ? CENTER_X + offset : CENTER_X - offset - SERVICE_SIZE.width;
}

function centered(y: number, size: { width: number; height: number }): Box {
  return { x: CENTER_X - size.width / 2, y, ...size };
}

function bottom(box: Box): number {
  return box.y + box.height;
}

function middle(box: Box): number {
  return box.x + box.width / 2;
}

/** Straight down the middle of the canvas. */
function vertical(fromY: number, toY: number): string {
  return `M ${CENTER_X} ${fromY} V ${toY}`;
}
