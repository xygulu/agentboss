"""中继合成瞬时拥堵（读超时）不该丢一整条语音播报：
第一次超时立刻重试一次，还不行才放弃（放弃后走原有冷却 + 不念）。"""
import sys
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "host"))

import notify


class _Resp:
    def __init__(self, data):
        self._d = data

    def read(self):
        return self._d

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


_WAV = b"RIFF" + b"\x00" * 3000


def _patch_relay(monkeypatch):
    monkeypatch.setattr(notify, "_relay_cfg",
                        lambda: {"url": "http://relay.test", "device_id": "d", "device_secret": "s"})


def test_relay_timeout_retries_then_succeeds(tmp_path, monkeypatch):
    _patch_relay(monkeypatch)
    notify._SAY_RELAY_FAIL[0], notify._SAY_RELAY_FAIL[1] = 0.0, 0
    calls = {"n": 0}

    def fake_urlopen(req, timeout):
        calls["n"] += 1
        if calls["n"] == 1:                       # 第一次读超时（瞬时拥堵）
            raise urllib.error.URLError("The read operation timed out")
        return _Resp(_WAV)

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    out = tmp_path / "a.wav"
    assert notify._say_relay("你好", str(out))
    assert calls["n"] == 2                        # 超时后立刻重试了一次
    assert out.read_bytes()[:4] == b"RIFF"
    assert notify._SAY_RELAY_FAIL[1] == 0         # 成功清零失败计数


def test_relay_double_fail_gives_up_and_counts(tmp_path, monkeypatch):
    _patch_relay(monkeypatch)
    notify._SAY_RELAY_FAIL[0], notify._SAY_RELAY_FAIL[1] = 0.0, 0
    calls = {"n": 0}

    def fake_urlopen(req, timeout):
        calls["n"] += 1
        raise urllib.error.URLError("The read operation timed out")

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    assert not notify._say_relay("你好", str(tmp_path / "b.wav"))
    assert calls["n"] == 2                        # 只重试一次，不无限等
    assert notify._SAY_RELAY_FAIL[1] >= 1         # 失败计数照记（触发冷却）


def test_relay_cool_skips_without_calling(tmp_path, monkeypatch):
    _patch_relay(monkeypatch)
    import time
    notify._SAY_RELAY_FAIL[0], notify._SAY_RELAY_FAIL[1] = time.time(), 2
    called = {"n": 0}

    def fake_urlopen(req, timeout):
        called["n"] += 1
        return _Resp(_WAV)

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    assert not notify._say_relay("你好", str(tmp_path / "c.wav"))
    assert called["n"] == 0                       # 冷却期内不去等超时
