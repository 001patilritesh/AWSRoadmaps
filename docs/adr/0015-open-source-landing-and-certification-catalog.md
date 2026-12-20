# 0015. Open source, a public landing page, and a catalog of every certification

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

The project becomes a public, open-source repository. Visitors and search engines need a page that
explains it without signing in, contributors need to see which certifications still need a roadmap,
and every roadmap must follow AWS's official exam guide so content stays consistent across many
authors. Until now every page, including `/`, required a session.

## Decision

1. **License:** MIT for code, roadmaps and lab guides. AWS-owned material (icons, certification
   badges, exam guides) is listed in `NOTICE.md` and is not relicensed.
2. **Catalog:** `frontend/src/features/roadmaps/data/certifications.json` lists every current AWS
   certification from AWS's exam guide index: code, name, level, badge, guide and PDF URLs, and the
   guide's domains and weights. `catalog.ts` parses it (zod) and pairs each entry with its roadmap by
   exam code: a certification with a roadmap is *ready*, the rest are *wanted*. Tests check unique codes,
   weights totalling 100, badge files, official URLs, and that each roadmap's weights equal its guide's.
3. **Business level:** AWS added a business track (AI Business Strategist), so `LEVEL_IDS` gains
   `business` after the four technical levels, shared by the roadmap schema and the catalog.
4. **Exam guides are linked, not committed.** `scripts/fetch_exam_guides.py` downloads the PDFs into the
   git-ignored `docs/syllabus/pdfs/`; `docs/syllabus/README.md` lists them for people.
5. **Landing page:** `app/(marketing)/welcome` is public. `src/proxy.ts` rewrites `/` to it for visitors
   without a session, so the site's home URL is the landing page for search engines; signed-in users
   still get Home at `/`. `robots.ts`, `sitemap.ts`, `manifest.ts` and `opengraph-image.tsx` are public;
   the landing page carries WebSite, SoftwareSourceCode and FAQPage JSON-LD. `NEXT_PUBLIC_SITE_URL` sets
   canonical URLs.
6. **Home and landing share `CertificationLevels`**, which shows every certification by level with its
   official badge, *Roadmap ready* or *Wanted: contributors*, a pre-filled GitHub issue link and the exam
   guide link.
7. **Skills as a plugin:** the repository is a Claude Code plugin marketplace (`.claude-plugin/`); the
   `aws-roadmaps` plugin ships the `aws-roadmap-json` and `aws-lab-guide-json` skills from
   `.claude/skills/`, so contributors outside the repo use the same instructions.
8. **Community files:** `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1),
   `SECURITY.md` (private advisories), issue and PR templates, CODEOWNERS, Dependabot, and a CI workflow
   running the same checks as `scripts/check.ps1`.

## Consequences

- A new exam version is a change to `certifications.json` (and its badge), then to the roadmap.
- The README's certification table is written by hand and must be updated when a roadmap lands.
- Roadmap pages stay behind sign-in, so search engines index only the landing page. Making
  `/roadmaps/<id>` readable signed out (progress only when signed in) is the next SEO step.
- Showing certification badges publicly relies on AWS's terms for identifying certifications;
  `NOTICE.md` states the project is not affiliated with AWS and claims no certification.

## Alternatives considered

- Committing the exam guide PDFs: rejected, as they are AWS's copyrighted documents and change between
  versions; the fetch script always gets the current ones.
- A separate marketing site: rejected; one Next.js app keeps the catalog, badges and theme in one place.
- Showing only the ready roadmaps: rejected; listing the wanted ones is how contributors find work.
