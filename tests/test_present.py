# SPDX-License-Identifier: AGPL-3.0-or-later

"""present 工具 / MCP 服务（2026-11-29 用户：浮条别在页面里写死正则扫回答猜路径，
做成 agent 能调的工具或 MCP，让它自己判断该递什么）。

跑法： python3 tests/test_present.py   （零依赖，不需要 pytest）
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / "host"))

import mcp_present
import present as P


def test_tools_list():
    r = mcp_present.handle({"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
    names = [t["name"] for t in r["result"]["tools"]]
    assert names == ["present", "present_clear", "present_list"], names
    sch = r["result"]["tools"][0]["inputSchema"]["properties"]["items"]
    assert sch["items"]["required"] == ["path"]


def test_initialize():
    r = mcp_present.handle({"jsonrpc": "2.0", "id": 1, "method": "initialize"})
    assert r["result"]["capabilities"]["tools"] == {}
    assert mcp_present.handle({"jsonrpc": "2.0", "method": "notifications/initialized"}) is None


def test_tools_call_present():
    got = {}
    with _patch(P, "present", lambda items, sid=None: got.update(items=items) or {"ok": True, "n": 1}):
        r = mcp_present.handle({"jsonrpc": "2.0", "id": 2, "method": "tools/call",
                                "params": {"name": "present",
                                           "arguments": {"items": [{"path": "a.md", "note": "看下"}]}}})
    assert got["items"] == [{"path": "a.md", "note": "看下"}]
    assert "1 件" in r["result"]["content"][0]["text"]
    assert "isError" not in r["result"]


def test_tools_call_error_is_reported():
    def boom(*a, **k):
        raise RuntimeError("不知道该推到哪个会话")
    with _patch(P, "present", boom):
        r = mcp_present.handle({"jsonrpc": "2.0", "id": 3, "method": "tools/call",
                                "params": {"name": "present", "arguments": {"items": []}}})
    assert r["result"]["isError"] is True
    assert "不知道该推到哪个会话" in r["result"]["content"][0]["text"]


def test_sid_from_env():
    import os
    old = os.environ.get("CODEBOSS_SID")
    os.environ["CODEBOSS_SID"] = "abc123"
    try:
        assert P.sid_of() == "abc123"
        assert P.sid_of("x") == "x", "显式 --sid 优先"
    finally:
        if old is None:
            os.environ.pop("CODEBOSS_SID", None)
        else:
            os.environ["CODEBOSS_SID"] = old


def test_present_posts_items_and_trims_strings():
    seen = {}

    def fake(method, path, body=None, timeout=5):
        seen.update(m=method, p=path, b=body)
        return {"ok": True, "n": 2}
    with _patch(P, "_req", fake):
        out = P.present(["a.md", {"path": "b.pdf", "title": "报价"}], sid="s9")
    assert out == {"ok": True, "n": 2}
    assert seen["m"] == "POST" and seen["p"] == "/api/ext_present"
    assert seen["b"]["sid"] == "s9"
    assert seen["b"]["items"] == [{"path": "a.md"}, {"path": "b.pdf", "title": "报价"}]


def test_clear_sends_empty():
    seen = {}

    def fake(method, path, body=None, timeout=5):
        seen.update(b=body)
        return {"ok": True, "n": 0}
    with _patch(P, "_req", fake):
        P.clear(sid="s1")
    assert seen["b"] == {"sid": "s1", "items": []}


def test_cli_without_sid_explains():
    import io
    import os

    def no_req(*a, **k):
        raise AssertionError("不该发请求")
    old = os.environ.pop("CODEBOSS_SID", None)
    err = io.StringIO()
    try:
        with _patch(P, "_req", no_req), contextlib.redirect_stderr(err):
            rc = P.main(["docs/a.md"])
    finally:
        if old is not None:
            os.environ["CODEBOSS_SID"] = old
    assert rc == 2
    assert "CODEBOSS_SID" in err.getvalue()
    assert "token" not in err.getvalue().lower()


def test_cli_title_note_go_to_first_item():
    seen = {}

    def fake(method, path, body=None, timeout=5):
        seen.update(b=body)
        return {"ok": True, "n": 2}
    with _patch(P, "_req", fake):
        P.main(["a.md", "b.md", "--title", "方案", "--note", "等你点头", "--sid", "s2"])
    items = seen["b"]["items"]
    assert items[0] == {"path": "a.md", "title": "方案", "note": "等你点头"}
    assert items[1] == {"path": "b.md"}


# ---- 迷你 monkeypatch（不引 pytest） ----

import contextlib


@contextlib.contextmanager
def _patch(obj, name, val):
    old = getattr(obj, name)
    setattr(obj, name, val)
    try:
        yield
    finally:
        setattr(obj, name, old)


def test_claude_json_installer():
    """Claude Code：~/.claude.json 的 mcpServers，别人的键一个不碰。"""
    import tempfile
    import hooks
    d = Path(tempfile.mkdtemp())
    cfgp = d / ".claude.json"
    cfgp.write_text(json.dumps({"numStartups": 7, "mcpServers": {"other": {"type": "stdio"}}}))
    old = hooks.CLAUDE_JSON
    hooks.CLAUDE_JSON = cfgp
    try:
        assert hooks._claude_mcp_install("codeboss-present", "/p/py", ["/p/m.py"]) is True
        cfg = json.loads(cfgp.read_text())
        assert cfg["numStartups"] == 7, "别人的配置不许动"
        assert "other" in cfg["mcpServers"], "别的 MCP 不许动"
        assert cfg["mcpServers"]["codeboss-present"] == {
            "type": "stdio", "command": "/p/py", "args": ["/p/m.py"]}
        assert hooks._claude_mcp_install("codeboss-present", "/p/py", ["/p/m.py"]) is False, \
            "已经接好了就别再写一遍"
        assert hooks._claude_mcp_installed("codeboss-present", "/p/py", ["/p/m.py"]) is True
    finally:
        hooks.CLAUDE_JSON = old


def test_guard_covers_every_adapter():
    """agent 不止 Claude：接法是每个适配器自己的 mcp_install，guard 全走一遍。"""
    import agents
    called = []
    class Fake:
        key = label = "fake"
        def mcp_installed(self, *a): return False
        def mcp_install(self, *a): called.append(a[0]); return True
    old_ads, old_spec = agents.adapters, agents.present_mcp
    agents.adapters = lambda: [Fake()]
    agents.present_mcp = lambda: ("codeboss-present", "/p/py", ["/p/m.py"])
    try:
        assert agents.mcp_guard() is True
        assert called == ["codeboss-present"]
    finally:
        agents.adapters, agents.present_mcp = old_ads, old_spec
    # 被关掉（标记文件）就不接
    agents.MCP_OFF.write_text("1")
    try:
        assert agents.present_mcp() is None
    finally:
        agents.MCP_OFF.unlink()


def test_codex_toml_round_trip():
    """Codex：[mcp_servers.x] 段插进去、可重复写、其它段与用户自己的 MCP 都保留。"""
    import agent_codex as C
    t = ('model = "gpt-5"\n\n[mcp_servers.node_repl]\nargs = []\ncommand = "/n"\n'
         '\n[mcp_servers.node_repl.env]\nK = "v"\n')
    n = C._toml_set_mcp_server(t, "codeboss-present", "/p/py", ["/p/m.py"])
    assert "[mcp_servers.codeboss-present]" in n
    assert n.count("[mcp_servers.node_repl") == 2 and 'K = "v"' in n, "别人的段不许动"
    assert C._toml_mcp_server(n, "codeboss-present") == ["/p/py", "/p/m.py"]
    again = C._toml_set_mcp_server(n, "codeboss-present", "/p/py2", ["/p/m.py"])
    assert again.count("[mcp_servers.codeboss-present]") == 1, "重复写要替换不要叠加"
    assert C._toml_mcp_server(again, "codeboss-present") == ["/p/py2", "/p/m.py"]


def test_opencode_jsonc_insert():
    """OpenCode：mcp.<name>（type=local），jsonc 里的注释和键序不动。"""
    import agent_opencode as O
    t = '{\n  // 用户自己的注释\n  "$schema": "x"\n}\n'
    n = O._mcp_set(t, "codeboss-present", "/p/py", ["/p/m.py"])
    assert "// 用户自己的注释" in n, "注释要被保留"
    assert O._mcp_has(n, "codeboss-present", "/p/py", ["/p/m.py"])
    n = O._mcp_set('{\n  "mcp": {}\n}', "codeboss-present", "/p/py", ["/p/m.py"])
    assert '"mcp": {"codeboss-present"' in n and ",}" not in n, "空对象别多带逗号"
    assert O._mcp_has(O._mcp_set(n, "codeboss-present", "/p/py2", ["/p/m.py"]),
                      "codeboss-present", "/p/py2", ["/p/m.py"])


def test_hermes_yaml_insert():
    """Hermes：config.yaml 顶层 mcp_servers: 里加一条，其余逐字节保留；幂等。"""
    import agent_hermes as H
    t = "a: 1\nmcp_servers:\n  minimax:\n    enabled: true\n    command: uvx\n    args:\n    - mm\nb: 2\n"
    n = H.hermes_merge_mcp(t, "codeboss-present", "/p/py", ["/p/m.py"])
    assert "minimax:" in n and "b: 2\n" in n
    assert "  codeboss-present:\n    enabled: true\n    command: '/p/py'\n" in n
    assert H.hermes_merge_mcp(n, "codeboss-present", "/p/py", ["/p/m.py"]) == n, "幂等"
    assert H.hermes_merge_mcp("mcp_servers: {}\n", "x", "/p/py", ["/s"]).count("x:") == 1


def test_acp_passes_mcp_per_session():
    """ACP（Gemini）：不用配置文件，session/new 时按会话带 MCP，并给 CODEBOSS_SID。"""
    src = (HERE / "host" / "agent_acp.py").read_text(encoding="utf-8")
    assert '"mcpServers": ms' in src, "ACP 要在 session/new 里带 MCP"
    assert '"CODEBOSS_SID": self.sid' in src, "ACP 窗口也要知道自己是哪个会话"


def test_cli_on_reenables():
    """关掉了怎么再唤起：present --on 删标记并立刻把各 agent 接回去（不用等 5 分钟）。"""
    import agents
    agents.MCP_OFF.write_text("1")
    try:
        import io
        import contextlib
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            rc = P.main(["--on"])
        assert rc == 0
        assert not agents.MCP_OFF.exists(), "标记要删掉"
        assert "present" in out.getvalue()
    finally:
        try:
            agents.MCP_OFF.unlink()
        except FileNotFoundError:
            pass


def test_mcp_stdio_end_to_end():
    """真跑一遍协议：子进程喂 initialize + tools/list，回两行 JSON。"""
    import subprocess
    script = HERE / "host" / "mcp_present.py"
    inp = (json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize"}) + "\n"
           + json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n"
           + json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}) + "\n")
    r = subprocess.run([sys.executable, "-I", str(script)],
                       input=inp, capture_output=True, text=True, timeout=20,
                       cwd=str(script.parent))
    lines = [json.loads(x) for x in r.stdout.splitlines() if x.strip()]
    assert [x["id"] for x in lines] == [1, 2], r.stdout + r.stderr
    assert lines[0]["result"]["serverInfo"]["name"] == "codeboss-present"
    assert lines[1]["result"]["tools"][0]["name"] == "present"


if __name__ == "__main__":
    # 简易跑法：pytest 在这个环境里装不上，test_* 挨个跑
    import inspect
    import traceback
    fails = 0
    for name, fn in sorted(globals().items()):
        if not name.startswith("test_") or not callable(fn):
            continue
        assert not inspect.signature(fn).parameters, name + " 别要 fixture"
        try:
            fn()
            print("ok   " + name)
        except Exception:
            fails += 1
            print("FAIL " + name)
            traceback.print_exc()
    sys.exit(1 if fails else 0)
