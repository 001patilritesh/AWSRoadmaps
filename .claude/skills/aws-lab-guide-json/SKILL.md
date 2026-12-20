---
name: aws-lab-guide-json
description: Generates a click-by-click, console-only hands-on AWS lab guide for one roadmap service and writes it as a fixed-shape JSON file that the AWS Roadmaps site shows in the service drawer (frontend/src/features/roadmaps/labs/<service-id>.json). Same lab rules as aws-lab-guide-generator (exact field values, IAM policy JSON, code to paste, verify steps, break-it-on-purpose, troubleshooting, cleanup, ~10 pages), but the output is JSON validated by a zod schema, not a document. Use it whenever the user asks for a lab, practical, hands-on guide or "lab JSON" for a service on a roadmap in this repo, or to attach a lab to a service in the drawer.
---

# AWS Lab Guide → JSON (Console edition)

A copy of the `aws-lab-guide-generator` skill whose output is **one JSON file per service** instead of a
document. The site renders it in the drawer that opens when a service is clicked on a roadmap.

Input: a service from a roadmap file (`frontend/src/features/roadmaps/data/<roadmap>.json`), e.g. `vpc`.
Output: `frontend/src/features/roadmaps/labs/<service-id>.json`, registered in
`frontend/src/features/roadmaps/labs/registry.ts`, passing the lab tests.

The learner must be able to **follow it blindly in the AWS Management Console, top to bottom, and end up
with a working, verified, then cleaned-up solution**. They should never have to guess a value, a menu or a button.

## Three hard constraints

1. **Console only — no CLI.** Every step is an instruction in the AWS web console. No AWS CLI, CloudShell,
   SDK scripts or IaC templates. Code still appears, but only as content the learner **pastes into a console
   field or editor** (Lambda code editor, IAM JSON policy editor, Step Functions code view, EC2 user data, test
   event JSON…).
2. **Length: target ~5,000 words, never more than ~7,500** (10 pages, 15 at most), counting code.
3. **Generate fast.** Don't ask questions unless the service name is ambiguous. At most 1–2 quick web
   searches for things likely to have changed (current console flow, latest Lambda runtime). Write the
   JSON in one pass, then validate.

## Steps

1. Read the service's entry in the roadmap file (`name`, `why`, `topics`): the lab must exercise those topics.
2. Read `references/lab-json-format.md` (the fixed JSON shape and the inline-text rules). The schema in
   `frontend/src/features/roadmaps/labs/schema.ts` is authoritative; `labs/vpc.json` is a complete example.
   Use `references/integration-map.md` only if the usual companion services aren't obvious.
3. Write `labs/<service-id>.json`. The file name and its `service` field are the service's `id` in the roadmap.
4. Register it in `labs/registry.ts` (one line in `LAB_LOADERS`).
5. Draw the architecture diagram (a real PNG with the official AWS icons), from the repo root:
   `.dev\venv-diagrams\Scripts\python.exe -I scripts\draw_lab_diagram.py frontend\src\features\roadmaps\labs\<service-id>.json`
   It writes `frontend/public/labs/<service-id>/architecture.png`; set `architecture.image.src` to
   `/labs/<service-id>/architecture.png`. Look at the PNG once and fix only overlapping labels or an
   unreadable flow. (First time: `py -3.15 -m venv .dev\venv-diagrams`, then
   `.dev\venv-diagrams\Scripts\python.exe -m pip install diagrams`; Graphviz: `scoop install graphviz`.)
6. Validate, from `frontend/`: `npx vitest run src/features/roadmaps/labs`. Fix every reported issue.
   Then run `npx prettier --write src/features/roadmaps/labs/<service-id>.json`.

## Defaults

| Input | Default |
|---|---|
| Level | `intermediate` (beginner-friendly explanations, real-world architecture) |
| Region | `us-east-1` — the first prerequisite tells the learner to select it in the region selector |
| Runtime | Latest supported Python for Lambda |
| Duration | 60–90 minutes |
| Naming | Complete, fixed names that start with `lab-<service>`, e.g. `lab-vpc`, `lab-vpc-igw`, `lab-vpc-web-sg`. No placeholders like `<initials>` or `<your-name>`: the learner types every name exactly as written |

## Designing the scenario

Pick **2–4 companion services** commonly used with the target. Build a small, believable business scenario
that needs them, and cover the target's 5–8 must-know features (the rest go in `extensions`).

Keep cost near zero: free tier, on-demand, serverless. Avoid NAT gateways, interface endpoints, provisioned
capacity, large instances and anything billed by the hour unless the service requires it; if it does,
say so in a `warning` callout and in `cost` (and in `estimatedCost`).

## Architecture diagram

`architecture.nodes` and `architecture.flow` describe the diagram; `scripts/draw_lab_diagram.py` draws it
as a PNG with the Python `diagrams` library (official AWS icons), and the drawer shows that image above
the numbered hops.

- 4–9 nodes: the target, its companions, the learner/entry point and the failure path. Leave IAM out
  unless it's the subject. Use the same resource names as the tasks.
- `icon`: a file name (without `.svg`) in `frontend/public/aws-icons/`. `diagramIcon`: the `diagrams`
  class to draw when the default for `icon` isn't specific enough, e.g. `aws.network.InternetGateway`,
  `aws.network.Nacl`, `aws.network.Endpoint`, `aws.network.RouteTable`, `aws.network.VPCFlowLogs`,
  `aws.management.CloudwatchLogs`; the learner is `onprem.client.User`. List a module's classes with
  `python -c "import diagrams.aws.network as m; print(dir(m))"`.
- `group`: the boxes around a node, outermost first, e.g. `["AWS Cloud — us-east-1", "VPC (10.0.0.0/16)",
  "Public subnet 10.0.1.0/24"]`. Nodes outside AWS have none.
- `flow` lists the hops in data-flow order (they are numbered); `label` is the action (`HTTP GET`,
  `PutItem`, `Publish`). `kind`: `data` (default), `failure` (red, dashed), `logs` (gray, dotted).

## Rules every lab must meet

- No CLI, CloudShell or SDK commands anywhere.
- Every step gives console path → action → exact values. Three or more values go in the step's `fields`
  table. Fields to leave alone: end the step with "Leave all other settings as default".
- Every resource name is complete and fixed (`lab-vpc-flowlogs-role`), never a placeholder the learner
  must fill in. Only names AWS requires to be globally unique (S3 buckets) get a suffix, and the step says
  so: "`lab-s3-uploads-` followed by your AWS account ID", noted with a `note` callout.
- Every value needed later (ARNs, IDs, URLs, names) gets a `note` callout on the step where it appears
  ("**VPC ID** — shown in the green banner, e.g. `vpc-0abc…`"), and later steps refer to it by that name.
- Every `code` block is complete and valid: JSON without comments or trailing commas; placeholders look like
  `REPLACE_WITH_TABLE_ARN` and the step text says which noted value to paste.
- IAM roles are created in the console with the trusted service named and either a specific AWS managed
  policy or a pasted least-privilege JSON policy. Mention that a new role can take ~10 seconds to be usable.
- Tasks are in dependency order (table/queue before role, role before function…).
- Every task has a `verify`: where to look in the console and what the learner should see.
- One task is **"break it on purpose"**: force a failure and watch Retry/Catch, a DLQ, an alarm or the logs react.
- `troubleshooting` covers wrong region, IAM role not usable yet, missing permission, invalid pasted JSON,
  plus 2–3 errors specific to the target service.
- `cleanup` deletes every resource in reverse order, including CloudWatch log groups and IAM roles/policies,
  empties S3 buckets first, and ends with "search for `lab-<service>` in each service".
- `quiz`: 3–5 questions with answers. `extensions`: 3 short challenges.

## Staying within budget

If it's running long, cut in this order: shorten quiz/extensions → use `fields` tables → "Leave all other
settings as default" → merge small tasks → shorten code and sample payloads → drop to 2 companions. Never
cut region selection, IAM permissions, notes, verify steps or cleanup.

## In the site

Learners see the lab in the service drawer and can highlight, edit and add images to their own copy,
saved to their account (ADR 0012). Write the guide as the clean original; don't add placeholders for notes.

## Style

- `goal`: one line. `why`: 1–2 sentences on the concept the task teaches.
- Step text reads like `In the console search bar, type **VPC** and open it.` / `Choose **Your VPCs** →
  **Create VPC**.` Bold (`**…**`) every button, menu and tab name as it appears in the console; put values,
  names and CIDRs in backticks. If a label may have changed, add its purpose ("**Create VPC**, the orange
  button at the top right").
- Explain concepts briefly where they're used.
- No screenshots or image placeholders; describe in words what the learner should see.
