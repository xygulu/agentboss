# SPDX-License-Identifier: AGPL-3.0-or-later
# -*- coding: utf-8 -*-
"""验收交给模型判（2026-11-29 用户：✓/✗ 实际没什么作用，净增加使用成本）。

用户本来就是靠发消息提意见的：新消息说「好的/继续/做别的」= 通过，
指出问题/要求接着改 = 打回。模型判完直接记进台账（notify_hist.state），
不需要再点按钮；判不出来（闲聊/看不出）就不动，保持待验收。

跑法： PYTHONPATH=$(ls -d ~/.codeboss/.venv/lib/python*/site-packages | head -1) \
        python3 -m pytest tests/test_auto_verdict.py -q
"""
import asyncio
import sqlite3
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

import server

SCHEMA = ("CREATE TABLE notify_hist (n INTEGER PRIMARY KEY, ts INTEGER, sid TEXT,"
          " title TEXT, kind TEXT, text TEXT, summary TEXT, about TEXT, cause TEXT,"
          " act TEXT, cwd TEXT, src TEXT, rep INTEGER, state TEXT, rid TEXT,"
          " trace TEXT)")


@pytest.fixture
def db(tmp_path, monkeypatch):
    path = tmp_path / "t.db"
    con = sqlite3.connect(path)
    con.execute(SCHEMA)
    rows = [
        (1, 1000, "s1", "t", "done", "x", "边界也测过了", "", "", "要不要发版？", "",
         "", 0, None, "", "{}"),
        (2, 2000, "s2", "t", "done", "x", "旧活", "", "", "", "", "", 0, "accepted", "", "{}"),
        (3, 3000, "s3", "t", "done", "x", "跑完了", "", "", "", "", "", 0, "", "", "{}"),
    ]
    con.executemany("INSERT INTO notify_hist VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", rows)
    con.commit()
    con.close()
    monkeypatch.setattr(server, "_db", lambda: sqlite3.connect(path))
    return path


def _state(path, n):
    return sqlite3.connect(path).execute(
        "SELECT state FROM notify_hist WHERE n=?", (n,)).fetchone()[0]


def _fake_llm(monkeypatch, answer, seen=None):
    async def call(prompt, purpose, text, timeout=30):
        if seen is not None:
            seen.append((prompt, purpose, text))
        return answer
    monkeypatch.setattr(server, "_llm_text", call)


def test_parse_variants():
    assert server._verdict_parse('{"verdict":"accept","why":"说好了"}') == ("accept", "说好了")
    assert server._verdict_parse('```json\n{"verdict":"reject","why":"还有 bug"}\n```') == \
        ("reject", "还有 bug")
    assert server._verdict_parse("accept")[0] == "unclear"
    assert server._verdict_parse(None)[0] == "unclear"
    assert server._verdict_parse('{"verdict":"随便"}')[0] == "unclear"


def test_verdict_text_carries_round_and_message():
    row = {"summary": "边界也测过了", "about": "", "act": "要不要发版？"}
    t = server._verdict_text(row, "这里还有个 bug，修一下")
    assert "边界也测过了" in t and "要不要发版" in t and "这里还有个 bug" in t


def test_accept_is_recorded(db, monkeypatch):
    _fake_llm(monkeypatch, '{"verdict":"accept","why":"说好了"}')
    assert asyncio.run(server._auto_verdict("s1", "好的，发版吧")) == "accept"
    assert _state(db, 1) == "accepted"


def test_reject_is_recorded(db, monkeypatch):
    _fake_llm(monkeypatch, '{"verdict":"reject","why":"还有 bug"}')
    assert asyncio.run(server._auto_verdict("s1", "这里还有 bug，修一下")) == "reject"
    assert _state(db, 1) == "rejected"


def test_unclear_leaves_pending(db, monkeypatch):
    _fake_llm(monkeypatch, '{"verdict":"unclear"}')
    assert asyncio.run(server._auto_verdict("s1", "今天天气不错")) is None
    assert _state(db, 1) in ("", None)


def test_model_silent_leaves_pending(db, monkeypatch):
    _fake_llm(monkeypatch, None)
    assert asyncio.run(server._auto_verdict("s1", "好的")) is None
    assert _state(db, 1) in ("", None)


def test_already_judged_row_is_skipped(db, monkeypatch):
    seen = []
    _fake_llm(monkeypatch, '{"verdict":"reject"}', seen)
    assert asyncio.run(server._auto_verdict("s2", "不行")) is None
    assert seen == [], "已验收过的行不再问模型（省钱也不翻旧账）"


def test_no_done_row_is_noop(db, monkeypatch):
    seen = []
    _fake_llm(monkeypatch, '{"verdict":"accept"}', seen)
    assert asyncio.run(server._auto_verdict("nobody", "好的")) is None
    assert seen == []


def test_prompt_is_purpose_tagged(db, monkeypatch):
    seen = []
    _fake_llm(monkeypatch, '{"verdict":"accept"}', seen)
    asyncio.run(server._auto_verdict("s1", "好的"))
    prompt, purpose, text = seen[0]
    assert purpose == "task_verdict"
    assert "accept" in prompt and "reject" in prompt
    assert "好的" in text
