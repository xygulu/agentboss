#!/usr/bin/env python3
"""codeboss 的 present MCP 服务（stdio JSON-RPC，零依赖）。

会话在手机上开着的时候，agent 用它把「这一轮需要你看 / 表态的东西」递到浮条上：
设计稿、方案、跑起来的原型页……什么时候递、递哪份，由 agent 自己判断，
页面里不再写死正则去猜回答里的路径。

    claude mcp add --scope user codeboss-present -- python3 ~/.codeboss/mcp_present.py

会话 = $CODEBOSS_SID（codeboss 里起的会话自带）；端口/token 从同目录 logs/port.txt、
token.txt 读，不打印。
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import present as P  # noqa: E402

TOOLS = [
    {
        "name": "present",
        "description": (
            "把这一轮需要用户看或确认的东西递到用户手机端的会话浮条上（点开即可预览："
            "md 按 md 渲染、PDF/Word 按格式渲染、本机网页服务直接打开）。"
            "只递真正需要用户过目的东西，最多 3 件；纯内部改动、日志、临时文件不要递。"
            "传空数组 = 收起浮条。"
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "items": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "path": {"type": "string",
                                     "description": "会话工作目录下的文件路径，或 http://localhost:PORT/ 形式的本机网页服务"},
                            "title": {"type": "string", "description": "浮条上的名字（默认取文件名）"},
                            "note": {"type": "string", "description": "一句话说明为什么给你看，如「待你点头」"},
                        },
                        "required": ["path"],
                    },
                }
            },
            "required": ["items"],
        },
    },
    {
        "name": "present_clear",
        "description": "收起浮条上还挂着的所有东西（用户已经看过/不需要了）。",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "present_list",
        "description": "看浮条上现在还剩什么（用户点开/划掉的会从服务端摘掉）。",
        "inputSchema": {"type": "object", "properties": {}},
    },
]


def _text(s):
    return {"content": [{"type": "text", "text": s}]}


def call(name, args):
    args = args or {}
    try:
        if name == "present":
            n = P.present(args.get("items") or [])
            return _text("已递到浮条：%s 件" % n.get("n", 0))
        if name == "present_clear":
            P.clear()
            return _text("浮条已收起")
        if name == "present_list":
            return _text(json.dumps(P.listing(), ensure_ascii=False))
    except Exception as e:
        return {"content": [{"type": "text", "text": "%s: %s" % (type(e).__name__, e)}],
                "isError": True}
    return {"content": [{"type": "text", "text": "未知工具 " + name}], "isError": True}


def handle(msg):
    mid = msg.get("id")
    m = msg.get("method") or ""
    if m == "initialize":
        return {"jsonrpc": "2.0", "id": mid, "result": {
            "protocolVersion": "2024-11-05",
            "capabilities": {"tools": {}},
            "serverInfo": {"name": "codeboss-present", "version": "1.0"},
        }}
    if m.startswith("notifications/"):
        return None
    if m == "ping":
        return {"jsonrpc": "2.0", "id": mid, "result": {}}
    if m == "tools/list":
        return {"jsonrpc": "2.0", "id": mid, "result": {"tools": TOOLS}}
    if m == "tools/call":
        p = msg.get("params") or {}
        return {"jsonrpc": "2.0", "id": mid,
                "result": call(p.get("name") or "", p.get("arguments"))}
    if mid is None:
        return None
    return {"jsonrpc": "2.0", "id": mid,
            "error": {"code": -32601, "message": "method not found: " + m}}


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except Exception:
            continue
        try:
            out = handle(msg)
        except Exception as e:
            out = {"jsonrpc": "2.0", "id": msg.get("id"),
                   "error": {"code": -32603, "message": "%s: %s" % (type(e).__name__, e)}}
        if out is not None:
            sys.stdout.write(json.dumps(out, ensure_ascii=False) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    sys.exit(main())
