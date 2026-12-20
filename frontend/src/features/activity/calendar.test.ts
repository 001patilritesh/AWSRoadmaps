import { describe, expect, it } from "vitest";

import { buildWeeks, levelFor, monthLabels, streaks } from "./calendar";

describe("levelFor", () => {
  it("is 0 without activity and steps up to 4 at the busiest day", () => {
    expect(levelFor(0, 8)).toBe(0);
    expect(levelFor(1, 8)).toBe(1);
    expect(levelFor(4, 8)).toBe(2);
    expect(levelFor(6, 8)).toBe(3);
    expect(levelFor(8, 8)).toBe(4);
  });
});

describe("buildWeeks", () => {
  // 2026-12-01 is a Tuesday; 2026-12-17 is a Thursday.
  const weeks = buildWeeks("2026-12-01", "2026-12-17", [
    { date: "2026-12-03", count: 2 },
    { date: "2026-12-17", count: 4 },
  ]);

  it("starts each week on Sunday and pads the edges with empty slots", () => {
    expect(weeks).toHaveLength(3);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0]?.slice(0, 2)).toEqual([null, null]);
    expect(weeks[0]?.[2]?.date).toBe("2026-12-01");
    expect(weeks[2]?.[4]?.date).toBe("2026-12-17");
    expect(weeks[2]?.slice(5)).toEqual([null, null]);
  });

  it("puts each day's count and level in its cell", () => {
    const cells = weeks.flat().filter((c) => c !== null);

    expect(cells).toHaveLength(17);
    expect(cells.find((c) => c.date === "2026-12-03")).toEqual({
      date: "2026-12-03",
      count: 2,
      level: 2,
    });
    expect(cells.find((c) => c.date === "2026-12-17")?.level).toBe(4);
    expect(cells.find((c) => c.date === "2026-12-04")?.level).toBe(0);
  });

  it("keeps every day across a daylight-saving change", () => {
    const cells = buildWeeks("2026-03-01", "2026-04-30", []).flat().filter(Boolean);

    expect(cells).toHaveLength(61);
  });
});

describe("monthLabels", () => {
  it("labels the week holding each month's 1st", () => {
    const weeks = buildWeeks("2026-11-20", "2027-01-10", []); // a Friday: Dec 1 is in week 2

    expect(monthLabels(weeks)).toEqual([
      { week: 2, label: "Dec" },
      { week: 6, label: "Jan" },
    ]);
  });
});

describe("streaks", () => {
  const days = [
    { date: "2026-12-01", count: 1 },
    { date: "2026-12-02", count: 3 },
    { date: "2026-12-03", count: 1 },
    { date: "2026-12-15", count: 1 },
    { date: "2026-12-16", count: 2 },
  ];

  it("counts the current streak up to yesterday while today is still empty", () => {
    expect(streaks(days, "2026-12-17")).toEqual({ current: 2, longest: 3 });
  });

  it("includes today once something is explored", () => {
    expect(streaks([...days, { date: "2026-12-17", count: 1 }], "2026-12-17").current).toBe(3);
  });

  it("is zero after a missed day", () => {
    expect(streaks(days, "2026-12-18").current).toBe(0);
  });
});
