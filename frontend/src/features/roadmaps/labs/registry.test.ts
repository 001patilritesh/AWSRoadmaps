import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { ROADMAPS } from "../registry";

import { hasLab, LAB_SERVICE_IDS, loadLab } from "./registry";
import { labSchema } from "./schema";
import vpc from "./vpc.json";

const LABS_DIR = fileURLToPath(new URL(".", import.meta.url));
const ICONS_DIR = fileURLToPath(new URL("../../../../public/aws-icons/", import.meta.url));

const labFiles = readdirSync(LABS_DIR).filter((file) => file.endsWith(".json"));
const roadmapServiceIds = new Set(
  ROADMAPS.flatMap((roadmap) => roadmap.stages.flatMap((stage) => stage.services.map((s) => s.id))),
);
const iconNames = new Set(readdirSync(ICONS_DIR).map((file) => file.replace(/\.svg$/, "")));

describe.each(labFiles)("lab %s", (file) => {
  const lab = labSchema.parse(JSON.parse(readFileSync(`${LABS_DIR}/${file}`, "utf8")));

  it("is registered and named after its service", () => {
    expect(lab.service).toBe(file.replace(/\.json$/, ""));
    expect(hasLab(lab.service)).toBe(true);
  });

  it("belongs to a service on a roadmap", () => {
    expect(roadmapServiceIds.has(lab.service)).toBe(true);
  });

  it("draws its architecture with icons that exist", () => {
    const missing = lab.architecture.nodes
      .map((node) => node.icon)
      .filter((icon) => icon !== undefined && !iconNames.has(icon));

    expect(missing).toEqual([]);
  });

  it("has its drawn diagram in public/", () => {
    const image = lab.architecture.image;

    expect(image).toBeDefined();
    expect(
      existsSync(fileURLToPath(new URL(`../../../../public${image?.src}`, import.meta.url))),
    ).toBe(true);
  });

  it("parses every pasted JSON block", () => {
    const steps = [...lab.tasks.flatMap((task) => task.steps), ...lab.cleanup];
    const blocks = steps.flatMap((step) => (step.code?.language === "json" ? [step.code] : []));

    for (const block of blocks) {
      expect(() => JSON.parse(block.content), block.title).not.toThrow();
    }
  });
});

describe("lab registry", () => {
  it("lists exactly the lab files", () => {
    expect([...LAB_SERVICE_IDS].sort()).toEqual(
      labFiles.map((f) => f.replace(/\.json$/, "")).sort(),
    );
  });

  it("loads a registered lab and nothing for other services", async () => {
    expect((await loadLab("vpc"))?.title).toBe(vpc.title);
    expect(await loadLab("bedrock")).toBeUndefined();
  });

  it("rejects a flow that points at an unknown node", () => {
    const broken = {
      ...vpc,
      architecture: { ...vpc.architecture, flow: [{ from: "learner", to: "nowhere", label: "x" }] },
    };

    expect(labSchema.safeParse(broken).success).toBe(false);
  });

  it("rejects keys the schema doesn't know", () => {
    expect(labSchema.safeParse({ ...vpc, notes: "x" }).success).toBe(false);
  });
});
