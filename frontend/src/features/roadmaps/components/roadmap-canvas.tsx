"use client";

import { MaximizeIcon, MinusIcon, PlusIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";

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

/**
 * The roadmap as a tree on a canvas: drag to move around, zoom with the buttons or
 * Ctrl + scroll, and click a service for what to learn about it.
 */
export function RoadmapCanvas({ roadmap, availableIcons }: RoadmapCanvasProps) {
  const layout = useMemo(() => layoutRoadmap(roadmap), [roadmap]);
  const icons = useMemo(() => new Set(availableIcons), [availableIcons]);
  const viewport = useRef<HTMLDivElement>(null);
  const servicesById = useMemo(
    () => new Map(roadmap.stages.flatMap((s) => s.services).map((s) => [s.id, s])),
    [roadmap],
  );
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const [selected, setSelected] = useState<RoadmapService | null>(null);
  const drag = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null);

  /** Show the whole width of the tree. */
  function fit() {
    const width = viewport.current?.clientWidth ?? layout.width;
    setView({ x: 0, y: 0, zoom: fitZoom(width, layout.width) });
  }

  useEffect(fit, [layout.width]); // fit again only when the tree itself changes width

  function zoomBy(step: number) {
    setView((v) => ({ ...v, zoom: clampZoom(v.zoom + step) }));
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("button")) return; // clicks on nodes still work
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

  function zoomWithWheel(event: WheelEvent<HTMLDivElement>) {
    if (!event.ctrlKey) return; // plain scrolling keeps scrolling the page
    event.preventDefault();
    zoomBy(event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border bg-card/60">
      <div className="absolute right-3 bottom-3 z-10 flex gap-1 rounded-xl border bg-background/80 p-1 backdrop-blur">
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
      <div
        ref={viewport}
        className="h-[75svh] cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onWheel={zoomWithWheel}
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
            className="absolute inset-0 text-border"
            width={layout.width}
            height={layout.height}
            aria-hidden
          >
            {layout.edges.map((edge) => (
              <path
                key={edge.id}
                d={edge.path}
                fill="none"
                stroke="currentColor"
                strokeWidth={edge.kind === "trunk" ? 4 : 2}
                strokeDasharray={edge.kind === "trunk" ? undefined : "6 4"}
                strokeLinecap="round"
              />
            ))}
          </svg>
          <ol aria-label="Stages in learning order">
            {layout.stages.map(({ stageId, index, box }) => {
              const stage = roadmap.stages[index];
              if (!stage) return null;
              return (
                <li
                  key={stageId}
                  className="absolute flex flex-col justify-center rounded-2xl bg-primary p-4 text-primary-foreground shadow-md"
                  style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
                >
                  <span className="text-xs font-medium opacity-80">Stage {index + 1}</span>
                  <span className="leading-tight font-semibold">{stage.title}</span>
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
                className="absolute flex items-center gap-3 rounded-2xl border border-l-4 bg-background p-3 text-left shadow-sm transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
                style={{
                  left: box.x,
                  top: box.y,
                  width: box.width,
                  height: box.height,
                  borderLeftColor: category.color,
                }}
              >
                <ServiceIcon
                  icon={service.icon}
                  hasIcon={icons.has(service.icon)}
                  name={service.name}
                  color={category.color}
                />
                <span className="min-w-0 text-sm leading-tight font-medium">{service.name}</span>
              </button>
            );
          })}
        </div>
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
