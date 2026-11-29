#!/usr/bin/env node
/* 设置 › 连接：没壳也要看到「直连 / 推送」两行。
   2026-11-27 用户：设置里的连接只剩一个「刷新页面」，连接方式/推送方式都没了。
   原因：vsNetRefresh 在 CB.netState 缺席（浏览器/老客户端不报）时把整张卡藏掉，
   可「直连」「推送」是页面自己维护的状态，跟壳报不报网络无关。
   跑法： node tests/test_conn_card.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");
const acc = readFileSync(join(here, "..", "host", "static", "src", "js", "07_account.js"), "utf8");

// 网络行与 WiFi/移动数据按钮行要有自己的 id，才能只藏这两行
assert(html.includes('id="vsNetRow"'), "网络行要带 id=vsNetRow");
assert(html.includes('id="vsNetBtns"'), "WiFi/移动数据那行要带 id=vsNetBtns");

const m = acc.match(/function vsNetRefresh\(\)\{[\s\S]*?\n\}/);
assert(m, "找不到 vsNetRefresh()");

function els() {
  const mk = () => ({ style: {}, textContent: "" });
  const map = { vsNetCard: mk(), vsNet: mk(), vsNetRow: mk(), vsNetBtns: mk(), vsNetFix: mk() };
  return { getElementById: (id) => map[id] || null, map };
}

// ① 没有壳：卡片要露出来，只把网络那两行藏掉
{
  const d = els();
  new Function("window", "document", "CB", m[0] + "; vsNetRefresh();")({ }, d, undefined);
  assert.equal(d.map.vsNetCard.style.display, "", "没 CB.netState 时整张卡不能藏");
  assert.equal(d.map.vsNetRow.style.display, "none", "没壳时网络行藏掉");
  assert.equal(d.map.vsNetBtns.style.display, "none", "没壳时 WiFi/移动数据按钮藏掉");
}
// ② 有壳：全部显示，网络行写状态
{
  const d = els();
  const CB = { netState: () => JSON.stringify({ online: true, wifi: true, wifiOn: true, mobile: false, ssid: "home", locPerm: "1" }) };
  new Function("window", "document", "CB", m[0] + "; vsNetRefresh();")({ CB }, d, CB);
  assert.equal(d.map.vsNetCard.style.display, "", "有壳时卡片显示");
  assert.equal(d.map.vsNetRow.style.display, "", "有壳时网络行显示");
  assert.equal(d.map.vsNetBtns.style.display, "", "有壳时按钮行显示");
  assert.equal(d.map.vsNet.textContent, "WiFi · home");
}
// ③ 老代码里那句「整卡藏掉」不能再回来
assert(!/if\(!st\)\{ card\.style\.display='none'; return; \}/.test(acc), "不许再整卡藏掉");

console.log("test_conn_card: ok");
