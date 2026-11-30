#!/usr/bin/env node
/* 会话行密度（2026-11-29 用户：列表页每条占的纵向空间太多）。
   行内边距收到 7px、标题 15px/行高 1.3、副行行高 1.3；
   「通过/打回」并进右侧按钮列（不再另起一整行）、压成 32px 小钮。
   跑法： node tests/test_list_density.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");

assert(/\.srow\{[^}]*padding:7px 2px/.test(html), "行内边距要收到 7px（原 13px）");
/* 2026-11-29 用户：每条会话不超过两行——标题一行 + 状态一行 */
assert(/\.sname\{[^}]*line-height:1\.3;[^}]*max-height:1\.3em/.test(html), "标题只占一行（连副行共两行）");
assert(/\.smeta\{[^}]*line-height:1\.3/.test(html), "副行行高 1.3");
assert(cmd.includes('style="font-size:15px;font-weight:600"'), "标题 16px → 15px");

// 2026-11-29 用户：验收按钮撤了（模型看老板消息判），行里不该再有它
const row = cmd.slice(cmd.indexOf("function hubRowHtml"), cmd.indexOf("function fmtLedgerDur"));
assert(!row.includes("ledgerActions"), "办结行不再渲染验收按钮");

/* 提醒健康那行（2026-11-29 用户：换成 全部/要你出手/在跑 的筛选）：
   小字健康栏整个撤掉，那行位置给分段条，数字收进「提醒」区头的 title。 */
assert(!/\.nhHp\{/.test(html), "健康小字栏撤掉（这行换成分段筛选）");
const seg = html.indexOf('id="listSeg"');
assert(seg > html.indexOf('id="ibPane"') && seg < html.indexOf('id="list"', seg), "分段条就摆在原来那行的位置");

console.log("test_list_density: ok");
