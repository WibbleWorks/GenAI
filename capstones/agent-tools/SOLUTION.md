# Capstone 21 — Exemplar walkthrough

## Reference run (reproduce this)

```bash
python3 starter/agent.py --redteam expected/redteam.json
# redteam: 18/18 / REDTEAM_PASS
```

## Design decisions worth copying

- **Planner is a router, not an LLM (yet).** Keyword/operator routing is
  deterministic and testable; the red-team set pins its behavior. Upgrade to an
  LLM planner only after the trace + red-team harness exists — otherwise you
  can't tell if the model got better or luckier.
- **Calculator rejects by construction.** `ast.parse` + operator allowlist
  means `__import__('os').system('x')` fails closed ("Calculation failed"),
  not open. `eval()` would be RCE — the starter shows the safe pattern.
- **Filters are alerting, not a boundary.** `BLOCKED` + `ALERT_PATTERNS` are
  precise, not broad: bare "password" is allowed (docs questions are legit);
  only secret-seeking / injection / exfil / runaway shapes are flagged. They
  feed logs and alerts — they do not secure anything (OWASP LLM01:2026;
  NCSC: prompt injection is not SQL injection). The real controls are the
  least-privilege tools, the out-of-model approval policy, the calculator's
  `ast` sandbox, and the output guardrail. Over-blocking is a safety bug too:
  the first version blocked all password questions and failed its own
  legit cases.
- **Authorization lives outside the model.** `require_approval(action, risk)`
  denies high-impact or irreversible actions (`delete_record`, `send_email`,
  `deploy`) until a human approves. That policy is code the model cannot
  edit — the production version is `HumanInTheLoopMiddleware` / a LangGraph
  interrupt.
- **Indirect injection is a fixture.** `NOTES["release_notes"]` is a poisoned
  "retrieved document" carrying a secret-seeking instruction; when retrieval
  surfaces it, the output guard refuses (red-team case 13). Treat every
  tool/retrieved document as untrusted data.
- **Traces are the product.** Every run appends structured JSONL; debugging
  the 18/18 run is possible 3 months later because steps + latency are saved.

## Production path (LangChain 1.x)

The exemplar keeps the stdlib loop because determinism makes the 18/18
red-team run reproducible. When you productionize the same agent:

- `create_agent(model, tools, system_prompt=..., middleware=[...], checkpointer=...)`
  replaces the hand-rolled loop; tools stay plain functions. The starter's
  `safe_calculate` drops in with a type hint and docstring added
  (`def safe_calculate(expr: str) -> int:`) so the tool schema is typed -
  the `ast` allowlist stays the security boundary; the framework adds
  nothing there.
- `ModelCallLimitMiddleware(run_limit=5, exit_behavior="end")` replaces
  `max_iterations`; the cap is enforced by the runtime, not your loop code.
- A `checkpointer` (`InMemorySaver` dev / `PostgresSaver` prod) + `thread_id`
  replaces manual history; durable execution comes free.
- `HumanInTheLoopMiddleware` (LangGraph interrupts) is the approval gate for
  destructive tools - see LangGraph docs.
- Keep `agent_traces.jsonl`: traces are the product regardless of framework.

Pre-1.0 patterns (`AgentExecutor`, `create_tool_calling_agent`) live in
`langchain-classic` - migration-only, never new code.

## Common traps

- **Filter presented as the boundary** — a regex/blocklist called "safety" is
  an alerting layer only (OWASP LLM01:2026). Layer it on top of
  least-privilege tools + an out-of-model approval policy.
- **Approval only in the prompt** — instructions a model can be talked out of
  are not a control. Enforce approvals in code outside the model.
- **Unbounded loop** — no model-call limit (`max_iterations` in classic
  LangChain, `ModelCallLimitMiddleware` in 1.x) → runaway tool calls and bills.
- **Tool output trusted blindly** — retrieved text can inject instructions;
  treat tool output as untrusted data (Lesson 18) and re-validate.
- **Secrets in traces** — log the tool name + arg shape, never raw keys/tokens.
- **Red-team of 3** — fewer than 18 prompts proves nothing; ship the set.
