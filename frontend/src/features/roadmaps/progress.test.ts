import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/http";

import {
  milestoneFor,
  PROGRESS_UNAVAILABLE,
  roadmapTally,
  saveErrorMessage,
  stageTally,
  tallyFromCount,
} from "./progress";
import { findRoadmap } from "./registry";

const roadmap = findRoadmap("dva-c03")!; // the file ships with the app
const [first, second] = roadmap.stages;
const firstIds = first!.services.map((s) => s.id); // DVA-C03 has ten stages
const allIds = roadmap.stages.flatMap((s) => s.services.map((x) => x.id));

describe("stageTally", () => {
  it("counts the explored services of one stage", () => {
    const tally = stageTally(roadmap, first!.id, new Set([firstIds[0]!, "unknown"]));

    expect(tally).toEqual({
      explored: 1,
      total: firstIds.length,
      percent: Math.floor(100 / firstIds.length),
      isComplete: false,
    });
  });

  it("is complete when every service of the stage is explored", () => {
    expect(stageTally(roadmap, first!.id, new Set(firstIds)).isComplete).toBe(true);
  });
});

describe("roadmapTally", () => {
  it("ignores ids that are not in the roadmap", () => {
    const tally = roadmapTally(roadmap, new Set(["not-a-service"]));

    expect(tally.explored).toBe(0);
    expect(tally.total).toBe(allIds.length);
  });

  it("reaches 100% only when everything is explored", () => {
    expect(roadmapTally(roadmap, new Set(allIds.slice(1))).percent).toBe(98);
    expect(roadmapTally(roadmap, new Set(allIds))).toMatchObject({
      percent: 100,
      isComplete: true,
    });
  });
});

describe("tallyFromCount", () => {
  it("caps the count at the number of services", () => {
    expect(tallyFromCount(roadmap, 999)).toMatchObject({ explored: allIds.length, percent: 100 });
  });
});

describe("milestoneFor", () => {
  it("is the service, with the overall progress, when its stage is not finished yet", () => {
    expect(milestoneFor(roadmap, new Set(), firstIds[0]!)).toEqual({
      kind: "service",
      serviceId: firstIds[0],
      overall: roadmapTally(roadmap, new Set([firstIds[0]!])),
    });
  });

  it("is the stage when the last service of a stage is explored", () => {
    const before = new Set(firstIds.slice(1));

    expect(milestoneFor(roadmap, before, firstIds[0]!)).toEqual({
      kind: "stage",
      stageId: first!.id,
      stageIndex: 0,
    });
  });

  it("is the roadmap when the very last service is explored", () => {
    const last = second!.services[0]!.id;
    const before = new Set(allIds.filter((id) => id !== last));

    expect(milestoneFor(roadmap, before, last)).toEqual({ kind: "roadmap" });
  });

  it("is nothing for a service explored before", () => {
    expect(milestoneFor(roadmap, new Set(firstIds), firstIds[0]!)).toBeNull();
  });
});

describe("saveErrorMessage", () => {
  it("passes on the server's reason for a refusal", () => {
    const err = new ApiError(422, "validation_failed", "Unknown service");

    expect(saveErrorMessage(err)).toBe("Unknown service");
  });

  it("says tracking is unavailable when the service is down", () => {
    const down = new ApiError(500, "http_error", "Internal Server Error");

    expect(saveErrorMessage(down)).toBe(PROGRESS_UNAVAILABLE);
    expect(saveErrorMessage(new TypeError("Failed to fetch"))).toBe(PROGRESS_UNAVAILABLE);
  });
});
