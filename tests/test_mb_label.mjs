#!/usr/bin/env node
/* 模型钮（2026-11-28 用户：先是「太占横向宽度」，后是「要显示完整的模型名」）。
   两件事一起钉住：
   ① 钮不在药丸里（挪到输入框上方拉手带子右端），输入框宽度不再被名字吃掉；
   ② 显示的是模型全名，不再缩成 sonnet/opus 这种 family 段。
   跑法： node tests/test_mb_label.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const acc = readFileSync(join(here, "..", "host", "static", "src", "js", "07_account.js"), "utf8");
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");

// ② 全名：paintModelBtn 与切模型回写都直接写模型名，不许再缩写
assert(!/modelShort/.test(acc), "别再缩写了（用户要完整的模型名）");
assert(/n\.textContent=full\|\|'跟默认'/.test(acc), "paintModelBtn 要显示全名");
assert(/n\.textContent=d\.model/.test(acc), "切换模型后的回写也要写全名");

// ① 位置：modelBtn 在 #keys（拉手行）里，药丸里只有 ＋/输入/🎤/发送
const keysAt = html.indexOf('<div id="keys">');
assert(keysAt > 0, "找不到 #keys");
const keysBlock = html.slice(keysAt, html.indexOf('<span id="lhprobe"'));
assert(/<button id="modelBtn"/.test(keysBlock), "modelBtn 要在 #keys 里（拉手行）");
const pillBlock = html.slice(html.indexOf('<div id="barpill">'), html.indexOf('</div>', html.indexOf('<textarea id="txt"')));
assert(!/id="modelBtn"/.test(pillBlock), "药丸里不许再有 modelBtn");
assert(/#modelBtn\{[^}]*position:absolute;right:6px;top:0;height:18px/.test(html),
       "#modelBtn 要绝对定位在拉手带子右端");

// 全名宽度：常规 140px、窄屏 120px（超长才省略）
assert(/#mbName\{[^}]*max-width:140px/.test(html), "#mbName 常规最宽 140px");
const narrow = html.slice(html.indexOf("@media (max-width:420px)"));
assert(/#mbName\{max-width:120px/.test(narrow), "窄屏 #mbName 最宽 120px");

console.log("test_mb_label: ok");
