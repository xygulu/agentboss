#!/usr/bin/env node
/* 刷新丢草稿（2026-11-29 实报：页面刷新输入框内容就没了）。
   根因：开屏 draftRestore 排在几个网络 await 后面，3 秒周期的 draftSave 先跑——
   空输入框被当成「用户清空了」把草稿删了；等 restore 回来已经没得恢复。
   规则：这个会话的输入框还没认过草稿（DRAFT_OK）之前，空框不许删草稿。
   跑法： node tests/test_draft_race.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "host", "static", "src", "js", "07_account.js"), "utf8");
const body = src.slice(src.indexOf("var DRAFT_KEY="),
                       src.indexOf("setInterval(function(){ try{ draftSave()"));

function mk() {
  const store = {};
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const sessionStorage = { getItem: () => null, setItem: () => {} };
  const el = { value: "" };
  const document = { getElementById: () => el };
  const SID = "s1";
  const api = new Function(
    "localStorage", "sessionStorage", "document", "window", "SID",
    "fitTxt", "toast", "hiddenNow",
    body + "; return {draftSave,draftRestore,draftMap,getOk:function(){return DRAFT_OK;},resetOk:function(){DRAFT_KEY=undefined;DRAFT_CACHE=undefined;DRAFT_OK=undefined;}};")(
    localStorage, sessionStorage, document, {}, SID, () => {}, () => {}, () => false);
  return { store, el, api };
}

const KEY = "cb_drafts";
const seed = (t) => JSON.stringify({ s1: { t, ts: Date.now() } });

// 1) 开屏竞态：草稿还在本地，输入框是空的，先跑 draftSave —— 不许删
let t = mk();
t.store[KEY] = seed("半句话");
t.el.value = "";
t.api.draftSave();
assert(t.store[KEY] && JSON.parse(t.store[KEY]).s1, "还没恢复草稿时，空框不许把草稿删掉");
assert(JSON.parse(t.store[KEY]).s1.t === "半句话");

// 2) 随后 draftRestore 要把它放回输入框
t.api.draftRestore();
assert.equal(t.el.value, "半句话", "刷新后草稿要回到输入框");

// 3) 用户真的清空了（这时已认过草稿）→ 删掉，别把旧草稿留一天
t.el.value = "";
t.api.draftSave();
assert(!JSON.parse(t.store[KEY] || "{}").s1, "认过草稿之后空框=用户清空，要删");

// 4) 输入框里已经有字（语音刚填进来）：restore 不许盖掉
t = mk();
t.store[KEY] = seed("旧草稿");
t.el.value = "刚说的话";
t.api.draftRestore();
assert.equal(t.el.value, "刚说的话", "已经有字时 restore 不许覆盖");

// 5) 发送成功后清空 → 草稿作废
t = mk();
t.el.value = "要发的话";
t.api.draftSave();
assert(JSON.parse(t.store[KEY]).s1.t === "要发的话");
t.el.value = "";
t.api.draftRestore();          // 认过草稿
t.el.value = "";
t.api.draftSave(true);
assert(!JSON.parse(t.store[KEY] || "{}").s1, "发出去/清空后草稿要作废");

// 6) 开屏调用得比这段脚本执行还早（init() 在草稿段之前就跑了）：那时 DRAFT_KEY /
//    DRAFT_OK 还都是 undefined（var 提升），restore 不许把键名拼成 "undefined" 丢草稿。
t = mk();
t.store[KEY] = seed("开屏时的草稿");
t.api.resetOk();
assert.equal(typeof t.api.getOk(), "undefined");
t.api.draftRestore();
assert.equal(t.el.value, "开屏时的草稿", "草稿段还没执行时也要能恢复");
assert(t.api.getOk() && t.api.getOk().s1, "恢复时顺手把 DRAFT_OK 建起来");

console.log("test_draft_race: ok");
