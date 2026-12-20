"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { toast } from "sonner";

import { burstConfetti } from "@/lib/confetti";

import { columnsFor, layoutRoadmap, type Edge } from "../layout";
import { roadmapTally, stageTally, type Milestone } from "../progress";
import type { Roadmap, RoadmapService } from "../schema";
import { useRoadmapProgress } from "../use-roadmap-progress";
import { clampZoom, fitZoom, ZOOM_STEP } from "../zoom";

import { BadgeNode, ServiceNode, StageNode } from "./canvas-nodes";
import { CanvasToolbar } from "./canvas-toolbar";
import { celebrationColors, CompletionCelebration } from "./completion-celebration";
import { OverallProgress } from "./overall-progress";
import { ProgressUnavailable } from "./progress-unavailable";
import { ServiceDrawer } from "./service-drawer";

type RoadmapCanvasProps = {
  roadmap: Roadmap;
  /** Icons that exist in public/aws-icons/. */
  availableIcons: readonly string[];
};

type View = { x: number; y: number; zoom: number };
const TOP_MARGIN = 8;
/** A small burst for one service; stages and the roadmap get the full one. */
const SERVICE_BURST = { pieces: 20, reach: 0.45 };

/**
 * The roadmap as a vertical tree filling the canvas, hanging from the certification badge and
 * dressed in the badge's colors: scroll or drag to move, zoom with the buttons or Ctrl + scroll,
 * click a stage to open or close it, click a service for what to learn about it and to mark it
 * explored. Finishing a stage throws confetti; finishing the roadmap opens a celebration.
 */
export function RoadmapCanvas({ roadmap, availableIcons }: RoadmapCanvasProps) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [viewportWidth, setViewportWidth] = useState<number | null>(null);
  const columns = viewportWidth === null ? 2 : columnsFor(viewportWidth);
  const layout = useMemo(() => layoutRoadmap(roadmap, closed, columns), [roadmap, closed, columns]);
  const allStageIds = useMemo(() => roadmap.stages.map((s) => s.id), [roadmap]);
  const icons = useMemo(() => new Set(availableIcons), [availableIcons]);
  const servicesById = useMemo(
    () => new Map(roadmap.stages.flatMap((s) => s.services).map((s) => [s.id, s])),
    [roadmap],
  );
  const viewport = useRef<HTMLDivElement>(null);

  function edgeColor(edge: Edge): string | undefined {
    const service = edge.serviceId ? servicesById.get(edge.serviceId) : undefined;
    return service ? roadmap.categories[service.category]?.color : undefined;
  }
  const drag = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: TOP_MARGIN, zoom: 1 });
  const [selected, setSelected] = useState<RoadmapService | null>(null);
  const [isCelebrating, setIsCelebrating] = useState(false);
  const progress = useRoadmapProgress(roadmap, celebrate);
  const overall = roadmapTally(roadmap, progress.explored);
  const isProgressUnavailable = progress.error !== null && !progress.isLoaded;
  /** Where the last "Mark as explored" click was, for the confetti to start from. */
  const burstOrigin = useRef<{ x: number; y: number } | undefined>(undefined);

  function celebrate(milestone: NonNullable<Milestone>) {
    if (milestone.kind === "roadmap") {
      setIsCelebrating(true);
      return;
    }
    if (milestone.kind === "service") {
      burstConfetti(celebrationColors(roadmap), { ...SERVICE_BURST, origin: burstOrigin.current });
      const { overall: tally } = milestone;
      toast.success(`${servicesById.get(milestone.serviceId)?.name ?? "Service"} explored`, {
        description: `${tally.explored} of ${tally.total} services · ${tally.percent}% of ${roadmap.code}`,
      });
      return;
    }
    burstConfetti(celebrationColors(roadmap));
    const stage = roadmap.stages[milestone.stageIndex];
    toast.success(`Stage ${milestone.stageIndex + 1} complete`, { description: stage?.title });
  }

  /** Show the whole width of the tree, centred, from the top. */
  function fit() {
    const width = viewport.current?.clientWidth ?? layout.width;
    const zoom = fitZoom(width, layout.width);
    setView({ x: (width - layout.width * zoom) / 2, y: TOP_MARGIN, zoom });
  }

  // Follow the viewport's width, so a phone gets the narrow tree and turning it re-fits.
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setViewportWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Fit again only when the tree or the viewport changes width, not when a stage opens.
  useEffect(fit, [layout.width, viewportWidth]);

  function toggleStage(stageId: string) {
    setClosed((current) => {
      const next = new Set(current);
      if (!next.delete(stageId)) next.add(stageId);
      return next;
    });
  }

  /** Open or close every stage, then show the tree from the badge again. */
  function setAllClosed(isClosed: boolean) {
    setClosed(new Set(isClosed ? allStageIds : []));
    fit();
  }

  function zoomBy(step: number) {
    setView((v) => ({ ...v, zoom: clampZoom(v.zoom + step) }));
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("button")) return; // clicks on cards still work
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointerX: event.clientX, pointerY: event.clientY, x: view.x, y: view.y };
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start) return;
    setView((v) => ({
      ...v,
      x: start.x + event.clientX - start.pointerX,
      y: start.y + event.clientY - start.pointerY,
    }));
  }

  // A native listener, because React's wheel listeners are passive and Ctrl + scroll would
  // otherwise zoom the whole page as well.
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    function onWheel(event: globalThis.WheelEvent) {
      event.preventDefault();
      if (event.ctrlKey) {
        setView((v) => ({
          ...v,
          zoom: clampZoom(v.zoom + (event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)),
        }));
        return;
      }
      setView((v) => ({ ...v, x: v.x - event.deltaX, y: v.y - event.deltaY }));
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={themeStyle(roadmap.theme)}>
      {progress.isLoaded && <OverallProgress code={roadmap.code} tally={overall} />}
      {isProgressUnavailable && <ProgressUnavailable onRetry={progress.reload} />}

      <div className="relative min-h-0 flex-1 overflow-clip bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:22px_22px]">
        <div
          ref={viewport}
          className="absolute inset-0 cursor-grab touch-none overflow-clip overscroll-contain select-none active:cursor-grabbing"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <div
            className="relative origin-top-left"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
            }}
          >
            <svg
              className="absolute inset-0 overflow-visible"
              width={layout.width}
              height={layout.height}
              aria-hidden
            >
              <defs>
                {/* In canvas units: a straight line has a zero-width box, and a box-relative gradient on it
                  draws nothing. */}
                <linearGradient
                  id="spine"
                  gradientUnits="userSpaceOnUse"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2={layout.height}
                >
                  <stop offset="0%" stopColor="var(--cert-accent)" />
                  <stop offset="100%" stopColor="var(--cert)" stopOpacity="0.5" />
                </linearGradient>
              </defs>
              {/* Spine last, so it runs over the trunks that share its line. */}
              {[...layout.edges]
                .sort((a, b) => Number(a.kind === "spine") - Number(b.kind === "spine"))
                .map((edge) => (
                  <EdgePath key={edge.id} edge={edge} color={edgeColor(edge)} />
                ))}
            </svg>

            <BadgeNode
              roadmap={roadmap}
              box={layout.badge}
              isComplete={progress.isLoaded && overall.isComplete}
            />

            <ol aria-label="Stages in learning order">
              {layout.stages.map(({ stageId, index, box, isOpen }) => {
                const stage = roadmap.stages[index];
                if (!stage) return null;
                return (
                  <StageNode
                    key={stageId}
                    stage={stage}
                    index={index}
                    box={box}
                    isOpen={isOpen}
                    tally={
                      progress.isLoaded
                        ? stageTally(roadmap, stageId, progress.explored)
                        : undefined
                    }
                    onToggle={() => toggleStage(stageId)}
                  />
                );
              })}
            </ol>

            {layout.services.map(({ serviceId, box }) => {
              const service = servicesById.get(serviceId);
              const category = service && roadmap.categories[service.category];
              if (!service || !category) return null;
              return (
                <ServiceNode
                  key={serviceId}
                  service={service}
                  categoryLabel={category.label}
                  categoryColor={category.color}
                  box={box}
                  hasIcon={icons.has(service.icon)}
                  isExplored={progress.explored.has(serviceId)}
                  onOpen={() => setSelected(service)}
                />
              );
            })}
          </div>
        </div>

        <CanvasToolbar
          canOpenAll={closed.size > 0}
          canCloseAll={closed.size < allStageIds.length}
          onOpenAll={() => setAllClosed(false)}
          onCloseAll={() => setAllClosed(true)}
          onZoomOut={() => zoomBy(-ZOOM_STEP)}
          onZoomIn={() => zoomBy(ZOOM_STEP)}
          onFit={fit}
        />

        <ServiceDrawer
          roadmap={roadmap}
          service={selected}
          icons={icons}
          exploredAt={selected ? progress.exploredAt.get(selected.id) : undefined}
          canTrack={progress.isLoaded}
          isSaving={selected !== null && progress.pending.has(selected.id)}
          onToggleExplored={(origin) => {
            if (!selected) return;
            burstOrigin.current = origin;
            void progress.toggle(selected.id);
          }}
          onClose={() => setSelected(null)}
        />
        <CompletionCelebration
          roadmap={roadmap}
          open={isCelebrating}
          onClose={() => setIsCelebrating(false)}
        />
      </div>
    </div>
  );
}

/** The certification's colors as CSS variables for everything on the canvas. */
function themeStyle(theme: Roadmap["theme"]): CSSProperties {
  return { ["--cert" as string]: theme.color, ["--cert-accent" as string]: theme.accent };
}

/** One connector: the thick spine, the thin stage-to-service lines, or a colored drop. */
function EdgePath({ edge, color }: { edge: Edge; color?: string }) {
  if (edge.kind === "spine") {
    return (
      <path d={edge.path} stroke="url(#spine)" strokeWidth={6} strokeLinecap="round" fill="none" />
    );
  }
  if (edge.kind === "drop") {
    return (
      <path
        d={edge.path}
        stroke={color ?? "var(--cert)"}
        strokeWidth={2.5}
        strokeLinecap="round"
        fill="none"
      />
    );
  }
  return (
    <path
      d={edge.path}
      stroke="var(--cert-accent)"
      strokeOpacity={0.55}
      strokeWidth={2}
      strokeLinecap="round"
      fill="none"
    />
  );
}
