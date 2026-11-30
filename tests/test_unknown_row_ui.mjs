#!/usr/bin/env node
/* 判不了活没活的会话（state=unknown）：列表里给「继续会话」，点开进历史，
   绝不自动 --resume（会自动多开一个窗口）。P0 §3.4。
   跑法： node tests/test_unknown_row_ui.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const js = (f) => readFileSync(join(here, "..", "host", "static", "src", "js", f), "utf8");
const cmd = js("05_cmd.js"), core = js("01_core.js"), set = js("06_settings.js");

const m = core.match(/const ST_TXT=\{[^\n]*\};/);
assert(m, "找不到 ST_TXT");
const ST_TXT = new Function(m[0] + "; return ST_TXT;")();
assert.equal(ST_TXT.unknown, "判不了", "unknown 要有中文状态词，别把英文漏到界面");

const runs = cmd.match(/const isRun=s=>[^\n]*;/g) || [];
assert.equal(runs.length, 1, "工作台并入 hub 行后只剩列表这一处 isRun（旧记录/网页终端行）");
for (const decl of runs) {
  const isRun = new Function("s", "return (" + decl.slice("const isRun=".length).replace(/;$/, "") + ")(s);");
  if (/!!s\.alive/.test(decl)) {   /* 列表这份只管旧记录/网页终端行（电脑会话走 hub 行） */
    assert.equal(isRun({ alive: 1 }), true);
    assert.equal(isRun({}), false);
    continue;
  }
  assert.equal(isRun({ kind: "computer", state: "unknown" }), false, "判不了不算在跑");
  assert.equal(isRun({ kind: "computer", state: "exited" }), false);
  assert.equal(isRun({ kind: "computer", state: "busy" }), true);
}

/* 列表行现在走共用渲染器 hubRowHtml：unknown 行要带 ▶ 继续会话（data-cont） */
const hi = cmd.indexOf("function hubRowHtml("), hj = cmd.indexOf("function ledgerBadge(");
assert(hi >= 0, "找不到 hubRowHtml");
const row = cmd.slice(hi, hj);
assert(row.includes("data-cont="), "unknown 行要有显式的「继续会话」按钮");
assert(/st===\'unknown\'[\s\S]{0,80}lv\.channel|st==='unknown'\|\|lv\.channel/.test(row),
       "继续按钮只给判不了/渠道会话，别给活着的会话");

/* #list 委托：data-cont 先于 data-csid——否则点按钮会先触发整行 switchTo */
const del = set.slice(set.indexOf("document.getElementById('list').addEventListener"),
                      set.indexOf("/* 收件箱的卡片不在 #list 里"));
const ci = del.indexOf("[data-cont]"), ri = del.indexOf("[data-csid]");
assert(ci >= 0 && ci < ri, "data-cont 必须排在 data-csid 前面");
assert(/stopPropagation/.test(del.slice(ci)), "别再让 document 委托重复处理同一个点击");

/* #list 委托：data-hubrow（整行）也要先于 data-csid，并 stopPropagation */
const hi2 = del.indexOf("[data-hubrow]"), ri2 = del.indexOf("[data-csid]");
assert(hi2 >= 0 && hi2 < ri2, "data-hubrow 要排在 data-csid 前面");
assert(/stopPropagation/.test(del.slice(hi2)), "data-hubrow 分支也要 stopPropagation");
assert(/data-tv/.test(del.slice(0, hi2)), "行内的收起按钮要在 hubrow 之前拦下");

console.log("unknown row ui ok");
