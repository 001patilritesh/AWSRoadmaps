/** Space between the floating drawer and the window's edges, in px. */
export const DRAWER_GAP = 12;
export const DRAWER_MIN_WIDTH = 380;
export const DRAWER_DEFAULT_WIDTH = 720;
/** Below this window width the drawer always fills the window (minus the gap). */
export const DRAWER_FULL_BELOW = 640;
/** How far one arrow-key press on the resize handle moves the edge. */
export const DRAWER_RESIZE_STEP = 40;

/** A width the drawer can have in this window: at least the minimum, never wider than the window. */
export function clampDrawerWidth(width: number, viewport: number): number {
  const max = Math.max(DRAWER_MIN_WIDTH, viewport - 2 * DRAWER_GAP);
  return Math.round(Math.min(Math.max(width, DRAWER_MIN_WIDTH), max));
}

/**
 * The drawer's left edge. It floats against the right edge at `width`; full screen (or a narrow
 * window) moves the left edge out to the gap. Animating this one value gives the smooth expand.
 */
export function drawerLeft(width: number, viewport: number, isFullScreen: boolean): number {
  if (isFullScreen || viewport < DRAWER_FULL_BELOW) return DRAWER_GAP;
  return Math.max(DRAWER_GAP, viewport - DRAWER_GAP - clampDrawerWidth(width, viewport));
}

/** The width that puts the drawer's left edge under the pointer. */
export function widthFromPointer(clientX: number, viewport: number): number {
  return clampDrawerWidth(viewport - DRAWER_GAP - clientX, viewport);
}
