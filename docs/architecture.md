# Architecture Guide

> **Status:** Active · **Owner:** Engineering · **Applies to:** every service and app in this repository.
> Changes to this guide go through an [ADR](adr/README.md). If code and this guide disagree, fix one of them in the same PR.

This guide defines **how** we structure code so that every microservice looks, reads and
behaves the same. Someone who knows one service should be productive in any other within an hour.

Companion documents:

- [Code Quality Standards](code-quality.md) — naming, typing, testing, reviews, tooling.
- [Architecture Decision Records](adr/README.md) — why things are the way they are.

---

## 1. System overview

```
             ┌──────────────────────────┐
 Browser ──▶ │  frontend (Next.js)      │  UI + Backend-for-Frontend (BFF), port 3100
             │  /api/* → rewrites/route │
             └────────────┬─────────────┘
                          │ HTTP/JSON (versioned: /api/v1)
              ┌───────────┴────────────┐
              ▼                        ▼
       ┌─────────────┐          ┌──────────────┐
       │ auth        │          │ roadmaps     │  each user's progress and activity
       │ service     │          │ service      │  (verifies JWTs locally from auth's JWKS)
       └──────┬──────┘          └──────┬───────┘
              ▼                        ▼
       roadmaps_auth DB          roadmaps DB
              (PostgreSQL — one database + role per service)

  auth ── internal HTTP (X-Internal-Api-Key; never via the BFF) ──▶ ┌───────────────┐
                                                                    │ email service │ ──▶ SMTP
                                                                    └───────────────┘
                                                   stateless, no database (ADR 0005)
```

| Component | Port | Tech | Responsibility |
|-----------|------|------|----------------|
| `frontend/` | 3100 | Next.js (App Router), TypeScript, Tailwind, shadcn/ui | UI, and the only entry point for the browser (BFF) |
| `services/auth/` | 8101 | FastAPI, SQLAlchemy 2, Alembic, Pydantic | Users, credentials, sessions; the only JWT issuer ([plan](plans/auth-service.md), [ADR 0004](adr/0004-jwt-auth-architecture.md)) |
| `services/email/` | 8102 | FastAPI, Pydantic, tenacity | Renders and sends transactional email; internal only, stateless ([ADR 0005](adr/0005-email-service.md)) |
| `services/roadmaps/` | 8103 | FastAPI, SQLAlchemy 2, Alembic, Pydantic | Each user's progress through the roadmaps, their daily activity and their own copies of the lab guides; later the roadmap catalog too ([ADR 0011](adr/0011-progress-in-the-roadmaps-service.md), [ADR 0012](adr/0012-lab-guides-as-json-in-a-drawer.md)) |
| PostgreSQL | 5432 | 17 | Persistence; each service owns its own database, and its role can connect to nothing else |

---

## 2. Microservice principles

1. **Split by business capability, not by technical layer.** A service owns a noun of the
   domain (accounts, roadmaps, progress) end to end: API, logic, data.
2. **Each service owns its data.** One database (or at minimum one schema + DB role) per
   service. **No service reads or writes another service's tables.** Need data from another
   service? Call its API or consume its events.
3. **Contracts are explicit and versioned.** Every service publishes an OpenAPI spec
   (FastAPI generates it at `/openapi.json`). Breaking changes require a new version
   (`/api/v2`); old versions are deprecated, never silently changed.
4. **Same template everywhere.** New services are copied from the service template
   (§3). Deviations need an ADR.
5. **Independently deployable.** A service must start, migrate and pass its tests on its own.
   No shared mutable libraries between services; share *contracts* (OpenAPI/JSON Schema), not code.
6. **Stateless processes, config from the environment** (12-factor). No secrets in code or
   in git; `.env` is local only, `.env.example` documents every variable.
7. **Fail predictably.** Timeouts on every outbound call, retries only for idempotent operations,
   consistent error envelope (§5.3).
8. **Communication style:**
   - *Synchronous* (HTTP/JSON) when the caller needs the answer to continue.
   - *Asynchronous* (events via a message broker — choice pending ADR) when the caller only
     needs to announce that something happened (`user.deleted`, `profile.updated`).
     Consumers must be idempotent.

**Repository layout:**

```
services/
  auth/            # one folder per service, each with its own .venv, .env, alembic/ and tests/
  email/           # stateless: no database or alembic/ (ADR 0005)
  roadmaps/        # learning progress and activity (later: the roadmap catalog)
frontend/
db/                # local database provisioning (setup_db.ps1 covers every service)
docs/
scripts/           # repo-wide tooling (check.ps1 loops over every service; dev.ps1 runs them)
```

---

## 3. Backend service template (Python / FastAPI)

Every backend service uses this layout. `services/auth/` is the reference implementation of a
feature module.

```
services/<name>/
  app/
    main.py                 # create_app(): wiring only — middleware, routers, error handlers
    core/                   # cross-cutting, feature-agnostic
      config.py             # Settings (pydantic-settings), read once
      database.py           # engine, session factory, Base, mixins
      errors.py             # domain error hierarchy + HTTP mapping
    api/
      deps.py               # shared FastAPI dependencies (DB session, …)
      v1/router.py          # mounts every feature router under /api/v1
      v1/health.py
    modules/                # one package per business feature (vertical slice)
      users/
        models.py           # SQLAlchemy ORM models          (persistence)
        schemas.py          # Pydantic request/response DTOs (API contract)
        repository.py       # data access: Protocol + SQLAlchemy implementation
        service.py          # business logic / use cases      (no FastAPI, no SQL)
        router.py           # HTTP endpoints                  (no business logic)
        dependencies.py     # wires repository → service for FastAPI
    models_registry.py      # imports all models so Alembic sees them
  alembic/                  # migrations — the only way the schema changes
  tests/
    unit/                   # service logic with in-memory fakes, no DB
    api/                    # HTTP contract tests with dependencies overridden
  pyproject.toml            # ruff, mypy, pytest config
```

### 3.1 Layers and the dependency rule

```
 router  ──▶  service  ──▶  repository (Protocol)  ◀──  SqlAlchemyRepository ──▶ models
   │            │
   ▼            ▼
 schemas     core/errors
```

| Layer | May depend on | Must NOT |
|-------|---------------|----------|
| `router` | `service`, `schemas`, `dependencies` | run queries, hold business rules, touch `Session` |
| `service` | repository **Protocol**, `schemas`, `core.errors` | import FastAPI, raise `HTTPException`, build SQL |
| `repository` | `models`, `Session` | contain business rules, commit transactions on its own initiative |
| `models` | `core.database` | import from any other layer |
| `core` | stdlib, third-party libs | import from `modules` |

Dependencies always point **inward** (towards business logic). Import cycles are a design bug.

### 3.2 Request lifecycle

1. `router` validates input via a Pydantic schema (FastAPI does this automatically).
2. `router` calls one `service` method — one use case per endpoint.
3. `service` applies business rules, uses the repository, and commits the unit of work.
4. `service` raises domain errors (`NotFoundError`, `ConflictError`, …); never HTTP errors.
5. `core/errors.py` maps domain errors to HTTP responses in one place.
6. `router` returns ORM objects or DTOs; `response_model` serialises them.

### 3.3 Transactions

- One request = one unit of work. The **service** decides when to `commit()`.
- Repositories `flush()` (to get IDs/defaults) but never `commit()`.
- The session dependency rolls back automatically if anything raises.

### 3.4 Database & migrations

- Schema changes **only** through Alembic migrations (`alembic revision --autogenerate`),
  reviewed like code. Never edit a migration that has been merged.
- Table names: plural `snake_case` (`users`, `refresh_tokens`). Columns: `snake_case`.
- Every table has `id`, `created_at`, `updated_at` (use `TimestampMixin`).
- Enums are stored as PostgreSQL enums or constrained strings — never magic ints.
- Index every foreign key and every column used in a `WHERE`/`ORDER BY` of a hot query.

---

## 4. Frontend architecture (Next.js)

```
frontend/src/
  app/                      # routes only: layout.tsx, page.tsx, loading/error boundaries
  features/                 # one folder per business feature (mirrors backend modules)
    auth/
      api.ts                # calls to the backend for this feature
      types.ts              # TS types matching the backend schemas
      components/           # feature-specific components
  components/
    ui/                     # shadcn/ui primitives — generated, edit sparingly
    (shared)                # app-wide composites (header, empty states, …)
  lib/
    http.ts                 # the single fetch wrapper (base URL, errors, JSON)
    utils.ts
```

Rules:

1. **Routes are thin.** `app/**/page.tsx` composes feature components; no fetch logic inline.
2. **One HTTP client.** All backend calls go through `lib/http.ts`; features expose typed
   functions in `features/<x>/api.ts`. Components never call `fetch` directly.
3. **Server Components by default.** Add `"use client"` only for interactivity/state, and keep
   client components as leaf-level as possible.
4. **UI primitives come from `components/ui` (shadcn/ui).** Don't hand-roll buttons, inputs,
   dialogs. Add new ones with `npx shadcn@latest add <component>`.
5. **The browser only talks to Next.js.** Backend services are reached via `/api/*`
   rewrites/route handlers (BFF). Service URLs come from env vars, never hard-coded in components.
6. **Lists keep their filters and page in the URL** with `useListParams` (`lib/use-list-params.ts`), load
   with `useQuery` (`lib/use-query.ts`) and end with `components/pagination-bar.tsx`.
7. **Feature folders don't import each other's internals.** Share via `components/` or `lib/`.
8. **Theme-aware styling.** Light/dark mode toggles the `dark` class on `<html>` (`next-themes`);
   use the theme tokens from `globals.css` (`bg-background`, `text-muted-foreground`, …), never fixed
   colors. The shape and material of the shadcn primitives is set in `src/app/skin.css`, not in
   `components/ui` ([ADR 0006](adr/0006-green-apple-style-theme.md); top navbar:
   [ADR 0009](adr/0009-pink-theme-and-top-navbar.md); dark yellow palette:
   [ADR 0013](adr/0013-dark-yellow-theme.md)).
9. **Announcing things.** Confirmations and errors are a `toast` (sonner). Animations come from
   `src/app/motion.css`, always with `motion-safe:`.
10. **Public pages.** Everything needs a session except the pages listed in `src/proxy.ts`. The
    landing page lives in `app/(marketing)/` and is served at `/` to signed-out visitors; SEO
    metadata reads `src/lib/site.ts` ([ADR 0015](adr/0015-open-source-landing-and-certification-catalog.md)).

---

## 5. Cross-cutting conventions

### 5.1 API design

- Base path `/api/v1/<resource>`; resources are plural nouns (`/api/v1/roadmaps`).
- Methods: `GET` list/read, `POST` create (201 + body), `PATCH` partial update,
  `PUT` full replace (rare), `DELETE` (204, no body).
- JSON fields `snake_case`. Timestamps ISO-8601 UTC.
- Lists accept `limit` (default 50, max 200) and `offset`. Lists the UI pages through return a
  page envelope `{"items": [...], "total", "limit", "offset"}`.
- Health: `GET /api/v1/health/live` (process up) and `GET /api/v1/health/ready` (dependencies up).

### 5.2 Configuration

- All settings in `core/config.py` (`Settings`), loaded from env / `.env`, validated at startup.
- Every variable listed in `.env.example` with a safe placeholder.

### 5.3 Errors

All non-2xx responses use one envelope:

```json
{ "error": { "code": "not_found", "message": "Roadmap 42 not found" } }
```

`code` is a stable machine-readable string; `message` is for humans. Validation errors
(422) keep FastAPI's `detail` list for field-level messages.

### 5.4 Observability

- Structured logs (JSON in production) with a request/correlation ID propagated across
  services via the `X-Request-ID` header.
- Never log secrets, tokens, passwords or full personal data (emails, names).

### 5.5 Security

- Validate all input at the boundary (Pydantic / zod-style types on the frontend).
- Parameterised queries only (SQLAlchemy does this — never build SQL with f-strings).
- Least-privilege DB roles: each service connects with its own role that owns only its DB.
- Secrets via environment / secret manager, never committed.

### 5.6 Service authentication

The auth service is the only token issuer ([ADR 0004](adr/0004-jwt-auth-architecture.md)).
Every other service verifies access tokens **locally**; none calls the auth service per request.

- **Verify** with `app/core/security/jwt_verifier.py` (reference: `services/roadmaps/`): EdDSA only,
  header `typ=at+jwt`, known `kid` from the cached JWKS (`AUTH_JWKS_URL`), and valid
  `iss` / `aud` / `exp` / `nbf` with a small leeway. Unknown `kid` refetches the JWKS (rotation).
- **Protect** every route with the `CurrentPrincipal` dependency; health probes stay public.
- **Scope** data to `principal.user_id` in the repository query itself, not by filtering
  afterwards. Another user's resource answers `404`, never `403` (no existence leak).
- **Store** the caller as `owner_id uuid` (indexed, no FK — users live in the auth database).
- **Test** with a `StaticKeyResolver` and real signed tokens (`tests/fakes.py: TokenFactory`):
  isolation between two users, `401` without/with a bad token, and the verifier attack suite.
- **Service to service:** internal-only services (today: email) take a shared secret in the
  `X-Internal-Api-Key` header, compared with `hmac.compare_digest`; they are never added to the
  Next.js rewrites. Callers keep the key in their `.env` and use an `adapters/<service>.py`
  client with a timeout ([ADR 0005](adr/0005-email-service.md)).
- **Browser side:** the BFF keeps tokens in httpOnly cookies; `frontend/src/proxy.ts` turns the
  access cookie into `Authorization: Bearer` for `/api/v1/*` rewrites and rejects cross-origin
  state-changing requests. A new service's API is exposed by adding a rewrite in `next.config.ts`.

---

## 6. SOLID — how it applies here

SOLID is mandatory, but applied **pragmatically**: we use it to keep modules small and
replaceable, not to add layers for their own sake.

| Principle | Rule in this codebase | Where you see it |
|-----------|----------------------|------------------|
| **S — Single Responsibility** | Each module has one reason to change. Routers translate HTTP, services hold business rules, repositories hold queries. A function does one thing; if you need "and" to describe it, split it. | `modules/users/router.py` vs `service.py` vs `repository.py` |
| **O — Open/Closed** | Add behaviour by adding code, not by editing `if/elif` chains. New content sources, notification channels or study-plan rules are new classes registered in one place. | Strategy/registry pattern (§7) |
| **L — Liskov Substitution** | Any implementation of a Protocol must be usable wherever the Protocol is expected — same inputs, same error types, no surprise side effects. Fakes in tests must honour the same contract. | `InMemoryUserRepository` in tests substitutes `SqlAlchemyUserRepository` |
| **I — Interface Segregation** | Keep Protocols small and role-specific (`UserReader`, `UserWriter` if consumers differ). Don't force a class to implement methods its callers don't need. | Repository Protocols list only the methods the service uses |
| **D — Dependency Inversion** | Services depend on abstractions (`typing.Protocol`), not concrete DB/HTTP clients. Concrete implementations are wired in `dependencies.py` via FastAPI `Depends`. | `UserService(repository: UserRepository, uow: UnitOfWork)` |

Frontend equivalents: components receive data/callbacks via props (DIP), feature `api.ts`
modules hide transport details (SRP), shared UI primitives are composed rather than
modified (OCP).

---

## 7. Design patterns — use them when the requirement calls for them

Patterns are tools, not goals. **Introduce a pattern only when a concrete requirement needs
it**, and name it in the code (class name or docstring) so readers recognise it.
Prefer the simplest thing that works (YAGNI/KISS); refactor towards a pattern when the
second or third variation appears.

| Pattern | Use when… | Standard implementation here | Don't use when… |
|---------|-----------|------------------------------|-----------------|
| **Layered / Service layer** | Always (every service) | `router → service → repository` | — |
| **Repository** | Any persistence access | `Protocol` + `SqlAlchemy…Repository` | — |
| **Unit of Work** | A use case changes data | Service calls `uow.commit()` once per use case | Read-only use cases |
| **Dependency Injection** | Wiring services, clients, config | FastAPI `Depends` in `dependencies.py`; constructor injection in classes | Inside pure functions — pass arguments instead |
| **DTO** | Crossing a boundary (HTTP, events) | Pydantic schemas; never return ORM objects from other services' APIs | Internal function calls |
| **Strategy** | Interchangeable algorithms chosen at runtime (e.g. per content source: how to import a roadmap) | `Protocol` + one class per variant + a registry `dict[str, Strategy]` | Only one variant exists |
| **Adapter** | Wrapping a third-party API/SDK (email providers, AWS APIs, LLMs) | `adapters/<vendor>.py` implementing our Protocol; vendor types never leak past it | The library already fits our interface |
| **Factory** | Object creation depends on config/input | A function `build_x(settings) -> X` | Plain constructors suffice |
| **Facade** | A use case orchestrates several services/adapters | A service method that coordinates them | Single collaborator |
| **Observer / Domain events** | Other parts must react to "something happened" without coupling | Publish events (`user.deleted`) to the broker; in-process event bus inside a service | A direct call is clearer and only one consumer exists |
| **Retry / Circuit breaker** | Calling unreliable external systems | `tenacity` retries with backoff on idempotent calls; timeouts always | Non-idempotent operations without idempotency keys |

Anti-patterns we reject: god services/modules, business logic in routers or React
components, singletons holding mutable state, shared databases between services,
copy-pasted code across services instead of a documented contract, catching broad
exceptions without re-raising or logging.

---

## 8. Adding things — checklists

**New backend feature (module):**
1. Create `app/modules/<feature>/` with `models.py`, `schemas.py`, `repository.py`, `service.py`, `router.py`, `dependencies.py`.
2. Register the model in `models_registry.py`; generate and review a migration.
3. Mount the router in `api/v1/router.py`.
4. Add unit tests (service with fakes) and API tests (router with overridden dependencies).

**New microservice:** copy the auth service template (minus its modules), rename, give it its own database/role,
`.env.example`, health endpoints, and an ADR describing its responsibility and contracts.

**New frontend feature:** `src/features/<feature>/{api.ts,types.ts,components/}` and a route in `src/app/`.
