# Implementation Plan — 2026-12: Currency Refresh, New Modules, Experience Upgrades

**Date:** 2026-12-20
**Status:** **Approved 2026-12-20** — all six decisions (D1–D6) locked at their recommended options. **P0 shipped 2026-12-27** (PRs #8, #10, #11, #12 merged). **P1 shipped 2026-12-27** (PR #13). **P2 shipped 2026-12-27** (PR #14). **P3 shipped 2026-12-27** (PR #15). **P4 implementation complete 2026-12-27** (pending merge).
**Source:** `docs/COURSE_ANALYSIS_2026-12.md` (the analysis this plan implements; item IDs A1–A10, B1–B9, C1–C9 are used throughout for traceability).
**References:** `CONTENT_MODEL.md`, `lesson.schema.json`, `SUSTAINABILITY_PROCESS.md`, `IMPLEMENTATION_PLAN.md` (2026-09 plan, shipped as P0–P5 per `RELEASE_NOTES.md`).

This doc is the build spec for the 2026-12 refresh. It follows the same shape as the 2026-09 plan: ground truth → workstreams with acceptance criteria → phasing → risks → DoD → operator actions.

---

## Decisions locked (approved 2026-12-20)

All six adopted at their recommended options: D1 insert + renumber · D2 full LangChain 1.x migration · D3 soft freshness bot + badges · D4 mcq-code + code-completion + ordering · D5 provider-agnostic model pattern · D6 JSON-only after PWA.

- **D1 (placement):** New modules insert at pedagogical positions; lesson **ids stay stable, numbers re-sequence** (progress is keyed by id, so saves carry forward — same precedent as the 2026-09 quantum swap). Alternative for risk-averse operators: append all new lessons at the end (zero renumbering, weaker sequencing). Proposal: insert + renumber.
- **D2 (LangChain):** Full migration to LangChain/LangGraph 1.x `create_agent` + middleware. Legacy `langchain-classic` gets a one-box "why you'll see this in the wild" note, never taught as the path. Pins become `langchain>=1.0,<2`, `langgraph>=1.0,<2`.
- **D3 (freshness):** Lesson-level `lastVerified: "YYYY-MM"` schema field (optional now, required after a migration PR). Monthly scheduled CI opens an issue per stale lesson; PRs touching stale lessons get an advisory comment. No hard block on unrelated PRs.
- **D4 (quiz types):** Add `code-completion` + `ordering` question types; start using the already-shipped-but-unused `mcq-code` (spot-the-bug). All new types score all-or-nothing per question so the 5-question/60% score math stays achievable (C13 rule).
- **D5 (model policy):** New content is provider-agnostic (env-var model id + swap comment). Toy/demo models (gpt2 for tokenizer demos) may stay when stable. Production-shaped examples must not hardcode a vendor model without a swap note.
- **D6 (JSON end-state):** Finish JSON-only authoring (delete inline bodies) **after** PWA caching (C4) lands, so offline boot still works. Not in v1 scope; recorded so the dual-source workflow (§4) has a planned exit.

---

## 0. Ground truth (verified 2026-12-20)

- 21 lessons (numbers 1–21, no gaps), 105 quiz questions — **all** `type: "multiple-choice"`. `mcq-code` exists in schema + quiz system but is used by zero questions.
- 9 autograded `labChecks` (P1, 2026-09); 3 portfolio capstones with starter/SOLUTION/SUBMISSION/REVIEWER + golden sets.
- Content pipeline: inline JS (`course-data.js`, `practical-examples.js`) is the **authoring source** for 20 lessons; `scripts/extract-lessons.mjs` generates `lessons/*.json` + manifest. Pilot lesson `ai_introduction` is JSON-only (inline body deleted). Runtime: `loader.js` overlays JSON over inline (JSON wins), inline is the offline fallback.
- Freshness: 21 `Last verified` stamps in `practical-examples.js`, **all 2025-07** (17 months old). 0 in `course-data.js`.
- Agent stack taught: pre-1.0 LangChain (`create_tool_calling_agent` + `AgentExecutor`, pin `langchain>=0.3`). Upstream: LangChain/LangGraph 1.0 shipped 2025-10-22; those APIs moved to `langchain-classic`; `langchain_community` sunset 2026-05; 0.3 maintenance-only until 2026-12.
- Hardcoded models: `gpt-4o-mini` ×12, `gpt-4o`, `text-embedding-3-small`, `gpt2`, `facebook/opt-1.3b`, two distilbert demos.
- Agent-safety teaching: regex deny-lists presented as injection defense (Lesson 18, capstone 21 starter `BLOCKED`, `capstone_agent.json`). OWASP LLM Top 10 **2026** (published 2026-08-04) + NCSC: filters are alerting, not a security boundary; Excessive Agency now #3.
- Regulation: EU AI Act general application 2026-08-02; Digital Omnibus (Reg. (EU) 2026/1744, in force 2026-07-27) moved high-risk to 2027-12-02 (Annex III) / 2028-08-02 (Annex I). Lesson 4 mentions the Act with no structure or dates.
- Coverage gaps vs field: MCP (zero mentions), LangGraph (zero), reasoning models/test-time compute (zero), multimodal (zero), local/on-device (zero), OWASP 2026 framing (absent).
- Tracks: ids `builder|researcher|leader`; `leader` **displays as Manager by design** (2026-09 decision, `main.js` labels). No change needed; keep consistent in new content.
- No service worker/PWA. No certificate. No staleness automation. CI = 7 jobs (syntax, version-pin, schema, manifest+loader, codeblocks, smoke, a11y). The `codeblocks` job installs only numpy/pandas/sklearn/scipy — LangChain/Transformers code is **statically compile-checked only**, never import-tested against pins.

---

## 1. Workstream A — Currency refresh (analysis §A)

Fixes the trust problem first. Ships in P0 (A1–A3, A10) and P1 (A4–A9).

### A1. Migrate agent stack to LangChain/LangGraph 1.x  *(P0 — largest single fix)*

**Why:** Lessons 16/18 + capstone 21 teach APIs that moved to `langchain-classic` in Oct 2025. Lesson 18 quiz Q4 currently marks the **deprecated** API as the correct answer — a repeat of CRITICAL_REVIEW C7.

**Changes:**
- `lessons/expert/practical_langchain.json` (+ inline source): keep LCEL (still current in 1.x); rewrite agent sections to `from langchain.agents import create_agent`; iteration cap → `ModelCallLimitMiddleware`; history → checkpointer (`InMemorySaver` dev / `PostgresSaver` prod) keyed by `thread_id`.
- `lessons/research/practical_agents.json`: same migration; multi-agent section's string-matching "manager router" gets a forward-pointer to B3 (LangGraph supervisors) — it stays as a toy but is labeled as such.
- **Quiz fix:** `practical_agents` Q4 — correct answer becomes `create_agent` + middleware; add a `langchain-classic` distractor with explanation ("pre-1.0 code lives here; you'll see it in legacy repos").
- Capstone 21 (`capstones/agent-tools/`): starter `agent.py` stays stdlib-only (its hand-rolled loop is pedagogically fine and runnable everywhere) **but** STARTER.md/SOLUTION.md gain a "production path" section showing the same loop as `create_agent` + checkpointer, and the lesson's `capstone` metadata notes the upgrade path.
- Pins: `pip install "langchain>=1.0,<2" "langgraph>=1.0,<2"` everywhere (version-pin lint already enforces the format).
- One legacy box per touched lesson: pre-1.0 (`AgentExecutor`, `initialize_agent`) → `langchain-classic`; `langchain_community` sunset 2026-05.
- **CI (required with A1, not deferred to C1):** extend the `codeblocks` job with an import-smoke leg — pip-install the pinned floors for langchain/langgraph/transformers/peft/trl and run `python -c "from langchain.agents import create_agent; ..."` plus dry-run/`--help` execution of each rewritten block. No API keys, no GPU.

**Acceptance:** `grep -r "AgentExecutor" lessons/ capstones/` returns only legacy-note mentions; quiz Q4 correct answer is `create_agent`; CI import-smoke leg green; smoke test passes.

> **Execution note — PR2 (2026-12-20), recorded deviations:** (a) scope extended to Lesson 13 + capstone 19 (pre-1.0 import paths; `langchain-community` was sunset 2026-05, final 0.4.2 maintenance-only; `langchain.text_splitter` removed in 1.x) — pins/imports migrated to partner packages; (b) the CI smoke leg installs langchain, langgraph, langchain-openai, langchain-chroma, langchain-text-splitters, langchain-huggingface, langchain-tavily and transformers (import-only) but **not** `peft`/`trl` (torch weight; lesson-14 blocks are colab-assert and never executed in CI) — tracked follow-up in P1 (A4/A5), owner sign-off requested if full A1 wording must hold; (c) `ast.Numbers`→`ast.Constant` latent bug fixed in the capstone calculator lesson block; (d) capstone-agent q1/q3 rewritten with the API migration; (e) Phase-3 safety reframing stays PR3 (A2) — only mechanical invoke-shape fixes landed here; (f) capstone "metadata note" carried by lesson content + STARTER/SOLUTION because the `Capstone` schema has `additionalProperties: false` and no note field. (g) the CI leg implements the plan's import-smoke intent as a behavioral fake-model script (`scripts/smoke-langchain-agents.py`) rather than literal dry-run/`--help` execution — lesson blocks end in keyed model calls.

### A2. Reframe agent safety: defense in depth, not regex  *(P0)*

**Changes:**
- Lesson 18 safety section: replace regex-as-defense framing with the 5-layer model — (1) least-privilege tools, (2) authorization enforced **outside the model** per action, (3) human approval for high-impact/irreversible actions (ties to LangGraph interrupts / middleware), (4) schema-validate tool outputs, (5) treat all tool/retrieved content as untrusted data. Regex/input filters kept but explicitly labeled "alerting layer, not a boundary." Cite OWASP LLM01/LLM03:2026, OWASP AI Agent Security + MCP Security cheat sheets, NCSC "prompt injection is not SQL injection."
- `capstone_agent.json` guardrail code sample: same reframing; `safe_invoke` keeps its shape but gains an explicit `require_approval(action, risk)` policy stub enforced outside the model.
- `capstones/agent-tools/`: starter keeps `BLOCKED` list (relabeled as alerting), adds approval-policy stub; `expected/redteam.json` gains ≥6 cases: indirect injection via poisoned retrieval doc, tool-abuse escalation, exfiltration via a legitimate channel (search query / email subject), memory-poisoning probe, denial-of-wallet loop. REVIEWER.md scoring updated.

**Acceptance:** no lesson or capstone doc presents input filtering as a security boundary; red-team set ≥18 cases; REVIEWER.md walkthrough <10 min.

> **Execution note — PR3 (2026-12-27):** five layers follow the plan's numbering (1 least-privilege tools, 2 authorization outside the model enforced *before* the tool runs, 3 human approval for high-impact/irreversible actions, 4 schema-validated tool output, 5 untrusted retrieved/tool content), with alerting filters explicitly **on top**, not a numbered boundary layer; capstone Phase 3 uses a pre-execution `guarded()` wrapper plus a `HumanInTheLoopMiddleware` pointer; starter adds `validate_tool_output` and an `approval_deny` red-team case (**19 cases**, ≥18); narrow `ALERT_PATTERNS` after council review (broad email/"from now on"/runaway regexes over-blocked legitimate questions); Lesson 12's "treat prompts like a SQL query" analogy corrected; REVIEWER walkthrough 9 min.

### A3. EU AI Act update  *(P0)*

- `lessons/beginner/ai_ethics.json`: add one table + one paragraph, "Regulatory landscape (as of 2026-12)": prohibitions + AI-literacy duty (Art. 4) since 2025-02-02 · GPAI obligations since 2025-08-02 · transparency (Art. 50: chatbot disclosure, deepfake labeling, synthetic-content marking) since 2026-08-02 · high-risk Annex III since 2027-12-02, Annex I since 2028-08-02 (per Reg. (EU) 2026/1744). Link the official AI Act Service Desk for current dates. Note Art. 4 AI literacy as the regulatory hook for this course.

**Acceptance:** dates match the consolidated AI Act text; lesson links primary source; quiz unchanged (concepts still covered).

### A10. Docs hygiene  *(P0, bundle with A3 as the small first PR)*

- `README.md`: capstone table header stray Cyrillic "вертикаль" → "Vertical"; rewrite the "Honest Limitations" JSON bullet (loader is JSON-first with inline fallback — the current text claims the runtime still reads inline JS); add `IMPLEMENTATION_PLAN_2026-12.md` + `COURSE_ANALYSIS_2026-12.md` to the docs table.
- Track naming: **no change** — `leader` id / "Manager" display is the documented 2026-09 decision; verify new content uses the same convention.
- `docs/COURSE_ANALYSIS_2026-12.md`: correct its A10(c) line accordingly (done in the same PR).

### A4. Model references  *(P1)*

- Per D5: production-shaped examples get `MODEL_ID = os.environ.get("MODEL_ID", ...)` or a swap comment; capstone 20 + Lesson 14: replace `facebook/opt-1.3b` with a current small instruct model (Qwen3 / Gemma-3 class 0.5–4B — verify license + Colab T4 fit at write time; keep the stdlib data-prep stage untouched); `gpt2` tokenizer demos stay (stable toy) with a note.
- Lesson 14 or Frontier Map gains a short "routing is the 2026 default" passage: open-weight within ~5% of closed on code/reasoning, closed ahead on general knowledge + very-long-context retrieval; route per task class.

### A5. Run the quarterly audit for real  *(P1)*

- Re-run every example against pinned versions (A1's import-smoke leg automates most of this), bump all 21 stamps to `2026-12`, semver-bump `meta.version`, write the RELEASE_NOTES entry, name the quarterly owner (see §7).

### A6–A9. Targeted lesson updates  *(P1)*

- **A6 Frontier Map** (`frontier_map.json`): add rows — MCP (production), durable/lang-based agents with checkpointing (production), reasoning models (production, cost caveats), open-weight routing (production), A2A (early/interop), quantum ML (research, unchanged). Update evidence-bar column.
- **A7 Timeline** (`ai_introduction.json`, JSON-only pilot — edit JSON directly): split "2023–Present" into milestones through 2026: reasoning models (DeepSeek-R1, Jan 2025), MCP (Nov 2024 → Linux Foundation Dec 2025), open-weight parity on code/reasoning, agentic coding, EU AI Act phasing. Mirror in the `ai-timeline` animation data in `ai-animations.js`.
- **A8 Eval landscape** (`llm_evaluation.json`): add a section positioning Ragas within the current toolset (LangSmith, Braintrust, Arize Phoenix, DeepEval, promptfoo); LLM-as-judge **calibrated against human labels**; agentic **trajectory** evals; evals-as-CI-gates (the course already does this for its own code — use that as the teaching hook).
- **A9 RAG refresh** (`rag_vector_databases.json`): hybrid search + rerankers as the production default; agentic retrieval (retrieval as an agent tool); long-context-vs-RAG tradeoff (cost, latency, lost-in-the-middle); pointer to OWASP LLM09:2026 (vector/embedding weaknesses) + RAG-corpus poisoning (cross-link B4 when it ships).

**Acceptance (A4–A9):** no stamp older than 2026-12 in touched lessons; every new claim carries a primary-source link (T6.4 rule); smoke + schema + manifest gates green.

---

## 2. Workstream B — New modules (analysis §B)

### Placement proposal (D1)

Ids stable; numbers re-sequence at insert points; manifest regenerated; README table updated; RELEASE_NOTES entry per phase. Lesson count: 21 → 23 (P1) → 25 (P3) → 30 (P4, incl. capstone #4).

| New id | Level | Proposed position | Phase | Est. time |
|---|---|---|---|---|
| `reasoning_models` | expert | after `prompt_engineering` (→ 13) | P1 | 45 min |
| `mcp_tool_integration` | expert | after `practical_agents` (→ 20, before capstones) | P1 | 60 min |
| `langgraph_durable_agents` | research | after `mcp_tool_integration` | P3 | 75 min |
| `ai_security_redteam` | expert | after `langgraph_durable_agents` | P3 | 60 min |
| `multimodal_llms` | advanced | after `transfer_learning` | P4 | 45 min |
| `local_on_device` | advanced | after `multimodal_llms` | P4 | 45 min |
| `llm_ops` | expert | after `llm_evaluation` (consolidates Manager labs) | P4 | 60 min |
| `ai_assisted_engineering` | beginner (optional) | after `math_refresher` | P4 | 30 min |
| `capstone_mcp_agent` | research | after `capstone_agent` | P4 | 180 min |

Context engineering (B5): **expand `prompt_engineering`** with new sections (no new lesson) unless the result exceeds ~45 min, in which case split out `context_engineering` after `reasoning_models`. Decide at write time.

> **Execution note — P1 (2026-12-27):** (a) `mcp_tool_integration` is filed in the **research** level (right after `practical_agents`) instead of the plan's "expert" label — sidebar/flat order iterates levels then insertion order, so filing #20 under expert would place it before #19 and break monotonic numbering; (b) A4 model choice: `Qwen/Qwen3-1.7B` (Apache 2.0, verified on Hugging Face) replaces opt-1.3b / Llama-3-8B in the fine-tuning lesson + capstone 22, with `transformers>=4.51` (Qwen3 requires >=4.51) and fp16 QLoRA settings for Colab T4; (c) the MCP Python SDK is v2 (`MCPServer`, formerly FastMCP); MCP support moved into LangChain as `langchain.mcp` `MCPAdapter` (beta, `langchain[mcp]>=1.4.0`) — the standalone `langchain-mcp-adapters` is archived; (d) the stdlib MCP server + client live in `examples/mcp/` and implement the **stateless 2026-07-28** wire shape (`server/discover`, per-request `_meta`, `resultType: "complete"`, `-32022` version errors, no `initialize`), verified by a CI stdlib smoke AND an official SDK v2 `Client` interop smoke; (e) numbers 1-23 and cross references were updated in lessons, capstone handouts, starter code, quantum README and docs (fixing pre-existing off-by-one refs); (f) MCP quiz has 6 questions (adds an auth question beyond the plan's 5 topics).

> **Execution note — P2 (2026-12-27):** (a) the plan's "optional now, follow-up migration flips it to required" for `lastVerified` is done in one PR — all 23 core lessons + the quantum lesson were backfilled to 2026-12 and the schema field is required immediately; (b) `validate-lessons.mjs` keeps a lightweight JSON-Schema subset, so the per-type Question constraints are enforced as explicit semantic checks there (schema documents `allOf`/`if-then` intent in the field descriptions); (c) the freshness bot lives in `scripts/freshness-bot.mjs` (testable via injected `gh` runner) driven by `.github/workflows/freshness.yml`; it also auto-closes issues when a lesson becomes fresh/stale again (beyond the plan's open/update); (d) UI badges use a shared `freshness.js` classifier so the browser and bot cannot disagree, and the sidebar chip is the compact `✓ YYYY-MM` form while the header shows the full `✓ verified YYYY-MM`; (e) quiz question count is now 122 (3 mcq-code conversions + 6 new code-completion/ordering questions across Lessons 12/13/16/18/20); score-math tests run in Node (`scripts/test-quiz-types.mjs`) plus the browser smoke exercises one of each type; (f) certificate metadata is stored additively in the existing progress object (no schema version bump) and syncs via Supabase's existing JSON blob; (g) reduced-motion covers both the animation timers/loops and CSS transitions; the usefulness counter uses its own localStorage key so it is never synced; (h) **council round-1 fixes:** freshness classification is strict — only the schema `lastVerified` field determines fresh/stale/critical (missing, invalid, or future-dated = critical; block stamps are checked only for postdating), with fixtures; the issue body has a bot-owned status block so re-runs keep maintainer notes, issues match by marker only, list failures fail closed, and vanished lesson ids auto-close; unconfirmed code-completion drafts / ordering arrangements count as answers at submit/timeout; MCP q7 answers are quoted literals only; Reasoning q6 exercises a non-identity `correctOrder`; the validator requires exactly one `___` blank and distinct ordering items; badge labels are status-specific (`✓` fresh / `⚠` stale / `✗` critical) and the sidebar chip is slightly larger; certificate fields sync in the Supabase payload/restore; “Start Over” clears the certificate record; (i) D3's summary says "monthly" while C1's concrete spec is a Monday 09:15 UTC cron — the weekly schedule is implemented; (j) the bot report covers the 23 core lessons in `lessons/manifest.json`; the standalone quantum lesson keeps `lastVerified` for schema parity but is outside the bot/UI.

> **Execution note — P3 (2026-12-27):** (a) `ai_security_redteam` is filed in the **research** level (immediately after `langgraph_durable_agents`) rather than the plan's "expert" label — sidebar/flat order iterates levels then insertion order, so filing it under expert would place it before #21 and break monotonic numbering (same deviation as MCP in P1); (b) new lessons are numbered 21 (`langgraph_durable_agents`, research) and 22 (`ai_security_redteam`, research) and the three capstones renumber 21/22/23 → 23/24/25 in a single pass (lessons, capstones docs/starter, README, helper scripts); 25 lessons / 136 quiz questions; (c) B3 reuses `agent-simulator` honestly (no new animation type); B4 adds the `redteam-flow` animation (4 scenarios); (d) B3's labCheck is a colab-assert checkpoint + interrupt/resume round-trip; B4's labCheck is the pyodide-assert `redteam_report_score` (starter fails / solution passes in `smoke-labchecks.mjs`); the capstone agent's `expected/redteam.json` is now a scored artifact with `control` + `owasp` tags and `starter/agent.py --redteam ... --report PATH` emits the JSON report (CI asserts 19/19 + no gaps); (e) C3 queue is additive in progress (`reviewQueue`; progress schema version stays 2), synced via the existing Supabase payload/restore, capped at 10 due questions per review session, and the review surface lives in the sidebar plus a lesson-level "Review N due" button; (f) C4 service worker precaches app shell + 25 lesson JSON at install, caches Pyodide CDN + PyPI assets on demand under `genai-v2.6.0`, skips `auth-config.json`, and never caches Supabase; offline test warms online then reloads offline; `scripts/test-pwa.mjs` enforces version/shell sync; (g) quiz-type counts now 121 multiple-choice, 5 each mcq-code / code-completion / ordering; (h) README status/learning path/features/file tree, CONTENT_MODEL and SUSTAINABILITY counts updated (25 lessons, 13 JS files, 13 a11y states); (i) **council round-1 fixes:** review results skip non-due cards and use Done / rebuild from due items (no same-sitting graduation); service worker is network-first for navigation + same-origin assets (cache fallback offline) with cross-origin Pyodide cache-first; CI smoke job installs local `playwright@1.47` and sets `REQUIRE_BROWSER=1`; offline test imports numpy+sklearn from cache with warmup timeouts; Lesson 21 streaming block self-contained; Lesson 22 example defines `search_web`; STARTER quickstart fixed; B4 cross-links from Lessons 14/19/20; `frontier_map` range 23-25; sidebar/lesson review buttons refresh after Supabase restore and review completion; red-team report rows include attack labels; offline-test timers cleared + SW navigation cache guard; doc counts/animation list corrected.

> **Execution note — P4 (2026-12-27):** (a) **B5** was implemented by expanding `prompt_engineering` (60 → 90 min, +context-engineering and prompt-caching sections, +2 quiz questions, `context_budget_plan` labCheck) rather than splitting a new `context_engineering` lesson — the plan's 30-lesson count assumes expansion, and this avoids another full renumber shift; (b) new lessons landed at final numbers **6** `ai_assisted_engineering` (beginner, optional/recommended), **13** `multimodal_llms`, **14** `local_on_device`, **20** `llm_ops`, **30** `capstone_mcp_agent`, with all earlier lessons and cross-references renumbered single-pass (25 → 30 lessons, 171 quiz questions); (c) B6/B7/B8 renumber + reuse existing animations (`build-transformer`, `llm-inference`, `ml-workflow`) rather than adding new types (honest reuse; total stays 15); (d) capstone #4 ships a stdlib-only stateless-2026-07-28 MCP server + stdlib client agent with out-of-model approval tokens, golden set (8/8) and red-team (14/14) in CI; the 4th capstone extends the gate to **Portfolio-Complete+ (4/4)** while 3/3 saves remain grandfathered; (e) C6 replaces the single numeric self-score with 5×4 rubric selects + per-row evidence links (stored additively as `scores`/`links`/`passed`; legacy `selfScore`/`link` preserved); (f) C7 export includes all code blocks (JS/bash wrapped in `%%language` cell magic; text as markdown); (g) C8 is a sidebar provider selector + opt-in `data-variants` attribute on code blocks (Prompt Engineering ships a demo block); blocks without variants are unchanged; (h) **D6**: all lessons are authored directly as JSON (`lessons/**/*.json`); inline lesson bodies were removed from `course-data.js`/`practical-examples.js`, and `lessons-fallback.js` is generated from JSON as the offline fallback; `extract-lessons.mjs` now validates JSON, rebuilds manifest hashes and regenerates fallback (bidirectional no longer needed); loader inserts/reorders JSON lessons against the manifest whitelist; (i) docs/tests updated for 30 lessons / 4 capstones / 17 JS files / 15 a11y states / version 2.7.0; (j) **scoped B7/B8 deviations**: B7 ships the WebLLM/WebGPU code path, a live `navigator.gpu` probe button, and an SW cache allowance for the `esm.run`/`@mlc-ai` module bundle (model weights are downloaded and cached by WebLLM at runtime, so no weight bytes are precached); B8 does not move the existing Lesson 8/Lesson 19 labs — `llm_ops` consolidates them with a manager-labs section and adds `slo_error_budget` + `cost_per_success`; B6 adds a strict `json_schema` extraction lab and `vision_rag_pages` reusing the RAG capstone chunker; (k) council round-1 fixes: complete cross-reference audit (`scripts/check-crossrefs.mjs`), JSON-aware pin linter (`scripts/lint-version-pinning.js` + `test-lint-pinning.mjs`), CI capstone #4 step uses `set -euo pipefail` + pass-marker greps, Anthropic system-parameter caching snippet, strict Structured Outputs example, `rubric.totalScore` treats blank rows as missing, capstone gate counts only passed submissions (legacy saves grandfathered), capstone state synced in export/auth, MCP agent computes `safety_passed`, redacts traces, matches JSON-RPC ids, validates arguments client+server, and documents the trusted-client assumption.


### New-lesson pipeline (every module, non-negotiable)

1. Write inline (authoring source) or JSON (if added to JSON-only set later) per §4 workflow; match `docs/lesson.schema.json`.
2. ≥5 quiz questions, `passingScore: 60`, concept tags ∈ `lesson.concepts`; 1+ `labCheck` where the topic allows (pyodide-assert where sklearn/numpy suffice, else colab-assert).
3. `tracks` metadata for all three ids; prereqs wired; `estimatedTime` honest (T5.5 rule).
4. Every `pip install` pinned + `# Last verified: 2026-12`; `lastVerified` field set (once D3 migration lands).
5. Regenerate manifest (`node scripts/extract-lessons.mjs`), run `validate-lessons.mjs` + `test-loader.mjs` + smoke locally.
6. Animation: reuse an existing type where honest (`ml-workflow`, `llm-inference`, `agent-simulator`); new types only with a real `drawXxx` implementation (P1 lesson).

### B1. MCP: Connecting Agents to the Real World  *(P1 — flagship)*

- Outline: the N×M tools-vs-agents problem → architecture (host/client/server, JSON-RPC 2.0; tools vs resources vs prompts; stdio + streamable-HTTP transports; 2026-07-28 stateless core) → **build a minimal MCP server** (stdlib `http.server` JSON-RPC implementation for the runnable-everywhere starter, official Python SDK in the Colab path — mirrors capstone 21's stdlib/Colab split) → connect to a `create_agent` agent (consumes A1) → auth (OAuth, Enterprise-Managed Authorization, stable since 2026-06) → security (tool poisoning, rug pulls, tool shadowing, confused deputy, supply chain; cite OWASP MCP Security cheat sheet + the ~40%-of-public-servers-unauthenticated finding) → frontier pointer (Tasks/Events/Skills beta, A2A).
- Animation: new `mcp-flow` type (agent ↔ client ↔ server message flow) or reuse `agent-simulator` with a server lane — decide at build time; if new, implement `drawMcpFlow` properly.
- labChecks: colab-assert (SDK import + server handshake with the official SDK); pyodide-assert not attempted (SDK deps) — policy per 2026-09 plan.
- Quiz: 5 Q on trust boundaries, transports, tool-vs-resource, auth, poisoning.
- Acceptance: starter runs stdlib-only (`python mcp_server.py` + a client smoke in CI); lesson validates; smoke renders it; CI import-smoke covers the SDK path.

### B2. Reasoning Models & Test-Time Compute  *(P1)*

- Outline: what reasoning models do (long traces, backtracking); test-time compute scaling (Snell et al., arXiv:2408.03314 — optimal allocation beats a 14× larger model FLOPs-matched); cost reality (5–20× tokens); when-to-use vs non-reasoning (routing); traces as audit/guardrail surface; prompt-engineering implications (stop over-constraining CoT for reasoning models); open-weight reasoning landscape (R1-distill family, Qwen-Thinking class) and its tie to capstone 20.
- labCheck: colab-assert (budget-parameter smoke against a reasoning-capable API, mockable); pyodide-assert on a token-budget calculator exercise.
- Acceptance: per pipeline §2; claims cite primary sources; frontier-map row (A6) cross-links it.

### B3. LangGraph: Durable Agents  *(P3)*

- Outline: when `create_agent` is enough vs dropping to `StateGraph`; nodes/edges/state; checkpointing/persistence (durable execution, time travel); HITL interrupts (the concrete mechanism behind A2's approval layer); multi-agent supervisors (replaces Lesson 18's toy router); streaming.
- Capstone 21 v2 path documented in SOLUTION.md: same agent on LangGraph with an interrupt-based approval for a destructive tool.
- Acceptance: per pipeline; CI import-smoke covers `langgraph` 1.x APIs used; colab-assert on a checkpoint round-trip.

### B4. AI Security & Red-Teaming  *(P3)*

- Curriculum backbone: OWASP Top 10 for LLM Applications 2026 (LLM01–LLM10, published 2026-08-04) + Agentic AI Top 10 (ASI); deep-dive on indirect injection, memory/RAG poisoning, MCP attacks, supply chain, denial-of-wallet.
- Hands-on: graded red-team exercise against the learner's own capstone-21 agent — extend `expected/redteam.json` into a scored artifact (attack → which control stopped it → report). Fits the autograded-lab pattern.
- Guardrails-frameworks survey (NeMo Guardrails, Guardrails AI, Invariant, Llama Guard class) positioned per OWASP as alerting layers.
- Acceptance: per pipeline; red-team labCheck grades starter-FAILS/solution-PASSES; cross-links from A2/A9/B1.

### B5–B9, capstone #4  *(P4 backlog — specs at build time)*

- **B5 Context engineering** (expand L12): what enters the window (instructions, retrieval, tool schemas, memory, state); compaction; memory systems; prompt caching effects on cost/latency.
- **B6 Multimodal:** VLMs, document extraction (top enterprise use case), screenshot/UI agents, audio I/O, image-gen APIs (brief), multimodal eval challenges; lab builds on capstone 19's RAG skeleton.
- **B7 Local & on-device:** quantization basics (4-bit/GGUF), llama.cpp/Ollama/vLLM, GPU sizing tables, self-host breakeven; **marquee: WebGPU in-browser inference** (WebLLM/transformers.js) — turns Lessons 9/14 from simulated preview into real execution; sequence after C4 so assets can be cached.
- **B8 LLM Ops:** consolidate the P3 Manager labs (cost/latency/incident/A-B) into one module; OTel GenAI conventions; Langfuse/Phoenix/LangSmith tracing; evals in CI; LLM incident response.
- **B9 AI-assisted engineering:** short, honest meta-module (coding agents, plan→implement→verify, reviewing AI code, jagged capabilities).
- **Capstone #4 `capstone_mcp_agent`:** MCP server + `create_agent` client + outside-model authorization + HITL approval for one destructive tool + traces + golden-set eval + red-team pass. Full 4-file capstone pattern (STARTER/starter/SOLUTION/expected/SUBMISSION/REVIEWER); stdlib-only starter path; `capstone` metadata + gate rule extension (4/4 for the new badge tier, grandfather per 2026-09 precedent).

---

## 3. Workstream C — Experience & sustainability (analysis §C)

### C1. Freshness engineering  *(P2 — the structural fix)*

- **Schema:** add `lastVerified` (string, `^\d{4}-\d{2}$`) to `lesson.schema.json` — optional now; a follow-up migration PR backfills all lessons and flips it to required (avoids breaking 21 lessons in one shot). Human-readable per-block stamps stay; `check-freshness.mjs` verifies block stamps don't postdate the lesson field.
- **`scripts/check-freshness.mjs`:** classifies lessons fresh (<6 mo) / stale (6–12) / critical (>12) from JSON + inline stamps.
- **`.github/workflows/freshness.yml`:** cron (Mondays 09:15 UTC) + `workflow_dispatch`; opens/updates one issue per critical lesson using the `stale-code` template; advisory comment on PRs touching stale lessons (D3 — no hard block).
- **UI badge:** "✓ verified YYYY-MM" chip per lesson (green <6 mo, amber <12, red after), rendered in sidebar + lesson header from the schema field.
- **Update `SUSTAINABILITY_PROCESS.md`:** quarterly checklist now references the bot + import-smoke leg; owner named (continuing the 2026-09 rule: unowned process = no process).
- Acceptance: bot opens an issue when a stamp is aged in a test fixture; badge renders for all lessons; PR touching a stale lesson gets the advisory.

### C2. Quiz types  *(P2)*

- **Schema:** extend `Question.type` enum with `code-completion` (`code` containing a `___` blank + `answers: string[]`, normalized match: trim/case-fold) and `ordering` (`items: string[]` exactly 4 per course convention + `correctOrder: integer[]`, all-or-nothing). `additionalProperties: false` → add a `oneOf`-by-type branch.
- **`quiz-system.js`:** renderers + graders; ordering uses keyboard-accessible up/down buttons with `aria-live` announcements (axe-core must stay green); existing shuffle maps `correctOrder` back to original indices (same discipline as option shuffle).
- **Migration:** move 2–3 existing questions to `mcq-code` (spot-the-bug) in the LLM tier (RAG, LangChain, Agents — the code-heavy ones); add 1–2 `code-completion`/`ordering` questions to Lessons 12/13/16/18 + every new module from P1 on.
- **Scoring rule (D4):** every type scores 0/1 per question → 5-question math stays 0/20/40/60/80/100.
- Acceptance: smoke runs one question of each type end-to-end; a11y job green; score math test asserts achievable totals.

### C3. Spaced repetition  *(P3)*

- Reuse the existing `weakConcepts`/scores store: missed questions enter a review queue; SM-2-lite intervals (1/3/7 days); a "Review" surface in the sidebar + optional injection into the Next-Lesson flow. Persist in progress (additive field; bump `progressVersion` only if shape breaks — prefer additive).

### C4. PWA / offline  *(P3 — also unblocks D6)*

- `sw.js` + `manifest.webmanifest` + registration in `index.html`; cache-first app shell, lesson JSON, and (on demand, versioned) Pyodide runtime assets; "offline ready" indicator. Acceptance: load once, kill network, reload → course + at least the Pyodide lab still work; axe/smoke still green.

### C5. Certificate of completion  *(P2)*

- Client-side canvas PNG (name from auth profile or prompt, date, track, capstone list) from the existing completion modal; store `certificateIssuedAt` in progress; optional Supabase JSONB column. No verification theater.

### C6–C9  *(P2 minor / P4)*

- **C6 Capstone self-grade UI** (P4): render REVIEWER.md 5×4 rubrics as an in-app checklist with artifact-link inputs; store self-scores; extends the existing submission gate.
- **C7 Notebook export** (P4): per-lesson "⬇ .ipynb" — nbformat v4 JSON assembled from the existing `.code-source` blocks; Blob download.
- **C8 Provider toggle** (P4): per-code-block variants (OpenAI-compatible / Anthropic / Ollama) via data attributes; copy button respects the active variant. Medium-high effort; after D5 policy is proven.
- **C9 Polish** (P2): `prefers-reduced-motion` handling in `ai-animations.js` (static frame instead of rAF loop); per-lesson local-only "was this useful?" counter feeding the audit; keep progress-schema discipline (additive fields, version gate).

---

## 4. Phasing, effort, sequencing

### Content authoring workflow (current — codified so nobody guesses)

- 20 non-pilot lessons: **edit inline JS** (`course-data.js` / `practical-examples.js`) → `node scripts/extract-lessons.mjs` (regenerates JSON + manifest) → commit both. Editing JSON directly for these gets clobbered by the next extract.
- Pilot `ai_introduction` (and any future JSON-only lesson): **edit JSON directly**; extractor never overwrites it.
- Before every PR: `validate-lessons.mjs`, `extract-lessons.mjs --check`, `test-loader.mjs`, `node --check` on touched JS, smoke + a11y locally.
- End-state (D6, after C4): all lessons JSON-only, inline bodies deleted, inline kept solely as the loader's offline fallback until the service worker covers lesson JSON.

### Phases

| Phase | Scope | Key files | Exit criteria | Effort (solo senior, familiar) |
|---|---|---|---|---|
| **P0 — Trust restoration** | A1, A2, A3, A10 | `practical_langchain`/`practical_agents` lessons + inline, capstone 21, `ai_ethics`, `README.md`, `ci.yml` | No deprecated-API-taught-as-current anywhere; safety reframed; AI Act dates current; CI import-smoke leg green | 3–4 d |
| **P1 — Flagship content** | B1 (MCP), B2 (reasoning), A4–A9 | new lesson files + inline, `frontier_map`, `ai_introduction` (JSON), `llm_evaluation`, `rag_vector_databases`, stamps | 23 lessons sequential; stamps ≤ 2026-12; new lessons pass all gates; import-smoke covers new deps | 9–11 d |
| **P2 — Experience & durability** | C1, C2, C5, C9 | schema, `quiz-system.js`, `main.js`, new `check-freshness.mjs` + `freshness.yml`, badge render | Freshness bot live; 2 new question types in production + migrated questions; certificate downloadable; reduced-motion respected | 6–7 d |
| **P3 — Depth** | B3, B4, C3, C4 | new lessons, `quiz-system.js`, `sw.js`, `ai-animations.js` | 25 lessons; red-team lab grades starter-fail/solution-pass; SRS review surface; offline reload works | 9–10 d |
| **P4 — Bigger swings (backlog)** | B5–B9, capstone #4, C6–C8, D6 | new lessons, `capstones/mcp-agent/`, renderer extras | As specified per item; D6 JSON-only migration complete | 15–20 d |

Total through P3: ~28–32 person-days. Order rationale: P0 protects trust (the course's core asset) and is small; P1 ships the two highest-ROI modules while the analysis is fresh; P2 makes P0/P1 durable (freshness bot) and fixes the assessment sameness; P3 deepens the agent story; P4 is capacity-driven.

PR strategy for P0 (small, reviewable): **PR1** = A10 + A3 (docs + ethics table). **PR2** = A1 (LangChain migration + quiz fix + CI import-smoke leg). **PR3** = A2 (safety reframing + capstone red-team expansion; depends on PR2 since it touches the same lessons).

---

## 5. Risks + mitigations

- **Renumbering confusion** (D1): ids stable + progress keyed by id (saves carry forward); smoke asserts numbers are sequential 1..N with no gaps; RELEASE_NOTES + README updated in the same PR; placement-test bonus questions unaffected (they key off ids).
- **LangChain 1.x churn inside 1.x:** pins floor at `>=1.0,<2`; CI import-smoke leg runs the actual lesson imports on every PR; quarterly audit (A5/C1) catches the rest.
- **MCP spec churn** (six-month release cadence; next spec 2027-03-30): lesson cites spec version + date explicitly; frontier-map pointer; freshness bot flags it like any other content.
- **Model landscape shifts again:** D5 provider-agnostic policy keeps content from rotting around model names; toy models allowed only where stability is the point.
- **Scope creep across 9 candidate modules:** phase gates are hard — P3+ items don't start until the previous phase's exit criteria are met; each module ships independently (no big-bang release).
- **Ordering-question accessibility:** keyboard up/down + `aria-live`; axe-core job must stay at 0 serious/moderate/critical.
- **Dual-source (inline/JSON) confusion:** workflow codified in §4; D6 gives it a planned exit after PWA.
- **Pyodide + service-worker cache bloat:** cache Pyodide on demand with versioned keys; show offline-ready status; never cache user progress through the SW.
- **Red-team content safety:** attack examples stay synthetic and self-contained (learner attacks their own capstone agent); no working exploits against third-party services; OWASP citations keep framing defensive.

---

## 6. Definition of Done (whole plan)

**P0:**
- [x] `grep -r "AgentExecutor\|create_tool_calling_agent" lessons/ capstones/` → only legacy-note mentions; Lesson 18 quiz teaches `create_agent` as correct.
- [x] No lesson/capstone doc presents filtering as a security boundary; capstone red-team set ≥18 cases incl. indirect injection.
- [x] Lesson 4 regulatory table matches consolidated AI Act text (as amended 2026-07-27).
- [x] README fixed (typo, honest-limitations, docs table); CI import-smoke leg green.

**P1:**
- [x] 23 lessons, sequential numbers, all gates green; `reasoning_models` + `mcp_tool_integration` shipped with quizzes, labChecks, tracks, animations.
- [x] Zero `Last verified` stamps older than 2026-12; quarterly audit run + RELEASE_NOTES entry + named owner.
- [x] Frontier Map includes MCP / durable agents / reasoning / routing rows.

**P2:**
- [x] `lastVerified` in schema (required + backfilled on 23 core + quantum lessons); freshness bot live (`freshness.yml` + fixture tests); UI badges render (sidebar + header).
- [x] `code-completion` + `ordering` live in production quizzes; `mcq-code` in use (3 spot-the-bug conversions); score-math test green; a11y covers both new surfaces.
- [x] Certificate downloadable from the completion modal (canvas PNG; `certificateIssuedAt` persisted).

**P3:**
- [x] 25 lessons; LangGraph + security modules shipped; red-team labCheck (`redteam_report_score`) grades starter-FAILS/solution-PASSES; scored `--report` artifact on the capstone agent.
- [x] Review (SRS) surface persists across sessions (`progress.reviewQueue`, 1/3/7 day intervals); offline reload works incl. the Pyodide lab (`tests/offline.mjs`).

**P4 (per item):**
- [x] Remaining modules (B5 context engineering in Lesson 15; B6/B7/B8/B9 lessons) + capstone #4 (`capstone_mcp_agent` + `capstones/mcp-agent/` starter/expected/rubric files, 4/4 gate tier) + C6 rubric self-grade UI + C7 .ipynb export + C8 provider toggle; D6 JSON-only migration complete with inline retained only as generated offline fallback (`lessons-fallback.js`).

**Cross-cutting:** every phase updates `RELEASE_NOTES.md`, `README.md` lesson table, and (where touched) `SUSTAINABILITY_PROCESS.md`; `CONTENT_ROADMAP.md` gets a pointer line: "Superseded for new work by `IMPLEMENTATION_PLAN_2026-12.md`."

---

## 7. Immediate next actions (for operator)

1. ~~Approve D1–D6~~ **Done 2026-12-20** — all six locked at recommended options (see above).
2. ~~Name the quarterly owner~~ **Done 2026-12-20** — owner: Chris Edwards (repo owner). Recorded in `SUSTAINABILITY_PROCESS.md`; the C1 bot (P2) makes the role lighter but not optional.
3. **Start P0:** PR1 (A10 + A3) → PR2 (A1 + CI import-smoke leg) → PR3 (A2). Each is independently reviewable.
4. After P0 merges, green-light **P1** (MCP module first — B1; it consumes A1's migration and is the analysis's highest-ROI item).
5. Optional: add the supersession pointer to `CONTENT_ROADMAP.md` and the shipped-status line to the old `IMPLEMENTATION_PLAN.md` header in PR1.