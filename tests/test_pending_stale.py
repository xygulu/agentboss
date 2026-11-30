# SPDX-License-Identifier: AGPL-3.0-or-later
"""「等你回话」在用户回话后要立刻消失（2026-11-29 实报：会话在跑，列表却显示等你回话）。

一轮跑完带问句会被改报成 perm（round_end）。用户回了话、agent 接着跑，
提醒队列里那条还挂着 30 分钟 → 列表四桶成了「要你出手」，状态跟实际对不上。
会话在提醒之后又动过（转录 mtime 前进）＝那条早答完了，查活优先于旧提醒。

跑法： PYTHONPATH=$(ls -d ~/.codeboss/.venv/lib/python*/site-packages | head -1) \
        python3 -m pytest tests/test_pending_stale.py -q
"""
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / "host"))

import server

T = int(time.time())


def _ev():
    return {"sid": "s1", "kind": "perm", "ts": T, "round_end": True,
            "title": "t", "text": "要改哪个说一声",
            "act": "要改哪个说一声。", "summary": "说明完毕"}


def _isolate(monkeypatch):
    monkeypatch.setattr(server, "_NOTIFY_Q", [_ev()])
    monkeypatch.setattr(server, "_PERM_DONE", set())
    monkeypatch.setattr(server, "_screen_pending", lambda skip: [])


def test_ask_cleared_after_user_replied(monkeypatch):
    _isolate(monkeypatch)
    live = {"s1": {"sid": "s1", "state": "busy", "last": T + 60}}
    assert server._pending_list(live) == [], "会话都接着跑了，旧问句不能再挂着"


def test_ask_kept_while_still_waiting(monkeypatch):
    _isolate(monkeypatch)
    live = {"s1": {"sid": "s1", "state": "idle", "last": T}}
    items = server._pending_list(live)
    assert len(items) == 1 and items[0].get("round_end") == 1, "没人回话时问句要照旧摆着"


def test_no_live_map_keeps_old_behavior(monkeypatch):
    _isolate(monkeypatch)
    assert len(server._pending_list()) == 1, "没有活状态可查时不能凭空丢卡"
