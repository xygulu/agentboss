# SPDX-License-Identifier: AGPL-3.0-or-later

"""召回后的就绪判定（P0 §3.4）：渠道会话（hermes）不是 claude TUI，
discover 永远认领不了它——进程在 argv 里出现了就得算「起来了」，
否则渠道行点「继续会话」永远 18 秒超时。

跑法： PYTHONPATH=$(ls -d ~/.codeboss/.venv/lib/python*/site-packages | head -1) \
        python3 -m pytest tests/test_wait_resume_channel.py -q
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / "host"))

import server


def test_unknown_live_process_counts_as_ready(monkeypatch):
    monkeypatch.setattr(server, "discover", lambda force=False: [])
    monkeypatch.setattr(server, "_sid_live_proc",
                        lambda sid, table=None: 4242 if sid == "chan1" else None)
    assert server._wait_resume_ready("chan1", timeout=1) == (True, ""), \
        "进程在跑就是起来了：渠道会话不需要全彩 meta"


def test_no_process_still_times_out(monkeypatch):
    monkeypatch.setattr(server, "discover", lambda force=False: [])
    monkeypatch.setattr(server, "_sid_live_proc", lambda sid, table=None: None)
    monkeypatch.setattr(server.time, "sleep", lambda s: None)
    ok, err = server._wait_resume_ready("dead1", timeout=0.1)
    assert ok is False and err, "真的没起来要如实报错"
