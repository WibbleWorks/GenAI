# Lesson Tooling

All course tooling lives in `scripts/` (Node ESM scripts plus two Python smoke harnesses) and `tests/`. It supports the JSON-only authoring pipeline described in [Content Model](../concepts/content-model.md).

## Content pipeline and schema

- `scripts/extract-lessons.mjs` — validates lesson JSON, regenerates `lessons/manifest.json` hashes and `lessons-fallback.js`; `--check` fails on drift or stale files.
- `scripts/validate-lessons.mjs` — validates core and quantum-course lessons against `docs/lesson.schema.json` using a dependency-free schema subset plus semantic checks for question types.
- `scripts/check-crossrefs.mjs` — audits lesson cross-references after renumbering.

## Harnesses and unit tests

- `scripts/test-loader.mjs` — exercises the JSON overlay/whitelist logic without a browser.
- `scripts/test-p2-ui.mjs` — certificate and usefulness helper tests; `scripts/test-p4-ui.mjs` — rubric, notebook, and provider-toggle tests; `scripts/test-review-queue.mjs` — spaced-review queue; `scripts/test-pwa.mjs` — PWA manifest, service-worker shell coverage, and version sync; `scripts/test-quiz-types.mjs` — question-type scoring.
- `scripts/test-freshness.mjs` — freshness classifier and bot fixtures with an injected `gh` runner; `scripts/test-lint-pinning.mjs` — version-pin linter fixtures.

## Linting and execution smokes

- `scripts/lint-version-pinning.js` — flags unpinned `pip install` commands across lesson HTML/JSON and Python samples.
- `scripts/smoke-codeblocks.mjs` — compiles code blocks and checks Pyodide-safe imports; `scripts/smoke-labchecks.mjs` — proves labCheck starters fail and solutions pass under Python.
- `scripts/smoke-langchain-agents.py --strict-partners` — runs LangChain/LangGraph 1.x agent smoke with pinned floors and no API keys.
- `examples/mcp/client_smoke.py` and `sdk_interop_smoke.py` — stdlib MCP server/client smoke and official SDK v2 interop.
- Capstone CLIs such as `capstones/agent-tools/starter/agent.py --redteam ... --report PATH` and `capstones/mcp-agent/starter/agent.py --golden-set/--redteam` emit scored reports checked in CI.

## Browser tests

`tests/smoke.mjs` boots the course (Playwright when installed, Node-only fallback otherwise), renders every lesson, runs every quiz and animation, and checks console errors. `tests/offline.mjs` warms Pyodide then reloads offline; `tests/a11y.mjs` runs axe-core over 15 page states.

See [Runtime and Client Modules](runtime-and-client-modules.md) and [CI and Release Gates](ci-and-release-gates.md).

Last updated: 2027-01-01 | Sources: scripts/extract-lessons.mjs, scripts/validate-lessons.mjs, scripts/test-loader.mjs, scripts/test-freshness.mjs, scripts/test-pwa.mjs, scripts/smoke-labchecks.mjs, scripts/smoke-langchain-agents.py, tests/smoke.mjs, tests/a11y.mjs
