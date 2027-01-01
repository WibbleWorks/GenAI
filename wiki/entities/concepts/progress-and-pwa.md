# Progress and PWA

## Progress persistence

The course stores progress in three layers as defense in depth:

1. **localStorage** — key `aiCourseProgress`, schema `version: 2`, holding completed lessons, quiz scores, weak areas, confidence levels, time spent, current lesson, learning path, review queue, rubric/capstone state, and certificate metadata. Export/import (header 💾 menu) provides a manual JSON backup.
2. **Export/import** — explicit user-controlled failure recovery when browser storage is cleared.
3. **Optional Supabase sync** — `auth.js` fetches `auth-config.json` (gitignored; template in `auth-config.example.json`). If present it loads the Supabase SDK, offers Google/GitHub/email-OTP sign-in, and upserts the progress JSON blob to a `progress` table protected by row-level security. Without config, everything works localStorage-only.

Quiz history, notes, and capstone state sync through the same progress payload. The usefulness counter uses a separate local-only key (`aiCourseUsefulness`) and is never synced.

⚠️ CONFLICT: `docs/PROGRESS_ARCHITECTURE.md` still has an unchecked "What needs to be built" checklist for `auth.js`, `auth-config.example.json`, the gitignore entry, HTML wiring, and Supabase provisioning, while the README, root files, and shipped `auth.js` show all of these implemented and documented in the page's own "Implementation (auth.js)" section. See `wiki/contradiction_log.md`.

## Offline PWA

`manifest.webmanifest`, `icons/icon.svg`, `pwa.js`, and `sw.js` make the course installable and offline-capable. At install the service worker precaches the app shell, `lessons-fallback.js`, `lessons/manifest.json`, and all 30 lesson JSON files into a versioned cache (`genai-v<version>`). Navigations and same-origin GETs are network-first with cache update and offline fallback; cross-origin Pyodide runtime/PyPI packages and the WebLLM module bundle are cached on demand cache-first. `auth-config.json` is never cached and Supabase requests are not whitelisted, so user data cannot leak into the cache.

When bumping `meta.version` in `course-data.js`, the service worker `CACHE_VERSION`, `PWA.VERSION`, and `certificate.js`'s `COURSE_VERSION` must be bumped together; `scripts/test-pwa.mjs` enforces the match and that the SHELL list covers every manifest lesson. See [Assessment and Review](assessment-and-review.md) and [Runtime and Client Modules](../tools/runtime-and-client-modules.md).

Last updated: 2027-01-01 | Sources: README.md, docs/PROGRESS_ARCHITECTURE.md, docs/SUSTAINABILITY_PROCESS.md, sw.js, pwa.js, main.js, manifest.webmanifest
