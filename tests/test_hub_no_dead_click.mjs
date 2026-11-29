#!/usr/bin/env node
/* hub 行不许有点了没反应（P0）：每个 data-* 都有分支，兜底 toast。
   跑法： node tests/test_hub_no_dead_click.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const js = (f) => readFileSync(join(here, "..", "host", "static", "src", "js", f), "utf8");
const cmd = js("05_cmd.js"), set = js("06_settings.js");

const fn = (src, name) => {
  const i = src.indexOf("function " + name + "(");
  assert(i >= 0, "找不到 " + name);
  let d = 0;
  for (let k = src.indexOf("{", i); k < src.length; k++) {
    if (src[k] === "{") d++;
    else if (src[k] === "}" && --d === 0) return src.slice(i, k + 1);
  }
};
const HUB = { task1: null, none1: { open: "none" }, rem1: { open: "remote" },
              live1: { open: "live" } };
const hubAct = new Function("hubOf", fn(cmd, "hubAct") + "; return hubAct;")(
  (sid) => HUB[sid] || null);

assert.equal(hubAct("task:t9"), "detail", "派单中/失败没有会话：开详情");
assert.equal(hubAct("none1"), "detail", "open=none：开详情");
assert.equal(hubAct("rem1"), "remote");
assert.equal(hubAct("live1"), "enter");
assert.equal(hubAct(""), "fallback");
assert.equal(hubAct("old1"), "enter", "旧 host 没有 hub：保持原行为");

/* 委托：整行走 hubAct；task:/open=none 不再静默，任何分支之外有 toast 兜底 */
const hr = set.slice(set.indexOf("[data-hubrow]"), set.indexOf("const r=e.target.closest('[data-csid]')"));
assert(hr.length > 100, "找不到 data-hubrow 分支");
assert(/hubAct\(/.test(hr), "点击要经过 hubAct 判定");
assert(/toast\(/.test(hr), "兜底不许静默：没有分支就 toast");
assert(/data-cont=/.test(cmd), "判不了的行要有显式「继续会话」按钮");
assert(!/data-act="cont"/.test(cmd), "data-act 别撞");
assert(/hubLoad\(/.test(cmd), "页面要取 /api/hub");
assert(/let HUB_OK=null/.test(cmd), "数据层要有旧 host 的三态判定");

/* 列表也走同一个渲染器：电脑会话行只由 hubRowHtml 画，不再各画一套 */
assert(/hubRowHtml\(it,[^\n]*findSession/.test(cmd), "列表行要走共用渲染器");
assert(/sessions\.map\(hubItemOf\)/.test(cmd), "旧 host 没有 /api/hub：列表要按会话自己造行");
assert(!/data-csid="'\+s\.sid\+'"\)'\+sicChip/.test(cmd), "旧的电脑行拼装要删掉");
/* #list 里的按钮自己处理：台账验收、收起、产出物——不能再漏给 document 委托
   （实测：列表里点 ⓘ 会顺带触发 document 的 data-act 分支 → ledgerTaskReject('')） */
const lst = set.slice(set.indexOf("document.getElementById('list').addEventListener"),
                      set.indexOf("/* 收件箱的卡片不在 #list 里"));
assert(!/case 'accept':/.test(lst) && !/case 'reject':/.test(lst),
       "验收按钮已撤（模型看老板消息判），列表委托不该再有通过/打回分支");
assert(/data-tv/.test(lst) && /data-arts/.test(lst), "收起/产出物要在列表委托里拦下");
assert(/stopPropagation/.test(lst.slice(lst.indexOf("[data-act]"), lst.indexOf("[data-hostterm]"))),
       "列表按钮处理完要 stopPropagation，别让 document 再处理一遍");
assert(/hubAct\(/.test(lst), "整行点按要经过 hubAct 判定");

/* 提醒区在 #ibPane（列表页顶上，不在 #list 的委托里）：折叠/展开在 document 委托里 */
{
  const doc = set.slice(set.indexOf("document.addEventListener('click',function(e){"));
  const nt = doc.indexOf("[data-nhtog]");
  assert(nt > 0, "document 委托缺 data-nhtog 分支（提醒区折不起来）");
  assert(/inboxPaint\(\)/.test(doc.slice(nt, nt + 300)), "折完要重画提醒区");
  assert(doc.indexOf("[data-nhclear]") > 0 && doc.indexOf("[data-nhclear]") < nt,
         "「只看本会话 ✕」要先于整行折叠拦下");
}

/* 工作台撤掉后 hub 行只在 #list 里：document 委托不该再有整行/换台分支
   （否则同一下会被处理两遍——#list 已经 stopPropagation，这里再收口一次更稳）。 */
{
  const lb = set.indexOf("document.getElementById('list').addEventListener");
  assert(lb > 0, "找不到 #list 委托");
  assert(set.indexOf("[data-hubrow]") > lb, "hub 行只在 #list 里，document 不该再处理");
}

/* 工作台撤掉后：底部「看全部会话」和等你区展开都撤干净 */
assert(!/data-goall/.test(set) && !/data-ibneed/.test(set), "「看全部会话」/等你区展开要撤干净");
assert(/\[data-nhtog\]/.test(set), "提醒区折叠要有点击分支");
assert(!/data-ibmore/.test(set) && !/\[data-pend\]/.test(set) && !/data-done/.test(set),
       "旧的工作台入口（更多/待决定/已完成）要撤干净");
console.log("hub dead click ok");
