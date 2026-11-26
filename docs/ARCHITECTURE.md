# Architecture

## 1. System overview

```mermaid
flowchart LR
  subgraph Browser
    W[Next.js dashboard]
  end
  subgraph Server
    A[FastAPI API]
    Q[(Redis)]
    K[Celery worker]
    D[(PostgreSQL)]
    S[(Object storage)]
    M[ModelProvider: mock or real]
  end
  W -- REST + SSE --> A
  A --> D
  A --> S
  A -- enqueue job --> Q
  Q --> K
  K --> M
  K --> D
  K --> S
  K -- progress events --> Q
  Q -- pub/sub --> A
```

## 2. Components

| Component | Responsibility |
|---|---|
| **Web (apps/web)** | All UI: worklist, review workspace, dashboard, admin. Talks to the API only. |
| **API (apps/api)** | Auth, RBAC, validation, CRUD, orchestration, SSE, PDF export, audit. Never runs inference. |
| **Worker** | Runs the inference pipeline for a study via `ModelProvider`, stores results, publishes progress. |
| **ModelProvider** | Single interface for inference. `mock` (default) and `real` (research model) implementations. |
| **PostgreSQL** | System of record (users, studies, findings, report versions, audit events). |
| **Redis** | Celery broker and result backend, SSE pub/sub, rate limiting. |
| **Object storage** | Original images, thumbnails, heatmaps, exported PDFs, behind `StorageBackend`. |

## 3. Main flow: upload to approved report

```mermaid
sequenceDiagram
  participant U as Doctor (web)
  participant A as API
  participant Q as Redis/Celery
  participant K as Worker
  participant P as ModelProvider
  U->>A: POST /studies (image + metadata)
  A->>A: validate, strip metadata, store image, create study + job
  A->>Q: enqueue run_inference(study_id)
  A-->>U: 202 {study_id, job_id}
  U->>A: GET /studies/{id}/events (SSE)
  Q->>K: task
  K->>P: infer(image, context)
  P-->>K: InferenceResult
  K->>A: persist findings, similar cases, report v1, heatmaps (via DB/storage)
  K-->>U: events: progress, succeeded
  U->>A: GET report, findings, similar cases
  U->>A: PUT report (edits), PATCH findings (decisions)
  U->>A: POST report/approve (attestation)
  A->>A: lock report, audit event, status approved
  U->>A: GET report/export.pdf
```

## 4. Inference pipeline stages (reported via SSE)
`preprocessing` -> `retrieval` -> `generation` -> `verification` -> `finalizing`.
The worker is idempotent: re-running a job for a study replaces model-authored data and creates a new model report version; clinician edits are never overwritten (they live in later versions).

## 5. Key design decisions

| # | Decision | Reason |
|---|---|---|
| 1 | `ModelProvider` interface with a mock default | Dashboard and backend are fully usable and testable before the model is trained; swap by config |
| 2 | Inference in a Celery worker | Keeps API responsive; GPU workers can scale separately |
| 3 | SSE for job status | One-way updates, simpler than WebSockets, works through proxies |
| 4 | Contract-first typing (OpenAPI -> TS types) | No drift between backend and frontend |
| 5 | Report stored as versioned structured JSON | Enables diff, audit, per-finding linking and safe edits |
| 6 | Model status and clinician decision stored separately | Preserves what the model said and what the clinician decided |
| 7 | Admins cannot approve reports | Clinical authority stays with doctors |
| 8 | Storage and provider behind interfaces | Local now, S3 and real model later without refactors |

## 6. Deployment (Docker Compose)

Services: `web`, `api`, `worker`, `db` (postgres:16), `redis`, optional `minio`. One reverse proxy (Caddy or nginx) terminates TLS and routes `/` to web and `/api` to api. Volumes: `pgdata`, `storage`. The `real` provider needs a GPU worker image (`worker-gpu`) defined in `infra/`.

## 7. Configuration (environment variables)

| Variable | Example | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://...` | |
| `REDIS_URL` | `redis://redis:6379/0` | |
| `JWT_SECRET` | random 64 chars | never commit |
| `ACCESS_TOKEN_MINUTES` | `15` | |
| `REFRESH_TOKEN_DAYS` | `7` | |
| `STORAGE_BACKEND` | `local` or `s3` | |
| `STORAGE_PATH` | `/data/storage` | |
| `MODEL_PROVIDER` | `mock` or `real` | default `mock` |
| `VERIFY_THRESHOLDS` | JSON | see `docs/ML_INTEGRATION.md` |
| `MAX_UPLOAD_MB` | `20` | |
| `CORS_ORIGINS` | `http://localhost:3000` | |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | web |

## 8. Environments
`local` (compose, mock provider, seeded data), `demo` (single VM, mock or real), `ci` (ephemeral containers, mock only).
