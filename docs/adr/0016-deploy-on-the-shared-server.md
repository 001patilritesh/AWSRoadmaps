# 0016. Deploy on the server shared with JOAA, beside it

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

The project needs a public home now that it is open source. The owner already runs another site (JOAA)
on one EC2 server with PostgreSQL 17, Node.js, Caddy and systemd, and wants AWS Roadmaps on the same
server and the same PostgreSQL instance, without disturbing JOAA.

## Decision

1. **Same server, same PostgreSQL, separate everything else.** AWS Roadmaps gets its own system users
   (`awsr-*`), folders (`/opt/aws-roadmaps`, `/etc/aws-roadmaps`, `/var/lib/awsr-auth`), systemd units
   (`awsr@<service>`, `awsr-frontend`) and its own databases and roles (`roadmaps_auth`, `roadmaps`) on
   the existing PostgreSQL. Ports stay as in ADR 0007 (3100, 8101–8103), on 127.0.0.1 only.
2. **Same release model as JOAA:** `scripts/deploy.ps1` uploads an archive; `deploy/release.sh` builds a
   new release folder, migrates, switches a `current` symlink and rolls back if a health check fails.
   Unlike JOAA it sends a **commit** (`git archive`), not the working folder.
3. **Caddy:** the site lives in its own file, `/etc/caddy/sites/aws-roadmaps.caddy`, imported from the
   main Caddyfile by one added line. Caddy obtains the certificate.
4. **Name:** `roadmaps.3-232-120-193.sslip.io` until the project has a domain; `-SiteHost` changes it.
5. **Email:** the email service sends through the SMTP account in the developer's `services/email/.env`,
   copied to the server by `-Setup`.

## Consequences

- One server's outage takes both sites down; memory is shared (services are capped with `MemoryMax`).
- JOAA's `-Setup` rewrites the main Caddyfile; its template must keep the `import` line, or AWS Roadmaps'
  `-Setup` must be re-run after it (docs/deployment.md).
- Moving to a domain later: change `-SiteHost`, run `-Setup` (the JWT issuer and cookies follow).

## Alternatives considered

- A second server or managed hosting: more cost and setup than the traffic needs today.
- One Caddy block for both sites in JOAA's template: couples the two repositories' releases.
