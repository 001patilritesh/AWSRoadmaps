import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import iconLabels from "./data/icon-labels.json";
import { ROADMAPS } from "./registry";

const ICONS_DIR = path.join(process.cwd(), "public", "aws-icons");
// Services the AWS Architecture Icons deck has no icon for: a hand-added icon (sam.svg) or a lettered tile.
const NO_ICON = new Set(
  Object.entries(iconLabels as Record<string, string | null>)
    .filter(([, label]) => label === null)
    .map(([icon]) => icon),
);

describe("service icons", () => {
  it("has the official AWS icon for every service the deck covers", () => {
    const missing = ROADMAPS.flatMap((roadmap) => roadmap.stages)
      .flatMap((stage) => stage.services)
      .filter((service) => !NO_ICON.has(service.icon))
      .filter((service) => !existsSync(path.join(ICONS_DIR, `${service.icon}.svg`)))
      .map((service) => service.icon);

    // Run `python -I scripts/import_aws_icons.py <AWS icons toolkit .zip>` to add them.
    expect(missing).toEqual([]);
  });

  it("only names icons that a roadmap uses", () => {
    const used = new Set(
      ROADMAPS.flatMap((r) => r.stages).flatMap((s) => s.services.map((x) => x.icon)),
    );

    expect(Object.keys(iconLabels).filter((icon) => !used.has(icon))).toEqual([]);
  });
});
