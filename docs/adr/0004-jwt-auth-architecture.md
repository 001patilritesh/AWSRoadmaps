# 0004. JWT authentication architecture

- **Status:** Accepted (2026-12-08)
- **Date:** 2026-12-08
- **Plan:** [docs/plans/auth-service.md](../plans/auth-service.md)

## Context

The product is becoming a set of microservices. Every service needs to know who is calling it,
without each one calling a central service on every request and without sharing secrets.
The browser client is a Next.js app that already acts as a Backend-for-Frontend (BFF).

## Decision

1. A dedicated **auth service** (`services/auth`) owns users, credentials and sessions, and is the only token issuer.
   Each service has its own database and role.
2. **Access tokens** are JWTs signed with **Ed25519 (EdDSA)**, 15-minute lifetime, with a `kid` header.
   Public keys are published at `/.well-known/jwks.json`; every service verifies tokens locally with an algorithm allow-list.
3. **Refresh tokens** are opaque random strings stored hashed, **rotated on every use**, with **reuse detection** that revokes the whole session.
4. **The browser never handles tokens.** The Next.js BFF stores them in `httpOnly`, `Secure`, `SameSite` cookies and
   `proxy.ts` forwards the access token as `Authorization: Bearer` to services.
5. Passwords are hashed with **Argon2id**; the policy follows NIST SP 800-63B (length plus a breached-password check, no composition rules).

6. Resolved open decisions (plan §11): rate limits stored in
   **Postgres** for now (Redis later if traffic needs it); **Mailpit** for local email; **open sign-up**;
   access tokens live **15 minutes**.

## Consequences

- Services stay independent: verifying a token needs only the cached JWKS.
- A revoked session's access token stays valid until it expires (≤ 15 min). Accepted; sensitive actions can re-check with the auth service.
- Key management becomes an operational duty (generation, storage, rotation runbook).
- The BFF is now security-critical: cookie handling, CSRF checks and refresh logic live there.

## Alternatives considered

- **HS256 shared secret:** simpler, but every service could mint tokens, and the secret has to be distributed. Rejected.
- **Tokens in `localStorage`:** readable by any XSS. Rejected.
- **Server-side sessions only** (session ID + lookup on every request): easy revocation, but every service must call auth or share a store. Rejected for service-to-service scale; partly kept, since refresh tokens are server-side.
- **External identity provider** (Auth0, Keycloak, Cognito): faster to start and feature-rich, but adds cost or new infrastructure and less control. We may revisit it for enterprise SSO.
