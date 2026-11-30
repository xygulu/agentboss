#!/usr/bin/env node
/* 产出物按格式渲染（2026-11-29 用户：md 按 md 渲染、word 按 word、pdf 按 pdf，
   不要一律贴纯文本）。钉住三件事：
   a) fvKind 把 md/pdf/docx 分出来，别再落到 text/doc；
   b) md 用聊天墙同一个渲染器（含表格），pdf 内嵌 iframe，docx 走 host 的 textutil；
   c) host 端有 /api/ext_doc_html，且只转白名单扩展名、非 mac 明确报不支持。
   跑法： node tests/test_doc_render.mjs */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert";

const here = dirname(fileURLToPath(import.meta.url));
const view = readFileSync(join(here, "..", "host", "static", "src", "js", "02_view.js"), "utf8");
const srv = readFileSync(join(here, "..", "host", "server.py"), "utf8");
const page = readFileSync(join(here, "..", "host", "static", "src", "page.html"), "utf8");

function fnSrc(name) {
  const i = view.indexOf("function " + name + "(");
  assert(i >= 0, "02_view.js 里找不到 " + name);
  const s = view.indexOf("{", i);
  let d = 0;
  for (let k = s; k < view.length; k++) {
    if (view[k] === "{") d++;
    else if (view[k] === "}" && --d === 0) return view.slice(i, k + 1);
  }
  throw new Error("括号不配对：" + name);
}

// a) 分类
const kindOf = new Function(
  "isCodeExt", fnSrc("fvKind") + "; return fvKind;"
)((e) => ["py", "js", "ts", "go"].includes(e));
assert.equal(kindOf("md"), "md", "md 要按 md 渲染");
assert.equal(kindOf("markdown"), "md");
assert.equal(kindOf("pdf"), "pdf", "pdf 要内嵌渲染");
assert.equal(kindOf("docx"), "docx", "word 要转 HTML 渲染");
assert.equal(kindOf("doc"), "docx");
assert.equal(kindOf("rtf"), "docx");
assert.equal(kindOf("xlsx"), "doc", "表格/压缩包还是交系统应用");
assert.equal(kindOf("txt"), "text", "纯文本保持原样");

// b) md 用聊天墙渲染器（含表格）；pdf iframe；docx 打 host 接口
const md = new Function(
  fnSrc("mdEsc") + "\n" + fnSrc("pvLocalUrl") + "\n" + fnSrc("mdInline") + "\n" + fnSrc("mdToHtml") +
  "; return mdToHtml;"
)();
const h = md("| 状态 | 行为 |\n|---|---|\n| act | 待你处理 |\n");
assert(h.includes("<table>") && h.includes("<th>状态</th>"), "md 表格要排成 table");
assert(h.includes("<td>act</td>"), "表格单元格要渲染");
assert(md("# 标题\n\n- 一\n- 二\n").includes("<h1>标题</h1>"), "标题要是 h1");
assert(md("- 一\n- 二\n").includes("<ul>"), "列表要排出来");

const mdBranch = view.slice(view.indexOf("if(kind==='md')"), view.indexOf("if(kind==='pdf')"));
assert(/mdToHtml\(/.test(mdBranch), "md 分支要用 mdToHtml 渲染");
const pdfBranch = view.slice(view.indexOf("if(kind==='pdf')"), view.indexOf("if(kind==='docx')"));
assert(/iframe class="fpdf"/.test(pdfBranch), "pdf 要内嵌 iframe 查看器");
const docxBranch = view.slice(view.indexOf("if(kind==='docx')"), view.indexOf("if(kind==='page')"));
assert(/\/api\/ext_doc_html/.test(docxBranch), "docx 要打 host 的转换接口");
assert(/srcdoc/.test(docxBranch), "转换结果是整份 HTML，要用 srcdoc iframe 渲染（样式不外漏）");

// c) host 端
assert(/async def h_ext_doc_html/.test(srv), "host 缺 /api/ext_doc_html");
assert(/add_get\("\/api\/ext_doc_html"/.test(srv), "路由没注册");
assert(/textutil/.test(srv), "用 textutil 转（不引第三方库）");
assert(/"\.docx", "\.doc", "\.rtf", "\.odt"/.test(srv), "只转白名单里的 Word/RTF");
assert(/<\(script\|iframe\)/.test(srv), "转换结果要去掉 script/iframe");
assert(/sys\.platform != "darwin"/.test(srv), "非 mac 要明确报不支持");

// d) 样式
assert(/iframe\.fpdf/.test(page), "PDF iframe 缺样式");
assert(/\.fvhtml/.test(page), "Word 转换结果缺样式");
assert(/\.bub\.md table/.test(page), "md 表格缺样式");

console.log("test_doc_render: ok");
