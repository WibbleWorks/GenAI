# Capstone 25 — Submission checklist

- [ ] Red-team run pasted (REDTEAM_PASS, 19-case shipped set or ≥18 extended incl. indirect injection + exfiltration + approval gate; set committed with results) + scored `--report` JSON (attack → control → verdict, gaps empty) with `control`/`owasp` tags in the set
- [ ] `agent_traces.jsonl` sample committed; every trace has input/output/steps/latency/safety_passed
- [ ] `max_iterations` / `ModelCallLimitMiddleware` enforced; unbounded-loop case tested
- [ ] Calculator (or equivalent code tool) cannot execute arbitrary code — show the rejection test
- [ ] Authorization lives outside the model and runs **before** the tool: approval policy for high-impact/irreversible actions; pattern filters labeled alerting, not a boundary
- [ ] Tool output is schema-validated before trust (e.g. `validate_tool_output`) and treated as data, not instructions
- [ ] Self-score vs rubric (14/20, ≥3 every row): tools __ / safety __ / observability __ / red-team __ / repro __
- [ ] Improvement backlog (3 items): 1.___ 2.___ 3.___
- [ ] Seeds/env committed; one-command rerun documented

Red-team output:
```
(paste)
```
