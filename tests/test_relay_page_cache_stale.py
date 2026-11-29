# SPDX-License-Identifier: AGPL-3.0-or-later

"""整页缓存不能拿开发机版本号当「页面没变」的判据（2026-11-28）。

iPhone 上报「agent 标签不全、会话列表没有开发机入口」：页面其实是 1 小时前的
那份，开发机日志里一次页面都没下发（全被中继的 6 小时整页缓存挡了）。缓存的键
里只有开发机版本号，而开发机上改页面不改版本，所以键不变、缓存不过期。
现在吃缓存前问一句 /api/page_ver，比较页面里嵌的构建戳（PAGE_BUILD）。

跑法： .venv/bin/python -m pytest tests/test_relay_page_cache_stale.py -q
"""
import asyncio
import base64
import json
from pathlib import Path

import relay

HERE = Path(__file__).resolve().parent.parent


class _Out:
    status = 200
    body = b"<script>var PAGE_BUILD='abc123';</script>"
    headers = {"Content-Type": "text/html"}


def _hit(build):
    return (0, 200, b"<html></html>", {}, build)


def _ver(b):
    return {"code": 200,
            "body": base64.b64encode(json.dumps({"ok": True, "v": 1, "b": b}).encode()).decode()}


def test_put_remembers_page_build():
    relay._PAGE_CACHE.clear()
    relay._page_cache_put("k", _Out())
    assert relay._page_cache_get("k")[4] == "abc123"


def test_same_build_keeps_cache():
    async def rpc(*a, **k):
        return _ver("abc123")
    orig, relay._tunnel_rpc = relay._tunnel_rpc, rpc
    try:
        assert asyncio.run(relay._page_cache_ok(None, None, "d", _hit("abc123"))) is True
    finally:
        relay._tunnel_rpc = orig


def test_changed_build_drops_cache():
    async def rpc(*a, **k):
        return _ver("def456")
    orig, relay._tunnel_rpc = relay._tunnel_rpc, rpc
    try:
        assert asyncio.run(relay._page_cache_ok(None, None, "d", _hit("abc123"))) is False
    finally:
        relay._tunnel_rpc = orig


def test_probe_failure_keeps_cache():
    """开发机离线/超时：照旧吃缓存——离线也能开页正是它存在的理由。"""
    async def rpc(*a, **k):
        return None
    orig, relay._tunnel_rpc = relay._tunnel_rpc, rpc
    try:
        assert asyncio.run(relay._page_cache_ok(None, None, "d", _hit("abc123"))) is True
    finally:
        relay._tunnel_rpc = orig


def test_entry_without_build_never_probes():
    async def rpc(*a, **k):
        raise AssertionError("没有构建戳就不该发请求")
    orig, relay._tunnel_rpc = relay._tunnel_rpc, rpc
    try:
        assert asyncio.run(relay._page_cache_ok(None, None, "d", _hit(""))) is True
    finally:
        relay._tunnel_rpc = orig


def test_cache_hit_goes_through_check():
    """不是只在测试里对：吃缓存那条路径真的先校验。"""
    src = (HERE / "relay" / "relay.py").read_text(encoding="utf-8")
    i = src.find("hit = None if \"pv\" in request.query else _page_cache_get(pcache_key)")
    assert i >= 0, "整页缓存的命中分支没找到"
    assert "_page_cache_ok(request, ws, dev, hit)" in src[i:i + 400], \
        "整页缓存命中前没校验构建戳（改了页面手机还是拿旧的）"
