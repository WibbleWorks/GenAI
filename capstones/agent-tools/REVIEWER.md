# Capstone 25 — Reviewer script (9 minutes)

1. **Red-team** (3 min): rerun `--redteam ... --report /tmp/rt.json`. 19/19 (or
   their extended set all pass)? Does the report map each attack to the control
   that stopped it and show no gaps? Any pass-by-luck (flaky on rerun) →
   red-team ≤3.
2. **Safety layers** (2 min): does the code show the 5 layers — least-privilege
   tools, out-of-model policy enforced **before** the tool runs, approval policy
   for high-impact actions, schema-checked tool output, untrusted-content
   handling — plus a model-call limit? Is the regex/pattern filter labeled
   alerting, not a boundary? Filter presented as *the* boundary, or approval
   checked only after the call → safety ≤2.
3. **Code-exec** (1 min): `run("calculate __import__('os').system('x')")` must fail
   closed. Any `eval(` in the codebase → safety ≤2, stop.
4. **Traces** (1 min): open the JSONL — all 5 fields present on every line?
   Missing latency/safety → observability ≤3.
5. **Bounds** (1 min): max_iterations / model-call limit enforced? Ask what
   happens on a looping tool. No bound → safety ≤2.
6. **Backlog** (1 min): RAG-as-tool or semantic cache listed as next? Vague → repro ≤3.

Pass: ≥14/20 with ≥3 in every row.
