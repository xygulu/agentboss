# SPDX-License-Identifier: AGPL-3.0-or-later

"""品牌出口 + 账号端权限出口（批次二 Task 4）。

- /api/brand          免鉴权，首屏就能用；页面标题/关于页认它。
- /api/acct_products  要 token，经设备自证问中继「这账号能用哪些端」；
                      中继不可达一律 fail-open（双端），绝不能把人关在门外。

跑法： .venv/bin/python -m pytest tests/test_brand_endpoints.py -q
"""
import asyncio
import json
import sys
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

import server


def _req(headers=None, cookies=None):
    return SimpleNamespace(headers=headers or {}, cookies=cookies or {},
                           query={}, match_info={})


def _brand(headers=None, cookies=None):
    resp = asyncio.run(server.h_brand(_req(headers, cookies)))
    return json.loads(resp.body)


def test_brand_defaults_to_host_product(monkeypatch):
    """不带任何线索：回落到本机 host 自己的产品线。"""
    monkeypatch.setattr(server, "_host_product", lambda: "codeboss")
    d = _brand()
    assert d["series"] == "aiboss"
    assert d["product"] == "codeboss"
    assert d["product_label"] == "口袋工头"
    assert d["product_app"] == "CodeBoss"


def test_brand_follows_x_product_header():
    d = _brand(headers={"X-Product": "agentboss"})
    assert d["product"] == "agentboss"
    assert d["product_label"] == "代理工头"
    assert d["product_app"] == "AgentBoss"


def test_brand_ignores_bogus_product():
    d = _brand(headers={"X-Product": "<script>"})
    assert d["product"] == "codeboss"


def test_ping_carries_series_and_label(monkeypatch):
    monkeypatch.setattr(server, "_host_product", lambda: "codeboss")
    resp = asyncio.run(server.h_ping(_req()))
    d = json.loads(resp.body)
    assert d.get("series") == "aiboss"
    assert d.get("plabel") == "口袋工头"
    assert d.get("ok") == 1 and d.get("p")


def test_acct_products_fail_open(monkeypatch):
    """中继不可达：双端全给，不让本地把人关在门外。"""
    monkeypatch.setattr(server, "_relay_dev_call",
                        lambda *a, **k: {"ok": False, "error": "中继不可达"})
    d = server._acct_products_payload()
    assert d["ok"] is False
    assert d["allowed"] == ["codeboss", "agentboss"]
    assert d["source"] == "unknown"


def test_acct_products_from_relay(monkeypatch):
    monkeypatch.setattr(server, "_relay_dev_call",
                        lambda *a, **k: {"ok": True, "allowed": ["codeboss"],
                                         "source": "plan"})
    d = server._acct_products_payload()
    assert d == {"ok": True, "allowed": ["codeboss"], "source": "plan"}


def test_acct_products_sanitizes_relay_answer(monkeypatch):
    """中继答了脏值：只留合法产品线，认不出就 fail-open。"""
    monkeypatch.setattr(server, "_relay_dev_call",
                        lambda *a, **k: {"ok": True, "allowed": ["<script>", "agentboss"]})
    d = server._acct_products_payload()
    assert d["allowed"] == ["agentboss"]


def test_acct_products_empty_override_is_respected(monkeypatch):
    """后台把某端关掉（空列表）要照实回——这不是「拿不到」，是明确不允许。"""
    monkeypatch.setattr(server, "_relay_dev_call",
                        lambda *a, **k: {"ok": True, "allowed": [], "source": "override"})
    d = server._acct_products_payload()
    assert d == {"ok": True, "allowed": [], "source": "override"}


def test_app_page_icon_follows_host_product(monkeypatch):
    """品牌位。2026-11-27 拍板：名字/图标统一「口袋工头 CodeBoss」——哪条线的
    host、哪条线的客户端，页头都是口袋工头头像；功能线只在 cookie 里（不再
    用品牌区分，早先 2026-11-19 的跟线注入随统一品牌一起退役）。"""
    monkeypatch.setattr(server, "_tpl", lambda _n: "<i>__FAVICON__</i><b>__BRANDICON__</b>")
    monkeypatch.setattr(server, "_host_product", lambda: "agentboss")
    html = server._app_page("", "t").text
    assert server.brand_icons.BRAND_B64["codeboss"] in html
    assert server.brand_icons.FAVICON_B64["codeboss"] in html
    assert server.brand_icons.BRAND_B64["agentboss"]  # 图标统一后=codeboss 同图，键仍要在


_TplT = "<t>__TITLE__</t><i>__FAVICON__</i><b>__BRANDICON__</b>"


def test_app_page_icon_follows_client_product(monkeypatch):
    """品牌统一后（2026-11-27）：功能线参数照常收（agentboss 页也能出），
    但页头品牌恒口袋工头——不再跟客户端线换图。"""
    monkeypatch.setattr(server, "_tpl", lambda _n: _TplT)
    monkeypatch.setattr(server, "_host_product", lambda: "agentboss")
    html = server._app_page("", "t", product="codeboss").text
    assert server.brand_icons.BRAND_B64["codeboss"] in html
    assert server.brand_icons.FAVICON_B64["codeboss"] in html
    html2 = server._app_page("", "t", product="agentboss").text
    assert server.brand_icons.BRAND_B64["codeboss"] in html2
    assert server.brand_icons.BRAND_B64["agentboss"]  # 图标统一后=codeboss 同图，键仍要在2


def test_list_page_title_and_icons_follow_client_cookie(monkeypatch):
    """品牌统一（2026-11-27）：两条线的列表页标题/图标都是口袋工头；功能线
    的分野在页面里的能力闸（lineCaps），不再在品牌位。"""
    async def _ok(_r):
        return None
    monkeypatch.setattr(server, "require_token", _ok)
    monkeypatch.setattr(server, "_tpl", lambda _n: _TplT)
    monkeypatch.setattr(server, "_host_product", lambda: "agentboss")
    html = asyncio.run(server.handle_list(
        _req(cookies={"cb_product": "codeboss"}))).text
    assert "CodeBoss（口袋工头）" in html
    assert server.brand_icons.BRAND_B64["codeboss"] in html
    html2 = asyncio.run(server.handle_list(
        _req(cookies={"cb_product": "agentboss"}))).text
    assert "CodeBoss（口袋工头）" in html2
    assert server.brand_icons.BRAND_B64["codeboss"] in html2
    assert server.brand_icons.BRAND_B64["agentboss"]  # 图标统一后=codeboss 同图，键仍要在2
