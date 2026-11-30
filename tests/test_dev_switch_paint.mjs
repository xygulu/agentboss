#!/usr/bin/env node
/* 切开发机要先画「正在切换」（2026-11-29 用户：切到 aliyun新加坡 非常慢，
   显示断网、直接黑屏，App 像死了）。
   切台是整页重新加载；跨机房/跨域链路上要十几秒，WebView 期间就是一块白/黑屏。
   规矩：devGoto 在跳之前必须先把覆盖层画出来，而且要写出目标机器名和「慢」的预期；
   拿不到中继地址（跳不出去）时要把覆盖层撤掉，别留一块假的加载屏。
   跑法： node tests/test_dev_switch_paint.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const acc = readFileSync(join(here, "..", "host", "static", "src", "js", "07_account.js"), "utf8");

const i = acc.indexOf("function devGoto(id){");
assert(i >= 0, "找不到 devGoto");
const end = acc.indexOf("\n}", i) + 2;
const body = acc.slice(i, end);

assert(/function devGoPaint\(/.test(acc), "要有画切换屏的函数");
assert(/devGoPaint\(/.test(body), "devGoto 要画切换屏");
const pi = body.indexOf("devGoPaint(");
const ni = body.indexOf("location=");
assert(pi >= 0 && ni > pi, "先画切换屏，再跳");
assert(/DEV\.list/.test(body), "要带上目标机器名，不能只说「正在切换」");
assert(/getElementById\('devGo'\)/.test(acc), "切换屏有自己的节点（可撤）");
assert(/还在连接/.test(acc), "慢链路上要更新提示，不能一直是一句话");
assert(/toast\('切台失败/.test(body) && body.indexOf("devGo") > -1,
       "跳不出去时要撤掉切换屏");

console.log("test_dev_switch_paint: ok");
