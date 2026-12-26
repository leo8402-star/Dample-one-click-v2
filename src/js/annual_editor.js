/* ---------- 5단계: 연간시간표 설정 (스쿨마스터 핵심 · 연중 상시 관리 화면) ---------- */
let annualState={
 page:0,            // 8주 단위 페이지 인덱스
 brush:"국어",       // 드래그용 과목 ("__reset__" = 기초복원, "__event__" = 행사적용)
 brushCrDom:"",     // 창체 하위영역 ("auto"|"club"|"career"|"")
 selCell:"",        // 작은 시간표 내 클릭 자리바꾸기 선택 셀 ("YYYY-MM-DD|period")
 selDay:"",         // 하루 통째로 맞바꾸기 선택 날짜 ("YYYY-MM-DD")
 hlDeficit:"",      // 통계표 클릭 시 부족 과목 보충 추천 칸 하이라이트 대상
 rangeStart:"",     // 기초시간표 구간 적용 시작일
 rangeEnd:""        // 기초시간표 구간 적용 종료일
};

function setAnnualCell(cls,sem,iso,p,subj,crDom,skipSnap){
 if(!skipSnap&&typeof pushGlobalSnapshot==="function")pushGlobalSnapshot("연간시간표 교시 수정");
 const cs=curClassSem(cls,sem);
 if(!cs.annualOverrides)cs.annualOverrides={};
 if(subj==="__reset__"){
  if(cs.annualOverrides[iso]){
   delete cs.annualOverrides[iso][p];
   if(!Object.keys(cs.annualOverrides[iso]).length)delete cs.annualOverrides[iso];
  }
 }else if(subj==="__event__"){
  const curL=getAnnualData(cls,sem).lessons.find(l=>l.date===iso);
  const curSubj=(curL&&curL.cells[p])||"창체";
  const curMeta=(curL&&curL.cellMeta&&curL.cellMeta[p])||{};
  if(!cs.annualOverrides[iso])cs.annualOverrides[iso]={};
  if(curMeta.kind==="event"){
   const dow=dowOf(iso)-1;
   const baseSubj=(cs.timetable[p]&&cs.timetable[p][dow])||"";
   if(curSubj===baseSubj){
    delete cs.annualOverrides[iso][p];
    if(!Object.keys(cs.annualOverrides[iso]).length)delete cs.annualOverrides[iso];
   }else{
    cs.annualOverrides[iso][p]={subj:curSubj,kind:"edit",note:"",crDom:curSubj==="창체"?(curMeta.crDom||"auto"):""};
   }
  }else{
   cs.annualOverrides[iso][p]={subj:curSubj,kind:"event",note:"행사적용수업",crDom:curSubj==="창체"?(curMeta.crDom||"auto"):""};
  }
 }else{
  if(!cs.annualOverrides[iso])cs.annualOverrides[iso]={};
  const dow=dowOf(iso)-1;
  const baseSubj=(cs.timetable[p]&&cs.timetable[p][dow])||"";
  const isSame=(subj===baseSubj&&!crDom);
  if(isSame){
   delete cs.annualOverrides[iso][p];
   if(!Object.keys(cs.annualOverrides[iso]).length)delete cs.annualOverrides[iso];
  }else{
   cs.annualOverrides[iso][p]={subj,kind:"edit",note:"",crDom:subj==="창체"?(crDom||"auto"):""};
  }
 }
 S.sample=false;invalidateCache();save();
}

function swapAnnualCells(cls,sem,iso1,p1,iso2,p2,skipSnap){
 if(iso1===iso2&&p1===p2)return false;
 const cs=curClassSem(cls,sem);
 const ann=getAnnualData(cls,sem);
 const L1=ann.lessons.find(l=>l.date===iso1);
 const L2=ann.lessons.find(l=>l.date===iso2);
 if(!L1||!L2||p1>=L1.periods||p2>=L2.periods)return false;
 if(!skipSnap&&typeof pushGlobalSnapshot==="function")pushGlobalSnapshot("연간시간표 교시 순서 바꾸기");
 const s1=L1.cells[p1]||"", m1=(L1.cellMeta&&L1.cellMeta[p1])||{kind:"base"};
 const s2=L2.cells[p2]||"", m2=(L2.cellMeta&&L2.cellMeta[p2])||{kind:"base"};
 if(!cs.annualOverrides)cs.annualOverrides={};
 const applyOne=(iso,p,subj,meta)=>{
  const dow=dowOf(iso)-1;
  const baseSubj=(cs.timetable[p]&&cs.timetable[p][dow])||"";
  const isEvent=(meta.kind==="event");
  const crDom=subj==="창체"?(meta.crDom||"auto"):"";
  if(!isEvent&&subj===baseSubj&&!meta.crDom){
   if(cs.annualOverrides[iso]){
    delete cs.annualOverrides[iso][p];
    if(!Object.keys(cs.annualOverrides[iso]).length)delete cs.annualOverrides[iso];
   }
  }else{
   if(!cs.annualOverrides[iso])cs.annualOverrides[iso]={};
   cs.annualOverrides[iso][p]={subj,kind:isEvent?"event":"edit",note:isEvent?(meta.note||"행사적용수업"):"",crDom};
  }
 };
 applyOne(iso1,p1,s2,m2);
 applyOne(iso2,p2,s1,m1);
 S.sample=false;invalidateCache();save();
 return true;
}

function swapAnnualDays(cls,sem,iso1,iso2){
 if(!iso1||!iso2||iso1===iso2)return 0;
 const ann=getAnnualData(cls,sem);
 const L1=ann.lessons.find(l=>l.date===iso1);
 const L2=ann.lessons.find(l=>l.date===iso2);
 if(!L1||!L2)return 0;
 if(typeof pushGlobalSnapshot==="function")pushGlobalSnapshot("연간시간표 하루 통째로 맞바꾸기");
 const cnt=Math.min(L1.periods,L2.periods);
 for(let p=0;p<cnt;p++)swapAnnualCells(cls,sem,iso1,p,iso2,p,true);
 return cnt;
}

function shortSubjCode(name,crDom){
 if(!name)return "";
 if(name==="창체"){
  if(crDom==="auto")return "자";
  if(crDom==="club")return "동";
  if(crDom==="career")return "진";
  return "창";
 }
 const map={
  "국어":"국","사회":"사","도덕":"도","수학":"수","과학":"과","실과":"실",
  "체육":"체","음악":"음","미술":"미","영어":"영",
  "바른 생활":"바","바른생활":"바","슬기로운 생활":"슬","슬기로운생활":"슬",
  "즐거운 생활":"즐","즐거운생활":"즐","학교자율시간":"율"
 };
 return map[name]||name.slice(0,1);
}

/* 학기 전체를 월~금 주간 카드 목록으로 생성 (방학/공휴일/전일행사/휴업일/단축수업 모두 시각화) */
function buildAnnualEditorWeeks(cls,sem){
 const gd=S.grades[String(cls.grade)];
 const cs=curClassSem(cls,sem);
 const [st,en]=semRange(sem);
 const ann=getAnnualData(cls,sem);
 const lessonByDate=new Map(ann.lessons.map(l=>[l.date,l]));
 const evList=S.school.events||[];
 const adjMap=new Map((S.school.dayAdjustments||[]).map(a=>[a.date,a]));
 const maxP=Math.max(...gd.periods,ann.maxP||5,5);

 // 시작일 속한 주의 월요일부터 종료일 속한 주의 금요일까지 주차 생성
 const sp=parseDateStr(st), ep=parseDateStr(en);
 if(!sp||!ep)return {weeks:[],maxP};
 const stDow=dowOf(st);
 const monOff=stDow===0?-6:1-stDow;
 let curMon=addDaysStr(st,monOff);
 const weeks=[];
 let wkNo=1;
 while(curMon<=en&&wkNo<=30){
  const days=[];
  let firstIn="", lastIn="";
  for(let d=0;d<5;d++){
   const iso=addDaysStr(curMon,d);
   const inSem=(iso>=st&&iso<=en);
   if(inSem){if(!firstIn)firstIn=iso;lastIn=iso;}
   const holN=holidayName(iso);
   const dayEvs=evList.filter(e=>e.date===iso);
   const closedEv=dayEvs.find(e=>e.type==="휴업일");
   const fullEv=dayEvs.find(e=>e.type==="전일행사");
   const normalEvs=dayEvs.filter(e=>e.type==="행사");
   const lesson=lessonByDate.get(iso)||null;
   const adj=adjMap.get(iso)||null;
   let dayKind="school";
   let dayLabel="";
   if(!inSem){dayKind="break";dayLabel="방학";}
   else if(holN){dayKind="holiday";dayLabel=holN;}
   else if(closedEv){dayKind="closed";dayLabel=closedEv.name;}
   else if(fullEv){dayKind="fullevent";dayLabel=fullEv.name;}
   days.push({iso,d,inSem,dayKind,dayLabel,lesson,adj,normalEvs,basePeriods:gd.periods[d]||0});
  }
  const fStr=firstIn||curMon, lStr=lastIn||addDaysStr(curMon,4);
  const fp=parseDateStr(fStr), lp=parseDateStr(lStr);
  const label=`${fp.m}.${fp.d}~${lp.m}.${lp.d}`;
  weeks.push({wkNo:wkNo++,mon:curMon,fri:addDaysStr(curMon,4),label,days});
  curMon=addDaysStr(curMon,7);
 }
 return {weeks,maxP};
}

function renderAnnualEditorTab(){
 const cls=curClass(), gd=curGradeObj(), sem=curSem(), cs=curClassSem(cls,sem);
 const d1=getAnnualData(cls,1), d2=getAnnualData(cls,2);
 const crDoms=(gd.creative&&gd.creative.domains)||[];
 const crP1=[0,1,2].map(i=>crDoms[i]?+crDoms[i].sem1||0:0);
 const crP2=[0,1,2].map(i=>crDoms[i]?+crDoms[i].sem2||0:0);
 const crA1=[d1.crSubCounts.auto,d1.crSubCounts.club,d1.crSubCounts.career];
 const crA2=[d2.crSubCounts.auto,d2.crSubCounts.club,d2.crSubCounts.career];

 const [st,en]=semRange(sem);
 if(!annualState.rangeStart||!annualState.rangeStart.startsWith(String(S.school.year)))annualState.rangeStart=st;
 if(!annualState.rangeEnd||!annualState.rangeEnd.startsWith(String(S.school.year)))annualState.rangeEnd=en;

 // 브러시 기본값 검증
 const subjNames=gd.subjects.map(s=>s.name);
 if(annualState.brush!=="__reset__"&&annualState.brush!=="__event__"&&!subjNames.includes(annualState.brush)){
  annualState.brush=subjNames[0]||"국어";annualState.brushCrDom="";
 }

 // 통계표 데이터
 const statCols=gd.subjects.map(s=>{
  const a1=d1.counts[s.name]||0, p1=+s.plan1||0, a2=d2.counts[s.name]||0, p2=+s.plan2||0;
  return {name:s.name,a1,p1,df1:a1-p1,a2,p2,df2:a2-p2,aT:a1+a2,pT:p1+p2,dfT:(a1+a2)-(p1+p2)};
 });
 const sumA1=statCols.reduce((a,c)=>a+c.a1,0), sumP1=statCols.reduce((a,c)=>a+c.p1,0);
 const sumA2=statCols.reduce((a,c)=>a+c.a2,0), sumP2=statCols.reduce((a,c)=>a+c.p2,0);
 const diffCell=v=>{
  const clsN=v===0?"ae-diff-ok":v>0?"ae-diff-plus":"ae-diff-minus";
  return `<td class="${clsN}">${v>0?"+":""}${v}</td>`;
 };

 // 8주 페이지 분할
 const {weeks,maxP}=buildAnnualEditorWeeks(cls,sem);
 const pageSize=8;
 const pageCount=Math.max(1,Math.ceil(weeks.length/pageSize));
 if(annualState.page>=pageCount)annualState.page=pageCount-1;
 if(annualState.page<0)annualState.page=0;
 const pageWeeks=weeks.slice(annualState.page*pageSize,(annualState.page+1)*pageSize);
 const rangeTabs=Array.from({length:pageCount},(_,pi)=>{
  const sub=weeks.slice(pi*pageSize,(pi+1)*pageSize);
  if(!sub.length)return null;
  const f=parseDateStr(sub[0].mon), l=parseDateStr(sub[sub.length-1].fri);
  return {pi,label:`${sub[0].wkNo}~${sub[sub.length-1].wkNo}주 (${f.m}.${f.d}~${l.m}.${l.d})`};
 }).filter(Boolean);

 // 우측 패널: 단축/연장수업, 재량휴업일, 행사 현황
 const semAdjs=(S.school.dayAdjustments||[]).filter(a=>a.date>=st&&a.date<=en).sort((a,b)=>a.date.localeCompare(b.date));
 const semClosed=(S.school.events||[]).filter(e=>e.type==="휴업일"&&e.date>=st&&e.date<=en).sort((a,b)=>a.date.localeCompare(b.date));
 const semEvents=(S.school.events||[]).filter(e=>e.type!=="휴업일"&&e.date>=st&&e.date<=en).sort((a,b)=>a.date.localeCompare(b.date));
 const ovCount=Object.values(cs.annualOverrides||{}).reduce((a,d)=>a+Object.keys(d||{}).length,0);
 const curDiffSum=(sem===1?statCols.reduce((a,c)=>a+Math.abs(c.df1),0):statCols.reduce((a,c)=>a+Math.abs(c.df2),0));

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">5단계.</span> ${classLabel(cls)} 연간시간표 설정 <span class="pill ${curDiffSum===0?"ok":"warn"}" style="vertical-align:middle">${sem}학기 ${curDiffSum===0?"시수 일치":"증감 조정 필요"}</span></h2>
   <p class="hint">기초시간표(4단계)와 학사일정(2단계)을 바탕으로 실제 수업 날짜·교시를 1년 내내 관리합니다. <b>각 주의 제목(1주, 2주…)을 누르면 그 주의 주간학습안내</b>가 열려 전담·행사 음영, 즉시 수정, HWPX 저장·바로 인쇄를 할 수 있습니다.</p>
  </div>
  <div class="page-tools">
   <button type="button" class="btn navy sm" id="aeAutoBalanceBtn">✨ ${sem}학기 연간시수 자동맞추기</button>
   <button type="button" class="btn good sm" id="aeCopyGradeBtn">📋 동학년 전 반 일괄적용</button>
   ${exportBarHtml("annual")}
  </div>
 </div>

 <!-- 1. 상단 <연간시수 통계표> (스쿨마스터 핵심 현황판 · 과목명 클릭 시 바로 칠하기 선택) -->
 <div class="card" style="padding:12px 14px;margin-bottom:12px">
  <div class="flex-between" style="margin-bottom:8px">
   <div class="inline-row" style="gap:8px">
    <h3 style="margin:0;font-size:15px">연간시수 통계표 (${S.school.year}학년도 · 1학기 ${d1.lessons.length}일 / 2학기 ${d2.lessons.length}일)</h3>
    <span class="small">수정된 교시: <b>${ovCount}칸</b> · 과목명 클릭 시 <b>보충 추천 칸(전담 제외)</b>이 초록색으로 표시됩니다.</span>
   </div>
   <div class="inline-row" style="gap:6px">
    <span class="small" style="font-weight:700">기초시간표 구간 적용:</span>
    <input id="aeRangeStart" type="date" value="${annualState.rangeStart}" style="width:132px;min-height:30px;padding:3px 6px;font-size:12.5px">
    <span class="small">~</span>
    <input id="aeRangeEnd" type="date" value="${annualState.rangeEnd}" style="width:132px;min-height:30px;padding:3px 6px;font-size:12.5px">
    <button type="button" class="btn sm sub" id="aeApplyBaseRangeBtn">구간 초기화</button>
   </div>
  </div>
  <div class="tbl-wrap"><table class="ae-stat-tbl">
   <thead>
    <tr>
     <th style="min-width:74px">구분</th>
     ${statCols.map(c=>`<th class="ae-stat-th ${annualState.hlDeficit===c.name?"ae-hl-on":""}" data-ae-hl="${esc(c.name)}" data-ae-brush="${esc(c.name)}|" title="클릭: [${esc(c.name)}] 보충 추천 칸 하이라이트 · 드래그: 시간표에 바로 투입">${esc(c.name==="학교자율시간"?"자율시간":c.name.replace(" 생활","생"))}</th>`).join("")}
     <th class="ae-cr-th" data-ae-brush="창체|auto">자율</th>
     <th class="ae-cr-th" data-ae-brush="창체|club">동아</th>
     <th class="ae-cr-th" data-ae-brush="창체|career">진로</th>
     <th style="background:#e6f4ea;color:#1b5e20">합계</th>
    </tr>
   </thead>
   <tbody>
    <tr class="${sem===1?"ae-active-sem":""}"><td><b>1학기 실제</b></td>${statCols.map(c=>`<td><b>${c.a1}</b></td>`).join("")}<td>${crA1[0]}</td><td>${crA1[1]}</td><td>${crA1[2]}</td><td style="background:#eef8f0"><b>${sumA1}</b></td></tr>
    <tr class="ae-sub-row"><td>(1학기 기준)</td>${statCols.map(c=>`<td>${c.p1}</td>`).join("")}<td>${crP1[0]}</td><td>${crP1[1]}</td><td>${crP1[2]}</td><td>${sumP1}</td></tr>
    <tr><td><b>1학기 증감</b></td>${statCols.map(c=>diffCell(c.df1)).join("")}${diffCell(crA1[0]-crP1[0])}${diffCell(crA1[1]-crP1[1])}${diffCell(crA1[2]-crP1[2])}${diffCell(sumA1-sumP1)}</tr>
    <tr class="${sem===2?"ae-active-sem":""}"><td><b>2학기 실제</b></td>${statCols.map(c=>`<td><b>${c.a2}</b></td>`).join("")}<td>${crA2[0]}</td><td>${crA2[1]}</td><td>${crA2[2]}</td><td style="background:#eef8f0"><b>${sumA2}</b></td></tr>
    <tr class="ae-sub-row"><td>(2학기 기준)</td>${statCols.map(c=>`<td>${c.p2}</td>`).join("")}<td>${crP2[0]}</td><td>${crP2[1]}</td><td>${crP2[2]}</td><td>${sumP2}</td></tr>
    <tr><td><b>2학기 증감</b></td>${statCols.map(c=>diffCell(c.df2)).join("")}${diffCell(crA2[0]-crP2[0])}${diffCell(crA2[1]-crP2[1])}${diffCell(crA2[2]-crP2[2])}${diffCell(sumA2-sumP2)}</tr>
    <tr class="sum-row"><td>연간 (실제/기준)</td>${statCols.map(c=>`<td title="실제 ${c.aT} / 기준 ${c.pT}">${c.aT}<span class="small">/${c.pT}</span></td>`).join("")}
     <td>${crA1[0]+crA2[0]}</td><td>${crA1[1]+crA2[1]}</td><td>${crA1[2]+crA2[2]}</td><td><b>${sumA1+sumA2}</b><span class="small">/${sumP1+sumP2}</span></td></tr>
   </tbody>
  </table></div>
 </div>

 <!-- 2. 과목 드래그 팔레트 (끌어다 시간표 칸에 놓기 · 시간표 안에서는 클릭 2번으로 바로 순서 바꾸기) -->
 <div class="ae-brush-bar">
  <span class="small" style="font-weight:800;color:var(--navy)">✋ 드래그해서 넣기:</span>
  ${gd.subjects.filter(s=>s.name!=="창체").map(s=>`<button type="button" class="ae-chip" draggable="true" style="--c:${COLORS[s.name]||"#e8ecf5"}" data-ae-drag="${esc(s.name)}|" title="아래 시간표 칸으로 끌어다(드래그) 놓으세요">${esc(s.name)}</button>`).join("")}
  <button type="button" class="ae-chip" draggable="true" style="--c:#fde6c4" data-ae-drag="창체|auto">창체·자율</button>
  <button type="button" class="ae-chip" draggable="true" style="--c:#f5d8e6" data-ae-drag="창체|club">창체·동아</button>
  <button type="button" class="ae-chip" draggable="true" style="--c:#d6eef8" data-ae-drag="창체|career">창체·진로</button>
  <button type="button" class="ae-chip" draggable="true" style="--c:#cfe7ff" data-ae-drag="__event__|">📌 행사적용수업</button>
  <button type="button" class="ae-chip" draggable="true" style="--c:#f1f3f5" data-ae-drag="__reset__|">↺ 기초시간표 복원</button>
 </div>
 ${annualState.hlDeficit?`<div class="notice ok flex-between" style="margin:0 0 10px;padding:7px 12px;font-size:13px">
  <span>🟢 <b>[${esc(annualState.hlDeficit)}] 보충 추천 칸 하이라이트 중</b> (전담·행사 교시 보호) — 초록 테두리 칸을 클릭하면 바로 <b>${esc(annualState.hlDeficit)}</b>으로 채워집니다.</span>
  <button type="button" class="btn sm sub" id="aeCancelHlBtn">하이라이트 해제</button>
 </div>`:""}
 ${annualState.selDay?`<div class="notice info flex-between" style="margin:0 0 10px;padding:7px 12px;font-size:13px">
  <span>📅 <b>하루 통째로 맞바꾸기 선택됨:</b> ${annualState.selDay.slice(5)}(${DAYS[dowOf(annualState.selDay)-1]||""}) — 맞바꿀 다른 날짜의 <b>요일 제목(월·화·수·목·금)</b>을 클릭하세요.</span>
  <button type="button" class="btn sm sub" id="aeCancelDayBtn">선택 해제</button>
 </div>`:""}
 ${annualState.selCell?(()=>{
  const [si,sp]=annualState.selCell.split("|");
  const sDow=dowOf(si)-1;
  const sL=getAnnualData(cls,sem).lessons.find(l=>l.date===si);
  const sSubj=(sL&&sL.cells[+sp])||"";
  return `<div class="notice info flex-between" style="margin:0 0 10px;padding:7px 12px;font-size:13px">
   <span>🔄 <b>순서 바꾸기 선택됨:</b> ${si.slice(5)}(${DAYS[sDow]||""}) ${+sp+1}교시 <b>[${esc(sSubj||"빈칸")}]</b> — 바꿀 다른 시간표 칸을 클릭하면 바로 순서가 바뀝니다.</span>
   <button type="button" class="btn sm sub" id="aeCancelSwapBtn">선택 해제</button>
  </div>`;
 })():(!annualState.hlDeficit&&!annualState.selDay?`<div class="small" style="margin:-6px 0 10px;color:var(--ink2)">💡 <b>사용법:</b> 위 과목 칩을 <b>드래그</b>해 칸에 놓기 · 시간표 칸 <b>2번 클릭(또는 드래그)</b>으로 순서 바꾸기 · <b>요일 제목 2번 클릭</b>으로 하루 통째로 맞바꾸기 · 통계표 과목명 클릭으로 보충 추천 칸 보기</div>`:"")}

 <!-- 3. 본문 2단: 좌측 8주 연간시간표 그리드 + 우측 단축·휴업·행사 패널 -->
 <div class="ae-layout">
  <div class="ae-main">
   <div class="ae-range-tabs">
    <button type="button" class="btn sm sub" id="aePrevPage" ${annualState.page<=0?"disabled":""}>◀ 이전</button>
    <div class="ae-range-pills">
     ${rangeTabs.map(rt=>`<button type="button" class="ae-range-btn ${rt.pi===annualState.page?"on":""}" data-ae-page="${rt.pi}">${rt.label}</button>`).join("")}
    </div>
    <button type="button" class="btn sm sub" id="aeNextPage" ${annualState.page>=pageCount-1?"disabled":""}>다음 ▶</button>
   </div>

   <div class="ae-weeks-grid">
    ${(()=>{
     const surplusSet=new Set(statCols.filter(c=>(sem===1?c.df1:c.df2)>0).map(c=>c.name));
     const specLock=new Set(Object.entries(cs.assignments||{}).filter(([,a])=>a&&(a.teacherId||a.roomId)).map(([k])=>k));
     return pageWeeks.map(w=>`<div class="ae-wk-card">
     <div class="ae-wk-head" data-ae-open-week="${w.mon}|${w.wkNo}" role="button" tabindex="0" title="클릭하면 ${w.wkNo}주(${w.label}) 주간학습안내가 열립니다">
      <span><b>${w.wkNo}주</b> <span class="ae-wk-dates">(${w.label})</span></span>
      <span class="ae-wk-guide-btn">📄 주간안내</span>
     </div>
     <table class="ae-wk-tbl">
      <thead>
       <tr>
        <th class="ae-pcol"></th>
        ${w.days.map(dy=>{
         const p=parseDateStr(dy.iso);
         const isSchool=dy.dayKind==="school"&&!!dy.lesson;
         const isDaySel=(annualState.selDay===dy.iso);
         const hCls=(dy.dayKind==="holiday"?"ae-dh-hol":dy.dayKind==="closed"?"ae-dh-closed":dy.dayKind==="fullevent"?"ae-dh-full":dy.dayKind==="break"?"ae-dh-break":"")+(isDaySel?" ae-day-sel":"");
         return `<th class="${hCls}" ${isSchool?`data-ae-day="${dy.iso}"`:""} title="${dy.iso} (${DAYS[dy.d]})${dy.dayLabel?" · "+esc(dy.dayLabel):isSchool?" — 클릭하면 다른 날과 하루 통째로 맞바꿀 수 있습니다":""}">${DAYS[dy.d]}<div class="ae-dnum">${p.d}</div></th>`;
        }).join("")}
       </tr>
      </thead>
      <tbody>
       ${Array.from({length:maxP},(_,pi)=>`<tr>
        <th class="ae-pcol">${pi+1}</th>
        ${w.days.map(dy=>{
         if(dy.dayKind==="break")return `<td class="ae-cell ae-c-break" title="${dy.iso} 방학/학기외"></td>`;
         if(dy.dayKind==="holiday")return `<td class="ae-cell ae-c-hol" title="${dy.iso} ${esc(dy.dayLabel)}">${pi===0?"공":pi===1?"휴":pi===2?"일":""}</td>`;
         if(dy.dayKind==="closed")return `<td class="ae-cell ae-c-closed" title="${dy.iso} ${esc(dy.dayLabel)}">${pi===0?"휴":pi===1?"업":""}</td>`;
         if(dy.dayKind==="fullevent")return `<td class="ae-cell ae-c-full" title="${dy.iso} ${esc(dy.dayLabel)}">${pi===0?"행":pi===1?"사":""}</td>`;
         const L=dy.lesson;
         if(!L||pi>=L.periods){
          const isCut=L&&pi<dy.basePeriods;
          return `<td class="ae-cell ${isCut?"ae-c-cut":"ae-c-empty"}" title="${dy.iso} ${pi+1}교시 ${isCut?"(단축수업 미운영)":"(수업 없음)"}">${isCut?"—":""}</td>`;
         }
         const subj=L.cells[pi]||"";
         const meta=(L.cellMeta&&L.cellMeta[pi])||{kind:"base"};
         const code=shortSubjCode(subj,meta.crDom);
         const cellKey=`${dy.iso}|${pi}`;
         const isSel=(annualState.selCell===cellKey);
         const isSpecSlot=specLock.has(dy.d+"-"+pi);
         const isCand=!!(annualState.hlDeficit&&subj!==annualState.hlDeficit&&!isSpecSlot&&meta.kind!=="event"&&(surplusSet.size?surplusSet.has(subj):true));
         const cCls=(meta.kind==="event"?"ae-c-event":meta.kind==="edit"?"ae-c-edit":"ae-c-base")+(isSel?" ae-c-sel":"")+(isCand?" ae-c-cand":"");
         const bg=meta.kind==="base"&&subj?(COLORS[subj]||"#fff"):"";
         const tip=`${dy.iso} (${DAYS[dy.d]}) ${pi+1}교시 · ${subj||"빈칸"}${isCand?` [클릭해 ${annualState.hlDeficit}으로 보충]`:""}${meta.kind==="edit"?" [수정됨: 원 "+meta.baseSubj+"]":""}${meta.note?" ("+meta.note+")":""}${L.event?" · 행사:"+L.event:""}`;
         return `<td class="ae-cell ${cCls}" draggable="true" ${bg?`style="background:${bg}"`:""} data-ae-cell="${cellKey}" ${isCand?'data-ae-cand="1"':""} title="${esc(tip)}">${esc(code)}</td>`;
        }).join("")}
       </tr>`).join("")}
      </tbody>
     </table>
    </div>`).join("");
    })()}
   </div>

   <div class="ae-legend">
    <span><i class="ae-sw" style="background:#fff;border:1px solid #cbd5e1"></i>일반수업</span>
    <span><i class="ae-sw ae-c-edit"></i>기초시간표와 다름(수정)</span>
    <span><i class="ae-sw ae-c-event"></i>행사적용수업</span>
    <span><i class="ae-sw ae-c-full"></i>전일행사</span>
    <span><i class="ae-sw ae-c-closed"></i>재량휴업일</span>
    <span><i class="ae-sw ae-c-hol"></i>공휴일</span>
    <span><i class="ae-sw ae-c-break"></i>방학·학기외</span>
    <span><i class="ae-sw ae-c-cut"></i>단축미운영</span>
   </div>
  </div>

  <!-- 우측 패널: 단축·연장 / 재량휴업일 / 행사 현황 -->
  <div class="ae-side">
   <div class="card" style="padding:11px 12px;margin-bottom:10px">
    <h3 style="margin:0 0 8px;font-size:14px">단축 · 연장 수업 (${semAdjs.length}건)</h3>
    <div class="inline-row" style="gap:4px;margin-bottom:7px">
     <input id="aeAdjDate" type="date" value="${st}" style="flex:1;min-width:112px;min-height:30px;padding:3px 5px;font-size:12px">
     <input id="aeAdjPeriods" type="number" min="1" max="8" value="4" style="width:52px;min-height:30px;padding:3px 5px;font-size:12px" title="운영 교시 수">
     <input id="aeAdjReason" placeholder="사유" style="width:82px;min-height:30px;padding:3px 6px;font-size:12px">
     <button type="button" class="btn sm" id="aeAddAdjBtn" style="min-height:30px;padding:3px 8px">+</button>
    </div>
    <div class="ae-side-list">
     ${semAdjs.map(a=>`<div class="ae-side-item">
      <span><b>${a.date.slice(5)}</b> · ${a.periods}교시 <span class="small">${esc(a.reason||"")}</span></span>
      <button type="button" class="btn sm sub" style="min-height:22px;padding:0 6px;font-size:11px" data-ae-del-adj="${a.date}">×</button>
     </div>`).join("")||'<div class="small" style="padding:4px 0">등록된 단축·연장수업 없음</div>'}
    </div>
   </div>

   <div class="card" style="padding:11px 12px;margin-bottom:10px">
    <h3 style="margin:0 0 8px;font-size:14px">재량휴업일 · 휴업일 (${semClosed.length}건)</h3>
    <div class="ae-side-list">
     ${semClosed.map(e=>`<div class="ae-side-item">
      <span><b>${e.date.slice(5)}</b> ${esc(e.name)}</span>
      <button type="button" class="btn sm sub" style="min-height:22px;padding:0 6px;font-size:11px" data-ae-del-ev="${e.date}|${esc(e.name)}">×</button>
     </div>`).join("")||'<div class="small" style="padding:4px 0">등록된 휴업일 없음</div>'}
    </div>
   </div>

   <div class="card" style="padding:11px 12px">
    <h3 style="margin:0 0 8px;font-size:14px">《 행사 현황 》 (${semEvents.length}건)</h3>
    <div class="inline-row" style="gap:4px;margin-bottom:7px">
     <input id="aeEvDate" type="date" value="${st}" style="width:118px;min-height:30px;padding:3px 5px;font-size:12px">
     <input id="aeEvName" placeholder="행사명" style="flex:1;min-width:80px;min-height:30px;padding:3px 6px;font-size:12px">
     <select id="aeEvType" style="width:74px;min-height:30px;padding:3px 4px;font-size:12px"><option>행사</option><option>전일행사</option><option>휴업일</option></select>
     <button type="button" class="btn sm" id="aeAddEvBtn" style="min-height:30px;padding:3px 8px">+</button>
    </div>
    <div class="ae-side-list" style="max-height:270px">
     ${semEvents.map(e=>`<div class="ae-side-item">
      <span><b>${e.date.slice(5)}</b> <span class="pill ${e.type==="전일행사"?"info":"ok"}" style="font-size:10.5px;padding:0 5px">${esc(e.type)}</span> ${esc(e.name)}</span>
      <button type="button" class="btn sm sub" style="min-height:22px;padding:0 6px;font-size:11px" data-ae-del-ev="${e.date}|${esc(e.name)}">×</button>
     </div>`).join("")||'<div class="small" style="padding:4px 0">등록된 행사 없음</div>'}
    </div>
   </div>
  </div>
 </div>

 ${stepFooterHtml(4)}`;
}
