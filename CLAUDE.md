# AWS Roadmaps — instructions for AI agents and contributors

A website with step-by-step roadmaps to AWS certifications. Read and follow these before writing code:

- @docs/architecture.md — service template, layer rules, SOLID, design patterns, API conventions
- @docs/code-quality.md — naming, typing, testing, tooling, PR checklist
- Active work: docs/plans/auth-service.md (JWT auth, phased) and docs/adr/

Key rules (summary — the docs are authoritative):

1. Each backend service lives in `services/<name>/` (today: `auth`, `email`, `roadmaps`) and has its own
   `.venv`, `.env`, database + role, Alembic history and tests. Services never touch another service's database.
2. Features live in `services/<name>/app/modules/<feature>/` as `router → service → repository`.
   Routers hold no business logic; services never import FastAPI or build SQL; repositories never commit.
3. Services depend on `typing.Protocol` abstractions; wire concrete classes in `dependencies.py`.
4. Raise domain errors from `app.core.errors`; never `HTTPException` outside routers/handlers.
5. Frontend features live in `frontend/src/features/<feature>/`; all HTTP goes through `src/lib/http.ts`;
   UI primitives come from shadcn/ui (`src/components/ui`). The browser never sees tokens (httpOnly cookies via the BFF).
6. Introduce a design pattern only when a requirement needs it, and name it in code.
7. Schema changes only via Alembic migrations.
8. Every change ships with tests; run `powershell -ExecutionPolicy Bypass -File scripts\check.ps1` before finishing.
9. Changing a convention means updating the doc **and** adding an ADR in `docs/adr/`.
10. Never commit secrets: `.env` files and `services/auth/keys/` (JWT signing keys) are git-ignored.

Environment notes:

- Python 3.15 venv per service: `services\<name>\.venv`. Node is managed by nvm-windows (`E:\nvm`, active at `E:\nodejs`).
- Local PostgreSQL 17 service `postgresql-x64-17`. Databases `roadmaps_auth` (role `roadmaps_auth`) and
  `roadmaps` (role `roadmaps`, the roadmaps service).
  `db\setup_db.ps1` provisions every service from its `.env` (asks for the `postgres` password).
- Ports (own range, so AutoJobApplyer can run at the same time): frontend 3100, auth-service 8101,
  email-service 8102, roadmaps-service 8103. See `.claude/launch.json`. ADR 0007.
- `scripts\dev.ps1` starts the whole project in the background and waits for health checks
  (`-Status`, `-Stop`, `-Restart`, `-Only <names>`; logs in `.dev\logs\`).
- The email service has no database; it sends via Gmail SMTP when `EMAIL_BACKEND=smtp` (app password in
  `services/email/.env`, set by the user), otherwise prints emails, including the 6-digit codes, to its log (`console`).
- Rate limits on login, sign-up and codes are per IP and in memory (`services/auth/app/api/rate_limits.py`);
  `RATE_LIMITS_ENABLED=false` turns them off locally.
- Roadmaps are JSON, one file per certification: `frontend/src/features/roadmaps/data/<id>.json` (shape in `schema.ts`,
  listed in `registry.ts`), drawn at `/roadmaps/<id>`. Service icons go in `frontend/public/aws-icons/<icon>.svg`
  (official AWS Architecture Icons; missing ones show initials). After adding services, run
  `python -I scripts\import_aws_icons.py <AWS icons PowerPoint toolkit .zip>`: it matches services by name, and
  `data/icon-labels.json` holds the deck's spelling where it differs (`null`: no icon in the deck; the script skips it, so a hand-added `<icon>.svg` such as
  `sam.svg`, the SAM squirrel from the aws-sam-cli repo, stays). Each file names its certification `badge`
  (`frontend/public/cert-badges/<file>`, the root of the tree) and `theme` colors taken from it. ADR 0008, 0010.
- Hands-on lab guides are JSON, one file per service: `frontend/src/features/roadmaps/labs/<service-id>.json` (shape in
  `labs/schema.ts`, lazy-loaded from `labs/registry.ts`), shown in the drawer that opens when a service is clicked.
  Write them with the `aws-lab-guide-json` skill (`.claude/skills/`); draw the diagram with `scripts\draw_lab_diagram.py`
  (Graphviz + `diagrams` in `.dev\venv-diagrams`), then `npx vitest run src/features/roadmaps/labs`. Each user's edited
  copy (highlights, text, images) is saved in the roadmaps service: `/api/v1/lab-notes/<service>`. ADR 0012.
- Learning progress lives in the roadmaps service (`services/roadmaps/`, ADR 0011): `PUT`/`DELETE
  /api/v1/progress/<roadmap>/services/<service>` marks a service explored, `GET /api/v1/activity?tz=` feeds the
  activity calendar on Home. The frontend reaches it through rewrites in `next.config.ts`.
- Open source (MIT, ADR 0015). Every current AWS certification is listed in
  `frontend/src/features/roadmaps/data/certifications.json` (from AWS's official exam guides: domains, weights,
  guide and PDF URLs, badge); a roadmap is *ready* when `data/<id>.json` has the same code, otherwise *wanted*.
  Roadmaps and labs use **only** the official exam guide (`docs/syllabus/README.md`;
  `py -I scripts\fetch_exam_guides.py` downloads the PDFs into git-ignored `docs/syllabus/pdfs/`). Build a
  roadmap with the `aws-roadmap-json` skill. Both skills ship as the `aws-roadmaps` plugin (`.claude-plugin/`).
- The public landing page is `frontend/src/app/(marketing)/welcome`; `src/proxy.ts` serves it at `/` to signed-out
  visitors. SEO: `app/robots.ts`, `sitemap.ts`, `manifest.ts`, `opengraph-image.tsx`, `src/lib/site.ts`
  (`NEXT_PUBLIC_SITE_URL`). Contributor docs: `README.md`, `CONTRIBUTING.md`, `NOTICE.md`, `.github/`.
- Production shares JOAA's EC2 server and PostgreSQL (ADR 0016, docs/deployment.md):
  `scripts\deploy.ps1` releases the committed HEAD (`-Setup` also rewrites the server's settings from
  `deploy/setup.sh`). Everything there is named `awsr*`; never touch `joaa*`, `/opt/joaa` or JOAA's databases.
