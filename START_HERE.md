# START HERE: how to use this pack with Claude Code

This pack contains every markdown file Claude Code needs to build **cxr-verify**: a working clinician dashboard plus the full backend, running on a mock model first and the real model later.

## 1. Contents
```
CLAUDE.md                     Claude Code reads this first (rules, stack, commands)
README.md                     Project overview and quick start
START_HERE.md                 This file
.claude/settings.json         Deny rules so Claude Code cannot read data/secrets
.claude/commands/             /plan  /endpoint  /screen  /review
.gitignore  infra/.env.example
docs/PRD.md                   What and why: personas, requirements
docs/BACKLOG.md               29 stories, 3 releases, 12 sprints (matches your review documents)
docs/BUILD_PLAN.md            Phases 0-10 and copy-paste prompts (product + ML)
docs/ARCHITECTURE.md          System design and flows
docs/BACKEND.md               API structure, auth, jobs, versioning, PDF
docs/API.md                   Endpoint contract
docs/DATA_MODEL.md            Tables and relations
docs/FRONTEND_DESIGN.md       Design system and every screen
docs/MOCKUP.md + docs/mockup/ Visual reference for the dashboard
docs/ML_INTEGRATION.md        ModelProvider contract, mock provider, thresholds
docs/DATASETS.md              Where to download data, access steps, data-use rules
docs/MODEL_TRAINING.md        Training and ablation plan
docs/SECURITY_PRIVACY.md      Security and data handling
docs/TESTING.md               Test strategy and CI
docs/MODEL_CARD.md            Intended use, limits, results table
docs/DEMO_SCRIPT.md           Demo flow and review Q&A
ml/README.md  ml/results/ablation.json
```

## 2. Before you start (30 minutes)
1. Install: Git, Docker Desktop, Node 20+, pnpm, Python 3.12, uv, and Claude Code.
2. Create a GitHub repo (`cxr-verify`), add your teammate, clone it.
3. Unzip this pack into the repo root (so `CLAUDE.md` is at the top). Commit it.
4. Copy `infra/.env.example` to `infra/.env`; set a long random `JWT_SECRET`. Never commit `.env`.
5. Fill your names and your guide's name in `README.md`.
6. **Start PhysioNet credentialing today, both of you** (see `docs/DATASETS.md`). It takes days.

## 3. Build order
Open Claude Code in the repo root, then paste the prompts from `docs/BUILD_PLAN.md` **in order**:
- **Prompt 0** (read everything and summarise; no code yet)
- **Prompts 1-5**: scaffold, backend core, studies and jobs, reports and evidence, analytics
- **Prompts 6-10**: design system, worklist, viewer, review panel, dashboard/insights/admin
- **Prompt 11**: polish, accessibility, end-to-end tests
- **ML-A to ML-F** (in parallel, by the person doing the model): data, classifier, verification, retrieval, evaluation, export
- **Prompt 12**: switch to the real model

Two people: one takes backend + ML, the other frontend. Agree on `docs/API.md` first.

## 4. Habits that make Claude Code work well
- One phase per session; run `/clear` between phases; commit after each green test run.
- Use plan mode or `/plan` before big tasks; review the plan before it codes.
- Say the backlog id in every prompt (`PB-11`). Keep `docs/` updated when a contract changes.
- Ask it to run lint, typecheck and tests every time, and to show failures honestly.
- Use `/review` before each merge.

## 5. Hard rules (also in CLAUDE.md)
- **Never let Claude Code read MIMIC or other credentialed data.** Datasets live outside the repo (`DATA_ROOT`). Claude writes code against synthetic fixtures; you run training locally and paste back only aggregate metrics.
- No real patient data anywhere. Demo uses IU X-ray and synthetic text.
- The system is decision support only; a doctor approves every report.

## 6. Definition of "working" (demo checklist)
`make dev && make seed` starts everything; doctor logs in; uploads an X-ray; watches live progress; reviews findings with heatmap and evidence; edits; approves; exports PDF; admin sees the audit log; dashboard and Model Insights show data. The full list is in `docs/TESTING.md`.

## 7. What to submit to your guide
`docs/BACKLOG.md` (backlog, releases, sprint plan), `docs/PRD.md`, `docs/ARCHITECTURE.md`, the mockup link in `docs/MOCKUP.md`, and the Word/PowerPoint files from earlier.
