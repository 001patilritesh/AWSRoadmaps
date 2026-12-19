export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 1.6;
export const ZOOM_STEP = 0.1;

/** Keep the canvas zoom within bounds, rounded so repeated steps don't drift (0.30000000004). */
export function clampZoom(zoom: number): number {
  return Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom)) * 100) / 100;
}

/** The zoom that fits content of `contentWidth` into `viewportWidth`, never above 100%. */
export function fitZoom(viewportWidth: number, contentWidth: number): number {
  if (contentWidth <= 0) return 1;
  return clampZoom(Math.min(1, Math.floor((viewportWidth / contentWidth) * 100) / 100));
}
