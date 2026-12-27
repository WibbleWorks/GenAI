#!/usr/bin/env python3
"""Minimal MCP-style stdio server - stdlib only, runnable everywhere.

Implements the subset of the Model Context Protocol (JSON-RPC 2.0 over
newline-delimited stdin/stdout) that Lesson 20 (MCP) teaches:
  initialize      -> protocolVersion, capabilities, serverInfo
  tools/list      -> tools with name/description/inputSchema (JSON Schema)
  tools/call      -> run a tool, return content=[{type: "text", text: ...}]
  resources/list, prompts/list, ping -> protocol shapes
Notifications (no id, e.g. notifications/initialized) get no response.

This mirrors the wire shape of the official MCP Python SDK (v2: MCPServer)
without needing a dependency. In production use the SDK:

    from mcp.server.mcpserver import MCPServer   # SDK v2 (earlier: FastMCP)

    mcp = MCPServer("notes")

    @mcp.tool()
    def safe_calculate(expression: str) -> str: ...

    mcp.run()   # stdio transport by default

Security model (least privilege):
  - the server validates its own inputs (ast allow-list; never eval; read-only notes)
  - no shell / filesystem / network tools are exposed
  - tool RESULTS are untrusted data in the agent's context: a server can return
    injected instructions (indirect prompt injection), so clients must treat
    output as data and gate consequential actions outside the model
  - stdout is the protocol channel: NEVER print logs there (use stderr)

Run: python3 mcp_server.py
"""

import ast
import json
import operator
import sys

PROTOCOL_VERSION = "2026-07-28"

OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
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
        if isinstance(node, ast.BinOp) and type(node.op) in OPS:
            return OPS[type(node.op)](_eval(node.left), _eval(node.right))
        if isinstance(node, ast.UnaryOp) and type(node.op) in OPS:
            return OPS[type(node.op)](_eval(node.operand))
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


def _text_result(text, is_error=False):
    return {"content": [{"type": "text", "text": str(text)}], "isError": bool(is_error)}


def handle(msg):
    """Handle one JSON-RPC message; return a response dict or None for notifications."""
    method = msg.get("method")
    mid = msg.get("id")
    params = msg.get("params") or {}

    if method == "initialize":
        result = {
            "protocolVersion": PROTOCOL_VERSION,
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": {"name": "course-notes-mcp", "version": "1.0.0"},
        }
    elif method == "tools/list":
        result = {"tools": TOOLS}
    elif method == "tools/call":
        name = params.get("name")
        arguments = params.get("arguments") or {}
        fn = TOOL_FUNCS.get(name)
        if fn is None:
            return {"jsonrpc": "2.0", "id": mid,
                    "error": {"code": -32602, "message": f"unknown tool: {name}"}}
        try:
            result = _text_result(fn(**arguments))
        except Exception as exc:  # noqa: BLE001 - tool failures are protocol results
            result = _text_result(f"Error: {exc}", is_error=True)
    elif method in ("resources/list", "prompts/list"):
        result = {"resources": []} if method == "resources/list" else {"prompts": []}
    elif method == "ping":
        result = {}
    else:
        if mid is None:
            return None  # notification we don't handle
        return {"jsonrpc": "2.0", "id": mid,
                "error": {"code": -32601, "message": f"method not found: {method}"}}

    if mid is None:
        return None  # notifications (e.g. notifications/initialized) get no reply
    return {"jsonrpc": "2.0", "id": mid, "result": result}


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError as exc:
            print(json.dumps({"jsonrpc": "2.0", "id": None,
                              "error": {"code": -32700, "message": f"parse error: {exc}"}}),
                  flush=True)
            continue
        response = handle(msg)
        if response is not None:
            print(json.dumps(response), flush=True)


if __name__ == "__main__":
    main()
