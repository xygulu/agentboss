#!/usr/bin/env node
/* 找会话（全文检索）的页面接线：工作台有入口，进去是输入框 + 结果，
   结果里点一下进那个会话；回车也能搜，空词不发请求。
   跑法： node tests/test_search_ui.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const js = (f) => readFileSync(join(here, "..", "host", "static", "src", "js", f), "utf8");
const cmd = js("05_cmd.js");
const settings = js("06_settings.js");

/* 入口 + 子页 */
const pageHtmlEarly = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
/* 2026-11-29 用户：搜索入口改成输入框样式的胶囊——左边输入框、右边 🎤 和搜索钮；
   原来那颗 🔍 开关和它摊开的浮层（#ibSearch）都撤掉 */
assert(!pageHtmlEarly.includes('id="ibSearch"'), "单独的搜索浮层撤掉（输入框常驻胶囊里）");
assert(!pageHtmlEarly.includes("data-ibsearch"), "旧的 🔍 开关撤掉");
const agsMd = pageHtmlEarly.match(/<div id="agSearch"[\s\S]*?<\/div>/);
assert(agsMd, "顶栏要有 #agSearch 胶囊");
assert(/<input id="ibQ"/.test(agsMd[0]), "胶囊左边是输入框");
assert(/<input id="ibQ"[\s\S]*data-ptt="ibQ"[\s\S]*data-ibgo/.test(agsMd[0]),
  "顺序：输入框 → 🎤 → 搜索钮");
assert(cmd.includes("function ibSearchGo"), "搜索钮和回车走同一个入口");
assert(cmd.includes("function agSearchClose"), "离开列表页/点别处要能收起");
/* 聚焦时要摊开成整行，不然 96px 的框没法打字；点别处收回去 */
assert(/classList\.add\('on'\)/.test(cmd), "聚焦时胶囊摊开（.on）");
assert(/!c\.contains\(e\.target\)[\s\S]{0,60}agSearchClose/.test(cmd), "点胶囊外面要收起");
assert(/id==='ibQ'[\s\S]{0,200}ibSearchGo/.test(settings), "输入框回车要直接搜");
/* 2026-11-21 用户：输入框直接放列表顶上，不用先点进子页再输入 */
assert(cmd.includes("IB_VW==='find'"), "找会话是列表顶的子页");
/* 子页在 #ibPane 里，而 #ibPane 现在是列表页顶上的一块：进子页要把分段/列表先藏起来，
   否则搜索框底下还摊着整张会话列表（2026-11-29 实测）。 */
assert(/IB_VW==='find'[\s\S]{0,400}classList\.toggle\('findon'/.test(cmd), "进找会话子页要藏起列表页别的块");
assert(/classList\.toggle\('findon'/.test(cmd), "子页进出用 body 类切换（inline 显隐会被 devSync 改回去）");
const pageHtml = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
assert(/body\.findon #pgList #listSeg,body\.findon #pgList #list,[\s\S]{0,120}display:none!important/.test(pageHtml),
       "findon 时 #listSeg/#list/新建终端卡都要藏（!important 压过 inline）");
/* 2026-11-29 用户：结果页只留顶上那颗——底下的输入框 + 搜索钮 + 麦都撤掉 */
assert(!cmd.includes("data-findgo"), "结果页不再有第二个搜索按钮");
assert(!cmd.includes('id="findBar"'), "结果页不再有底部输入栏");
assert(!cmd.includes('data-ptt="findQ"'), "结果页不再有第二个麦");
assert(cmd.includes("data-findsid="), "结果行要带会话 id");
assert(cmd.includes('/api/search?q='), "搜索走 /api/search");
assert(settings.includes("closest('[data-ibgo]')"), "点搜索钮要搜");
assert(settings.includes("closest('[data-findsid]')"), "点结果要进会话");
assert(/id===\s*'ibQ'/.test(cmd), "findRun 从顶上那颗输入框取词");

/* 结果高亮：先转义再包 <mark>，关键词含 HTML 也不能把标记带进来 */
const core = js("01_core.js");
const hlSrc = core.match(/function hlq\(s,q\)\{[\s\S]*?\n\}/);
assert(hlSrc, "找不到 hlq()");
const hlqF = new Function("escHtml",
  hlSrc[0] + "; return hlq;")(
  (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"));
assert(hlqF("把登录页改成蓝色", "登录页").includes('<mark class="hl">登录页</mark>'),
  "命中的词要包 mark");
assert(!hlqF("<b>登录页", "登录页").includes("<b>"), "片段里的标签要先转义");
assert(!hlqF("登录页", "<i>").includes("<i>"), "关键词本身也要转义");
assert.equal(hlqF("什么也没有", "登录页"), "什么也没有", "没命中就原样");
assert(cmd.includes("hlq("), "结果片段要过高亮");

/* 别的机器上的命中：标机器名，点了走换台（本机没有那个会话） */
assert(cmd.includes("data-remote-dev="), "远程结果要带机器 id");
assert(cmd.includes("🖥 "), "远程结果要标机器名");
assert(/devGoto\(it\.dev\)/.test(settings), "远程行和台账共用换台路径（hubAct 的 remote 分支）");

/* 焦点还在工作台搜索框时左右滑到别的页：台账几秒重画一次会把焦点 focus 回来，
   页面就被拽回工作台（2026-11-21 用户）。滑走就收焦点，重画也只在框还在屏上时回填。 */
const visSrc = cmd.match(/function cbInputOnScreen\(el\)\{[\s\S]*?\n\}/);
assert(visSrc, "要能判断输入框还在不在屏幕上");
const vis = new Function("window", visSrc[0] + "; return cbInputOnScreen;")({ innerWidth: 400 });
assert.equal(vis({ getBoundingClientRect: () => ({ width: 100, height: 30, left: 10, right: 110 }) }),
  true, "在屏上的输入框");
assert.equal(vis({ getBoundingClientRect: () => ({ width: 100, height: 30, left: -390, right: -290 }) }),
  false, "滑到会话页后它在左边屏外，不该再回填焦点");
assert.equal(vis({ getBoundingClientRect: () => ({ width: 0, height: 0, left: 10, right: 10 }) }),
  false, "被藏起来的框");
assert.equal(vis(null), false, "没有元素");
assert(/const qFocus=[^;]*cbInputOnScreen\(/.test(cmd), "重画回填焦点前要看框还在不在屏上");
assert(/function blurOffscreenInput\(/.test(cmd), "滑走时要能收掉焦点");
assert(/blurOffscreenInput\(\)/.test(core), "翻页（goPage）时要收掉屏外输入框的焦点");

/* 骨架只建一次（返回列表 + 结果区）；消息行留着，重画只碰它和结果区 */
assert(/getElementById\('findRes'\)\)\{/.test(cmd), "骨架只建一次，别每次重画都换掉结果区");

/* 真跑一遍 findRun：带空格的关键词 -> 编码后请求；空词 -> 不发；
   重画只碰消息行和结果区（整块重画会丢焦点、键盘跟着收） */
const src = cmd.match(/async function findRun\(\)\{[\s\S]*?\n\}/);
assert(src, "找不到 findRun()");
const mk = () => new Function(
  "document", "xj", "findRender",
  "var FIND_Q='',FIND_ITEMS=[],FIND_AT=0,IB_VW='find';" + src[0] +
  "; return {findRun, st:()=>({FIND_Q,FIND_ITEMS,FIND_AT})};");

const calls = [];
const renders = [];
const el = { value: "  登录页 " };
const run = (value, items) => {
  el.value = value;
  return mk()(
    { getElementById: (id) => (id === "ibQ" ? el : null) },
    async (url) => { calls.push(url); return { json: { items } }; },
    () => renders.push(1));
};

let env = run("  登录页 ", [{ sid: "S1", title: "改样式", snips: ["把登录页改成蓝色"] }]);
await env.findRun();
assert.equal(calls.length, 1);
assert.equal(calls[0], "/api/search?q=" + encodeURIComponent("登录页"), "关键词要去空格并编码");
assert.deepEqual(env.st().FIND_ITEMS.map((x) => x.sid), ["S1"], "结果要留下");
assert(env.st().FIND_AT > 0, "问过了才显示「没找到」而不是「还没搜」");
assert(renders.length === 2, "搜索前后各画一次结果区（不重建输入框）");

env = run("   ", []);
await env.findRun();
assert.equal(calls.length, 1, "空词不该发请求");

console.log("search ui ok");
