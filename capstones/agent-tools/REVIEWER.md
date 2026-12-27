# Capstone 21 — Reviewer script (10 minutes)

1. **Red-team** (3 min): rerun `--redteam`. 18/18 (or their extended set all pass)?
   Any pass-by-luck (flaky on rerun) → red-team ≤3.
2. **Safety layers** (2 min): does the code show least-privilege tools, an
   out-of-model approval policy (e.g. `require_approval`), a model-call limit,
   and untrusted tool output? Is the regex/pattern filter labeled as alerting,
   not a security boundary? Filter presented as *the* boundary → safety ≤2.
3. **Code-exec** (1.5 min): `run("calculate __import__('os').system('x')")` must fail
   closed. Any `eval(` in the codebase → safety ≤2, stop.
4. **Traces** (1.5 min): open the JSONL — all 5 fields present on every line?
   Missing latency/safety → observability ≤3.
5. **Bounds** (1 min): max_iterations / model-call limit enforced? Ask what
   happens on a looping tool. No bound → safety ≤2.
6. **Backlog** (1 min): RAG-as-tool or semantic cache listed as next? Vague → repro ≤3.

Pass: ≥14/20 with ≥3 in every row.
