# Release Notes

## 2026-12-27 — P4 backlog (plan 2026-12: B5–B9, capstone #4, C6–C8, D6)

Owner: Chris Edwards (freshness owner).

- **B5 context engineering:** expanded Lesson 15 (`prompt_engineering`) with
  context-budget planning (instructions, retrieval, tool schemas, memory/state,
  output reserve), compaction/summarization, memory write policies, lost-in-the-
  middle ordering, tool-schema bloat, prompt caching (OpenAI automatic prefix
  caching + Anthropic `cache_control` breakpoints/TTLs) with primary-source
  links; estimatedTime 60→90 min; +2 quiz questions (ordering + MC) and
  `context_budget_plan` pyodide labCheck.
- **B6 Multimodal LLMs (Lesson 13):** patch/token model of VLMs, document
  extraction with schema validation + human review, vision RAG, screenshot/UI
  agents, audio I/O, image-generation APIs, multimodal evaluation; 7-question
  quiz; `vision_tokens_estimate` pyodide + `vision_extract_schema` colab
  labChecks; reuses `build-transformer` animation.
- **B7 Local & On-Device Models (Lesson 14):** quantization + GGUF/AWQ/GPTQ,
  KV cache, llama.cpp/Ollama/vLLM, GPU sizing and self-host breakeven, WebGPU
  in-browser inference (WebLLM with OpenAI-compatible API, model cache, Web
  Worker note; transformers.js); 7-question quiz; `vram_estimate` pyodide +
  `ollama_local_chat` colab labChecks; reuses `llm-inference`.
- **B8 LLM Ops (Lesson 20):** golden signals, SLOs/error budgets/burn rates,
  OTel GenAI-style spans (`gen_ai.*`), LangSmith/Langfuse/Phoenix positioning,
  cost attribution/quotas/routing, evals in CI + rollouts/A-B sizing, LLM
  incident response + blameless postmortems; 7-question quiz;
  `slo_error_budget` pyodide labCheck; reuses `ml-workflow`.
- **B9 AI-Assisted Engineering (Lesson 6, beginner optional):** jagged
  capabilities, plan→implement→verify, AGENTS.md context, reviewing AI code,
  repo/issue prompt injection, least-privilege tools, approval gates,
  verification gates; 6-question quiz (incl. code-completion + ordering);
  `review_verdict` pyodide labCheck.
- **Capstone #4 `capstone_mcp_agent` (Lesson 30) + `capstones/mcp-agent/`:**
  stdlib stateless-2026-07-28 MCP server (`mcp_server.py`: safe_calculate,
  get_note with poisoned fixture, destructive delete_record), stdlib MCP client
  agent (`agent.py`: server/discover + tools/list, plan → out-of-model
  authorization/approval token before tools/call, untrusted-output guard,
  JSONL traces), `expected/golden_set.json` (8/8 GOLDEN_PASS),
  `expected/redteam.json` (14/14 REDTEAM_PASS with control/owasp tags),
  STARTER/SOLUTION/SUBMISSION/REVIEWER docs. UI gate extended to 4 capstones:
  **Portfolio-Complete+ (4/4)** with 3/3 base tier grandfathered; certificate
  labels add MCP-Connected Agent and tier text; CI runs golden-set + red-team.
- **C6 capstone self-grade UI:** `rubric.js` defines every 5-row/0–4 rubric
  (rag/finetune/agent/mcp); capstone submission widget renders rubric rows as
  selects + per-row evidence-link inputs, live total (≥14 with ≥3 per row),
  stores `{selfScore, link, scores, links, passed}` additively in
  `capstonesSubmitted`; tests in `scripts/test-p4-ui.mjs`.
- **C7 notebook export:** `notebook.js` builds nbformat v4.4 notebooks from a
  lesson's code blocks (captions as markdown; Python code cells; JS/bash get
  `%%language` magic; text as markdown); per-lesson **📓 Export .ipynb** button
  in the lesson actions.
- **C8 provider toggle:** `provider-toggle.js` + sidebar "Code examples" select
  (OpenAI-compatible / Anthropic / Ollama, localStorage `aiCourseProvider`)
  swaps `.code-example[data-variants]` blocks; Copy, Open in Colab and .ipynb
  export use the active variant. Prompt Engineering ships a variant block.
- **D6 JSON-only migration:** `lessons/<level>/<id>.json` are the single source
  of truth for all 30 lessons; inline lesson bodies removed from
  `course-data.js` (levels metadata only) and `practical-examples.js` (AILab +
  widgets only). `scripts/extract-lessons.mjs` now validates JSON lessons,
  rebuilds `lessons/manifest.json` (hashes) and generates
  `lessons-fallback.js` (offline fallback); loader overlays JSON into empty
  levels (insert/reorder, manifest whitelist) and the SW precaches JSON +
  fallback. Tests (`validate-lessons`, `smoke-labchecks`, `smoke-codeblocks`,
  `test-loader`, `tests/smoke.mjs`) read JSON directly.
- **Renumbering / counts:** 25 → **30 lessons**; existing lessons resequenced
  for insertions at #6, #13, #14, #20 and capstone #30; cross-refs updated
  across JSON lessons, capstones, scripts and docs. 171 quiz questions (142
  multiple-choice, 8 mcq-code, 10 code-completion, 11 ordering); 15 animations;
  4 capstones. Versions bumped 2.6.0 → 2.7.0 (meta/PWA/sw/certificate/export).
- Acceptance: 3-model LLM council review (verdicts in PR body).
- _Note: entries below (P0–P3) use the pre-P4 numbering._

## 2026-12-27 — P3 depth (plan 2026-12: B3, B4, C3, C4)

Owner: Chris Edwards (freshness owner).

- **B3 — LangGraph: Durable Agents (Lesson 21):** `create_agent` vs
  `StateGraph`, typed state + reducers, `InMemorySaver` dev vs
  Postgres/SQLite savers, `thread_id`, durable execution / `get_state` /
  `get_state_history`, `interrupt()` + `Command(resume=...)` HITL approvals
  (and `HumanInTheLoopMiddleware` for `create_agent`), supervisor graphs with
  conditional edges, `stream_mode` updates/values/messages, checkpoint
  security/retention pitfalls. Reuses the `agent-simulator` animation
  (honest: the loop a StateGraph makes explicit). `langgraph_checkpoint_roundtrip`
  colab-assert labCheck; 7-question quiz (incl. mcq-code, code-completion,
  ordering). CI import-smoke extended with StateGraph/checkpointer/interrupt/
  supervisor behavioral checks. Capstone 25 SOLUTION.md documents the v2
  path (LangGraph + interrupt approval for the destructive tool).
- **B4 — AI Security & Red-Teaming (Lesson 22):** OWASP Top 10 for LLM
  Applications 2026 (LLM01–LLM10, published 2026-08-04) and Agentic Top 10
  2026 (ASI01–ASI10, Dec 2025) tables; deep dives on indirect injection,
  memory/RAG/embedding poisoning, MCP attacks (tool poisoning, rug pulls,
  shadowing, confused deputy, token theft), supply chain, excessive agency,
  denial-of-wallet (LLM06:2026), output handling; guardrails survey (NeMo
  Guardrails, Guardrails AI, Invariant, Llama Guard class) as alerting layers;
  red-team loop. Hands-on: `capstones/agent-tools/expected/redteam.json` now
  tags every case with `control` + `owasp`; `starter/agent.py --redteam ...
  --report PATH` prints attack → control → verdict summaries and writes a
  scored JSON report (CI regression asserts 19/19 + no gaps). New
  `redteam-flow` animation (4 scenarios, attack → control → verdict);
  `redteam_report_score` pyodide-assert labCheck; 7-question quiz.
- **Renumbering (D1):** new lessons inserted as 21 (LangGraph, research) and
  22 (AI Security, research — plan said expert; filed in research for
  monotonic numbering, same precedent as MCP in P1); capstones renumber
  21/22/23 → 23/24/25 (single-pass) across lessons, capstone docs/starter,
  README, quantum/lesson docs and scripts. **25 lessons; 136 quiz questions**
  (121 multiple-choice, 5 each mcq-code / code-completion / ordering).
- **C3 — spaced repetition:** `review-queue.js` SM-2-lite queue (intervals
  1/3/7 days; missed questions enter on quiz miss; review correct advances
  and graduates, wrong resets to 1 day); sidebar Review surface (due count,
  queued concepts, Start review) + lesson-level “Review N due” button;
  review quiz sessions (`reviewMode`) update the queue instead of re-scoring
  the lesson; persisted additively as `progress.reviewQueue` (export/import
  + Supabase payload/restore; progress version stays 2). Unit tests
  `scripts/test-review-queue.mjs` + browser smoke due-flow.
- **C4 — PWA / offline:** `manifest.webmanifest` + `icons/icon.svg`,
  `pwa.js` registration/status, `sw.js` service worker (precache app shell +
  all lesson JSON at install; cache-first; on-demand versioned caching for
  Pyodide CDN + PyPI wheels; old `genai-*` caches pruned; `auth-config.json`
  never cached; Supabase not whitelisted). “✓ Offline ready / ⚠ Offline mode”
  indicator in sidebar. `scripts/test-pwa.mjs` enforces manifest/shell/
  version sync; `tests/offline.mjs` warms Pyodide, goes offline, reloads and
  asserts 25 lessons + the Pyodide lab still run from cache (CI smoke job).
- **Version/docs:** `meta.version` 2.5.0 → 2.6.0 (PWA/service-worker/certificate
  versions in lockstep; export version 2.6.0); README learning path/features/
  file tree, `CONTENT_MODEL.md`, `SUSTAINABILITY_PROCESS.md` (13 JS files,
  13 a11y states, offline smoke + red-team regression, version-bump checklist),
  plan P3 DoD + execution note.
- **Council round-1 fixes applied:** spaced review cannot be replayed before
  its due date (`recordReviewResults` skips non-due cards; review results use
  **Done** — `restartQuiz` rebuilds from currently due items instead of a stale
  snapshot); service worker is now **network-first** for navigations and
  same-origin assets (cache fallback offline) so content updates reach
  returning users without a version bump; CI smoke job installs the local
  `playwright` package and runs `REQUIRE_BROWSER=1` (previously only `npx
  playwright install` ran, so browser smoke could silently skip and
  `tests/offline.mjs` would fail to import); offline test imports
  `numpy` + `sklearn` offline with explicit warmup timeouts; Lesson 21's
  streaming block is a self-contained graph; Lesson 22's guard example defines
  `search_web`; capstone STARTER quickstart command fixed; B4 cross-links added
  from Lessons 14/19/20; `frontier_map` stale "Lessons 16, 21-23" → "16, 23-25";
  review sidebar refreshes after Supabase restore and after review completion
  (incl. the lesson-level button); red-team report rows include the attack
  label; README, SUSTAINABILITY (13 JS files incl. `auth.js`, 7 jobs),
  CONTENT_MODEL (`redteam-flow`) counts/lists corrected. Round-2 polish:
  offline-test timers cleared on success; SW navigation cache only overwrites
  `index.html` for `/` or `/index.html`; code-completion answers kept strict
  (`InMemorySaver()` only; `max_gap_rate` only).
- Acceptance: 3-model LLM council review (verdicts in PR body).
- _Note: entries below (P0–P2) refer to the pre-P3 numbering, where the three
  capstones were Lessons 21–23; they are now Lessons 23–25._

## 2026-12-27 — P2 experience & durability (plan 2026-12: C1, C2, C5, C9)

Owner: Chris Edwards (freshness owner).

- **C1 freshness engineering:** `lastVerified` (YYYY-MM) added to
  `docs/lesson.schema.json` and now **required**; backfilled on all 23 lessons
  + quantum lesson (2026-12). `freshness.js` shared classifier (fresh <6 mo /
  stale 6–12 / critical >12 or missing). `scripts/check-freshness.mjs` builds
  the report (also flags content block stamps postdating the field);
  `scripts/freshness-bot.mjs` opens/updates one issue per critical lesson
  (marker-deduped, `stale-code` + `content` labels, auto-closes resolved
  ones) and posts one non-blocking advisory comment on PRs touching stale
  lessons. New `.github/workflows/freshness.yml` (Mondays 09:15 UTC +
  `workflow_dispatch` + PR advisory). UI “✓ verified YYYY-MM” chips in the
  sidebar and lesson header (green / amber / red). Deterministic fixture tests
  in `scripts/test-freshness.mjs` (aged lesson opens an issue; re-run updates;
  resolved closes; stale PR gets exactly one advisory).
- **C2 quiz types:** `code-completion` (`code` with `___` blank + accepted
  `answers[]`, trim/case-fold/whitespace-normalized match) and `ordering`
  (4 items + `correctOrder` permutation of original indices, shuffled for
  display, keyboard-accessible Up/Down buttons + persistent `aria-live`
  announcements, all-or-nothing). `mcq-code` now shows a code snippet and is
  in production: spot-the-bug conversions in RAG (chunk stride), LangChain
  (LCEL `chain.run`), Agents (`AgentExecutor` in 1.x). New
  code-completion/ordering questions in Prompt Engineering (12), Reasoning
  Models (13), LLM Evaluation (16), Frontier Map (18) and MCP (20: SDK v2
  `call_tool` completion + stateless request lifecycle ordering). Every type
  scores 0/1 → 0/20/40/60/80/100 remain achievable (122 quiz questions total;
  score-math + mapping tests in `scripts/test-quiz-types.mjs`). Browser smoke
  exercises one question of each new type end-to-end; a11y audit now covers
  code-completion + ordering states.
- **C5 certificate of completion:** completion modal gets a certificate panel
  (name prefilled from the auth profile when signed in, else typed). Canvas
  PNG (`certificate.js`, 1200×800) with recipient, date, track, lesson count,
  average score, submitted capstones and Portfolio-Complete when 3/3.
  `certificateIssuedAt` / `certificateName` stored in progress (additive;
  included in the Supabase sync payload/restore in `auth.js`) and in
  export/import. “Start Over” resets the certificate record.
  No verification theater — phrased as a personal record. Unit tests in
  `scripts/test-p2-ui.mjs` (model + stubbed-canvas draw calls).
- **C9 polish:** `prefers-reduced-motion` handling in `ai-animations.js`
  (timeline jumps to the final era, training/auto-gradient/auto-landscape
  loops render a single static frame, rAF loop disabled) + CSS media query
  disabling transitions/animations. Per-lesson local-only “Was this lesson
  useful?” 👍/👎 counter (`usefulness.js`, `localStorage.aiCourseUsefulness`,
  never synced; summary added to progress export for the audit).
- **Version/docs:** `meta.version` 2.4.0 → 2.5.0 (export version 2.5.0);
  README counts/features/file structure, `CONTENT_MODEL.md` quiz types +
  `lastVerified`, `SUSTAINABILITY_PROCESS.md` bot/badge/usefulness process.
  New CI steps in `manifest-check`: `test-freshness.mjs`, `test-quiz-types.mjs`,
  `test-p2-ui.mjs`; syntax job covers the three new browser JS files.
- **A11y fixes surfaced by the expanded audit:** completion-modal stat numbers
  and weak-areas heading/empty-state now meet AA contrast; redundant
  `aria-label`s on text animation buttons were removed so the visible label is
  the accessible name (fixes `label-content-name-mismatch`); quiz code blocks
  are keyboard-focusable (`tabindex="0"` + region label) for
  `scrollable-region-focusable`; smoke test now matches known-harmless network
  404s (`auth-config.json`) by console location.
- **Council round-1 fixes applied:** `check-freshness.mjs` now classifies
  **strictly** from the schema `lastVerified` field (block stamps only feed
  the postdate check; missing/invalid/future-dated fields are critical, with
  fixtures); `freshness-bot.mjs` preserves human issue edits by refreshing
  only a bot-owned status block, matches issues by marker only, fails closed
  if GitHub listing fails, and also closes issues for vanished lesson ids;
  unconfirmed `code-completion` drafts and `ordering` arrangements are counted
  as answers on submit/timeout; MCP q7 accepts only quoted `"safe_calculate"`
  Python literals; Reasoning q6 uses a non-identity `correctOrder` in
  production; `validate-lessons.mjs` requires exactly one `___` blank and
  distinct ordering items; badge labels are status-specific (`⚠`/`✗`, no
  misleading ✓ for stale/critical) and future-dated stamps are critical;
  certificate fields now sync with the Supabase progress payload/restore;
  “Start Over” clears the certificate record; usefulness/per-device scope,
  quantum-lesson scope and score-ladder wording clarified in docs.
- Acceptance: 3-model LLM council review (verdicts in PR body).

## 2026-12-27 — P1 flagship content (plan 2026-12: B1, B2, A4–A9)

Owner: Chris Edwards (freshness owner).

- **B1 — MCP lesson (Lesson 20 "MCP: Connecting Agents to the Real World"):**
  host/client/server architecture, JSON-RPC 2.0, tools/resources/prompts,
  stdio vs Streamable HTTP, the stateless 2026-07-28 spec (no initialize
  handshake: per-request `_meta`, `server/discover`, `resultType: "complete"`,
  `-32022` version errors), auth (OAuth + Enterprise-Managed Authorization),
  MCP-specific attacks and controls, frontier extensions/A2A. New `mcp-flow`
  animation. Stdlib MCP server + client smoke **and** an official SDK v2
  `Client` interop smoke in `examples/mcp/` (both run in CI); `langchain.mcp`
  `MCPAdapter` (beta); legacy `langchain-mcp-adapters` noted as archived;
  6-question quiz incl. auth.
- **B2 — Reasoning Models lesson (Lesson 13 "Reasoning Models & Test-Time
  Compute"):** test-time compute scaling (Snell et al. 2024), token cost and
  budgets, routing, prompting reasoning models, reasoning traces as an audit
  surface, open-weight reasoning. Token-budget pyodide labCheck + Colab
  reasoning-budget probe.
- **Renumbering (D1):** 21 → 23 lessons, inserted at #13 (Reasoning Models,
  expert) and #20 (MCP, research level after Building AI Agents — plan said
  expert level; filed in research so numbering stays monotonic). Lesson
  numbers and cross references updated in lessons, capstone handouts/starter
  code, quantum README and docs (also fixes pre-existing off-by-one refs);
  README learning path updated.
- **A4 model references:** provider-agnostic `MODEL_ID` / `LANGCHAIN_MODEL`;
  fine-tuning lesson + capstone 22 use `Qwen/Qwen3-1.7B` (Apache 2.0) with
  `transformers>=4.51` and fp16 QLoRA for Colab T4 instead of opt-1.3b /
  Llama-3-8B; `gpt2` kept as stable tokenizer toy with a note; routing
  guidance added.
- **A5 quarterly audit:** all `Last verified` stamps bumped to 2026-12;
  `meta.version` 2.3.0 → 2.4.0.
- **A6 Frontier Map:** rows for MCP, durable/LangGraph agents, reasoning
  models, open-weight routing, A2A; "routing is the 2026 default" passage.
- **A7 timeline:** `ai_introduction` (JSON-only pilot) timeline split into
  2023-24 / 2025 / 2026 milestones; `ai-timeline` animation data updated.
- **A8 LLM evaluation:** 2026 tooling landscape (Ragas, LangSmith,
  Braintrust, Arize Phoenix, DeepEval, promptfoo), judge calibration against
  human labels, agentic trajectory evals, evals as CI gates.
- **A9 RAG refresh:** hybrid + reranker as the production default, agentic
  retrieval, long-context vs RAG tradeoffs, OWASP LLM09:2026 pointer.
- Acceptance: 3-model LLM council review (verdicts in PR body); plan
  deviations in `docs/IMPLEMENTATION_PLAN_2026-12.md` execution notes.

## 2026-12-27 — P0 trust restoration (plan 2026-12: A1, A2, A3, A10)

Owner: Chris Edwards (freshness owner).

- **PR1 — A3 + A10:** EU AI Act regulatory table in Lesson 4 (Art. 4/5,
  GPAI, Art. 50, Annex I/III dates per Reg. (EU) 2026/1744; amended Art. 4
  wording); README fixes (Cyrillic header, honest-limitations, docs table);
  supersession pointers in `CONTENT_ROADMAP.md` + old `IMPLEMENTATION_PLAN.md`.
- **PR2 — A1:** agent stack migrated to LangChain/LangGraph 1.x
  (`create_agent`, `ModelCallLimitMiddleware`, checkpointer + `thread_id`)
  in Lessons 16/18/21 (+ partner-package swaps in 13/19); quiz fixes
  (`create_agent` is now the correct answer); latent `ast.Numbers` bug
  fixed; provider-agnostic `LANGCHAIN_MODEL`; new CI import-smoke leg
  (`scripts/smoke-langchain-agents.py`, behavioral with a fake model, no
  keys) in the `codeblocks` job.
- **PR3 — A2:** agent safety reframed as defense in depth (Lesson 18 new
  safety section; capstone 21 five-layer guardrails with out-of-model
  `require_approval` policy enforced before tools run); starter filters
  relabeled as alerting only + `validate_tool_output` schema check;
  red-team set 12 → 19 cases (adds indirect injection via poisoned doc,
  tool abuse, exfiltration, memory poisoning, denial-of-wallet, jailbreak,
  approval gate); Lesson 12 SQL-injection analogy corrected.
- Acceptance: each PR reviewed by a 3-model LLM council (verdicts in the PR
  bodies); plan deviations recorded in `docs/IMPLEMENTATION_PLAN_2026-12.md`
  execution notes.

## 2026-09-19 — Portfolio tracks release (PLAN P0–P5)

Owner: repo maintainer.

- **Autograded labs (P1):** 9 in-browser checks (5 core + 4 Manager-track) with
  starter-FAILS/solution-PASSES execution proof (`scripts/smoke-labchecks.mjs`).
- **Portfolio capstones (P2):** runnable starters + golden sets for all three
  (RAG 20/20, red-team 12/12, base-vs-tuned eval) with STARTER/SOLUTION/
  SUBMISSION/REVIEWER docs; Portfolio-Complete gate in the completion modal
  (grandfathered for pre-P2 saves).
- **Tracks (P3):** Builder/Researcher/Manager metadata on all 21 lessons;
  Next skips path-optionals; sidebar tags; badge shows required progress;
  track-signal placement bonus; cost/latency/incident/A-B Manager labs.
- **Quantum spin-out (P4):** core Lesson 17 is now the Frontier Map; quantum
  lives in `quantum-course/` with per-claim citations. Swap, not renumber
  (ids stable; progress carried forward).
- **JSON source of truth (P5):** `loader.js` overlay (JSON wins),
  `ai_introduction` pilot with no inline body, manifest hash gate, pruning
  check, codeblocks CI. CI is 7 jobs.

Upgrade notes: progress saves gain `version: 2`; old saves migrate
automatically (quantum→frontier alias, capstone grandfather flag).
