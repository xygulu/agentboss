# SPDX-License-Identifier: AGPL-3.0-or-later

"""四桶：用户只记「要你出手 / 在跑 / 空闲 / 已了结」。映射只此一处（P0 §3.2 #9）。

跑法： PYTHONPATH=$(ls -d ~/.codeboss/.venv/lib/python*/site-packages | head -1) \
        python3 -m pytest tests/test_hub_bucket.py -q
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / "host"))

import server

NOW = 1_800_000_000


def row(**kw):
    it = {"sid": "s1", "state": "running", "open": "live", "last_ts": NOW,
          "live": {"state": "busy", "alive": True}}
    it.update(kw)
    return it


def b(it):
    return server._hub_bucket(server._hub_reason(it, NOW))


def test_each_reason_to_bucket():
    assert b(row(pend={"rid": "r1"})) == "act"
    assert b(row(ask={"act": "选 A"})) == "act"
    assert b(row(state="deciding")) == "act"
    assert b(row(state="done")) == "act"
    assert b(row(state="running")) == "run"
    assert b(row(state="dispatching", open="none", live={})) == "run"
    assert b(row(state="failed", open="none", live={})) == "run"
    assert b(row(state="accepted")) == "done"
    assert b(row(state="rejected")) == "done"
    assert b(row(open="none", state="idle", live={})) == "done"


def test_task_idle_beats_false_running():
    """空历史在线会话 _task_rows 会给 running，但进程在 idle：算空闲不算在跑。"""
    assert b(row(state="running", live={"state": "idle", "alive": True})) == "idle"


def test_exited_and_unknown_are_idle():
    assert b(row(live={"state": "exited", "alive": False})) == "idle"
    assert b(row(live={"state": "unknown", "alive": False})) == "idle"


def test_failed_only_runs_for_24h():
    assert b(row(state="failed", open="none", live={}, last_ts=NOW - 3600)) == "run"
    assert b(row(state="failed", open="none", live={}, last_ts=NOW - 25 * 3600)) == "done"


def test_stale_pending_done_settles():
    """办结待验收隔了一天多没人理：不再占「要你出手」，自动归已了结。
    2026-11-29 用户：✓/✗ 撤了，老会话的待验收不会自己消失（积了 27 条）。"""
    fresh = row(state="done", live={"state": "idle", "alive": True}, last_ts=NOW - 3600)
    assert b(fresh) == "act", "刚办结的还要摆出来"
    old = row(state="done", live={"state": "idle", "alive": True}, last_ts=NOW - 25 * 3600)
    assert b(old) == "done", "隔夜还没人理：归已了结"
    # 会话又在跑的不算「没人理」——那说明新一轮开工了（task_state 本就会是 running）
    busy = row(state="running", live={"state": "busy", "alive": True}, last_ts=NOW - 25 * 3600)
    assert b(busy) == "run"
