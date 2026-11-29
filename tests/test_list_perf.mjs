#!/usr/bin/env node
/* 列表页性能（2026-11-29 用户：会话列表滑动有点卡，问「页面加载的东西是不是有点多」）。
   三条固定：①首屏不再同步拉 xterm.js（283KB，只有原样视图用）；
   ②屏外行不参与排版/绘制（content-visibility:auto）；
   ③胶囊不再用 backdrop-filter（安卓 WebView 上压着滚动内容做实时模糊，滑动就是它拖的）。
   跑法： node tests/test_list_perf.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(join(here, "..", "host", "static", "src", f), "utf8");
const html = src("page.html");
const core = src("js/01_core.js");
const view = src("js/02_view.js");

// ① xterm 懒加载
assert(!/<script src="\/static\/xterm\.js"><\/script>/.test(html), "首屏不许同步拉 xterm.js");
assert(/function xtLoad\(/.test(core), "要有 xtLoad()：第一次切原样视图时才加载 xterm.js");
assert(/xtLoad\(/.test(view), "setView('raw') 遇到 xterm 未加载要先去加载，而不是当成老内核");
assert(!/\/\* 这台手机的 xterm 起不来（老内核）：留在原样只会黑屏/.test(view.split("if(v==='raw'&&typeof Terminal==='undefined'){")[0] || ""));

// ② 屏外行跳过排版/绘制
assert(/\.srow\{[^}]*content-visibility:auto/.test(html), "列表行要 content-visibility:auto（53 行只画看得见的那些）");
assert(/\.srow\{[^}]*contain-intrinsic-size/.test(html), "要有 contain-intrinsic-size，避免滚动条忽长忽短");

// ③ 胶囊不要实时模糊
assert(!/backdrop-filter:blur/.test(html), "胶囊别再用 backdrop-filter（滚动时每帧模糊，安卓上最拖）");

console.log("test_list_perf: ok");
