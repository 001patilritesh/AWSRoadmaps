# 0005. Email service and one-time codes

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Phase 2 of the [auth plan](../plans/auth-service.md) sent account emails from inside the auth
service, with clickable one-time links. Two new requirements changed that:

1. Email delivery should be its own microservice, so any service (auth today; roadmaps and
   notifications later) can send email through one place, with one set of SMTP credentials.
2. Verification, password reset and email change should use **6-digit codes** typed into the
   site instead of links.

Constraints: services share contracts, not code (architecture §2); no message broker has been
chosen yet; Gmail (`smtp.gmail.com`, STARTTLS, app password) is the first provider.

## Decision

**A stateless `services/email` (port 8102)** owns email templates and delivery.

- Contract: `POST /api/v1/emails` with `{template, to, data}`. Each template has its own typed
  `data` (Pydantic discriminated union), so callers send data, never markup. Answers `202`.
- Delivery happens in a FastAPI background task after the response, through the `EmailSender`
  adapter (SMTP or console), with `tenacity` retries for transient failures (network, 4xx). The
  caller's response time therefore doesn't depend on the mail server, which also removes a
  timing signal that could reveal whether an account exists.
- No database: nothing about an email is persisted. The template catalogue is the only state.
- **Service-to-service auth:** a shared secret in the `X-Internal-Api-Key` header, compared in
  constant time. The service is not exposed through the Next.js BFF and has no CORS.
- Production refuses the console backend and plain-text SMTP.

**Codes in the auth service** replace links (`one_time_tokens` table, migration `1709882f7ec3`):

- 6 random digits (`secrets`), stored as `HMAC-SHA256(OTP_SECRET, "<row id>:<code>")`, so a
  leaked row can't be brute-forced offline and equal codes hash differently.
- Looked up by `(user, purpose)` — never by value — newest active one only; 10-minute lifetime;
  5 wrong guesses burn the code. Failed guesses are committed before the error is raised, so a
  rolled-back request can't hand out unlimited attempts.
- Unknown email, no code, wrong code and expired code all return the same `invalid_code` error.

## Consequences

- One place for templates, provider credentials and retry policy; other services can send email
  by calling the same contract with their own key.
- Background tasks are in-process: an email in flight is lost if the email service restarts.
  When a message broker is chosen, `POST /emails` becomes a queue consumer (or the endpoint
  enqueues), with the same contract.
- A shared API key is coarse (any holder can send any template). If more callers appear, move to
  per-caller keys or client-credentials JWTs from the auth service (plan §10).
- Codes have ~20 bits of entropy; the attempt limit makes guessing a given code ~5 in a million,
  but repeated "send a new code" requests reset it. Phase 3 rate limits on issuing codes close
  that gap.

## Alternatives considered

- **Keep SMTP inside the auth service** — simplest, but every future service would duplicate
  SMTP code and credentials.
- **Message broker now** — the right long-term transport, but no broker has been chosen (ADR
  pending); HTTP + `202` keeps the contract identical for a later switch.
- **Keep links** — the user asked for codes; codes also work across devices (read the email on a
  phone, type the code on a laptop) and never put a secret in a URL.
- **mTLS or JWT between services** — stronger, but more setup than one internal caller needs today.
