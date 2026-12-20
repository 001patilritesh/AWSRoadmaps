import { describe, expect, it } from "vitest";

import { fitWithin } from "./image";

describe("fitWithin", () => {
  it("scales the longest side down to the limit, keeping the aspect ratio", () => {
    expect(fitWithin(3200, 1800, 1600)).toEqual({ width: 1600, height: 900 });
    expect(fitWithin(1000, 4000, 1600)).toEqual({ width: 400, height: 1600 });
  });

  it("never enlarges a small image", () => {
    expect(fitWithin(640, 480, 1600)).toEqual({ width: 640, height: 480 });
  });
});
