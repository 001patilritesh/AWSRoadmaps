# 0011. Learning progress lives in the roadmaps service

- **Status:** Accepted (2026-12-19)
- **Date:** 2026-12-19

## Context

Users want to mark each service of a roadmap as explored, see how far they are through each
stage and the whole roadmap, be celebrated when they finish, and see a GitHub-style calendar of
their activity. That is per-user data that must survive devices and sessions, so it needs a
backend. The architecture already planned a roadmaps service (port 8103) owning "each user's
progress" in its own database.

## Decision

1. Create `services/roadmaps/` from the template (token checking copied from AutoJobApplyer's
   `services/jobs/`), with its own `roadmaps` database and role, Alembic history and tests.
2. One table, `explored_services` (`owner_id`, `roadmap_id`, `service_id`, `explored_at`),
   unique per owner, roadmap and service. Marking is an idempotent `PUT` (an
   `INSERT ... ON CONFLICT DO NOTHING`, so it keeps the first date); unmarking is an idempotent
   `DELETE` that removes the row.
3. API, all behind `CurrentPrincipal` and scoped to the caller in the query itself:
   - `GET /api/v1/progress`: explored count and last date per roadmap (the roadmap list).
   - `GET /api/v1/progress/{roadmap_id}`: the explored services of one roadmap.
   - `PUT` / `DELETE /api/v1/progress/{roadmap_id}/services/{service_id}`.
   - `GET /api/v1/activity?tz=&start=&end=`: services explored per day, counted in the caller's
     IANA time zone (default: the last 365 days, at most 371).
4. Roadmap and service ids are only checked for shape (`^[a-z0-9-]+$`, at most 64): the catalog
   is still the frontend's JSON (ADR 0008). The frontend ignores ids it does not know.
5. The frontend works out stage and roadmap progress and what counts as a milestone itself
   (`features/roadmaps/progress.ts`), and the calendar grid and streaks
   (`features/activity/calendar.ts`). Finishing a stage bursts confetti in the badge's colors;
   finishing the roadmap opens a celebration dialog. Nothing moves for reduced motion.

## Consequences

- The calendar counts the services that are explored now: unmarking one removes it from its day.
  A separate event log would be needed to keep that history.
- Until the catalog moves to this service, it cannot reject ids that are not in any roadmap.
- Local setup has one more database: run `db\setup_db.ps1` once.

## Alternatives considered

- Storing progress in the browser (localStorage): lost across devices and not tied to the account.
- Putting progress in the auth service: it would own data outside its responsibility (users and
  sessions), against the one-capability-per-service rule.
- An event table for every mark and unmark: more history than the calendar needs today.
