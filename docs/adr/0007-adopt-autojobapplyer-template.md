# 0007. Start from the AutoJobApplyer template, on its own ports

- **Status:** Accepted (2026-12-18)
- **Date:** 2026-12-18

## Context

AWS Roadmaps needs complete user accounts before any roadmap content. The owner's AutoJobApplyer
project already has a tested auth service (JWT, sessions, one-time codes), an email service, a
Next.js BFF with every account page, and the scripts that check and run it all.

## Decision

1. Copy that project's `services/auth`, `services/email`, `frontend`, scripts and conventions, and
   remove everything about jobs (job search, companies, indexer, resume, hasher, applier,
   notifications, AI model choice). The auth migrations keep the three original user, session and
   one-time-code revisions; nothing else.
2. Rename the product: JWT audience `awsroadmaps-api`, cookies `awr_*`, databases `roadmaps_*`.
3. Use ports 3100 (frontend), 8101 (auth), 8102 (email), 8103 (roadmaps, next phase), so both
   projects can run on one machine at once.
4. Roadmap content and each user's progress will live in a new `services/roadmaps` with its own
   database; the auth service stays about accounts only.

## Consequences

- The two projects share no code at runtime; a fix in one must be copied to the other by hand.
- The copied ADRs were renumbered (0001-0007) and edited to describe only this project.
