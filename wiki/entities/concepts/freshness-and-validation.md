# Freshness and Validation

## Freshness policy

Every core lesson must carry a schema-required `lastVerified: "YYYY-MM"` month. The shared classifier in `freshness.js` grades it relative to the current month: **fresh** under 6 months, **stale** 6–12 months, and **critical** past 12 months, missing, invalid, or future-dated. Content-level "Last verified: YYYY-MM" stamps never upgrade a missing or invalid lesson field; they are only checked for postdating it. The same classifier drives both the UI badges (compact sidebar chip and full header chip with status-specific ✓/⚠/✗ labels) and the automation so they cannot disagree.

A GitHub Actions workflow (`.github/workflows/freshness.yml`) runs every Monday 09:15 UTC plus manual dispatch. `scripts/check-freshness.mjs` classifies all core manifest lessons and `scripts/freshness-bot.mjs` opens one issue per critical lesson using a marker for dedupe, refreshes only its own bot-owned status block when re-run, preserves maintainer notes, fails closed on listing errors, and auto-closes issues when a lesson becomes fresh or vanishes. PRs touching `lessons/**` get one non-blocking advisory comment for stale lessons. `docs/SUSTAINABILITY_PROCESS.md` names Chris Edwards as freshness/quarterly-audit owner and records the quarterly audit ritual (re-run examples against pins, bump stamps, check citations, bump `meta.version`, update release notes).

## Validation and gates

CI blocks merges on seven jobs: JS syntax check, version-pin lint, schema validation, manifest integrity and unit harnesses, code execution smokes, browser smoke plus offline reload, and an axe-core accessibility audit. Locally, contributors are expected to run `node scripts/extract-lessons.mjs`, `--check`, `node scripts/validate-lessons.mjs`, `node scripts/test-loader.mjs`, and `node tests/smoke.mjs`. Every `pip install` must be pinned; `scripts/lint-version-pinning.js` is JSON-aware and understands lesson JSON.

See [Content Model](content-model.md), [Lesson Tooling](../tools/lesson-tooling.md), and [CI and Release Gates](../tools/ci-and-release-gates.md).

Last updated: 2027-01-01 | Sources: docs/SUSTAINABILITY_PROCESS.md, freshness.js, scripts/check-freshness.mjs, scripts/freshness-bot.mjs, .github/workflows/freshness.yml, .github/workflows/ci.yml
