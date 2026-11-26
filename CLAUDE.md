# CLAUDE.md

Guidance for Claude Code when working in this repository. Read this file first, then the doc that matches your task (index at the bottom).

## What this project is

**cxr-verify** is a clinician-facing web application (SRMIST B.Tech final year product project). A radiologist uploads a chest X-ray and gets a draft report. The draft is grounded in similar past cases, and every finding is checked against the image and marked `supported`, `uncertain` or `removed`, with a heatmap and similar cases as evidence. The radiologist edits and approves the report. Every change is audited.

The **web dashboard is the main deliverable** and the **backend must be complete enough that the dashboard is fully usable** on its own. The ML model is developed in parallel; until it is ready the app runs on a **mock inference provider** (see `docs/ML_INTEGRATION.md`). Never block UI or API work on the model.

## Stack

| Layer | Choice |
|---|---|
| Web | Next.js 15 (App Router), TypeScript strict, Tailwind CSS, shadcn/ui, TanStack Query, Zustand (viewer state), React Hook Form + Zod, Recharts, TipTap (report editor), lucide-react |
| API | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 (async) + Alembic, PostgreSQL 16 |
| Jobs | Celery + Redis (inference runs in a worker, never in a request handler) |
| Storage | `StorageBackend` interface; local volume now, S3/MinIO later |
| Auth | JWT access token (15 min) + rotating refresh token in httpOnly cookie, argon2 password hashing |
| Realtime | Server-Sent Events for job status |
| PDF | WeasyPrint (HTML template to PDF) |
| Tooling | uv (Python), pnpm (web), ruff, mypy, pytest, Vitest, Playwright, Docker Compose |

## Repository layout

```text
apps/api/        FastAPI app (see docs/BACKEND.md)
apps/web/        Next.js dashboard (see docs/FRONTEND_DESIGN.md)
ml/              Research code: training, evaluation, real ModelProvider (synthetic fixtures only in the repo)
infra/           docker-compose.yml, env examples
scripts/         seed data, type generation
docs/            All specs (source of truth)
data/            gitignored: datasets, uploads, model weights
```

## Commands (create these in Phase 0 of docs/BUILD_PLAN.md if missing)

```bash
make dev            # docker compose: db, redis, api, worker, web
make test           # api + web unit tests
make seed           # demo users + sample studies (mock provider)
cd apps/api && uv run uvicorn app.main:app --reload
cd apps/api && uv run pytest -q
cd apps/api && uv run ruff check . && uv run mypy app
cd apps/api && uv run alembic upgrade head
cd apps/web && pnpm dev
cd apps/web && pnpm lint && pnpm typecheck && pnpm test
cd apps/web && pnpm test:e2e
cd apps/web && pnpm gen:api     # regenerate TS types from the API OpenAPI schema
```

## Hard rules (do not break these)

1. **Decision support only.** The UI always shows the decision-support notice. A report can only be approved by an explicit clinician action. Never auto-approve.
2. **No real patient data.** Use only de-identified public datasets. Never commit anything under `data/`, model weights, or `.env`. Strip metadata from uploads.
3. **RBAC is enforced on the server** for every route. Frontend gating is only for UX.
4. **Every state-changing action writes an audit event** (who, what, when, before/after summary).
5. **Never convey status by colour alone.** Always pair colour with an icon and a text label (WCAG 2.1 AA).
6. **All inference goes through `ModelProvider`.** Default provider is `mock`. Do not call model code from routers.
7. **The API contract is the source of truth** (`docs/API.md` + generated OpenAPI). Do not hand-write duplicate API types in the web app; run `pnpm gen:api`.
8. **Heavy work is never in a request handler.** Use the Celery worker.
9. **MIMIC and other credentialed data are off-limits to you.** Do not read, open, print or summarise anything under `$DATA_ROOT`, `data/`, MIMIC images/reports/labels, FAISS indexes built from them, or logs that may contain report text. PhysioNet's data use agreement forbids sending that data to third-party services, and you are one. Write ML code and tests against synthetic fixtures; the humans run training locally and share only aggregate metrics. See `docs/DATASETS.md`.

## Conventions

- Python: full type hints, Pydantic v2 schemas, thin routers, logic in `services/`, DB access only in services/repositories. Async everywhere in the API.
- Errors: `{"error": {"code": "STRING_CODE", "message": "...", "details": {}}}` with correct HTTP status.
- IDs are UUIDs, timestamps are UTC ISO 8601, API paths are under `/api/v1`.
- TypeScript: strict, no `any`, server components by default, client components only for interactivity (viewer, editor, charts).
- Commits and branches reference the backlog id, for example `PB-11: add heatmap overlay to viewer`.
- Add or update tests with every feature. Update the relevant doc when a contract changes.

## Context and Session Management

### `/context` — Monitor context usage

- Use `/context` to inspect the current context-window usage.
- Pay attention to MCP tools, system tools, system prompt, messages, skills and memory files.
- Check context usage before starting large development tasks and after substantial work.
- Do not attempt to reduce context usage by removing essential project instructions or required tools.

### `/compact` — Compact the current session

Use `/compact` when:
- The current conversation has accumulated substantial discussion or implementation history.
- You want to continue the same development task without carrying the entire conversation.
- Context usage is approaching the available limit.

Before compacting:
- Preserve completed work, important technical decisions, modified files, test results, unresolved errors and next steps.
- Ensure important project information is also recorded in `PROJECT_STATUS.md`.
- Do not rely exclusively on the compacted conversation summary for persistent project knowledge.

After compacting:
- Continue the current task using the summarized context.
- Inspect relevant files if any implementation detail is unclear.

### `/clear` — Start a fresh session

Use `/clear` when:
- Moving to a different development phase.
- Starting an unrelated feature or task.
- The existing conversation contains substantial history that is no longer needed.

Before clearing:
1. Review the changes made during the session.
2. Update `PROJECT_STATUS.md`.
3. Record completed tasks, modified files, architectural decisions, test results, known issues and pending work.
4. Identify the next recommended development task.

After clearing:
1. Read `CLAUDE.md`.
2. Read `PROJECT_STATUS.md` if it exists.
3. Read only the documentation relevant to the new task.
4. Inspect only the source files needed for the requested work.

**Important:** `/clear` clears conversation context, not repository files. Never assume previous conversation history will remain available.

### Context efficiency rules

- Do not recursively read every Markdown file at the beginning of every session.
- Do not repeatedly reread documentation already reviewed and summarized.
- Use the Doc index below to identify the specific documentation needed for each task.
- Search for specific functions, classes, routes or components instead of printing entire source files.
- Avoid loading datasets, model weights, generated files, build artifacts and large logs into conversation context.
- Never access restricted patient data or files covered by the data-use restrictions above.
- Do not repeat completed project analysis unless the task requires it.
- Keep explanations, progress reports and implementation summaries concise.
- Prefer targeted file inspection and incremental implementation.

### PROJECT_STATUS.md — Persistent project checkpoint

Maintain `PROJECT_STATUS.md` at the repository root.

It should contain:

1. Project objective and current development phase.
2. Current repository structure and important directories.
3. Documentation already reviewed.
4. Architecture and technology decisions.
5. Components, modules and files created.
6. Implemented features and their verification status.
7. Pending tasks in priority order.
8. Known issues and unresolved errors.
9. Tests executed and their results.
10. The next recommended development task.

Rules:
- Create the file if it does not exist.
- Update it after completing significant development milestones and before ending substantial sessions.
- Keep it concise and factual.
- Do not claim a feature is implemented just because its folder or file exists.
- Do not duplicate entire documentation files in the checkpoint.
- Never store secrets, credentials, patient information or sensitive dataset contents in it.

## Workflow for each task

1. Read the matching doc and the backlog item in `docs/BUILD_PLAN.md`.
2. Check `PROJECT_STATUS.md` when available to understand existing progress.
3. Plan briefly (files to touch, contract changes), then implement in small steps.
4. Run lint, typecheck and tests. Fix before moving on.
5. For UI work, check loading, empty, error and keyboard states, and light and dark themes.
6. Update docs if you changed an API, schema or design token.
7. Update `PROJECT_STATUS.md` after significant milestones.

Slash commands in `.claude/commands/`: `/plan`, `/endpoint`, `/screen`, `/review`.

## Session Completion Checklist

Before ending a substantial development session:

- [ ] Review all changes made.
- [ ] Run relevant tests and record their results.
- [ ] Update `PROJECT_STATUS.md`.
- [ ] Record unresolved issues and pending tasks.
- [ ] Identify the next recommended task.
- [ ] Decide whether `/compact` or `/clear` is appropriate for the next session.

## Doc index

| Doc | Use it for |
|---|---|
| `docs/PRD.md` | Scope, personas, requirements |
| `docs/ARCHITECTURE.md` | System design and data flow |
| `docs/BACKEND.md` | API structure, services, jobs, auth |
| `docs/API.md` | Endpoint contract |
| `docs/DATA_MODEL.md` | Tables and relations |
| `docs/ML_INTEGRATION.md` | ModelProvider contract, mock provider, thresholds |
| `docs/DATASETS.md` | Datasets, access steps, data-use rules |
| `docs/MODEL_TRAINING.md` | Training plan, ablation, export (`ml/`) |
| `docs/FRONTEND_DESIGN.md` | Design system and every screen |
| `docs/SECURITY_PRIVACY.md` | Security and data-handling rules |
| `docs/TESTING.md` | Test strategy |
| `docs/BUILD_PLAN.md` | Phases, backlog tasks and ready-to-use prompts |
| `docs/BACKLOG.md` | Backlog, releases and sprint plan |
| `docs/MOCKUP.md` | Visual reference for dashboard, worklist, review workspace |
| `docs/MODEL_CARD.md` | Intended use, limits, results table |
| `docs/DEMO_SCRIPT.md` | Demo flow and review Q&A |