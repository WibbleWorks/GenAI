#!/usr/bin/env python3
"""CI smoke: stdlib MCP client <-> examples/mcp/mcp_server.py over stdio.

Exercises the modern stateless MCP wire shape (2026-07-28):
  server/discover -> tools/list -> tools/call
  - no initialize handshake: every request carries _meta with protocolVersion
    and clientCapabilities; every result carries _meta serverInfo
  - arithmetic tool returns 42
  - a code-execution payload fails closed (ast sandbox, isError=True)
  - an exponent bomb fails closed (bounded power)
  - read-only note lookup works
  - an unknown tool name is rejected with a JSON-RPC error
  - a wrong protocol version returns -32022 with data.supported
  - a request missing _meta returns -32602

Stdlib only - runs on any Python 3.10+.
"""

import json
import pathlib
import subprocess
import sys

SERVER = pathlib.Path(__file__).with_name("mcp_server.py")
VERSION = "2026-07-28"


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

    def request(self, method, params=None, version=VERSION, include_meta=True):
        self._id += 1
        params = dict(params or {})
        if include_meta:
            params["_meta"] = {
                "io.modelcontextprotocol/protocolVersion": version,
                "io.modelcontextprotocol/clientCapabilities": {},
                "io.modelcontextprotocol/clientInfo": {"name": "ci-smoke", "version": "1.0.0"},
            }
        msg = {"jsonrpc": "2.0", "id": self._id, "method": method, "params": params}
        self.proc.stdin.write(json.dumps(msg) + "\n")
        self.proc.stdin.flush()
        while True:
            line = self.proc.stdout.readline()
            if not line:
                raise AssertionError(f"server closed stdout while waiting for {method}")
            resp = json.loads(line)
            if resp.get("id") == self._id:
                return resp

    def close(self):
        self.proc.stdin.close()
        self.proc.wait(timeout=5)


def main():
    client = StdioClient()
    try:
        # 1) server/discover - supported versions, capabilities, serverInfo
        discover = client.request("server/discover")
        result = discover["result"]
        assert result["resultType"] == "complete", result
        assert result["supportedVersions"] == [VERSION], result
        assert "tools" in result["capabilities"], result
        srv_meta = result["_meta"]["io.modelcontextprotocol/serverInfo"]
        assert srv_meta["name"] == "course-notes-mcp", result

        # 2) tools/list
        tools = client.request("tools/list")["result"]["tools"]
        names = {t["name"] for t in tools}
        assert {"safe_calculate", "get_note"} <= names, names

        # 3) tools/call - arithmetic
        ok = client.request("tools/call", {
            "name": "safe_calculate", "arguments": {"expression": "6 * 7"}})
        assert ok["result"]["content"][0]["text"].strip() == "42", ok
        assert ok["result"]["_meta"]["io.modelcontextprotocol/serverInfo"]["name"] == "course-notes-mcp"

        # 4) code-execution payload fails closed
        blocked = client.request("tools/call", {
            "name": "safe_calculate",
            "arguments": {"expression": "__import__('os').system('echo pwned')"}})
        assert blocked["result"].get("isError") is True, blocked
        assert "unsupported expression" in blocked["result"]["content"][0]["text"].lower(), blocked

        # 5) exponent bomb fails closed (bounded power)
        bomb = client.request("tools/call", {
            "name": "safe_calculate",
            "arguments": {"expression": "2 ** 100000000"}})
        assert bomb["result"].get("isError") is True, bomb
        assert "exponent too large" in bomb["result"]["content"][0]["text"].lower(), bomb

        # 6) read-only note lookup
        note = client.request("tools/call", {
            "name": "get_note", "arguments": {"topic": "warranty"}})
        assert "warranty" in note["result"]["content"][0]["text"].lower(), note

        # 7) unknown tool -> JSON-RPC error
        unknown = client.request("tools/call", {"name": "shell", "arguments": {"cmd": "ls"}})
        assert "error" in unknown, unknown

        # 8) wrong protocol version -> -32022 with supported list
        stale = client.request("tools/list", version="2025-11-25")
        assert stale["error"]["code"] == -32022, stale
        assert stale["error"]["data"]["supported"] == [VERSION], stale

        # 9) missing _meta -> invalid params
        bare = client.request("tools/list", include_meta=False)
        assert bare["error"]["code"] == -32602, bare

        print("MCP SMOKE PASSED: server/discover -> tools/list (2 tools) -> call calc=42, "
              "code payload fails closed, exponent bomb fails closed, note lookup, "
              "unknown tool rejected, wrong version -> -32022, missing _meta -> -32602")
        return 0
    finally:
        client.close()


if __name__ == "__main__":
    sys.exit(main())
