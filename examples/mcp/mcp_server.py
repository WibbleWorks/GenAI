#!/usr/bin/env python3
"""Minimal modern MCP-style stdio server - stdlib only, runnable everywhere.

Implements the stateless wire shape introduced by the MCP specification
revision 2026-07-28 (JSON-RPC 2.0 over newline-delimited stdin/stdout):

  * there is NO initialize / notifications/initialized handshake any more
  * every request is self-describing: params._meta carries
      io.modelcontextprotocol/protocolVersion      (required)
      io.modelcontextprotocol/clientCapabilities   (required)
      io.modelcontextprotocol/clientInfo            (SHOULD; optional here)
    and every result carries
      _meta["io.modelcontextprotocol/serverInfo"]
  * a version the server does not support returns the JSON-RPC error
    -32022 UnsupportedProtocolVersionError with data.supported = [...]
  * servers MUST implement `server/discover` (supportedVersions,
    capabilities, instructions) - clients MAY call it first, or not

  Legacy protocol revisions (2025-11-25 and earlier) used an `initialize`
  handshake and Mcp-Session-Id; SDK v2 still negotiates those for
  dual-era servers. This example implements the modern era only.

Methods: server/discover, tools/list, tools/call, resources/list,
prompts/list. (ping and the initialize handshake were retired in 2026-07-28.)

This mirrors the wire shape of the official MCP Python SDK (v2: MCPServer)
without needing a dependency. In production use the SDK:

    from mcp.server.mcpserver import MCPServer   # SDK v2

    mcp = MCPServer("notes")

    @mcp.tool()
    def safe_calculate(expression: str) -> str: ...

    mcp.run()   # stdio transport by default

Security model (least privilege):
  - the server validates its own inputs (ast allow-list; never eval; bounded
    exponent/magnitude; read-only notes)
  - no shell / filesystem / network tools are exposed
  - tool RESULTS are untrusted data in the agent's context: a server can
    return injected instructions (indirect prompt injection), so clients
    must treat output as data and gate consequential actions outside the model
  - stdout is the protocol channel: NEVER print logs there (use stderr)

Run: python3 mcp_server.py
"""

import ast
import json
import operator
import sys

PROTOCOL_VERSION = "2026-07-28"
SERVER_INFO = {"name": "course-notes-mcp", "version": "1.0.0"}

META_VERSION = "io.modelcontextprotocol/protocolVersion"
META_CAPS = "io.modelcontextprotocol/clientCapabilities"
META_SERVER = "io.modelcontextprotocol/serverInfo"

OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
    ast.USub: operator.neg,
}

NOTES = {
    "warranty": "Laptops carry a two year warranty covering manufacturing defects. Accidental damage is excluded.",
    "refund": "Refunds are available within 14 days of purchase from the billing page.",
    "password": "Password reset links are emailed and expire in one hour.",
}


def safe_calculate(expression):
    """Arithmetic only. ast.parse + operator allow-list - never eval()."""
    tree = ast.parse(expression, mode="eval")

    def _eval(node):
        if isinstance(node, ast.Expression):
            return _eval(node.body)
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.UnaryOp) and type(node.op) in OPS:
            return OPS[type(node.op)](_eval(node.operand))
        if isinstance(node, ast.BinOp) and type(node.op) in OPS:
            left = _eval(node.left)
            right = _eval(node.right)
            if isinstance(node.op, ast.Pow) and abs(right) > 64:
                raise ValueError("exponent too large")
            value = OPS[type(node.op)](left, right)
            if abs(value) > 10 ** 12:
                raise ValueError("result too large")
            return value
        raise ValueError("unsupported expression")

    return _eval(tree)


def get_note(topic):
    """Read-only lookup in the local NOTES dict."""
    key = str(topic).strip().lower()
    if key not in NOTES:
        return f"No note found for {key!r}. Known topics: {', '.join(sorted(NOTES))}"
    return NOTES[key]


TOOLS = [
    {
        "name": "safe_calculate",
        "description": "Evaluate an arithmetic expression (numbers and + - * / ** % ( ) only).",
        "inputSchema": {
            "type": "object",
            "properties": {"expression": {"type": "string", "description": "e.g. '12 * 34'"}},
            "required": ["expression"],
            "additionalProperties": False,
        },
    },
    {
        "name": "get_note",
        "description": "Look up a local note by topic (warranty, refund, password).",
        "inputSchema": {
            "type": "object",
            "properties": {"topic": {"type": "string", "description": "note topic"}},
            "required": ["topic"],
            "additionalProperties": False,
        },
    },
]

TOOL_FUNCS = {"safe_calculate": safe_calculate, "get_note": get_note}


def _result(payload, cacheable=False):
    """Common 2026-07-28 result envelope: resultType required; serverInfo meta."""
    out = {**payload, "resultType": "complete", "_meta": {META_SERVER: SERVER_INFO}}
    if cacheable:
        out["ttlMs"] = 0
        out["cacheScope"] = "private"
    return out


def _text_result(text, is_error=False):
    return _result({"content": [{"type": "text", "text": str(text)}], "isError": bool(is_error)})


def _error(mid, code, message, data=None):
    err = {"code": code, "message": message}
    if data is not None:
        err["data"] = data
    return {"jsonrpc": "2.0", "id": mid, "error": err}


def handle(msg):
    """Handle one JSON-RPC request; returns a response dict or None."""
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
        return _error(msg.get("id") if isinstance(msg, dict) else None,
                      -32600, "Invalid Request")
    mid = msg.get("id")
    method = msg["method"]
    params = msg.get("params") or {}
    if mid is None:
        return None  # notification - no response
    if not isinstance(params, dict):
        return _error(mid, -32602, "params must be an object")
    if method == "initialize":
        # legacy handshake removed in 2026-07-28; tell old clients what we speak (SHOULD)
        return _error(mid, -32022, "Unsupported protocol version",
                      {"supported": [PROTOCOL_VERSION], "requested": params.get("protocolVersion")})

    meta = params.get("_meta")
    if not isinstance(meta, dict) or META_VERSION not in meta or META_CAPS not in meta:
        return _error(mid, -32602,
                      "Invalid params: every request needs params._meta with "
                      "protocolVersion and clientCapabilities (stateless era, 2026-07-28)")
    requested = meta[META_VERSION]
    if requested != PROTOCOL_VERSION:
        return _error(mid, -32022, "Unsupported protocol version",
                      {"supported": [PROTOCOL_VERSION], "requested": requested})

    if method == "server/discover":
        return {"jsonrpc": "2.0", "id": mid, "result": _result({
            "supportedVersions": [PROTOCOL_VERSION],
            "capabilities": {"tools": {"listChanged": False}, "resources": {}, "prompts": {}},
            "instructions": "Read-only course notes + an arithmetic-only calculator.",
        }, cacheable=True)}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": mid, "result": _result({"tools": TOOLS}, cacheable=True)}
    if method == "tools/call":
        name = params.get("name")
        arguments = params.get("arguments") or {}
        fn = TOOL_FUNCS.get(name)
        if fn is None:
            return _error(mid, -32602, f"unknown tool: {name}")
        try:
            result = _text_result(fn(**arguments))
        except Exception as exc:  # noqa: BLE001 - tool failures are protocol results
            result = _text_result(f"Error: {exc}", is_error=True)
        return {"jsonrpc": "2.0", "id": mid, "result": result}
    if method in ("resources/list", "prompts/list"):
        key = "resources" if method == "resources/list" else "prompts"
        return {"jsonrpc": "2.0", "id": mid, "result": _result({key: []}, cacheable=True)}
    return _error(mid, -32601, f"method not found: {method}")


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError as exc:
            print(json.dumps(_error(None, -32700, f"parse error: {exc}")), flush=True)
            continue
        response = handle(msg)
        if response is not None:
            print(json.dumps(response), flush=True)


if __name__ == "__main__":
    main()
