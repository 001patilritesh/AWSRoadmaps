"use client";

import {
  ChevronDownIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  MaximizeIcon,
  MinusIcon,
  PlusIcon,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";

import { cn } from "cn";

import { Button } from "@/components/ui/button";

import { columnsFor, layoutRoadmap, type Edge } from "../layout";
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
 * The roadmap as a vertical tree filling the canvas, hanging from the certification badge and
 * dressed in the badge's colors: scroll or drag to move, zoom with the buttons or Ctrl + scroll,
 * click a stage to open or close it, click a service for what to learn about it.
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
    <div
      className="relative min-h-0 flex-1 overflow-clip bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:22px_22px]"
      style={themeStyle(roadmap.theme)}
    >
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

          <div
            className="absolute flex items-center justify-center"
            style={{
              left: layout.badge.x,
              top: layout.badge.y,
              width: layout.badge.width,
              height: layout.badge.height,
            }}
          >
            <span
              aria-hidden
              className="absolute inset-3 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--cert-accent)_45%,transparent),transparent)] blur-xl"
            />
            <Image
              src={`/cert-badges/${roadmap.badge}`}
              alt={`${roadmap.name} badge`}
              width={layout.badge.width}
              height={layout.badge.height}
              priority
              unoptimized
              draggable={false}
              className="relative drop-shadow-[0_12px_24px_color-mix(in_oklab,var(--cert)_45%,transparent)]"
            />
          </div>

          <ol aria-label="Stages in learning order">
            {layout.stages.map(({ stageId, index, box, isOpen, serviceCount }) => {
              const stage = roadmap.stages[index];
              if (!stage) return null;
              return (
                <li
                  key={stageId}
                  className="absolute"
                  style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleStage(stageId)}
                    title={stage.summary}
                    className="flex size-full items-center gap-4 rounded-3xl bg-[linear-gradient(135deg,var(--cert),color-mix(in_oklab,var(--cert)_65%,black))] px-5 text-left text-white shadow-[0_12px_32px_-12px_var(--cert)] ring-4 ring-[color-mix(in_oklab,var(--cert-accent)_35%,transparent)] transition outline-none hover:ring-[color-mix(in_oklab,var(--cert-accent)_60%,transparent)] focus-visible:ring-[var(--cert-accent)]"
                  >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-lg font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.7rem] font-semibold tracking-wider uppercase opacity-75">
                        Stage {index + 1} · {serviceCount} services
                      </span>
                      <span className="line-clamp-2 leading-tight font-semibold">
                        {stage.title}
                      </span>
                    </span>
                    <ChevronDownIcon
                      aria-hidden
                      className={cn(
                        "size-5 shrink-0 opacity-80 motion-safe:transition-transform",
                        !isOpen && "-rotate-90",
                      )}
                    />
                    <span className="sr-only">{isOpen ? "Close stage" : "Open stage"}</span>
                  </button>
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
                className="group absolute flex items-center gap-3 rounded-2xl border bg-card/95 p-3 text-left shadow-sm backdrop-blur transition outline-none hover:-translate-y-0.5 hover:border-[var(--category)] hover:shadow-lg focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:animate-drop motion-reduce:transition-none motion-reduce:hover:translate-y-0"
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
                  size={40}
                />
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm leading-tight font-semibold">
                    {service.name}
                  </span>
                  <span className="mt-1 line-clamp-2 text-[0.7rem] leading-tight text-muted-foreground">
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
          aria-label="Open all stages"
          title="Open all stages"
          disabled={closed.size === 0}
          onClick={() => setAllClosed(false)}
        >
          <ChevronsUpDownIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close all stages"
          title="Close all stages"
          disabled={closed.size === allStageIds.length}
          onClick={() => setAllClosed(true)}
        >
          <ChevronsDownUpIcon />
        </Button>
        <span aria-hidden className="mx-0.5 my-1.5 w-px bg-border" />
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
