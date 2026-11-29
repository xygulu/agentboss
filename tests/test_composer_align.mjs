#!/usr/bin/env node
/* composer 按钮纵向对齐（2026-11-27 需求 6）：一行一个高度档，align-items:center
   一条规则管全部，禁各自 margin-top。跑法： node tests/test_composer_align.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
const core = readFileSync(join(here, "..", "host", "static", "src", "js", "01_core.js"), "utf8");

assert(/#bar\{[^}]*align-items:center/.test(html), "#bar 要纵向居中");
assert(/#barpill\{[^}]*align-items:center/.test(html), "#barpill 要纵向居中");
assert(!/#bar(pill)?\{[^}]*align-items:flex-end/.test(html), "不许再靠底对齐");
// 窄屏一档 36：＋ / ✳ / 🎤 / 发送 / 输入框同一中线
const narrow = html.slice(html.indexOf("@media (max-width:420px)"));
assert(/#send\{width:36px;height:36px/.test(narrow), "窄屏发送键要 36 档");
assert(/#txt\{min-height:36px/.test(narrow), "窄屏输入框要 36 档");
assert(/#plusBtn\{flex:0 0 36px/.test(narrow), "窄屏 ＋ 要 36 档");
// 输入框长高跟着 CSS 档位，不要在 JS 里写死 44
assert(/parseFloat\(getComputedStyle\(t\)\.minHeight\)/.test(core), "fitTxt 的最小高度要读 CSS");
// 2026-11-28 用户：输入框和快捷拉手之间露出一条列表内容——#bar 顶部那段渐变几乎全透明，
// 药丸上方的内边距正好落在里面。拉手条是实心 #111，这里也必须实心，两段连成一块。
assert(/#bar\{[^}]*background:#0a0a0a/.test(html), "#bar 要实心，别再渐变透出内容");
// 2026-11-28 用户：模型名/切换钮被盖住、看不清——#bar::before 那 26px 渐变在 DOM 里
// 排在 #keys 之后（同 z-index 后来者盖前面），正好压在拉手行上。它想过渡的内容区
// 早已被实心拉手条挡严，整条删掉。
assert(!/#bar::before\{/.test(html), "#bar::before 渐变会把拉手行（模型钮）盖暗，删掉");

console.log("test_composer_align: ok");
