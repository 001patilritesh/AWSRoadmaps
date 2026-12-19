# 0008. Certification roadmaps are JSON files, drawn as a tree on a canvas

- **Status:** Accepted (2026-12-19)
- **Date:** 2026-12-19

## Context

The first roadmap is AWS Certified Developer - Associate (DVA-C03): the services to learn, in
order, as a tree with AWS service icons. The owner wants every certification to work the same
way, by changing configuration instead of code.

## Decision

1. Each certification is one file, `frontend/src/features/roadmaps/data/<id>.json`: exam
   domains and weights, service categories and colors, and stages in learning order, each with
   its services (why it matters, topics, domains, icon name). `schema.ts` (zod) defines the shape
   and checks cross-references; `registry.ts` lists the files. A new certification is a new file
   plus one line in the registry.
2. `/roadmaps/<id>` draws the file as a tree on a canvas (drag to pan, zoom, click a service for
   details). The layout is a pure function (`layout.ts`), so it is unit-tested.
3. Service icons are SVGs in `frontend/public/aws-icons/<icon>.svg`, taken from the official
   AWS Architecture Icons package, which the owner downloads after accepting AWS's terms. A
   service whose icon file is missing shows a tile with its initials in its category's color.
4. No backend yet: the files ship with the frontend. When users get saved progress, the planned
   roadmaps service can serve the same JSON without changing its shape.

## Consequences

- Content changes are reviewed like code and checked by tests (`registry.test.ts`).
- Icons are not committed until the owner adds them under AWS's icon terms.
