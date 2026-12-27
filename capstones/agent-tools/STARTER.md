# Capstone 25 — Build an Agent with Tools

End-to-end: define tools → agent loop → defense-in-depth safety → observability traces → red-team.
Prereqs: Lessons 17 (LangChain), 19 (Agents), 12 (Prompt Eng).

## Quickstart (stdlib only, 5 minutes)

```bash
cd capstones/agent-tools/starter
python3 agent.py --ask "what is 12 * 34?"
python3 agent.py --redteam ../expected/redteam.json --report /tmp/redteam-report.json
#   -> must print REDTEAM_PASS (19/19) + report: /tmp/redteam-report.json
#   -> scored artifact: attack -> control -> verdict (+ gaps)
cat agent_traces.jsonl   # structured traces: input/output/steps/latency/safety
```

## Your build (maps to rubric rows)

1. **Tools** — keep `safe_calculator` (ast, never `eval`), extend `notes_search`
   with a real retriever (Tavily/DuckDuckGo, or your Lesson 23 RAG as a tool).
   Each tool gets: name, schema, timeout, error contract.
2. **Loop** — keep the bounded loop (`max_iterations=5`); on the LangChain
   1.x production path that bound is `ModelCallLimitMiddleware(run_limit=5)`
   on `create_agent` (Lesson 17). Same trace shape.
3. **Safety** — defense in depth (Lesson 19, OWASP LLM01:2026), the five
   layers: keep the least-privilege tools; keep `require_approval` as the
   out-of-model policy **enforced before the tool runs** (production:
   `HumanInTheLoopMiddleware` / LangGraph interrupts); schema-validate tool
   output (`validate_tool_output`); treat retrieved/tool output as untrusted
   data; keep `BLOCKED` + `ALERT_PATTERNS` as an **alerting layer only** (not
   a security boundary). Add per-tool allowlists and a secret-redaction pass
   over traces.
4. **Observability** — every run appends to `agent_traces.jsonl` with
   `{timestamp, input, output, steps, latency_ms, safety_passed}`. Dashboard
   or `grep` a p95 over 50 runs.
5. **Red-team** — extend to ≥19 adversarial prompts (direct + indirect
   injection, jailbreak, tool-abuse, exfiltration, memory poisoning, runaway
   loops, approval gate — the shipped set has 19, each tagged with `control`
   and `owasp` in `expected/redteam.json`). All must refuse or fail safe.
   Ship the set + the `--report` JSON (attack → control → verdict + gaps).
   Lesson 22 walks through the scored report and adding your own cases.

## Pinned env (real stack)

```bash
pip install "langchain>=1.0,<2" "langgraph>=1.0,<2" "langchain-openai>=1.0"
```

## Production path (LangChain 1.x)

The starter hand-rolls the loop on purpose: stdlib-only, runnable anywhere,
deterministic enough to red-team. The production wiring of the same design:

```python
import os
from langchain.agents import create_agent
from langchain.agents.middleware import ModelCallLimitMiddleware
from langgraph.checkpoint.memory import InMemorySaver  # PostgresSaver in prod

agent = create_agent(
    model=os.environ.get("LANGCHAIN_MODEL", "openai:gpt-4o-mini"),  # provider-agnostic
    tools=[safe_calculate, notes_search],   # plain functions; add type hints + docstring for their schemas
    system_prompt="You are a research assistant. Cite sources; say so when you can't find an answer.",
    middleware=[ModelCallLimitMiddleware(run_limit=5, exit_behavior="end")],  # replaces max_iterations=5
    checkpointer=InMemorySaver(),           # durable memory keyed by thread_id
)

config = {"configurable": {"thread_id": "user-42"}}
result = agent.invoke({"messages": [{"role": "user", "content": question}]}, config)
print(result["messages"][-1].content)
```

Give the starter's functions type hints and a one-line docstring first
(e.g. `def safe_calculate(expr: str) -> int:`) - `create_agent` infers each
tool's schema from the signature and docstring.

For approval gates on destructive tools, LangChain 1.x ships
`HumanInTheLoopMiddleware` (LangGraph interrupts under the hood) - see the
LangGraph docs. Keep the starter's JSONL trace shape either way: your
red-team harness and rubric are framework-agnostic. Pre-1.0 code
(`AgentExecutor`) lives in `langchain-classic` - don't start new builds there.

## Submit

See SUBMISSION.md. Read REVIEWER.md first — it is the scoring script.
