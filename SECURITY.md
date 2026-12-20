# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Report it privately through GitHub: open the repository's **Security** tab and choose
**Report a vulnerability** ([direct link](https://github.com/001patilritesh/AWSRoadmaps/security/advisories/new)).
Include what you found, how to reproduce it, and what an attacker could do with it.

You will get an answer within 7 days. Once a fix is released, you are credited in the advisory unless
you would rather not be.

## Supported versions

Only the `main` branch is supported. Fixes are not backported.

## Scope

In scope: the Next.js frontend and its BFF routes (`frontend/`), the auth, email and roadmaps services
(`services/`), and the scripts in `scripts/` and `db/`.

Out of scope: vulnerabilities in third-party dependencies with no demonstrated impact on this project
(report them upstream), and anything that needs a compromised developer machine.

## Hardening already in place

- JWTs are EdDSA-signed by the auth service only; other services verify them locally (ADR 0004).
- The browser never sees tokens: they live in httpOnly cookies behind the BFF (`frontend/src/proxy.ts`).
- Cross-origin state-changing requests are rejected; login, sign-up and code endpoints are rate limited.
- `.env` files and `services/auth/keys/` are git-ignored. Never commit secrets: if you do by mistake,
  rotate them first, then tell the maintainers.
