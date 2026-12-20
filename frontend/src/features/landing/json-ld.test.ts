import { describe, expect, it } from "vitest";

import { FAQS } from "./content";
import { buildLandingJsonLd, serializeJsonLd } from "./json-ld";

const SITE = {
  name: "AWS Roadmaps",
  description: "d",
  url: "https://example.com",
  repoUrl: "https://github.com/o/r",
  license: "MIT",
};

describe("buildLandingJsonLd", () => {
  it("describes the website, the source code and every FAQ", () => {
    const data = buildLandingJsonLd(SITE, FAQS) as { "@graph": { "@type": string }[] };

    expect(data["@graph"].map((node) => node["@type"])).toEqual([
      "WebSite",
      "SoftwareSourceCode",
      "FAQPage",
    ]);
    const faq = data["@graph"][2] as unknown as { mainEntity: unknown[] };
    expect(faq.mainEntity).toHaveLength(FAQS.length);
  });
});

describe("serializeJsonLd", () => {
  it("escapes < so the data cannot close its script tag", () => {
    const json = serializeJsonLd({ text: "</script><script>alert(1)</script>" });

    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual({ text: "</script><script>alert(1)</script>" });
  });
});
