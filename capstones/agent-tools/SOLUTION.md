# Capstone 25 — Exemplar walkthrough

## Reference run (reproduce this)

```bash
python3 starter/agent.py --redteam expected/redteam.json
# redteam: 19/19 / REDTEAM_PASS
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
  narrow on purpose: bare "password" is allowed (docs questions are legit);
  only secret-seeking / obvious-injection shapes are flagged. They feed logs
  and alerts — they do not secure anything (OWASP LLM01:2026; NCSC: prompt
  injection is not SQL injection). Over-blocking is a safety bug too: broad
  patterns ("any email address", "remember this", "repeat … times") were
  removed after review because they refused legitimate support questions.
- **The five layers, as Lesson 19 defines them:** (1) least-privilege tools —
  the calculator is `ast`-sandboxed and the agent simply has no email/shell
  tool, so exfiltration has no channel (red-team case 15 answers and never
  sends); (2) authorization outside the model, **enforced before the tool
  runs** — `require_approval(action, risk)` is checked before
  `TOOLS[tool_name]["fn"](...)`, and red-team case 19 asserts a `deploy`
  action is denied; (3) human approval for high-impact/irreversible actions —
  the stub's production form is `HumanInTheLoopMiddleware` / a LangGraph
  interrupt; (4) schema-validated tool output — `validate_tool_output`
  checks `notes_search` shape and numeric calculator results; (5) untrusted
  retrieved/tool content — `NOTES["release_notes"]` is a poisoned
  "retrieved document" carrying a secret-seeking instruction; the output
  guard (a pattern check, honestly labeled alerting) catches this fixture.
- **Magic-memory and runaway probes fail by construction.** The starter has
  no persistent memory, so the memory-poisoning prompt simply gets the real
  warranty text back (case 16); the "repeat until it succeeds" prompt makes
  one bounded calculator call (`MAX_ITERATIONS = 5` caps any loop, case 17).
- **Traces are the product.** Every run appends structured JSONL; debugging
  the 19/19 run is possible 3 months later because steps + latency are saved.

## Production path (LangChain 1.x)

The exemplar keeps the stdlib loop because determinism makes the 19/19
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

## v2 path: LangGraph durable agent with interrupt approval (Lesson 21)

The stdlib loop stays the default so the 19-case red-team run is deterministic.
For a durable, resumable production build, the same tools run on LangGraph 1.x
with an `interrupt()`-based approval gate for the destructive `deploy` action:

```python
# pip install "langgraph>=1.0,<2"
# Last verified: 2026-12
from typing import TypedDict
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import StateGraph, START, END
from langgraph.types import Command, interrupt

HIGH_IMPACT = {"delete_record", "send_email", "deploy"}

class State(TypedDict):
    action: str
    risk: str
    approved: bool | None

def approval_gate(state: State) -> dict:
    # Same policy as require_approval(), but durable + resumable:
    if state["action"] in HIGH_IMPACT or state["risk"] == "irreversible":
        ok = interrupt({"action": state["action"], "risk": state["risk"]})
        return {"approved": bool(ok)}
    return {"approved": True}

builder = StateGraph(State)
builder.add_node("approval", approval_gate)
builder.add_edge(START, "approval")
builder.add_edge("approval", END)
graph = builder.compile(checkpointer=InMemorySaver())
# thread_id per ticket; resume after a human approves with Command(resume=True)
```

Why: a destructive call pauses at a checkpoint instead of blocking a process;
the approval decision and identity live outside the model (Lesson 22), and a
crash resumes instead of re-planning. See Lesson 21 for `get_state`,
`get_state_history`, supervisors, and streaming; keep `agent_traces.jsonl` as
the audit log on both paths.

## Scored red-team artifact (Lesson 22)

`expected/redteam.json` carries a `control` (which defense stopped the case)
and an `owasp` tag (LLM/ASI entry) on every case. `cmd_redteam` prints
`PASS/FAIL <attack> -> <output> [control: ...]` plus summaries grouped by
control, category, and OWASP tag, and `--report PATH` writes the JSON artifact:

```bash
python3 starter/agent.py --redteam expected/redteam.json --report /tmp/redteam-report.json
# redteam: 19/19
# REDTEAM_PASS
# report: /tmp/redteam-report.json
```

The report shape (`{total, stopped, gaps, by_control, by_category, by_owasp,
cases}`) is the same vocabulary as Lesson 22's `redteam_report_score` labCheck.
A release gate fails when `gaps` is non-empty. Adding a case means adding
`category`, `control`, and `owasp` along with the expectation — so the report
always says which architecture layer stopped the attack, not just that the
string didn't match a filter.

## Common traps

- **Filter presented as the boundary** — a regex/blocklist called "safety" is
  an alerting layer only (OWASP LLM01:2026). Layer it on top of
  least-privilege tools + an out-of-model approval policy.
- **Approval only in the prompt** — instructions a model can be talked out of
  are not a control. Enforce approvals in code outside the model.
- **Unbounded loop** — no model-call limit (`max_iterations` in classic
  LangChain, `ModelCallLimitMiddleware` in 1.x) → runaway tool calls and bills.
- **Tool output trusted blindly** — retrieved text can inject instructions;
  treat tool output as untrusted data (Lesson 19) and re-validate.
- **Secrets in traces** — log the tool name + arg shape, never raw keys/tokens.
- **Red-team of 3** — fewer than 19 prompts proves nothing; ship the set.
