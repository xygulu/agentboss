#!/usr/bin/env node
/* 模型切换双入口（2026-11-27 需求 4）：
   会话页顶部「路由」= agent 级（magpie 路由页，含供应商 ›）；输入框 ✳ = 本会话；
   列表页模型卡撤掉，cc-switch 供应商并入路由页。
   跑法： node tests/test_model_entries.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const js = (f) => readFileSync(join(here, "..", "host", "static", "src", "js", f), "utf8");
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
const server = readFileSync(join(here, "..", "host", "server.py"), "utf8");
const acc = js("07_account.js");
const cmd = js("05_cmd.js");

// ✳ = 本会话：钮在 composer 里，带 mbName 显示当前模型名
assert(html.includes('id="mbName"'), "✳ 钮要有模型名（#mbName，之前是空转的死 id）");
assert(/id="modelBtn"[^>]*openSModel/.test(html), "✳ 钮要开本会话模型面板（openSModel）");
assert(acc.includes("function paintModelBtn()"), "paintModelBtn 不能删");
assert(cmd.includes("paintModelBtn()"), "换会话后要重画 ✳ 钮");

// 路由 = agent 级：入口在功能排
assert(html.includes("routerOpen()"), "会话页顶部要留「🔀 路由」入口");
assert(cmd.includes("/api/model_router/ui"), "路由入口打开 magpie 路由页");

// 供应商并入路由页：每个 agent 卡里「供应商 ›」→ 宿主 #msheet
assert(server.includes("供应商 ›"), "路由页 agent 卡要加「供应商 ›」行");
assert(server.includes("cb-prov:"), "「供应商 ›」要通知宿主页面");
assert(acc.includes("cb-prov:"), "宿主页面要接「供应商 ›」并开 #msheet");
assert(acc.includes("async function openModel(ag)"), "openModel 要能按 agent 打开");

// 列表页模型卡撤掉（「模型切换都放到会话里」）
assert(!html.includes('id="modelCard"'), "列表页模型卡应已撤掉");
assert(!js("05_cmd.js").includes("refreshModelCard"), "refreshModelCard 是模型卡的死代码，应已删");
assert(!js("06_settings.js").includes("modelCard"), "设置同步里不该再找 #modelCard");

// agent 筛选收成一个按钮（2026-11-29 用户）：和开发机钮、＋ 排同一行，点开菜单再选
assert(html.includes('agfilter" onclick="agFilterOpen()'), "agent 筛选是一个按钮入口");
assert(/<div id="agRow">[\s\S]{0,600}class="devbar"/.test(html), "开发机钮和筛选/＋ 在同一行");
assert(acc.includes("querySelectorAll('.agbar')") && acc.includes("querySelectorAll('.agfilter')"),
       "那套按钮显示/文案要跟着变");
assert(acc.includes("data-agf"), "筛选按钮点开的是 agent 菜单");
assert(acc.includes("function agFilterPaint()"), "按钮文字要跟着当前筛选项变");
assert(!html.includes('id="agTabs"'), "平铺那排 chips 撤掉");
assert(cmd.includes("if(k) return '<span class=\"sic chip c-'"), "没品牌标的 agent 用首字母徽章，别标成 WEB（电脑终端）");

// chips 只做筛选（2026-11-27 需求 3）：不决定新建默认 agent / 不替人填命令 / 不动左右滑序列
const cmdjs=js("05_cmd.js");
assert(!/const live=\(lastExt\|\|\[\]\)\.filter\([^;]*CUR_AG/.test(cmdjs), "左右滑序列（OPEN）要全量，不受 chips 影响");
assert(!js("07_account.js").includes("cmd.value=AGB_CMD"), "chips 不该再自动填命令");

console.log("test_model_entries: ok");
