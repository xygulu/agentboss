# SPDX-License-Identifier: AGPL-3.0-or-later

"""GET /api/ext_artifact?head=N 只读文件头部。

2026-11-27 用户：工作台产出物点进去「加载失败」。真凶是文本预览走
/api/ext_artifact 整包下发——产出物里 72MB 的 ANSI 会话日志，手机上
400KB/s 要 3 分钟，页面 15 秒就超时。

跑法： .venv/bin/python -m pytest tests/test_ext_head.py -q
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

import server


def test_head_only_reads_first_n_bytes(tmp_path):
    big = tmp_path / "a.log"
    big.write_text("x" * 500000 + "TAIL", encoding="utf-8")
    txt = server._ext_head_text(big, 65536)
    assert txt == "x" * 65536
    assert "TAIL" not in txt


def test_head_tolerates_truncated_multibyte(tmp_path):
    p = tmp_path / "zh.txt"
    p.write_text("汉字", encoding="utf-8")          # 3 字节一个
    txt = server._ext_head_text(p, 4)               # 第二个字只取到 1 字节
    assert txt.startswith("汉")
    assert len(txt) == 2                            # 残字变 U+FFFD，不抛异常


def test_head_small_file_whole(tmp_path):
    p = tmp_path / "s.txt"
    p.write_text('{"a":1}', encoding="utf-8")
    assert server._ext_head_text(p, 65536) == '{"a":1}'
