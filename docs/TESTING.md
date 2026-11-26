# Testing Strategy

## Principles
Test behaviour at the right level: many fast unit tests, focused integration tests against a real database, a few end-to-end flows. Every backlog item ships with tests.

## Backend (pytest, httpx)
| Level | What | How |
|---|---|---|
| Unit | verification fusion, report content validation, diff, permission helpers, mock provider determinism | pure functions, no I/O |
| Integration | every router against a real PostgreSQL and Redis (testcontainers or compose), mock provider | async httpx client, per-test transaction rollback |
| Worker | `run_inference` end to end with the mock provider, failure path, idempotent retry | Celery eager mode |
| Contract | OpenAPI schema equals the committed `openapi.json`; sample payloads from `docs/API.md` validate | CI check |

Required cases per endpoint: happy path, validation error, permission denied (wrong role), not found, and any conflict rule (`VERSION_CONFLICT`, `REPORT_LOCKED`, `ATTESTATION_REQUIRED`).
Security tests: lockout, refresh reuse detection, upload of a non-image with an image extension, oversized upload, admin trying to approve.

## Frontend
| Level | Tool | What |
|---|---|---|
| Unit and component | Vitest + Testing Library | status badge, finding card, report editor behaviour, filters, forms |
| Mocked API | MSW | loading, empty, error and success states for every screen |
| End-to-end | Playwright (against compose with seed data) | login, upload, wait for draft, view heatmap, reject a finding, edit, approve, export; admin audit log; keyboard-only review |
| Accessibility | axe via Playwright | no serious violations on each screen in light and dark |
| Visual | Playwright screenshots (optional) | review workspace at 1440x900 |

## ML / research checks (in `ml/`)
Metric functions have unit tests with tiny fixtures; the evaluation script writes `ml/results/ablation.json`; a test asserts its schema.

## CI (GitHub Actions)
1. Lint and typecheck (ruff, mypy, eslint, tsc)
2. Backend tests with Postgres and Redis services
3. Export OpenAPI and fail if it differs from the committed file; regenerate TS types and fail on diff
4. Web unit tests and build
5. Playwright e2e on `main` and release branches
6. `pip-audit` and `pnpm audit`

## Manual demo checklist (before each review)
Fresh `make dev && make seed`; log in as doctor; upload a sample; watch live progress; open the workspace; toggle heatmap; reject and restore a finding; edit; approve; export PDF; log in as admin; check audit log and dashboard.
