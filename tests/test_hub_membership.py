# SPDX-License-Identifier: AGPL-3.0-or-later

"""GET /api/hub 的行成员与 open 口径（P0 §3.1）：
hub 有行 ⇔ 台账有行；open 的判据必须和「点开真能打开」一致。

跑法： PYTHONPATH=$(ls -d ~/.codeboss/.venv/lib/python*/site-packages | head -1) \
        python3 -m pytest tests/test_hub_membership.py -q
"""
import asyncio
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / "host"))

import server

ONLINE = [
    {"sid": "live1", "title": "在跑", "agent": "claude", "cwd": "/p", "state": "busy",
     "last": 100, "resumable": True, "link": "wrapped", "caps": ["input"]},
    {"sid": "idle1", "title": "空闲", "agent": "claude", "cwd": "/p", "state": "idle",
     "last": 90, "resumable": True, "link": "wrapped", "caps": ["input"]},
]
HIST = [
    {"n": 1, "ts": 80, "sid": "chan1", "title": "微信会话", "kind": "done",
     "state": "", "summary": "", "about": "", "act": "", "cwd": "~"},
    {"n": 2, "ts": 70, "sid": "dead1", "title": "早没了", "kind": "done",
     "state": "", "summary": "", "about": "", "act": "", "cwd": "/p"},
]
CHANNEL = {"sid": "chan1", "title": "微信会话", "cwd": "~", "state": "exited",
           "resumable": True, "agent": "hermes", "channel": "weixin"}


async def _no_peers():
    return []


def _mk(monkeypatch, tasks=None, pend=None):
    async def items(request):
        return [dict(x) for x in ONLINE]
    monkeypatch.setattr(server, "_ext_sessions_items", items)
    monkeypatch.setattr(server, "_face_for", lambda r: None)
    monkeypatch.setattr(server, "_notify_hist_rows", lambda days: [dict(h) for h in HIST])
    monkeypatch.setattr(server, "_tasks_recent", lambda days=30: list(tasks or []))
    monkeypatch.setattr(server, "_pending_list", lambda live=None: list(pend or []))
    monkeypatch.setattr(server, "_sid_readable", lambda sid, cwd="": True)
    monkeypatch.setattr(server.agents, "session_by_id",
                        lambda sid: dict(CHANNEL) if sid == "chan1" else None)
    monkeypatch.setattr(server, "_relay_ledger_peers", _no_peers)


def _hub():
    return {r["sid"]: r for r in asyncio.run(server._hub_items(None))}


def test_membership_and_open(monkeypatch):
    _mk(monkeypatch)
    by = _hub()
    assert set(by) == {"live1", "idle1", "chan1", "dead1"}
    assert by["live1"]["open"] == "live" and by["live1"]["live"]["alive"] is True
    assert by["live1"]["bucket"] == "run"
    assert by["idle1"]["bucket"] == "idle", "进程在 idle，别按 _task_rows 的 running 算"
    assert by["chan1"]["open"] == "live" and by["chan1"]["live"]["channel"] == "weixin"
    assert by["dead1"]["open"] == "none"
    assert by["dead1"]["bucket"] == "done"


def test_open_matches_find_session(monkeypatch):
    _mk(monkeypatch)
    rows = list(_hub().values())
    monkeypatch.setattr(server, "_alias_sid", lambda s: s)
    monkeypatch.setattr(server, "_cached_sessions", lambda: list(ONLINE))
    monkeypatch.setattr(server, "_tick_sessions", lambda *a, **k: list(ONLINE))
    monkeypatch.setattr(server, "_closed_sessions", lambda live, limit=50: [])
    monkeypatch.setattr(server.agent_acp, "window", lambda sid: None)
    monkeypatch.setattr(server.agent_acp, "is_ghost", lambda sid: False)
    for r in rows:
        got = asyncio.run(server._find_session(r["sid"]))
        assert (got is not None) == (r["open"] != "none"), r["sid"]


def test_pend_makes_row_act(monkeypatch):
    _mk(monkeypatch, pend=[{"sid": "live1", "rid": "r1", "act": "批准", "title": "在跑"}])
    r = _hub()["live1"]
    assert r["bucket"] == "act" and r["reason"] == "pend" and r["pend"]["rid"] == "r1"


def test_task_row_is_none_but_visible(monkeypatch):
    import time
    now = int(time.time())
    _mk(monkeypatch, tasks=[{"tid": "t1", "title": "派单没起来", "agent": "claude",
                             "cwd": "/p", "sid": "", "state": "failed",
                             "err": "找不到目录", "created": now, "updated": now}])
    t = _hub()["task:t1"]
    assert t["open"] == "none" and t["bucket"] == "run" and t["reason"] == "failed"


def test_remote_running_row_is_run(monkeypatch):
    """异机行不归本机判活：它的任务态 running 就是「在跑」，别落进空闲。"""

    async def peers():
        return [{"dev": "devB", "name": "Mac mini",
                 "items": [{"sid": "r1", "title": "远端任务", "state": "running",
                            "last_ts": 999}]}]

    _mk(monkeypatch)
    monkeypatch.setattr(server, "_relay_ledger_peers", peers)
    monkeypatch.setattr(server, "_relay_cfg", lambda: {"device_id": "devA"})
    r = _hub()["r1"]
    assert r["open"] == "remote"
    assert r["bucket"] == "run", "异机在跑的任务落到空闲里，用户会以为它没在动"


def test_model_verdict_does_not_fold_live_rows(monkeypatch):
    """2026-11-29 用户：agentboss 会话一会有一会没有。

    根因：模型在它空闲的那一轮判了 keep=0（vwhy 已完结无后续）。agent 一停下来
    bucket 就从 run 变成 idle，前端「keep=0 且不在跑」就把它折进「已收起」；
    再跑起来 bucket=run 又摆回来。对还活着的会话，这个结论是过期的。
    """
    _mk(monkeypatch)
    monkeypatch.setattr(server, "_TV", {
        "idle1": {"keep": 0, "why": "已完结无后续", "act": "delete", "at": 100},
        "dead1": {"keep": 0, "why": "早没了", "act": "delete", "at": 90},
        "live1": {"hide": 1, "at": 100},
    })
    by = _hub()
    assert by["idle1"]["live"]["alive"] is True
    assert by["idle1"]["keep"] != 0, "活着的会话不能被模型「已完结」结论折起"
    assert by["dead1"]["keep"] == 0, "会话真没了，结论照旧生效"
    assert by["live1"]["hidden"] == 1, "用户手动隐藏永远压过一切"
