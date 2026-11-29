#!/usr/bin/env node
/* 列表 ⓘ 详情里能「关闭会话」（2026-11-28 用户）：等于把电脑上那个终端关掉，
   会话在列表里变灰的「已退出」，点一下/↻ 召回。钉住两段：
   ① 详情弹层的操作卡里有「关闭会话」，调的是 closeSess(具体 sid)；
   ② closeSess 接受外部 sid：不是当前会话就别做「换到下一个会话」的导航。
   跑法： node tests/test_close_from_detail.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const acc = readFileSync(join(here, "..", "host", "static", "src", "js", "07_account.js"), "utf8");
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");

// ① 详情弹层（showDetail 的操作卡）
assert(/关闭会话：关掉电脑上的终端/.test(acc), "详情里要有「关闭会话」这一项");
assert(/closeDetail\(\);closeSess\('"\+sid\+"'\)/.test(acc), "调 closeSess 且带上这个会话的 sid");

// ② closeSess 接受 sid
assert(/function closeSess\(sid\)\{/.test(cmd), "closeSess 要收 sid 参数");
assert(/sid = sid \|\| SID;/.test(cmd), "不传就用当前会话");
assert(/const own = \(sid===SID\);/.test(cmd), "要区分「关的是不是我正在看的会话」");
assert(/if\(!own\) return;/.test(cmd), "详情来的：关完留在列表，不许跳到别的会话");
assert(/closeDetail\(\)/.test(cmd.slice(cmd.indexOf("function closeSess"))), "关完把详情弹层收掉");

console.log("test_close_from_detail: ok");
