#!/usr/bin/env node
/* 「这个会话已经没有记录了」的空墙实话（2026-11-28 用户：工作台点
   「请先确定商业形态 家长直接付费的b2c」那张卡进来，只显示「已结束」，
   什么内容都没有）。
   原因：这张卡来自工作台台账/提醒历史，会话本身的 sid 已经不在本机发现列表里
   （转录被清理/删除），/api/ext_msg 只回 state=gone + 空消息。以前 renderMsg 对
   gone 只弹一句 toast 就 return——页面停在实时视图的「加载中…」，还挂着「点 🔄
   转全彩」的提示（那个会话根本转不了），用户以为内容加载失败。
   跑法： node tests/test_gone_note.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "host", "static", "src", "js", "02_view.js"), "utf8");

// 空墙要说实话，而且要把「转全彩」那条死路藏起来（切到聊天视图）
const mNote = src.match(/function goneNote\(\)\{[\s\S]*?\n\}/);
assert(mNote, "02_view.js 里找不到 goneNote()");
assert(/setView\('chat'\)/.test(mNote[0]), "空墙要切到聊天视图，别停在实时视图的 404 提示上");
assert(/没有记录/.test(mNote[0]), "空墙要写明「这个会话已经没有记录了」");
assert(/清理|删除/.test(mNote[0]), "要说明原因（转录被清理/删除），别让人以为加载失败");

// gone 分支：墙上没东西才画，且只画一次（poll 每几秒会再打进来）
assert(/if\(!feedMsgs\.length\)/.test(src), "只有墙是空的才画空墙提示（有内容时别覆盖历史）");
assert(/GONE_NOTE===SID/.test(src), "同一个 sid 只画一次，poll 重复打进来不重画");
assert(!/if\(d\.state==='gone'\)\{ toast\('会话已结束',true\); return; \}/.test(src),
       "gone 分支不许再只弹 toast 就 return");

console.log("test_gone_note: ok");
