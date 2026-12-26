/* ---------- 스마트 통합 자료 투입구 & Gemini API 연동 ---------- */
const GEMINI_KEY_STORE="dample-gemini-key", GEMINI_MODEL_STORE="dample-gemini-model";
let geminiMsg="", geminiBusy=false;

function geminiKey(){try{return localStorage.getItem(GEMINI_KEY_STORE)||"";}catch(e){return "";}}
function geminiModel(){try{return localStorage.getItem(GEMINI_MODEL_STORE)||"gemini-2.5-flash";}catch(e){return "gemini-2.5-flash";}}

async function callGemini(prompt,opts={}){
 const key=geminiKey();
 if(!key)throw new Error("Gemini API 키가 설정되지 않았습니다. 상단 [API 설정]에서 키를 저장해 주세요.");
 const model=(opts.model||geminiModel()||"gemini-2.5-flash").trim();
 const ctrl=new AbortController();
 const timer=setTimeout(()=>ctrl.abort(),30000);
 try{
  const body={
   contents:[{parts:[{text:prompt}]}],
   generationConfig:{temperature:opts.temperature??0.5}
  };
  if(opts.json)body.generationConfig.responseMimeType="application/json";
  const res=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{
   method:"POST",signal:ctrl.signal,
   headers:{"Content-Type":"application/json","x-goog-api-key":key},
   body:JSON.stringify(body)
  });
  if(!res.ok){
   let detail="";
   try{const j=await res.json();detail=j?.error?.message||"";}catch(e){}
   throw new Error(`HTTP ${res.status}${detail?" — "+detail:""}`);
  }
  const data=await res.json();
  const txt=data?.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("").trim()||"";
  if(!txt)throw new Error("API 응답이 비어 있습니다.");
  if(opts.json){
   return JSON.parse(txt.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""));
  }
  return txt;
 }finally{clearTimeout(timer);}
}

async function testGeminiConnection(){
 const r=await callGemini('설명 없이 {"ok":true} JSON만 출력하라.',{json:true,temperature:0});
 return !!(r&&r.ok);
}

/* 6단계 학년경영·평가계획 문장 생성 (샘플과 동일한 길이·어조) */
const AI_KEYWORD_PRESETS={
 analysis:["기초학력","자기주도학습","협력·배려","디지털·AI 활용","안전·건강","독서·토론","생태·환경"],
 goal:["자존감·건강","자기주도·문제해결","창의·심미적 감성","존중·배려·민주시민","생태·지속가능","디지털·미래역량"],
 priority:["개념기반 탐구","배움공책","학급자치·인성","안전 51차시","생태·환경 프로젝트","독서·인문","기초학력 보정"],
 special:["생태·안전 협력 프로젝트","전통문화·예술 체험","AI·데이터 탐구","독서·토론 인문 교실","스포츠·건강 어울림"],
 classFeature:["배려·함께 성장","질문·탐구 교실","자치·민주시민","배움공책·자기주도","협력 프로젝트"],
 evaluation:["서술·논술형","실기·실습","관찰·구술","프로젝트·발표","토의·토론","포트폴리오"]
};

async function generateCurriculumSentence(kind,keywords,extra={}){
 const g=curGradeStr(), yr=S.school.year||2027, sch=S.school.name||"초등학교";
 const kw=String(keywords||"").trim();
 if(!kw)throw new Error("추천 단어를 누르거나 키워드를 입력해 주세요.");

 const specs={
  analysis:{
   desc:"학년 실태 분석의 '실태' 1문장(30~48자, 명사형/함 음절 종결 예: '~선호도가 높음')과 '시사점 및 교육과정 반영' 1문장(22~40자, 명사형 종결 예: '~강화')",
   schema:'{"status":"실태 1문장","implication":"시사점 및 반영 1문장"}'
  },
  goal:{
   desc:"학년 교육목표 1문장(30~50자, '~한다.' 종결체. 예: '자존감을 바탕으로 건강한 생활 습관을 기르고 자기주도적 문제해결 능력을 키운다.')",
   schema:'{"text":"학년 교육목표 1문장"}'
  },
  priority:{
   desc:"학년 경영 중점의 '경영 중점' 1문구(18~32자, 명사형 종결)와 '실천 내용' 1문구(22~42자, 명사형 종결)",
   schema:'{"focus":"경영 중점 1문구","action":"실천 내용 1문구"}'
  },
  special:{
   desc:`${g}학년 교육 특색 1문구(22~42자, 명사형 종결. 예: '${g}학년 특색: 배움의 즐거움을 나누는 생태·안전·디지털 협력 프로젝트')`,
   schema:'{"text":"학년 교육 특색 1문구"}'
  },
  classFeature:{
   desc:"학급 특색 1문구(18~34자, 명사형 종결. 예: '서로 배려하며 함께 성장하는 배움 공동체')",
   schema:'{"text":"학급 특색 1문구"}'
  },
  evaluation:{
   desc:`${g}학년 ${extra.subject||"교과"} 과정중심 수행평가 '핵심 성취기준·평가요소'(22~42자, 예: '[${g}학년 ${extra.subject||"국어"}] 핵심 개념 이해 및 생활 적용')와 '평가방법'(10~20자, 예: '서술형·실기·관찰평가')`,
   schema:'{"standard":"핵심 성취기준·평가요소","method":"평가방법"}'
  }
 };
 const sp=specs[kind]||specs.goal;
 const prompt=`당신은 대한민국 초등학교 2022 개정 교육과정(${yr}학년도) 학년교육과정 작성 베테랑 교사입니다.
학교: ${sch}, 대상: 초등학교 ${g}학년, 반영 키워드: ${kw}
요구사항:
- ${sp.desc}
- 실제 초등학교 학년교육과정 공문서에 바로 넣을 수 있는 자연스럽고 간결한 어조로 작성하세요.
- 지정된 글자 수(샘플 길이)를 반드시 지키고, 학생 개인정보나 없는 숫자를 지어내지 마세요.
- 설명 없이 아래 JSON 형식만 출력하세요:
${sp.schema}`;

 return callGemini(prompt,{json:true,temperature:0.6});
}

/* 과정중심평가 필수반영사항(MD) 기반 수업·평가 연계 및 피드백·자기평가 초안 생성 */
function buildRuleLessonLink(subject,domain,unit,method,stdText){
 const clean=String(stdText||"").replace(/\[[246][가-힣]{1,3}\d{2}-\d{2}\]\s*/g,"").replace(/\.$/,"").trim();
 const core=clean.length>46?clean.slice(0,46)+"…":clean;
 const m=method||"관찰평가·서술·논술형";
 const modelMap={
  "국어":"문제 해결 수업","수학":"개념 형성·문제 해결 수업","사회":"탐구·토의 수업","도덕":"가치 탐구·실천 수업",
  "과학":"탐구·실험 수업","체육":"기능·경기 수행 수업","음악":"표현·감상 활동 수업","미술":"창의적 표현·감상 수업",
  "영어":"의사소통 중심 수업","실과":"실습·프로젝트 수업","학교자율시간":"프로젝트 탐구 수업"
 };
 const mdl=modelMap[subject]||"학생 참여형 탐구 수업";
 return `[${mdl}, 그와 연계한 평가]\n▪(${mdl}) ${unit?`'${unit}' 단원에서 `:""}${core} 활동을 사전 학습과 연계해 정규 수업 중 수행함.\n⇒(${m}) 과제형(숙제)을 배제하고 수업 시간 내 학습 과정과 산출물을 관찰·기록함. 수행 도중 개별 피드백과 수정·보완 기회 및 자기평가 성찰 기회를 제공함.`;
}

/* 실제 2022 성취기준 원문 기반 상·중·하 3단계 성취수준 초안 생성 (할루시네이션 0% — 원문 그대로 활용) */
function buildRuleRubricFromStandard(stdText,subject,domain,unit,method){
 const clean=String(stdText||"").replace(/\[[246][가-힣]{1,3}\d{2}-\d{2}\]\s*/g,"").replace(/\.$/,"").trim();
 const core=clean.length>56?clean.slice(0,56)+"…":clean;
 const elem=`${core}`;
 return {
  element:elem,
  lessonLink:buildRuleLessonLink(subject||"",domain||"",unit||"",method||"",stdText),
  levels:{
   very:`${core} 활동을 스스로 구체적이고 정확하게 수행하며 이유나 근거를 명확히 제시한다.`,
   good:`${core} 활동의 핵심 내용을 이해하고 대체로 적절하게 수행한다.`,
   effort:`교사나 친구의 안내 및 자료의 도움을 받아 ${core} 활동의 기초적인 부분에 참여한다.`
  }
 };
}

async function generateRubricWithGemini(subject,domain,unit,stdText,method){
 const g=curGradeStr();
 const schema='{"element":"평가요소 1줄","lessonLink":"[수업모형, 그와 연계한 평가]\\n▪(수업 활동) ...\\n⇒(평가·피드백·자기평가) ...","very":"상 수준 수행 특성 1문장","good":"중 수준 수행 특성 1문장","effort":"하 수준 수행 특성 1문장"}';
 const prompt=`당신은 대한민국 초등학교 2022 개정 과정중심평가(교육부훈령 제555호) 전문가입니다.
대상: 초등학교 ${g}학년 ${subject} (${domain} 영역 / 단원: ${unit||"해당 단원"} / 평가방법: ${method||"관찰평가·서술·논술형"})
실제 2022 성취기준 원문: ${stdText}
필수 규칙:
- 반드시 위 성취기준 원문 범위 안에서만 작성 (선행평가·교육과정 밖 출제 금지).
- 과제형(숙제) 금지, 정규 수업 시간 내 수행 + 과정 중 피드백·수정 기회 + 자기평가 성찰을 lessonLink에 반영.
- 점수·등급·석차 금지, 상·중·하 3단계 척도별 수행 특성을 각각 1문장(30~65자, '~한다.' 종결체)으로 작성.
- 설명 없이 아래 JSON만 출력하세요:
${schema}`;
 const r=await callGemini(prompt,{json:true,temperature:0.4});
 return {
  element:r.element||"",
  lessonLink:r.lessonLink||buildRuleLessonLink(subject,domain,unit,method,stdText),
  levels:{very:r.very||"",good:r.good||"",effort:r.effort||""}
 };
}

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

 // [1단계] 학교명, 학년도(파일명 -> 본문 'YYYY학년도' -> 본문 주요 날짜 연도), 교육비전, 학급 경영 조직표
 const schM=text.match(/([가-힣]{2,14}초등학교)/);
 if(schM&&!S.manual.name){S.school.name=schM[1];stepLog[1].push(`학교명: ${schM[1]}`);}
 let detectedYear=null;
 const fnYrM=String(source||"").match(/(20[2-3]\d)\s*(?:학년도|년|_|-)/);
 const txtYrM=text.match(/(20[2-3]\d)\s*학년도/);
 if(fnYrM)detectedYear=+fnYrM[1];
 else if(txtYrM)detectedYear=+txtYrM[1];
 else{
  // 본문에 명시된 YYYY-MM-DD 날짜들의 최빈 연도 감지
  const yrFreq={};
  for(const m of text.matchAll(/\b(20[2-3]\d)[-./](0?[1-9]|1[0-2])[-./](0?[1-9]|[12]\d|3[01])\b/g)){
   yrFreq[m[1]]=(yrFreq[m[1]]||0)+1;
  }
  const topYr=Object.entries(yrFreq).sort((a,b)=>b[1]-a[1])[0];
  if(topYr&&topYr[1]>=2)detectedYear=+topYr[0];
 }
 if(detectedYear&&detectedYear>=2020&&detectedYear<=2040&&detectedYear!==S.school.year){
  applySchoolYear(detectedYear,{fromIntake:true});
  stepLog[1].push(`${detectedYear}학년도 기준 자동 전환(학기·공휴일·일정 맞춤)`);
 }else if(detectedYear){
  stepLog[1].push(`학년도: ${detectedYear}`);
 }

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
