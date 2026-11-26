# API Contract

Base path `/api/v1`. JSON over HTTPS. Auth: `Authorization: Bearer <access_token>`; refresh token is an httpOnly cookie. The generated OpenAPI schema (`/openapi.json`) must match this document; the web app generates its types from it (`pnpm gen:api`).

## Conventions
- **Pagination:** `?page=1&page_size=25` returns `{ "items": [], "total": 0, "page": 1, "page_size": 25 }`.
- **Errors:** `{ "error": { "code": "VERSION_CONFLICT", "message": "...", "details": {} } }`.
- **Codes:** `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `VALIDATION_ERROR` 422, `VERSION_CONFLICT` 409, `REPORT_LOCKED` 409, `ATTESTATION_REQUIRED` 400, `FILE_TOO_LARGE` 413, `UNSUPPORTED_FILE` 415, `RATE_LIMITED` 429.
- **Roles:** `doctor`, `admin`. See the permission matrix at the end.

## Auth
| Method | Path | Body / Notes |
|---|---|---|
| POST | `/auth/login` | `{email, password}` -> `{access_token, expires_in, user}`; sets refresh cookie |
| POST | `/auth/refresh` | uses cookie -> new access token, rotates refresh cookie |
| POST | `/auth/logout` | revokes refresh token |
| GET | `/auth/me` | current user |

## Studies
| Method | Path | Notes |
|---|---|---|
| POST | `/studies` | multipart: `image` (png/jpeg), optional `patient_ref`, `patient_age`, `patient_sex`, `clinical_note`. Returns **202** `{study_id, job_id}` |
| GET | `/studies` | filters: `status`, `q` (accession/patient_ref), `date_from`, `date_to`, `has_flags` (bool), `sort` (`-created_at` default), pagination |
| GET | `/studies/{id}` | study + counts |
| DELETE | `/studies/{id}` | admin only, soft delete |
| GET | `/studies/{id}/image` | original image bytes |
| GET | `/studies/{id}/thumbnail` | small JPEG |
| GET | `/studies/{id}/events` | **SSE** job events |
| POST | `/studies/{id}/retry` | re-run a failed job |

**Study object**
```json
{
  "id": "uuid", "accession_no": "CXR-2026-000123", "status": "draft_ready",
  "patient_ref": "P-0042", "patient_age": 54, "patient_sex": "F", "clinical_note": "Cough, fever 3 days",
  "counts": { "supported": 4, "uncertain": 1, "removed": 1 },
  "image": { "width": 2048, "height": 2500, "url": "/api/v1/studies/{id}/image", "thumbnail_url": "/api/v1/studies/{id}/thumbnail" },
  "uploaded_by": { "id": "uuid", "full_name": "Dr. Meera" },
  "model_version": "mock-0.1", "processing_ms": 2140,
  "created_at": "2026-11-20T09:30:00Z", "approved_at": null
}
```

**SSE events** (`event:` name, `data:` JSON): `job.queued`, `job.running`, `job.progress` `{stage, progress}`, `job.succeeded`, `job.failed` `{error}`. Stages: `preprocessing`, `retrieval`, `generation`, `verification`, `finalizing`.

## Report
| Method | Path | Notes |
|---|---|---|
| GET | `/studies/{id}/report` | current version with findings |
| PUT | `/studies/{id}/report` | `{base_version, content, change_note?}` creates a new version. 409 `VERSION_CONFLICT` if `base_version` is not the latest; 409 `REPORT_LOCKED` if approved. Doctor only |
| POST | `/studies/{id}/report/approve` | `{version, attestation: true}`. 400 `ATTESTATION_REQUIRED` if false. Doctor only. Locks the report, sets study `approved` |
| POST | `/studies/{id}/report/reopen` | `{reason}` creates a new draft version from the approved one. Doctor only |
| GET | `/studies/{id}/report/versions` | list `{version, status, author, created_at, change_note}` |
| GET | `/studies/{id}/report/versions/{n}` | full version content |
| GET | `/studies/{id}/report/diff?from=1&to=3` | word-level diff of findings and impression |
| GET | `/studies/{id}/report/export.pdf` | approved reports only (drafts export with a DRAFT watermark) |

**Report object**
```json
{
  "study_id": "uuid", "version": 2, "status": "edited",
  "content": {
    "findings": [ { "id": "s1", "finding_id": "uuid", "text": "Small right pleural effusion.", "state": "kept" } ],
    "impression": "Small right pleural effusion."
  },
  "author": { "type": "user", "id": "uuid", "full_name": "Dr. Meera" },
  "created_at": "2026-11-20T09:41:00Z"
}
```

## Findings and evidence
| Method | Path | Notes |
|---|---|---|
| GET | `/studies/{id}/findings` | list of findings |
| PATCH | `/studies/{id}/findings/{fid}` | `{decision: "accepted"|"rejected"|"pending", override_note?}`. Doctor only. Blocked when report is approved |
| GET | `/studies/{id}/findings/{fid}/heatmap` | PNG with alpha, same size as the image |
| GET | `/studies/{id}/similar-cases` | ranked list |

**Finding object**
```json
{
  "id": "uuid", "label": "Pleural effusion", "laterality": "right",
  "sentence_text": "Small right pleural effusion.",
  "status": "supported", "confidence": 0.87,
  "evidence": {
    "classifier_prob": 0.91, "case_agreement": 0.8, "localization_score": 0.78,
    "heatmap_url": "/api/v1/studies/{id}/findings/{fid}/heatmap",
    "bbox": [0.55, 0.62, 0.3, 0.2]
  },
  "decision": "pending", "override_note": null
}
```

**Similar case object:** `{rank, source_case_id, similarity, report_text, thumbnail_url, findings_summary: ["Pleural effusion"]}`.

## Analytics (admin and doctor)
`GET /analytics/summary?range=7d|30d|90d` returns:
```json
{
  "totals": { "studies": 120, "approved": 84, "awaiting_review": 31, "failed": 2 },
  "avg_turnaround_minutes": 6.4,
  "avg_processing_ms": 2300,
  "finding_status_distribution": { "supported": 410, "uncertain": 88, "removed": 52 },
  "override_rate": 0.11,
  "studies_per_day": [ { "date": "2026-11-14", "count": 9 } ],
  "top_findings": [ { "label": "Cardiomegaly", "count": 34 } ]
}
```
`GET /analytics/model-insights` returns the static research results (ablation table, per-metric values) loaded from `ml/results/ablation.json`.

## Audit and admin (admin only)
| Method | Path | Notes |
|---|---|---|
| GET | `/audit-events` | filters: `actor_id`, `action`, `entity_type`, `entity_id`, `date_from`, `date_to`; pagination |
| GET | `/audit-events/export.csv` | same filters |
| GET | `/admin/users` | list |
| POST | `/admin/users` | `{email, full_name, role, password}` |
| PATCH | `/admin/users/{id}` | `{full_name?, role?, is_active?, password?}` |

## Health
`GET /health` (liveness), `GET /ready` (DB, Redis, storage checks).

## Permission matrix
| Action | doctor | admin |
|---|---|---|
| View studies, reports, findings | yes | yes |
| Upload study | yes | yes |
| Edit report, decide findings, approve, reopen | yes | **no** |
| Delete study | no | yes |
| Analytics | yes | yes |
| Audit log, user management | no | yes |
