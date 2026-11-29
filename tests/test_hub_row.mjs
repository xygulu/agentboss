#!/usr/bin/env node
/* 一个渲染器：hub 行模型画会话行（工作台撤掉后只给列表页用）。P1 §3.3.1/§3.3.2。
   跑法： node tests/test_hub_row.mjs */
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
    if (cmd[k] === "{") d++;
    else if (cmd[k] === "}" && --d === 0) return cmd.slice(i, k + 1);
  }
};
const code = [fn("hubItemOf"), fn("hubRowHtml")].join("\n");
function mk(hub, sess) {
  const HUB = Object.assign({}, hub), SESS = Object.assign({}, sess);
  const api = new Function("hubOf", "findSession", "escHtml", "sicChip", "ago", "bucketWord",
    "reasonText", "ledgerActions", "ART_INBOX", "SID", "agentLabelOf",
    code + "; return {hubItemOf, hubRowHtml};")(
    (sid) => HUB[sid] || null,
    (sid) => SESS[sid] || null,
    (x) => String(x),
    (a, t, c) => '<span class="sic ' + (c || "") + '"></span>',
    () => "刚刚",
    (b) => ({ act: "要你出手", run: "在跑", idle: "空闲", done: "已了结" })[b] || "空闲",
    (r) => ({ pend: "等你拍板", unknown: "判不了", exited: "已退出", done: "办结待验收",
              accepted: "已通过", none: "打不开" })[r] || "",
    (st, sid) => st === "done"
      ? '<button data-act="accept" data-sid="' + sid + '">通过</button><button data-act="reject" data-sid="' + sid + '">打回</button>' : "",
    [],
    "",
    (k) => k);
  const row = (it) => api.hubRowHtml(it, null);
  row.hubItemOf = api.hubItemOf;
  row.hubRowHtml = api.hubRowHtml;
  return row;
}

/* act + 活会话：主词 + 副行，无继续按钮 */
{
  const it = { sid: "s1", title: "改登录", agent: "claude", cwd: "/p", last_ts: 1,
               open: "live", bucket: "act", reason: "pend", live: { state: "busy", alive: true } };
  const r = mk({ s1: it })(it);
  assert(r.includes('data-hubrow="s1"'), "行根要带 data-hubrow");
  assert(r.includes("要你出手") && r.includes("等你拍板"), "主词 + 副行 reason");
  assert(r.includes('data-act="detail"'), "每行都有详情入口");
  assert(!r.includes("继续会话"), "活着的会话不给继续按钮");
}

/* 判不了：继续会话 */
{
  const it = { sid: "u1", title: "判不了", agent: "claude", open: "live", bucket: "idle",
               reason: "unknown", live: { state: "unknown", alive: false, resumable: true } };
  const r = mk({ u1: it })(it);
  assert(r.includes("判不了"), "unknown 要显示判不了");
  assert(r.includes('data-cont="u1"'), "判不了的行要有继续会话");
}

/* 渠道会话：标出来 + 继续会话 */
{
  const it = { sid: "c1", title: "微信", agent: "hermes", open: "live", bucket: "act",
               reason: "done", live: { state: "exited", channel: "weixin", resumable: true } };
  const r = mk({ c1: it })(it);
  assert(r.includes("微信会话"), "渠道会话要标出来");
  assert(r.includes('data-cont="c1"'), "渠道会话要给继续会话");
}

/* 异机行：标机器、不给验收、不给收起 */
{
  const it = { sid: "r1", title: "远端", agent: "claude", open: "remote", bucket: "run",
               reason: "running", remote: 1, machine: "Mac mini", dev: "devB",
               live: { state: "running", alive: true } };
  const r = mk({ r1: it })(it);
  assert(r.includes('data-remote-dev="devB"') && r.includes("🖥"), "异机行标机器");
  assert(!r.includes("通过") && !r.includes('data-tv="hide"'), "异机行不给验收/收起");
}

/* 办结行：也不再给 ✓/✗（2026-11-29：验收交给模型看老板下一条消息判） */
{
  const it = { sid: "a1", title: "待验收", agent: "claude", open: "live", bucket: "act",
               reason: "done", state: "done", live: { state: "idle", alive: true } };
  const r = mk({ a1: it })(it);
  assert(!r.includes("通过") && !r.includes("打回"), "办结行不再摆验收按钮");
  assert(r.includes('data-act="detail"'), "详情 ⓘ 还在");
}

/* 旧 host：hub 里没有这一行，hubItemOf 按会话自身造；行照样画得出来 */
{
  const s = { sid: "old1", title: "老会话", state: "exited", agent: "claude", last: 5, resumable: true };
  const H = mk({}, { old1: s });
  const it = H.hubItemOf(s);
  assert.equal(it.open, "live");
  assert.equal(it.bucket, "idle", "已退出 = 空闲");
  assert.equal(it.reason, "exited");
  assert.equal(it.live.resumable, true);
  const r = H.hubRowHtml(it, s, "list");
  assert(r.includes('data-hubrow="old1"') && r.includes("空闲"), "旧 host 行也要画得出来");
}
/* 旧 host：活着的 idle 会话是「空闲」，只有 busy/waiting 才是「在跑」 */
{
  const H = mk({}, { i1: { sid: "i1", state: "idle", agent: "claude", last: 3 } });
  const it = H.hubItemOf({ sid: "i1", state: "idle", agent: "claude", last: 3 });
  assert.equal(it.bucket, "idle", "idle 不算在跑");
  assert.equal(H.hubRowHtml(it, { sid: "i1" }, "list").includes("空闲"), true);
  const b = H.hubItemOf({ sid: "b1", state: "busy" });
  assert.equal(b.bucket, "run", "busy 还是在跑");
}
console.log("hub row ok");
