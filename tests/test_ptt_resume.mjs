#!/usr/bin/env node
/* 语音输入时页面被换掉，这句话不能丢（2026-11-28 用户：语音输入时页面直接刷新，
   输入的内容全都没了）。钉住客户端的三段线：
   ① 请求带取件号 cid，并把它记在 sessionStorage（cb_ptt_pend）；
   ② 结果无论成败都把记号清掉（否则下次开机重插一遍）；
   ③ 开机 pttResume 用记号去 /api/ptt_pick 取回，插进输入框。
   跑法： node tests/test_ptt_resume.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const ptt = readFileSync(join(here, "..", "host", "static", "src", "js", "08_ptt.js"), "utf8");

assert(/sessionStorage\.setItem\('cb_ptt_pend', cid \+ '@' \+ Date\.now\(\)\)/.test(ptt),
       "发转写请求前要记下取件号");
assert(/&cid=' \+ cid/.test(ptt), "/api/ptt 要带上取件号");
assert((ptt.match(/_settled\(\);/g) || []).length >= 2, "成功和失败都要清掉记号");

assert(/function pttResume\(\)/.test(ptt), "要有开机取回的那段");
assert(/\/api\/ptt_pick\?cid=/.test(ptt), "取回走 /api/ptt_pick");
assert(/Date\.now\(\)-at>135000/.test(ptt), "太久的不取（那一轮已经作废）");
assert(/insertAsrText\(String\(d\.text\)\)/.test(ptt), "取回的字要放回输入框");
assert(/setTimeout\(pttResume, 1200\)/.test(ptt), "开机要真的调一次");

console.log("test_ptt_resume: ok");
