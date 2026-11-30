#!/usr/bin/env node
/* 点会话 → 看到内容那一下卡（2026-11-28 用户）。6 倍降速实测：以前 renderHist
   一次灌 160KB / 3800 个节点，跟 flow 在同一个任务里，浏览器要等这一坨排完才画
   —— 从点到看见 ~700ms。现在：
   ① 首次进会话只铺最后一屏历史（histTail），整段等往上翻到头附近再补
      （HIST_FULL / histFullApply，插进去把高度差补回滚动位置）；
   ② localStorage 缓存那条路同理；
   ③ 没缓存先写一行「加载中…」，点下去马上有回音；真值回来要能顶掉它（PH_FLOW）。
   跑法： node tests/test_history_first_paint.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const view = readFileSync(join(here, "..", "host", "static", "src", "js", "02_view.js"), "utf8");
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");
const core = readFileSync(join(here, "..", "host", "static", "src", "js", "01_core.js"), "utf8");

// ① 首次只铺尾巴，整段延后
const rh = view.slice(view.indexOf("function renderHist("), view.indexOf("var LIVE_INF=null;"));
assert(rh.includes("const first=!lastHistHtml, html=first?histTail(hh):hh;"),
       "首次进会话只铺 histTail 那一屏");
assert(rh.includes("if(first&&html!==hh) HIST_FULL={sid:SID,html:hh};"),
       "整段历史先记下、不塞进 DOM");
assert(rh.includes("innerHTML=html"), "首次画的是尾巴");

// ② 缓存那条路也一样
const seed = view.slice(view.indexOf("function liveCacheSeed(){"), view.indexOf("/* 聊天墙本地缓存"));
assert(seed.includes("const ht=histTail(e.hist)"), "localStorage 缓存也只铺尾巴");
assert(seed.includes("HIST_FULL={sid:SID,html:e.hist}"), "缓存的整段历史同样按需补");

// ③ 没缓存给「加载中」，真值回来能顶掉
assert(/if\(!seeded\)\{[\s\S]{0,240}加载中…/.test(cmd), "没缓存要先给一行「加载中…」");
assert(cmd.includes("PH_FLOW=1"), "占位要打标记");
assert(view.includes("d.html!==lastFlowHtml||PH_FLOW"), "首帧真值回来要顶掉占位（哪怕 html 为空）");
assert(view.includes("changed=true; PH_FLOW=0;"), "顶掉后清标记");
assert(core.includes("PH_FLOW=0") && cmd.includes("PH_FLOW=0;lastFrameHash"), "切会话时标记复位");

// 按需补：翻到头附近才插，插完补高度差
assert(view.includes("function histFullApply()"), "有 histFullApply");
assert(view.includes("b.scrollTop=top+(b.scrollHeight-before)"), "插在上方要补滚动位置（内容不跳）");
assert(/if\(HIST_FULL&&b\.scrollTop<900\) histFullApply\(\);/.test(view), "翻到快到头才补整段");
assert(cmd.includes("HIST_FULL=null;"), "换会话把待补的整段丢掉");

// 回列表：串没变就别重建十几张卡
assert(cmd.includes("if(h===LIST_HTML) return;"), "列表 DOM 没变不重写");

console.log("test_history_first_paint: ok");
