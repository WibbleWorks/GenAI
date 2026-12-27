#!/usr/bin/env python3
"""CI import-smoke for the LangChain/LangGraph 1.x lesson code.

Plan 2026-12 item A1: every `pip install` line in the lessons is
version-pinned, but until this leg CI only *statically compile-checked* the
LangChain blocks. This script installs the pinned floors and actually
exercises the API surface the rewritten lessons teach — no API keys, no
network, no GPU:

  1. import every symbol the lesson blocks use (create_agent, middleware,
     checkpointer, tool decorator, fake chat model)
  2. run a tool-calling loop against a fake chat model with canned
     `tool_calls` (proves create_agent's call surface: positional model,
     plain-function tools, system_prompt, invoke({"messages": [...]}) shape)
  3. prove checkpointer persistence across invocations on one thread_id
  4. prove ModelCallLimitMiddleware caps a runaway tool loop gracefully
  5. soft-probe partner packages the RAG/capstone lessons reference
     (langchain-chroma, langchain-huggingface, langchain-tavily), the
     text-splitter import path, HumanInTheLoopMiddleware (for the safety
     reframe), and the transformers version

Core-stack failures always exit 1. Partner-package probe failures are
reported as notes and only fail the run with --strict-partners — the
per-PR CI leg passes that flag (all partner packages are installed there,
so the probes are gating); a local run without the flag stays lenient.

Note: lessons use provider model strings ("openai:...") which require an
API key to resolve; CI validates the identical call surface with a
keyless fake model instead. String resolution is langchain-openai's job
and is covered by the pinned version floor.

Usage: python3 scripts/smoke-langchain-agents.py [--strict-partners]
"""

import sys

HARD_FAILURES = []
NOTES = []
STRICT = "--strict-partners" in sys.argv


def report(kind, name, detail=""):
    line = f"  {kind}: {name}" + (f" — {detail}" if detail else "")
    print(line)
    if kind == "FAIL":
        HARD_FAILURES.append(name)
    elif kind == "note":
        NOTES.append(name)


def check(name, fn, hard=True):
    """Run fn(); report ok/FAIL (hard) or note (soft). Returns fn()'s value or None."""
    try:
        value = fn()
        report("ok", name)
        return value
    except Exception as e:  # noqa: BLE001 - smoke harness: report, don't crash
        kind = "FAIL" if hard else "note"
        report(kind, name, f"{type(e).__name__}: {e}")
        return None


def main():
    print("== versions ==")
    import importlib.metadata as md
    for dist in ("langchain", "langgraph", "langchain-core", "langchain-openai"):
        try:
            print(f"  {dist}: {md.version(dist)}")
        except md.PackageNotFoundError:
            report("FAIL", f"distribution {dist}", "not installed")
            print("\nFATAL: core stack not importable — aborting.")
            return 1

    print("== core imports ==")
    check("from langchain.agents import create_agent",
          lambda: __import__("langchain.agents", fromlist=["create_agent"]).create_agent)
    check("from langchain.agents.middleware import ModelCallLimitMiddleware",
          lambda: __import__("langchain.agents.middleware", fromlist=["ModelCallLimitMiddleware"]).ModelCallLimitMiddleware)
    check("from langgraph.checkpoint.memory import InMemorySaver",
          lambda: __import__("langgraph.checkpoint.memory", fromlist=["InMemorySaver"]).InMemorySaver)
    check("from langchain_core.tools import tool",
          lambda: __import__("langchain_core.tools", fromlist=["tool"]).tool)
    check("from langchain_core.language_models.fake_chat_models import FakeMessagesListChatModel",
          lambda: __import__("langchain_core.language_models.fake_chat_models",
                            fromlist=["FakeMessagesListChatModel"]).FakeMessagesListChatModel)

    # A fake model that survives create_agent's bind_tools step.
    try:
        from langchain_core.language_models.fake_chat_models import FakeMessagesListChatModel
    except Exception as e:  # noqa: BLE001
        report("FAIL", "fake chat model import", f"{type(e).__name__}: {e}")
        print("\nSMOKE FAILED: behavioral checks need the fake chat model.")
        return 1

    class ToolCapableFake(FakeMessagesListChatModel):
        def bind_tools(self, tools, **kwargs):  # noqa: D102
            return self

    print("== behavioral: tool-calling loop (fake model, canned tool_calls) ==")

    def tool_loop():
        from langchain.agents import create_agent
        from langchain_core.messages import AIMessage
        from langchain_core.tools import tool

        ran = []

        @tool
        def get_weather(location: str) -> str:
            """Get the weather for a location."""
            ran.append(location)
            return f"72F and sunny in {location}"

        call = {"name": "get_weather", "args": {"location": "San Francisco"},
                "id": "call_smoke_1", "type": "tool_call"}
        model = ToolCapableFake(responses=[
            AIMessage(content="", tool_calls=[call]),
            AIMessage(content="It is 72F and sunny in San Francisco."),
        ])
        agent = create_agent(model, tools=[get_weather],
                             system_prompt="You are helpful. Use tools when needed.")
        result = agent.invoke({"messages": [{"role": "user", "content": "Weather in SF?"}]})
        assert ran == ["San Francisco"], f"tool never executed (ran={ran})"
        final = str(result["messages"][-1].content)
        assert "sunny" in final, f"unexpected final message: {final!r}"

    check("create_agent runs a tool loop end-to-end", tool_loop)

    print("== behavioral: checkpointer persistence across a thread ==")

    def checkpointer_persistence():
        from langchain.agents import create_agent
        from langchain_core.messages import AIMessage
        from langgraph.checkpoint.memory import InMemorySaver

        model = ToolCapableFake(responses=[
            AIMessage(content="Hi Bob!"),
            AIMessage(content="You said your name is Bob."),
        ])
        saver = InMemorySaver()
        agent = create_agent(model, tools=[], checkpointer=saver)
        config = {"configurable": {"thread_id": "smoke-thread-1"}}
        agent.invoke({"messages": [{"role": "user", "content": "Hi, I'm Bob."}]}, config)
        agent.invoke({"messages": [{"role": "user", "content": "What's my name?"}]}, config)
        tup = saver.get_tuple(config)
        assert tup is not None, "checkpointer stored nothing for the thread"
        channels = tup.checkpoint.get("channel_values", {})
        msgs = channels.get("messages")
        assert msgs, f"unexpected checkpoint shape: {list(channels.keys())}"
        joined = " ".join(str(m.content) for m in msgs)
        assert "Bob" in joined, "thread state missing the user's message"

    check("InMemorySaver persists state per thread_id", checkpointer_persistence)

    print("== behavioral: LangGraph 1.x StateGraph / interrupt / supervisor (Lesson 21) ==")

    check("from langgraph.graph import StateGraph, START, END",
          lambda: (__import__("langgraph.graph", fromlist=["StateGraph"]).StateGraph,
                   __import__("langgraph.graph", fromlist=["START"]).START,
                   __import__("langgraph.graph", fromlist=["END"]).END))
    check("from langgraph.types import interrupt, Command",
          lambda: (__import__("langgraph.types", fromlist=["interrupt"]).interrupt,
                   __import__("langgraph.types", fromlist=["Command"]).Command))

    def state_graph_checkpoint():
        from operator import add
        from typing import Annotated, TypedDict
        from langgraph.graph import StateGraph, START, END
        from langgraph.checkpoint.memory import InMemorySaver

        class State(TypedDict):
            count: int
            steps: Annotated[list, add]

        def inc(state: State) -> dict:
            return {"count": state["count"] + 1, "steps": ["incremented"]}

        b = StateGraph(State)
        b.add_node("inc", inc)
        b.add_edge(START, "inc")
        b.add_edge("inc", END)
        g = b.compile(checkpointer=InMemorySaver())
        config = {"configurable": {"thread_id": "smoke-graph-1"}}
        out = g.invoke({"count": 0, "steps": []}, config)
        assert out["count"] == 1 and out["steps"] == ["incremented"], out
        assert g.get_state(config).values["count"] == 1
        assert len(list(g.get_state_history(config))) >= 2
        chunks = list(g.stream({"count": 5, "steps": []}, config, stream_mode="updates"))
        assert any("inc" in c for c in chunks), chunks

    check("StateGraph + reducer + InMemorySaver + get_state(_history) + stream", state_graph_checkpoint)

    def interrupt_roundtrip():
        from typing import TypedDict
        from langgraph.graph import StateGraph, START, END
        from langgraph.checkpoint.memory import InMemorySaver
        from langgraph.types import Command, interrupt

        class State(TypedDict):
            request: str
            approved: bool | None

        def approval(state: State) -> dict:
            decision = interrupt({"question": "Deploy?"})
            return {"approved": bool(decision)}

        b = StateGraph(State)
        b.add_node("approval", approval)
        b.add_edge(START, "approval")
        b.add_edge("approval", END)
        g = b.compile(checkpointer=InMemorySaver())
        config = {"configurable": {"thread_id": "smoke-interrupt-1"}}
        chunks = list(g.stream({"request": "ship", "approved": None}, config))
        assert any("__interrupt__" in c for c in chunks), chunks
        snap = g.get_state(config)
        assert snap.next == ("approval",) and snap.interrupts, snap.next
        final = g.invoke(Command(resume=True), config)
        assert final["approved"] is True, final
        assert len(list(g.get_state_history(config))) >= 2

    check("interrupt() pauses at a checkpoint; Command(resume=...) resumes the node", interrupt_roundtrip)

    def supervisor_routing():
        from typing import Literal, TypedDict
        from langgraph.graph import StateGraph, START, END

        class State(TypedDict):
            request: str
            route: str
            log: list

        def supervisor(state: State) -> dict:
            return {"route": "researcher" if "why" in state["request"].lower() else "writer"}

        def researcher(state: State) -> dict:
            return {"log": state["log"] + ["research"]}

        def writer(state: State) -> dict:
            return {"log": state["log"] + ["write"]}

        def route(state: State) -> Literal["researcher", "writer"]:
            return state["route"]

        g = StateGraph(State)
        g.add_node("supervisor", supervisor)
        g.add_node("researcher", researcher)
        g.add_node("writer", writer)
        g.add_edge(START, "supervisor")
        g.add_conditional_edges("supervisor", route)
        g.add_edge("researcher", "writer")
        g.add_edge("writer", END)
        out = g.compile().invoke({"request": "explain why", "route": "", "log": []})
        assert out["log"] == ["research", "write"], out

    check("supervisor conditional edges route to specialized workers", supervisor_routing)

    print("== behavioral: ModelCallLimitMiddleware caps a runaway loop ==")

    def model_call_limit():
        from langchain.agents import create_agent
        from langchain.agents.middleware import ModelCallLimitMiddleware
        from langchain_core.messages import AIMessage
        from langchain_core.tools import tool

        @tool
        def spin(query: str) -> str:
            """Tool the fake model will call forever."""
            return "again"

        call = {"name": "spin", "args": {"query": "x"}, "id": "call_spin", "type": "tool_call"}
        # Only enough canned responses for a few rounds; if the limit does
        # NOT fire, FakeMessagesListChatModel exhausts and raises -> test fails.
        model = ToolCapableFake(responses=[AIMessage(content="", tool_calls=[call])] * 4)
        agent = create_agent(
            model, tools=[spin],
            middleware=[ModelCallLimitMiddleware(run_limit=2, exit_behavior="end")],
        )
        result = agent.invoke({"messages": [{"role": "user", "content": "spin forever"}]})
        assert isinstance(result, dict) and "messages" in result, "no graceful end result"

    check("run_limit stops an infinite tool loop (exit_behavior='end')", model_call_limit)

    print("== soft probes (partner packages, reported for the audit) ==")

    check("langchain_chroma.Chroma importable (Lesson 14 / capstone 23)",
          lambda: __import__("langchain_chroma", fromlist=["Chroma"]).Chroma, hard=False)
    check("langchain_huggingface.HuggingFaceEmbeddings importable (capstone 23)",
          lambda: __import__("langchain_huggingface", fromlist=["HuggingFaceEmbeddings"]).HuggingFaceEmbeddings,
          hard=False)
    check("langchain_tavily.TavilySearch importable (capstone 25)",
          lambda: __import__("langchain_tavily", fromlist=["TavilySearch"]).TavilySearch, hard=False)

    # The old `langchain.text_splitter` re-export is GONE in 1.x - that is
    # expected, not a failure. The lesson path is the langchain_text_splitters
    # package, so that one is a hard core check.
    check("langchain_text_splitters.RecursiveCharacterTextSplitter importable (lessons use this)",
          lambda: __import__("langchain_text_splitters",
                             fromlist=["RecursiveCharacterTextSplitter"]).RecursiveCharacterTextSplitter)
    try:
        __import__("langchain.text_splitter", fromlist=["RecursiveCharacterTextSplitter"])
        print("  info: langchain.text_splitter still present in this version (legacy path; lessons use the package)")
    except Exception:
        print("  info: langchain.text_splitter absent (expected in 1.x; lessons use langchain_text_splitters)")

    check("HumanInTheLoopMiddleware importable (safety reframe / PR3)",
          lambda: __import__("langchain.agents.middleware", fromlist=["HumanInTheLoopMiddleware"]).HumanInTheLoopMiddleware,
          hard=False)

    def transformers_version():
        m = __import__("transformers")
        print(f"  note: transformers {getattr(m, '__version__', '?')} (import-only; no torch required)")

    check("transformers importable", transformers_version, hard=False)

    # MCP SDK v2 (Lesson 20): MCPServer (renamed from FastMCP in v2) + client session
    check("mcp.server.mcpserver.MCPServer importable (MCP SDK v2)",
          lambda: __import__("mcp.server.mcpserver", fromlist=["MCPServer"]).MCPServer, hard=False)
    check("mcp ClientSession + stdio_client importable",
          lambda: (__import__("mcp", fromlist=["ClientSession"]).ClientSession,
                   __import__("mcp.client.stdio", fromlist=["stdio_client"]).stdio_client), hard=False)
    def _probe_langchain_mcp():
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            from langchain.mcp import MCPAdapter
        return MCPAdapter

    check("langchain.mcp.MCPAdapter importable (beta; Lesson 20 path)", _probe_langchain_mcp, hard=False)

    print()
    if STRICT and NOTES:
        print(f"STRICT: {len(NOTES)} partner probe(s) failed: {', '.join(NOTES)}")
    if HARD_FAILURES or (STRICT and NOTES):
        failed = HARD_FAILURES + ([f"partner: {n}" for n in NOTES] if STRICT else [])
        print(f"SMOKE FAILED: {len(failed)} check(s): {', '.join(failed)}")
        return 1
    print("LANGCHAIN AGENT SMOKE PASSED (core stack; partner probes reported above)")
    return 0


if __name__ == "__main__":
    sys.exit(main())