# Product Requirements (PRD)

## 1. Vision
For radiologists and clinicians in hospitals with a heavy chest X-ray reporting workload, who need draft reports they can trust and review quickly, **cxr-verify** is a clinical decision-support web application that drafts chest X-ray reports grounded in similar real cases and checks every finding against the image. Unlike plain AI report generators that produce fluent but unchecked text, it shows evidence for each finding, keeps the clinician in control through editing and sign-off, and records every change in an audit trail.

## 2. Personas
| Persona | Goals | Key needs |
|---|---|---|
| **Dr. Meera (Radiologist, `doctor`)** | Report many X-rays per day, accurately | Fast worklist, large viewer, evidence per finding, keyboard shortcuts, one-click approve |
| **Arun (Hospital administrator, `admin`)** | Run the system safely | User management, audit log, workload and quality overview |
| **Reviewer / Guide (demo)** | Judge the project | Seeded demo data, clear metrics page, works without GPU |

## 3. Scope
**In scope:** upload and process chest X-rays (PNG/JPEG; DICOM stretch goal), draft report, finding verification, evidence panel, editing, versioning, approval, PDF export, worklist, dashboard analytics, auth/RBAC, audit log, admin users, demo seed, Docker deployment.

**Out of scope:** real hospital integration (PACS/HL7/FHIR), real patient data, diagnosis claims, multi-hospital tenancy, mobile apps.

## 4. Functional requirements
Mapped to backlog items (see `docs/BUILD_PLAN.md`).

| ID | Requirement | Backlog |
|---|---|---|
| FR-01 | Role-based login (doctor, admin) with secure sessions | PB-09 |
| FR-02 | Upload an X-ray and receive a draft report asynchronously with live status | PB-10 |
| FR-03 | Viewer with zoom, pan, brightness/contrast, invert and heatmap overlay with opacity | PB-11 |
| FR-04 | Edit the draft report and approve it with explicit sign-off | PB-12, PB-16 |
| FR-05 | Per-finding evidence panel: status, confidence, classifier probability, heatmap, similar cases | PB-13 |
| FR-06 | Versioning with diff and an audit log of every state change | PB-14 |
| FR-07 | Export the approved report as PDF | PB-15 |
| FR-08 | Decision-support notice and mandatory sign-off before finalising | PB-16 |
| FR-09 | Clinician can accept or reject any finding (override) with an optional note | PB-12, PB-13 |
| FR-10 | Worklist with status filters, search, sorting, pagination | PB-25 |
| FR-11 | Dashboard: workload, turnaround, flag rate, override rate, trends | PB-26 |
| FR-12 | Admin: manage users, view and export audit log | PB-27 |
| FR-13 | Demo seed data and mock inference so the app runs without GPU | PB-10 |
| FR-14 | Model Insights page showing the research results (ablation table) | PB-29 |

## 5. Non-functional requirements
- **Performance:** worklist loads under 1 s for 1,000 studies (pagination); viewer interactions at 60 fps on a mid-range laptop; draft generation time is measured and displayed (target depends on model, mock under 3 s).
- **Reliability:** inference failures never lose the upload; failed jobs are retryable from the UI.
- **Security and privacy:** see `docs/SECURITY_PRIVACY.md`.
- **Accessibility:** WCAG 2.1 AA, full keyboard operation of the review workspace.
- **Usability:** a doctor can review and approve a typical report in under 2 minutes without leaving the workspace.
- **Maintainability:** typed contract, 80%+ coverage on services, CI on every PR.

## 6. Success measures
- Hallucination rate lower and clinical F1 higher than the baseline (shown on Model Insights, from the ablation study).
- Every finding carries status, confidence and visual evidence.
- Upload, review, edit, approve and export completed in one place.
- Every report has version history and audit entries; none finalised without sign-off.

## 7. Release plan
R1 Working product on the mock model (sprints 1-4), R2 Full clinician workflow beta (sprints 5-9), R3 Final release (sprints 10-12). Details in `docs/BACKLOG.md` and `docs/BUILD_PLAN.md`.

## 8. Risks
| Risk | Mitigation |
|---|---|
| Model not ready | Mock provider with the same contract; swap by config |
| Viewer performance | Canvas rendering, downscaled previews, lazy-loaded heatmaps |
| Scope creep | Out-of-scope list above; backlog priority |
| Dataset licensing | Only licensed public data; document sources |
