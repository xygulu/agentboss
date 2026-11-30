#!/usr/bin/env node
/* 版本号要露出来（2026-11-28 用户：检查版本怎么不显示版本号）。
   以前浏览器/壳不报版本时「客户端」整行藏掉，点检查只剩一句「已是最新版本」——
   到底是最新的哪一版，哪儿都看不到。现在：行常显（网页版/客户端 v…），
   检查完把版本号写进行里，toast 也带版本号。
   跑法： node tests/test_version_row.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "host", "static", "src", "js", "06_settings.js"), "utf8");

const fn = (name) => {
  const m = src.match(new RegExp("function " + name + "\\([^)]*\\)\\{[\\s\\S]*?\\n\\}"));
  assert(m, "找不到 " + name + "()");
  return m[0];
};

function makeEnv({ CB = undefined, reply = { code: 211, ver: "0.12.6" } } = {}) {
  const els = {};
  const el = (id) => (els[id] = els[id] || { textContent: "", style: {}, disabled: false, dataset: {} });
  const toasts = [];
  const code = [
    "var vsUpdV=0, vsUpdNamed='', vsUpdUrl='', vsTfUrl='', vsUpdHinted=0;",
    "function vsAppName(){ return 'codeboss'; }",
    "function capsOk(){ return true; }",
    fn("vsVerLocal"), fn("vsUpdShow"), fn("vsUpdHide"), fn("vsCheckUpd"),
  ].join("\n") + "\n; return {vsVerLocal, vsCheckUpd};";
  const api = new Function("window", "CB", "document", "xget", "toast", "vsVerApi", code)(
    CB ? { CB } : {}, CB, { getElementById: el }, (u, cb) => cb(reply, 200), (m) => toasts.push(m), () => "/api/apk_ver");
  return { api, els, toasts, el };
}

// ① 没壳：说的是「网页版」，不是「客户端 …」
{
  const { api } = makeEnv();
  assert.equal(api.vsVerLocal().txt, "网页版");
}
// ①b 有壳但报不出版本：说「客户端 版本未知」，别冒充网页版
{
  const { api } = makeEnv({ CB: {} });
  assert.equal(api.vsVerLocal().txt, "客户端 版本未知");
}

// ② 有壳：版本号写全
{
  const CB = { apkVer: () => JSON.stringify({ code: 211, ver: "0.12.6" }) };
  const { api } = makeEnv({ CB });
  assert.equal(api.vsVerLocal().txt, "codeboss v0.12.6");
}

// ③ 已是最新：行里和 toast 都要有版本号
{
  const CB = { apkVer: () => JSON.stringify({ code: 211, ver: "0.12.6" }) };
  const { api, els, toasts } = makeEnv({ CB });
  api.vsCheckUpd(1);
  assert(els.vsVer.textContent.includes("0.12.6"), "已是最新时行里要显示版本号，实际：" + els.vsVer.textContent);
  assert(toasts.some((t) => t.includes("0.12.6")), "toast 要带版本号，实际：" + toasts.join("|"));
}

// ④ 网页版检查完：至少把最新的版本号摆出来
{
  const { api, els } = makeEnv();
  api.vsCheckUpd(1);
  assert(els.vsVer.textContent.includes("0.12.6"), "网页版也要显示最新版本号，实际：" + els.vsVer.textContent);
}

// ⑤ 行不许再被藏掉
assert(!/if\(row\) row\.style\.display='none';\s*\n\s*if\(btnRow\)/.test(src), "「客户端」行不许再整行藏掉");

console.log("test_version_row: ok");
