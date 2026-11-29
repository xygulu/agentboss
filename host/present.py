#!/usr/bin/env python3
"""把「要用户看 / 要用户确认的东西」推到手机端会话浮条 —— 给 agent 用。

    present.py 设计稿.md
    present.py 设计稿.md --title "会话列表整合稿" --note "等你点头"
    present.py http://localhost:5173/ --title "原型跑起来了"
    present.py --json '[{"path":"a.md","title":"方案"},{"path":"b.md"}]'
    present.py --list
    present.py --clear

会话：$CODEBOSS_SID（codeboss 里起的会话自带），也可 --sid 指定。
端口/token 从本目录的 logs/port.txt、token.txt 读（不打印、不进日志）。
手机端点开后条目会从服务端摘掉，agent 这边 --list 能看到还剩什么。
"""
import json
import os
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def _home():
    for p in (ROOT, Path.home() / "Library" / "codeboss"):
        if (p / "token.txt").exists():
            return p
    return ROOT


def _base():
    home = _home()
    port = 8790
    try:
        port = int((home / "logs" / "port.txt").read_text().strip() or port)
    except Exception:
        pass
    return "http://127.0.0.1:%d" % port, home


def _token(home):
    try:
        return (home / "token.txt").read_text().strip()
    except Exception:
        return ""


def _req(method, path, body=None, timeout=5):
    base, home = _base()
    data = None if body is None else json.dumps(body).encode("utf-8")
    r = urllib.request.Request(base + path, data=data, method=method)
    tok = _token(home)
    if tok:
        r.add_header("Authorization", "Bearer " + tok)
    if data:
        r.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(r, timeout=timeout) as f:
        return json.loads(f.read().decode("utf-8") or "{}")


def sid_of(sid=None):
    return sid or os.environ.get("CODEBOSS_SID") or ""


def present(items, sid=None):
    """items: [{"path"|"url", "title", "note"}] 或 ["路径", ...]；空 = 收起浮条。"""
    sid = sid_of(sid)
    if not sid:
        raise RuntimeError("不知道该推到哪个会话：没有 $CODEBOSS_SID，也没给 --sid")
    out = []
    for it in items or []:
        if isinstance(it, str):
            it = {"path": it}
        if not isinstance(it, dict):
            continue
        out.append({k: it[k] for k in ("path", "url", "title", "note") if it.get(k)})
    return _req("POST", "/api/ext_present", {"sid": sid, "items": out})


def clear(sid=None):
    return present([], sid)


def listing(sid=None):
    sid = sid_of(sid)
    if not sid:
        raise RuntimeError("不知道该看哪个会话：没有 $CODEBOSS_SID，也没给 --sid")
    return _req("GET", "/api/ext_present?sid=" + urllib.parse.quote(sid))


def main(argv=None):
    import argparse
    ap = argparse.ArgumentParser(description="把要用户看的东西推到 codeboss 会话浮条")
    ap.add_argument("items", nargs="*", help="文件路径或本机网页地址")
    ap.add_argument("--title", default="", help="标题（只给第一个用）")
    ap.add_argument("--note", default="", help="一句话说明（只给第一个用）")
    ap.add_argument("--json", dest="js", default="", help='整批：\'[{"path":"a.md","title":"方案"}]\'')
    ap.add_argument("--sid", default="", help="会话 id（默认 $CODEBOSS_SID）")
    ap.add_argument("--on", action="store_true",
                    help="重新接上各 agent 的 present 工具（改过配置/用 --off 关掉之后）")
    ap.add_argument("--clear", action="store_true", help="收起浮条")
    ap.add_argument("--list", action="store_true", help="看浮条上还剩什么")
    a = ap.parse_args(argv)

    if a.on:
        sys.path.insert(0, str(ROOT))
        import agents
        try:
            agents.MCP_OFF.unlink()       # 撤销「别再接回来」的标记
        except FileNotFoundError:
            pass
        print("present 已接回各 agent" if agents.mcp_guard() else "present 本来就在各 agent 里")
        return 0
    try:
        if a.list:
            print(json.dumps(listing(a.sid), ensure_ascii=False))
        elif a.clear:
            print(json.dumps(clear(a.sid), ensure_ascii=False))
        else:
            items = json.loads(a.js) if a.js else list(a.items)
            if not items:
                ap.error("没给要递的东西（路径 / --json / --clear）")
            if a.title or a.note:
                first = items[0] if isinstance(items[0], dict) else {"path": items[0]}
                if a.title:
                    first["title"] = a.title
                if a.note:
                    first["note"] = a.note
                items[0] = first
            print(json.dumps(present(items, a.sid), ensure_ascii=False))
    except RuntimeError as e:
        print("present: %s" % e, file=sys.stderr)
        return 2
    except Exception as e:
        print("present: %s: %s" % (type(e).__name__, e), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
