# GenAI Course — Wiki Index

The **Generative AI & Machine Learning Course** is a static, no-build-step browser course that takes learners from AI/ML foundations through applied ML, deep learning and transformers, LLM systems, and a research-topics tier (agents, MCP, LangGraph, red-teaming, and four capstone projects). It runs real Python in the browser via Pyodide, ships 30 JSON-authored lessons in 5 levels with 171 quiz questions across four question types and 15 interactive animations, and adds spaced review, offline PWA support, per-lesson freshness badges, capstone self-grade rubrics, notebook export, provider variants, and an optional Supabase progress-sync layer. Lesson JSON files under `lessons/` are the single source of truth; `lessons/manifest.json` and `lessons-fallback.js` are generated from them.

## Concepts

| Entity | Description |
|---|---|
| [Course Structure](entities/concepts/course-structure.md) | The 5-level, 30-lesson ladder, four capstones, and the standalone quantum-course track |
| [Content Model](entities/concepts/content-model.md) | JSON-only lesson schema, quiz/animation shapes, generated manifest and fallback, loader overlay |
| [Assessment and Review](entities/concepts/assessment-and-review.md) | Quiz types and scoring, spaced review, capstone rubrics, certificate, placement test |
| [Progress and PWA](entities/concepts/progress-and-pwa.md) | Three-layer progress persistence and the offline service-worker/cache architecture |
| [Freshness and Validation](entities/concepts/freshness-and-validation.md) | `lastVerified` policy, weekly freshness bot, version-pin lint, CI release gates |

## Tools

| Entity | Description |
|---|---|
| [Lesson Tooling](entities/tools/lesson-tooling.md) | Node/Python scripts for extracting, validating, testing, and auditing lessons |
| [Runtime and Client Modules](entities/tools/runtime-and-client-modules.md) | Script load order and the browser modules behind the course UI, lab, and widgets |
| [CI and Release Gates](entities/tools/ci-and-release-gates.md) | GitHub Actions jobs, offline/a11y tests, and the release/version-bump ritual |

## People

| Entity | Description |
|---|---|
| — | No dedicated people entity pages yet; `docs/SUSTAINABILITY_PROCESS.md` names Chris Edwards as the freshness/quarterly-audit owner. |

## Open questions / gaps

- `docs/PROGRESS_ARCHITECTURE.md` still carries an unchecked "What needs to be built" checklist for `auth.js`, `auth-config.example.json`, and Supabase wiring that are already shipped (logged in `wiki/contradiction_log.md`).
- `docs/CONTENT_MODEL.md` lists 11 animation types "as of Phase 8", while `README.md` and `ai-animations.js` now ship 15 types — the doc list looks stale.
- `docs/lesson.schema.json`'s description still references `COURSE_DATA` / inline JS authoring from before the D6 JSON-only migration, and spaces out `labChecks`/`tracks`/`capstone` as optional P0 scaffold even though they are in active use.
- The standalone `quantum-course/` lesson keeps schema parity but sits outside the core manifest, freshness bot, and UI badges; ownership of its freshness is unclear.

Last updated: 2027-01-01 | Sources: README.md, docs/CONTENT_MODEL.md, docs/IMPLEMENTATION_PLAN_2026-12.md, docs/SUSTAINABILITY_PROCESS.md, docs/PROGRESS_ARCHITECTURE.md, lessons/manifest.json, index.html, sw.js
