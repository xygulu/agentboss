// tests/test_hub_segments.mjs —— 列表分段（全部/要你出手/在跑）+ done 折叠 + 已收起折叠
// 跑法： node tests/test_hub_segments.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";
const here = dirname(fileURLToPath(import.meta.url));
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");
const fn = (name) => {
  const i = cmd.indexOf("function " + name + "(");
  assert(i >= 0, "找不到 " + name);
  let d = 0;
  for (let k = cmd.indexOf("{", i); k < cmd.length; k++) {
    if (cmd[k] === "{") d++; else if (cmd[k] === "}" && --d === 0) return cmd.slice(i, k + 1);
  }
};
const M = new Function(fn("segRows") + fn("segFold") + fn("segBarHtml") + fn("listSplit")
  + "; return {segRows,segFold,segBarHtml,listSplit};")();

const items = [];
for (let i = 0; i < 30; i++) items.push({ sid: "d" + i, bucket: "done", last_ts: i });
items.push({ sid: "a1", bucket: "act", last_ts: 1 });
items.push({ sid: "r1", bucket: "run", last_ts: 2 });
items.push({ sid: "i1", bucket: "idle", last_ts: 3 });
items.push({ sid: "h1", bucket: "done", last_ts: 9, hidden: 1 });
items.push({ sid: "k1", bucket: "done", last_ts: 9, keep: 0 });

const all = M.segRows(items, "all");
/* 2026-11-29 用户：按召回/使用时间排，最新的在上，没召回的（没有时间戳）沉底。
   不再按四桶分组——刚用过的空闲会话不该被一批旧的「要你出手」压到下面。 */
assert.deepEqual(all.map((x) => x.last_ts).slice(0, 4), [29, 28, 27, 26], "最近用过的在上");
assert.deepEqual(all.slice(-2).map((x) => x.sid), ["a1", "d0"], "最旧的在最后；没时间戳的 d0 垫底");
const noTs = M.segRows([{ sid: "old", bucket: "act", last_ts: 5 }, { sid: "never", bucket: "idle" }], "all");
assert.deepEqual(noTs.map((x) => x.sid), ["old", "never"], "没召回的（无时间戳）排在后面的");
assert.equal(M.segRows(items, "act")[0].sid, "a1", "分段过滤照旧");
/* 2026-11-29 用户：已退出的会话排下面去——再新也要让活着的先上 */
const liveVsOut = M.segRows([
  { sid: "out", bucket: "idle", last_ts: 90, live: { state: "exited" } },
  { sid: "in", bucket: "idle", last_ts: 10, live: { state: "idle" } },
  { sid: "out2", bucket: "idle", last_ts: 95, live: { state: "unknown" } },
], "all");
assert.deepEqual(liveVsOut.map((x) => x.sid), ["in", "out2", "out"], "活着的先上；退出的内部仍按时间排");
assert(!all.find((x) => x.sid === "h1" || x.sid === "k1"), "收起/模型判没用的不回流");
/* 2026-11-29 用户：正在跑的会话不能因为模型判「已完结无用」被折起来（Agent Boss 那次就丢了） */
const runKeep0 = M.segRows([{ sid: "busy", bucket: "run", keep: 0, last_ts: 5 },
                            { sid: "idle0", bucket: "idle", keep: 0, last_ts: 5 }], "all");
assert(runKeep0.some((x) => x.sid === "busy"), "在跑的会话即使 keep=0 也要留在主列表");
assert(!runKeep0.some((x) => x.sid === "idle0"), "空闲且判没用的照旧折起来");
assert.equal(M.segRows(items, "act").length, 1);
assert.equal(M.segRows(items, "run").length, 1);

const f = M.segFold(all, false);
assert.equal(f.rows.filter((x) => x.bucket === "done").length, 20, "done 默认只摆 20 条");
assert.equal(f.hidden, 10);
assert(f.rows.find((x) => x.sid === "a1"), "折叠不许吃掉要你出手的行");
const f2 = M.segFold(all, true);
assert.equal(f2.hidden, 0);
assert.equal(f2.rows.filter((x) => x.bucket === "done").length, 30, "「更早」展开全部");

const bar = M.segBarHtml(items, "act");
assert(bar.includes('data-seg="all"') && bar.includes('data-seg="act"') && bar.includes('data-seg="run"'));
assert(bar.includes("要你出手") && bar.includes("在跑"), "分段用四词");
/* 已收起：hidden / keep=0 / 点不开的非 task 行，都折到列表底部那一行去 */
const sp = M.listSplit([
  { sid: "live1", bucket: "act" },
  { sid: "h1", bucket: "done", hidden: 1 },
  { sid: "k1", bucket: "done", keep: 0 },
  { sid: "gone1", bucket: "done", open: "none" },
  { sid: "task:t1", bucket: "run", open: "none" },
]);
assert.deepEqual(sp.main.map(x => x.sid), ["live1", "task:t1"], "派单占位行不受 open=none 限制");
assert.deepEqual(sp.hid.map(x => x.sid).sort(), ["gone1", "h1", "k1"], "点不开的非 task 行只在已收起");

/* 异机行只出现在工作台，不进会话列表（spec §3.5.2） */
assert(/it\.open!=='remote'/.test(cmd), "列表要把 open=remote 的行筛掉");
/* 已收起那一行点标题能开详情浮层（spec §3.2.7），不是死行 */
const hidBlk = cmd.slice(cmd.indexOf("已收起 '"), cmd.indexOf("已收起 '") + 900);
assert(/data-hubrow=/.test(hidBlk), "已收起行要带 data-hubrow，点了能开详情");

console.log("hub segments ok");
