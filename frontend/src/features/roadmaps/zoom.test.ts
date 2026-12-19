import { describe, expect, it } from "vitest";

import { clampZoom, fitZoom, MAX_ZOOM, MIN_ZOOM } from "./zoom";

describe("clampZoom", () => {
  it("keeps zoom within bounds", () => {
    expect(clampZoom(0.1)).toBe(MIN_ZOOM);
    expect(clampZoom(9)).toBe(MAX_ZOOM);
  });

  it("rounds away floating point drift", () => {
    expect(clampZoom(0.7 + 0.1 + 0.1)).toBe(0.9);
  });
});

describe("fitZoom", () => {
  it("shrinks wide content to fit, but never enlarges it", () => {
    expect(fitZoom(600, 1200)).toBe(0.5);
    expect(fitZoom(2000, 1200)).toBe(1);
  });

  it("stops at the minimum zoom for very wide content", () => {
    expect(fitZoom(100, 1200)).toBe(MIN_ZOOM);
  });
});
