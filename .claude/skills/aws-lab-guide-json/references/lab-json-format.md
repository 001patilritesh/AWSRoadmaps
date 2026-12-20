# Lab JSON format

One file per service: `frontend/src/features/roadmaps/labs/<service-id>.json`. The zod schema in
`frontend/src/features/roadmaps/labs/schema.ts` is authoritative (unknown keys are rejected); this page
explains it. `labs/vpc.json` is a complete example.

## Inline text

Every string is plain text with two inline marks, nothing else (no Markdown headings, lists or links):

- `**Create VPC**` — bold, for console buttons, menus, tabs and field names.
- `` `10.0.0.0/16` `` — code, for values to type, resource names, IDs and ARNs.

## Top level (in this order)

| Key | Type | Notes |
|---|---|---|
| `service` | string | The service `id` in the roadmap, same as the file name |
| `title` | string | `"Amazon VPC — Two-tier network for a web app"` |
| `level` | `"beginner" \| "intermediate" \| "advanced"` | default `intermediate` |
| `durationMinutes` | integer | e.g. `75` |
| `estimatedCost` | string | e.g. `"Under $0.05 if you clean up the same day"` |
| `region` | string | `"us-east-1"` |
| `overview` | object | `build` (2–3 sentences, business terms), `learn` (4–6 strings), `services` ([{`name`, `role`}]) |
| `architecture` | object | `image` ({`src`, `alt`}), `nodes` ([{`id`, `label`, `icon`?, `diagramIcon`?, `group`?}]), `flow` ([{`from`, `to`, `label`, `kind`?}]) |
| `prerequisites` | string[] | account, region selection, the `lab-<service>` names, notes file, cost reminder |
| `tasks` | Task[] | the lab itself, in dependency order |
| `troubleshooting` | [{`symptom`, `cause`, `fix`}] | |
| `cleanup` | Step[] | reverse creation order |
| `cost` | [{`service`, `usage`, `freeTier` (boolean), `cost`}] | |
| `quiz` | [{`question`, `answer`}] | 3–5 |
| `extensions` | string[] | 3 |

`architecture.flow[].from` / `to` must be node ids. `kind` is `data` (default), `failure` or `logs`.
`icon` is a file name without `.svg` in `frontend/public/aws-icons/`; `diagramIcon` a `diagrams` class
(`aws.network.Nacl`); `group` the boxes around the node, outermost first. `image.src` is
`/labs/<service>/architecture.png`, drawn by `scripts/draw_lab_diagram.py`; `image.alt` says in one
sentence what the diagram shows.

## Task

```json
{
  "id": "create-vpc",
  "title": "Create the VPC",
  "goal": "One line.",
  "why": "1–2 sentences on the concept.",
  "steps": [Step, ...],
  "verify": "Where to look in the console and what you should see."
}
```

Task ids are lower-case words with dashes and unique within the lab.

## Step

```json
{
  "text": "Choose **Your VPCs** → **Create VPC** and enter these values.",
  "fields": [{ "field": "Name tag", "value": "lab-vpc" }],
  "code": { "language": "json", "title": "Trust policy", "content": "{\n  \"Version\": \"2012-10-17\"\n}" },
  "callout": { "kind": "note", "text": "**VPC ID** — shown in the green banner, e.g. `vpc-0abc…`." }
}
```

Only `text` is required. `code.language`: `json`, `python`, `javascript`, `bash`, `yaml`, `sql` or `text`.
`callout.kind`: `note` (📝 note this down), `tip` (💡) or `warning` (⚠️ cost / gotcha). `fields[].value`
is shown as code; don't wrap it in backticks.
