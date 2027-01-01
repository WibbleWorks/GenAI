# CI and Release Gates

Two GitHub Actions workflows protect the course. `.github/workflows/ci.yml` runs on every push and pull request to `main` and defines **seven jobs** (the README and `docs/SUSTAINABILITY_PROCESS.md` agree):

1. **syntax** — `node --check` on all 17 JS source files.
2. **version-pin-lint** — `scripts/lint-version-pinning.js` flags unpinned `pip install` lines.
3. **schema-validate** — `scripts/validate-lessons.mjs` over all 30 core lessons plus standalone quantum-course lessons.
4. **manifest-check** — `scripts/extract-lessons.mjs --check`, `scripts/test-loader.mjs`, schema validation, then unit harnesses: `test-freshness.mjs`, `test-quiz-types.mjs`, `test-p2-ui.mjs`, `test-review-queue.mjs`, `test-pwa.mjs`, `test-p4-ui.mjs`, `test-lint-pinning.mjs`, and `check-crossrefs.mjs`.
5. **codeblocks** — installs the pinned scientific stack, runs `smoke-labchecks.mjs` and `smoke-codeblocks.mjs`, LangChain/LangGraph 1.x agent smoke, both MCP smokes, capstone red-team regression (19/19 with report tags), and capstone #4 golden-set plus red-team.
6. **smoke** — installs local `playwright@1.47` + Chromium and runs with `REQUIRE_BROWSER=1`; `tests/smoke.mjs` renders every lesson, runs quizzes/animations/feature checks, then `tests/offline.mjs` warms Pyodide, goes offline, and asserts cached lessons and the lab still work.
7. **a11y** — installs `@axe-core/playwright` and runs `tests/a11y.mjs` over 15 page states against WCAG 2.0/2.1 AA.

A PR that fails any job does not ship. The separate `.github/workflows/freshness.yml` runs the weekly freshness audit (Mondays 09:15 UTC) and non-blocking PR advisories on `lessons/**` changes (see [Freshness and Validation](../concepts/freshness-and-validation.md)).

## Release ritual

There is no build output to publish: operators copy the static files to any host. On a release or quarterly audit, bump `meta.version` in `course-data.js` together with `PWA.VERSION`, `sw.js` `CACHE_VERSION`, and `certificate.js` `COURSE_VERSION` (enforced by `test-pwa.mjs`), add a dated entry to `docs/RELEASE_NOTES.md`, and refresh pins/stamps. Version `2.7.0` corresponds to the P4 ship (30 lessons, 4 capstones, JSON-only authoring).

See [Lesson Tooling](lesson-tooling.md) and [Content Model](../concepts/content-model.md).

Last updated: 2027-01-01 | Sources: .github/workflows/ci.yml, .github/workflows/freshness.yml, docs/SUSTAINABILITY_PROCESS.md, docs/RELEASE_NOTES.md, README.md, scripts/test-pwa.mjs
