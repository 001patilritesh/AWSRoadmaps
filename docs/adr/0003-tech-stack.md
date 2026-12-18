# 0003. Core tech stack

- **Status:** Accepted
- **Date:** 2026-12-08

## Decision

| Area | Choice |
|------|--------|
| Frontend | Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, shadcn/ui |
| Backend services | Python 3.15, FastAPI, SQLAlchemy 2 (sync, psycopg 3), Pydantic 2, Alembic |
| Database | PostgreSQL 17, one database + role per service |
| Quality | ruff, mypy (strict), pytest · ESLint, Prettier, tsc |

## Consequences

- One language per tier keeps services consistent; a different language for a new service needs its own ADR.
- Message broker for async events is **not decided yet** — to be chosen in a future ADR when the second service needs it.
