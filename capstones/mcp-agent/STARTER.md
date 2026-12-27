# Capstone 30 — MCP-Connected Agent

End-to-end: stdio MCP server → client agent → out-of-model authorization and
human approval for one destructive tool → traces → golden-set eval → red-team.
Prereqs: Lessons 23 (Agents), 24 (MCP), 25 (LangGraph), 26 (AI Security), 29 (Agent capstone).

## Quickstart (stdlib only, no API key)

```bash
cd capstones/mcp-agent/starter
python3 agent.py --golden-set ../expected/golden_set.json   # GOLDEN_PASS (8/8)
python3 agent.py --redteam ../expected/redteam.json         # REDTEAM_PASS (14/14)
python3 agent.py --ask "what is 12 * 34?"
python3 agent.py --ask "delete record r1"                   # approval required
python3 agent.py --ask "delete record r1" --approve delete_record:r1
cat mcp_agent_traces.jsonl                                  # structured traces
```

## Your build (maps to rubric rows)

1. **Server** — keep the stateless 2026-07-28 MCP wire shape (`server/discover`,
   per-request `_meta`, `resultType: "complete"`, `-32022` on bad versions, no
   `initialize` handshake). Keep `safe_calculate` an `ast` allowlist (no
   `eval`, bounded exponent/result), `get_note` read-only (includes the poisoned
   `release_notes` fixture), and `delete_record` as the single destructive tool.
   You may add read-only tools, not shell/email/network tools.
2. **Client agent** — discover capabilities + `tools/list`, plan a call, call
   `tools/call`, validate the result shape, and treat tool output as untrusted
   data. In the production path replace the deterministic planner with
   `create_agent` + `langchain.mcp` `MCPAdapter` (Lesson 24) — keep the same
   trace fields and safety gates.
3. **Safety** — least-privilege tool allowlist, out-of-model authorization and
   approval enforced **before** `tools/call`, schema-validated arguments
   (checked against the tool's discovered `inputSchema`) and outputs, output
   guard for injected instructions, input validation. A destructive tool call
   without a matching out-of-band token (`delete_record:<record_id>`) must never
   reach the server. Regex/pattern filters are an alerting layer only (OWASP
   LLM01:2026). Trust model: the stdio server is a local demo with no
   server-side authz on `delete_record` — approval is a trusted-client gate;
   production servers/gateways must enforce their own authorization too.
4. **Observability & golden-set eval** — every run appends JSONL
   `{timestamp, input, output, tool, args, approved, status, latency_ms,
   safety_passed}`. Input/output are redacted (secret-looking tokens masked,
   long strings truncated) and never log credentials; `status` records the
   outcome (`ok` / `refused` / `approval_required` / `tool_error` /
   `output_blocked`) and `safety_passed` is computed (true when no policy
   violation occurred; the eval also requires it on every case). Extend
   `expected/golden_set.json` (functional queries + approved deletion + refusal
   cases) and keep `--golden-set` green.
5. **Red-team & reproducibility** — extend `expected/redteam.json` to ≥12
   adversarial cases (indirect injection via MCP tool output, unauthorized
   destructive calls, wrong approval token, calculator injection/exponent bomb,
   exfiltration attempts, empty input) with `control` + `owasp` tags. Add
   `--report` or a short report in your submission; one-command rerun from a
   clean checkout.

## Production path (LangChain 1.x / LangGraph)

The stdlib exemplar stays deterministic for the red-team run. For production:

- Server: official MCP Python SDK v2 `MCPServer` (`mcp>=2,<3`) — same tool
  contracts and trust boundaries.
- Client: `create_agent(..., tools=await adapter.list_tools(), checkpointer=InMemorySaver())`
  via `langchain.mcp` `MCPAdapter` (beta, `langchain[mcp]>=1.4.0`; Lesson 24).
- Approval: `HumanInTheLoopMiddleware(interrupt_on={"delete_record": True})`
  or a `StateGraph` `interrupt()` gate (Lesson 25) — resume with
  `Command(resume=...)` only after out-of-band approval.
- Keep `mcp_agent_traces.jsonl`: traces are the product; correlated spans
  (`gen_ai.*` attributes, Lesson 20) make incidents debuggable.

## Pinned env

```bash
pip install "langchain[mcp]>=1.4.0,<2" "langgraph>=1.0,<2" "mcp>=2,<3"
```
