"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { z } from "zod";

import { createLocalStore } from "@/lib/local-store";

import {
  clampDrawerWidth,
  DRAWER_DEFAULT_WIDTH,
  DRAWER_MIN_WIDTH,
  DRAWER_RESIZE_STEP,
  drawerLeft,
  widthFromPointer,
} from "./drawer-frame";

/** The width the user dragged the drawer to, kept for next time. */
const widthStore = createLocalStore(
  () => "roadmaps.drawer-width",
  z.number().int().positive(),
  DRAWER_DEFAULT_WIDTH,
);

function useViewportWidth(): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return width;
}

/**
 * Where the floating drawer sits: its width (dragged from its left edge, remembered), and full
 * screen. Returns the left edge to put in its style and the resize handle's props.
 */
export function useDrawerFrame() {
  const viewport = useViewportWidth();
  const savedWidth = useSyncExternalStore(
    widthStore.subscribe,
    widthStore.get,
    () => DRAWER_DEFAULT_WIDTH,
  );
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  // A ref, not state: a fast drag sends down, move and up before React renders again.
  const isDragging = useRef(false);
  const width = dragWidth ?? savedWidth;
  const max = clampDrawerWidth(Number.MAX_SAFE_INTEGER, viewport);

  const resizeTo = useCallback(
    (next: number) => widthStore.set(clampDrawerWidth(next, viewport)),
    [viewport],
  );

  function endDrag() {
    isDragging.current = false;
    setDragWidth(null);
  }

  const handleProps = {
    role: "separator",
    "aria-orientation": "vertical",
    "aria-label": "Resize the panel",
    "aria-valuemin": DRAWER_MIN_WIDTH,
    "aria-valuemax": max,
    "aria-valuenow": clampDrawerWidth(width, viewport),
    tabIndex: 0,
    onPointerDown(event: PointerEvent<HTMLElement>) {
      event.currentTarget.setPointerCapture(event.pointerId);
      isDragging.current = true;
      setDragWidth(widthFromPointer(event.clientX, viewport));
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (!isDragging.current) return;
      setDragWidth(widthFromPointer(event.clientX, viewport));
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (!isDragging.current) return;
      resizeTo(widthFromPointer(event.clientX, viewport));
      endDrag();
    },
    onLostPointerCapture: endDrag,
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      const step = { ArrowLeft: DRAWER_RESIZE_STEP, ArrowRight: -DRAWER_RESIZE_STEP }[event.key];
      if (step === undefined) return;
      event.preventDefault();
      resizeTo(width + step);
    },
  } as const;

  return {
    left: viewport === 0 ? undefined : drawerLeft(width, viewport, isFullScreen),
    isFullScreen,
    isResizing: dragWidth !== null,
    toggleFullScreen: () => setIsFullScreen((on) => !on),
    exitFullScreen: () => setIsFullScreen(false),
    handleProps,
  };
}
