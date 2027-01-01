# Raw Source Index — 2027-01-01 Bootstrap

Immutable record of the repository files consulted when compiling this wiki. Do not edit after creation; add a new raw file instead.

- **Source commit:** `74c76caa66d7f907fdf58bca930253f52f6b435a`

## Files consulted

- `README.md` — course overview, learning path, feature list, quality gates, file structure, limitations, docs table.
- `docs/CONTENT_MODEL.md` — lesson schema fields, quiz/animation rules, JSON-only pipeline, add-a-lesson workflow.
- `docs/PROGRESS_ARCHITECTURE.md` — localStorage/export/Supabase progress design, migration SQL, auth.js behaviour, stale "what needs to be built" checklist.
- `docs/IMPLEMENTATION_PLAN_2026-12.md` — approved D1–D6 decisions, phases P0–P4, execution notes with deviations and shipped counts.
- `docs/SUSTAINABILITY_PROCESS.md` — freshness bot, UI badges, quarterly audit, CI job descriptions, version-bump lockstep.
- `docs/lesson.schema.json` — JSON Schema for lessons, quiz, question types, animation, labChecks, tracks, capstone.
- `docs/RELEASE_NOTES.md` — P4 release entry listing shipped modules, capstones, and counts.
- `index.html` — script load order and shell entry point.
- `sw.js` — service worker cache version, SHELL precache list, caching strategies.
- `manifest.webmanifest` — PWA manifest metadata.
- `course-data.js` — `COURSE_DATA` level metadata only and `meta.version` 2.7.0.
- `loader.js` — JSON-first overlay logic, manifest whitelist, sorting, boot promise.
- `quiz-system.js` — question types, shuffle, scoring, review mode hooks.
- `review-queue.js` — SM-2-lite spaced-review queue semantics.
- `main.js` — progress storage keys, export/import, placement test, learning paths.
- `lessons/manifest.json` — generated manifest of 30 lesson JSON files.
- `lessons/**/*.json` — file listing confirming 30 lesson JSON files across 5 levels.
- `scripts/` — tooling inventory: `extract-lessons.mjs`, `validate-lessons.mjs`, test harnesses, freshness scripts, lint/smoke scripts.
- `.github/workflows/ci.yml` — 7 CI jobs and their commands.
- `.github/workflows/freshness.yml` — weekly schedule, workflow_dispatch, PR advisory trigger.
- `tests/smoke.mjs`, `tests/offline.mjs` — browser smoke and offline reload test headers.
- `capstones/*/` — file listing of four capstone project folders.
