---
name: aws-roadmap-json
description: Builds the roadmap for one AWS certification in the AWS Roadmaps repository, as the fixed-shape JSON file the site draws as a tree (frontend/src/features/roadmaps/data/<exam-code>.json), strictly from AWS's official exam guide listed in certifications.json. Use it whenever someone asks to create, add, build, update or review a roadmap, learning path or study map for an AWS certification or exam code (SAA-C03, CLF-C02, SOA-C03, …) in this repo, or to move a roadmap to a new exam version.
---

# AWS certification roadmap → JSON

Output: `frontend/src/features/roadmaps/data/<id>.json` (`<id>` = exam code in lower case, e.g.
`saa-c03`), one line in `frontend/src/features/roadmaps/registry.ts`, and passing tests.

The site draws the file as a tree hanging from the certification badge: stages top to bottom in
learning order, each with its AWS services. A learner who follows it top to bottom must cover the
whole exam guide, never meet a service before what it depends on, and know why each service is there.

## Hard rules

1. **Source: the official exam guide only.** Find the certification in
   `frontend/src/features/roadmaps/data/certifications.json` and read its guide (`guideUrl`, or the PDF
   from `py -I scripts\fetch_exam_guides.py <CODE>` in `docs/syllabus/pdfs/`). Use AWS documentation for
   details. Never use exam dumps, practice-question sites, real exam questions or paid course material.
   If the guide is unreachable, stop and say so; do not write from memory.
2. **Domains are copied, not invented.** `domains` lists the guide's content domains in order as
   `d1`, `d2`, … with the guide's exact names and weights (they must total 100 and match
   `certifications.json`; `catalog.test.ts` checks this).
3. **Only in-scope services.** Every service must appear in the guide's in-scope services list or be
   named in a task statement. Leave out services the guide lists as out of scope.
4. **Match the existing file.** `dva-c03.json` is the reference for tone, length and structure. The
   schema is `frontend/src/features/roadmaps/schema.ts`; read it before writing.

## Steps

1. **Read the guide** end to end: target candidate, domains and weights, every task statement and
   skill, the in-scope and out-of-scope service lists.
2. **List the services** the guide covers, each with the domains whose task statements need it.
3. **Order them into 6–10 stages**, in learning order: identity and access first, then the building
   blocks, then what is built from them, then delivery, operations and optimisation. Each stage has an
   `id` (kebab-case), a `title` ("Foundations: identity and access") and a one-sentence `summary` that
   says what the stage unlocks.
4. **Write each service:**
   - `id`: kebab-case, reused from `dva-c03.json` when the service is the same (labs are keyed by it).
   - `name`: the AWS name ("Amazon S3", "AWS IAM").
   - `category`: a key of `categories` (reuse the AWS category names and colors from `dva-c03.json`).
   - `icon`: the file name in `frontend/public/aws-icons/` without `.svg` (reuse existing ones).
   - `domains`: the `d<n>` ids that test it.
   - `why`: one sentence on why **this exam** tests it, not a product description.
   - `topics`: 2–6 short items to learn, taken from the guide's skills.
   A service belongs to one stage only.
5. **Fill the header:** `id`, `code`, `name` (exactly as in `certifications.json`), `level`, a
   two-sentence `summary`, `examGuideUrl` (the `guideUrl`), `badge` (from `certifications.json`), and
   `theme` with two `#RRGGBB` colors sampled from the badge PNG (`color` = face, `accent` = rim). Add
   `exam` (`questions`, `scoredQuestions`, `passingScore`) only if the guide states them.
6. **Register** the file in `registry.ts` (import plus one entry in `ROADMAP_FILES`).
7. **Icons:** list services whose `icon` has no file in `frontend/public/aws-icons/`. Tell the user to
   run `python -I scripts\import_aws_icons.py <AWS Architecture Icons toolkit .zip>`; if the deck spells a
   service differently, add it to `data/icon-labels.json`.
8. **Check:** in `frontend/`, run `npx vitest run src/features/roadmaps` and fix every failure. Then
   cover the guide once more: every task statement should map to at least one service.

## Report back

Say which guide version you used (URL), the stage list with service counts, any in-scope service you
left out and why, missing icons, and the test result.
