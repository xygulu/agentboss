// tests/test_hub_poll.mjs —— 数据层单轮询：/api/hub 一份数据同时喂两个页面
// 跑法： node tests/test_hub_poll.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");
const fn = (name) => {
  let i = src.indexOf("function " + name + "(");
  assert(i >= 0, "找不到 " + name);
  if (src.slice(i - 6, i) === "async ") i -= 6;   /* async 也要带上，不然 await 不合法 */
  let d = 0;
  for (let k = src.indexOf("{", i); k < src.length; k++) {
    if (src[k] === "{") d++; else if (src[k] === "}" && --d === 0) return src.slice(i, k + 1);
  }
};
/* 一个 env 实例（HUB/HUB_AT 是它自己的 let），xj 用可变 resp 驱动 */
let resp = { status: 200, json: { ok: true, items: [{ sid: "s1", bucket: "act" }] } };
const st = { paints: 0, lists: 0, tri: 0, calls: [] };
const env = new Function("xj", "maybeTriage", "inboxPaint", "renderList",
  "let HUB=[],HUB_BY={},HUB_AT=0,HUB_OK=null;" +
  fn("hubLoad") + "; return {hubLoad, HUB:()=>HUB, BY:()=>HUB_BY, OK:()=>HUB_OK};")(
  async (url) => { st.calls.push(url); return resp; },
  () => { st.tri++; }, () => { st.paints++; }, () => { st.lists++; });

await env.hubLoad(true);
assert.equal(env.OK(), true);
assert.equal(env.BY().s1.bucket, "act", "HUB_BY 按 sid 建索引");
assert.equal(st.paints, 1, "取到数据要重画工作台");
assert.equal(st.tri, 1, "分诊触发跟着 hub 数据走");

const n1 = st.calls.length;
await env.hubLoad(false);                    // 刚取过：节流
assert.equal(st.calls.length, n1, "5 秒内不重复请求");

resp = { status: 404, json: null };
await env.hubLoad(true);
assert.equal(env.OK(), false, "旧 host：404 → 回落三路");
assert.equal(env.BY().s1.bucket, "act", "读不到时保留上一份，别把页面清空");

/* 旧接口（task_ledger/ext_pending/notify_hist 那三路）在工作台上已经没有读者，
   T5 连同调用一起撤了：旧 host 靠 hubItemOf 按会话自己造行，不再回落三路。 */
assert(/let HUB_OK=null/.test(src), "HUB_OK 三态要有");
assert(/\.status===404/.test(src), "404 = 旧 host，要认出来");
assert(/\(HUB_OK===false\)\?60000:5000/.test(src), "旧 host 降频：别每 5 秒撞一次 404");
assert(!/ibPendLoad\(/.test(src) && !/ledgerLoad\(/.test(src), "旧三路轮询已撤");
/* 服务端合法空集 ≠ 旧 host：取数看 HUB_OK，不看 HUB.length（否则会画出离线缓存的幽灵行） */
assert((src.match(/HUB_OK===true/g) || []).length >= 2, "列表和工作台取数都要用 HUB_OK 判定");
console.log("hub poll ok");
