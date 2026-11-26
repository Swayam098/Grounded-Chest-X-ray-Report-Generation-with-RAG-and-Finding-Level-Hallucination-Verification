# cxr-verify

Clinician-facing web application for **grounded and verified chest X-ray report drafting**.

Upload a chest X-ray, get a draft report grounded in similar past cases, see every finding marked **supported**, **uncertain** or **removed** with visual evidence, then edit, approve and export the report. Every change is recorded in an audit log.

> **Decision-support tool.** It does not diagnose. A clinician must review and approve every report. Use only de-identified data.

## Features

- Worklist with filters, search, drag-and-drop upload and live processing status
- Review workspace: X-ray viewer (zoom, pan, brightness/contrast, heatmap overlay), editable report, per-finding evidence panel
- Finding verification: status, confidence, classifier evidence, Grad-CAM heatmap, similar past cases
- Report versioning with diff, approval with sign-off, PDF export
- Dashboard with workload and quality metrics
- Role-based access (doctor, admin), audit log, user management

## Quick start

```bash
cp infra/.env.example infra/.env
make dev          # db, redis, api, worker, web
make seed         # demo users and sample studies (mock inference)
```

- Web: http://localhost:3000
- API docs: http://localhost:8000/docs
- Demo logins are printed by `make seed`.

## Repository

New here? Read `START_HERE.md`. See `CLAUDE.md` for the layout, commands and rules, and `docs/` for the specs.

## Team

Swayam Vijay Mehra and ____________ (SRMIST, Kattankulathur). Guide: ____________.
