#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""工作台/「等你」只摆点得开的卡 _cards_showable / _sid_readable。

2026-11-28 用户：工作台那张「请先确定商业形态 家长直接付费的b2c」点进去只有
「已结束」，什么都看不到。根子不是页面：这张卡来自台账/提醒历史，会话自己的
sid 在本机根本没有转录（Codex 桌面 App 的对话历史在它那边，不落 ~/.codex 的
rollout/threads 表；但 config 的 notify 照样把「跑完了」报给 codeboss）。
所以三处收口：通知进库前判一次（h_session_event）、台账与「等你」读出来再判一次。

跑法： .venv/bin/python -m pytest tests/test_ghost_cards.py -q
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

import server


def test_drops_ghost_row():
    ghost = {"sid": "ghost", "cwd": "/nope", "title": "01a21d22"}
    keep = {"sid": "real", "cwd": "/x", "title": "真会话"}
    out = server._cards_showable([ghost, keep], readable=lambda s, c: s == "real")
    assert [x["sid"] for x in out] == ["real"]


def test_online_row_kept_without_probe():
    calls = []

    def boom(sid, cwd=""):
        calls.append(sid)
        return False

    out = server._cards_showable([{"sid": "live"}], online_sids={"live"}, readable=boom)
    assert [x["sid"] for x in out] == ["live"]
    assert calls == [], "在线会话不用再探转录（省一次磁盘/库查询）"


def test_remote_rows_not_judged_locally():
    out = server._cards_showable(
        [{"sid": "other-machine", "remote": 1}], readable=lambda s, c: False)
    assert len(out) == 1, "跨机器的行本机判不了，别删"


def test_probe_error_keeps_row():
    def boom(sid, cwd=""):
        raise OSError("disk asleep")

    out = server._cards_showable([{"sid": "x"}], readable=boom)
    assert len(out) == 1, "判不了就放行：宁可多一张卡，别把真会话藏掉"


def test_probe_memoized_per_sid():
    calls = []

    def r(sid, cwd=""):
        calls.append(sid)
        return True

    rows = [{"sid": "a"}, {"sid": "a"}, {"sid": "b"}]
    out = server._cards_showable(rows, readable=r)
    assert len(out) == 3
    assert calls == ["a", "b"], "同一 sid 只探一次"


def test_sid_readable_false_for_unknown(tmp_path, monkeypatch):
    """没有任何 agent 认领这个 sid（没转录在盘上）→ 打不开。"""
    server.agents._AGENT_OF.pop("ses_ghost_xyz", None)
    assert server._sid_readable("ses_ghost_xyz-0000", str(tmp_path)) is False


def test_sid_readable_true_when_adapter_finds(tmp_path, monkeypatch):
    class FakeAd:
        key = "fake"

        def transcript_path(self, cwd, sid):
            return tmp_path / "t.jsonl"

    monkeypatch.setattr(server.agents, "adapter_of", lambda sid, cwd="": FakeAd())
    assert server._sid_readable("whatever", str(tmp_path)) is True


def test_sid_readable_error_passes(monkeypatch):
    def boom(sid, cwd=""):
        raise RuntimeError("db locked")

    monkeypatch.setattr(server.agents, "adapter_of", boom)
    assert server._sid_readable("whatever") is True, "探不了就放行"
