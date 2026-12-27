# Course Analysis & Extension Plan — December 2026

**Date:** 2026-12-20
**Scope:** Full-course review against the state of the GenAI field as of December 2026. Companion to `CRITICAL_REVIEW.md` (2025-07) — that review fixed the course's internal bugs; this one addresses **external drift**: what changed in the field in the ~17 months since the content was last verified.
**Method:** Read all 21 lessons, quiz data, capstone starters, player code, CI config, and process docs; cross-checked against current upstream facts (LangChain/LangGraph releases, MCP spec & adoption, OWASP GenAI Top 10 2026, EU AI Act timeline as amended by the Digital Omnibus, open-weight model landscape).

---

## Executive Summary

The course's **structure and engineering are in good shape**: JSON-first lessons with manifest hash gates, 7 CI jobs, autograded labs, three portfolio capstones with starter/solution/reviewer pairs, three learning tracks, accessibility auditing in CI, and an honest "production vs research" framing. The P0–P5 portfolio release (2026-09) shows the repo is actively maintained.

The problem is **content currency**. Every code block in `practical-examples.js` still says `Last verified: 2025-07`, and the field moved fast in that window:

1. **The agent stack the course teaches is now deprecated.** LangChain 1.0 / LangGraph 1.0 shipped 2025-10-22. `create_tool_calling_agent` + `AgentExecutor` moved to `langchain-classic`; the standard is `langchain.agents.create_agent` + middleware. Lesson 18's quiz currently marks the deprecated API as the **correct** answer — exactly the failure mode `CRITICAL_REVIEW.md` C7 flagged, now recurring.
2. **MCP — the industry standard for agent-tool integration — has zero coverage.** Two years post-launch: ~96k servers in the official registry, 5B+ cumulative SDK downloads, governed by the Agentic AI Foundation (Linux Foundation) since Dec 2025, stateless core spec (2026-07-28), with Apps / Enterprise-Managed Authorization / Tasks / Events / Skills extensions.
3. **Reasoning models / test-time compute — the biggest capability shift of 2025–26 — are absent.**
4. **Agent-safety teaching is now actively contrary to current guidance.** The capstone and lesson teach regex deny-lists as prompt-injection defense; OWASP (LLM Top 10 2026, published 2026-08-04) and NCSC are explicit that filters are not a security boundary — authorization must live outside the model. Excessive Agency rose to #3.
5. **Regulatory content is stale.** The EU AI Act reached general application 2026-08-02; the Digital Omnibus (Reg. 2026/1744, in force 2026-07-27) moved high-risk deadlines to 2027-12-02 / 2028-08-02. The ethics lesson mentions the Act with no structure or dates.
6. **All 105 quiz questions are `multiple-choice`** despite Roadmap T5.1 claiming mixed types (code completion, spot-the-bug, scenario).
7. **Model references are dated** (`gpt-4o-mini` ×12, `gpt2`, `facebook/opt-1.3b`) while the 2026 default pattern is open-weight/closed routing with current small instruct models.

Recommended sequencing: **A (currency fixes, ~1 week) → B1 (MCP + reasoning models, ~2 weeks) → C1 (freshness automation + quiz types, ~2 weeks) → B2/B3 (bigger new modules) ongoing.**

---

## What's Already Good (don't touch)

- JSON-first loader with inline fallback, manifest hash gate, schema validation in CI.
- Capstone starters are stdlib-only and runnable everywhere — excellent design decision.
- Autograded labs with starter-FAILS / solution-PASSES execution proof.
- 7-job CI including axe-core a11y, version-pin lint, Pyodide-safe import checks.
- Honest framing culture (Frontier Map lesson, quantum spin-out with per-claim citations).
- Three-layer progress persistence + export/import + optional Supabase sync.

---

## Section A — Currency fixes (improve existing lessons)

Priority order. These protect the course's core asset: trust.

| # | Item | Where | What / Why | Effort |
|---|------|-------|------------|--------|
| A1 | **Migrate agent stack to LangChain 1.0 / LangGraph 1.0** | Lesson 16 (`practical_langchain`), Lesson 18 (`practical_agents`), capstone 21 (`agent-tools`), all code blocks using `AgentExecutor` | Replace `create_tool_calling_agent` + `AgentExecutor` with `langchain.agents.create_agent` (+ middleware: `ModelCallLimitMiddleware` replaces `max_iterations`, checkpointer replaces manual history). Add a short "legacy note" box: pre-1.0 code lives in `langchain-classic` (and `langchain_community` was sunset 2026-05) — learners will encounter both in the wild. **Fix Lesson 18 quiz Q4, which currently marks the deprecated API as correct.** Update `pip install langchain>=0.3` → `>=1.0`. | M |
| A2 | **Reframe agent safety: defense in depth, not regex** | Lesson 18 safety section, capstone 21 starter (`BLOCKED` list) + SOLUTION, `capstone_agent.json` guardrail code | The regex deny-list pattern teaches a false sense of security. OWASP LLM Top 10 2026 (LLM01) + NCSC: prompt injection is not SQL injection; input filters alert, they don't enforce. Reframe around: (1) least-privilege tools, (2) authorization enforced **outside the model** per action, (3) human approval for high-impact/irreversible actions (LangGraph interrupts / middleware), (4) schema-validate tool outputs, (5) treat all tool/retrieved content as untrusted data. Keep the regex demo but label it "alerting layer, not a boundary." Cite OWASP LLM01/LLM03:2026 + AI Agent Security cheat sheet. | S |
| A3 | **EU AI Act update** | Lesson 4 (`ai_ethics`) | Add the actual structure + current dates: prohibitions & AI-literacy duty (Art. 4) since 2025-02-02; GPAI obligations since 2025-08-02; transparency (Art. 50: chatbot disclosure, deepfake labeling, synthetic-content marking) since 2026-08-02; high-risk Annex III since 2027-12-02, Annex I since 2028-08-02 (per Digital Omnibus Reg. (EU) 2026/1744). Note the AI-literacy obligation as the regulatory hook for courses like this one. | S |
| A4 | **Update model references** | All lessons | `gpt-4o-mini` (×12) → make snippets provider-agnostic (env-var model id, or a small "swap your provider" note per block); `facebook/opt-1.3b` / `gpt2` in capstone 20 + Lesson 14 → a current small instruct model (Qwen3 / Gemma-3-class 0.5–4B; verify license + Colab T4 fit at write time). Add to Lesson 14 or Frontier Map: **routing is the 2026 production default** — open-weight within ~5% of closed on code/reasoning, closed still ahead on general knowledge & very-long-context retrieval. | M |
| A5 | **Run the quarterly audit for real; fix stamps** | All 20 `Last verified: 2025-07` blocks | The process exists (`SUSTAINABILITY_PROCESS.md`) but stamps are 17 months old. Re-run examples against pinned versions, bump stamps, write the RELEASE_NOTES entry. Pair with C1 so this doesn't recur. | M |
| A6 | **Extend Frontier Map table** | Lesson 17 (`frontier_map`) | Add rows: MCP (production), durable/lang-based agents w/ checkpointing (production), reasoning models (production, with cost caveats), open-weight routing (production), A2A (early), quantum ML (research — unchanged). The lesson's judgment framework is good; its map is out of date. | S |
| A7 | **Extend the AI timeline** | Lesson 1 (`ai_introduction`) | Current timeline ends "2023–Present — Agentic & Multimodal AI." Add 2024–2026 milestones: reasoning models (R1, Jan 2025), MCP (Nov 2024 → Linux Foundation Dec 2025), open-weight parity on code/reasoning, agentic coding, EU AI Act phasing. | S |
| A8 | **Evaluation lesson: 2026 tooling landscape** | Lesson 15 (`llm_evaluation`) | Ragas is fine for RAG faithfulness; position it in the current landscape: LangSmith, Braintrust, Arize Phoenix, DeepEval, promptfoo; LLM-as-judge **with calibration against human labels**; **agentic trajectory evals** (not just final-answer); eval-driven development (evals as CI gates — the course already does this for code, extend the idea pedagogically). | S |
| A9 | **RAG lesson refresh** | Lesson 13 | Light touch: hybrid search + rerankers as default production pattern; agentic retrieval (retrieval as a tool the agent calls); long-context-vs-RAG tradeoff (cost/latency/lost-in-the-middle); note OWASP LLM09:2026 vector/embedding weaknesses + corpus-poisoning risk (ties to A2). | S |
| A10 | **README + docs hygiene** | `README.md`, `RELEASE_NOTES.md` | (a) Capstone table header contains a stray Cyrillic word ("вертикаль") — replace with "Vertical." (b) "Honest Limitations" still says "the runtime loader still reads inline JS" — stale since P5; loader.js is JSON-first with inline fallback. (c) Track naming needs no change: `leader` id with "Manager" display name is the documented 2026-09-19 decision (id kept for progress compat) — new content should just follow the same convention. | XS |

---

## Section B — Extensions (new modules)

Ranked by impact-to-effort. Each maps to the existing lesson shape (schema, quiz, animation, tracks) so they slot into the current machine.

### B1. **MCP: Connecting Agents to the Real World** — Expert / Builder-required
*The single highest-ROI new module. In 2026 this is how agents reach tools; the course's agent lessons currently hand-roll tools with `@tool`-style functions and stop.*

- Why: MCP is the de facto standard (~96k registry servers, 5B+ SDK downloads, Agentic AI Foundation under the Linux Foundation, adopted by ChatGPT/Copilot/Gemini/Cursor/VS Code). Every job posting for "AI engineer" now implies MCP literacy. The course teaches agents without it.
- Outline (~60 min):
  1. Why a protocol: the N×M tools-vs-agents problem.
  2. Architecture: host / client / server, JSON-RPC 2.0; tools vs resources vs prompts; transports (stdio, streamable HTTP); the 2026-07-28 stateless-core spec.
  3. Build a minimal MCP server (Python SDK, Colab-runnable) exposing 2–3 tools — mirrors the existing capstone starter pattern (stdlib-only where possible).
  4. Connect it to a `create_agent` agent (ties into A1).
  5. Auth & enterprise: OAuth, Enterprise-Managed Authorization (stable since 2026-06).
  6. Security: tool poisoning, rug pulls, tool shadowing, confused deputy, supply chain (OWASP MCP Security cheat sheet; the arXiv finding that ~40% of public remote servers expose tools without auth).
  7. Frontier pointer: Tasks / Events / Skills extensions (beta), A2A agent-interoperability.
- Animation idea: agent ↔ client ↔ server message-flow visualizer (reuse the agent-simulator scaffolding).
- Quiz: 5 MCQ on trust boundaries, transports, tool-vs-resource, auth, poisoning.

### B2. **Reasoning Models & Test-Time Compute** — Advanced/Expert
*The biggest capability shift since chat models; zero coverage today.*

- Outline (~45 min): what reasoning models do (long internal traces, backtracking); test-time compute scaling (Snell et al. — optimal allocation beats a 14× larger model FLOPs-matched); the cost reality (5–20× tokens per answer); when to use vs. non-reasoning models (routing); reasoning traces as audit/guardrail surface for agents; prompt-engineering implications (don't over-constrain CoT for reasoning models); open-weight reasoning landscape (R1-distill family, Qwen-Thinking class) and why it matters for the fine-tuning capstone.
- Ties into: Lesson 12 (prompt engineering), Lesson 15 (eval), Lesson 17 (frontier map — reasoning = production with cost caveats).

### B3. **Agentic Workflows with LangGraph** — Expert / Research
*The production runtime underneath LangChain 1.0; natural sequel to Lessons 16/18 and capstone 21.*

- Outline (~60–75 min): when `create_agent` is enough vs. dropping to `StateGraph`; nodes/edges/state; checkpointing & persistence (durable execution, time travel); human-in-the-loop interrupts (the concrete answer to A2's "human approval for high-impact actions"); multi-agent supervisor patterns (replaces Lesson 18's string-matching "manager" router, which is a toy); streaming.
- Capstone upgrade path: capstone 21 v2 = same agent, rebuilt on LangGraph with an interrupt-based approval step for a destructive tool + trace eval.

### B4. **AI Security & Red-Teaming** — Expert (or deepen Lesson 4 + capstone 21)
*Curriculum backbone: OWASP Top 10 for LLM Applications 2026 (published 2026-08-04) + Agentic AI – Top 10 (ASI).*

- Outline: LLM01 prompt injection (direct + **indirect** via retrieved content/tool output/memory), LLM02 sensitive disclosure, LLM03 excessive agency (now #3), LLM04 supply chain (MCP registries, model weights), LLM05 data/model poisoning (RAG corpus poisoning), LLM06 unbounded consumption (denial-of-wallet via agent loops), LLM08 hidden context exposure, LLM09 vector weaknesses.
- Hands-on: extend the existing `expected/redteam.json` pattern into a graded red-team exercise — learners attack their own capstone agent (indirect injection via a poisoned "document," tool-abuse escalation, exfiltration via a legitimate channel) and report which control stopped each attack. Fits the autograded-lab infrastructure perfectly.
- Guardrails-frameworks survey (NeMo Guardrails, Guardrails AI, Invariant, Llama Guard class) — positioned per OWASP as alerting layers, not boundaries.

### B5. **Context Engineering** — Expert (could be an expansion of Lesson 12 rather than a new lesson)
- The 2026 evolution of "prompt engineering": deciding what enters the context window — instructions, retrieval, tool schemas, memory, state; compaction/summarization for long sessions; memory systems (episodic vs. procedural); prompt caching & its cost/latency effects; why "prompt engineering" alone undersells the job.
- Cheap to ship as Lesson 12.5 or a major expansion; high perceived-modernity payoff.

### B6. **Multimodal LLMs** — Advanced
*Currently zero coverage; every production LLM stack touches it.*

- Outline: vision-language models (image → text), document extraction patterns (the #1 enterprise LLM use case), screenshot/UI agents, audio input/output, image generation APIs (brief), evaluation challenges for multimodal output, cost/latency of vision tokens.
- Lab: document-Q&A pipeline building on capstone 19's RAG skeleton (OCR-free: use a VLM directly).

### B7. **Local & On-Device AI** — Intermediate/Advanced
- Outline: why local (cost, privacy, latency, sovereignty); quantization basics (4-bit/GGUF); runtimes (llama.cpp, Ollama, vLLM for serving); sizing a model to a GPU (the 2026 tables: 27B-class on one 24–32GB GPU); when self-hosting beats API (sustained-utilization breakeven).
- **Marquee option: browser-native inference.** The course already ships Pyodide; adding a WebGPU path (WebLLM / transformers.js) to run a real small model **in the browser with no API key** would be a unique differentiator for a browser-based course and turns Lesson 9/14 from "simulated preview" into real execution. Medium effort, high wow.

### B8. **LLM Ops / Production LLM Stack** — Expert (consolidates existing Manager labs)
- The cost/latency/incident/A-B labs shipped in P3 are fragments; consolidate into one module: observability (OpenTelemetry GenAI semantic conventions; Langfuse/Phoenix/LangSmith tracing), evals in CI, cost management (caching, batching, routing, semantic caching), LLM incident response (regression detection → rollback → prompt/version diffing), online evaluation & A/B for LLM features.

### B9. **AI-Assisted Engineering** — Beginner/Intermediate (optional "meta" module)
- How professionals actually use AI in 2026: coding agents, plan→implement→verify loops, reviewing AI-generated code, knowing where models are unreliable (jagged capabilities). Meta-relevant for every other lesson and highly motivating for learners. Keep it short (~30 min) and opinionated-honest, matching the course's existing tone.

### Capstone #4 (optional, after B1+B3): **"Ship an MCP-Connected Agent"**
MCP server + `create_agent` client + outside-model authorization + HITL approval for one destructive tool + traces + golden-set eval + red-team pass. Reuses the entire capstone infrastructure (STARTER/SOLUTION/SUBMISSION/REVIEWER, golden sets, autograding).

---

## Section C — Course experience improvements

### C1. Freshness engineering (the structural fix)
The audit process exists on paper; stamps prove it didn't run. Automate it:

1. **`lastVerified` field in the lesson schema** (per code block or per lesson) — machine-readable instead of an HTML comment-ish stamp.
2. **CI: staleness bot** — scheduled (monthly) GitHub Action that fails (or opens an issue per lesson) when any `lastVerified` is older than N months (suggest 6). Cheap, immediate accountability.
3. **CI: real execution of framework code.** The `codeblocks` job currently installs only numpy/pandas/sklearn/scipy — LangChain/Transformers code is *statically compile-checked only*. Add a second matrix leg that pip-installs the pinned floors for langchain/langgraph/transformers/peft/trl and runs `--import-smoke` / dry-run variants of each block (no API keys: mock or `--dry-run` flags in examples). This catches exactly the A1-class drift automatically.
4. **UI freshness badge** — render a small "verified YYYY-MM" chip per lesson from the schema; green < 6 months, amber < 12, red after. Turns the course's honesty culture into a visible feature.
5. Consider a `pip index versions` changelog-watcher for the 3–4 load-bearing libs (langchain, transformers, peft, qiskit) that files the existing `stale-code` issue automatically.

### C2. Quiz system: deliver on T5.1
All 105 questions are `multiple-choice`. The roadmap promised mixed types; learners notice sameness. Implement in `quiz-system.js`:
- `code-completion` (fill-in-the-blank with normalized string match),
- `spot-the-bug` (pick the flawed line — pairs perfectly with the new A2 security reframing),
- `ordering` (arrange pipeline steps — great for RAG/agent-loop/MCP-flow lessons),
- optional `free-text` (keyword/regex match with "close" feedback).
Schema already allows `type`; add the renderers + graders, migrate 1–2 questions per LLM-tier lesson first.

### C3. Spaced repetition / review dashboard
Weak-concept data is already collected but only used for an end-of-quiz report. Add a "Review" surface that resurfaces previously-missed questions (simple SM-2-lite intervals) in later lessons or a dedicated review mode. Conversion of "got it once" → "owns it" is the difference between a course and a quiz mill.

### C4. PWA / offline mode (P17, open since the original review)
The course is 100% static + Pyodide — offline is a natural fit: service worker caching app shell + lesson JSON + Pyodide runtime assets. "Take the course on a plane" is a real selling point and removes the last honest-limitation asterisk.

### C5. Certificate of completion
Client-side generated certificate (name, date, track, capstone list) from the existing completion modal + Portfolio gate. Pairs with progress export; low effort, real motivational value. (Skip blockchain/verification theater.)

### C6. Capstone self-grade UI
REVIEWER.md rubrics are markdown-only. Render the 5×4 rubric as an interactive checklist in-app; learner self-scores, result stored in progress (extends the autograded-lab pattern to the capstones). Keeps the "Definition of Done" inside the product instead of in a sibling file.

### C7. Notebook export
One-click "download this lesson's code as .ipynb" (nbformat is trivial JSON to generate client-side). Bridges in-browser learning → Colab/local work, and complements the existing per-block Open-in-Colab buttons.

### C8. Provider-agnostic snippets (UX)
Beyond A4's content fix: a small per-code-block provider toggle (OpenAI-compatible / Anthropic / local-Ollama) generated from one template. Reduces the #1 support burden ("this example assumes one vendor") and teaches portability implicitly.

### C9. Minor polish
- Progress-schema versioning exists (v2) — keep the migration discipline as the schema grows (C1's `lastVerified`, C6's rubric scores).
- Reduced-motion support for the 13 animations (a11y nicety beyond axe's static checks).
- Per-lesson "was this useful?" signal feeding the audit (the review recommended analytics; a local-only counter avoids privacy concerns).
- Naming: no cleanup needed - `leader` id with "Manager" display is the intentional 2026-09-19 decision (A10c corrected); new content follows the same convention.

---

## Recommended sequencing

| Phase | Contents | Est. |
|-------|----------|------|
| **P0 — Trust restoration** | A1 (LangChain 1.0 migration + quiz fix), A2 (safety reframing), A3 (EU AI Act dates), A10 (README hygiene) | ~1 week |
| **P1 — Flagship new content** | B1 (MCP module), B2 (reasoning models), A4–A9 (remaining currency fixes) | ~2 weeks |
| **P2 — Experience & durability** | C1 (freshness automation), C2 (quiz types), C5 (certificate), C9 | ~2 weeks |
| **P3 — Depth** | B3 (LangGraph), B4 (security/red-team), C3 (SRS), C4 (PWA) | ongoing |
| **P4 — Bigger swings** | B5–B9, capstone #4, C6–C8 | as capacity allows |

**The one-sentence version:** the machine is solid, the fuel is 17 months old — spend a week making the agent lessons correct again, then ship MCP and reasoning models as the two headline new modules, and automate staleness detection so this review doesn't repeat in six months.

---

## Sources (checked 2026-12-20)

- LangChain/LangGraph 1.0 release (2025-10-22) + v1 migration guides; `langchain-classic` move; `langchain_community` sunset (2026-05); 0.3 maintenance until 2026-12.
- MCP: modelcontextprotocol.io spec (2026-07-28 stateless core), MCP blog "MCP Turns Two" (2026-11-24), registry counts (~96k servers, Dec 2026), Agentic AI Foundation / Linux Foundation donation (2025-12-09), extension maturity (Apps, EMA stable; Tasks/Events/Skills beta).
- OWASP GenAI: Top 10 for LLM Applications 2026 (published 2026-08-04; Excessive Agency #3), Agentic AI Top 10 (ASI), MCP Security + AI Agent Security + Prompt Injection Prevention cheat sheets; NCSC "prompt injection is not SQL injection."
- EU AI Act: Art. 113 as amended by Regulation (EU) 2026/1744 (Digital Omnibus, in force 2026-07-27) — general application 2026-08-02, GPAI 2025-08-02, Art. 50 transparency 2026-08-02, high-risk Annex III 2027-12-02 / Annex I 2028-08-02, AI literacy (Art. 4) since 2025-02-02.
- Model landscape: H1-2026 open-weight retrospectives (DeepSeek V4, Qwen3.8/Qwen4, GLM-5.3, Kimi K3, Gemma 4, gpt-oss-120b); open-vs-closed parity on code/reasoning, routing-as-default; test-time compute scaling (Snell et al., arXiv:2408.03314).