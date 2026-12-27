# Sustainability Process

How we keep this course from drifting out of date. Points back to `CONTENT_ROADMAP.md` Tier 6.

**Owner (freshness, designated 2026-12-20):** Chris Edwards — repo owner (see `docs/RELEASE_NOTES.md` per-release owner line).
The owner runs the quarterly audit and owns the codeblock-manifest pipeline.
Unowned process = no process.
**Live since P2 (PLAN 2026-12 C1):**
- **Weekly freshness bot** — `.github/workflows/freshness.yml` runs Mondays 09:15 UTC (+ `workflow_dispatch`), classifies every core lesson in `lessons/manifest.json` from its `lastVerified` field via `scripts/check-freshness.mjs` (fresh <6 mo / stale 6–12 / critical >12, missing, invalid, or future-dated). Classification is **strict**: content block stamps never upgrade a missing/invalid field; they are only checked for postdating it. The standalone quantum lesson carries `lastVerified` for schema parity but is outside the bot report and UI badges (no core manifest entry). `scripts/freshness-bot.mjs` opens **one issue per critical lesson** (`stale-code` conventions, `<!-- freshness-bot:<id> -->` marker dedupe). Re-runs refresh only the bot-owned status block (`<!-- freshness-bot-status:start/end -->`), preserving maintainer notes; the bot never overwrites a body without that block and fails closed if GitHub listing fails. Lessons that become fresh/stale again — or vanish from the report — auto-close their issue. PRs touching stale lesson JSON get **one non-blocking advisory comment** (D3 — never blocks merge; forks skip the comment job since the token is read-only; inline edits are seen via the regenerated `lessons/**` JSON that `extract-lessons.mjs --check` requires).
- **Per-lesson UI badges** — “✓ verified YYYY-MM” chip (amber `⚠` when stale, red `✗` when critical, never a misleading ✓) in the sidebar (compact `✓ YYYY-MM`) and lesson header (full), rendered from the schema field by `freshness.js` (shared with the bot so they cannot disagree).
- **CI import-smoke leg** — `scripts/smoke-langchain-agents.py --strict-partners` executes the lesson imports against pinned floors on every PR.
- **Owner duties:** triage the bot's issues instead of hunting for drift. `lastVerified` is required in `docs/lesson.schema.json`; bump it whenever you re-verify a lesson (block “Last verified” stamps must not postdate it).
- **Local-only usefulness counter (C9):** each lesson has a “Was this lesson useful?” 👍/👎 widget stored in `localStorage` under `aiCourseUsefulness` (never synced to Supabase). Being local-only means **per device**: each lesson contributes at most one up/down vote per browser profile, and aggregate signal exists only when learners send exports or a maintainer reads a device (`JSON.parse(localStorage.getItem('aiCourseUsefulness'))`; exports include a `usefulness` summary).

**Live since P3 (PLAN 2026-12 B3/B4/C3/C4):**
- **Spaced review (C3):** missed questions persist additively in `progress.reviewQueue` (SM-2-lite 1/3/7 days; wrong resets to 1 day; correct graduates after 7 days). `review-queue.js` is pure/tested (`scripts/test-review-queue.mjs`); the sidebar Review surface and lesson-level "Review N due" button start a review quiz (`reviewMode`, capped at 10 due questions) that updates the queue instead of re-scoring the lesson. Exported/imported and synced via the existing progress payload.
- **Offline PWA (C4):** `manifest.webmanifest` + `icons/icon.svg` + `sw.js` + `pwa.js`. The service worker precaches the app shell, `lessons-fallback.js` and all 30 lesson JSON files at install; Pyodide runtime/packages are cached on demand under the versioned cache (`genai-v<version>`). `auth-config.json` is never cached and Supabase requests are not whitelisted. **When bumping `course-data.js` `meta.version`, bump `PWA.VERSION`, `sw.js` `CACHE_VERSION` and `certificate.js` `COURSE_VERSION` together** — `scripts/test-pwa.mjs` enforces the match and that the SHELL list covers every lesson in `lessons/manifest.json`.
- **Quarterly audit addition:** the capstone red-team set now carries `control` + `owasp` tags; re-run `--report` after model/tool changes and update tags when new controls are added.
- **P4 additions:** lessons are now JSON-only (edit `lessons/<level>/<id>.json` directly; run `node scripts/extract-lessons.mjs` to refresh manifest + offline fallback; `--check` fails on drift). New lesson modules: #6 AI-Assisted Engineering, #13 Multimodal LLMs, #14 Local & On-Device Models, #20 LLM Ops, #30 Capstone: MCP-Connected Agent (4 capstones; 4/4 is the new Portfolio-Complete+ tier). Context engineering (B5) lives in Lesson 15 Prompt Engineering. Capstone rubric self-grade UI (C6), .ipynb export (C7), provider variants (C8, defaults to OpenAI-compatible; add `data-variants` to opt in).

## Quarterly content audit (Roadmap T6.1)

Every quarter, take a half-day pass:

- [ ] Re-run every code example against the **pinned** versions in the lesson. Run `scripts/lint-version-pinning.js` first; resolve every unpinned `pip install`. Confirm the CI import-smoke leg (`scripts/smoke-langchain-agents.py --strict-partners`) and MCP smokes (`examples/mcp/client_smoke.py`, `examples/mcp/sdk_interop_smoke.py`) still pass.
- [ ] Bump the **"Last verified"** stamp on each touched code block to the current month.
- [ ] Spot-check 3 lessons (one per tier) for behavior changes in upstream libraries - has `langchain_openai`'s API changed? has Qiskit released a new major? (`pip index versions <pkg>` or the project's changelog.)
- [ ] Scan lessons making claims with citations (especially quantum-ML, Roadmap T4/T6.4) for retracted or superseded papers; update or hedge.
- [ ] Triage open `stale-code` issues from the weekly freshness bot (`node scripts/check-freshness.mjs --json` gives the current report; `node scripts/test-freshness.mjs` proves the bot against fixtures).
- [ ] Review any local-only usefulness signal available (learner-sent exports include `usefulness`; on a device, `localStorage.aiCourseUsefulness`). Treat it as anecdotal per-device feedback, not telemetry.
- [ ] Update the `meta.version` field in `course-data.js` (semver bump).
- [ ] Write a 5-bullet "What's changed since last quarter" entry in `docs/RELEASE_NOTES.md` (create it on first audit).

Triggered by:
- Calendar (every quarter)
- Major upstream release (LangChain minor, Qiskit major, new OpenAI embedding model)
- A burst of "out-of-date" issues (`docs/CONTENT_ROADMAP.md` T6.3)

## CI (Roadmap T6.2 + T6.5 + T6.6 + T6.7, plus P5)

`.github/workflows/ci.yml` runs **7 jobs** on every push/PR to `main`:

1. **Syntax** — `node --check` on all 17 JS source files (`freshness.js`, `usefulness.js`, `certificate.js`, `review-queue.js`, `pwa.js`, `rubric.js`, `notebook.js`, `provider-toggle.js`, `ai-animations.js`, `quiz-system.js`, `course-data.js`, `lessons-fallback.js`, `practical-examples.js`, `main.js`, `loader.js`, `auth.js`, `sw.js`).
2. **Version-pin lint** — `scripts/lint-version-pinning.js` flags every `pip install foo` without a version specifier (currently 0 unpinned).
3. **Schema validation** — `scripts/validate-lessons.mjs` validates all 30 core lessons + standalone quantum-course lessons against `docs/lesson.schema.json`.
4. **Manifest check** — `scripts/extract-lessons.mjs --check` (hash drift + stale files) + `scripts/test-loader.mjs` (JSON overlay harness, incl. the ai_introduction pilot) + unit tests: `scripts/test-freshness.mjs`, `scripts/test-quiz-types.mjs`, `scripts/test-p2-ui.mjs`, `scripts/test-review-queue.mjs` (C3), `scripts/test-pwa.mjs` (C4 shell/manifest/version sync), `scripts/test-p4-ui.mjs` (C6-C8 rubric/notebook/provider). Also verifies `lessons/manifest.json` + `lessons-fallback.js` are in sync with the JSON lessons (D6).
5. **Codeblocks** — installs the pinned scientific floor, runs `scripts/smoke-labchecks.mjs` (starter FAILS / solution PASSES under real Python) + `scripts/smoke-codeblocks.mjs` (compiles + Pyodide-import safety) + capstone red-team regression (`--redteam expected/redteam.json --report ...`: 19/19, no gaps, control/category/OWASP summaries, report rows carry attack labels) + the LangChain/LangGraph and MCP smokes + the capstone #4 MCP-agent golden-set + red-team regression (`capstones/mcp-agent/`).
6. **Smoke test** — the job installs the local `playwright` npm package + chromium and runs with `REQUIRE_BROWSER=1` so the browser leg can never silently skip; `tests/smoke.mjs` boots the course headlessly (Playwright + chromium), awaits the JSON overlay, renders every lesson (asserting the pilot lesson's content is non-empty), runs every quiz end-to-end, exercises one question of each new quiz type (`code-completion`, `ordering`, `mcq-code`), runs a spaced-review due flow, checks freshness badges + usefulness widget + certificate PNG/modal panel + reduced-motion path + `redteam-flow` + PWA wiring, starts every animation, and checks for console errors. Then `tests/offline.mjs` warms Pyodide, goes offline, reloads, and asserts all 30 lessons + the Pyodide lab still work from cache. Falls back to Node-only structure checks when Playwright isn't installed.
7. **Accessibility audit** — `tests/a11y.mjs` runs axe-core (`@axe-core/playwright`) against 15 page states (initial load, 7 representative lessons incl. prompt engineering + LangGraph + security + agent capstone, quiz in progress, code-completion + ordering questions and their answered states, completion modal + certificate panel, mobile viewport). Currently passing with 0 serious/moderate/critical violations against WCAG 2.0/2.1 AA.

A PR that fails any of these doesn't ship.

## Issue template for out-of-date code (Roadmap T6.3)

`.github/ISSUE_TEMPLATE/stale-code.md` - one tap for users to report a code sample that no longer runs against the current upstream version. Triage: if real, copy the example into the smoke test as a regression case, fix it, bump the "Last verified" stamp.

## Primary-source links (Roadmap T6.4)

Every claim that depends on an upstream paper (especially quantum advantage claims, llama-3 fine-tuning recipes, OpenAI release notes) should include a link to the primary source. When the source changes (retraction, new paper, docs reorg), audit the lesson's claim and update both the citation and the surrounding text.

## Accessibility audit (Roadmap T6.6)

The course passes the basics (`CRITICAL_REVIEW.md` A1-A6 fixes shipped in Phase 1):

- Keyboard activation on quiz options and nav items (Enter/Space)
- ARIA roles + `aria-label` on emoji-only buttons
- ARIA `valuenow/min/max` on the progress bar
- Skip-to-content link
- Esc + outside-click modal dismissal
- Adequate text contrast

For Phase 9 we want to run **axe-core** in CI alongside the smoke test:

```bash
npx -y @axe-core/playwright --with-deps chromium
node tests/a11y.mjs   # (to be written in Phase 9)
```

A stub for the future workflow step is in `.github/workflows/ci.yml`. Until the test file exists, axe-core runs locally via `npx @axe-core/cli http://localhost:8765/`.

## Content model & JSON schema (Roadmap T6.7)

See `docs/CONTENT_MODEL.md` and `docs/lesson.schema.json`. The schema documents the lesson shape so future tooling (CMS, linter, JSON-backed lessons) can validate edits before they ship. It is **enforced in CI** via `scripts/validate-lessons.mjs` (the `schema-validate` job). All 30 lessons currently pass.

To extract lessons to standalone JSON files for a future JSON-backed loader:
```bash
node scripts/extract-lessons.mjs   # writes lessons/<level>/<id>.json
```

## Progress persistence (Roadmap Phase 14)

See `docs/PROGRESS_ARCHITECTURE.md` for the social-login + server-side-storage design (Supabase Auth + PostgreSQL). The implementation lives in `auth.js` and `main.js`. Without `auth-config.json`, the course falls back to `localStorage` + export/import.