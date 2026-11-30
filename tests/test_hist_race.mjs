#!/usr/bin/env node
/* 历史区被「重建中的短历史」整块清掉（2026-11-29 用户：实时显示有时漏内容，
   往下再刷新又出来了）。镜像重建/缓存逐出时会短暂返回一小段 hist，
   renderHist 整块 innerHTML 换上去 = 历史突然少一截，下一拍才长回来。
   规则：seq 倒退且行数变少的那一拍不要；重建后的历史长回来再换。
   跑法： node tests/test_hist_race.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "host", "static", "src", "js", "02_view.js"), "utf8");
const a = src.indexOf("var HIST_SEQ=0"), b = src.indexOf("var LIVE_INF=null");
assert(a > 0 && b > a, "找不到历史渲染那一段（HIST_SEQ / renderHist）");
const body = src.slice(a, b);

function mk() {
  const el = { innerHTML: "" };
  const sandbox = {
    SESS_ON: true, view: "live", fullColor: true, SESS_DRAG: false,
    SCROLL_WANT: null, SID: "s1",
    lastHistHtml: "", HIST_FULL: null,
    atBottom: () => true, liveSelOn: () => false,
    histTail: (h) => h, toBottom: () => {}, scrollRestoreTry: () => {},
    liveCacheSave: () => {}, nPendDbg: () => {},
    performance: { now: () => 0 },
    document: { getElementById: () => el },
  };
  const names = Object.keys(sandbox);
  const f = new Function(...names,
    body + "; return {renderHist:renderHist, get:()=>HIST_SEQ};");
  const api = f(...names.map((k) => sandbox[k]));
  return { el, api, sandbox };
}

const rows = (n) => Array.from({ length: n }, (_, i) => '<div class="p">行' + i + "</div>").join("");

// 先铺一整段历史
let t = mk();
t.api.renderHist({ hist: rows(10), seq: 100 }, true);
assert.equal(t.el.innerHTML, rows(10), "首屏历史要铺上");

// 重建中的短历史（seq 倒退、行数变少）：这一拍不许换
t.api.renderHist({ hist: rows(4), seq: 20 }, false);
assert.equal(t.el.innerHTML, rows(10), "重建中的短历史不许把历史区清掉");

// 重建后的历史长回来了（行数超过已画的）：照常换
t.api.renderHist({ hist: rows(12), seq: 20 }, false);
assert.equal(t.el.innerHTML, rows(12), "历史长回来要正常更新");

// 正常追加（seq 前进、行数变多）：照常换
t.api.renderHist({ hist: rows(15), seq: 300 }, false);
assert.equal(t.el.innerHTML, rows(15), "正常追加要更新");

// 显式整窗重画（host 重启 liveResync force）：短历史也要换
t.api.renderHist({ hist: rows(6), seq: 5 }, true);
assert.equal(t.el.innerHTML, rows(6), "force 重画不受这条限制");

console.log("test_hist_race: ok");
