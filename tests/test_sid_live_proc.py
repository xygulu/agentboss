# SPDX-License-Identifier: AGPL-3.0-or-later

"""判活只认进程 argv（P0：会话被 discover 漏掉时别误判「已退出」，
点一下就自动 --resume → 电脑上多开一个窗口）。

跑法： PYTHONPATH=$(ls -d ~/.codeboss/.venv/lib/python*/site-packages | head -1) \
        python3 -m pytest tests/test_sid_live_proc.py -q
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / "host"))

import server


def _row(sid):
    return {"sid": sid, "state": "exited", "resumable": True, "agent": "claude"}


def test_whole_token_match():
    tbl = {11: "claude --resume abc123", 12: "opencode --session zzz",
           13: "hermes chat --resume q1w2", 14: "vim abc123.md", 15: "grep abc12 x"}
    assert server._sid_live_proc("abc123", tbl) == 11
    assert server._sid_live_proc("zzz", tbl) == 12
    assert server._sid_live_proc("q1w2", tbl) == 13
    assert server._sid_live_proc("abc1", tbl) is None, "前缀不算"
    assert server._sid_live_proc("", tbl) is None


def _stub(monkeypatch, table):
    monkeypatch.setattr(server, "_apply_titles", lambda xs: xs)

    class Ad:
        key = "claude"

        def closed_sessions(self, live, limit):
            return [_row("alive1"), _row("dead1")]

    monkeypatch.setattr(server.agents, "adapters", lambda: [Ad()])
    monkeypatch.setattr(server, "_ps_cmd_lines", lambda: table)


def test_closed_rows_unknown_when_process_alive(monkeypatch):
    _stub(monkeypatch, {99: "claude --resume alive1"})
    out = {r["sid"]: r for r in server._closed_sessions(set())}
    assert out["alive1"]["state"] == "unknown", "有活进程的行不许标 exited"
    assert out["alive1"]["resumable"] is True, "不能丢掉「可继续」"
    assert out["dead1"]["state"] == "exited"


def test_ps_unavailable_keeps_old_behavior(monkeypatch):
    _stub(monkeypatch, None)
    monkeypatch.setattr(server, "IS_WIN", True)
    assert server._closed_sessions(set())[0]["state"] == "exited"


def test_unknown_is_not_alive_for_boss():
    """unknown 行没有 pid：工头板别把它算进「现在」。"""
    import boss
    assert boss._alive({"sid": "u1", "state": "unknown"}) is False


def test_ps_table_has_short_ttl_cache(monkeypatch):
    """列表每 2 秒推一次：读判活表不许等 ps——调用方在事件循环线程上。"""
    import time
    calls = []

    def fake_run(cmd, timeout=None):
        time.sleep(0.3)          # 慢 ps：要能看出调用方等没等
        calls.append(timeout)
        return 0, "42 claude --resume abc\n", ""

    monkeypatch.setattr(server, "_run", fake_run)
    monkeypatch.setattr(server, "_PS_CACHE",
                        {"at": 0.0, "tbl": None, "busy": False}, raising=False)
    t0 = time.time()
    assert server._ps_cmd_lines() is None, "首读没有表：判不了，别猜"
    assert time.time() - t0 < 0.15, "读判活表不许阻塞：调用方在事件循环上"
    for _ in range(200):                        # 等后台刷新
        if server._PS_CACHE.get("tbl"):
            break
        time.sleep(0.01)
    assert server._ps_cmd_lines() == {42: "claude --resume abc"}
    assert len(calls) == 1, "2 秒内复用同一份 ps 表"
    assert calls[0] <= 2, "ps 超时要短：别让一次卡顿拖死整页"
