# Backlog, Releases and Sprint Plan

Source of truth for scope and schedule (matches the zeroth-review documents). 29 stories, 166 story points, 12 two-week sprints, 3 releases. Week 1 starts on 23 November 2026; adjust to the real calendar.

## Product backlog

| ID | Epic | User story | Priority | Points | Sprint |
|---|---|---|---|---|---|
| PB-01 | E1 Data and Baseline | As a researcher, I want a preprocessing pipeline for IU X-ray and MIMIC-CXR with patient-wise splits, so that experiments are reproducible. | High | 5 | S1 |
| PB-02 | E1 Data and Baseline | As a researcher, I want a LoRA-tuned baseline model that drafts reports, so that I have a reference to compare against. | High | 8 | S2 |
| PB-03 | E2 Finding Verification | As a radiologist, I want a disease probability for each finding, so that I can see image-based evidence for it. | High | 5 | S3 |
| PB-04 | E2 Finding Verification | As a radiologist, I want Grad-CAM heatmaps for findings, so that I can see which region supports a statement. | High | 5 | S4 |
| PB-05 | E2 Finding Verification | As a radiologist, I want each finding labelled supported, uncertain or removed, so that unsupported statements are flagged. | High | 8 | S5 |
| PB-06 | E3 Retrieval Grounding | As a researcher, I want a FAISS index of past cases, so that similar cases can be retrieved quickly. | High | 5 | S6 |
| PB-07 | E3 Retrieval Grounding | As a radiologist, I want the draft grounded in reports of similar past cases, so that it reflects real reporting practice. | High | 8 | S9 |
| PB-08 | E3 Retrieval Grounding | As a radiologist, I want agreement with retrieved cases used as a verification signal, so that checks are more reliable. | Medium | 5 | S9 |
| PB-09 | E4 Clinical Web App | As an administrator, I want role-based login (doctor, admin), so that patient data is access-controlled. | High | 5 | S2 |
| PB-10 | E4 Clinical Web App | As a radiologist, I want to upload an X-ray and receive a draft report, so that I can start my review immediately. | High | 8 | S3 |
| PB-11 | E4 Clinical Web App | As a radiologist, I want an image viewer with a heatmap overlay, so that I can inspect the evidence on the X-ray. | High | 5 | S5 |
| PB-12 | E4 Clinical Web App | As a radiologist, I want to edit the draft and approve the final report, so that I stay in control of what is issued. | High | 5 | S6 |
| PB-13 | E4 Clinical Web App | As a radiologist, I want an evidence panel per finding (confidence, heatmap, similar cases), so that I can judge how far to trust it. | Medium | 5 | S6 |
| PB-14 | E4 Clinical Web App | As an administrator, I want version history and an audit log of every change, so that edits are traceable. | Medium | 5 | S7 |
| PB-15 | E4 Clinical Web App | As a radiologist, I want to export the approved report as a PDF, so that it can be shared or filed. | Low | 3 | S8 |
| PB-16 | E4 Clinical Web App | As a safety officer, I want a decision-support notice and mandatory clinician sign-off, so that AI output is never issued unreviewed. | Medium | 2 | S7 |
| PB-17 | E5 Evaluation | As a researcher, I want scripts for BLEU, ROUGE, CheXbert F1, RadGraph F1 and hallucination rate, so that results are consistent. | High | 8 | S7 |
| PB-18 | E5 Evaluation | As a researcher, I want an ablation study (baseline, retrieval, verifier, full system), so that each module's contribution is clear. | High | 8 | S10 |
| PB-19 | E5 Evaluation | As a researcher, I want error analysis and a final evaluation on MIMIC-CXR, so that failure cases are documented. | High | 8 | S11 |
| PB-20 | E6 Delivery and Docs | As a developer, I want a Docker-based deployment, so that the application runs on any machine. | Medium | 5 | S10 |
| PB-21 | E6 Delivery and Docs | As a reviewer, I want a project report, README and API documentation, so that the work is reproducible. | Medium | 5 | S11 |
| PB-22 | E6 Delivery and Docs | As a researcher, I want an IEEE-format paper draft, so that the work can be submitted to a conference or workshop. | Medium | 8 | S11-S12 |
| PB-23 | E6 Delivery and Docs | As a team, I want a prepared demo with sample cases, so that the final review runs smoothly. | Medium | 3 | S12 |
| PB-24 | E0 Foundation | As a developer, I want a monorepo with Docker Compose, CI and linting, so that the team can run and test the product with one command. | High | 5 | S1 |
| PB-25 | E4 Clinical Web App | As a radiologist, I want a worklist with status filters, search and live processing status, so that I can find and open the next study quickly. | High | 8 | S4 |
| PB-26 | E7 Dashboard and Admin | As an administrator, I want a dashboard of workload, turnaround, flag and override rates, so that I can see how the system performs. | Medium | 8 | S8 |
| PB-27 | E7 Dashboard and Admin | As an administrator, I want to manage users and read an exportable audit log, so that access and actions are accountable. | Medium | 5 | S8 |
| PB-28 | E0 Foundation | As a developer, I want a design system (tokens, light and dark themes, status components) and app shell, so that every screen is consistent and accessible. | High | 5 | S1 |
| PB-29 | E7 Dashboard and Admin | As a reviewer, I want a Model Insights page showing the ablation results, so that the research evidence is visible in the product. | Low | 3 | S10 |

## Releases

| Release | Timeline | Goal, backlog items, exit criteria |
|---|---|---|
| R1: Working product on the mock model | Sprints 1-4 (Weeks 1-8), 23 Nov 2026 to mid-Jan 2027 | Goal: a doctor logs in, uploads an X-ray and sees live processing and the draft in the worklist; data pipeline, baseline and classifier started. Backlog: PB-01 to PB-04, PB-09, PB-10, PB-24, PB-25, PB-28. Exit: login by role, upload to draft end to end, worklist with filters. |
| R2: Full clinician workflow (beta) | Sprints 5-9 (Weeks 9-18), mid-Jan to late Mar 2027 | Goal: complete review workspace, dashboard and admin, with verification and retrieval integrated. Backlog: PB-05 to PB-08, PB-11 to PB-17, PB-26, PB-27. Exit: a doctor can review, edit, approve and export a report with evidence; admin and dashboard screens work. |
| R3: Final release | Sprints 10-12 (Weeks 19-24), late Mar to early May 2027 | Goal: ablation and final evaluation, Model Insights, Docker deployment, documentation, paper and demo. Backlog: PB-18 to PB-23, PB-29. Exit: final metrics, deployment, paper draft and demo delivered. |

## Sprint plan

| Sprint (Release) | Weeks | Goal (backlog items) |
|---|---|---|
| S1 (R1) | 1-2 | Foundation: monorepo, CI, design system, app shell; data pipeline (PB-01, PB-24, PB-28) |
| S2 (R1) | 3-4 | Login with roles; baseline report generator (PB-02, PB-09) |
| S3 (R1) | 5-6 | Upload, background processing with mock model, live status; classifier (PB-03, PB-10) |
| S4 (R1) | 7-8 | Worklist with filters and live rows; Grad-CAM heatmaps (PB-04, PB-25) |
| S5 (R2) | 9-10 | Image viewer with heatmap overlay; finding verification (PB-05, PB-11) |
| S6 (R2) | 11-12 | Report editor and evidence panel; retrieval index (PB-06, PB-12, PB-13) |
| S7 (R2) | 13-14 | Versions, audit and sign-off; evaluation scripts (PB-14, PB-16, PB-17) |
| S8 (R2) | 15-16 | PDF export, dashboard, admin and audit log screens (PB-15, PB-26, PB-27) |
| S9 (R2) | 17-18 | Retrieval-grounded generation and retrieved-case signal (PB-07, PB-08) |
| S10 (R3) | 19-20 | Ablation study, Docker deployment, Model Insights (PB-18, PB-20, PB-29) |
| S11 (R3) | 21-22 | Error analysis, final evaluation, report and docs; paper drafting (PB-19, PB-21, PB-22) |
| S12 (R3) | 23-24 | Paper, demo preparation and final submission (PB-22, PB-23) |

## Two tracks
Product track (dashboard, backend, design system) and ML track (data, models, evaluation) run in parallel from Sprint 1. The mock `ModelProvider` means the product never waits for the model. See `docs/BUILD_PLAN.md` for the technical phases and Claude Code prompts.
