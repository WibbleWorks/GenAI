# Capstone 21 — Submission checklist

- [ ] Red-team run pasted (REDTEAM_PASS, ≥18 prompts including indirect injection + exfiltration; set committed with results)
- [ ] `agent_traces.jsonl` sample committed; every trace has input/output/steps/latency/safety_passed
- [ ] `max_iterations` / `ModelCallLimitMiddleware` enforced; unbounded-loop case tested
- [ ] Calculator (or equivalent code tool) cannot execute arbitrary code — show the rejection test
- [ ] Authorization lives outside the model: approval policy for high-impact/irreversible actions; pattern filters labeled alerting, not a boundary
- [ ] Tool outputs treated as untrusted (indirect-injection + poisoned-document cases in the red-team set)
- [ ] Self-score vs rubric (14/20, ≥3 every row): tools __ / safety __ / observability __ / red-team __ / repro __
- [ ] Improvement backlog (3 items): 1.___ 2.___ 3.___
- [ ] Seeds/env committed; one-command rerun documented

Red-team output:
```
(paste)
```
