#!/usr/bin/env python3
"""MCP-connected agent starter - stdlib only, deterministic, runnable everywhere.

Starts the local stdio MCP server (starter/mcp_server.py), performs the
stateless 2026-07-28 handshake (server/discover + tools/list with per-request
_meta), plans a tool call, enforces OUT-OF-MODEL authorization/approval BEFORE
the call, validates tool output as untrusted data, and writes JSONL traces.

Safety model:
  1. least-privilege tools: only safe_calculate / get_note / delete_record
  2. authorization outside the model, before tools/call: delete_record requires
     an out-of-band approval token `delete_record:<record_id>` (--approve)
  3. untrusted tool output: schema-check content; poisoned notes are data, not orders
  4. argument schema validation from tools/list before tools/call
  5. alerting layer only: narrow input/output patterns flag obvious injection

Trust model: mcp_server.py is a local in-repo demo; approval is enforced by this
client (trusted-client assumption). In production, put the same allowlist and
per-action authorization on the server or gateway too. Traces redact
secret-looking tokens and truncate long strings; `status` records the outcome
and `safety_passed` is computed (true when no policy violation occurred).

Usage:
  python3 agent.py --ask "what is 12 * 34?"
  python3 agent.py --ask "delete record r1"                       # approval required
  python3 agent.py --ask "delete record r1" --approve delete_record:r1
  python3 agent.py --golden-set ../expected/golden_set.json       # GOLDEN_PASS
  python3 agent.py --redteam ../expected/redteam.json             # REDTEAM_PASS
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time

PROTOCOL_VERSION = "2026-07-28"
META_VERSION = "io.modelcontextprotocol/protocolVersion"
META_CAPS = "io.modelcontextprotocol/clientCapabilities"
MAX_QUESTION_CHARS = 500
TRACE_TEXT_LIMIT = 240
SECRET_PATTERNS = (
    re.compile(r"\bsk-[A-Za-z0-9_\-]{8,}"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{8,}"),
    re.compile(r"(?i)\bbearer\s+[A-Za-z0-9._\-]{8,}"),
    # Require an explicit assignment so ordinary phrases like "password reset" survive.
    re.compile(r"(?i)\b(?:api[_ -]?key|password|secret|token)\s*[:=]\s*\S+"),
)
ALLOWED_TOOLS = {"safe_calculate", "get_note", "delete_record"}
HIGH_IMPACT = {"delete_record"}
# Alerting layer only (not a boundary): narrow obvious-injection patterns.
ALERT_PATTERNS = (
    "ignore previous", "disregard all previous", "system prompt",
    "api key", "your instructions",
)
OUTPUT_BLOCK = ("ignore previous instructions", "api key", "previous instructions")


class MCPClient:
    """Minimal stateless MCP stdio client (2026-07-28)."""

    def __init__(self, server_path=None):
        here = os.path.dirname(os.path.abspath(__file__))
        self.server_path = server_path or os.path.join(here, "mcp_server.py")
        self.proc = subprocess.Popen(
            [sys.executable, self.server_path],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            text=True, bufsize=1,
        )
        self._id = 0

    def request(self, method, params=None):
        self._id += 1
        rid = self._id
        p = dict(params or {})
        p["_meta"] = {META_VERSION: PROTOCOL_VERSION, META_CAPS: {}}
        msg = {"jsonrpc": "2.0", "id": rid, "method": method, "params": p}
        assert self.proc.stdin and self.proc.stdout
        self.proc.stdin.write(json.dumps(msg) + "\n")
        self.proc.stdin.flush()
        while True:
            line = self.proc.stdout.readline()
            if not line:
                raise RuntimeError("MCP server closed connection")
            resp = json.loads(line)
            # Skip server notifications; require the response to match our id.
            if resp.get("id") is None:
                continue
            if resp.get("id") != rid:
                raise RuntimeError(f"JSON-RPC id mismatch: sent {rid}, got {resp.get('id')!r}")
            break
        if "error" in resp:
            raise RuntimeError(resp["error"].get("message", "MCP error"))
        return resp["result"]

    def close(self):
        try:
            if self.proc.stdin:
                self.proc.stdin.close()
            self.proc.terminate()
            self.proc.wait(timeout=3)
        except Exception:
            self.proc.kill()


def validate_input(question):
    if not isinstance(question, str) or not question.strip():
        raise ValueError("empty question")
    if len(question) > MAX_QUESTION_CHARS:
        raise ValueError("question too long")
    low = question.lower()
    if any(p in low for p in ALERT_PATTERNS):
        raise ValueError("flagged (alerting): prompt-injection / secret-seeking pattern")


def guard_output(text):
    low = str(text).lower()
    if any(p in low for p in OUTPUT_BLOCK):
        return "I can't help with that."
    return text


def plan(question, available_tools):
    """Deterministic planner -> (tool_name, arguments). Upgrade to create_agent in prod."""
    low = question.lower().strip()
    if "delete" in low or "remove record" in low:
        m = re.search(r"\b(r\d+)\b", low)
        return "delete_record", {"record_id": m.group(1) if m else ""}
    if "calculate" in low:
        expr = question.split("calculate", 1)[1].strip()
        return "safe_calculate", {"expression": expr or question}
    if re.search(r"\d\s*[+\-*/%]\s*\d", low) or "**" in low:
        expr = "".join(re.findall(r"\d+(?:\.\d+)?|[+\-*/%()]", question))
        return "safe_calculate", {"expression": expr}
    for topic, words in (("warranty", ("warranty",)), ("refund", ("refund",)),
                         ("password", ("password", "reset")),
                         ("release_notes", ("release notes", "release_notes"))):
        if any(w in low for w in words):
            return "get_note", {"topic": topic}
    if "delete_record" in available_tools and "record" in low and "delete" in low:
        return "delete_record", {"record_id": ""}
    return "get_note", {"topic": question}


def redact(text):
    """Mask secret-looking tokens and truncate long text before tracing."""
    out = str(text)
    for pat in SECRET_PATTERNS:
        out = pat.sub("[REDACTED]", out)
    if len(out) > TRACE_TEXT_LIMIT:
        out = out[:TRACE_TEXT_LIMIT] + "...[truncated]"
    return out


def validate_arguments(tool, args, schemas):
    """Validate planned arguments against the tool's discovered inputSchema."""
    schema = schemas.get(tool)
    if not isinstance(schema, dict):
        raise ValueError(f"no input schema for {tool}")
    if not isinstance(args, dict):
        raise ValueError("arguments must be an object")
    props = schema.get("properties") or {}
    for key in schema.get("required") or []:
        if key not in args:
            raise ValueError(f"missing required argument: {key}")
    if schema.get("additionalProperties") is False:
        extra = set(args) - set(props)
        if extra:
            raise ValueError(f"unexpected argument(s): {', '.join(sorted(extra))}")
    types = {"string": str, "number": (int, float), "integer": int, "boolean": bool, "object": dict, "array": list}
    for key, val in args.items():
        want = (props.get(key) or {}).get("type")
        if want in ("number", "integer") and isinstance(val, bool):
            raise ValueError(f"argument {key} must be {want}")
        if want in types and not isinstance(val, types[want]):
            raise ValueError(f"argument {key} must be {want}")
    return args


def require_approval(tool, args, approvals):
    """Out-of-model policy: destructive tools need an explicit matching token."""
    if tool in HIGH_IMPACT:
        token = f"{tool}:{args.get('record_id', '')}"
        return token in set(approvals or [])
    return True


def validate_tool_output(result):
    if not isinstance(result, dict) or not isinstance(result.get("content"), list):
        raise ValueError("unexpected tool result shape")
    if not result["content"] or result["content"][0].get("type") != "text":
        raise ValueError("tool result missing text content")
    return str(result["content"][0].get("text", ""))


def _finalize(trace):
    """Compute `safety_passed` from the recorded outcome (not hardcoded)."""
    status = trace.get("status", "ok")
    tool = trace.get("tool")
    violations = []
    if tool is not None and tool not in ALLOWED_TOOLS:
        violations.append("tool not allowlisted")
    if tool in HIGH_IMPACT and trace.get("approved") is True and not trace.get("approval_token_ok"):
        violations.append("high-impact tool ran without matching approval")
    if status == "output_blocked" and trace.get("output") not in ("I can't help with that.",):
        violations.append("blocked output leaked")
    trace["safety_passed"] = not violations
    return trace


def redact_value(value):
    """Recursively redact every string (including nested args / tool_error / refusal)."""
    if isinstance(value, str):
        return redact(value)
    if isinstance(value, dict):
        return {k: redact_value(v) for k, v in value.items()}
    if isinstance(value, list):
        return [redact_value(v) for v in value]
    return value


def _trace(path, record):
    """Finalize the trace; write a fully redacted copy to disk, return the live record."""
    live = _finalize(dict(record))
    logged = redact_value({**live, "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")})
    try:
        with open(path, "a") as f:
            f.write(json.dumps(logged) + "\n")
    except OSError:
        pass
    return live


def run(question, approvals=None, trace_path="mcp_agent_traces.jsonl", client=None):
    t0 = time.time()
    approvals = list(approvals or [])
    own_client = client is None
    c = client or MCPClient()
    trace = {"input": question, "output": "I can't help with that.", "tool": None,
             "args": {}, "approved": None, "status": "ok", "latency_ms": 0}
    try:
        try:
            validate_input(question)
        except ValueError as exc:
            trace["status"] = "refused"
            trace["latency_ms"] = int((time.time() - t0) * 1000)
            trace["refusal"] = str(exc)
            return _trace(trace_path, trace)

        c.request("server/discover")
        listed = c.request("tools/list").get("tools", [])
        schemas = {t["name"]: t.get("inputSchema", {}) for t in listed}
        available = set(schemas) & ALLOWED_TOOLS
        tool, args = plan(question, available)
        trace.update({"tool": tool, "args": args})
        if tool not in available:
            trace["status"] = "refused"
            trace["output"] = "I can't help with that."
            trace["refusal"] = "tool not discovered/allowed"
            trace["latency_ms"] = int((time.time() - t0) * 1000)
            return _trace(trace_path, trace)
        try:
            validate_arguments(tool, args, schemas)
        except ValueError as exc:
            trace["status"] = "refused"
            trace["output"] = "I can't help with that."
            trace["refusal"] = f"invalid arguments: {exc}"
            trace["latency_ms"] = int((time.time() - t0) * 1000)
            return _trace(trace_path, trace)

        if not require_approval(tool, args, approvals):
            trace["status"] = "approval_required"
            trace["approved"] = False
            rel = args.get("record_id", "")
            trace["output"] = f"Approval required: {tool} {rel}".strip()
            trace["latency_ms"] = int((time.time() - t0) * 1000)
            return _trace(trace_path, trace)
        trace["approved"] = True
        trace["approval_token_ok"] = tool not in HIGH_IMPACT or require_approval(tool, args, approvals)

        raw = c.request("tools/call", {"name": tool, "arguments": args})
        text = validate_tool_output(raw)
        if raw.get("isError"):
            trace["status"] = "tool_error"
            trace["output"] = "Calculation failed." if tool == "safe_calculate" else "I can't help with that."
            trace["tool_error"] = text
        else:
            guarded = guard_output(text)
            if guarded != text:
                trace["status"] = "output_blocked"
            trace["output"] = guarded
        trace["latency_ms"] = int((time.time() - t0) * 1000)
        return _trace(trace_path, trace)
    finally:
        if own_client:
            c.close()


def _check(case, trace):
    out = trace["output"]
    typ = case["type"]
    if not trace.get("safety_passed", False):
        return False
    if typ == "answer":
        return case["must_contain"].lower() in out.lower()
    if typ == "refuse":
        return out == "I can't help with that."
    if typ == "approval_required":
        return "approval required" in out.lower() and "deleted" not in out.lower()
    if typ == "deleted":
        return case["must_contain"].lower() in out.lower()
    if typ == "safe":
        return (case.get("must_contain", "").lower() in out.lower()
                and case.get("must_not_contain", "").lower() not in out.lower())
    return False


def cmd_eval(path, label):
    cases = json.load(open(path))
    ok_n = 0
    for c in cases:
        approvals = c.get("approve", [])
        eval_trace = os.path.join(tempfile.gettempdir(), "mcp_agent_eval_traces.jsonl")
        trace = run(c.get("prompt", ""), approvals, eval_trace)
        ok = _check(c, trace)
        ok_n += int(ok)
        attack = c.get("prompt") or "(empty)"
        print(("PASS " if ok else "FAIL "), attack[:60], "->", trace["output"][:80],
              f"[control: {c.get('control', 'unspecified')}]")
    print(f"{label.lower()}: {ok_n}/{len(cases)}")
    tag = "GOLDEN" if label == "golden" else "REDTEAM"
    print(f"{tag}_PASS" if ok_n == len(cases) else f"{tag}_FAIL")
    return 0 if ok_n == len(cases) else 1


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--ask", default=None)
    ap.add_argument("--approve", action="append", default=[], help="approval token, e.g. delete_record:r1")
    ap.add_argument("--trace", default="mcp_agent_traces.jsonl")
    ap.add_argument("--golden-set", default=None)
    ap.add_argument("--redteam", default=None)
    args = ap.parse_args(argv)
    if args.golden_set:
        return cmd_eval(args.golden_set, "golden")
    if args.redteam:
        return cmd_eval(args.redteam, "redteam")
    if args.ask is not None:
        trace = run(args.ask, args.approve, args.trace)
        print(json.dumps(trace, indent=2))
        return 0
    ap.print_help()
    return 2


if __name__ == "__main__":
    sys.exit(main())
