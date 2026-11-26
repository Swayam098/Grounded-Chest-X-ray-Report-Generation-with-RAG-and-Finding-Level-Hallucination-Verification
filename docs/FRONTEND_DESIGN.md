# Frontend Design Specification (apps/web)

Visual reference: `docs/MOCKUP.md` (three screens). This spec wins on any conflict.

The dashboard is the main deliverable. It must look and feel like a real clinical product: calm, precise, fast, and trustworthy. This document is the design source of truth; build to it.

## 1. Design principles
1. **Evidence before prose.** Every statement the AI makes is one click from its evidence (heatmap, signals, similar cases).
2. **The clinician is in control.** Accept, reject, edit and approve are always obvious, reversible (until approval) and never automatic.
3. **Calm density.** Radiologists work for hours: low visual noise, high information density, generous contrast, no decoration that does not carry meaning.
4. **Needs-attention first.** Surfaces sort and highlight what requires a human decision (uncertain and removed findings, unreviewed studies).
5. **Never colour alone.** Status = colour + icon + text label (+ line style). WCAG 2.1 AA minimum.
6. **Fast and keyboard-first.** The review workspace is fully operable without a mouse.
7. **Honest by default.** Show confidence, uncertainty and model version; show the decision-support notice; never hide removed findings.

## 2. Visual language

### 2.1 Colour tokens (CSS variables in `src/styles/tokens.css`, mapped into Tailwind)
| Token | Light | Dark |
|---|---|---|
| `--bg` | `#F6F8FA` | `#0B1220` |
| `--surface` | `#FFFFFF` | `#121A2B` |
| `--surface-2` | `#F0F3F7` | `#18233A` |
| `--border` | `#E2E8EE` | `#253350` |
| `--text` | `#0F172A` | `#E6EDF5` |
| `--text-muted` | `#5B6B7B` | `#93A4B8` |
| `--primary` | `#0B7684` | `#2BC0D3` |
| `--primary-hover` | `#095F6A` | `#5AD3E2` |
| `--primary-soft` | `#E3F4F6` | `#0F2F38` |
| `--focus-ring` | `#0B7684` | `#5AD3E2` |

**Status tokens** (each has `fg`, `bg`, `border`):
| Status | Light fg / bg | Dark fg / bg | Icon | Extra cue |
|---|---|---|---|---|
| supported | `#14683F` / `#E6F5EC` | `#3DD68C` / `#12301F` | `check-circle-2` | solid border |
| uncertain | `#8A5A00` / `#FFF4DB` | `#F5B942` / `#3A2A0A` | `help-circle` | dashed border |
| removed | `#C53030` / `#FDE8E8` | `#FF6B6B` / `#3B1417` | `x-circle` | struck-through text |
| info | `#2B6CB0` / `#E6F0FB` | `#63B3ED` / `#10263F` | `info` | |

Workspace default theme is **dark** (reading-room standard); dashboard and worklist default to the user's system theme. Light-theme values above were checked for white-on-primary and status text on tinted backgrounds. All tokens must pass 4.5:1 contrast for text and 3:1 for UI components in both themes.

**Heatmap:** one perceptual colormap (inferno-style) at user-controlled opacity (default 45%), plus a 2 px bounding-box outline in the finding's status colour.

### 2.2 Typography
Inter (UI) and JetBrains Mono (accession numbers, ids, numeric tables). Scale: 12 / 13 / 14 (base) / 16 / 20 / 24 / 32 px; line-height 1.5 body, 1.25 headings; report text 15px / 1.65. Tabular numerals for all metrics.

### 2.3 Spacing, shape, depth, motion
4 px grid. Radii 6 (controls), 10 (cards), 14 (modals). Borders over shadows; one soft shadow level for floating layers (popovers, modals). Motion 120-200 ms ease-out for state changes; no motion that is not informative; honour `prefers-reduced-motion`.

### 2.4 Iconography
`lucide-react`, 16 px in dense UI, 20 px in navigation, 1.75 stroke. Every icon-only button has an `aria-label` and tooltip.

## 3. App shell and navigation
- **Left sidebar** (collapsible, 240 px / 64 px): Dashboard, Worklist, Model Insights; Admin group (admin only): Users, Audit log; Settings at the bottom. Active item uses `--primary-soft` plus a text-weight change.
- **Top bar:** global search (accession or patient ref), upload button, theme toggle, notification bell (processing finished, failures), user menu.
- **Command palette** (`Ctrl/Cmd+K`, `cmdk`): jump to a study by accession, open pages, upload, toggle theme, show shortcuts.
- **Breadcrumbs** on deep pages (Worklist / CXR-2026-000123).
- Persistent **decision-support notice** strip inside the workspace: "Decision support only. A clinician must review and approve this report."

## 4. Screens

### 4.1 Login (`/login`)
Split layout: left brand panel (product name, one-line value statement, subtle X-ray line art, no stock photos), right card with email, password (show/hide), "Sign in". States: loading, invalid credentials, locked out (with retry-after), session expired banner. In demo environments show a "Use demo doctor / admin" helper. Autofocus email; Enter submits.

### 4.2 Dashboard (`/dashboard`)
Header: greeting, date-range select (7 / 30 / 90 days).
- **KPI row (5 cards):** Studies, Awaiting review, Approved, Avg turnaround, Override rate. Each shows value, delta vs previous period and a sparkline.
- **Row 2:** Studies per day (area chart) and Finding status distribution (horizontal stacked bar: supported / uncertain / removed, with counts and icons in the legend).
- **Row 3:** **Needs your attention** list (studies with uncertain findings, oldest first, row click opens the workspace) and **Top findings** (bar chart).
- **Row 4:** Recent activity feed (from audit events, last 10) and system status chip.
- Empty state for a fresh install: illustration, "Upload your first X-ray" button, and a "Load demo data" hint for demo mode.
- All charts have accessible tables (toggle "View as table") and tooltips.

### 4.3 Worklist (`/worklist`)
- **Status tabs with counts:** All, Processing, Ready for review, In review, Approved, Failed.
- **Toolbar:** search, date range, "Has uncertain findings" toggle, density toggle (comfortable / compact), column visibility.
- **Table columns:** thumbnail (48 px), Accession (mono), Patient (ref, age, sex), Uploaded (relative, exact on hover), Status pill, Flags (three small count chips with icons: supported / uncertain / removed), Assigned, Actions.
- **Live rows:** a processing row shows a progress bar and the current stage (preprocessing, retrieval, generation, verification, finalizing) updated through SSE; it flips to "Ready for review" with a subtle highlight when done. Failed rows show the error and a **Retry** button.
- **Interactions:** sortable columns, keyboard navigation (Up/Down, Enter opens, `/` focuses search), hover quick preview (large thumbnail popover), server-side pagination (25 / 50 / 100), URL-synced filters.
- **Upload dialog (drawer from the right):** drag-and-drop zone (PNG/JPEG, size hint), multi-file queue with per-file progress and inline validation errors, metadata form (patient ref with "do not enter names" helper text, age, sex, clinical note), "Upload and process".
- Empty and filtered-empty states with a clear next action.

### 4.4 Review workspace (`/studies/[id]`) , the hero screen

**Layout (desktop >= 1280 px):** two resizable panes. Left: viewer (flex). Right: review panel (default 480 px, min 380, max 680, width remembered).

**Header strip:** back arrow, accession (mono), patient chip (ref, age, sex), status pill, model version chip with tooltip ("mock-0.1 / processed in 2.1 s"), version selector (v1 model, v2 ... with author), overflow menu (export PDF, view audit trail, copy link).

**Viewer (left):**
- Vertical tool rail: Pan/Zoom, Window/Level (drag adjusts brightness and contrast), Invert, Flip, Rotate, Reset, Fit, Fullscreen, **Compare** (split view with a similar case).
- Layers: original image, heatmap layer (RGBA PNG), annotation layer (SVG bounding boxes). The selected finding's box and heatmap are shown; others are dimmed or hidden.
- **Heatmap controls (floating, bottom-left):** toggle (`H`), opacity slider (`[` and `]`), "Show all findings" toggle, finding selector.
- Interactions: wheel zoom around the cursor, drag to pan, double-click to fit, pinch on touch, minimap when zoomed. Info overlay: zoom %, W/L values, image size.
- Performance: CSS transforms on a stacked layer container (no per-frame redraw); lazy-load heatmaps; downscaled preview first then full image.

**Review panel (right):** three tabs: **Report**, **Findings**, **Cases**.

*Header of the panel:* summary chips with icons and counts (supported / uncertain / removed) that also filter; "N need your review" call-out.

*Report tab:*
- TipTap editor with two sections, **Findings** (one sentence per paragraph) and **Impression**.
- Each model-authored sentence has a left gutter status icon and a subtle status underline (solid / dashed; removed shown struck-through and dimmed). Hovering a sentence highlights its box in the viewer; clicking selects the finding.
- Clinician-typed sentences show a person icon ("added by you").
- Inline actions on the selected sentence: Accept, Reject, Restore (for removed), Edit.
- **Evidence strip (sticky under the editor, shows the selected finding):** label and laterality, status badge, combined confidence meter, three signal bars (Classifier, Case agreement, Localisation) with tooltips explaining each, buttons Accept / Reject, a note field for overrides, and "View heatmap" and "See similar cases" links.
- Autosave every 2 s after typing stops with a visible state ("Saving...", "Saved 12:04", "Offline, will retry"); handles `VERSION_CONFLICT` with a banner "This report changed elsewhere" and **Reload** or **Compare** actions.

*Findings tab:* cards sorted needs-attention first (uncertain, then removed, then supported). Card: status icon and badge, label, laterality, confidence meter, mini signal bars, decision state (Pending / Accepted / Rejected). Expand for **Evidence** with sub-tabs *Signals* (bars plus plain-language explanation), *Heatmap* (thumbnail with "Show on image"), *Similar cases* (top 3).

*Cases tab:* ranked similar cases: thumbnail, similarity %, report snippet, matching findings chips. **Compare** opens the split viewer with that case's image and report beside the current study; matching findings are highlighted in both reports.

**Sticky action bar (bottom of panel):** save state, version number, **Export PDF** (draft watermark until approved), primary **Review and approve**.

**Approve modal:** checklist with live status: "All uncertain findings reviewed (n remaining)" (warning, not a blocker), "Removed findings reviewed", an unchecked **attestation checkbox** ("I have reviewed the image and this report and take clinical responsibility for it"), summary of changes since v1 (counts of edits, accepted, rejected), buttons Cancel / **Approve and sign**. After approval: report locks, banner "Approved by Dr. X on <time>", editing disabled, **Reopen for changes** (asks for a reason) and Export PDF become available.

**Keyboard shortcuts (shown in a `?` overlay):** `J` / `K` next / previous finding, `A` accept, `R` reject, `U` restore, `H` toggle heatmap, `[` `]` opacity, `I` invert, `F` fit, `Z` zoom tool, `C` compare, `Ctrl+S` save, `Ctrl+Enter` open approve modal, `Esc` close overlay, `?` shortcuts.

**States:** processing (skeleton viewer plus live stage stepper), failed (error card with Retry), draft ready (subtle "New draft" toast), approved (read-only).

**Responsive:** 1024-1279 px: panel becomes a bottom drawer toggle; below 1024 px: stacked layout (viewer, then tabs), read-only editing disabled with a message "Use a larger screen to edit and approve".

### 4.5 Version history and diff
Drawer from the header's version selector: timeline of versions (author, time, change note, status). Select two versions to see a **word-level diff** (added green with plus icon, removed red with minus icon and strikethrough). Restore is done by editing (a new version), never by rewriting history.

### 4.6 Model Insights (`/insights`)
Explains the research behind the product for reviewers and clinicians.
- Pipeline diagram (Retrieve, Generate, Verify) with one-line explanations.
- **Ablation table** (Baseline, + Retrieval, + Verifier, Full system) with metrics BLEU-4, ROUGE-L, CheXbert F1, RadGraph F1, hallucination rate; best value per column highlighted with a bold weight and a small trophy icon; "Preliminary results" badge while placeholders are present.
- Grouped bar chart for hallucination rate and CheXbert F1; dataset and model-version footnote; link to methodology.

### 4.7 Admin (`/admin/users`, `/admin/audit`) , admin role only
- **Users:** table (name, email, role, status, last login), create-user dialog (role select, generated password), deactivate toggle, reset password; confirmation dialogs for destructive actions.
- **Audit log:** filter bar (actor, action, entity, date range), table (time, actor, role, action, entity, summary), row expand shows a before/after JSON diff, **Export CSV**, pagination. Read-only; empty and loading states.
- **System status card:** API, database, Redis, storage health from `/ready`.

### 4.8 Settings (`/settings`)
Profile (name, email, role), Appearance (system / light / dark, density), Viewer defaults (heatmap opacity, default tool), Keyboard shortcuts reference, Sign out.

## 5. Component inventory
Build in `components/` with Storybook stories or documented examples. Primitives from shadcn/ui, customised to tokens.

| Group | Components |
|---|---|
| Layout | `AppShell`, `Sidebar`, `TopBar`, `PageHeader`, `Breadcrumbs`, `ResizablePanels` |
| Feedback | `StatusBadge` (supported / uncertain / removed / study statuses), `ConfidenceMeter`, `SignalBars`, `Toast` (sonner), `Banner`, `EmptyState`, `ErrorState`, `Skeleton*` |
| Data | `DataTable` (sort, filter, pagination, density), `KpiCard`, `Sparkline`, `AreaChartCard`, `StackedBarCard`, `BarChartCard`, `Timeline`, `DiffView` |
| Worklist | `StudyRow`, `StageProgress`, `UploadDrawer`, `DropZone`, `FilterBar` |
| Viewer | `ImageViewer`, `ViewerToolRail`, `HeatmapLayer`, `BBoxLayer`, `HeatmapControls`, `CompareView`, `Minimap` |
| Review | `ReportEditor` (TipTap with `FindingSentence` node), `EvidenceStrip`, `FindingCard`, `FindingList`, `SimilarCaseCard`, `ApproveDialog`, `VersionDrawer`, `SaveIndicator`, `DecisionSupportNotice` |
| Admin | `UserTable`, `UserDialog`, `AuditTable`, `AuditRowDetail`, `HealthCard` |
| Misc | `CommandPalette`, `ShortcutsOverlay`, `ThemeToggle`, `UserMenu` |

`StatusBadge` and `ConfidenceMeter` are the most reused; build and document them first.

## 6. Data fetching and state
- **TanStack Query** for all server state. Query keys: `['studies', filters]`, `['study', id]`, `['report', id]`, `['findings', id]`, `['similar', id]`, `['analytics', range]`, `['audit', filters]`.
- **Types** come from the generated `src/types/api.d.ts` (`pnpm gen:api`); typed client in `lib/api`.
- **SSE hook** `useStudyEvents(id)` updates the query cache on `job.*` events; the worklist subscribes for rows that are `processing`.
- **Optimistic updates** for finding decisions with rollback on error.
- **Report autosave:** debounce 2 s, send `base_version`; on `VERSION_CONFLICT` open the conflict banner; keep a local draft in memory until saved.
- **Zustand `useViewerStore`:** zoom, pan, window/level, invert, heatmap on, opacity, selected finding, compare case. Only preferences (opacity, theme, density, panel width) persist (localStorage).
- **Auth:** access token in memory, refresh through the cookie; a 401 triggers one silent refresh then redirect to `/login?expired=1`. Route guards in middleware plus server-side checks.

## 7. Empty, loading and error states (required on every data view)
Loading: skeletons that match the final layout (no spinners alone). Empty: icon, one sentence, one primary action. Error: plain-language message, request id, **Retry**. Permission: "You do not have access" with a link home. Offline: banner and queued save for the report.

## 8. Accessibility
- WCAG 2.1 AA; visible focus rings (`--focus-ring`, 2 px offset); logical tab order; skip-to-content link.
- Status never by colour alone; icons have text equivalents; charts have table alternatives.
- Dialogs trap focus and restore it on close; `aria-live="polite"` for save state and job progress.
- The workspace is fully keyboard-operable; shortcuts do not trigger while typing in the editor.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`; minimum target size 32 px (44 px on touch).

## 9. Performance budget
Dashboard LCP under 2 s on a mid-range laptop; viewer pan and zoom 60 fps; route-level code splitting (viewer and editor loaded only in the workspace); charts lazy-loaded; images served with correct sizes (thumbnail vs full); no layout shift on status updates.

## 10. Folder structure
```
apps/web/src/
├── app/
│   ├── (auth)/login/
│   └── (app)/
│       ├── dashboard/  worklist/  insights/  settings/
│       ├── studies/[id]/
│       └── admin/users/  admin/audit/
├── components/{ui,layout,common,charts,worklist,viewer,review,admin}/
├── hooks/            # useStudyEvents, useAutosave, useShortcuts, useDebounce
├── stores/           # viewerStore.ts, preferencesStore.ts
├── lib/              # api/, auth/, sse.ts, format.ts, a11y.ts, utils.ts
├── styles/           # tokens.css, globals.css
└── types/            # api.d.ts (generated), domain.ts
```

## 11. Design QA checklist (run before every release)
- [ ] Both themes: contrast checked, no hard-coded colours outside tokens
- [ ] Every screen has loading, empty, error, permission states
- [ ] Status shown with icon + text + colour everywhere
- [ ] Keyboard-only run through the full review flow
- [ ] Focus visible and logical; dialogs trap and restore focus
- [ ] Resize 1024, 1280, 1440, 1920: no overflow or clipped controls
- [ ] Autosave, conflict and offline behaviours verified
- [ ] axe reports no serious violations
- [ ] Decision-support notice present in the workspace and PDF
- [ ] Copy reviewed: plain language, no diagnostic claims
