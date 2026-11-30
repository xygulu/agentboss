/* 需求 3（2026-11-27）：会话列表全量平铺、运行中置顶、chips 是筛选、新建先选目录。
   源码级断言：这几条都是渲染/交互的结构约定，node 里没有 DOM 可跑。 */
import fs from 'fs';
import assert from 'assert';
const js=fs.readFileSync('host/static/src/js/05_cmd.js','utf8');
const acc=fs.readFileSync('host/static/src/js/07_account.js','utf8');
const html=fs.readFileSync('host/static/src/page.html','utf8');

// (a) 不再按目录分组（groups/keys 那套没了），平铺 + 运行中置顶
assert(!/const groups=\{\}/.test(js),'(a) renderList 不该再按目录分组');
assert(/segRows\(split\.main,LIST_SEG\)/.test(js),'(a2) 排序在画之前做（segRows：要你出手>在跑>空闲>已了结）');
assert(/seg\.rows\.forEach/.test(js),'(a3) 平铺渲染每一行');

// (b) chips：全部 + 各 agent，且是筛选（CUR_AG='' 表示全部）
assert(acc.includes("row('','全部')"),'(b) 筛选菜单第一项是「全部」（2026-11-29 收成按钮+菜单）');
assert(/if\(CUR_AG&&!ags\.some\(a=>a\.key===CUR_AG\)\) CUR_AG='';/.test(acc),'(b2) 默认停在「全部」，不再自动挑最近的 agent');

// (c) 新建时菜单选目录
assert(/function newSessPick\(\)/.test(acc),'(c) newSessPick 要在');
assert(/data-cwd=""/.test(acc),'(c2) 目录菜单第一项是 home');
assert(html.includes('onclick="newSessPick()"'),'(c3) ＋ 和空列表卡都走选目录');

// (d) 保存筛选值用独立 key，别跟「选哪个 agent 干活」混
assert(acc.includes("cb_list_ag") && !acc.includes("'cb_ag'"),'(d) 筛选值单独存 cb_list_ag');
assert(fs.readFileSync('host/static/src/js/01_core.js','utf8').includes("localStorage.getItem('cb_list_ag')"),'(d2) 读也用同一个 key');
console.log('list flat ok');
