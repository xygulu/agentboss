#!/usr/bin/env node
/* 底部两钮切换（2026-11-29 用户：工作台页撤掉，底栏只剩 会话/设置）。
   跑法： node tests/test_bottom_tabs.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
const core = readFileSync(join(here, "..", "host", "static", "src", "js", "01_core.js"), "utf8");
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");

// 两个按钮，点了走 goPage
assert(html.includes('id="pgtabs"'), "缺底部两钮");
assert(html.includes('onclick="goPage(0)"'), "「会话」钮要切到第 0 格（瞬移，别走平滑动画）");
assert(html.includes('onclick="goPage(1)"'), "「设置」钮要切到第 1 格");
assert(!html.includes('onclick="goPage(2)"'), "工作台撤掉后没有第 2 格");
assert(!html.includes('title="工作台"'), "工作台钮要撤掉");
assert(/Math\.max\(0,Math\.min\(1,i\)\)/.test(core), "goPage 只能翻到第 1 格");

// 不再横滑：deck 关掉横向滚动
assert(!/#deck\{[^}]*overflow-x:auto/.test(html), "#deck 不该再可横向滑动");
assert(/#deck\{[^}]*overflow-x:hidden/.test(html), "#deck 要关掉横向滚动");

// 旧圆点撤掉
assert(!html.includes('id="dots"'), "旧页码点应已撤掉");
assert(!cmd.includes('getElementById(\'dots\')'), "openDots 不该再操作圆点");

// 图标钮（2026-11-27 用户：跟 T3 一样用图标，不要文字）：两个钮各一个 svg，钮里没有文字
const tabsAt = html.indexOf('id="pgtabs"');
let tabsEnd = tabsAt, _n = 0;
while (tabsEnd !== -1 && _n < 2) { tabsEnd = html.indexOf('</button>', tabsEnd) + 9; _n++; }
const tabs = html.slice(tabsAt, tabsEnd);
assert((tabs.match(/<svg /g)||[]).length===2, "底部两个钮都要有图标");
assert(!/>\s*(工作台|会话|设置)\s*</.test(tabs), "钮里不要文字，名称放 title/aria-label");
assert(/id="pgBrand"[^>]*><img src="__BRANDICON__"/.test(html), "品牌图标要挪到底栏");
assert(/#pgtabs button\{[^}]*outline:0/.test(html), "点完钮别留聚焦边框");
assert(/button,a,\[onclick\]\{[^}]*outline:0/.test(html), "返回/品牌图标等点按控件都不留聚焦边框");
assert(html.includes('id="pgBrand"'), "底栏要有品牌图标位");
assert(tabs.includes('title="会话"') && tabs.includes('title="设置"'), "每个图标钮要有 title");

// 会话页开着时两钮收起（底让给输入框）
assert(cmd.includes("tb.classList.toggle('on',!SESS_ON)"), "会话层开着要收起两钮");
/* 2026-11-29 用户：底栏浮成胶囊后 deck 不能再让出 52px——那正是列表底下挡住的黑色底带 */
assert(/--tbh'\s*,\s*'0px'/.test(cmd), "deck 铺到屏幕底，不再给底栏让高度");
assert(!/calc\(52px \+ var\(--sab/.test(cmd), "底栏让高度那条要删掉");

// 会话层上沿跟 header 走（2026-11-27 用户：会话页里怎么冒出列表页的 agent 标签）：
// 写死 104 会在 header(55)~104 之间露出列表页的 chips 行
assert(/#sessPage\{top:var\(--hdrh/.test(html), "会话层上沿要跟 --hdrh，别写死 104px");

// 会话列表页无顶栏（2026-11-27 用户：顶部标题那一行内容都去掉）
assert(/body\.nohdr header\{display:none\}/.test(html), "deck 页都要收起顶栏整行");
assert(/body\.nohdr #deck \.pgin\{padding-top/.test(html), "顶栏收起后要自己让开刘海");
assert(cmd.includes("nohdr")&&cmd.includes("const nohdr=!SESS_ON"), "deck 页 body 类由 openDots 跟 SESS_ON 同步");

/* 2026-11-29 用户：底部「会话/设置」浮成胶囊（要保留），列表不再被底下一条黑带占死——
   胶囊半透明，最后几行可以滚到它下面 */
assert(/#pgtabs\{[^}]*border-radius/.test(html), "胶囊要留着（圆角）");
assert(/#pgtabs\{[^}]*left:50%[^}]*transform:translateX\(-50%\)/.test(html), "底栏要变成居中浮层（不再整条贴底）");
/* 2026-11-29 用户：底部胶囊跟会话页顶上的 #hcap 同一套样式（rgba(255,255,255,.07) + 22px 圆角） */
assert(/#pgtabs\{[^}]*background:var\(--capbg\)/.test(html), "胶囊底色照 #hcap（共用 --capbg）");
assert(/#pgtabs\{[^}]*border-radius:22px/.test(html), "胶囊圆角照 #hcap：22px");
assert(/#pgList \.pgin\{[^}]*padding-bottom:14px/.test(html), "列表底部不再留一条黑带");
assert(!/#pgtabs\{[^}]*border-top:1px/.test(html), "不再有整条顶边的死横线");

console.log("test_bottom_tabs: ok");

/* 2026-11-29 用户：列表滑动时胶囊里的字看不清——原来 .07 白太透。改成够实的深色底 */
assert(/:root\{[^}]*--capbg:rgba\(17,17,17,\.94\)/.test(html), "胶囊底色要够实（rgba(17,17,17,.94)）");
assert(/#hcap\{[^}]*background:var\(--capbg\)/.test(html), "#hcap 也走 --capbg（样式仍同一套）");
/* 2026-11-29 用户：列表滑动卡——模糊压在滚动内容上每帧重算，去掉（见 test_list_perf） */
assert(!/backdrop-filter:blur/.test(html), "胶囊不再上毛玻璃");

/* 2026-11-29 用户：新建会话改成胶囊放底部胶囊右侧，只在会话列表页显示
   （分段行里那个 ＋ 撤掉） */
assert(/#newSessCap\{position:fixed;right:8px/.test(html), "新建会话胶囊贴右下，跟底部胶囊同一排");
assert(/#newSessCap\{[^}]*background:var\(--capbg\)/.test(html), "新建会话胶囊用同一套 --capbg 样式");
assert(/#newSessCap\.on\{display:flex\}/.test(html), "默认不显示，openDots 按页切 .on");
assert(/id="newSessCap"[\s\S]{0,600}newSessPick\(\)/.test(html), "胶囊里的钮仍走 newSessPick");
assert(!html.slice(html.indexOf('id="listRow"'), html.indexOf('id="listRow"')+140).includes("newSessPick"),
  "分段行里的 ＋ 撤掉（newSessCard 是空 agent 的入口卡，不算）");
assert(/tb\.classList\.toggle\('on',!SESS_ON\)[\s\S]{0,400}newSessCap/.test(cmd), "openDots 里要一起切新建会话胶囊");
