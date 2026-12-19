"use client";

import { MaximizeIcon, MinusIcon, PlusIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

import { Button } from "@/components/ui/button";

import { layoutRoadmap } from "../layout";
import type { Roadmap, RoadmapService } from "../schema";
import { clampZoom, fitZoom, ZOOM_STEP } from "../zoom";

import { ServiceDialog } from "./service-dialog";
import { ServiceIcon } from "./service-icon";

type RoadmapCanvasProps = {
  roadmap: Roadmap;
  /** Icons that exist in public/aws-icons/. */
  availableIcons: readonly string[];
};

type View = { x: number; y: number; zoom: number };
const TOP_MARGIN = 8;

/**
 * The roadmap as a vertical tree filling the canvas: scroll or drag to move, zoom with the
 * buttons or Ctrl + scroll, click a service for what to learn about it.
 */
export function RoadmapCanvas({ roadmap, availableIcons }: RoadmapCanvasProps) {
  const layout = useMemo(() => layoutRoadmap(roadmap), [roadmap]);
  const icons = useMemo(() => new Set(availableIcons), [availableIcons]);
  const servicesById = useMemo(
    () => new Map(roadmap.stages.flatMap((s) => s.services).map((s) => [s.id, s])),
    [roadmap],
  );
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: TOP_MARGIN, zoom: 1 });
  const [selected, setSelected] = useState<RoadmapService | null>(null);

  /** Show the whole width of the tree, centred, from the top. */
  function fit() {
    const width = viewport.current?.clientWidth ?? layout.width;
    const zoom = fitZoom(width, layout.width);
    setView({ x: (width - layout.width * zoom) / 2, y: TOP_MARGIN, zoom });
  }

  useEffect(fit, [layout.width]); // fit again only when the tree itself changes width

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
    <div className="relative min-h-0 flex-1 overflow-hidden bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:22px_22px]">
      <div
        ref={viewport}
        className="absolute inset-0 cursor-grab touch-none overscroll-contain select-none active:cursor-grabbing"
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
              <linearGradient id="spine" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.9" />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.35" />
              </linearGradient>
            </defs>
            {layout.edges.map((edge) => {
              const service = edge.serviceId ? servicesById.get(edge.serviceId) : undefined;
              const color = service ? roadmap.categories[service.category]?.color : undefined;
              return edge.kind === "spine" ? (
                <path
                  key={edge.id}
                  d={edge.path}
                  stroke="url(#spine)"
                  strokeWidth={6}
                  strokeLinecap="round"
                  fill="none"
                />
              ) : (
                <path
                  key={edge.id}
                  d={edge.path}
                  stroke={color ?? "currentColor"}
                  strokeOpacity={0.55}
                  strokeWidth={2}
                  fill="none"
                />
              );
            })}
          </svg>

          <ol aria-label="Stages in learning order">
            {layout.stages.map(({ stageId, index, box }) => {
              const stage = roadmap.stages[index];
              if (!stage) return null;
              return (
                <li
                  key={stageId}
                  className="absolute flex items-center gap-4 rounded-3xl bg-gradient-to-br from-primary to-primary/75 px-5 text-primary-foreground shadow-lg ring-4 shadow-primary/25 ring-primary/15"
                  style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-foreground/15 text-lg font-bold">
                    {index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.7rem] font-semibold tracking-wider uppercase opacity-75">
                      Stage {index + 1}
                    </span>
                    <span className="block leading-tight font-semibold">{stage.title}</span>
                  </span>
                  <span className="sr-only">{stage.summary}</span>
                </li>
              );
            })}
          </ol>

          {layout.services.map(({ serviceId, box }) => {
            const service = servicesById.get(serviceId);
            const category = service && roadmap.categories[service.category];
            if (!service || !category) return null;
            return (
              <button
                key={serviceId}
                type="button"
                onClick={() => setSelected(service)}
                className="group absolute flex items-center gap-3 rounded-2xl border bg-card/90 p-3 text-left shadow-sm backdrop-blur transition outline-none hover:-translate-y-0.5 hover:border-[var(--category)] hover:shadow-lg focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                style={{
                  left: box.x,
                  top: box.y,
                  width: box.width,
                  height: box.height,
                  ["--category" as string]: category.color,
                }}
              >
                <ServiceIcon
                  icon={service.icon}
                  hasIcon={icons.has(service.icon)}
                  name={service.name}
                  color={category.color}
                  size={44}
                />
                <span className="min-w-0">
                  <span className="block text-sm leading-tight font-semibold">{service.name}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {category.label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="absolute right-4 bottom-4 z-10 flex gap-1 rounded-2xl border bg-background/80 p-1 shadow-lg backdrop-blur">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Zoom out"
          onClick={() => zoomBy(-ZOOM_STEP)}
        >
          <MinusIcon />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={() => zoomBy(ZOOM_STEP)}>
          <PlusIcon />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Fit to screen" onClick={fit}>
          <MaximizeIcon />
        </Button>
      </div>

      <ServiceDialog
        roadmap={roadmap}
        service={selected}
        icons={icons}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
