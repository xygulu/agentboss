#!/usr/bin/env node
/* 从底栏点「设置」进来，各张卡要刷一遍（2026-11-28 用户：设置里客户端版本不显示）。
   以前只有顶上齿轮那条 openSettings() 会调 vsVerRefresh/hsShowCached/vsNetRefresh，
   底栏走的是 goPage，什么都不刷 → 「客户端」那行一直是 display:none。
   钉住三件事：
   ① goPage 落到第 1 页（设置）时调 setRefresh；
   ② setRefresh 里包含客户端版本 / 服务版本 / 网络三块；
   ③ openSettings 不再自己刷（统一走 goPage，避免两条路各刷一遍）。
   跑法： node tests/test_settings_refresh.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const core = readFileSync(join(here, "..", "host", "static", "src", "js", "01_core.js"), "utf8");
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");
const set = readFileSync(join(here, "..", "host", "static", "src", "js", "06_settings.js"), "utf8");

// ① 进设置页就刷
assert(/if\(pg0===1\)\{ try\{ setRefresh\(\); \}catch\(e\)\{\} \}/.test(core),
       "goPage 落到设置页要调 setRefresh");

// ② 刷的是哪几块
const fn = cmd.slice(cmd.indexOf("function setRefresh()"), cmd.indexOf("function closeSettings()"));
assert(fn.includes("renderVoice()"), "setRefresh 要渲染设置项");
assert(fn.includes("vsVerRefresh()"), "setRefresh 要刷客户端版本");
assert(fn.includes("hsShowCached()"), "setRefresh 要刷开发机服务版本");
assert(fn.includes("vsNetRefresh()"), "setRefresh 要刷网络");

// ③ 两条路别再各刷一遍
const open = cmd.slice(cmd.indexOf("function openSettings()"), cmd.indexOf("function setRefresh()"));
assert(open.includes("goPage(1)"), "openSettings 还是去设置页");
assert(!open.includes("vsVerRefresh"), "openSettings 不再自己刷（交给 goPage）");

// 版本行本身：有壳写「客户端 v…」，浏览器写「网页版」
assert(set.includes("vsAppName()+' '+ver"), "有壳要写明是哪个 App 的哪个版本");
assert(set.includes("'网页版'"), "浏览器要写「网页版」而不是空着");
assert(set.includes("row.style.display=apkok?'':'none'"), "版本行跟着 apk 能力表显示/收起");

console.log("test_settings_refresh: ok");
