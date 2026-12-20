import { describe, expect, it } from "vitest";

import { parseInline } from "./inline";

describe("parseInline", () => {
  it("splits bold and code marks from plain text", () => {
    const segments = parseInline("Choose **Create VPC** and enter `10.0.0.0/16`.");

    expect(segments).toEqual([
      { kind: "text", text: "Choose " },
      { kind: "bold", text: "Create VPC" },
      { kind: "text", text: " and enter " },
      { kind: "code", text: "10.0.0.0/16" },
      { kind: "text", text: "." },
    ]);
  });

  it("keeps an unclosed mark as plain text", () => {
    expect(parseInline("a **b and `c")).toEqual([{ kind: "text", text: "a **b and `c" }]);
  });

  it("returns nothing for empty text", () => {
    expect(parseInline("")).toEqual([]);
  });
});
