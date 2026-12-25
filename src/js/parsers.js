/* ---------- 파일 파서 (ZIP / XLSX / HWPX / DOCX / PDF) & 선택적 Gemini 연동 ---------- */
const GEMINI_KEY_STORE="dample-gemini-key", GEMINI_MODEL_STORE="dample-gemini-model";
let geminiMsg="", pendingGemini=null;

function geminiKey(){try{return localStorage.getItem(GEMINI_KEY_STORE)||"";}catch(e){return "";}}
function geminiModel(){try{return localStorage.getItem(GEMINI_MODEL_STORE)||"gemini-flash-latest";}catch(e){return "gemini-flash-latest";}}

async function inflateBytes(bytes,format){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function unzipEntries(buf){
 const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
 let eocd=-1;
 for(let i=buf.length-22;i>=Math.max(0,buf.length-22-65536);i--){
  if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}
 }
 if(eocd<0)throw new Error("ZIP 구조를 찾지 못했습니다");
 const count=dv.getUint16(eocd+10,true);
 let off=dv.getUint32(eocd+16,true);
 const entries=new Map(), dec=new TextDecoder("utf-8");
 for(let n=0;n<count;n++){
  if(dv.getUint32(off,true)!==0x02014b50)break;
  const method=dv.getUint16(off+10,true);
  const compSize=dv.getUint32(off+20,true);
  const nameLen=dv.getUint16(off+28,true),extraLen=dv.getUint16(off+30,true),commentLen=dv.getUint16(off+32,true);
  const localOff=dv.getUint32(off+42,true);
  const name=dec.decode(buf.subarray(off+46,off+46+nameLen));
  entries.set(name,{method,compSize,localOff});
  off+=46+nameLen+extraLen+commentLen;
 }
 async function read(name){
  const e=entries.get(name);if(!e)return null;
  if(dv.getUint32(e.localOff,true)!==0x04034b50)throw new Error("ZIP 항목 손상: "+name);
  const nl=dv.getUint16(e.localOff+26,true),xl=dv.getUint16(e.localOff+28,true);
  const start=e.localOff+30+nl+xl;
  const comp=buf.subarray(start,start+e.compSize);
  if(e.method===0)return comp.slice();
  if(e.method===8)return inflateBytes(comp,"deflate-raw");
  throw new Error("지원하지 않는 ZIP 압축 방식("+e.method+")");
 }
 return {names:[...entries.keys()],read};
}
function xmlDoc(bytes){return new DOMParser().parseFromString(new TextDecoder("utf-8").decode(bytes),"text/xml");}
function elsByLocal(root,name){return [...root.getElementsByTagNameNS("*",name)];}
function textOfT(el){return elsByLocal(el,"t").map(t=>t.textContent).join("");}

async function extractXlsx(buf){
 const zip=await unzipEntries(buf);
 let shared=[];
 const ssBytes=await zip.read("xl/sharedStrings.xml");
 if(ssBytes)shared=elsByLocal(xmlDoc(ssBytes),"si").map(si=>textOfT(si));
 const wbBytes=await zip.read("xl/workbook.xml");
 if(!wbBytes)throw new Error("엑셀 통합문서가 아닙니다");
 const wb=xmlDoc(wbBytes), rels={};
 const relBytes=await zip.read("xl/_rels/workbook.xml.rels");
 if(relBytes)elsByLocal(xmlDoc(relBytes),"Relationship").forEach(r=>{rels[r.getAttribute("Id")]=r.getAttribute("Target");});
 const sheets=elsByLocal(wb,"sheet").map(sh=>{
  const rid=sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id")||sh.getAttribute("r:id");
  let target=rels[rid]||("worksheets/sheet"+(sh.getAttribute("sheetId")||"1")+".xml");
  if(target.startsWith("/"))target=target.slice(1);
  else if(!target.startsWith("xl/"))target="xl/"+target;
  return {name:sh.getAttribute("name")||"시트",path:target.replace("xl/xl/","xl/")};
 });
 const out=[];
 for(const sh of sheets){
  const bytes=await zip.read(sh.path);if(!bytes)continue;
  const doc=xmlDoc(bytes), lines=[];
  elsByLocal(doc,"row").forEach(row=>{
   const cells=elsByLocal(row,"c").map(c=>{
    const t=c.getAttribute("t");
    if(t==="inlineStr"){const is=elsByLocal(c,"is")[0];return is?textOfT(is):"";}
    const v=elsByLocal(c,"v")[0];const raw=v?v.textContent:"";
    if(t==="s")return shared[+raw]!=null?shared[+raw]:"";
    return raw;
   });
   if(cells.some(x=>String(x).trim()))lines.push(cells.join("\t"));
  });
  out.push("[시트: "+sh.name+"]\n"+lines.join("\n"));
 }
 const text=out.join("\n").trim();
 if(!text)throw new Error("엑셀 시트에서 텍스트를 찾지 못했습니다");
 return text;
}
function xmlParagraphText(doc){
 const lines=[];
 const inCell=el=>{let n=el.parentNode;while(n){if(n.localName==="tc")return true;n=n.parentNode;}return false;};
 const walk=node=>{
  for(const child of node.children||[]){
   if(child.localName==="tr"){
    const cells=elsByLocal(child,"tc").filter(tc=>tc.parentNode===child)
     .map(tc=>elsByLocal(tc,"p").map(p=>textOfT(p)).filter(Boolean).join(" "));
    if(cells.some(x=>x.trim()))lines.push(cells.join("\t"));
   }else if(child.localName==="p"&&!inCell(child)){
    const t=textOfT(child);if(t.trim())lines.push(t);
   }else walk(child);
  }
 };
 walk(doc.documentElement);
 return lines.join("\n").trim();
}
async function extractHwpx(buf){
 const zip=await unzipEntries(buf);
 const sections=zip.names.filter(n=>/^Contents\/section\d+\.xml$/i.test(n)).sort();
 if(!sections.length)throw new Error("HWPX 본문이 없습니다");
 const parts=[];
 for(const name of sections){const b=await zip.read(name);if(b)parts.push(xmlParagraphText(xmlDoc(b)));}
 const text=parts.filter(Boolean).join("\n").trim();
 if(!text)throw new Error("본문 글자가 비어 있습니다");
 return text;
}
async function extractDocx(buf){
 const zip=await unzipEntries(buf);
 const b=await zip.read("word/document.xml");
 if(!b)throw new Error("DOCX 본문이 없습니다");
 return xmlParagraphText(xmlDoc(b));
}

function parseIntakeText(text,source){
 const found=[];
 const gd=curGradeObj();
 let m=text.match(/([가-힣]{2,12}초등학교)/);
 if(m&&!S.manual.school){S.school.name=m[1];found.push(`학교명: ${m[1]}`);}
 m=text.match(/(\d{4})\s*학년도/);
 if(m&&!S.manual.year){S.school.year=+m[1];found.push(`학년도: ${m[1]}`);}
 m=text.match(/([1-6])\s*학년/);
 if(m){S.ui.grade=m[1];found.push(`대상 학년 전환: ${m[1]}학년`);}

 // 날짜 + 행사 추출
 text.split(/\n/).forEach(line=>{
  const dm=line.match(/(20\d{2})[-./](\d{1,2})[-./](\d{1,2})/)||line.match(/(\d{1,2})월\s*(\d{1,2})일/);
  if(dm){
   const date=dm.length===4?`${dm[1]}-${String(dm[2]).padStart(2,"0")}-${String(dm[3]).padStart(2,"0")}`
    :`${S.school.year}-${String(dm[1]).padStart(2,"0")}-${String(dm[2]).padStart(2,"0")}`;
   const name=line.replace(dm[0],"").replace(/^[\s,:\-·\t]+|[\s,\t]+$/g,"").slice(0,40);
   if(name&&name.length>=2&&!/시간|시수|차시/.test(name)){
    const type=/개학식|방학식|시업식/.test(name)?"행사":/현장체험|체육대회|전일/.test(name)?"전일행사":/휴업|방학/.test(name)?"휴업일":"행사";
    if(!S.school.events.some(e=>e.date===date&&e.name===name)){
     S.school.events.push({date,name,type});
     found.push(`${type}: ${date} ${name}`);
    }
   }
  }
 });

 // 범교과 요구 시수 추출
 gd.topics.forEach(t=>{
  const re=new RegExp(t.name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"[^0-9]{0,8}(\\d{1,3})\\s*(시간|차시)");
  const mm=text.match(re);
  if(mm){t.req=+mm[1];found.push(`범교과 ${t.name} ${mm[1]}차시`);}
 });

 if(!found.length)found.push("자동 추출할 항목을 찾지 못했습니다. (예: 2026-04-17 봄 현장체험학습, 인성교육 8시간)");
 S.intakeLog.push(`<b>[${esc(source)}]</b> `+found.map(esc).join(" · "));
 S.sample=false;
 save();render();
}

async function handleIntakeFiles(files){
 for(const file of [...files]){
  const ext=(file.name.split(".").pop()||"").toLowerCase();
  const rec={name:file.name,status:"해석 중…",ok:null,chars:0,preview:""};
  intakeFiles.push(rec);render();
  try{
   const buf=new Uint8Array(await file.arrayBuffer());
   if(ext==="json"){
    const v=JSON.parse(new TextDecoder("utf-8").decode(buf));
    const res=mergeSchoolJson(v);
    rec.ok=true;rec.status=`JSON 취합 완료 (학년 ${res.mergedGrades}개 · 학급 ${res.mergedClasses}개 반영)`;
    S.intakeLog.push(`<b>[JSON 취합 · ${esc(file.name)}]</b> 학년 ${res.mergedGrades}개, 학급 ${res.mergedClasses}개 병합 완료`);
    render();continue;
   }
   if(["txt","csv","md"].includes(ext)||file.type.startsWith("text/")){
    const text=new TextDecoder("utf-8").decode(buf);
    rec.ok=true;rec.chars=text.length;rec.preview=text.slice(0,1500);rec.status="텍스트 추출 완료";
    parseIntakeText(text,file.name);continue;
   }
   if(ext==="xlsx"||ext==="hwpx"||ext==="docx"){
    const text=ext==="xlsx"?await extractXlsx(buf):ext==="hwpx"?await extractHwpx(buf):await extractDocx(buf);
    rec.ok=true;rec.chars=text.length;rec.preview=text.slice(0,1500);
    rec.status=`${ext.toUpperCase()} 직접 추출 완료 (${text.length}자)`;
    parseIntakeText(text,file.name);continue;
   }
   rec.ok=false;rec.status="지원 형식: hwpx, xlsx, docx, json(취합), txt, csv (구형 hwp/xls는 hwpx/xlsx로 저장 후 투입)";
   render();
  }catch(e){
   rec.ok=false;rec.status="실패: "+e.message;
   render();
  }
 }
}

async function callGemini(prompt){
 const key=geminiKey();if(!key)throw new Error("API 키 없음");
 const model=geminiModel().trim()||"gemini-flash-latest";
 const res=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{
  method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
  body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0,responseMimeType:"application/json"}})
 });
 if(!res.ok)throw new Error("HTTP "+res.status);
 const data=await res.json();
 const txt=data?.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"";
 return JSON.parse(txt.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""));
}
