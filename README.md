<div align="center">

<img src="frontend/public/cert-badges/dva-c03.png" alt="" width="96" />

# AWS Roadmaps

**Free, open-source, step-by-step roadmaps to every AWS certification.**

Follow each exam's official guide service by service, practise in the AWS console with guided labs,
and track your progress until exam day.

[![CI](https://github.com/001patilritesh/AWSRoadmaps/actions/workflows/ci.yml/badge.svg)](https://github.com/001patilritesh/AWSRoadmaps/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Roadmaps ready](https://img.shields.io/badge/roadmaps-1%20of%2013-blue.svg)](#certifications)

[Contribute](CONTRIBUTING.md) · [Report a bug](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=bug-report.yml) · [Request a roadmap](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml)

</div>

---

## What it is

Preparing for an AWS certification usually means piecing together the exam guide, a dozen blog posts
and a video course. AWS Roadmaps turns each **official exam guide** into one map:

- **A roadmap per certification**: a tree hanging from the certification badge, with stages in learning
  order and every in-scope AWS service, why it matters for that exam, and which exam domains test it.
- **Hands-on console labs**: click a service to open a click-by-click lab with exact field values,
  IAM policies, code to paste, a check that it works, and cleanup.
- **Progress you keep**: mark services as explored, see each stage fill up, keep a daily streak on
  the activity calendar, and highlight or annotate your own copy of every lab.
- **Only the official syllabus**: domains, weights and services come from AWS's exam guides, never
  from exam dumps.

## Certifications

Every current AWS certification ([source: AWS exam guides](https://docs.aws.amazon.com/aws-certification/latest/examguides/exam-guides.html)).
**One roadmap is ready; twelve are looking for contributors.** Pick one!

| | Exam | Certification | Level | Roadmap |
|-|------|---------------|-------|---------|
| <img src="frontend/public/cert-badges/clf-c02.png" alt="" width="36" /> | CLF-C02 | Cloud Practitioner | Foundational | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20CLF-C02) |
| <img src="frontend/public/cert-badges/aif-c01.png" alt="" width="36" /> | AIF-C01 | AI Practitioner | Foundational | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20AIF-C01) |
| <img src="frontend/public/cert-badges/saa-c03.png" alt="" width="36" /> | SAA-C03 | Solutions Architect - Associate | Associate | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20SAA-C03) |
| <img src="frontend/public/cert-badges/dva-c03.png" alt="" width="36" /> | DVA-C03 | Developer - Associate | Associate | ✅ ready, with labs |
| <img src="frontend/public/cert-badges/soa-c03.png" alt="" width="36" /> | SOA-C03 | CloudOps Engineer - Associate | Associate | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20SOA-C03) |
| <img src="frontend/public/cert-badges/dea-c01.png" alt="" width="36" /> | DEA-C01 | Data Engineer - Associate | Associate | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20DEA-C01) |
| <img src="frontend/public/cert-badges/mla-c02.png" alt="" width="36" /> | MLA-C02 | Machine Learning Engineer - Associate | Associate | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20MLA-C02) |
| <img src="frontend/public/cert-badges/sap-c03.png" alt="" width="36" /> | SAP-C03 | Solutions Architect - Professional | Professional | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20SAP-C03) |
| <img src="frontend/public/cert-badges/dop-c02.png" alt="" width="36" /> | DOP-C02 | DevOps Engineer - Professional | Professional | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20DOP-C02) |
| <img src="frontend/public/cert-badges/aip-c01.png" alt="" width="36" /> | AIP-C01 | Generative AI Developer - Professional | Professional | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20AIP-C01) |
| <img src="frontend/public/cert-badges/scs-c03.png" alt="" width="36" /> | SCS-C03 | Security - Specialty | Specialty | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20SCS-C03) |
| <img src="frontend/public/cert-badges/ans-c01.png" alt="" width="36" /> | ANS-C01 | Advanced Networking - Specialty (retires 31 Dec 2026) | Specialty | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20ANS-C01) |
| <img src="frontend/public/cert-badges/aib-c01.png" alt="" width="36" /> | AIB-C01 | AI Business Strategist (beta) | Business | 🙋 [wanted](https://github.com/001patilritesh/AWSRoadmaps/issues/new?template=new-roadmap.yml&title=Roadmap:%20AIB-C01) |

The exam guide for each one, with its domains and weights, is listed in
[docs/syllabus/README.md](docs/syllabus/README.md). **Roadmaps and labs are built from those guides only.**

## Contributing

Contributions of every size are welcome: a new roadmap, a lab guide, a typo, a bug fix.
Start with **[CONTRIBUTING.md](CONTRIBUTING.md)**.

The lab guides are written with a Claude Code skill so they all have the same shape. Install it from
this repository:

```text
/plugin marketplace add 001patilritesh/AWSRoadmaps
/plugin install aws-roadmaps@aws-roadmaps
```

It also loads automatically when you open a clone of this repository in Claude Code
(`.claude/skills/`).

## How it is built

| Part | Port | Tech | What it does |
|------|------|------|--------------|
| `frontend/` | 3100 | Next.js, TypeScript, Tailwind, shadcn/ui | UI and the only entry point for the browser (BFF); roadmap and lab JSON |
| `services/auth/` | 8101 | FastAPI, SQLAlchemy, PostgreSQL | Users, sessions, EdDSA JWTs, email verification, password reset |
| `services/email/` | 8102 | FastAPI | Sends account emails (printed to its log in development) |
| `services/roadmaps/` | 8103 | FastAPI, SQLAlchemy, PostgreSQL | Each user's progress, activity and lab notes |

Read [docs/architecture.md](docs/architecture.md), [docs/code-quality.md](docs/code-quality.md) and the
[architecture decision records](docs/adr/README.md) before changing code. [CLAUDE.md](CLAUDE.md) is the
short version for AI agents.

## Run it locally

You need Python 3.15, Node.js 20.9 or later and PostgreSQL 17. The scripts are PowerShell (Windows);
on macOS or Linux run the same commands by hand.

1. **Python services** (repeat for `email` and `roadmaps`):
   ```powershell
   cd services\auth; py -3.15 -m venv .venv; .venv\Scripts\pip install -r requirements-dev.txt; cd ..\..
   ```
2. **Settings**: copy each `services\<name>\.env.example` to `.env` and fill it in (auth's
   `EMAIL_SERVICE_API_KEY` must equal email's `INTERNAL_API_KEY`). Copy `frontend\.env.example` to
   `frontend\.env.local`.
3. **Signing key** (inside `services\auth`): `.venv\Scripts\python -m scripts.generate_signing_key`
4. **Databases** (asks for the `postgres` password):
   ```powershell
   powershell -ExecutionPolicy Bypass -File db\setup_db.ps1
   ```
5. **Frontend**: `npm install --prefix frontend`
6. **Start everything** and open http://localhost:3100:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1
   ```
   `-Status`, `-Stop` and `-Restart` do what they say. Verification codes appear in `.dev\logs\email.log`.

Before you open a pull request, run every check (lint, format, types, tests):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\check.ps1
```

## License

[MIT](LICENSE) for the code, roadmaps and lab guides. AWS icons, certification badges and exam guides
belong to Amazon Web Services: see [NOTICE.md](NOTICE.md).
**AWS Roadmaps is a community project, not affiliated with or endorsed by Amazon Web Services.**
