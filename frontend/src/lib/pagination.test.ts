import { describe, expect, it } from "vitest";

import { parsePage, parseSize, rangeLabel, toApiQuery, withChanges } from "./pagination";

const params = (query: string) => new URLSearchParams(query);

describe("list parameters", () => {
  it("falls back to the defaults for anything invalid", () => {
    expect(parsePage(params("page=-2"))).toBe(1);
    expect(parsePage(params("page=x"))).toBe(1);
    expect(parseSize(params("size=33"))).toBe(25);
    expect(parseSize(params("size=100"))).toBe(100);
  });

  it("goes back to the first page when a filter changes, and keeps the other filters", () => {
    expect(withChanges(params("page=4&q=acme&size=50"), { tag: "top" }).toString()).toBe(
      "q=acme&size=50&tag=top",
    );
    expect(withChanges(params("page=4&q=acme"), { page: 5 }).toString()).toBe("q=acme&page=5");
  });

  it("writes lists as repeated parameters and leaves out empty ones", () => {
    expect(withChanges(params("status=a&q=x"), { status: ["b", "c"], q: "" }).toString()).toBe(
      "status=b&status=c",
    );
    expect(withChanges(params("status=a"), { status: [] }).toString()).toBe("");
  });

  it("asks the API for a range", () => {
    expect(toApiQuery(params("q=acme&page=3&size=50"))).toBe("q=acme&limit=50&offset=100");
  });

  it("says which rows are shown", () => {
    expect(rangeLabel(2, 25, 30)).toBe("Showing 26–30 of 30");
    expect(rangeLabel(1, 25, 0)).toBe("No results");
  });
});
