/**
 * Facts about the site itself, used by metadata, the sitemap, the landing page and its JSON-LD.
 * `NEXT_PUBLIC_SITE_URL` is the public origin the site is served from (no trailing slash).
 */

const DEFAULT_SITE_URL = "http://localhost:3100";

export const SITE = {
  name: "AWS Roadmaps",
  tagline: "Free, open-source roadmaps to every AWS certification",
  description:
    "Free, open-source, step-by-step roadmaps to every AWS certification. Follow each exam's official guide service by service, with hands-on console labs and progress tracking.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? DEFAULT_SITE_URL).replace(/\/+$/, ""),
  repoUrl: "https://github.com/001patilritesh/AWSRoadmaps",
  license: "MIT",
  keywords: [
    "AWS certification roadmap",
    "AWS certification path",
    "AWS study guide",
    "AWS exam guide",
    "AWS hands-on labs",
    "AWS Certified Developer Associate",
    "DVA-C03",
    "AWS Solutions Architect Associate",
    "AWS Cloud Practitioner",
    "AWS learning path",
    "open source",
  ],
} as const;

/** A link that opens a pre-filled "new roadmap" issue for one certification on GitHub. */
export function roadmapRequestUrl(code: string, name: string): string {
  const params = new URLSearchParams({
    template: "new-roadmap.yml",
    title: `Roadmap: ${code} ${name}`,
  });
  return `${SITE.repoUrl}/issues/new?${params.toString()}`;
}
