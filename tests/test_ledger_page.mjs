#!/usr/bin/env node
/* 台账页的状态徽章与耗时格式:node tests/test_ledger_page.mjs
   五态→中文徽章;未知态一律「进行中」(不许渲染出空白徽章)。
   耗时:<1h 显示「N 分钟」,≥1h「N.N 小时」。 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");

function pick(name) {
  const m = src.match(new RegExp("function " + name + "\\([^)]*\\)\\{[\\s\\S]*?\\n\\}"));
  assert(m, "05_cmd.js 里找不到 " + name);
  return new Function(m[0] + "; return { " + name + " };")();
}

/* P1：徽章只记四个词（bucket），reason 只做副行文案；未知桶兜「空闲」 */
const wordSrc = src.slice(src.indexOf("const BUCKET_WORD="), src.indexOf("function fmtLedgerDur(sec)"));
const { bucketWord, reasonText } = new Function(wordSrc + "; return {bucketWord, reasonText};")();
const fmtLedgerDur = pick("fmtLedgerDur").fmtLedgerDur;

assert.equal(bucketWord("act"), "要你出手");
assert.equal(bucketWord("run"), "在跑");
assert.equal(bucketWord("idle"), "空闲");
assert.equal(bucketWord("done"), "已了结");
assert.equal(bucketWord("weird"), "空闲", "未知桶兜底不许空白");
assert.equal(bucketWord(undefined), "空闲");
assert.equal(reasonText("dispatching"), "派单中");
assert.equal(reasonText("failed"), "派单没起来");
assert.equal(reasonText("done"), "办结待验收");
assert.equal(reasonText("accepted"), "已通过");
assert.equal(reasonText("rejected"), "已打回");
assert.equal(reasonText("unknown"), "判不了");
assert.equal(reasonText(""), "", "没有 reason 就不写副行");
assert.equal(reasonText("settled"), "", "隔夜自动了结不写副行（徽章已经说已了结）");

assert.equal(fmtLedgerDur(0), "—", "零耗时(零轮次)显示破折号");
assert.equal(fmtLedgerDur(37 * 60), "37 分钟");
assert.equal(fmtLedgerDur(3.2 * 3600), "3.2 小时");
assert.equal(fmtLedgerDur(7200), "2 小时");

console.log("ledger page ok");

/* ── 2026-11-29 用户：验收交给模型判（看老板下一条消息），列表不再摆 ✓/✗ ──
   按钮 = 多余的使用成本；sid/确认框/摘要接口的前端那套一起删干净。 */
assert(!src.includes("ledgerActions"), "列表行不再渲染通过/打回按钮");
assert(!src.includes('data-act="accept"') && !src.includes('data-act="reject"'),
  "列表里不许再有验收按钮");
assert(!/ledger(TaskAccept|AcceptPost|TaskReject|RejectPost)/.test(src), "验收按钮的死代码要一起删");
assert(!src.includes("/api/accept_summary"), "验收摘要接口的前端调用随按钮一起删");

// ── 老板旗舰挂线:cbLine 判定(query 优先/cookie 兜底/缺省 codeboss)──
const ml = src.match(new RegExp("function cbLine\\(\\)\\{[\\s\\S]*?\\n\\}"));
assert(ml, "05_cmd.js 里找不到 cbLine(产品线判定)");
function lineIn(search, cookie) {
  const document = { cookie: cookie || "" };
  const location = { search: search };
  const { cbLine } = new Function("location", "document", ml[0] + "; return { cbLine };")(location, document);
  return cbLine();
}
assert.equal(lineIn("?product=agentboss", "cb_product=codeboss"), "agentboss", "query 优先");
assert.equal(lineIn("", "cb_product=agentboss; x=1"), "agentboss", "cookie 兜底");
assert.equal(lineIn("", ""), "codeboss", "缺省工头线");
assert.equal(lineIn("?other=1", ""), "codeboss", "无关 query 不误判");

// ── 2026-11-27 需求 4：工作台是 deck 第一格，页签整体撤掉了 ──
assert(!src.includes(")'工作台':'收件箱'"), "页签名不该再按产品线分叉");
assert(src.includes("function inboxPaint()"), "列表顶部提醒区的渲染入口（inboxPaint）不见了");
assert(!src.includes("if(cbLine()!=='agentboss') return;"), "台账加载不该按产品线短路");
assert(!src.includes("if(!boss&&DONE_LIST.length)"), "「刚完成」区块已并入待验收");
assert(!src.includes("m:'POST'"), "xj 不认 m: 选项——验收请求会退化成 GET");

/* 2026-11-29 用户：会话页显示「运行中」、列表显示「在跑」——同一个状态两个词，统一 */
{
  const core = readFileSync(join(here, "..", "host", "static", "src", "js", "01_core.js"), "utf8");
  assert(/busy:'在跑'/.test(core) && !core.includes("'运行中'"),
    "会话页的状态词要跟列表四桶同一个（在跑）");
  assert(!src.includes("'运行中'"), "05_cmd 里终端行的状态词也要同一个");
}
