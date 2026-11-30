# SPDX-License-Identifier: AGPL-3.0-or-later

"""整页响应带 ETag：没变就回 304，手机不再每次切台/重拉都下 500KB（2026-11-29）。

背景：页面 HTML 没带缓存头 → 每次导航（切开发机、壳重载、pverCheck 自更新）都要
把 175KB(gzip) 重新拉一遍。中继整页缓存只省了「开发机→中继」这一段，手机这段
照付；跨机房/跨域链路上这就是「切过去黑屏十几秒」。

跑法： .venv/bin/python -m pytest tests/test_page_etag.py -q
"""
import asyncio
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / "host"))

import server


class _Req:
    def __init__(self, inm=""):
        self.headers = {"If-None-Match": inm} if inm else {}


def _get(sid="", title="t", product="agentboss", req=None):
    return server._app_page(sid=sid, title=title, product=product, request=req)


def _hdrs(resp):
    return {k.lower(): v for k, v in resp.headers.items()}


def test_page_has_etag_and_conditional_304():
    r1 = _get(req=_Req())
    assert r1.status == 200
    tag = _hdrs(r1).get("etag")
    assert tag, "整页没有 ETag：手机会每次全量重下"
    cc = _hdrs(r1).get("cache-control") or ""
    assert "no-cache" in cc, "整页必须每次向服务器确认（不能盲目缓存旧页面）"

    r2 = _get(req=_Req(inm=tag))
    assert r2.status == 304 and not r2.body, "同一个页面再要一次应该是 304 空体"

    r3 = _get(sid="other", req=_Req(inm=tag))
    assert r3.status == 200 and _hdrs(r3)["etag"] != tag, "不同会话是不同的页面"
