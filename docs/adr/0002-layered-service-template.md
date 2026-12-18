# 0002. Layered, feature-sliced service template

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

We expect several backend services (auth, email, roadmaps, and more later). We want them to
look identical, keep business logic testable without a database, and follow SOLID.

## Decision

Every backend service uses the template in [architecture.md §3](../architecture.md#3-backend-service-template-python--fastapi):

- Feature packages under `app/modules/<feature>/` (vertical slices).
- Inside each feature: `router → service → repository`, with the repository behind a
  `typing.Protocol` (Dependency Inversion) and wiring done in `dependencies.py` via FastAPI `Depends`.
- The service owns the unit of work (`commit`); repositories only `flush`.
- Domain errors are raised by services and mapped to HTTP in `core/errors.py`.

The frontend mirrors this with `src/features/<feature>/`.

## Consequences

- Business logic is unit-testable with in-memory fakes.
- Slightly more files per feature than a "router does everything" style; accepted for consistency.
- Swapping persistence or adding adapters doesn't touch services.

## Alternatives considered

- **Layer-first folders** (`routers/`, `services/`, `repositories/`): features get scattered across folders as the service grows.
- **Router-only** (queries in endpoints): fastest to start, but mixes HTTP, logic and SQL and is hard to test.
