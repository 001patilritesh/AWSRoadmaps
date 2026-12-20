"use client";

import { CheckIcon, ChevronDownIcon } from "lucide-react";
import Image from "next/image";

import { cn } from "cn";

import type { Box } from "../layout";
import type { Tally } from "../progress";
import type { Roadmap, RoadmapService, RoadmapStage } from "../schema";

import { ServiceIcon } from "./service-icon";

/**
 * The nodes drawn on the roadmap canvas, each placed by its layout box. They use the
 * certification's colors through the `--cert` and `--cert-accent` variables set on the canvas.
 */

function place(box: Box) {
  return { left: box.x, top: box.y, width: box.width, height: box.height };
}

/** The certification badge at the root of the tree; it glows once the roadmap is complete. */
export function BadgeNode({
  roadmap,
  box,
  isComplete,
}: {
  roadmap: Roadmap;
  box: Box;
  isComplete: boolean;
}) {
  return (
    <div className="absolute flex items-center justify-center" style={place(box)}>
      <span
        aria-hidden
        className={cn(
          "absolute inset-3 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--cert-accent)_45%,transparent),transparent)] blur-xl",
          isComplete && "inset-0 opacity-100 motion-safe:animate-pulse",
        )}
      />
      <Image
        src={`/cert-badges/${roadmap.badge}`}
        alt={`${roadmap.name} badge`}
        width={box.width}
        height={box.height}
        priority
        unoptimized
        draggable={false}
        className="relative drop-shadow-[0_12px_24px_color-mix(in_oklab,var(--cert)_45%,transparent)]"
      />
    </div>
  );
}

type StageNodeProps = {
  stage: RoadmapStage;
  index: number;
  box: Box;
  isOpen: boolean;
  /** The user's progress through the stage; left out while it is not known. */
  tally?: Tally;
  onToggle: () => void;
};

/** A milestone on the spine: click to open or close its services. Shows how far along it is. */
export function StageNode({ stage, index, box, isOpen, tally, onToggle }: StageNodeProps) {
  return (
    <li className="absolute" style={place(box)}>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        title={stage.summary}
        className="relative flex size-full items-center gap-4 overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--cert),color-mix(in_oklab,var(--cert)_65%,black))] px-5 text-left text-white shadow-[0_12px_32px_-12px_var(--cert)] ring-4 ring-[color-mix(in_oklab,var(--cert-accent)_35%,transparent)] transition outline-none hover:ring-[color-mix(in_oklab,var(--cert-accent)_60%,transparent)] focus-visible:ring-[var(--cert-accent)]"
      >
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-2xl text-lg font-bold",
            tally?.isComplete ? "bg-white text-[var(--cert)]" : "bg-white/15",
          )}
        >
          {tally?.isComplete ? <CheckIcon aria-hidden className="size-6 stroke-3" /> : index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.7rem] font-semibold tracking-wider uppercase opacity-75">
            Stage {index + 1} ·{" "}
            {tally
              ? `${tally.explored}/${tally.total} explored`
              : `${stage.services.length} services`}
          </span>
          <span className="line-clamp-2 leading-tight font-semibold">{stage.title}</span>
        </span>
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "size-5 shrink-0 opacity-80 motion-safe:transition-transform",
            !isOpen && "-rotate-90",
          )}
        />
        <span className="sr-only">
          {tally?.isComplete ? "Stage complete. " : ""}
          {isOpen ? "Close stage" : "Open stage"}
        </span>
        {tally && (
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
            <span
              className="block h-full bg-[var(--cert-accent)] motion-safe:transition-[width] motion-safe:duration-500"
              style={{ width: `${tally.percent}%` }}
            />
          </span>
        )}
      </button>
    </li>
  );
}

type ServiceNodeProps = {
  service: RoadmapService;
  categoryLabel: string;
  categoryColor: string;
  box: Box;
  hasIcon: boolean;
  isExplored: boolean;
  onOpen: () => void;
};

/** A service card: click for what to learn and to mark it explored. Explored cards get a check. */
export function ServiceNode({
  service,
  categoryLabel,
  categoryColor,
  box,
  hasIcon,
  isExplored,
  onOpen,
}: ServiceNodeProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${service.name}${isExplored ? ", explored" : ""}`}
      className={cn(
        "group absolute flex items-center gap-3 rounded-2xl border bg-card/95 p-3 text-left shadow-sm backdrop-blur transition outline-none hover:-translate-y-0.5 hover:border-[var(--category)] hover:shadow-lg focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:animate-drop motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        isExplored &&
          "border-[color-mix(in_oklab,var(--cert-accent)_60%,transparent)] bg-[color-mix(in_oklab,var(--cert-accent)_8%,var(--color-card))]",
      )}
      style={{ ...place(box), ["--category" as string]: categoryColor }}
    >
      <ServiceIcon
        icon={service.icon}
        hasIcon={hasIcon}
        name={service.name}
        color={categoryColor}
        size={40}
      />
      <span className="min-w-0">
        <span className="line-clamp-2 text-sm leading-tight font-semibold">{service.name}</span>
        <span className="mt-1 line-clamp-2 text-[0.7rem] leading-tight text-muted-foreground">
          {categoryLabel}
        </span>
      </span>
      {isExplored && (
        <span
          aria-hidden
          className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-[var(--cert)] text-white shadow-md ring-2 ring-background motion-safe:animate-pop"
        >
          <CheckIcon className="size-3.5 stroke-3" />
        </span>
      )}
    </button>
  );
}
