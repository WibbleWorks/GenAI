#!/usr/bin/env python3
"""CI smoke: stdlib MCP client <-> examples/mcp/mcp_server.py over stdio.

Exercises the wire protocol the Lesson 20 (MCP) example teaches:
  initialize -> notifications/initialized -> tools/list -> tools/call
  - arithmetic tool returns 42
  - a code-execution payload fails closed (ast sandbox, isError=True)
  - read-only note lookup works
  - an unknown tool name is rejected with a JSON-RPC error

Stdlib only - runs on any Python 3.10+.
"""

import json
import pathlib
import subprocess
import sys

SERVER = pathlib.Path(__file__).with_name("mcp_server.py")


class StdioClient:
    """Minimal synchronous MCP client over newline-delimited JSON-RPC stdio."""

    def __init__(self):
        self.proc = subprocess.Popen(
            [sys.executable, str(SERVER)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
        )
        self._id = 0

    def request(self, method, params=None):
        self._id += 1
        msg = {"jsonrpc": "2.0", "id": self._id, "method": method}
        if params is not None:
            msg["params"] = params
        self.proc.stdin.write(json.dumps(msg) + "\n")
        self.proc.stdin.flush()
        while True:
            line = self.proc.stdout.readline()
            if not line:
                raise AssertionError(f"server closed stdout while waiting for {method}")
            resp = json.loads(line)
            if resp.get("id") == self._id:
                return resp

    def notify(self, method):
        self.proc.stdin.write(json.dumps({"jsonrpc": "2.0", "method": method}) + "\n")
        self.proc.stdin.flush()

    def close(self):
        self.proc.stdin.close()
        self.proc.wait(timeout=5)


def main():
    client = StdioClient()
    try:
        init = client.request("initialize", {
            "protocolVersion": "2026-07-28",
            "capabilities": {},
            "clientInfo": {"name": "ci-smoke", "version": "1.0.0"},
        })
        result = init["result"]
        assert result["protocolVersion"] == "2026-07-28", result
        assert result["serverInfo"]["name"] == "course-notes-mcp", result
        client.notify("notifications/initialized")

        tools = client.request("tools/list")["result"]["tools"]
        names = {t["name"] for t in tools}
        assert {"safe_calculate", "get_note"} <= names, names

        ok = client.request("tools/call", {
            "name": "safe_calculate", "arguments": {"expression": "6 * 7"}})
        assert ok["result"]["content"][0]["text"].strip() == "42", ok

        blocked = client.request("tools/call", {
            "name": "safe_calculate",
            "arguments": {"expression": "__import__('os').system('echo pwned')"}})
        assert blocked["result"].get("isError") is True, blocked
        assert "unsupported expression" in blocked["result"]["content"][0]["text"].lower(), blocked

        note = client.request("tools/call", {
            "name": "get_note", "arguments": {"topic": "warranty"}})
        assert "warranty" in note["result"]["content"][0]["text"].lower(), note

        unknown = client.request("tools/call", {"name": "shell", "arguments": {"cmd": "ls"}})
        assert "error" in unknown, unknown

        print("MCP SMOKE PASSED: initialize -> tools/list (2 tools) -> call calc=42, "
              "code payload fails closed, note lookup, unknown tool rejected")
        return 0
    finally:
        client.close()


if __name__ == "__main__":
    sys.exit(main())
