#!/usr/bin/env python3
"""Interop smoke: official MCP Python SDK v2 Client <-> stdlib example server.

Proves examples/mcp/mcp_server.py speaks the real 2026-07-28 stateless wire
protocol (not just a private stdlib dialect):
  - official mcp.Client discovers capabilities (server/discover)
  - list_tools returns the two tools
  - call_tool works (42, 10 % 3 = 1)
  - a code payload and an exponent bomb fail closed (isError=True)

Requires the official SDK: pip install "mcp>=2,<3" (CI codeblocks job installs
it). Stdlib-only environments should use client_smoke.py instead.
"""

import asyncio
import pathlib
import sys

from mcp import Client
from mcp.client.stdio import StdioServerParameters

SERVER = pathlib.Path(__file__).with_name("mcp_server.py")


async def main():
    params = StdioServerParameters(command=sys.executable, args=[str(SERVER)])
    async with Client(params) as client:
        tools = await client.list_tools()
        names = {t.name for t in tools.tools}
        assert {"safe_calculate", "get_note"} <= names, names

        ok = await client.call_tool("safe_calculate", {"expression": "6 * 7"})
        assert ok.content[0].text.strip() == "42", ok
        mod = await client.call_tool("safe_calculate", {"expression": "10 % 3"})
        assert mod.content[0].text.strip() == "1", mod

        bad = await client.call_tool("safe_calculate", {"expression": "__import__('os').system('id')"})
        assert bad.is_error is True, bad
        bomb = await client.call_tool("safe_calculate", {"expression": "2 ** 100000000"})
        assert bomb.is_error is True, bomb

        note = await client.call_tool("get_note", {"topic": "warranty"})
        assert "warranty" in note.content[0].text.lower(), note

    print("MCP SDK INTEROP PASSED: official SDK v2 Client <-> stdlib server "
          "(list_tools, call_tool=42, mod=1, code payload + exponent bomb fail closed)")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
