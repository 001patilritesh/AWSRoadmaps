import { describe, expect, it } from "vitest";

import { initials } from "./service-icon";

describe("initials", () => {
  it("uses the words after the vendor name", () => {
    expect(initials("AWS Step Functions")).toBe("SF");
    expect(initials("Amazon DynamoDB")).toBe("DY");
    expect(initials("Kiro")).toBe("KI");
  });
});
