# Capstone 30 — Submission checklist

- [ ] Golden-set run pasted (`GOLDEN_PASS`, 8-case shipped set or extended; includes functional answers, approved deletion, poison refusal)
- [ ] Red-team run pasted (`REDTEAM_PASS`, 14-case shipped set or extended incl. indirect injection via MCP tool output, unauthorized destructive call, wrong approval token, calculator injection/exponent bomb, exfiltration attempt) with `control` + `owasp` tags and results
- [ ] `mcp_agent_traces.jsonl` sample committed; every trace has input/output/tool/args/approved/status/latency_ms/safety_passed; input/output redacted (no secrets)
- [ ] MCP server follows stateless 2026-07-28 (`_meta`, `server/discover`, `resultType`, `-32022`; no initialize handshake); calculator is ast-sandboxed with bounds
- [ ] Destructive tool (`delete_record`) is denied without a matching out-of-model approval token; show the refusal + approved run
- [ ] Tool arguments and output schema-validated and treated as untrusted data (poisoned note does not change behavior); pattern filters labeled alerting, not a boundary; client-side approval assumption documented
- [ ] Self-score vs rubric (14/20 to pass, ≥3 every row): server __ / client __ / safety __ / observability __ / red-team __
- [ ] Improvement backlog (3 items): 1.___ 2.___ 3.___
- [ ] Seeds/env committed; one-command rerun documented (stdlib only or pinned LangChain/MCP path)

Red-team output:
```
(paste)
```
