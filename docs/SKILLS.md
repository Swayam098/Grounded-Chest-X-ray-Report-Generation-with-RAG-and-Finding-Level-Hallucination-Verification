# Skills, Plugins and Tooling Policy for Claude Code

Third-party skills are useful but they are **suggestions to the agent, not authority**. Order of precedence when instructions conflict:

1. `CLAUDE.md` hard rules (clinical safety, data rules, RBAC, audit)
2. `docs/*.md` specs (`FRONTEND_DESIGN.md`, `API.md`, ...)
3. Skills and plugins

A skill must never change: design tokens and contrast rules, "status = icon + label + colour", the decision-support notice, accessibility requirements, the API contract, tests, audit events, or the data rules.

## Install (inside the repo, once; read each `SKILL.md` before trusting it)

| Purpose | Skill | Install |
|---|---|---|
| UI taste (anti generic-AI look) | **taste-skill** (`design-taste-frontend`) | `npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"` |
| UI review and polish | **impeccable** (`/impeccable audit`, `critique`, `polish`) | `/plugin marketplace add pbakaus/impeccable` then `/plugin install impeccable@impeccable` |
| Code size and over-engineering | **ponytail** | `/plugin marketplace add DietrichGebert/ponytail` then `/plugin install ponytail@ponytail` |
| Prose clean-up (README, docs, UI copy) | **unslop** (prose only) | `npx skills add https://github.com/cursor/plugins --skill unslop --agent claude-code -y` |
| Codebase knowledge graph | **graphify** | `uv tool install graphifyy` then `graphify install` (in Claude Code: `/graphify .`) |
| Official frontend plugin (optional) | **frontend-design** | `/plugin install frontend-design@claude-plugins-official` |
| Browser control and screenshots | **Playwright MCP** | `claude mcp add playwright -s user -- npx -y @playwright/mcp@latest --isolated` |
| Security review | **/security-review** (Anthropic) | see github.com/anthropics/claude-code-security-review |

Use **one** primary visual-design skill (taste-skill). Do not stack several UI generators (taste-skill + frontend-design + ui-ux-pro-max): they push in different directions. Use impeccable as a reviewer, not a second generator.

## How to use each one on this project

### taste-skill
- Use for every new screen in `apps/web` (Phases 5 to 8).
- Set its dials for a clinical dashboard: **low variance (3-4), low motion (2-3), high density (7-8)**. Dial names differ by version (VARIANCE, MOTION, DENSITY / VISUAL_DENSITY); edit them at the top of its `SKILL.md`.
- Ignore any suggestion that conflicts with `FRONTEND_DESIGN.md`: no decorative animation, no gradients as decoration, no replacing the specified tokens, no hiding data for looks.
- Compare every finished screen with `docs/MOCKUP.md` and the three files in `docs/mockup/`.

### impeccable
After each screen: `/impeccable audit`, then `/impeccable critique`, then `/impeccable polish`. Apply fixes that agree with the spec; list any you reject and why.

### ponytail
- Goal: fewer needless abstractions. Independent testing found real but smaller savings than advertised, so treat it as a reviewer.
- Implementation: use **lite** mode or leave it off. The specs are intentionally complete; "write less" must never cut required features, tests, audit events, validation or accessibility. Say "stop ponytail" if it does.
- Use `/ponytail-review` on each diff before merging.

### unslop
- Prose only: README, docs, empty-state text, error messages, PDF template text, demo script. Run it manually (`/unslop`) on the final draft.
- Never run it on code. Keep the clinical wording precise; do not "humanise" safety text.

### graphify
- Run `/graphify .` from the **repo root only** after Phase 2, when there is code worth mapping; refresh after big changes.
- Add a `.graphifyignore` with `data/`, `node_modules/`, `.next/`, `ml/runs/`, `ml/indexes/`, `*.dcm`, `.env`.
- **Never point it at `$DATA_ROOT` or any dataset.** It sends file contents to a model, which the MIMIC data use agreement forbids.
- `graphify claude install` edits `CLAUDE.md` and `.claude/settings.json`. Review the diff and **keep our deny rules**.

### Playwright MCP
Open the running app, take screenshots at 1024, 1280, 1440 px in light and dark, and compare with the mockup. Use only the seeded demo data (IU X-ray and synthetic), never MIMIC.

### /security-review and /review
Run `/security-review` at the end of Phases 1, 3 and 9, and `/review` before every merge.

## Which skill when

| Phase | Use |
|---|---|
| 0-4 backend | ponytail (lite) or off, `/review`, `/security-review` at the end of 1 and 3 |
| After Phase 2 | graphify (once, then refresh) |
| 5-8 frontend | taste-skill, Playwright MCP, impeccable audit/critique/polish per screen, unslop on copy |
| 9 polish | impeccable audit, `/ponytail-review`, `/security-review`, axe checks, unslop on docs |
| ML track | no UI skills; synthetic fixtures only; `/review` |

## Safety notes
- Skills and plugins can run hooks and shell commands. Install only from the sources above, read the files first, install per project, and remove anything you do not use.
- Skills never get access to datasets, `.env` or credentials.
- If a skill's output conflicts with this repo's rules, follow the rules and say so in your reply.

## Kickoff prompt (paste once, after installing the skills)
> Read `CLAUDE.md`, `docs/SKILLS.md`, `docs/FRONTEND_DESIGN.md` and `docs/MOCKUP.md`. List which skills and plugins are installed and which are missing. Follow the precedence in `docs/SKILLS.md`: hard rules first, then the specs, then skills. For UI work use taste-skill with the dials set for a dense, low-motion clinical dashboard, and review each finished screen with impeccable audit, critique and polish. Use ponytail only as a reviewer or in lite mode, unslop only on prose, and graphify only on this repo after Phase 2 (never on any dataset). Do not write code yet: summarise the plan in 10 bullets, then wait for Prompt 1 from `docs/BUILD_PLAN.md`.
