# Security and Privacy

## 1. Data rules
- Use only **de-identified public datasets** (IU X-ray, MIMIC-CXR under its data use agreement) and synthetic data. No real patient data in dev, demo or CI.
- `data/`, model weights, `.env` and any dataset files are gitignored. Never commit them.
- Uploads are re-encoded to PNG, which drops EXIF and other embedded metadata. DICOM (if added) must have PHI tags stripped before storage.
- `patient_ref` is a pseudonymous string chosen by the user; the UI warns not to enter names or national ids.
- **Credentialed datasets (MIMIC-CXR):** each team member needs their own PhysioNet credentialing; no sharing of data between teammates; no use of the data with third-party online services or AI tools that cannot meet the DUA (including AI coding assistants reading data files). Details in `docs/DATASETS.md`.
- Follow DPDP Act 2023 principles: purpose limitation, data minimisation, storage limitation, access control, and breach readiness. Document the retention period (default 90 days for demo data) and provide a purge script.

## 2. Authentication and sessions
- argon2id password hashing; minimum 12 characters; lockout after repeated failures.
- Short-lived access JWT; refresh token in httpOnly, Secure, SameSite=Lax cookie; rotation and reuse detection (see `docs/BACKEND.md`).
- All routes require auth except `/auth/login`, `/auth/refresh`, `/health`.

## 3. Authorisation
- RBAC checked on the server for every route (`require_role`). Matrix in `docs/API.md`.
- Admins cannot approve or edit reports. Doctors cannot manage users or read the audit log.

## 4. Audit
Append-only `audit_events` for logins, uploads, views, edits, decisions, approvals, exports and admin actions. The app database role has INSERT and SELECT only on that table. Admins can filter and export.

## 5. Input and API hardening
- Validate every input with Pydantic; reject unknown fields on write endpoints.
- Upload limits, magic-byte sniffing, decode with Pillow in a bounded-memory worker; reject decompression bombs (max pixels).
- Rate limiting (login, upload, default). CORS allow-list. Security headers: `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`; HSTS behind TLS.
- Storage keys are server-generated; never trust client file names. Serve images only through authenticated endpoints (no public bucket URLs).
- SQL via SQLAlchemy only (parameterised). No raw string SQL with user input.
- Dependencies pinned and audited (`pip-audit`, `pnpm audit`) in CI.

## 6. Clinical safety
- Persistent decision-support notice in the workspace and on every PDF.
- Approval requires an explicit attestation checkbox and the doctor's identity; the system never approves on its own.
- Model-authored text is always labelled; clinician edits and decisions are stored separately from model output.
- Low-confidence findings are visibly flagged and never hidden: `removed` findings stay viewable (struck out) so the clinician can restore them.

## 7. Secrets and config
Secrets only via environment variables or the platform secret store. `infra/.env.example` lists names without values. Rotate `JWT_SECRET` on suspicion of leak (invalidates sessions).

## 8. Threats considered
Credential stuffing (lockout, rate limits), token theft (short TTL, httpOnly refresh), IDOR (every study route checks role and existence; no guessable public URLs), malicious uploads (re-encode, limits), XSS in report text (TipTap output sanitised; render with escaping), CSRF (SameSite cookie plus bearer header for state changes), tampering with audit logs (append-only grants).
