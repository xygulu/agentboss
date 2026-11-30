# SPDX-License-Identifier: AGPL-3.0-or-later

"""渠道会话（hermes weixin 等）不在 discover/closed_sessions 里：被精确点名时
也要能打开、能 --resume，但不许因此进列表（P0）。

跑法： PYTHONPATH=$(ls -d ~/.codeboss/.venv/lib/python*/site-packages | head -1) \
        python3 -m pytest tests/test_hermes_channel_open.py -q
"""
import asyncio
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / "host"))
sys.path.insert(0, str(HERE))

import agent_hermes as ah
import agents
import server
from tests.test_agent_hermes import _mkdb   # 同一份 DDL/行（含 t_channel=weixin）


def _home(tmp_path, monkeypatch):
    monkeypatch.setenv("HERMES_HOME", str(_mkdb(tmp_path)))
    return ah.Adapter()


def test_only_exact_sid_and_any_source(tmp_path, monkeypatch):
    ad = _home(tmp_path, monkeypatch)
    r = ad.session_by_id("t_channel")
    assert r and r["sid"] == "t_channel" and r["channel"] == "weixin"
    assert r["resumable"] is True and r["cwd"] == "~", "cwd 空要落到 home"
    assert ad.session_by_id("hermes:t_channel")["sid"] == "hermes:t_channel", "sid 原样回"
    assert ad.session_by_id("t_chan") is None, "前缀不算"
    assert ad.session_by_id("nope") is None


def test_channel_stays_out_of_list_endpoints(tmp_path, monkeypatch):
    ad = _home(tmp_path, monkeypatch)
    assert "t_channel" not in {x["sid"] for x in ad.discover()}
    assert "t_channel" not in {x["sid"] for x in ad.closed_sessions(set())}


def test_find_session_resolves_channel(tmp_path, monkeypatch):
    _home(tmp_path, monkeypatch)
    monkeypatch.setattr(agents, "session_by_id", ah.Adapter().session_by_id)
    monkeypatch.setattr(server, "_alias_sid", lambda s: s)
    monkeypatch.setattr(server, "_cached_sessions", lambda: [])
    monkeypatch.setattr(server, "_tick_sessions", lambda *a, **k: [])
    monkeypatch.setattr(server, "_closed_sessions", lambda live, limit=50: [])
    monkeypatch.setattr(server.agent_acp, "window", lambda sid: None)
    monkeypatch.setattr(server.agent_acp, "is_ghost", lambda sid: False)
    got = asyncio.run(server._find_session("t_channel"))
    assert got and got["sid"] == "t_channel" and got["channel"] == "weixin"
    assert asyncio.run(server._find_session("nope")) is None
