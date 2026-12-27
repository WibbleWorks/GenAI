# Release Notes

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
