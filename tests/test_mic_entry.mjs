#!/usr/bin/env node
/* 麦克风入口（2026-11-27 用户）：工作台/会话列表/设置 撤掉右下角悬浮麦，
   麦跟着输入框走——搜索框、全文搜索各带一个按住说话键。
   跑法： node tests/test_mic_entry.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");
const ptt = readFileSync(join(here, "..", "host", "static", "src", "js", "08_ptt.js"), "utf8");

// 三个 deck 页（工作台/会话列表/设置）不再有悬浮麦：页面自绘的和壳注入的都收掉
assert(/body\.nohdr #cbptt\{display:none\}/.test(html), "deck 页要收起页面自绘悬浮麦 #cbptt");
assert(/body\.nohdr #cbshim_mic\{display:none!important\}/.test(html), "deck 页要收起壳注入的悬浮麦 #cbshim_mic");

// 麦跟着输入框走：data-ptt 指向目标输入框 id，按住说话时把焦点放进那个框
assert(ptt.includes("closest('[data-ptt]')"), "要按 data-ptt 分发按下事件");
assert(/getElementById\(b\.getAttribute\('data-ptt'\)\)[\s\S]{0,80}t\.focus\(\)/.test(ptt), "按下麦要先把焦点放进目标输入框");

// 需要输入的地方都带麦
/* 2026-11-29：列表底部「新建终端」卡撤掉（n_cwd/n_cmd 随之没了），麦只跟剩下的输入框走；
   搜索的麦只有顶栏那一颗（结果页的底部输入栏撤了） */
assert(!html.includes('data-ptt="n_cwd"'), "撤掉的卡里的麦不许回来");
assert(html.includes('data-ptt="ibQ"'), "列表顶搜索框要带麦");
assert(!cmd.includes('data-ptt="findQ"'), "结果页不再有第二个麦");
/* 2026-11-29 用户：搜索框的麦图标要跟会话页那颗一样（线图标，不是 emoji） */
assert(/data-ptt="ibQ"[\s\S]{0,400}<svg[^>]*viewBox="0 0 24 24"[\s\S]{0,200}<rect x="9" y="2.5"/.test(html),
  "顶栏搜索框的麦要用会话页同一颗线图标");

console.log("test_mic_entry: ok");
