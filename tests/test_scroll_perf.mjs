#!/usr/bin/env node
/* 三页并排之后整页滑动变卡（2026-11-28 用户）。这里钉住四条「别在滚动时干重活」
   的做法，别再退回原样：
   ① deck 不再 mandatory 吸附（早就不横滑了，吸附会让纵向滚动跟着算吸附点）；
   ② 只有当前那一格参与渲染（content-visibility，盒子还在，摆位不受影响）；
   ③ 会话层盖着时底下三格全不画；
   ④ 滚动中不量尺寸（repairUI 每 700ms 强制布局）、不拉数据重画（liveflowPoll）。
   跑法： node tests/test_scroll_perf.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
const core = readFileSync(join(here, "..", "host", "static", "src", "js", "01_core.js"), "utf8");
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");
const view = readFileSync(join(here, "..", "host", "static", "src", "js", "02_view.js"), "utf8");

// ① 不吸附
assert(/#deck\{[^}]*scroll-snap-type:none/.test(html), "deck 不要 mandatory 吸附");
assert(!/#deck\{[^}]*scroll-snap-type:x mandatory/.test(html), "旧的横向吸附要撤掉");

// ② 只画当前格
const dp = core.slice(core.indexOf("function deckPaint(){"), core.indexOf("function goPage("));
assert(dp.includes("contentVisibility"), "deckPaint 要按当前页设 content-visibility");
assert(dp.includes("!SESS_ON&&i===pageIdx"), "会话层盖着时一格都不画");
assert(dp.includes("kids[i].id==='pgList'"), "列表那格例外：右滑回列表要现成能画（别在松手时重排整页）");
assert(/pageLog\(fromPg,pageIdx,opt\);\n\s*(?=[\s\S]*?deckPaint)/.test(core) || core.includes("deckPaint();\n  pageRemember(pageIdx);"),
       "goPage 切页后要调 deckPaint");

// ③ 会话层开/关都同步
const open = cmd.slice(cmd.indexOf("function openSess(){"), cmd.indexOf("function sessClose(){"));
const close = cmd.slice(cmd.indexOf("function sessClose(){"), cmd.indexOf("function sessClose(){") + 400);
assert(open.includes("deckPaint()"), "开会话层要把 deck 三格收起来");
assert(close.includes("deckPaint()"), "关会话层要把当前格画回来");

// ④ 滚动中不干重活
assert(core.includes("function scrollingNow(ms)"), "要有「刚滚过」的判断");
assert(core.includes("{capture:true,passive:true}") && core.includes("LASTSCROLL"), "滚动时间戳要真的更新");
assert(core.includes("scrollingNow(500)||!deck.clientWidth"), "repairUI 滚动中不量尺寸");
assert(view.includes("scrollingNow(600)"), "liveflowPoll 滚动中先跳过这一拍");

// ⑤ 右滑回列表：拖多远算数、没拖够要滑回原页
const mv = cmd.slice(cmd.indexOf("const dw=deckSlotW()||w;"), cmd.indexOf("const dw=deckSlotW()||w;") + 900);
assert(mv.includes("moved=dx"), "toList 分支要记位移，否则慢拖一整屏松手还弹回去");
assert(cmd.includes("deck.scrollTo({left:pageSlot(pageIdx)*dw,behavior:'smooth'})"),
       "没拖够要滑回原页（否则从工作台进的会话轻拖一下就被关掉）");

console.log("test_scroll_perf: ok");
