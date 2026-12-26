const fs = require("fs");
const path = require("path");

const root = __dirname;
const css = fs.readFileSync(path.join(root, "src/css/style.css"), "utf8");
const jsFiles = [
 "src/js/data.js",
 "src/js/standards_db.js",
 "src/js/curriculum_real_db.js",
 "src/js/state.js",
 "src/js/eval_engine.js",
 "src/js/parsers.js",
 "src/js/export_zip.js",
 "src/js/hwpx_master_tpl.js",
 "src/js/hwpx_sample_tpls.js",
 "src/js/hwpx_tpl_engine.js",
 "src/js/export_docs.js",
 "src/js/views_part1.js",
 "src/js/annual_editor.js",
 "src/js/views_part2.js",
 "src/js/app.js"
];
const js = jsFiles.map(f => `\n/* ===== ${f} ===== */\n` + fs.readFileSync(path.join(root, f), "utf8")).join("\n");

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dample+ 원클릭 교육과정 v2.0 (초등 스쿨마스터 통합판)</title>
<style>
${css}
</style>
<style id="pageStyle">@page{size:A4 portrait;margin:12mm}</style>
</head>
<body>
<header class="app-header">
 <div class="head-top">
  <div class="brand">
   <svg class="brand-mark" width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
    <path d="M8 3 L15 15 L1 15 Z" fill="#c0533a"/>
    <rect x="18" y="3" width="9" height="9" rx="1.5" transform="rotate(45 22.5 7.5)" fill="#e8a13c"/>
    <rect x="3" y="18" width="10" height="10" rx="2" fill="#24385c"/>
    <circle cx="24" cy="23" r="5.5" fill="#2f6f47"/>
   </svg>
   <div>
    <h1><span class="accent">Dample+</span> 원클릭 교육과정 <span style="font-size:14px;font-weight:700;color:#6f6a5e">v2.0</span></h1>
    <p class="sub">2022 개정 초등 전교 시수편성 · 창체 · 안전(51) · 범교과 · 전담시간표 · 학년교육과정(Ⅰ~Ⅴ) 제작 · HWPX/XLSX/PDF 원클릭</p>
   </div>
  </div>
  <div class="head-actions" id="headActions"></div>
 </div>
 <div class="context-bar" id="contextBar"></div>
</header>
<nav id="steps" aria-label="주요 메뉴"></nav>
<main id="main"></main>
<div id="modalHost"></div>
<div id="printArea"></div>
<script>
${js}
</script>
</body>
</html>
`;

const outPath = path.join(root, "dist/Dample-원클릭교육과정-v20.html");
fs.writeFileSync(outPath, html, "utf8");
console.log("Built standalone HTML:", outPath, `(${(Buffer.byteLength(html)/1024).toFixed(1)} KB)`);
