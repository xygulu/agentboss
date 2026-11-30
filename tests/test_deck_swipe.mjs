#!/usr/bin/env node
/* 列表 ↔ 设置左右滑切换（2026-11-29 用户：会话列表和设置页也可以左右滑动切换）。
   老路（原生横滑）因为「跟纵向滚动一起抖」被撤了（底部按钮当主路），
   这里按程序化 scrollLeft 跟手，必须守住两条边界：
   ①会话层开着不管（#pgCtrl 有自己的横滑 = 换会话）；②从输入框/滑块起手不管。
   跑法： node tests/test_deck_swipe.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const core = readFileSync(join(here, "..", "host", "static", "src", "js", "01_core.js"), "utf8");
const m = core.match(/\/\* 列表 ↔ 设置：左右滑切换[\s\S]*?\n\}\)\(\);/);
assert(m, "找不到 deck 左右滑那段");
const src = m[0];

assert(/deck\.addEventListener\('touchstart'/.test(src), "要监听 #deck 的按下");
assert(/SESS_ON/.test(src), "会话层开着不接管（那边横滑是换会话）");
assert(/closest\('input,textarea,select'\)/.test(src), "从输入框/滑块起手不接管");
assert(/scrollLeft=/.test(src), "跟手要直接写 deck.scrollLeft（原生拖拽的跟手感）");
assert(/0\.22/.test(src), "过 22% 屏宽才翻页，没过就退回");
assert(/goPage\(/.test(src), "翻页仍走 goPage");

/* 行为：够远 → 翻页；不够 → 退回；竖滑/会话层 → 不接管 */
const body = src.slice(src.indexOf('(function(){') + '(function(){'.length, src.lastIndexOf('\n})();'));
const mk = (sessOn = false, pg = 0) => {
  const H = {};
  const deck = { scrollLeft: 0, clientWidth: 311, addEventListener: (k, f) => { H[k] = f; },
                 scrollTo: (o) => { deck.scrollLeft = o.left; H.snapped = o.left; } };
  const calls = [];
  new Function("deck", "deckSlotW", "SESS_ON", "pageIdx", "goPage", body)(
    deck, () => 311, sessOn, pg, (i, o) => calls.push([i, o]));
  return { H, deck, calls };
};
const ev = (x, y, target = { closest: () => null }) =>
  ({ touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }], target });

// 左滑 200px 松手 → 去第 1 页（设置）
let t = mk();
t.H.touchstart(ev(300, 300));
t.H.touchmove(ev(160, 302));
assert(t.deck.scrollLeft > 0, "横拖要跟手（scrollLeft 跟着动）");
t.H.touchend(ev(100, 302));
assert.deepEqual(t.calls, [[1, { smooth: 1 }]], "过线要翻页");

// 只滑 20px → 不翻
t = mk();
t.H.touchstart(ev(300, 300));
t.H.touchmove(ev(280, 301));
t.H.touchend(ev(280, 301));
assert.deepEqual(t.calls, [], "没过线不翻页");

// 从输入框起手 → 不接管
t = mk();
t.H.touchstart(ev(300, 300, { closest: (s) => (s === 'input,textarea,select' ? {} : null) }));
t.H.touchmove(ev(100, 300));
assert.equal(t.deck.scrollLeft, 0, "输入框上起手的横滑不翻页");

// 竖滑 → 不接管
t = mk();
t.H.touchstart(ev(300, 300));
t.H.touchmove(ev(295, 200));
assert.equal(t.deck.scrollLeft, 0, "竖滑不许动横向位置");

// 会话层开着 → 不接管
t = mk(true);
t.H.touchstart(ev(300, 300));
t.H.touchmove(ev(100, 300));
assert.equal(t.deck.scrollLeft, 0, "会话层开着时 deck 不动");

// 在设置页右滑 → 回列表
t = mk(false, 1);
t.H.touchstart(ev(10, 300));
t.H.touchmove(ev(200, 300));
t.H.touchend(ev(300, 300));
assert.deepEqual(t.calls, [[0, { smooth: 1 }]], "右滑回列表");

console.log("test_deck_swipe: ok");
