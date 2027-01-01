# Content Model

The course is **JSON-only** (decision D6): `lessons/<level>/<id>.json` files are the single source of truth for all 30 core lessons, validated by `docs/lesson.schema.json`. `lessons/manifest.json` (a sorted list of `{id, level, number, path, hash}`) and the generated offline fallback `lessons-fallback.js` are produced from those files.

## Lesson shape

Required fields include `id` (snake_case, unique), `title`, `subtitle`, `level` (`beginner|intermediate|advanced|expert|research`, matching the directory bucket), sequential `number` (1..N), `lastVerified` (`YYYY-MM`), `estimatedTime`, `difficulty` (1–5), `prerequisites` (lesson ids), `content` (HTML using `.lesson-section` blocks), `concepts`, `quiz`, and `animation`. Optional fields include `unlocked`, `labChecks` (max 5: `pyodide-assert`, `colab-assert`, or `mcq-code` with points and optional track), `tracks` (`builder`/`researcher`/`leader`, each `required|recommended|optional`), and `capstone`.

## Quiz rules

Quizzes need at least 5 questions and a reachable `passingScore` (typically 60, so the 5-question score ladder is 0/20/40/60/80/100). Four question types are supported and each scores 0/1: `multiple-choice` (exactly 4 options, one correct), `mcq-code` (spot-the-bug with a required `code` snippet), `code-completion` (one `___` blank plus trimmed/case-folded `answers[]`), and `ordering` (exactly 4 items and a `correctOrder` permutation of 0..3). Every question carries an `explanation`, `difficulty`, and a `concept` tag that must appear in `lesson.concepts`.

## Animations

`animation` is `{type, title, description, controls}`; `ai-animations.js` implements 15 types, including `mcp-flow`, `redteam-flow`, `build-transformer`, and `gradient-descent`. Unknown types fall back to a "coming soon" panel rather than throwing.

## Authoring workflow

Edit or create the JSON file, pin every `pip install` (with a `# Last verified: YYYY-MM` stamp), then run `node scripts/extract-lessons.mjs` to refresh the manifest and fallback. `--check` fails on hash drift or stale files. The runtime `loader.js` fetches the manifest and lessons, overlays JSON field-by-field over the generated fallback, inserts new manifest-whitelisted lessons ordered by `number`, and exposes `window.courseDataReady` for `main.js`. CI enforces extraction sync, schema validation (core and quantum-course), and lint rules.

See [Course Structure](course-structure.md), [Assessment and Review](assessment-and-review.md), and [Lesson Tooling](../tools/lesson-tooling.md).

Last updated: 2027-01-01 | Sources: docs/CONTENT_MODEL.md, docs/lesson.schema.json, docs/IMPLEMENTATION_PLAN_2026-12.md, loader.js, lessons/manifest.json
