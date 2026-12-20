import { describe, expect, it } from "vitest";

import {
  clampDrawerWidth,
  DRAWER_GAP,
  DRAWER_MIN_WIDTH,
  drawerLeft,
  widthFromPointer,
} from "./drawer-frame";

describe("clampDrawerWidth", () => {
  it("keeps the drawer between its minimum and the window", () => {
    expect(clampDrawerWidth(100, 1400)).toBe(DRAWER_MIN_WIDTH);
    expect(clampDrawerWidth(5000, 1400)).toBe(1400 - 2 * DRAWER_GAP);
    expect(clampDrawerWidth(720, 1400)).toBe(720);
  });
});

describe("drawerLeft", () => {
  it("floats against the right edge at its width", () => {
    expect(drawerLeft(720, 1400, false)).toBe(1400 - DRAWER_GAP - 720);
  });

  it("moves out to the gap in full screen and on narrow windows", () => {
    expect(drawerLeft(720, 1400, true)).toBe(DRAWER_GAP);
    expect(drawerLeft(720, 500, false)).toBe(DRAWER_GAP);
  });
});

describe("widthFromPointer", () => {
  it("puts the left edge under the pointer, within limits", () => {
    expect(widthFromPointer(600, 1400)).toBe(1400 - DRAWER_GAP - 600);
    expect(widthFromPointer(1390, 1400)).toBe(DRAWER_MIN_WIDTH);
  });
});
