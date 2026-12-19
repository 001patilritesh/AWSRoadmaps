# 0010. Each roadmap hangs from its certification badge and wears its colors

- **Status:** Accepted (2026-12-19)
- **Date:** 2026-12-19
- **Changes:** [0008](0008-roadmaps-as-json-files.md) (adds two fields to the roadmap file and changes the tree's shape)

## Context

The owner wants each roadmap to show the real certification badge, to take its theme color from
that certification, and to let every stage open and close, with all stages joined to one badge.
The canvas also had lines to the outer service cards running behind the inner cards.

## Decision

1. Every roadmap file has a `badge` (a file name in `frontend/public/cert-badges/`, `.png` or
   `.svg`) and a `theme` (`color` = the badge face, `accent` = the badge rim), both required by
   `schema.ts`. A test checks that every badge file exists.
2. The badge is the root of the tree. One spine runs from it through every stage, in order.
3. Stages open and close (all open by default; "open all" and "close all" in the toolbar). A
   closed stage shows its service count, and the stages below move up. `layoutRoadmap(roadmap,
   closed)` stays a pure function.
4. Services hang from their stage like an org chart: a trunk, a bus above each row and a drop into
   the top of each card, so no line runs behind a card.
5. The canvas sets `--cert` and `--cert-accent` from `theme`; stage cards, the spine and the
   connectors use them. The app's own pink stays everywhere else (ADR 0009).

## Consequences

- A new certification needs its badge file and two colors as well as its JSON.
- The DVA-C03 badge is the official AWS badge image from Credly. AWS reserves certification
  badges for certified people; check AWS's terms before the site goes public.
- Open or closed stages are not kept between visits yet.

## Alternatives considered

- Drawing a badge ourselves: rejected, as the owner asked for the real one.
- Taking the colors from the certification level: two associate badges can differ, so each file
  names its own.
