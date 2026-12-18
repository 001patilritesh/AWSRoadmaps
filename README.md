# AWS Roadmaps

Step-by-step roadmaps to every AWS certification. This first version has complete user accounts and the
project's foundations; roadmap content comes next.

| Part | Port | What it does |
|------|------|--------------|
| `frontend/` | 3100 | Next.js app and BFF: sign-in pages, account page, home |
| `services/auth/` | 8101 | Users, sessions, JWTs (EdDSA), email verification, password reset, rate limits |
| `services/email/` | 8102 | Sends account emails (printed to its log in development) |

Read [CLAUDE.md](CLAUDE.md), [docs/architecture.md](docs/architecture.md) and [docs/code-quality.md](docs/code-quality.md) first.

## First-time setup (Windows, PowerShell)

1. Python services (repeat for `email`):
   ```powershell
   cd services\auth; py -3.15 -m venv .venv; .venv\Scripts\pip install -r requirements-dev.txt; cd ..\..
   ```
2. Settings: copy each `services\<name>\.env.example` to `.env` and fill it in (`services\auth` and
   `services\email` share one key: auth's `EMAIL_SERVICE_API_KEY` = email's `INTERNAL_API_KEY`). Copy
   `frontend\.env.example` to `frontend\.env.local`.
3. Signing key: `services\auth\.venv\Scripts\python -m scripts.generate_signing_key` (run inside `services\auth`).
4. Database (asks for the `postgres` password):
   ```powershell
   powershell -ExecutionPolicy Bypass -File db\setup_db.ps1
   ```
5. Frontend: `npm install --prefix frontend`

## Every day

```powershell
powershell -ExecutionPolicy Bypass -File scripts\dev.ps1
```
Starts email, auth (after `alembic upgrade head`) and the frontend, then opens nothing: go to http://localhost:3100.
`-Status`, `-Stop` and `-Restart` do what they say. Verification codes appear in `.dev\logs\email.log`.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\check.ps1
```
Lint, format, types and tests for every service and the frontend (`-Fix` to auto-fix, `-Only auth` for one).
