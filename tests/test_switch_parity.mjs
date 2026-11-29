#!/usr/bin/env node
/* 点开会话的召回口径（P0）：只有「确认已退出」的可召回会话才自动 --resume。
   判不了活没活（unknown）时自动开新窗口 = 电脑上多开一个，用户最烦这个。
   跑法： node tests/test_switch_parity.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const cmd = readFileSync(join(here, "..", "host", "static", "src", "js", "05_cmd.js"), "utf8");
const m = cmd.match(/function wantResume\(state,resumable\)\{[\s\S]*?\n\}/);
assert(m, "找不到 wantResume()");
const wantResume = new Function(m[0] + "; return wantResume;")();
assert.equal(wantResume("exited", true), true, "确认退出的可召回会话：先唤起再进");
assert.equal(wantResume("unknown", true), false, "判不了活没活：不许自动开新窗口");
assert.equal(wantResume("busy", true), false);
assert.equal(wantResume("exited", false), false);
assert(/wantResume\(m\.state,m\.resumable\)/.test(cmd), "switchTo 要按 wantResume 决定召不召");
console.log("switch parity ok");
