#!/usr/bin/env node
/* 工作台顶上那一行（2026-11-28 用户，三轮纠偏后的定稿）：
   「要跟底部的三个按钮一样……开发机的选择以及增加，是点了之后才出来的一个菜单。
    提醒历史不要放在这个里面，然后设置的按钮就去掉，因为底下已经有了。」
   钉住四件事：
   ① 顶上只剩一颗图标钮，尺寸/颜色跟 #pgtabs button 同一套（23px、#838383、无底无框）；
   ② 没了吗：下拉、＋、✎、🕘、⚙ 都不许再出现在这行；
   ③ 选台 + 接入都在点开的菜单里（#devSheet），行点一下走 devGoto；
   ④ 换台逻辑还是一条路（devGoto），编辑取当前台不再依赖下拉。
   跑法： node tests/test_devbar_flat.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
const acc = readFileSync(join(here, "..", "host", "static", "src", "js", "07_account.js"), "utf8");
const barStart = html.indexOf('<div class="devbar"');
const barBlock = html.slice(barStart, html.indexOf("</div>", barStart));

// ① 一颗图标钮，和底栏同一套
assert((barBlock.match(/<button/g) || []).length === 1, "顶上只能有一颗图标钮");
assert(barBlock.includes('onclick="devMenuOpen()"'), "这颗钮点开开发机菜单");
assert((barBlock.match(/<svg /g) || []).length === 1, "图标是 SVG");
assert(/\.devbar \.dbtn svg\{[^}]*width:23px/.test(html), "图标 23px（和 #pgtabs 一样）");
assert(/\.devbar \.dbtn\{[^}]*color:#838383/.test(html), "颜色 #838383（和 #pgtabs 一样）");
assert(/\.devbar \.dbtn\{[^}]*border:0;background:none/.test(html), "无底无框");

// ② 旧东西全都不在了
assert(!html.includes("devsel") && !html.includes("devbtn"), "下拉/自绘方钮都撤了");
assert(!barBlock.includes("nhOpen"), "提醒历史不放在这行");
assert(!barBlock.includes("openSettings"), "设置不放在这行（底下已有）");
assert(!barBlock.includes("devPairOpen"), "接入收进菜单，不单独占一颗钮");
assert(!acc.includes("devSwitch"), "下拉切台那套函数跟着删了");

// ③ 菜单：一行一台，点一下切台
assert(html.includes('id="devSheetList"'), "菜单要有个列表容器");
assert(html.includes('id="devSheet" onclick="if(event.target===this)devMenuClose()"'), "菜单是弹层");
assert(acc.includes("devMenuOpen();") || acc.includes("function devMenuOpen()"), "要有打开菜单的函数");
assert(acc.includes("devMenuClose();devGoto("), "点菜单里的另一台 = 切台");
assert(acc.includes('devMenuClose();devPairOpen()') || html.includes("devMenuClose();devPairOpen()"),
       "菜单里能去接入新开发机");
assert(html.includes("devMenuClose();devEditOpen()"), "菜单里能改名/删除");
assert(acc.includes("class=\"empty\">") && acc.includes("'还没有开发机'"), "一台都没有时要说明白");

// ④ 只有会话列表页这一颗（2026-11-29 工作台页撤掉）
assert((html.match(/<div class="devbar"/g) || []).length === 1, "会话列表页顶上这一颗");
assert(acc.includes("querySelectorAll('.devbar')"), "开/收要按 class 一起处理");
assert(!html.includes('id="devBar"') && !acc.includes("getElementById('devBar')"), "旧的单 id 撤了");

// ⑤ 换台一条路；编辑不再依赖下拉
assert(/function devGoto\(id\)\{/.test(acc), "切台还是 devGoto");
assert(/var id=curDev\(\);\s*\n\s*if\(!id\)\{ show\('先选一台开发机'\)/.test(acc),
       "改名/删除取当前台用 curDev()，不读下拉");
assert(!acc.includes("devSel"), "代码里不该再引用 devSel");
assert(!acc.includes("devAddBtn"), "devAddBtn 已经没有了");

console.log("test_devbar_flat: ok");
