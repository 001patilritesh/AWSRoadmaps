# 0012. Hands-on lab guides are JSON files, shown in a service drawer

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

A roadmap says *what* to learn about each service; learners also need to *practise* it. We already
generate console-only lab guides with the `aws-lab-guide-generator` skill, but it writes a free-form
document (Markdown/Docs with a PNG diagram) that the site can't render consistently or check.

The service popup was a small centered dialog with no room for a long, step-by-step guide.

## Decision

- One lab guide per service, as JSON: `frontend/src/features/roadmaps/labs/<service-id>.json`. Its shape
  is the zod schema in `labs/schema.ts` (strict: unknown keys fail); text uses only `**bold**` and
  `` `code` `` inline marks. Guides are keyed by service id, so one guide serves every roadmap that lists
  the service.
- `labs/registry.ts` maps service ids to lazy `import()`s: a guide is loaded only when its drawer opens.
- The files are written by a project skill, `.claude/skills/aws-lab-guide-json/`, a copy of
  `aws-lab-guide-generator` with the same lab rules but this fixed JSON output.
- The architecture diagram is a real PNG with the official AWS icons: `architecture.nodes` / `flow`
  (with `diagramIcon` and `group` boxes) are drawn by `scripts/draw_lab_diagram.py` (Python `diagrams` +
  Graphviz) into `public/labs/<service>/architecture.png`, shown above the numbered hops.
- Clicking a service opens a floating panel from the right (shadcn `Sheet`, inset from the window
  edges) with an **About** tab and a **Hands-on lab** tab (opened first when the service has a guide),
  and the explored toggle in the footer. Its left edge can be dragged (width remembered in
  localStorage) and it can go full screen; both animate the panel's `left` edge.
- **Each user has their own copy of a lab.** They can highlight, edit text and add images (downscaled to
  WebP data URLs in the browser). The edited guide is saved as HTML, per user and service, in the roadmaps
  service (`lab_notes` table, `GET`/`PUT`/`DELETE /api/v1/lab-notes/<service>`), scoped to the caller like
  progress (ADR 0011). Without a copy the original guide shows; **Reset** deletes the copy. The HTML is
  sanitized with DOMPurify (no scripts, handlers, styles or forms) before it is shown and saved.
- `labs/registry.test.ts` checks every file: schema, registration, service exists on a roadmap, icons
  exist, every pasted JSON block parses.

## Consequences

- Adding a lab is one JSON file plus one registry line; the tests catch malformed guides.
- Guides are static content in the frontend bundle (split per guide). Editing one needs a deploy, like roadmaps.
- A user's copy is a snapshot: when the original guide changes later, their copy doesn't follow until
  they reset it. Images live inside the HTML (up to 6 MB per copy); moving them to object storage is the
  next step if copies grow.
- Drawing diagrams needs Graphviz and the `diagrams` library on the author's machine (not at runtime).
- The skill and `labs/schema.ts` must change together; the skill's `references/lab-json-format.md` points
  at the schema as the authority.

## Alternatives considered

- **Markdown files rendered with a Markdown library:** flexible, but nothing enforces the lab structure
  (verify steps, notes, cleanup) and it adds a dependency.
- **Storing guides in the roadmaps service database:** needed only once guides are edited at runtime;
  until then it adds an API and migrations for static content.
- **Keeping the centered dialog:** too small for a 5,000-word guide.
- **Saving copies in the browser (localStorage/IndexedDB):** quick, but copies would be lost on another
  device and shared by everyone using the same browser; they must belong to the account.
- **Storing highlights as text offsets over the original:** keeps copies in step with guide updates, but
  breaks on edits and images, which are the point.
