#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""转写结果暂存：页面在「正在识别」的时候被重载，这句话不能随页面一起没。

2026-11-28 用户：语音输入时页面直接刷新，输入的内容全都没了。页面发 /api/ptt
时带了一个取件号（cid），中继/开发机按号暂存 3 分钟；新页面开机 /api/ptt_pick
取一次。这里钉住三件事：只给一次、太久的作废、没有号的不存。

跑法： .venv/bin/python -m pytest tests/test_ptt_hold.py -q
"""
import asyncio
import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

import server


async def _ok(request):
    return None


class Req:
    def __init__(self, cid=""):
        self.query = {"cid": cid}
        self.headers = {}
        self.cookies = {}
        self.remote = "t"


def _pick(cid, monkeypatch):
    monkeypatch.setattr(server, "require_token", _ok)
    r = asyncio.run(server.h_ptt_pick(Req(cid)))
    return json.loads(r.body)


def setup_function(_):
    server._PTT_HOLD.clear()


def test_pick_once_then_gone(monkeypatch):
    server._ptt_hold_put("c1", "把登录取的会话页改一下")
    assert _pick("c1", monkeypatch) == {"ok": True, "text": "把登录取的会话页改一下"}
    assert _pick("c1", monkeypatch) == {"ok": False}, "取过就没了：不能重载两次插两遍"


def test_expired_dropped(monkeypatch):
    server._ptt_hold_put("c2", "这句太久没人取")
    ts, text = server._PTT_HOLD["c2"]
    server._PTT_HOLD["c2"] = (ts - server._PTT_HOLD_TTL - 1, text)
    assert _pick("c2", monkeypatch) == {"ok": False}


def test_empty_cid_or_text_not_stored():
    server._ptt_hold_put("", "没有取件号")
    server._ptt_hold_put("c3", "")
    assert server._PTT_HOLD == {}


def test_old_entries_evicted():
    for i in range(25):
        server._ptt_hold_put("k%d" % i, "t%d" % i)
        server._PTT_HOLD["k%d" % i] = (time.time() - i, "t%d" % i)
    server._ptt_hold_put("new", "新的一句")
    assert len(server._PTT_HOLD) <= 20, "缓存要有个上限，别无限长"
    assert "new" in server._PTT_HOLD
