# Release Notes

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
