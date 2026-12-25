/* ---------- 스마트 통합 자료 투입구 (HWPX · XLSX · DOCX · JSON · 텍스트 일괄 자동 분배) ---------- */
const GEMINI_KEY_STORE="dample-gemini-key", GEMINI_MODEL_STORE="dample-gemini-model";
let geminiMsg="";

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

/* ---------- 텍스트/표 데이터를 1~6단계 항목에 자동으로 분배해 채워주는 통합 파서 ---------- */
function parseIntakeText(text,source,hintGrade){
 const stepLog={1:[],2:[],3:[],5:[],6:[]};
 const lines=String(text||"").split(/\r?\n/);

 // 대상 학년 감지 (파일명 우선 -> 본문)
 let targetGrade=hintGrade||"";
 const fnM=String(source||"").match(/([1-6])\s*학년/);
 if(fnM)targetGrade=fnM[1];
 if(!targetGrade){
  const bm=text.match(/([1-6])\s*학년\s*교육과정/)||text.match(/([1-6])\s*학년/);
  if(bm)targetGrade=bm[1];
 }
 if(!targetGrade)targetGrade=curGradeStr();
 const gd=S.grades[targetGrade]||curGradeObj();

 // [1단계] 학교명, 학년도, 교육비전, 학급 경영 조직표
 const schM=text.match(/([가-힣]{2,14}초등학교)/);
 if(schM&&!S.manual.name){S.school.name=schM[1];stepLog[1].push(`학교명: ${schM[1]}`);}
 const yrM=text.match(/(20\d{2})\s*학년도/);
 if(yrM&&!S.manual.year){S.school.year=+yrM[1];stepLog[1].push(`학년도: ${yrM[1]}`);}

 let orgMode=false, tripMode=false;
 lines.forEach(raw=>{
  const line=raw.trim();
  if(!line)return;
  const cols=line.split("\t").map(c=>c.trim());

  // 교육비전 행
  if(cols[0]&&cols[0].includes("교육비전")&&cols[1]&&!S.manual.vision){
   S.school.vision=cols[1];stepLog[1].push(`교육비전 반영`);
  }

  // 학급 경영 조직표 감지 ("학반 | 담임 | 연구교과 | 학급 특색 | ...")
  if(cols.length>=4&&cols[0].includes("학반")&&cols[1].replace(/\s/g,"").includes("담임")){orgMode=true;return;}
  if(orgMode){
   const cNoM=cols[0].match(/^(\d{1,2})/);
   if(cNoM&&cols[1]&&cols[1].length<=10){
    const cNo=+cNoM[1];
    let cls=classesOfGrade(targetGrade).find(c=>+c.classNo===cNo);
    if(!cls){
     cls={id:`c-${targetGrade}-${cNo}`,grade:targetGrade,classNo:cNo,teacher:"",researchSubject:"",classFeature:"",schoolDuty:"",gradeDuty:"",clubName:"",
      sem:{1:{timetable:makeEmptyTimetable(),fixed:{},assignments:{},progress:generateProgressForSem(gd.subjects,1,targetGrade,false),progressVariants:{},neisText:"",neisApproved:{}},
           2:{timetable:makeEmptyTimetable(),fixed:{},assignments:{},progress:generateProgressForSem(gd.subjects,2,targetGrade,false),progressVariants:{},neisText:"",neisApproved:{}}}};
     S.classes.push(cls);
    }
    cls.teacher=cols[1]||cls.teacher;
    if(cols[2])cls.researchSubject=cols[2];
    if(cols[3])cls.classFeature=cols[3];
    if(cols[4])cls.schoolDuty=cols[4];
    if(cols[5])cls.gradeDuty=cols[5];
    if(cols[6])cls.clubName=cols[6];
    stepLog[1].push(`${targetGrade}-${cNo}반 조직(${cls.teacher})`);
    return;
   }else if(cols.length<3){orgMode=false;}
  }

  // [2단계] 학사일정(날짜+행사) 및 현장체험학습
  if(cols.length>=4&&cols[0].includes("횟수")&&cols[2]&&cols[2].includes("장소")){tripMode=true;return;}
  if(tripMode){
   if(/^\d+회?$/.test(cols[0])&&cols[2]){
    const rec={seq:gd.curriculumDoc.fieldTrips.length+1,date:cols[1]||"",place:cols[2]||"",theme:cols[3]||"",hours:cols[4]||"6시간",transport:cols[5]||"버스",buses:cols[6]||""};
    if(!gd.curriculumDoc.fieldTrips.some(f=>f.place===rec.place&&f.date===rec.date)){
     gd.curriculumDoc.fieldTrips.push(rec);
     stepLog[2].push(`현장체험(${rec.place})`);
    }
    return;
   }else if(cols.length<3){tripMode=false;}
  }

  const dm=line.match(/(20\d{2})[-./](\d{1,2})[-./](\d{1,2})/)||line.match(/^(\d{1,2})월\s*(\d{1,2})일/);
  if(dm&&cols.length<=3){
   const date=dm.length===4?`${dm[1]}-${String(dm[2]).padStart(2,"0")}-${String(dm[3]).padStart(2,"0")}`
    :`${S.school.year}-${String(dm[1]).padStart(2,"0")}-${String(dm[2]).padStart(2,"0")}`;
   const name=line.replace(dm[0],"").replace(/^[\s,:\-·\t]+|[\s,\t]+$/g,"").slice(0,40);
   if(name&&name.length>=2&&!/시간|시수|차시|주수/.test(name)&&validDateStr(date)){
    const type=/개학식|방학식|시업식/.test(name)?"행사":/현장체험|체육대회|수련|전일/.test(name)?"전일행사":/휴업|방학/.test(name)?"휴업일":"행사";
    if(!S.school.events.some(e=>e.date===date&&e.name===name)){
     S.school.events.push({date,name,type});
     stepLog[2].push(`${type}(${date} ${name})`);
    }
   }
  }

  // [3단계] 교과 시수표 행 감지 (예: "국어 | 204 | -14 | 190 | -6.9%" 또는 "교과 | 국어 | 204 | 0 | 204")
  gd.subjects.forEach(s=>{
   const nameIdx=cols.findIndex(c=>c.replace(/\s/g,"")===s.name.replace(/\s/g,"")||(s.name==="창체"&&c.replace(/\s/g,"")==="창의적체험활동"));
   if(nameIdx>=0&&cols.length>=nameIdx+3){
    const nums=cols.slice(nameIdx+1).map(x=>parseInt(x.replace(/[,+]/g,""),10)).filter(n=>Number.isFinite(n));
    if(nums.length>=3&&nums[0]>=20&&nums[0]<=400&&nums[2]>=20&&nums[2]<=400){
     s.base=nums[0];
     const ann=nums[2];
     s.plan1=Math.round(ann/2);s.plan2=ann-s.plan1;
     stepLog[3].push(`${targetGrade}학년 ${s.name} ${ann}시간`);
    }
   }
  });
  // 학교자율시간 행 감지
  const autoIdx=cols.findIndex(c=>c.replace(/\s/g,"").includes("자율시간")&&c.length<=10);
  if(autoIdx>=0&&+targetGrade>=3){
   const nums=cols.slice(autoIdx+1).map(x=>parseInt(x.replace(/[,+]/g,""),10)).filter(n=>Number.isFinite(n)&&n>=10&&n<=80);
   if(nums.length){
    const hrs=nums[nums.length-1];
    gd.autonomy.enabled=true;gd.autonomy.hours=hrs;
    let aSubj=gd.subjects.find(x=>x.name==="학교자율시간");
    if(!aSubj){aSubj={name:"학교자율시간",group:"자율시간",base:0,delta:hrs,plan1:0,plan2:hrs,weekly:2,publisher:"해당 없음",competency:"학교자율 역량"};gd.subjects.push(aSubj);}
    else{aSubj.plan1=0;aSubj.plan2=hrs;}
    stepLog[3].push(`${targetGrade}학년 학교자율시간 ${hrs}시간`);
   }
  }

  // [6단계] 학년 특색 (⊙ ...) & 학년 목표 (가. / 나. / 다.)
  if(line.startsWith("⊙")&&line.length>4&&line.length<90){
   gd.curriculumDoc.specialFeature=line.replace(/^⊙\s*/,"");
   stepLog[6].push(`${targetGrade}학년 특색 반영`);
  }
 });

 // [5단계] 범교과 요구 시수
 gd.topics.forEach(t=>{
  const re=new RegExp(t.name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"[^0-9]{0,8}(\\d{1,3})\\s*(시간|차시)");
  const mm=text.match(re);
  if(mm){t.req=+mm[1];stepLog[5].push(`${t.name} ${mm[1]}차시`);}
 });

 // [3단계] 출판사 자동 감지
 PUBLISHER_OPTIONS.filter(p=>p!=="해당 없음").forEach(pub=>{
  gd.subjects.forEach(s=>{
   const re=new RegExp(s.name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"[^가-힣A-Za-z0-9]{0,4}"+pub.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
   if(re.test(text)&&s.publisher!==pub){s.publisher=pub;stepLog[3].push(`${s.name}(${pub})`);}
  });
 });

 syncGradeProgress(targetGrade);
 S.ui.grade=targetGrade;
 const gCls=classesOfGrade(targetGrade);
 if(gCls.length)S.ui.classId=gCls[0].id;

 const summaryParts=[];
 [[1,"1단계(학교·조직)"],[2,"2단계(학사·체험)"],[3,"3단계(시수·자율)"],[5,"5단계(창체·범교과)"],[6,"6단계(경영·특색)"]].forEach(([st,lbl])=>{
  if(stepLog[st].length){
   const uniq=[...new Set(stepLog[st])];
   summaryParts.push(`<b>${lbl}</b> ${uniq.slice(0,5).join(", ")}${uniq.length>5?` 외 ${uniq.length-5}건`:""}`);
  }
 });
 if(!summaryParts.length)summaryParts.push("자동 추출할 항목을 찾지 못했습니다. (학년 시수표·학사일정·학급조직표·범교과 요구시수 형식을 지원합니다)");
 S.intakeLog.push(`<b>[${esc(source)} → ${targetGrade}학년]</b> `+summaryParts.join(" · "));
 S.sample=false;
 save();render();
 return {targetGrade,counts:Object.fromEntries(Object.entries(stepLog).map(([k,v])=>[k,v.length]))};
}

async function handleIntakeFiles(files){
 for(const file of [...files]){
  const ext=(file.name.split(".").pop()||"").toLowerCase();
  const rec={name:file.name,status:"분석 중…",ok:null,chars:0,preview:""};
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
    rec.ok=true;rec.chars=text.length;rec.preview=text.slice(0,1500);
    const r=parseIntakeText(text,file.name);
    rec.status=`텍스트 분석 완료 → ${r.targetGrade}학년 자동 반영`;
    render();continue;
   }
   if(ext==="xlsx"||ext==="hwpx"||ext==="docx"){
    const text=ext==="xlsx"?await extractXlsx(buf):ext==="hwpx"?await extractHwpx(buf):await extractDocx(buf);
    rec.ok=true;rec.chars=text.length;rec.preview=text.slice(0,1500);
    const r=parseIntakeText(text,file.name);
    rec.status=`${ext.toUpperCase()} 직접 추출(${text.length}자) → ${r.targetGrade}학년 1~6단계 자동 분배 완료`;
    render();continue;
   }
   rec.ok=false;rec.status="지원 형식: hwpx, xlsx, docx, json(취합), txt, csv (구형 hwp/xls는 hwpx/xlsx로 저장 후 투입)";
   render();
  }catch(e){
   rec.ok=false;rec.status="실패: "+e.message;
   render();
  }
 }
}
