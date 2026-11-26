# Data Model

PostgreSQL 16. All ids are UUID unless noted. All timestamps are `timestamptz` (UTC). Managed with Alembic.

```mermaid
erDiagram
  users ||--o{ studies : uploads
  users ||--o{ refresh_tokens : has
  users ||--o{ audit_events : acts
  studies ||--|| images : has
  studies ||--o{ jobs : has
  studies ||--o{ report_versions : has
  studies ||--o{ findings : has
  studies ||--o{ similar_cases : has
```

## Enums
- `user_role`: `doctor`, `admin`
- `study_status`: `uploaded`, `processing`, `draft_ready`, `in_review`, `approved`, `failed`
- `job_status`: `queued`, `running`, `succeeded`, `failed`
- `finding_status` (model verdict): `supported`, `uncertain`, `removed`
- `finding_decision` (clinician): `pending`, `accepted`, `rejected`
- `report_status`: `draft`, `edited`, `approved`
- `author_type`: `model`, `user`
- `laterality`: `left`, `right`, `bilateral`, `none`

## Tables

### users
`id`, `email` (unique, lowercase), `full_name`, `role`, `password_hash` (argon2), `is_active`, `created_at`, `last_login_at`.

### refresh_tokens
`id`, `user_id` FK, `token_hash` (sha256), `expires_at`, `revoked_at`, `created_at`, `user_agent`, `ip`. Rotation: a used token is revoked and replaced; reuse of a revoked token revokes the whole family.

### studies
`id`, `accession_no` (unique, e.g. `CXR-2026-000123`, generated from a sequence), `patient_ref` (pseudonymous text, nullable), `patient_age` (int, nullable), `patient_sex` (`M`/`F`/`O`, nullable), `clinical_note` (text, nullable), `status`, `uploaded_by` FK users, `assigned_to` FK users (nullable), `model_version` (text), `processing_ms` (int), `created_at`, `updated_at`, `approved_at`, `approved_by` FK users, `deleted_at` (soft delete).
Indexes: `(status, created_at desc)`, `(uploaded_by)`, trigram index on `accession_no, patient_ref` for search.

### images
`id`, `study_id` FK unique, `storage_key`, `thumbnail_key`, `width`, `height`, `mime`, `sha256`, `size_bytes`, `created_at`.

### jobs
`id`, `study_id` FK, `kind` (`inference`), `status`, `stage` (text), `progress` (0-100), `attempts`, `error` (text), `celery_task_id`, `created_at`, `started_at`, `finished_at`.

### report_versions
`id`, `study_id` FK, `version` (int, unique with study_id, starts at 1), `status`, `content` (JSONB, schema below), `author_type`, `author_id` FK users (nullable for model), `change_note`, `created_at`.
The latest version is the current report. Version 1 is always model-authored.

**`content` schema**
```json
{
  "findings": [
    { "id": "s1", "finding_id": "uuid-or-null", "text": "Small right pleural effusion.", "state": "kept" }
  ],
  "impression": "Small right pleural effusion. No pneumothorax."
}
```
`state`: `kept`, `removed` (struck out, excluded from export), `edited`. `finding_id` links a sentence to a verified finding; it is null for sentences the clinician typed.

### findings
`id`, `study_id` FK, `label` (from the finding vocabulary, e.g. `Pleural effusion`), `sentence_text`, `laterality`, `status` (model verdict), `confidence` (0-1, combined score), `classifier_prob` (0-1), `case_agreement` (0-1), `localization_score` (0-1), `heatmap_key` (nullable), `bbox` (JSONB `[x, y, w, h]` normalised 0-1, nullable), `decision` (default `pending`), `override_note`, `decided_by` FK users, `decided_at`, `created_at`.
Index: `(study_id)`.

### similar_cases
`id`, `study_id` FK, `rank` (1 = most similar), `source_case_id` (dataset id, text), `similarity` (0-1), `report_text`, `thumbnail_key`, `findings_summary` (JSONB list of labels).

### audit_events
`id` (bigserial), `occurred_at`, `actor_id` FK users (null for system), `actor_role`, `action`, `entity_type`, `entity_id`, `summary` (JSONB, before/after), `ip`, `user_agent`.
Append-only: no UPDATE or DELETE grants for the app role. Index: `(occurred_at desc)`, `(entity_type, entity_id)`, `(actor_id)`.

## Audit actions (non-exhaustive)
`auth.login`, `auth.logout`, `auth.login_failed`, `user.create`, `user.update`, `user.deactivate`, `study.upload`, `study.view`, `study.delete`, `job.retry`, `report.edit`, `report.approve`, `report.reopen`, `report.export`, `finding.decision`.

## Seed data
`scripts/seed.py` creates 1 admin, 2 doctors, and about 40 studies in mixed statuses using public-domain sample images and the mock provider, so every dashboard chart has data.
