# Plan: Auth Service — end-to-end JWT authentication

> **Status:** Phase 1 ✅ (2026-12-18) · Phase 3 (hardening) next · adapted from AutoJobApplyer's auth plan
> **Decision record:** [ADR 0004](../adr/0004-jwt-auth-architecture.md)
> **Follows:** [architecture.md](../architecture.md) and [code-quality.md](../code-quality.md)

## 1. Goal

Turn the current backend into the **auth service**: the single place that knows who a user is.
It issues JWTs that every other microservice can verify **on its own, without calling back**,
and the Next.js frontend gives users the complete set of account flows:
register → verify email → log in → stay logged in → manage account and sessions → log out.

### In scope

- Email + password accounts with email verification
- JWT access tokens + rotating refresh tokens, with stolen-token (reuse) detection
- Logout, logout everywhere, a list of active sessions/devices with per-device revoke
- Forgot/reset password, change password, change email, delete account
- Profile (`/me`) read and update
- Roles (`user`, `admin`) and an admin user-management area
- Rate limiting, audit log, security headers, CSRF protection
- MFA with authenticator apps (TOTP) and recovery codes (Phase 5)
- JWT verification in other services (the roadmaps service is the first consumer)

### Out of scope for now

Social login (Google/LinkedIn), passkeys/WebAuthn, SSO/SAML, organisations/teams.
The design leaves room for each (§10).

---

## 2. Target architecture

```
 Browser ── cookies only (httpOnly) ──▶ Next.js frontend (BFF)
                                        │  src/app/api/auth/*  route handlers: login, refresh, logout…
                                        │      ↳ call auth-service, set/clear httpOnly cookies
                                        │  src/proxy.ts: on /api/v1/*, read the access cookie and
                                        │      add "Authorization: Bearer <jwt>" before the rewrite
                                        ▼
        ┌───────────────────────────────┴──────────────────────────────┐
        ▼                                                              ▼
 ┌──────────────────────┐   GET /.well-known/jwks.json      ┌──────────────────────┐
 │ auth-service :8101   │ ◀──────────── (public keys) ───── │ roadmaps :8103       │
 │ issues + revokes     │                                   │ verifies JWT locally │
 │ tokens, owns users   │                                   │ (cached JWKS)        │
 └─────────┬────────────┘                                   └──────────┬───────────┘
           ▼                                                           ▼
       auth DB                                                     roadmaps DB
```

Key choices (reasons in ADR 0004):

| Concern | Decision |
|---|---|
| Access token | JWT, **EdDSA (Ed25519)** signature, **15 min** lifetime, `kid` header for key rotation |
| Verification by other services | Public keys from `GET /.well-known/jwks.json`, cached; no shared secret anywhere |
| Refresh token | **Opaque** random 256-bit string (not a JWT), stored **hashed** (SHA-256), rotated on every use, with **reuse detection** that revokes the whole token family |
| Refresh lifetime | 14 days idle, 30 days absolute (an optional "remember me" off → session cookie) |
| Browser storage | **httpOnly + Secure cookies only.** No tokens in `localStorage` or readable by JS |
| Who sets cookies | The Next.js BFF. The auth-service API is a pure JSON token API, so a future mobile app can use it too |
| Password hashing | **Argon2id** (OWASP parameters: m = 19 MiB, t = 2, p = 1); rehash on login when parameters change |
| User IDs | **UUIDv7** (never sequential ints in tokens or URLs) |

### 2.1 Token contents

Access token claims:

```json
{
  "iss": "https://auth.awsroadmaps.local",
  "aud": ["awsroadmaps-api"],
  "sub": "0193f6c2-…-uuidv7",
  "sid": "session uuid",
  "roles": ["user"],
  "email_verified": true,
  "mfa": false,
  "iat": 1765180800, "nbf": 1765180800, "exp": 1765181700,
  "jti": "uuid",
  "typ": "at+jwt"
}
```

No personal data beyond what services need (no names or emails in the token; services that
need profile data call `/users/me` or a dedicated endpoint).

Every service **must** verify: the signature with an allow-listed algorithm (`EdDSA` only, so `none`
and HS/RS confusion attacks are impossible), `iss`, `aud`, `exp`/`nbf` (≤ 30 s leeway), `typ`,
and that the `kid` is in the JWKS.

### 2.2 Cookies (set by the BFF)

| Cookie | Contents | Flags |
|---|---|---|
| `__Host-awr_at` | access JWT | `HttpOnly; Secure; SameSite=Lax; Path=/`; Max-Age = token lifetime |
| `__Secure-awr_rt` | refresh token | `HttpOnly; Secure; SameSite=Strict; Path=/api/auth` |

`__Host-` / `__Secure-` prefixes require HTTPS. For local development, run Next with
`next dev --experimental-https` (or use un-prefixed names behind a `COOKIE_SECURE=false` dev flag,
never in production).

### 2.3 Refresh flow and reuse detection

```
client call → 401 (access token expired)
  → lib/http.ts calls POST /api/auth/refresh once (concurrent 401s share one in-flight refresh)
      → BFF sends the refresh token to auth-service POST /api/v1/auth/refresh
          → token valid & unused     → mark used, issue new pair (same family) → new cookies
          → token already used       → REUSE: revoke the entire family, log a security event → 401
          → expired/revoked/unknown  → 401 → client redirects to /login
  → original request retried once
```

---

## 3. Security requirements (checklist)

These are acceptance criteria. Each one gets a test (§8).

**Passwords & credentials**
- [x] Argon2id hashing; plaintext never logged, stored or returned.
- [ ] Policy per NIST SP 800-63B: min 12 characters, max 128, **no** composition rules, **no** forced rotation; reject common passwords and passwords found in breaches (Have I Been Pwned range API with k-anonymity, failing open if the API is down).
- [x] Changing or resetting a password revokes all other sessions and sends a notification email.

**Account enumeration & timing**
- [x] Login failure always returns the same message ("Invalid email or password").
- [x] Unknown emails still run a dummy Argon2 verify, so response timing doesn't reveal accounts.
- [x] Register / forgot-password / resend-verification return the same response whether or not the email exists (an existing user gets an email instead).

**Tokens**
- [x] Short access tokens (15 min); refresh rotation + reuse detection; server-side revocation of refresh tokens.
- [x] One-time tokens (email verify, password reset, email change) are 256-bit random, stored hashed, single-use, purpose-bound, and short-lived (verify 24 h, reset 30 min).
- [ ] Signing keys loaded from a file or secret, never from git; JWKS publishes current + previous key; documented rotation procedure.
- [ ] Constant-time comparison for all token and hash checks.

**Brute force & abuse**
- [x] Rate limits per IP: login 20/min, register 10/hour, code sending 10/hour, code checks 30/hour; `429` with `Retry-After`. Per-email limits are still open.
- [ ] Progressive delay instead of hard lockout (prevents attackers locking real users out); alert after repeated failures.

**Browser / transport**
- [x] httpOnly cookies only; CSRF defence = SameSite plus an `Origin` header check in `proxy.ts` on all state-changing requests.
- [ ] Security headers from Next config: `Content-Security-Policy` (nonce-based), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'`, `Permissions-Policy`.
- [x] Auth responses send `Cache-Control: no-store`.
- [x] CORS disabled on the auth service (only the BFF calls it); HTTPS everywhere outside local dev.

**Data & logging**
- [ ] Audit log of security events (login ok/failed, refresh reuse, password reset/change, MFA changes, role changes) with user ID, IP, user agent and time — **never** passwords, tokens or codes.
- [ ] Log redaction filter for `Authorization`, `Cookie`, `password` and `token` fields.
- [ ] TOTP secrets encrypted at rest (AES-GCM with a key from the environment).
- [x] Least-privilege DB role for the auth DB; other services can't reach it.

---

## 4. Data model (auth DB)

| Table | Key columns |
|---|---|
| `users` | `id uuid pk`, `email citext unique`, `email_verified_at`, `password_hash`, `full_name`, `is_active`, `mfa_enabled`, `last_login_at`, `deleted_at`, timestamps |
| `user_roles` | `user_id fk`, `role` (enum `user`/`admin`), pk(`user_id`, `role`) |
| `sessions` | `id uuid pk` (= `sid` claim), `user_id fk`, `user_agent`, `ip`, `created_at`, `last_seen_at`, `expires_at` (absolute), `revoked_at` |
| `refresh_tokens` | `id`, `session_id fk`, `token_hash unique`, `expires_at`, `used_at`, `revoked_at`, `replaced_by_id` |
| `one_time_tokens` | `id`, `user_id fk`, `purpose` (`verify_email`/`reset_password`/`change_email`), `token_hash unique`, `new_email` (change-email only; a typed column instead of the planned `payload jsonb`), `created_at`, `expires_at`, `used_at` |
| `mfa_totp` | `user_id pk`, `secret_encrypted`, `confirmed_at` |
| `mfa_recovery_codes` | `id`, `user_id`, `code_hash`, `used_at` |
| `auth_events` | `id`, `user_id null`, `event_type`, `ip`, `user_agent`, `metadata jsonb`, `created_at` (append-only) |
| `rate_limit_buckets` | `key`, `window_start`, `count` — only if we choose Postgres over Redis (§11) |

A "session" is one login on one device; its refresh tokens form the rotation **family**.
Revoking a session revokes the family. Indexes go on every FK, `token_hash`, and `(user_id, revoked_at)`.

---

## 5. API (auth-service, `/api/v1`)

| Method & path | Auth | Purpose |
|---|---|---|
| `POST /auth/register` | – | Create account (unverified) and send verification email |
| `POST /auth/verify-email` | – | `{email, code}`: check the 6-digit verification code |
| `POST /auth/verify-email/resend` | – | Resend (rate-limited, generic response) |
| `POST /auth/login` | – | Email + password → token pair, or an `mfa_required` challenge |
| `POST /auth/login/mfa` | challenge | Complete login with a TOTP or recovery code |
| `POST /auth/refresh` | refresh | Rotate the refresh token, get a new pair |
| `POST /auth/logout` | refresh | Revoke the current session |
| `POST /auth/logout-all` | access | Revoke every session of the user |
| `POST /auth/password/forgot` | – | Send a reset email (generic response) |
| `POST /auth/password/reset` | – | Reset token + new password; revokes all sessions |
| `POST /auth/password/change` | access | Current + new password; revokes other sessions |
| `GET /auth/sessions` | access | List active sessions (device, IP, last seen, current flag) |
| `DELETE /auth/sessions/{id}` | access | Revoke one session |
| `GET /users/me` · `PATCH /users/me` | access | Read / update profile |
| `POST /users/me/email` | access + password | Start an email change (verify the new address) |
| `POST /users/me/email/confirm` | access | `{code}`: confirm the code sent to the new address |
| `DELETE /users/me` | access + password | Delete account (soft delete, revoke sessions, publish `user.deleted`) |
| `POST /auth/mfa/totp/setup` · `/confirm` · `DELETE /auth/mfa/totp` | access (+ password) | Set up, confirm, disable TOTP; returns recovery codes once |
| `GET /admin/users` · `GET/PATCH /admin/users/{id}` | role `admin` | List/search, disable/enable, change roles, force logout |
| `GET /.well-known/jwks.json` | – | Public signing keys |
| `GET /health/live` · `/health/ready` | – | Probes |

The login response body holds `access_token`, `expires_in`, `refresh_token` and
`refresh_expires_in`. The BFF moves them into cookies and returns only the user profile to the browser.

---

## 6. Code structure (follows the service template)

```
services/
  auth/
    app/
      core/  config.py  database.py  errors.py  unit_of_work.py
             security/  passwords.py      # PasswordHasher Protocol + Argon2Hasher
                        tokens.py         # TokenIssuer: sign/verify JWT, JWKS
                        keys.py           # KeyStore Protocol + FileKeyStore (rotation)
                        rate_limit.py     # RateLimiter Protocol + Postgres/Redis impl
      modules/
        users/      models  schemas  repository  service  router  dependencies
        auth/       … service.py holds the login/refresh/logout/reset use cases
        sessions/   …
        mfa/        …
        admin/      router + service (uses users/sessions services)
      adapters/
        email/      sender.py (EmailSender Protocol), smtp.py, console.py (dev)
        breach_check/ hibp.py (PasswordBreachChecker Protocol)
    scripts/generate_signing_key.py
    tests/  unit/  api/  security/
  roadmaps/                               # next phase: first service that verifies JWTs
    app/core/security/jwt_verifier.py     # JWKS-cached verifier + `CurrentUser` dependency
frontend/src/
  proxy.ts                                # attach Bearer token, guard routes, Origin check
  app/(auth)/login  register  verify-email  forgot-password  reset-password
  app/(app)/account  account/security  account/sessions  admin/users
  app/api/auth/[action]/route.ts          # BFF: login, refresh, logout… (sets cookies)
  features/auth/  api.ts  types.ts  schemas.ts (zod)  components/  session-context.tsx
```

How the [architecture guide's patterns](../architecture.md#7-design-patterns--use-them-when-the-requirement-calls-for-them) apply here:

| Pattern | Requirement that justifies it |
|---|---|
| **Strategy** (`PasswordHasher`) | Argon2 parameters will change and old hashes must still verify and be upgraded |
| **Adapter** (`EmailSender`, `PasswordBreachChecker`) | Third-party providers; dev uses console/Mailpit, production uses SMTP or an API |
| **Repository + Unit of Work** | Token rotation must atomically mark the old token used and insert the new one |
| **Facade** (`AuthService.login`) | Login coordinates users, the hasher, rate limiter, sessions, the token issuer and the audit log |
| **Observer / events** | `user.deleted` and `user.email_changed` must reach other services without coupling |
| **Dependency Injection** | Swap the key store, clock and rate limiter in tests (a frozen clock tests expiry) |

---

## 7. Implementation phases

### Phase 1 — Accounts end to end ✅ (2026-12-18)
Started from AutoJobApplyer's auth plan phases 0 to 2 ([ADR 0007](../adr/0007-adopt-autojobapplyer-template.md)).
- [x] Register, verify email with a 6-digit code, login, refresh rotation with reuse detection, logout, logout everywhere.
- [x] Forgot and reset password, change password, change email, delete account, profile, active sessions.
- [x] Email service (console in dev, Gmail SMTP when configured).
- [x] Per-IP rate limits on login, sign-up, code sending and code checks, in memory (`app/api/rate_limits.py`; `429` with `Retry-After`).
- [x] Frontend: BFF route handlers and httpOnly cookies, sign-in pages, account page, app shell, home page.
- Follow-ups: per-email limits and a shared store once there is more than one auth process; `user.deleted` for the roadmaps service.

### Phase 3 — Hardening
- Per-email limits, progressive delay and a shared rate-limit store; `429` handling in the UI.
- `auth_events` audit log; log redaction filter.
- Breached/common password check.
- Security headers + nonce-based CSP; `Origin` check for CSRF; `Cache-Control: no-store`.
- Key rotation procedure + test (old tokens verify during the overlap window).
- A security test suite (§8) running in `check.ps1`.

### Phase 4 — Roles and admin
- `require_roles("admin")` dependency (in the auth service, and as a recipe for other services).
- Admin UI: user list/search, disable/enable, change roles, force logout. Admin actions are audited.
- A bootstrap command to promote the first admin (`python -m app.cli make-admin <email>`).

### Phase 5 — MFA (TOTP)
- Setup with a QR code, confirm with a code, 10 recovery codes (shown once, stored hashed).
- Login challenge step (short-lived `mfa_token`); re-authentication required to disable.
- The `mfa` claim in the access token so sensitive services can require it.

---

## 8. Testing strategy

| Level | Examples |
|---|---|
| Unit (fakes, frozen clock) | hasher upgrade on login; token issue/verify; expiry with leeway; rotation marks old token used; reuse revokes the family; one-time tokens single-use and purpose-bound |
| API (dependencies overridden) | every endpoint's happy path, validation, error envelope, and status codes (`401`/`403`/`409`/`429`) |
| **Security** (`tests/security/`) | `alg: none` and HS256-with-public-key tokens rejected; tampered signature; wrong `iss`/`aud`/`typ`; expired token; unknown `kid`; refresh reuse → whole family dead; enumeration: identical responses and similar timing for known vs unknown emails; rate limits trigger; reset token can't be reused or used after expiry; password change kills other sessions; no tokens or passwords in logs |
| Integration (real Postgres test DB) | migrations up/down; concurrent refresh race (only one rotation wins) |
| E2E (Playwright) | register → verify (via Mailpit API) → login → refresh after expiry → logout; forgot password |

---

## 9. Definition of done (whole feature)

- All §3 checklist items are implemented and covered by tests.
- The roadmaps service accepts only valid JWTs and isolates progress per user.
- No token is readable by browser JavaScript (checked in DevTools: cookies are `HttpOnly`).
- `docs/architecture.md` gains a "Service authentication" section (how any new service verifies JWTs).
- A runbook covers key rotation, revoking a compromised user, and making an admin.

## 10. Future extensions the design allows

- **Social login (OIDC):** an `identities` table (provider, subject) linked to `users`; Authorization Code + PKCE, with `state` and `nonce` checks.
- **Passkeys (WebAuthn):** another factor type next to TOTP.
- **Service-to-service auth:** client-credentials tokens from the same issuer with a different `aud`.

## 11. Decisions (recorded in ADR 0004)

1. **Rate-limit store** — in memory now (one process); Postgres or Redis behind the same Protocol later.
2. **Local email** — Mailpit (installed in Phase 2).
3. **Self-registration** — open sign-up (`ALLOW_SELF_REGISTRATION`, can be switched off).
4. **Access token lifetime** — 15 minutes.
