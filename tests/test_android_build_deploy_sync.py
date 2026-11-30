# SPDX-License-Identifier: AGPL-3.0-or-later

"""build.sh 出包后要把 APK 同步进常驻 host 的部署目录。
2026-11-30 全量发踩到：仓库 build 出 215，中继槽一直发 213——部署在
~/.codeboss 的 host 只从自己的 android/build/<线>/ 往中继推。
跑法： .venv/bin/python -m pytest tests/test_android_build_deploy_sync.py -q
"""
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent


def test_build_sh_syncs_apk_to_deploy_dir():
    t = (HERE / "clients" / "android" / "build.sh").read_text(encoding="utf-8")
    assert "Library/codeboss/android/build" in t, "build.sh 没同步到部署目录，中继槽会一直是旧包"
    assert t.index("cp \"$APK\"") < t.index('echo "APK: $APK'), "同步要在打印成品之前完成"
    assert '$OUT/apk.json' in t, "apk.json（版本真值）也要一起同步"
