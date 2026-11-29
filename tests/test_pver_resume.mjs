#!/usr/bin/env node
/* iOS 页面自更新（2026-11-27 用户：iOS 上的页面怎么还没有变）。
   日志实锤：iPhone 15:24 之后再没打过 /api/page_ver，安卓三台每次部署都在报旧页面。
   iOS 壳把 WKWebView 挂起再恢复时，visibilitychange 和 60 秒轮询都可能不落下，
   所以回前台那条路（onWake）也必须查一次版本。
   跑法： node tests/test_pver_resume.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const net = readFileSync(join(here, "..", "host", "static", "src", "js", "04_net.js"), "utf8");

const wake = net.match(/function onWake\(\)\{[\s\S]*?\n\}/);
assert(wake, "找不到 onWake()");
assert(wake[0].includes("pverCheck()"),
  "回前台（onWake）要查一次页面版本：iOS 挂起恢复时 visibilitychange/60s 轮询会漏");

// 壳报回前台也走 onWake：__cbVisible(true) 那条路必须汇到同一个检查
assert(/window\.__cbVisible=function[\s\S]{0,1200}?onWake\(\)/.test(net),
  "__cbVisible(true) 要继续走 onWake（版本检查随之生效）");

console.log("test_pver_resume: ok");
