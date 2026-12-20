"use client";

import {
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  MaximizeIcon,
  MinusIcon,
  PlusIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";

type CanvasToolbarProps = {
  canOpenAll: boolean;
  canCloseAll: boolean;
  onOpenAll: () => void;
  onCloseAll: () => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFit: () => void;
};

/** The floating buttons in the canvas corner: open or close every stage, and zoom. */
export function CanvasToolbar({
  canOpenAll,
  canCloseAll,
  onOpenAll,
  onCloseAll,
  onZoomOut,
  onZoomIn,
  onFit,
}: CanvasToolbarProps) {
  return (
    <div className="absolute right-4 bottom-4 z-10 flex gap-1 rounded-2xl border bg-background/80 p-1 shadow-lg backdrop-blur">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Open all stages"
        title="Open all stages"
        disabled={!canOpenAll}
        onClick={onOpenAll}
      >
        <ChevronsUpDownIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Close all stages"
        title="Close all stages"
        disabled={!canCloseAll}
        onClick={onCloseAll}
      >
        <ChevronsDownUpIcon />
      </Button>
      <span aria-hidden className="mx-0.5 my-1.5 w-px bg-border" />
      <Button variant="ghost" size="icon" aria-label="Zoom out" onClick={onZoomOut}>
        <MinusIcon />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={onZoomIn}>
        <PlusIcon />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Fit to screen" onClick={onFit}>
        <MaximizeIcon />
      </Button>
    </div>
  );
}
