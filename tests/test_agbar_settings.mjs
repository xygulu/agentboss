#!/usr/bin/env node
/* 顶栏浮层只属于会话列表页（2026-11-29 用户：开发机/搜索这些浮层不要在设置页显示）。
   跑法： node tests/test_agbar_settings.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(join(here, "..", "host", "static", "src", f), "utf8");
const html = src("page.html");
const core = src("js/01_core.js");

/* 加在 body 上的 pgset 类收掉两块浮层（搜索胶囊的摊开态靠 goPage 收） */
assert(/body\.pgset #agRow,body\.pgset #agSearch\{display:none\}/.test(html),
  "设置页要藏掉 #agRow/#agSearch（body.pgset 规则）");
assert(core.includes("classList.toggle('pgset',pageIdx===1)"), "goPage 要按 pageIdx 切 pgset 类");
/* 离开列表页时把摊开的搜索胶囊收回去（键盘也别留在设置页上） */
const gp = core.slice(core.indexOf("function goPage"), core.indexOf("function goPage") + 3000);
assert(/agSearchClose/.test(gp), "goPage 离开列表页要收起搜索胶囊");

console.log("test_agbar_settings: ok");
