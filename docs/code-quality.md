# Code Quality Standards

> **Status:** Active · **Applies to:** all services and apps in this repository.
> Architecture rules (layers, SOLID, patterns) live in [architecture.md](architecture.md).
> This document covers how we write, check, test and review code.

The goal is simple: **code in any service should look like it was written by one careful person.**
Tooling enforces what it can; reviews enforce the rest.

---

## 1. Non-negotiables

1. `scripts/check.ps1` passes (lint, format, types, tests) before a PR is opened.
2. No business logic in routers or React components — see the layer rules.
3. Every behaviour change ships with tests.
4. No secrets, credentials or personal data in code, logs, fixtures or commits.
5. Schema changes only via reviewed Alembic migrations.
6. Public functions, classes and API endpoints are fully typed.

---

## 2. Tooling (enforced)

| Area | Backend (Python 3.15) | Frontend (TypeScript) |
|------|-----------------------|-----------------------|
| Formatter | `ruff format` (line length 100) | Prettier (+ Tailwind class sorting) |
| Linter | `ruff check` (pycodestyle, pyflakes, isort, bugbear, naming, simplify, pyupgrade, …) | ESLint (`eslint-config-next`) |
| Types | `mypy --strict` | `tsc --noEmit` with `strict: true` |
| Tests | `pytest` | `vitest` (`*.test.ts` next to the code; add Testing Library with the first component test) |

Run everything from the repo root (it loops over every service in `services/` plus the frontend):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\check.ps1
```

Just one service: add `-Only auth` (or `-Only frontend`).

Auto-fix formatting and safe lint issues:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\check.ps1 -Fix
```

Editor settings are shared through `.editorconfig` (UTF-8, LF, final newline, 4 spaces
for Python, 2 for TS/JSON/CSS).

---

## 3. Naming

| Thing | Python | TypeScript |
|-------|--------|-----------|
| Files / modules | `snake_case.py` | `kebab-case.ts(x)` |
| Classes / types / components | `PascalCase` | `PascalCase` |
| Functions / variables | `snake_case` | `camelCase` |
| Constants | `UPPER_SNAKE_CASE` | `UPPER_SNAKE_CASE` |
| Booleans | `is_`, `has_`, `can_` prefix | `is`, `has`, `can` prefix |
| Protocols / interfaces | role noun: `UserRepository`, `Notifier` | same, no `I` prefix |
| Implementations | technology prefix: `SqlAlchemyUserRepository`, `SmtpNotifier` | same |

Names describe intent, not type (`pending_jobs`, not `job_list2`). Avoid abbreviations except
well-known ones (`id`, `url`, `db`, `api`).

---

## 4. Writing code

### General

- **Small units.** Functions ≲ 30 lines, modules ≲ 300 lines. Larger means split responsibilities.
- **Guard clauses** over nested `if`s; return early.
- **No magic values** — use named constants or enums.
- **Pure where possible.** Push I/O to the edges (routers, repositories, adapters); keep services
  and helpers deterministic so they are easy to test.
- **Don't repeat yourself — after the second time.** Duplicate once, extract on the third occurrence.
- **Comments explain *why*,** not *what*. Delete commented-out code.
- **TODOs** carry an owner or issue: `# TODO(roadmaps-42): …`.

### Python

- Type everything; `Any` needs a comment explaining why.
- `typing.Protocol` for abstractions (structural typing, no inheritance needed).
- `pydantic` models for data crossing boundaries; `dataclass(frozen=True)` for internal value objects.
- Raise specific domain errors from `app.core.errors`; never bare `except:`; never swallow exceptions.
- Use `logging.getLogger(__name__)`; no `print`.
- Async only when the whole call chain is async; don't mix blocking DB calls into `async def` endpoints.
- Docstrings (Google style) on public services, repositories and non-obvious functions.

### TypeScript / React

- `strict` mode; no `any` (use `unknown` and narrow). No non-null `!` without a comment.
- Function components only; props typed with a `type XProps = {…}`.
- Server Components by default; `"use client"` only where state/effects/events are needed.
- Data fetching through `features/<x>/api.ts` → `lib/http.ts`. Never `fetch` in components.
- Styling with Tailwind utilities and shadcn/ui primitives; merge classes with `cn()`.
  No inline `style={{…}}` except for dynamic values.
- Accessibility: every input has a `<Label>`, icon-only buttons have `aria-label`, interactive
  elements are real `<button>`/`<a>`.

---

## 5. Testing

| Level | What | Where | Speed |
|-------|------|-------|-------|
| Unit | Service/business logic with in-memory fakes (no DB, no network) | `services/<name>/tests/unit` | ms |
| API / contract | Endpoints with dependencies overridden; checks status codes, payloads, error envelope | `services/<name>/tests/api` | ms |
| Security | Attack-style tests (token tampering, enumeration, rate limits) — required for the auth service | `services/auth/tests/security` | ms |
| Integration | Repository against real PostgreSQL (test database) | `services/<name>/tests/integration` (add when queries get non-trivial) | s |
| E2E | Critical user journeys through the UI | (add Playwright when flows stabilise) | s–min |

Rules:

- Test **behaviour**, not implementation details. One reason to fail per test.
- Name tests `test_<unit>_<scenario>_<expected>` (e.g. `test_update_job_missing_raises_not_found`).
- Arrange / Act / Assert, separated by blank lines.
- Fakes over mocks: an `InMemory…Repository` that honours the Protocol (Liskov) beats `MagicMock`.
- Coverage target: **≥ 80 %** on `service.py` files; don't chase 100 % on glue code.
- A bug fix starts with a failing test that reproduces it.

---

## 6. Git & pull requests

- **Branches:** `feat/<short-desc>`, `fix/…`, `chore/…`, `docs/…`, `refactor/…`.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/) —
  `feat(roadmaps): add level filter`, `fix(frontend): handle empty list`.
  Scope = service or app name.
- **PRs:** small (≲ 400 changed lines), one concern, description says *what* and *why*, and how it was tested.
- Squash-merge into `main`; `main` is always deployable.

### Review checklist

- [ ] `scripts/check.ps1` passes.
- [ ] Layer rules respected (no SQL in services, no logic in routers/components).
- [ ] SOLID: single responsibility, depends on abstractions, no growing `if/elif` type switches.
- [ ] Any new pattern is justified by a requirement and named in code.
- [ ] Tests cover the new behaviour and the failure paths.
- [ ] Errors use domain exceptions / the standard error envelope.
- [ ] No secrets, PII in logs, or hard-coded URLs/config.
- [ ] Migrations reviewed and reversible (`downgrade` implemented).
- [ ] API changes are backward compatible or versioned; OpenAPI still accurate.
- [ ] Docs/ADR updated if architecture or conventions changed.

---

## 7. Definition of Done

A change is done when it is merged with passing checks, has tests, is documented where
behaviour or contracts changed, and has been exercised locally end to end (UI or API).
