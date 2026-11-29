#!/usr/bin/env node
/* 用户只记四个词：要你出手 / 在跑 / 空闲 / 已了结。reason 只做副行文案（P1 §3.3.4）。
   跑法： node tests/test_hub_words.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");
const grab = (re, name) => {
  const m = cmd.match(re);
  assert(m, "找不到 " + name);
  return new Function(m[0].replace(/^const /, "return ").replace(/;$/, "") + ";")();
};
const BUCKET_WORD = grab(/const BUCKET_WORD=\{[^}]*\};/, "BUCKET_WORD");
const REASON_TXT = grab(/const REASON_TXT=\{[^}]*\};/, "REASON_TXT");
assert.deepEqual(Object.keys(BUCKET_WORD).sort(), ["act", "done", "idle", "run"], "只有四桶");
assert.deepEqual(Object.values(BUCKET_WORD).sort(), ["已了结", "在跑", "要你出手", "空闲"].sort(),
  "用户可见的主词只有四个");

const bw = cmd.match(/function bucketWord\(b\)\{[^\n]*\}/);
const rt = cmd.match(/function reasonText\(r\)\{[^\n]*\}/);
assert(bw && rt, "找不到 bucketWord()/reasonText()");
const bucketWord = new Function(bw[0] + "; return bucketWord;")();
const reasonText = new Function(rt[0] + "; return reasonText;")();
assert.equal(bucketWord("act"), "要你出手");
assert.equal(bucketWord("run"), "在跑");
assert.equal(bucketWord(""), "空闲");
assert.equal(reasonText("failed"), "派单没起来");
assert.equal(reasonText("exited"), "已退出");
assert.equal(reasonText(""), "");
assert.equal(reasonText("zzz"), "");
console.log("hub words ok");
