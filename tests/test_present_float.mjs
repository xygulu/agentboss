#!/usr/bin/env node
/* 浮条 = agent 递过来的东西（2026-11-29 用户：别在页面里写死代码扫回答猜路径，
   做成 agent 能调的工具/MCP，让它自己决定什么时候、把哪份东西递到用户手边）。
   钉住：
   a) 前端只管取和画：GET /api/ext_present?sid= → 浮条；点开/划走 POST 回去；
   b) agent 给的本机网页地址映射成 /pv/<端口>/；
   c) host 有 /api/ext_present（POST 存、GET 取、2 小时自弃、最多 12 件）；
   d) wrapper 把 CODEBOSS_SID 交给会话，工具才知道递给谁。
   跑法： node tests/test_present_float.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const js = (f) => readFileSync(join(here, "..", "host", "static", "src", "js", f), "utf8");
const view = js("02_view.js");
const net = js("04_net.js");
const srv = readFileSync(join(here, "..", "host", "server.py"), "utf8");
const wrap = readFileSync(join(here, "..", "host", "wrapper.py"), "utf8");
const page = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");

function fnSrc(name) {
  const i = view.indexOf("function " + name + "(");
  assert(i >= 0, "02_view.js 里找不到 " + name);
  const s = view.indexOf("{", i);
  let d = 0;
  for (let k = s; k < view.length; k++) {
    if (view[k] === "{") d++;
    else if (view[k] === "}" && --d === 0) return view.slice(i, k + 1);
  }
  throw new Error("括号不配对：" + name);
}

const names = ["pvLocalUrl", "presentPush", "presentLoad", "docFloatRender",
  "docFloatDrop", "docFloatOpen", "docFloatClose"];
const body = "var PRESENT={};\nvar PRESENT_AT={};\n" + names.map(fnSrc).join("\n") +
  "; return {presentPush,presentLoad,docFloatRender,docFloatOpen,docFloatClose," +
  "present:()=>PRESENT};";

function mk(sid, first) {
  const bar = { on: false, classList: { add() { bar.on = true; }, remove() { bar.on = false; } } };
  const els = { docBar: bar, docBarIc: { textContent: "" },
    docBarName: { textContent: "" }, docBarMeta: { textContent: "" } };
  const calls = [];
  let feed = first;
  const xj = (ep, opt) => {
    calls.push({ ep, opt });
    const r = feed && feed(ep, opt);
    return Promise.resolve(r === undefined ? { ok: true, json: { items: [] } } : r);
  };
  const shown = [], pv = [];
  const api = new Function("esc", "document", "xj", "SID", "SESS_ON", "hiddenNow",
    "fviewShow", "pvOpen", "toast", body)(
    (s) => String(s), { getElementById: (id) => els[id] || { classList: { add() {}, remove() {} } } },
    xj, sid, true, () => false,
    (p, n) => shown.push([p, n]), (h) => pv.push(h), () => {});
  return { api, el: els, bar, calls, shown, pv };
}

/* a) 取回来就画：文件名、note 原样上浮条 */
let m = mk("s1", () => ({ ok: true, json: { items: [
  { path: "docs/设计稿.md", title: "", note: "等你点头" },
  { path: "out/a.pdf" }] } }));
await m.api.presentLoad(true);
assert(/^\/api\/ext_present\?sid=s1/.test(m.calls[0].ep), "要按 sid 取浮条内容");
assert.equal(m.bar.on, true, "agent 递了东西，浮条要浮出来");
assert.equal(m.el.docBarName.textContent, "设计稿.md", "没给 title 就用文件名");
assert.equal(m.el.docBarIc.textContent, "📝");
assert.equal(m.el.docBarMeta.textContent, "等你点头", "agent 的说明原样显示");
assert(m.el.docBarMeta.textContent.indexOf("还有 1 份") < 0, "有 note 就别再叠默认说明");

/* 点开：进查看页，并从服务端摘掉；剩下的接着浮 */
m.api.docFloatOpen();
assert.deepEqual(m.shown, [["docs/设计稿.md", "设计稿.md"]], "点开直接看那份内容");
const post = m.calls.filter((c) => c.opt && c.opt.method === "POST").pop();
assert(post, "点开要把剩余条目推回服务端（agent 那边也能看到没了）");
assert.deepEqual(JSON.parse(post.opt.body).items, [{ path: "out/a.pdf", title: "", note: "" }],
  "推回去的是剩下的条目");
assert.equal(m.el.docBarName.textContent, "a.pdf");
assert.equal(m.el.docBarIc.textContent, "📕");

/* 划走：全清 */
m.api.docFloatClose();
assert.equal(m.bar.on, false, "划走后浮条收起");
assert.deepEqual(JSON.parse(m.calls.filter((c) => c.opt && c.opt.method === "POST").pop().opt.body).items,
  [], "划走 = 这些都不用看了，服务端也清掉");

/* b) 本机网页服务：http://localhost:5173 → /pv/5173/，点开走反代 */
m = mk("s2", () => ({ ok: true, json: { items: [{ path: "http://localhost:5173/x" }] } }));
await m.api.presentLoad(true);
assert(m.api.present().s2[0].path === "/pv/5173/x", "本机网页地址要映射成反代路径");
assert.equal(m.el.docBarName.textContent, "网页服务 :5173");
m.api.docFloatOpen();
assert.deepEqual(m.pv, ["/pv/5173/x"], "点开进跑着的网页服务");
assert.equal(m.shown.length, 0, "网页服务不该去贴文件");

/* 节流：消息帧很密，4 秒内不重复取 */
m = mk("s3", () => ({ ok: true, json: { items: [] } }));
await m.api.presentLoad(true);
await m.api.presentLoad();
assert.equal(m.calls.length, 1, "4 秒内重复调用不该再打接口");
assert.equal(m.bar.on, false, "没东西就不浮");

/* 息屏不取 */
const hid = mk("s4", () => ({ ok: true, json: { items: [{ path: "a.md" }] } }));
const apiHid = new Function("esc", "document", "xj", "SID", "SESS_ON", "hiddenNow",
  "fviewShow", "pvOpen", "toast", body)(
  (s) => String(s), { getElementById: () => ({ classList: { add() {}, remove() {} } }) },
  () => { throw new Error("息屏不该发请求"); }, "s4", true, () => true, () => {}, () => {}, () => {});
apiHid.presentLoad();
assert(hid.calls.length === 0, "息屏时不取浮条");

/* 消息帧里取（实时/原样视图也要浮）+ 空一屏也等得到 */
assert(/try\{ presentLoad\(\); \}catch\(e\)\{\}/.test(view), "renderMsg 里要取浮条");
assert(/setInterval\(function\(\)\{ try\{ presentLoad\(\); \}/.test(net),
  "没消息帧的安静一屏也要轮询，不然 agent 递了没人看见");
assert(page.includes('id="docBar"') && page.includes("docFloatOpen()"), "页面缺浮条");
assert(page.includes("docFloatClose()"), "浮条要能划走");

/* c) host 端 */
assert(/async def h_ext_present/.test(srv) && /add_post\("\/api\/ext_present"/.test(srv),
  "host 缺 POST /api/ext_present");
assert(/async def h_ext_present_get/.test(srv) && /add_get\("\/api\/ext_present"/.test(srv),
  "host 缺 GET /api/ext_present");
assert(/_PRESENT_TTL = 7200/.test(srv), "浮条条目要自己过期（内存态，重启即失）");
assert(/for it in \(items or \[\]\)\[:12\]/.test(srv), "最多收 12 件（别让 agent 刷屏）");
assert(/_PRESENT\.pop\(sid, None\)/.test(srv), "空列表 = 收起");

/* d) 会话知道自己是谁 */
assert(/os\.environ\["CODEBOSS_SID"\] = sid/.test(wrap), "wrapper 要把 CODEBOSS_SID 交给会话");
assert(!/tok\b.*print|print.*token/i.test(srv.slice(srv.indexOf("async def h_ext_present"),
  srv.indexOf("async def h_ext_art_edit"))), "别把凭据打出来");

console.log("present float ok");
