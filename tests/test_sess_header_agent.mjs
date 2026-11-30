#!/usr/bin/env node
/* 会话页标题栏显示 agent 品牌图标（2026-11-29 用户：标题栏看不出是哪类 agent，
   要跟列表一行一样显示品牌图标）。
   2026-11-26 曾拍板「会话页标题区不放品牌图标」，这次按用户要求改回来。
   跑法： node tests/test_sess_header_agent.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(join(here, "..", "host", "static", "src", f), "utf8");
const html = src("page.html");
const cmd = src("js/05_cmd.js");

assert(!html.includes("body.pg1 #hAg{display:none!important}"), "会话页不许再把 #hAg 藏掉");
assert(/#hAg>\*\{margin-right:0!important;vertical-align:0!important\}/.test(html),
  "标签里的图标要去掉 agIcon 的 4px 右边距（否则把标题挤走）");

const rh = cmd.slice(cmd.indexOf("function refreshHeader"), cmd.indexOf("function refreshHeader") + 900);
assert(/agIcon\(k,16\)/.test(rh), "#hAg 用列表同款品牌标（agIcon，含 hermes 等首字母兜底）");
assert(!/AG_ICO/.test(rh), "别再只认 claude/codex 两张图标表");
assert(/ag\.style\.display=''/.test(rh), "有会话就显示（没收录的 agent 也不能空着）");

/* 状态说人话时也别写死 Claude/Codex：从 agent 键推 */
assert(!/isCx\?'Codex':'Claude'/.test(cmd), "顶栏 title 不许写死 Claude/Codex");

console.log("test_sess_header_agent: ok");
