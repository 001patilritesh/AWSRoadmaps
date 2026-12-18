# 0001. Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The product will grow into several microservices built by different people (and AI agents).
Without a written record, decisions get re-debated and services drift apart.

## Decision

We keep Architecture Decision Records in `docs/adr/`, one file per decision, using
[`template.md`](template.md). The living rules are in `docs/architecture.md` and
`docs/code-quality.md`; ADRs explain why they are the way they are.

## Consequences

- Changing a convention requires an ADR in the same PR as the doc change.
- New contributors can read the ADR log to understand the system's history.
