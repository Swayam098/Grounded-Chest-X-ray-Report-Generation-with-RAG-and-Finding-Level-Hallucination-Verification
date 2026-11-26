# Build Plan and Claude Code Prompts

Work in phases. Each phase ends with something demo-able. Do **backend and dashboard together**: finish a backend capability, then the screen that uses it. The mock provider means no phase waits for the model.

Backlog ids (PB-xx) match the product backlog submitted for the zeroth review. Commit messages start with the id.

## Suggested team split (two people)
- **Person A:** backend (Phases 1-4), worker, PDF, security, then real provider integration.
- **Person B:** frontend (Phases 5-8), design system, viewer, editor, e2e tests.
- Agree on `docs/API.md` first; both work against the generated OpenAPI types and MSW mocks, so neither blocks the other.

## Phase map

The sprint-by-sprint schedule, releases and the full backlog are in `docs/BACKLOG.md`; the phases below are the technical order of work.

| Phase | Outcome | Backlog | Done when |
|---|---|---|---|
| 0 Scaffold | Monorepo, compose, CI, lint, env, Makefile | PB-24 | `make dev` starts all services; CI green on an empty test |
| 1 Backend core | DB, migrations, auth, RBAC, users, audit, seed | PB-09, PB-14 (audit) | Login works; admin and doctor roles enforced; seed creates users |
| 2 Studies and jobs | Upload, storage, worker, mock provider, SSE | PB-10 | Upload returns 202; findings and report v1 appear; SSE shows stages |
| 3 Reports and evidence | Findings, similar cases, versions, decisions, approve, reopen, diff, PDF | PB-12, PB-13, PB-14, PB-15, PB-16 | Full review lifecycle via API tests |
| 4 Analytics | Summary and model-insights endpoints | PB-26, PB-29 | Dashboard numbers match the DB |
| 5 Frontend foundation | Tokens, theme, primitives, shell, auth pages, typed client | PB-28, PB-09 | Login to a themed empty shell with working guards |
| 6 Worklist and upload | Table, filters, live rows, upload drawer | PB-25, PB-10 | Upload a file and watch it become ready |
| 7 Review workspace | Viewer, heatmap, editor, evidence, decisions, approve, versions | PB-11, PB-12, PB-13, PB-14, PB-16 | Keyboard-only review and approval works |
| 8 Dashboard, insights, admin | KPIs, charts, attention list, insights, users, audit | PB-26, PB-27, PB-29 | All admin and analytics screens populated from the API |
| 9 Polish and quality | a11y, perf, e2e, demo script, README, screenshots | PB-20, PB-21, PB-23 | Design QA checklist passes; Playwright e2e green |
| 10 Real model | `real` provider, GPU worker, results JSON | PB-07, PB-08 | Switching `MODEL_PROVIDER=real` changes nothing in the UI |

## ML track (runs in parallel with the product phases)

| Step | Outcome | Backlog | Human does | Claude Code does |
|---|---|---|---|---|
| ML-0 | PhysioNet credentialing started (both of you), IU X-ray downloaded | , | Apply, sign DUAs, download | Nothing with real data |
| ML-1 | Data manifests and splits | PB-01 | Run `prepare_*.py` locally | Write and test scripts on fixtures |
| ML-2 | Baseline generator and metrics | PB-02, PB-17 | Train and evaluate locally | Training/eval code, configs, tests |
| ML-3 | Classifier | PB-03 | Train locally, report AUROC | Code and tests |
| ML-4 | Grad-CAM, lung mask, verification | PB-04, PB-05 | Run and tune thresholds | Code and tests |
| ML-5 | Retrieval index | PB-06 | Build index locally | Code and tests |
| ML-6 | Grounded generation | PB-07, PB-08 | Train and evaluate | Code and tests |
| ML-7 | Ablation and `ablation.json` | PB-18, PB-19 | Run 3 seeds, review samples | Ablation runner, schema test |
| ML-8 | Bundle and `RealProvider` | PB-07 | Package bundle | Export code, provider, contract tests |

**Data rule for every ML step:** Claude Code only ever sees synthetic fixtures and aggregate metrics you paste back (see `docs/DATASETS.md`).

## Prompts for Claude Code (copy in order)

**Prompt 0: orient**
> Read `CLAUDE.md` and every file in `docs/`. Summarise the product, stack and plan in 10 bullets. List any contradictions or open questions you find. Do not write code yet.

**Prompt 1: Phase 0 scaffold**
> Implement Phase 0 from `docs/BUILD_PLAN.md`. Create the monorepo layout from `CLAUDE.md`: `apps/api` (FastAPI app factory with `/health`, uv project, ruff, mypy, pytest), `apps/web` (Next.js 15 + TypeScript strict + Tailwind + shadcn/ui, pnpm), `infra/docker-compose.yml` (db, redis, api, worker, web) with `infra/.env.example`, a `Makefile` with the commands listed in `CLAUDE.md`, `.gitignore` (data/, .env, weights), and a GitHub Actions workflow running lint, typecheck and tests. Everything must start with `make dev`. Add one trivial test on each side.

**Prompt 2: Phase 1 backend core**
> Implement Phase 1. Follow `docs/DATA_MODEL.md` (users, refresh_tokens, audit_events) and `docs/BACKEND.md` sections 2, 3 and 11. Add Alembic migrations, argon2 hashing, JWT access plus rotating refresh cookie with reuse detection, login lockout, `require_role`, `/auth/*`, `/admin/users`, the audit service, and `scripts/seed.py` (1 admin, 2 doctors). Write tests for every rule in `docs/TESTING.md` (security cases included). Export `openapi.json`.

**Prompt 3: Phase 2 studies and jobs**
> Implement Phase 2. Follow `docs/BACKEND.md` sections 4-6 and `docs/ML_INTEGRATION.md` sections 1-2 and 5. Create the studies, images, jobs, findings, similar_cases and report_versions tables; `StorageBackend` (local); upload endpoint with magic-byte check and PNG re-encode; Celery `run_inference`; the `ModelProvider` protocol and a deterministic mock provider with bundled sample cases; SSE events. Add worker tests with Celery eager mode and the failure path.

**Prompt 4: Phase 3 reports and evidence**
> Implement Phase 3. Follow `docs/BACKEND.md` sections 7, 8 and 10 and the Report and Findings sections of `docs/API.md`: report GET/PUT with optimistic concurrency, approve with attestation, reopen, versions, diff, finding decisions, heatmap and similar-cases endpoints, and PDF export with a draft watermark. Enforce the permission matrix (admins cannot approve). Write integration tests for `VERSION_CONFLICT`, `REPORT_LOCKED`, `ATTESTATION_REQUIRED`.

**Prompt 5: Phase 4 analytics**
> Implement Phase 4 per `docs/BACKEND.md` section 9 and the Analytics section of `docs/API.md`, including `/analytics/model-insights` reading `ml/results/ablation.json` (create a placeholder file with `placeholder: true`). Seed enough studies that every chart has data.

**Prompt 6: Phase 5 frontend foundation**
> Implement Phase 5 per `docs/FRONTEND_DESIGN.md` sections 2, 3, 5, 6 and 8. Create `tokens.css` with the light and dark tokens, map them into Tailwind, set up Inter and JetBrains Mono, build `AppShell`, `Sidebar`, `TopBar`, `StatusBadge`, `ConfidenceMeter`, `SignalBars`, `EmptyState`, `ErrorState`, skeletons and the theme toggle, the typed API client generated by `pnpm gen:api`, auth (in-memory access token, silent refresh, route guards), and the login page. Document the components with Storybook or an in-app `/dev/components` page. Test with Vitest and MSW.

**Prompt 7: Phase 6 worklist and upload**
> Implement Phase 6 per `docs/FRONTEND_DESIGN.md` section 4.3. Build the worklist table with status tabs and counts, filters synced to the URL, sorting, pagination, density toggle, hover preview, live processing rows through the `useStudyEvents` SSE hook, retry for failed rows, and the upload drawer with multi-file queue, validation and metadata form. Include loading, empty and error states and keyboard navigation.

**Prompt 8: Phase 7a viewer**
> Implement the viewer from `docs/FRONTEND_DESIGN.md` section 4.4: stacked layers with CSS transforms (image, heatmap, SVG boxes), wheel zoom around the cursor, pan, window/level, invert, fit, minimap, heatmap toggle and opacity, per-finding highlight, `useViewerStore`, and the shortcuts. It must run at 60 fps. Add component tests and one Playwright test.

**Prompt 9: Phase 7b report and review panel**
> Implement the review panel: TipTap `ReportEditor` with the `FindingSentence` node and gutter status icons, `EvidenceStrip`, `FindingList` and cards, `SimilarCaseCard` and compare view, autosave with `base_version` and the conflict banner, accept/reject/restore with optimistic updates, `ApproveDialog` with attestation, version drawer with the word-level diff, and the decision-support notice. Keyboard-only operation is required.

**Prompt 10: Phase 8 dashboard, insights, admin**
> Implement the dashboard, Model Insights, Users and Audit log screens per `docs/FRONTEND_DESIGN.md` sections 4.2, 4.6 and 4.7, with accessible chart tables and all states. Gate admin routes by role in middleware and in the UI.

**Prompt 11: Phase 9 polish**
> Run the Design QA checklist in `docs/FRONTEND_DESIGN.md` section 11. Fix contrast, focus and responsive issues; add axe checks and the Playwright end-to-end flow from `docs/TESTING.md`; write the demo script and update `README.md` with screenshots.

**ML prompts (use with `docs/MODEL_TRAINING.md`; fixtures only, never real data)**
> **ML-A:** Read `docs/DATASETS.md` and `docs/MODEL_TRAINING.md`. Scaffold `ml/` as in section 2 (package `cxrml`, configs, tests). Create synthetic fixtures: 20 fake 224x224 grayscale images and made-up report sentences with labels, plus a manifest. Implement `data/manifests.py`, `splits.py` (patient-wise), `labels.py`, and `prepare_iu.py` that reads `$DATA_ROOT/iu_xray`. Add unit tests that run only on the fixtures. Never read anything under `$DATA_ROOT`.
> **ML-B:** Implement the classifier training script and config (`train_classifier.py`), with the uncertain-label policy configurable, AMP, early stopping, AUROC and ECE metrics, and temperature scaling. Test on the fixtures with 1 tiny epoch.
> **ML-C:** Implement `gradcam.py`, `lungmask.py` wrapper (interface plus a stub that can be mocked in tests), `verify/extract.py` (CheXbert wrapper with an injectable fake for tests), `signals.py` and `fuse.py` exactly per `docs/ML_INTEGRATION.md` section 4, with thresholds from config. Property-based tests for the fusion rules.
> **ML-D:** Implement `build_index.py` and `retriever.py` (BiomedCLIP embeddings + FAISS), enforcing: train split only, exclude same patient, k configurable. Add tests with the fixtures and a fake encoder. Implement `case_agreement`.
> **ML-E:** Implement `eval/` (BLEU, ROUGE-L, METEOR wrappers, CheXbert F1, RadGraph F1, hallucination rate) with injectable fakes, `ablation.py` and `run_ablation.py` writing `ml/results/ablation.json` with the schema from `docs/ML_INTEGRATION.md`. Add a schema test.
> **ML-F:** Implement `export/bundle.py` and `app/ml/real_provider.py` loading the bundle once per worker, implementing `ModelProvider`. Run the provider contract tests against both `mock` and `real` (the real one with a tiny fixture bundle).

**Prompt 12: Phase 10 real provider (when the model is ready)**
> Implement `real_provider.py` per `docs/ML_INTEGRATION.md` section 3, loading weights and the FAISS index once per worker. Do not change the API or UI. Add a GPU worker image, run the contract tests against both providers, and report latency per stage.

## Per-phase definition of done
Code + tests + lint/typecheck green + OpenAPI and TS types regenerated + docs updated + a short demo note (what to click) added to the PR description.

## Git workflow
`main` protected; feature branches `pb-11-heatmap-overlay`; small PRs reviewed by the teammate; squash merge; commit prefix `PB-11:`; CI must pass.

## Demo day checklist
See the manual checklist in `docs/TESTING.md`. Record a 2-minute screen capture as a fallback.
