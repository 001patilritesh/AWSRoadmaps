import { describe, expect, it } from "vitest";

import { CERTIFICATION_LEVELS } from "./levels";

describe("CERTIFICATION_LEVELS", () => {
  it("lists the four technical levels in order, then business, each once", () => {
    expect(CERTIFICATION_LEVELS.map((level) => level.id)).toEqual([
      "foundational",
      "associate",
      "professional",
      "specialty",
      "business",
    ]);
  });
});
