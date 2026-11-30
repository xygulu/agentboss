# SPDX-License-Identifier: AGPL-3.0-or-later

"""中继整页缓存要认浏览器的 If-None-Match（2026-11-29 用户：切台慢/黑屏）。

缓存命中时中继以前一律回 no-store + 全量页：手机本地缓存用不上，每次切台/
重载都要重下 175KB(gzip)。开发机现在整页带 ETag，中继命中缓存时照抄 ETag：
- 手机带了同一个 If-None-Match → 304 空体（几十字节）；
- 没带/对不上 → 整页，但 Cache-Control 改成 private,no-cache，让它存下来下次问。

跑法： .venv/bin/python -m pytest tests/test_relay_page_etag.py -q
"""
import asyncio
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

import relay

ETAG = '"abc123"'


class _WS:
    def __init__(self, app):
        self.app, self._cb_lock, self.sent = app, asyncio.Lock(), 0

    async def send_json(self, frame):
        self.sent += 1
        # ETag 对不上时中继会回头问开发机：这里给一份新页面，别让测试挂在 REQ_TIMEOUT
        fut, _dev = self.app["pending"].pop(frame["id"])
        fut.set_result({"code": 200, "ct": "text/html",
                        "body": "", "headers": {"ETag": '"new"'}})


class _DB:
    ver = "0.9.17"

    def execute(self, *_a):
        return self

    def fetchone(self):
        return (self.ver,)


class _Req:
    method, path, cookies = "GET", "/", {}
    rel_url = type("U", (), {"raw_path_qs": "/"})()

    def __init__(self, app, inm=""):
        self.app, self.query = app, {}
        self.headers = {"Accept-Encoding": "gzip"}
        if inm:
            self.headers["If-None-Match"] = inm

    def get(self, k, d=None):
        return d

    async def read(self):
        return b""


def _seed():
    """缓存里放一份带 ETag 的整页（模拟开发机新版本下发的响应）。"""
    from aiohttp import web
    relay._PAGE_CACHE.clear()
    out = web.Response(status=200, body=b"<html>page</html>")
    out.headers["Content-Type"] = "text/html; charset=utf-8"
    out.headers["ETag"] = ETAG
    relay._page_cache_put("None|0.9.17|||/", out)   # 键形如 uid|hostver|dev|product|/


def test_cache_hit_honors_if_none_match():
    _seed()
    app = {"pending": {}, "db": _DB()}
    ws = _WS(app)

    r304 = asyncio.run(relay._tunnel_plain(_Req(app, inm=ETAG), ws, "dev1"))
    assert r304.status == 304, "同一个页面再要一次，中继应回 304"
    assert not r304.body, "304 不能带正文"

    r200 = asyncio.run(relay._tunnel_plain(_Req(app), ws, "dev1"))
    assert r200.status == 200
    assert (r200.headers.get("ETag") or "") == ETAG
    cc = (r200.headers.get("Cache-Control") or "").lower()
    assert "no-store" not in cc and "no-cache" in cc, "要让手机存下这份页面，下次只问一句"
    assert ws.sent == 0, "全走缓存，不该再找开发机"

    stale = asyncio.run(relay._tunnel_plain(_Req(app, inm='"other"'), ws, "dev1"))
    assert stale.status == 200 and stale.body, "ETag 对不上要回整页"
