# UI Mockup (visual reference)

Live canvas (view only, three screens): https://claude.ai/artifact/YQzfrotRb4wnRTwFNARJTa

Copies of the artboard markup are in `docs/mockup/` (`dashboard`, `worklist`, `review-workspace`). They are **visual references only**: static HTML in a design-canvas format, with sample data. Do not ship them; rebuild each screen in Next.js following `docs/FRONTEND_DESIGN.md`.

## What the mockup shows
- **Dashboard (light):** dark sidebar, KPI cards, studies-per-day bars, finding-status stacked bar with icon + label legend, "Needs your attention" list.
- **Worklist (light):** status tabs with counts, search and "has uncertain findings" filter, table with a live-processing row (stage + progress bar), flag chips per row.
- **Review workspace (dark):** decision-support strip, header with accession, patient chip, status and model version; viewer with heatmap blob, dashed bounding box and controls; right panel with Report/Findings/Cases tabs, status summary chips, report sentences with gutter icons (supported solid, uncertain dashed, removed struck through), selected-finding evidence card with three signal bars and Accept/Reject, sticky save bar with Export PDF and Review and approve.

## Rules to carry into the real build
- Use the tokens in `FRONTEND_DESIGN.md` (the mockup uses the corrected, AA-checked light values).
- Status is always icon + label + colour/line style.
- The mockup X-ray is a drawn placeholder; the real viewer shows the uploaded image with a server-generated heatmap layer.
- Anything in the mockup that conflicts with `FRONTEND_DESIGN.md` loses to the spec.
