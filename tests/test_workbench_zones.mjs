#!/usr/bin/env node
/* 工作台页撤掉、并进会话列表（2026-11-29 用户：「单独的工作台页面就不需要了」，
   问「提醒区/搜索/派单放哪」选的是「并进会话列表」）。
   钉住：deck 只剩两页；提醒区/搜索/派单在列表顶上；等你/在跑两段与「看全部会话」删干净。
   跑法： node tests/test_workbench_zones.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const js = (f) => readFileSync(join(here, "..", "host", "static", "src", "js", f), "utf8");
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
const cmd = js("05_cmd.js");
const voice = js("03_voice.js");
const set = js("06_settings.js");
const acc = js("07_account.js");

// 结构：#pgHome 撤掉，#ibPane 落到 #pgList 里、分段条（#listSeg）上方
assert(!html.includes('id="pgHome"'), "独立工作台页应已撤掉");
const list = html.indexOf('id="pgList"');
const pane = html.indexOf('id="ibPane"');
const seg  = html.indexOf('id="listSeg"');
const agrow= html.indexOf('id="agRow"');
assert(list >= 0 && pane > list, "#ibPane 要落在会话列表页里");
/* 2026-11-29 用户：分段条（全部/要你出手/在跑）占原来「7天 500」那行——提醒区下面、列表上面 */
assert(seg > pane && seg < html.indexOf('id="list"', seg), "分段条要顶替「7天」那一行：提醒区下方、列表上方");
const firstSec = html.indexOf('<section class="pg"', html.indexOf('<div id="track">'));
assert(html.startsWith('<section class="pg" id="pgList">', firstSec),
       "deck 第一页就是会话列表（工作台页撤掉）");
assert(!html.includes('id="bindCard"'), "工作台独有的「绑定开发机」卡跟着撤掉");
assert(!html.includes('id="agRowH"'), "工作台独有的一行（agRowH）跟着撤掉");

// 工作台独有内容：等你/在跑两段、「看全部会话」全删（列表已有分段）
assert(!cmd.includes("function homeRows"), "工作台的等你/在跑选行逻辑要删");
assert(!cmd.includes("等你<b>") && !cmd.includes("在跑<b>"), "等你/在跑两段删掉（列表有分段）");
assert(!cmd.includes("data-goall"), "「看全部会话」删掉（列表就是全部）");
assert(!cmd.includes("data-ibneed"), "等你区展开/收起删掉");

// 并进来的三样东西：搜索框 / 派单 / 提醒区（默认折叠成一行）
assert(/id="agSearch"[\s\S]{0,600}id="ibQ"/.test(html) && html.includes("data-ibgo"), "搜索留在列表顶（输入胶囊：框 + 🎤 + 搜索钮）");
assert(!cmd.includes("data-ibnew"), "列表顶不要再有派单入口");
assert(cmd.includes("wbNhHtml()"), "缺提醒区渲染");
assert(voice.includes("if(!NH_OPEN) return h;"), "提醒区默认收起成一行，别把列表挤下去");
assert(set.includes("[data-nhtog]"), "提醒区的展开/收起要有点击分支");
assert(voice.includes('id="ibNhs"'), "提醒区要有可以跳转的锚点");

// 提醒历史还是并在这里，不是独立子页
assert(!html.includes('id="nhPage"'), "nhPage 子页已经撤掉");
assert(!/nhPage/.test(voice.replace(/\/\*[\s\S]*?\*\//g, "")), "03_voice 不该再操作 nhPage");
assert(voice.includes("goPage(0)"), "nhOpen 要跳到列表页提醒区");
assert(/NH_OPEN=1/.test(voice), "nhOpen 要展开提醒区（否则跳过去只看见一行）");

// 旧入口全部改跳列表顶部提醒区
assert(html.includes("nhOpen(SID)"), "更多面板「提醒历史」要跳提醒区");
assert(!html.slice(html.indexOf('id="devBar"'), html.indexOf('id="ibPane"')).includes("nhOpen"),
  "顶上那行不再放提醒历史（2026-11-28 用户：不收在这）");
assert(acc.includes("nhOpen("), "会话详情「查看」要跳提醒区");

// 只看一个会话的过滤 + 产出物/健康还留在页面上
/* 2026-11-29 用户：把「7天 500」那行换成分段筛选；健康数字收进「提醒」那行的 title */
assert(!cmd.includes("nhHpHtml"), "健康小字那行撤掉了");
assert(/title="'\+esc\(hp\.n\?nhHpText\(hp\)/.test(voice), "健康数字挂在提醒区头的 title 上");
/* 2026-11-29 用户：提醒下面那块产出物不要了（安卓上会冒出来、iOS 没有；会话行 📎 照旧） */
assert(!cmd.includes("ibArtsHtml"), "列表顶的产出物收件箱要撤掉");
assert(cmd.includes("data-arts="), "会话行里的 📎 产出物入口留着");

/* 2026-11-29 用户：列表底部的「新建终端」卡去掉——顶上 ＋ 建会话，PTY 走「终端」子页「＋ 新开」 */
assert(!html.includes('id="newTermCard"'), "列表底部的「新建终端」卡要撤掉");
assert(!html.includes('id="n_cwd"'), "卡里的工作目录/命令输入框跟着撤");
assert(html.includes('id="dirs"'), "目录数据表要留着（新建会话选目录用）");
assert(html.indexOf('id="termMacBtn2"') > html.indexOf('id="termPage"'), "电脑终端入口挪进终端子页");
assert(!acc.includes("function termCreate"), "termCreate 随卡一起删");

/* 2026-11-29 用户：顶栏（开发机/agent 筛选/🔍）也跟底栏一样改成浮层，不占版面行 */
assert(/#agRow\{[^}]*position:fixed/.test(html), "#agRow 要浮起来（fixed）");
/* 2026-11-29 用户：顶栏也照会话页 #hcap 的胶囊样式 */
assert(/#agRow\{[^}]*background:var\(--capbg\)/.test(html), "顶栏胶囊底色照 #hcap（共用 --capbg）");
assert(/#agRow\{[^}]*border-radius:22px/.test(html), "顶栏胶囊圆角照 #hcap：22px");
assert(/body\.nohdr #deck #pgList \.pgin\{[^}]*padding-top:calc\(\d+px \+ env\(safe-area-inset-top/.test(html),
       "列表顶上留出浮层高度，并且跟着安全区一起让（刘海机上提醒区不被压）");
assert(/#agRow\{[^}]*pointer-events:none/.test(html) && /#agRow>\*\{[^}]*pointer-events:auto/.test(html),
       "浮层透明区不吃点击，按钮照常可点");

/* 2026-11-29 用户：顶栏图标样式跟底栏统一——无底无边的线图标，尺寸/颜色同一套 */
assert(/\.tbtn\{[^}]*background:none/.test(html), "顶栏图标按钮不要底色");
assert(/\.tbtn\{[^}]*border:0/.test(html), "顶栏图标按钮不要边框");
assert(/\.tbtn svg\{[^}]*width:23px/.test(html), "顶栏图标 23px，跟底栏一致");
assert(/class="tbtn"[^>]*data-ibgo|data-ibgo[^>]*class="tbtn"/.test(html), "搜索钮用统一的图标按钮样式");
/* 2026-11-29 用户：搜索整颗胶囊改成输入框样式——左框、右 🎤 + 搜索钮 */
assert(/#agSearch\{[^}]*background:var\(--capbg\)/.test(html), "搜索胶囊同底色");
assert(!/id="agRow"[\s\S]{0,400}data-ibgo/.test(html), "搜索钮不在 #agRow 里");
assert(/id="agSearch"[\s\S]{0,600}data-ibgo/.test(html), "搜索钮在 #agSearch 胶囊里");
assert(/#agSearch #ibQ\{[^}]*border:1px solid/.test(html), "胶囊里的输入框要有输入框的边框");
/* 2026-11-29 用户：不聚焦也要撑满——左缘永远贴着开发机/agent 胶囊的右缘，输入框 flex 吃掉余量 */
assert(/function agSearchFit\(\)\{[\s\S]{0,400}getElementById\('agRow'\)[\s\S]{0,300}style\.left=/.test(cmd),
  "胶囊左缘按 #agRow 的右缘算（保留开发机/agent 按钮，输入框向右撑满）");
assert(/ResizeObserver[\s\S]{0,120}agSearchFit/.test(cmd), "开发机/agent 文案变宽了要跟着重算");
assert(/#agSearch #ibQ\{[^}]*flex:1 1 auto/.test(html), "输入框吃掉胶囊剩下的宽度");
assert(!/#agSearch #ibQ\{[^}]*width:96px/.test(html), "输入框不再写死 96px");
assert(/function agSearchOpen\(\)\{[\s\S]{0,300}agSearchFit\(\)/.test(cmd), "聚焦只是补算一次位置");
assert(html.includes('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"'), "🔍 改线图标（emoji 没法跟底栏同色）");

console.log("test_workbench_zones: ok");

/* 2026-11-29 用户：开发机图标贴着胶囊边（甚至出到屏幕外）——浮层里的 dbtn 不能再吃
   老 header 那套 margin-left:-10px，胶囊也就跟着窄了一截 */
assert(/#agRow \.devbar \.dbtn\{margin-left:0\}/.test(html), "胶囊里的开发机钮要取消负边距");
