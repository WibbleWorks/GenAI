# Runtime and Client Modules

The browser app is plain JavaScript loaded from `index.html` in a deliberate order: `freshness.js`, `usefulness.js`, `certificate.js`, `review-queue.js`, `pwa.js`, `rubric.js`, `notebook.js`, `provider-toggle.js`, `ai-animations.js`, `quiz-system.js`, `course-data.js`, `lessons-fallback.js`, `practical-examples.js`, `loader.js`, `main.js`, then `auth.js`. No bundler or build step is involved.

## Core runtime

- `course-data.js` holds only `COURSE_DATA` level metadata; lesson bodies live in JSON.
- `lessons-fallback.js` is the generated offline copy of every lesson.
- `practical-examples.js` defines the interactive lab (`AILab`) and labCheck/capstone widgets (no lesson bodies). The lab runs real Python via Pyodide for numpy/pandas/scikit-learn/scipy and falls back to a labelled simulated preview plus "Open in Colab" for heavier frameworks.
- `loader.js` fetches the manifest and lesson JSON, overlays JSON over the fallback field-by-field, inserts whitelisted manifest lessons sorted by `number`, and exposes `window.courseDataReady` with an 8-second timeout race so offline boot still uses fallback.
- `main.js` is the course controller: navigation, resume, placement test, learning paths, progress load/save, export/import, and UI state.
- `auth.js` performs optional Supabase login and sync; it is a no-op when `auth-config.json` is absent (see [Progress and PWA](../concepts/progress-and-pwa.md)).

## Feature modules

- `quiz-system.js` renders and scores the four quiz question types with shuffle and review mode ([Assessment and Review](../concepts/assessment-and-review.md)).
- `ai-animations.js` implements the 15 canvas animation types, including MCP and red-team traces.
- `review-queue.js`, `rubric.js`, `notebook.js` (nbformat v4 `.ipynb` builder), `provider-toggle.js` (OpenAI-compatible/Anthropic/Ollama code variants), `certificate.js` (PNG certificate), `usefulness.js`, `freshness.js`, and `pwa.js` (service-worker registration and offline indicator) provide learner features.
- `styles.css` supplies the shared dark-themed responsive UI.

Tooling that validates these modules is covered in [Lesson Tooling](lesson-tooling.md) and [CI and Release Gates](ci-and-release-gates.md).

Last updated: 2027-01-01 | Sources: index.html, loader.js, main.js, practical-examples.js, docs/CONTENT_MODEL.md, README.md, sw.js
