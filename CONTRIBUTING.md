# Contributing to AWS Roadmaps

Thank you for helping people get AWS certified. This guide covers the three ways to contribute and the
rules every contribution follows. By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

- [The golden rule: the official exam guide only](#the-golden-rule-the-official-exam-guide-only)
- [Build a roadmap](#build-a-roadmap)
- [Write a lab guide](#write-a-lab-guide)
- [Improve the code](#improve-the-code)
- [Pull requests](#pull-requests)

## The golden rule: the official exam guide only

Every roadmap and lab is built from **AWS's official exam guide** for that certification, and from the
AWS documentation it links to. Nothing else.

- The guides are listed, with their content domains and weights, in
  [docs/syllabus/README.md](docs/syllabus/README.md). The machine-readable list is
  [`frontend/src/features/roadmaps/data/certifications.json`](frontend/src/features/roadmaps/data/certifications.json).
- Download every guide as a PDF in one go (they are not committed, as AWS owns them):
  ```powershell
  py -I scripts\fetch_exam_guides.py
  ```
  They land in `docs/syllabus/pdfs/`, which git ignores.
- A roadmap uses the guide's domains with **the same names and weights**, and only services the guide
  lists as in scope. Tests check the weights against `certifications.json`.
- **Never** add real exam questions, "dumps" or anything copied from paid courses. Sharing exam content
  breaks the AWS Certification Agreement, and such pull requests are closed.
- When AWS publishes a new version of an exam (for example SAA-C03 → SAA-C04), update
  `certifications.json` first, in its own pull request.

## Build a roadmap

Twelve certifications still need a roadmap. They are marked **Wanted: contributors** on the site and in
the [README](README.md#certifications).

1. **Claim it.** Open a [new roadmap issue](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml)
   (or comment on the existing one) so two people don't build the same map.
2. **Read the exam guide** end to end: domains, task statements and the in-scope services appendix.
3. **Write `frontend/src/features/roadmaps/data/<id>.json`**, where `<id>` is the exam code in lower case
   (`saa-c03`). The shape is defined in
   [`schema.ts`](frontend/src/features/roadmaps/schema.ts); [`dva-c03.json`](frontend/src/features/roadmaps/data/dva-c03.json)
   is the worked example.
   - `domains`: copied from the guide (`d1`, `d2`, … with name and weight).
   - `stages`: 6 to 10 stages in **learning order**: each builds on the ones before it.
   - each service: `why` (one sentence on why *this exam* tests it), `topics` (what to learn), and
     `domains` (which exam domains test it).
   - `badge`: the file already in `frontend/public/cert-badges/` (named in `certifications.json`).
   - `theme`: two colors sampled from the badge (`color` = face, `accent` = rim).
4. **Register it** in [`registry.ts`](frontend/src/features/roadmaps/registry.ts) (one line).
5. **Icons.** If a service has no icon in `frontend/public/aws-icons/`, run
   `python -I scripts\import_aws_icons.py <AWS Architecture Icons toolkit .zip>` (download the toolkit
   from [AWS](https://aws.amazon.com/architecture/icons/)). A missing icon shows initials, which is fine
   for a first pull request.
6. **Check it**: `npx vitest run src/features/roadmaps` inside `frontend/`, then open
   `http://localhost:3100/roadmaps/<id>` and read the map top to bottom.

The `aws-roadmap-json` skill (below) walks an AI assistant through the same steps.

## Write a lab guide

A lab is a click-by-click exercise in the AWS **console** for one service, saved as
`frontend/src/features/roadmaps/labs/<service-id>.json` and shown in the drawer that opens when the
service is clicked. Every lab has the same shape: goal, architecture diagram, prerequisites, exact steps
with field values, verify, break it on purpose, troubleshooting and cleanup.

Write labs with the **`aws-lab-guide-json` skill** so they stay consistent. In Claude Code:

```text
/plugin marketplace add 001patilritesh/AWSRoadmaps
/plugin install aws-roadmaps@aws-roadmaps
```

Then ask, for example, *"write the lab JSON for the `cognito` service"*. In a clone of this repository
the skills also load from `.claude/skills/` without installing anything.

Then:

1. Draw the diagram: `scripts\draw_lab_diagram.py` (Graphviz and the `diagrams` package).
2. Register the lab in [`labs/registry.ts`](frontend/src/features/roadmaps/labs/registry.ts).
3. Run `npx vitest run src/features/roadmaps/labs` inside `frontend/`.
4. **Do the lab yourself in a real AWS account**, start to finish, including cleanup. Say in the pull
   request that you did, and roughly what it cost.

## Improve the code

Look for issues labelled
[`good first issue`](https://github.com/001patilritesh/AWSRoadmaps/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)
or [`help wanted`](https://github.com/001patilritesh/AWSRoadmaps/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22).

Set up the project as in the [README](README.md#run-it-locally), then read, in order:

1. [docs/architecture.md](docs/architecture.md): microservices, the `router → service → repository`
   layers, the frontend feature folders.
2. [docs/code-quality.md](docs/code-quality.md): naming, typing, testing, tooling.
3. [docs/adr/](docs/adr/README.md): why things are the way they are. Changing a convention means
   updating the doc **and** adding an ADR.

Rules that reviews check:

- Every behaviour change ships with tests; a bug fix starts with a failing test.
- Schema changes only through Alembic migrations.
- No business logic in routers or React components; all HTTP goes through `frontend/src/lib/http.ts`.
- No secrets in code, fixtures, logs or commits (`.env` and `services/auth/keys/` are git-ignored).

## Pull requests

1. Fork the repository and create a branch: `feat/<short-desc>`, `fix/…`, `docs/…`, `content/…`.
2. Commit with [Conventional Commits](https://www.conventionalcommits.org/): `feat(roadmaps): add SAA-C03 roadmap`,
   `fix(frontend): …`. The scope is the service, app or `content`.
3. Run every check before you push:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\check.ps1
   ```
   CI runs the same checks on every pull request.
4. Keep pull requests small (one roadmap, one lab or one fix) and fill in the template.
5. A maintainer reviews within a week. Pull requests are squash-merged into `main`.

By contributing, you agree that your contribution is licensed under the [MIT License](LICENSE).
