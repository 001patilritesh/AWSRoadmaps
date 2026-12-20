import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { CERTIFICATIONS, READY_COUNT } from "./catalog";
import { ROADMAPS } from "./registry";

const BADGES_DIR = path.join(process.cwd(), "public", "cert-badges");

describe("CERTIFICATIONS", () => {
  it("lists each exam code once", () => {
    const codes = CERTIFICATIONS.map((cert) => cert.code);

    expect(new Set(codes).size).toBe(codes.length);
  });

  it("gives every certification's domain weights a total of 100", () => {
    for (const cert of CERTIFICATIONS) {
      expect(
        cert.domains.reduce((sum, d) => sum + d.weight, 0),
        cert.code,
      ).toBe(100);
    }
  });

  it("has a badge file for every certification", () => {
    const missing = CERTIFICATIONS.filter(
      (cert) => !existsSync(path.join(BADGES_DIR, cert.badge)),
    ).map((cert) => cert.badge);

    expect(missing).toEqual([]);
  });

  it("links only to AWS's official exam guides", () => {
    for (const cert of CERTIFICATIONS) {
      expect(cert.guideUrl).toMatch(/^https:\/\/docs\.aws\.amazon\.com\/aws-certification\//);
      expect(cert.pdfUrl).toMatch(/^https:\/\/docs\.aws\.amazon\.com\/pdfs\/aws-certification\//);
    }
  });

  it("matches every roadmap to its certification, with the same domain weights", () => {
    for (const roadmap of ROADMAPS) {
      const cert = CERTIFICATIONS.find((c) => c.code === roadmap.code);

      expect(cert?.roadmap, roadmap.code).toBe(roadmap);
      expect(roadmap.domains.map((d) => d.weight)).toEqual(cert?.domains.map((d) => d.weight));
    }
    expect(READY_COUNT).toBe(ROADMAPS.length);
  });
});
