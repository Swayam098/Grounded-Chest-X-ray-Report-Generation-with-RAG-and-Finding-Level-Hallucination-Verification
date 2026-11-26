# Backend Specification (apps/api)

The backend must make the dashboard fully functional on its own: auth, uploads, async processing, report versioning, evidence, analytics, audit and PDF export. Contract: `docs/API.md`. Tables: `docs/DATA_MODEL.md`.

## 1. Layout

```
apps/api/
├── pyproject.toml            # uv; ruff, mypy, pytest config
├── alembic.ini  migrations/
├── app/
│   ├── main.py               # app factory, middleware, routers, lifespan
│   ├── core/                 # config.py, security.py (jwt, argon2), errors.py, logging.py, deps.py, rate_limit.py
│   ├── db/                   # base.py, session.py, models/ (one file per table)
│   ├── schemas/              # Pydantic v2 request/response models (mirror API.md)
│   ├── api/v1/               # routers: auth, studies, reports, findings, analytics, audit, admin, health
│   ├── services/             # study_service, report_service, finding_service, audit_service,
│   │                         # analytics_service, export_service, user_service, events_service
│   ├── ml/                   # base.py (ModelProvider protocol), mock_provider.py, real_provider.py, vocabulary.py, verify.py
│   ├── storage/              # base.py (StorageBackend), local.py, s3.py
│   ├── workers/              # celery_app.py, tasks.py (run_inference)
│   └── templates/            # report_pdf.html + css (WeasyPrint)
├── scripts/                  # seed.py, export_openapi.py
└── tests/                    # unit/, integration/, fixtures/
```

## 2. Layering rules
- **Routers** parse input, call one service method, return a schema. No business logic or SQL.
- **Services** hold business rules, transactions and audit writes. They accept an `AsyncSession` and the acting user.
- **Models** are SQLAlchemy 2 declarative with typed `Mapped[]` columns.
- **Dependencies** (`core/deps.py`): `get_session`, `get_current_user`, `require_role("doctor")`, `get_storage`, `get_provider`.
- Everything is `async`. CPU-bound work (image decoding, PDF) runs in a threadpool or the worker.

## 3. Authentication and authorisation
- Login verifies argon2 hash, issues a 15-minute JWT (`sub`, `role`, `exp`, `jti`) and a 7-day opaque refresh token (stored hashed, httpOnly + Secure + SameSite=Lax cookie).
- `/auth/refresh` rotates the refresh token. Reuse of a revoked token revokes all of that user's tokens and writes `auth.login_failed` with reason `token_reuse`.
- Lock out after 5 failed logins in 10 minutes (Redis counter) and return 429.
- `require_role` is applied on every protected route. Admins cannot call report edit, approve, reopen or finding decision endpoints.

## 4. Upload and study creation (`POST /studies`)
1. Check size (<= `MAX_UPLOAD_MB`) and sniff the magic bytes (PNG or JPEG; not just the extension).
2. Decode with Pillow, **re-encode to a clean PNG** (this strips EXIF and other metadata), normalise orientation, record width, height and sha256.
3. Create the thumbnail (max 256 px JPEG).
4. Store via `StorageBackend` under `studies/{study_id}/original.png`, `thumb.jpg`.
5. In one transaction: create `studies` (status `uploaded`), `images`, `jobs` (`queued`), and an audit event `study.upload`.
6. Enqueue `run_inference(study_id, job_id)` after commit. Return 202.

## 5. Inference worker (`workers/tasks.py`)
`run_inference(study_id, job_id)`:
1. Mark job `running`, study `processing`; publish `job.running`.
2. Load image from storage; call `provider.infer(InferenceRequest)` (see `docs/ML_INTEGRATION.md`). The provider reports stage progress through a callback, which the worker publishes as `job.progress`.
3. Persist: `findings` rows, heatmaps to storage, `similar_cases`, report version 1 (`author_type=model`, `status=draft`), `model_version`, `processing_ms`.
4. Set study `draft_ready`, job `succeeded`; publish `job.succeeded`.
5. On exception: job `failed` with error text, study `failed`, publish `job.failed`. Celery retries transient errors up to 2 times with backoff. `POST /studies/{id}/retry` queues a new job.
6. The task is idempotent: it deletes previous model-authored findings, similar cases and report v1 for that study before writing (clinician versions are kept; if any exist, a retry is refused with 409).

## 6. Realtime events (SSE)
`GET /studies/{id}/events` subscribes to Redis channel `study:{id}` and streams events with a 15 s heartbeat comment. Authenticate with the bearer token (or a short-lived `?token=` for EventSource). Close the stream after `job.succeeded` or `job.failed`.

## 7. Report versioning rules (`report_service`)
- Current report = highest `version`.
- `PUT` requires `base_version == latest` (else 409 `VERSION_CONFLICT`), rejects if latest is `approved` (`REPORT_LOCKED`), validates `content` against the schema, creates version n+1 with `status=edited`, writes `report.edit` audit with a summary of changed sentences.
- Study status moves `draft_ready` -> `in_review` on the first edit or finding decision.
- `approve` requires `attestation: true` and `version == latest`; sets version `approved`, study `approved`, `approved_by`, `approved_at`; audit `report.approve`.
- `reopen` creates a new `draft` version from the approved content; study returns to `in_review`; audit `report.reopen` with reason.
- `diff` compares two versions at word level for each sentence and the impression.

## 8. Finding decisions
`PATCH` sets `decision`, `override_note`, `decided_by`, `decided_at`; audit `finding.decision`. The report editor uses decisions: a `rejected` finding's sentence is marked `removed`; an `accepted` finding that the model had removed is re-inserted as a `kept` sentence (done client-side, saved through the normal `PUT`).

## 9. Analytics (`analytics_service`)
Computed with SQL aggregates (no caching needed at this scale; add a 60 s Redis cache if slow):
- totals by status, studies per day, average turnaround (created -> approved), average `processing_ms`
- finding status distribution (model verdicts)
- override rate = decisions that differ from the model verdict / all decided findings
- top findings by count
Model Insights reads `ml/results/ablation.json` (see `docs/ML_INTEGRATION.md`).

## 10. PDF export
Jinja2 template -> HTML -> WeasyPrint. Contains: header with accession number, patient ref, date, the image thumbnail, report findings (kept sentences only), impression, finding status table (label, status, confidence, clinician decision), approver name and timestamp, decision-support notice, model version. Drafts get a diagonal DRAFT watermark. Writes audit `report.export`.

## 11. Cross-cutting
- **Logging:** structured JSON, request id header `X-Request-ID`, never log image bytes or PHI-like fields.
- **Errors:** global handlers map exceptions to the error envelope; unexpected errors return 500 `INTERNAL_ERROR` with the request id.
- **Rate limits:** login 10/min per IP, uploads 30/min per user, default 300/min per user.
- **CORS:** only `CORS_ORIGINS`. **Security headers** via middleware.
- **OpenAPI:** tags per router, examples from `docs/API.md`; `scripts/export_openapi.py` writes `openapi.json` for the web type generator.
- **Migrations:** one Alembic revision per change; `make dev` runs `alembic upgrade head` on start.
- **Seed:** `scripts/seed.py` is idempotent and safe to re-run.

## 12. Definition of done (backend task)
Route + schema + service + audit + permission check + tests (happy path, validation, permission, conflict) + OpenAPI up to date + doc updated.
