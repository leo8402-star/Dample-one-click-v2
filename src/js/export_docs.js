/* ---------- 19종 교육과정 문서 생성기 (HWPX · XLSX · PDF 통합 · 각종 진도표 완비) ---------- */
const DOC_CATALOG=[
 {id:"eval",label:"전교 교육과정 편성·시수·오류점검 총괄표 (1~6학년)",landscape:false,group:"학교 전체",semSplit:false},
 {id:"curriculum",label:"학년 교육과정 편성·운영 계획 (Ⅰ~Ⅴ장 전체)",landscape:false,group:"학년 교육과정",semSplit:false,tpl:"경운초 원본양식"},
 {id:"assessment",label:"교과학습 과정중심 평가계획서 (샘플 양식 · 학교알리미 표준)",landscape:false,group:"학년 교육과정",semSplit:true,tpl:"평가계획표 원본양식"},
 {id:"plan",label:"학년·학년군 시수 편성표 (자율화 증감율)",landscape:false,group:"편성·학사",semSplit:false},
 {id:"events",label:"연간 학사일정 및 단축·연장수업표",landscape:false,group:"편성·학사",semSplit:false},
 {id:"classes",label:"학년·전교 학급별 기초시간표",landscape:false,group:"시간표·전담",semSplit:true},
 {id:"teachers",label:"전교 전담교사별 시간표 및 시수 집계",landscape:false,group:"시간표·전담",semSplit:true},
 {id:"rooms",label:"특별실별 사용 시간표",landscape:false,group:"시간표·전담",semSplit:true},
 {id:"annual",label:"연간시간표 및 연간시수 통계표",landscape:false,group:"시간표·전담",semSplit:true},
 {id:"weekly",label:"주간학습안내 (선택 주)",landscape:false,group:"시간표·전담",semSplit:false},
 {id:"progress_annual_grid",label:"교육과정 연간지도 계획 진도표 (3과목 묶음 주차별 · 1·2학기)",landscape:false,group:"각종 진도표",semSplit:false},
 {id:"progress",label:"교과·창체 전 과목 차시별 상세 진도표 (진도표 샘플 양식)",landscape:false,group:"각종 진도표",semSplit:true,tpl:"진도표 원본양식"},
 {id:"progress_unit",label:"교과별 단원·차시 요약 진도표 (1·2학기 한눈에 보기)",landscape:false,group:"각종 진도표",semSplit:false},
 {id:"progress_subject",label:"교과별 단독 진도표 (선택 과목 · 진도표 샘플 양식)",landscape:false,group:"각종 진도표",semSplit:true,tpl:"진도표 원본양식"},
 {id:"progress_creative",label:"창의적 체험활동 학기별 차시 진도표 (진도표 샘플 양식)",landscape:false,group:"각종 진도표",semSplit:true,tpl:"진도표 원본양식"},
 {id:"creative",label:"창의적 체험활동(3영역) 운영계획",landscape:false,group:"창체·안전·범교과",semSplit:true},
 {id:"safety",label:"학교안전교육 7대 표준안(51차시) 계획",landscape:false,group:"창체·안전·범교과",semSplit:false},
 {id:"topics",label:"범교과 학습주제·의무교육 지도계획",landscape:false,group:"창체·안전·범교과",semSplit:false},
 {id:"projects",label:"교육과정 재구성·프로젝트 학습 계획",landscape:false,group:"진도·프로젝트",semSplit:false}
];

function todayCompact(){
 const d=new Date();
 return d.getFullYear()+String(d.getMonth()+1).padStart(2,"0")+String(d.getDate()).padStart(2,"0");
}
function triggerBlobDownload(name,blob){
 const url=URL.createObjectURL(blob);
 const a=document.createElement("a");
 a.href=url;a.download=name;a.style.display="none";
 document.body.appendChild(a);a.click();a.remove();
 return url;
}

/* ---------- HTML 문서 조각 빌더 ---------- */
function docEvalHtml(){
 const ev=evaluateSchool();
 const rows=ev.byGrade.map(g=>{
  const st=id=>{const x=g.items.find(i=>i.id===id);return x?(x.state==="ok"?"충족":x.state==="warn"?"확인":"오류"):"-";};
  return `<tr><td><b>${g.grade}학년</b></td><td>${g.classCount}학급</td><td><b>${g.statusText}</b></td>
   <td>${g.planSum}</td><td>${st("hours")}</td><td>${st("autonomy")}</td><td>${st("creative")}</td>
   <td>${g.safety.totalActual}/51 (${st("safety")})</td><td>${st("topics")}</td><td>${st("timetable")}</td></tr>`;
 }).join("");
 const detail=ev.byGrade.map(g=>`<h3>${g.grade}학년 편성·오류 점검 상세 (${g.statusText})</h3>
  <table><thead><tr><th>점검 항목</th><th>상태</th><th>세부 확인 내용</th></tr></thead><tbody>
  ${g.items.map(it=>`<tr><td class="left">${esc(it.name)}</td><td>${it.state==="ok"?"충족":it.state==="warn"?"확인":"오류"}</td><td class="left">${esc(it.msg)}</td></tr>`).join("")}
  </tbody></table>`).join("");
 return `<h1>${esc(S.school.name||"초등학교")} ${S.school.year}학년도 전교 교육과정 편성·오류점검 총괄표</h1>
  <p style="text-align:center">전체 학급: ${ev.totalClasses}학급 · 이상 없는 학년: ${ev.cleanGrades}/6 · 편성 오류: ${ev.totalErrors}건 · 전담·특별실 충돌: ${ev.conflicts.length}건</p>
  <h2>1. 전교(1~6학년) 교육과정 편성 현황</h2>
  <table><thead><tr><th>학년</th><th>학급</th><th>점검결과</th><th>연간시수</th><th>2022시수</th><th>자율시간</th><th>창체3영역</th><th>안전51차시</th><th>범교과</th><th>시간표·전담</th></tr></thead>
  <tbody>${rows}</tbody></table>
  ${ev.conflicts.length?`<h3>전교 전담·특별실 충돌 목록 (${ev.conflicts.length}건)</h3><ul>${ev.conflicts.map(c=>`<li>${esc(c)}</li>`).join("")}</ul>`:""}
  <h2 class="page-break">2. 학년별 세부 점검 내역</h2>${detail}`;
}

function docPlanHtml(grade){
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], pair=bandPairOf(grade), bKey=bandKeyOf(grade), bStd=BAND_STANDARDS_2022[bKey];
 const cls=classesOfGrade(grade)[0]||curClass();
 const ann1=getAnnualData(cls,1), ann2=getAnnualData(cls,2);
 let sumB=0,sumD=0,sum1=0,sum2=0,sumAnn=0,sumW=0;
 const rows=gd.subjects.map(s=>{
  const ann=(+s.plan1||0)+(+s.plan2||0), diff=ann-(+s.base||0);
  const pct=s.base>0?((diff/s.base)*100).toFixed(1)+"%":"-";
  sumB+=+s.base||0;sumD+=diff;sum1+=+s.plan1||0;sum2+=+s.plan2||0;sumAnn+=ann;sumW+=+s.weekly||0;
  return `<tr><td>${esc(s.group||"교과")}</td><td class="left"><b>${esc(s.name)}</b></td><td>${s.base||"-"}</td>
   <td>${diff>0?"+":""}${diff}</td><td><b>${ann}</b></td><td>${pct}</td>
   <td>${s.plan1}</td><td>${s.plan2}</td><td>${s.weekly}</td><td>${esc(s.publisher||"미선택")}</td></tr>`;
 }).join("");
 const sumPct=sumB>0?(((sumAnn-sumB)/sumB)*100).toFixed(1)+"%":"-";

 // 학년군 2년 합계표
 const bandNames=Object.keys(bStd.subjects);
 let bPrevT=0,bCurT=0,bSumT=0,bStdT=0;
 const bandRows=bandNames.map(n=>{
  const isSecond=(grade===pair[1]);
  const sObj=gd.subjects.find(x=>x.name===n);
  const curY=sObj?(+sObj.plan1||0)+(+sObj.plan2||0):0;
  const otherGrade=isSecond?pair[0]:pair[1];
  const otherObj=S.grades[otherGrade]&&S.grades[otherGrade].subjects.find(x=>x.name===n);
  const otherY=otherObj?(+otherObj.plan1||0)+(+otherObj.plan2||0):(gd.prevYearPlans[n]||0);
  const y1=isSecond?otherY:curY, y2=isSecond?curY:otherY;
  const tot=y1+y2, std=bStd.subjects[n]||0, dev=tot-std;
  bPrevT+=y1;bCurT+=y2;bSumT+=tot;bStdT+=std;
  return `<tr><td class="left"><b>${esc(n)}</b></td><td>${y1}</td><td>${y2}</td><td><b>${tot}</b></td><td>${std}</td><td>${dev>0?"+":""}${dev}</td></tr>`;
 }).join("");

 return `<h2>${grade}학년 교육과정 편제와 시간 배당 (2022 개정)</h2>
  <p>1학기 확보 가능 시수 ${ann1.cap}시간(수업일 ${ann1.lessons.length}일) · 2학기 확보 가능 시수 ${ann2.cap}시간(수업일 ${ann2.lessons.length}일) · 학교자율시간: ${gd.autonomy.enabled?`${esc(gd.autonomy.title)} (${gd.autonomy.hours}시간)`:"미편성"}</p>
  <table><thead><tr><th>영역</th><th>교과(군)</th><th>기준시수</th><th>시수증감</th><th>배당시수(연간)</th><th>자율화 증감율</th><th>1학기</th><th>2학기</th><th>주당</th><th>출판사</th></tr></thead>
  <tbody>${rows}<tr class="sum-row"><td colspan="2">계</td><td>${sumB}</td><td>${sumD>0?"+":""}${sumD}</td><td>${sumAnn}</td><td>${sumPct}</td><td>${sum1}</td><td>${sum2}</td><td>${sumW}</td><td>-</td></tr></tbody></table>
  <h3>${pair[0]}~${pair[1]}학년군 2년 총량 시수 점검표</h3>
  <table><thead><tr><th>교과</th><th>${pair[0]}학년</th><th>${pair[1]}학년</th><th>학년군 합계</th><th>2022 기준총량</th><th>편차</th></tr></thead>
  <tbody>${bandRows}<tr class="sum-row"><td>합계</td><td>${bPrevT}</td><td>${bCurT}</td><td>${bSumT}</td><td>${bStdT}</td><td>${bSumT-bStdT>0?"+":""}${bSumT-bStdT}</td></tr></tbody></table>`;
}

function docEventsHtml(){
 const allHol=[...holidaysInRange(S.school.sem1Start,S.school.sem1End),...holidaysInRange(S.school.sem2Start,S.school.sem2End)];
 const adjMap={};(S.school.dayAdjustments||[]).forEach(a=>adjMap[a.date]=a);
 const rows=[...(S.school.events||[]),...allHol].sort((a,b)=>a.date.localeCompare(b.date));
 return `<h2>${S.school.year}학년도 연간 학사일정 및 단축·연장수업</h2>
  <p>1학기: ${S.school.sem1Start} ~ ${S.school.sem1End} · 2학기: ${S.school.sem2Start} ~ ${S.school.sem2End}</p>
  <table><thead><tr><th>날짜</th><th>요일</th><th>행사·일정명</th><th>구분</th><th>수업여부</th><th>단축·연장</th></tr></thead><tbody>
  ${rows.map(e=>{
   const noC=e.type==="휴업일"||e.type==="전일행사"||e.type==="공휴일";
   const adj=adjMap[e.date];
   return `<tr><td>${e.date}</td><td>${"일월화수목금토"[dowOf(e.date)]||"-"}</td><td class="left">${esc(e.name)}</td>
    <td>${esc(e.type)}</td><td>${noC?"없음":"있음"}</td><td>${adj?`${adj.periods}교시(${esc(adj.reason||"조정")})`:"-"}</td></tr>`;
  }).join("")}</tbody></table>`;
}

function docClassesHtml(onlyGrade,semOverride){
 const list=onlyGrade?classesOfGrade(onlyGrade):S.classes;
 const sem=semOverride||curSem();
 return `<h2>${onlyGrade?onlyGrade+"학년 ":"전교 "}학급별 기초시간표 (${sem}학기)</h2>`+list.map(c=>{
  const gd=S.grades[String(c.grade)], cs=curClassSem(c,sem);
  const maxP=Math.max(...gd.periods,5);
  return `<h3>${classLabel(c)} (담임: ${esc(c.teacher||"미지정")})</h3>
   <table><thead><tr><th>교시</th>${DAYS.map(d=>`<th>${d}요일</th>`).join("")}</tr></thead><tbody>
   ${Array.from({length:maxP},(_,p)=>`<tr><th>${p+1}교시</th>${DAYS.map((_,d)=>{
    if(p>=gd.periods[d])return `<td>-</td>`;
    const v=(cs.timetable[p]&&cs.timetable[p][d])||"";
    const asg=assignmentLabel((cs.assignments||{})[d+"-"+p]);
    return `<td>${esc(v)}${asg?`<br>${esc(asg)}`:""}</td>`;
   }).join("")}</tr>`).join("")}</tbody></table>`;
 }).join("");
}

function docTeachersHtml(semOverride){
 const sem=semOverride||curSem();
 if(!S.teachers.length)return "<h2>전담교사별 시간표</h2><p>등록된 전담교사가 없습니다.</p>";
 const summary=`<table><thead><tr><th>전담교사</th><th>담당교과</th><th>배정 시수</th><th>주당 최대</th><th>상태</th></tr></thead><tbody>
  ${S.teachers.map(t=>{const cnt=teacherWeeklyCount(t.id,sem);
   return `<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.subject)}</td><td>${cnt}</td><td>${t.maxWeekly}</td><td>${cnt>t.maxWeekly?"초과":"정상"}</td></tr>`;
  }).join("")}</tbody></table>`;
 const grids=S.teachers.map(t=>{
  const mat=buildTeacherMatrix(t.id,sem);
  return `<h3>${esc(t.name)} 선생님 (${esc(t.subject)} 전담 · 주당 ${teacherWeeklyCount(t.id,sem)}/${t.maxWeekly}시간)</h3>
   <table><thead><tr><th>교시</th>${DAYS.map(d=>`<th>${d}요일</th>`).join("")}</tr></thead><tbody>
   ${mat.map((row,p)=>`<tr><th>${p+1}교시</th>${row.map(items=>`<td>${items.map(x=>`${esc(x.label)} ${esc(x.subject)}${x.room?" ("+esc(x.room)+")":""}`).join("<br>")}</td>`).join("")}</tr>`).join("")}
   </tbody></table>`;
 }).join("");
 return `<h2>전교 전담교사별 시간표 (${sem}학기)</h2>${summary}${grids}`;
}

function docRoomsHtml(semOverride){
 const sem=semOverride||curSem();
 if(!S.rooms.length)return "<h2>특별실별 시간표</h2><p>등록된 특별실이 없습니다.</p>";
 return `<h2>전교 특별실별 사용 시간표 (${sem}학기)</h2>`+S.rooms.map(r=>{
  const mat=buildRoomMatrix(r.id,sem);
  return `<h3>${esc(r.name)} (동시 수용 ${r.capacity}학급)</h3>
   <table><thead><tr><th>교시</th>${DAYS.map(d=>`<th>${d}요일</th>`).join("")}</tr></thead><tbody>
   ${mat.map((row,p)=>`<tr><th>${p+1}교시</th>${row.map(items=>`<td>${items.map(x=>`${esc(x.label)} ${esc(x.subject)}${x.teacher?" ("+esc(x.teacher)+")":""}`).join("<br>")}</td>`).join("")}</tr>`).join("")}
   </tbody></table>`;
 }).join("");
}

function docAnnualHtml(cls,sem,semScope){
 cls=cls||curClass();sem=sem||curSem();
 const gd=S.grades[String(cls.grade)];
 const d1=getAnnualData(cls,1), d2=getAnnualData(cls,2);
 const sems=semScope==="1"?[1]:semScope==="2"?[2]:semScope==="both"?[1,2]:[sem];
 const statCols=gd.subjects.map(s=>{
  const a1=d1.counts[s.name]||0, p1=+s.plan1||0, a2=d2.counts[s.name]||0, p2=+s.plan2||0;
  return {name:s.name,a1,p1,df1:a1-p1,a2,p2,df2:a2-p2,aT:a1+a2,pT:p1+p2,dfT:(a1+a2)-(p1+p2)};
 });
 const sumA1=statCols.reduce((a,c)=>a+c.a1,0), sumP1=statCols.reduce((a,c)=>a+c.p1,0);
 const sumA2=statCols.reduce((a,c)=>a+c.a2,0), sumP2=statCols.reduce((a,c)=>a+c.p2,0);
 const dailyTbl=sm=>{
  const data=sm===2?d2:d1;
  return `<h2 class="page-break">${classLabel(cls)} ${sm}학기 일별 연간시간표 (수업일 ${data.lessons.length}일 · 확보 ${data.cap}시간)</h2>
   <table><thead><tr><th>날짜</th><th>요일</th>${Array.from({length:data.maxP},(_,p)=>`<th>${p+1}교시</th>`).join("")}<th>행사·단축/연장</th></tr></thead><tbody>
   ${data.lessons.map(l=>`<tr><td>${l.date}</td><td>${DAYS[l.day]}</td>${Array.from({length:data.maxP},(_,p)=>`<td>${esc(l.cells[p]||"")}</td>`).join("")}<td class="left">${esc(l.event)}${l.adjustment?" / "+esc(l.adjustment):""}</td></tr>`).join("")}
   </tbody></table>`;
 };
 return `<h2>${classLabel(cls)} ${S.school.year}학년도 연간시수 통계표</h2>
  <table><thead><tr><th>구분</th>${statCols.map(c=>`<th>${esc(c.name)}</th>`).join("")}<th>합계</th></tr></thead><tbody>
   <tr><td><b>1학기 실제</b></td>${statCols.map(c=>`<td>${c.a1}</td>`).join("")}<td><b>${sumA1}</b></td></tr>
   <tr><td>1학기 기준</td>${statCols.map(c=>`<td>${c.p1}</td>`).join("")}<td>${sumP1}</td></tr>
   <tr class="sum-row"><td>1학기 증감</td>${statCols.map(c=>`<td>${c.df1>0?"+":""}${c.df1}</td>`).join("")}<td>${sumA1-sumP1>0?"+":""}${sumA1-sumP1}</td></tr>
   <tr><td><b>2학기 실제</b></td>${statCols.map(c=>`<td>${c.a2}</td>`).join("")}<td><b>${sumA2}</b></td></tr>
   <tr><td>2학기 기준</td>${statCols.map(c=>`<td>${c.p2}</td>`).join("")}<td>${sumP2}</td></tr>
   <tr class="sum-row"><td>2학기 증감</td>${statCols.map(c=>`<td>${c.df2>0?"+":""}${c.df2}</td>`).join("")}<td>${sumA2-sumP2>0?"+":""}${sumA2-sumP2}</td></tr>
   <tr class="sum-row"><td>연간 증감(실제/기준)</td>${statCols.map(c=>`<td>${c.aT}/${c.pT} (${c.dfT>0?"+":""}${c.dfT})</td>`).join("")}<td>${sumA1+sumA2}/${sumP1+sumP2}</td></tr>
  </tbody></table>`
  +sems.map(dailyTbl).join("");
}

/* ---------- 주간학습안내 공용 데이터 빌더 (5단계 주 클릭 편집 모달 · HWPX · 인쇄 100% 공용) ---------- */
function buildWeeklyGuideData(cls,sem,weekStart){
 cls=cls||curClass();sem=sem||curSem();
 const gd=S.grades[String(cls.grade)], cs=curClassSem(cls,sem);
 const data=getAnnualData(cls,sem);
 const rawStart=weekStart||(data.lessons[0]?data.lessons[0].date:semRange(sem)[0]);
 const stDow=dowOf(rawStart);
 const monOff=stDow===0?-6:(stDow>0?1-stDow:0);
 const weekMon=addDaysStr(rawStart,monOff);
 const weekFri=addDaysStr(weekMon,4);
 const weekEnd=addDaysStr(weekMon,6);

 // 선택 주 직전까지의 교과별 누적 차시 계산
 const seqCounter={};
 data.lessons.forEach(l=>{
  if(l.date<weekMon)l.cells.forEach(c=>{if(c)seqCounter[c]=(seqCounter[c]||0)+1;});
 });

 const lessonByDate=new Map(data.lessons.map(l=>[l.date,l]));
 const evList=S.school.events||[];
 const adjMap=new Map((S.school.dayAdjustments||[]).map(a=>[a.date,a]));
 let maxP=Math.max(5,...gd.periods);
 for(let d=0;d<5;d++){
  const L0=lessonByDate.get(addDaysStr(weekMon,d));
  if(L0&&L0.periods>maxP)maxP=L0.periods;
 }
 const wgStore=(cs.weeklyGuides&&cs.weeklyGuides[weekMon])||{};
 const slotNotes=wgStore.slotNotes||{};

 const days=[];
 const rows=[];
 const weekEvents=[];

 for(let d=0;d<5;d++){
  const iso=addDaysStr(weekMon,d);
  const holN=holidayName(iso);
  const dayEvs=evList.filter(e=>e.date===iso);
  const closedEv=dayEvs.find(e=>e.type==="휴업일");
  const fullEv=dayEvs.find(e=>e.type==="전일행사");
  const normalEvs=dayEvs.filter(e=>e.type==="행사");
  const L=lessonByDate.get(iso)||null;
  const adj=adjMap.get(iso)||null;
  if(holN)weekEvents.push(`${iso.slice(5)}(${DAYS[d]}) [공휴일] ${holN}`);
  dayEvs.forEach(e=>weekEvents.push(`${iso.slice(5)}(${DAYS[d]}) [${e.type}] ${e.name}`));
  if(adj&&adj.reason)weekEvents.push(`${iso.slice(5)}(${DAYS[d]}) [${adj.periods}교시] ${adj.reason}`);

  const gridCells=[];
  for(let p=0;p<maxP;p++){
   if(holN){gridCells.push({kind:"holiday",label:holN,isSpec:false,isEvent:true});continue;}
   if(closedEv){gridCells.push({kind:"closed",label:closedEv.name,isSpec:false,isEvent:true});continue;}
   if(fullEv){gridCells.push({kind:"fullevent",label:fullEv.name,isSpec:false,isEvent:true});continue;}
   if(!L||p>=L.periods){gridCells.push({kind:"empty",label:"",isSpec:false,isEvent:false});continue;}

   const subj=L.cells[p]||"";
   const meta=(L.cellMeta&&L.cellMeta[p])||{kind:"base"};
   const asg=(cs.assignments&&cs.assignments[d+"-"+p])||null;
   const tObj=asg&&asg.teacherId?teacherById(asg.teacherId):null;
   const rObj=asg&&asg.roomId?roomById(asg.roomId):null;
   const isSpec=!!(tObj||(asg&&asg.roomId));
   const specLabel=[tObj?tObj.name+"T":"",rObj?rObj.name:""].filter(Boolean).join("·");
   const isEvent=(meta.kind==="event")||!!(L.event&&subj==="창체")||(normalEvs.length>0&&p===0&&/시업식|입학식|개학식|방학식|종업식/.test(L.event||""));
   const eventLabel=meta.kind==="event"?(meta.note||L.event||"행사수업"):(isEvent?L.event:"");

   let seq=0, pr=null;
   if(subj){
    seqCounter[subj]=(seqCounter[subj]||0)+1;
    seq=seqCounter[subj];
    pr=(cs.progress||[]).find(x=>!x.excess&&x.subject===subj&&x.seq===seq)||null;
   }
   const slotKey=`${iso}|${p}`;
   const sDom=pr&&pr.safetyId?SAFETY_7_DOMAINS.find(x=>x.id===pr.safetyId):null;
   const autoTags=[sDom?`안전:${sDom.name}`:"",...(pr&&pr.tags||[])].filter(Boolean).join(", ");
   const noteVal=slotNotes[slotKey]!=null?slotNotes[slotKey]:(pr&&pr.memo!=null&&pr.memo!==""?pr.memo:(autoTags||""));

   gridCells.push({kind:"lesson",subj,seq,isSpec,specLabel,isEvent,eventLabel,prId:pr?pr.id:""});
   if(subj){
    rows.push({
     slotKey,iso,day:d,period:p,subj,seq,
     prId:pr?pr.id:"",
     unit:pr?pr.unit||"":"",
     title:pr?pr.title||"":"",
     note:noteVal,
     isSpec,specLabel,isEvent,eventLabel,
     dayEvent:L.event||""
    });
   }
  }
  days.push({iso,d,holN,closedEv,fullEv,normalEvs,adj,gridCells});
 }

 const defaultNotice=weekEvents.length
  ?weekEvents.map(x=>`• ${x}`).join("\n")+"\n• 등교 및 하교 시 교통안전 수칙을 잘 지킵시다."
  :"• 이번 주 준비물과 과제, 안전 수칙을 가정에서도 함께 확인해 주세요.";
 const notice=wgStore.notice!=null?wgStore.notice:defaultNotice;

 return {cls,gd,sem,weekMon,weekFri,weekEnd,maxP,days,rows,weekEvents,notice};
}

function docWeeklyHtml(cls,sem,weekStart,opts={}){
 const wg=buildWeeklyGuideData(cls,sem,weekStart);
 const shade=opts.shade!=null?!!opts.shade:(S.ui.weeklyShade!==false);
 const wkLbl=opts.wkNo?`${opts.wkNo}주 `:"";
 const shadeAttr=(isSpec,isEvent)=>{
  if(!shade)return "";
  if(isSpec&&isEvent)return ' class="wg-both" data-bf="17"';
  if(isEvent)return ' class="wg-event" data-bf="16"';
  if(isSpec)return ' class="wg-spec" data-bf="15"';
  return "";
 };

 // 1. 주간 시간표 매트릭스 (월~금 × 1~maxP교시)
 const matrixRows=Array.from({length:wg.maxP},(_,p)=>`<tr>
  <td><b>${p+1}교시</b></td>
  ${wg.days.map(dy=>{
   const c=dy.gridCells[p];
   if(!c||c.kind==="empty")return `<td></td>`;
   if(c.kind==="holiday"||c.kind==="closed"||c.kind==="fullevent"){
    const lbl=c.kind==="holiday"?`[공휴일]\n${c.label}`:c.kind==="closed"?`[휴업일]\n${c.label}`:`[전일행사]\n${c.label}`;
    return `<td${shade?' class="wg-event" data-bf="16"':""}>${p===0?esc(lbl).replace(/\n/g,"<br>"):""}</td>`;
   }
   const badgeParts=[];
   if(c.isSpec)badgeParts.push(`전담:${c.specLabel||"전담"}`);
   if(c.isEvent)badgeParts.push(c.eventLabel||"행사");
   return `<td${shadeAttr(c.isSpec,c.isEvent)}><b>${esc(c.subj)}</b>${badgeParts.length?`<br><span style="font-size:10px">(${esc(badgeParts.join("·"))})</span>`:""}</td>`;
  }).join("")}
 </tr>`).join("");

 // 2. 요일·교시별 학습 내용 상세표
 const detailRows=wg.rows.map(r=>{
  const tagParts=[];
  if(r.isSpec)tagParts.push(`[전담:${r.specLabel||"전담"}]`);
  if(r.isEvent)tagParts.push(`[행사:${r.eventLabel||"행사"}]`);
  const noteTxt=[...tagParts,r.note].filter(Boolean).join(" ");
  const sa=shadeAttr(r.isSpec,r.isEvent);
  const clsPart=sa?(r.isSpec&&r.isEvent?"wg-both":r.isEvent?"wg-event":"wg-spec"):"";
  const bfPart=sa?(r.isSpec&&r.isEvent?' data-bf="17"':r.isEvent?' data-bf="16"':' data-bf="15"'):"";
  return `<tr${clsPart?` class="${clsPart}"`:""}>
   <td${bfPart} class="wg-nw">${r.iso.slice(5)}(${DAYS[r.day]})</td>
   <td${bfPart} class="wg-nw">${r.period+1}교시</td>
   <td${bfPart} class="wg-nw"><b>${esc(r.subj)}</b>${r.seq?`(${r.seq})`:""}</td>
   <td class="left"${bfPart}>${esc(r.unit||"-")}</td>
   <td class="left"${bfPart}>${esc(r.title||"")}</td>
   <td class="left"${bfPart}>${esc(noteTxt)}</td>
  </tr>`;
 }).join("")||'<tr><td colspan="6">선택한 주에 배정된 수업이 없습니다.</td></tr>';

 const legendTxt=shade?" · 음영: 하늘=전담 / 살구=행사 / 분홍=전담+행사":"";
 return `<div class="wg-onepage"><h2>${esc(S.school.name||"초등학교")} ${classLabel(wg.cls)} ${S.school.year}학년도 ${wg.sem}학기 ${wkLbl}주간학습안내</h2>
  <p class="center"><b>기간:</b> ${wg.weekMon} ~ ${wg.weekFri} · <b>담임:</b> ${esc(wg.cls.teacher||"미지정")}${legendTxt}</p>
  <h3>1. 주간 시간표 (월~금)</h3>
  <table data-cols="8,18.4,18.4,18.4,18.4,18.4"><colgroup><col style="width:8%"><col style="width:18.4%"><col style="width:18.4%"><col style="width:18.4%"><col style="width:18.4%"><col style="width:18.4%"></colgroup><thead><tr><th>교시</th>${wg.days.map(dy=>`<th>${dy.iso.slice(5)}(${DAYS[dy.d]})</th>`).join("")}</tr></thead><tbody>${matrixRows}</tbody></table>
  <h3>2. 요일·교시별 학습 내용 및 안내</h3>
  <table class="compact" data-cols="9.5,6,10,19.5,33,22"><colgroup><col style="width:9.5%"><col style="width:6%"><col style="width:10%"><col style="width:19.5%"><col style="width:33%"><col style="width:22%"></colgroup><thead><tr><th>날짜</th><th>교시</th><th>교과(차시)</th><th>단원</th><th>학습 내용</th><th>전담·행사·준비물</th></tr></thead>
  <tbody>${detailRows}</tbody></table>
  <h3>3. 주간 안내사항 (가정통신 · 안전 · 준비물)</h3>
  <div class="feature-box">${esc(wg.notice||"")}</div></div>`;
}

function docCreativeHtml(grade,semScope="both"){
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], cr=gd.creative;
 const sems=semScope==="1"?[1]:semScope==="2"?[2]:[1,2];
 const semLbl=semScope==="1"?"1학기":semScope==="2"?"2학기":"1·2학기";
 let s1=0,s2=0;
 const domRows=(cr.domains||[]).map(d=>{
  const tot=(+d.sem1||0)+(+d.sem2||0);s1+=+d.sem1||0;s2+=+d.sem2||0;
  return `<tr><td><b>${esc(d.name)}</b></td><td>${d.sem1}</td><td>${d.sem2}</td><td><b>${tot}</b></td><td class="left">${esc(d.detail||"")}</td></tr>`;
 }).join("");
 const actRows=(cr.activities||[]).filter(a=>sems.includes(+a.sem)).map(a=>{
  const dObj=CREATIVE_DOMAINS.find(x=>x.id===a.domain);
  return `<tr><td>${a.sem}학기</td><td>${esc(a.month)}</td><td>${esc(dObj?dObj.name:a.domain)}</td><td>${esc(a.subarea||"")}</td><td class="left">${esc(a.title)}</td><td>${a.hours}</td><td>${esc(a.note||"")}</td></tr>`;
 }).join("");
 return `<h2>${grade}학년 창의적 체험활동 운영 계획 (${semLbl} · 2022 개정 3영역)</h2>
  <h3>1. 영역별 편제와 시간 배당</h3>
  <table><thead><tr><th>영역</th><th>1학기</th><th>2학기</th><th>총계</th><th>주요 활동 내용</th></tr></thead>
  <tbody>${domRows}<tr class="sum-row"><td>합계</td><td>${s1}</td><td>${s2}</td><td>${s1+s2}</td><td>-</td></tr></tbody></table>
  <h3>2. 창의적 체험활동 운영 계획 (${semLbl})</h3>
  <table><thead><tr><th>학기</th><th>월</th><th>영역</th><th>세부영역</th><th>활동 내용</th><th>시수</th><th>비고</th></tr></thead>
  <tbody>${actRows||'<tr><td colspan="7">등록된 활동이 없습니다.</td></tr>'}</tbody></table>`;
}

function docSafetyHtml(cls){
 cls=cls||curClass();
 const sum=getSafetySummary(cls);
 const summaryTable=`<table><thead><tr><th>7대 안전 영역</th><th>법정기준</th><th>허용범위(±20%)</th><th>1학기</th><th>2학기</th><th>연간합계</th><th>판정</th></tr></thead><tbody>
  ${sum.rows.map(r=>`<tr><td class="left"><b>${esc(r.name)}</b></td><td>${r.req}</td><td>${r.minAllowed}~${r.maxAllowed}</td>
   <td>${r.sem1}</td><td>${r.sem2}</td><td><b>${r.actual}</b></td><td>${r.ok?"충족":r.actual>=r.minAllowed?"분산확인":"부족"}</td></tr>`).join("")}
  <tr class="sum-row"><td>합계</td><td>51</td><td>51차시 이상</td><td>${sum.rows.reduce((a,r)=>a+r.sem1,0)}</td><td>${sum.rows.reduce((a,r)=>a+r.sem2,0)}</td><td>${sum.totalActual}</td><td>${sum.totalOk?"법정충족":"점검필요"}</td></tr>
  </tbody></table>`;

 const detailRows=[];
 sum.rows.forEach(r=>{
  const combined=[...r.items1.map(p=>({...p,sem:1})),...r.items2.map(p=>({...p,sem:2}))];
  combined.forEach((p,idx)=>{
   detailRows.push(`<tr>${idx===0?`<td rowspan="${combined.length}"><b>${esc(r.name)} (${combined.length})</b></td>`:""}
    <td>${esc(p.safetySub||r.subcats[0])}</td><td>${esc(p.subject)}</td><td>${esc(p.unit||"")}</td>
    <td class="left">${esc(p.title)}</td><td>${esc(p.pages||"-")}</td><td>${lessonKoreanWhen(cls,p.sem,p.subject,p.seq)}</td></tr>`);
  });
 });
 return `<h2>${cls.grade}학년 학교 안전교육 계획 (7대 표준안 · 총 ${sum.totalActual}차시)</h2>
  <p>재난대비훈련(연 2종 이상 필수): ${sum.drills.length?sum.drills.map(esc).join(", "):"미등록"}</p>
  ${summaryTable}
  <h3>안전교육 7대 표준안 세부 지도 계획</h3>
  <table><thead><tr><th>영역</th><th>중분류</th><th>과목</th><th>단원</th><th>학습 내용</th><th>쪽수</th><th>일시</th></tr></thead>
  <tbody>${detailRows.join("")||'<tr><td colspan="7">배정된 안전교육 차시가 없습니다.</td></tr>'}</tbody></table>`;
}

function docTopicsHtml(cls){
 cls=cls||curClass();
 const list=getTopicSummary(cls);
 const sumTbl=`<table><thead><tr><th>구분</th><th>범교과·의무교육 주제</th><th>요구시수</th><th>1학기</th><th>2학기</th><th>연간합계</th><th>판정</th></tr></thead><tbody>
  ${list.map(t=>`<tr><td>${esc(t.cat||"범교과")}</td><td class="left"><b>${esc(t.name)}</b></td><td>${t.req}</td><td>${t.sem1}</td><td>${t.sem2}</td><td><b>${t.actual}</b></td><td>${t.lack===0?"충족":t.lack+"시간 부족"}</td></tr>`).join("")}
  </tbody></table>`;
 const details=list.map(t=>{
  const all=[...t.items1.map(p=>({...p,sem:1})),...t.items2.map(p=>({...p,sem:2}))];
  return `<h3>▣ ${esc(t.name)} 지도 계획 (요구 ${t.req} / 배정 ${t.actual}차시)</h3>
   <table><thead><tr><th>학기</th><th>시기(일시)</th><th>과목</th><th>단원</th><th>학습 내용</th><th>차시</th></tr></thead><tbody>
   ${all.map(p=>`<tr><td>${p.sem}학기</td><td>${lessonKoreanWhen(cls,p.sem,p.subject,p.seq)}</td><td>${esc(p.subject)}</td><td>${esc(p.unit||"")}</td><td class="left">${esc(p.title)}</td><td>${p.seq}차시</td></tr>`).join("")||'<tr><td colspan="6">배정된 차시가 없습니다.</td></tr>'}
   </tbody></table>`;
 }).join("");
 return `<h2>${cls.grade}학년 범교과 학습주제 및 법정의무교육 지도 계획</h2>${sumTbl}${details}`;
}

function docProgressHtml(cls,sem){
 cls=cls||curClass();sem=sem||curSem();
 const gd=S.grades[String(cls.grade)], cs=curClassSem(cls,sem);
 return `<h2>${classLabel(cls)} ${S.school.year}학년도 ${sem}학기 교과·창체 전 과목 차시별 진도표</h2>
  <p>채택 출판사: ${gd.subjects.map(s=>`${esc(s.name)}(${esc(s.publisher||"미선택")})`).join(" · ")}</p>`
  +gd.subjects.map(s=>{
   const rows=(cs.progress||[]).filter(p=>!p.excess&&p.subject===s.name);
   return `<h3>${esc(s.name)} — 출판사: ${esc(s.publisher||"미선택")} (${rows.length}차시)</h3>
    <table><thead><tr><th>차시</th><th>날짜</th><th>단원</th><th>학습내용</th><th>안전·범교과</th></tr></thead><tbody>
    ${rows.map(p=>{
     const sDom=SAFETY_7_DOMAINS.find(d=>d.id===p.safetyId);
     const badges=[sDom?`[안전:${sDom.name}]`:"",...(p.tags||[])].filter(Boolean).join(", ");
     return `<tr><td>${p.seq}</td><td>${lessonDateStr(cls,sem,p.subject,p.seq)}</td><td>${esc(p.unit||"")}</td><td class="left">${esc(p.title)}</td><td class="left">${esc(badges)}</td></tr>`;
    }).join("")}</tbody></table>`;
  }).join("");
}

function docProgressAnnualGridHtml(cls){
 cls=cls||curClass();
 const s1=buildWeeklyTimeOpTable(cls,1,null);
 const s2=buildWeeklyTimeOpTable(cls,2,s1.totals);
 return `<h2>${cls.grade}학년 ${S.school.year}학년도 교육과정 연간지도 계획 진도표 (1·2학기 3과목 묶음)</h2>`
  +buildAnnualProgressGridHtml(cls,1,s1.weeks)
  +'<div class="page-break"></div>'
  +buildAnnualProgressGridHtml(cls,2,s2.weeks);
}

function docProgressUnitSummaryHtml(cls){
 cls=cls||curClass();
 const gd=S.grades[String(cls.grade)];
 const p1=(curClassSem(cls,1).progress||[]).filter(p=>!p.excess);
 const p2=(curClassSem(cls,2).progress||[]).filter(p=>!p.excess);
 const summarize=(list,subj)=>{
  const m=new Map();
  list.filter(p=>p.subject===subj).forEach(p=>{
   const u=p.unit||"핵심 학습";
   m.set(u,(m.get(u)||0)+1);
  });
  return [...m.entries()];
 };
 return `<h2>${cls.grade}학년 ${S.school.year}학년도 교과별 단원·차시 요약 진도표 (1·2학기)</h2>`
  +gd.subjects.map(s=>{
   const u1=summarize(p1,s.name), u2=summarize(p2,s.name);
   const tot1=u1.reduce((a,x)=>a+x[1],0), tot2=u2.reduce((a,x)=>a+x[1],0);
   const rows=[
    ...u1.map(([u,c],i)=>`<tr><td>1학기</td><td>${i+1}</td><td class="left">${esc(u)}</td><td>${c}차시</td></tr>`),
    ...u2.map(([u,c],i)=>`<tr><td>2학기</td><td>${i+1}</td><td class="left">${esc(u)}</td><td>${c}차시</td></tr>`)
   ];
   return `<h3>${esc(s.name)} — 출판사: ${esc(s.publisher||"미선택")} (1학기 ${tot1} · 2학기 ${tot2} · 연간 ${tot1+tot2}차시)</h3>
    <table><thead><tr><th>학기</th><th>순</th><th>단원명</th><th>배정 차시</th></tr></thead><tbody>
    ${rows.join("")||'<tr><td colspan="4">등록된 단원이 없습니다.</td></tr>'}
    <tr class="sum-row"><td colspan="3">연간 합계</td><td>${tot1+tot2}차시</td></tr>
    </tbody></table>`;
  }).join("");
}

function docProgressSubjectHtml(cls,sem,subjName,semScope="both"){
 cls=cls||curClass();sem=sem||curSem();
 const gd=S.grades[String(cls.grade)];
 const targetSubj=subjName||exportProgressSubject||progSubject||(gd.subjects[0]&&gd.subjects[0].name)||"국어";
 const sObj=gd.subjects.find(s=>s.name===targetSubj)||{name:targetSubj,publisher:""};
 const sems=semScope==="1"?[1]:semScope==="2"?[2]:[1,2];
 const semLbl=semScope==="1"?"1학기":semScope==="2"?"2학기":"1·2학기";
 const tblFor=sm=>{
  const list=(curClassSem(cls,sm).progress||[]).filter(p=>!p.excess&&p.subject===targetSubj);
  return `<h3>${sm}학기 (${list.length}차시)</h3>
   <table><thead><tr><th>차시</th><th>수업일</th><th>단원</th><th>학습 내용</th><th>안전·범교과 태그</th></tr></thead><tbody>
   ${list.map(p=>{
    const sDom=SAFETY_7_DOMAINS.find(d=>d.id===p.safetyId);
    const badges=[sDom?`[안전:${sDom.name}]`:"",...(p.tags||[])].filter(Boolean).join(", ");
    return `<tr><td>${p.seq}</td><td>${lessonDateStr(cls,sm,p.subject,p.seq)}</td><td>${esc(p.unit||"")}</td><td class="left">${esc(p.title)}</td><td class="left">${esc(badges)}</td></tr>`;
   }).join("")||'<tr><td colspan="5">배정된 차시가 없습니다.</td></tr>'}
   </tbody></table>`;
 };
 return `<h2>${classLabel(cls)} ${S.school.year}학년도 [${esc(targetSubj)}] ${semLbl} 상세 진도표</h2>
  <p>출판사: <b>${esc(sObj.publisher||"미선택")}</b> · 출력 범위: <b>${semLbl}</b></p>`
  +sems.map((sm,i)=>(i?'<div class="page-break"></div>':"")+tblFor(sm)).join("");
}

function docProgressCreativeHtml(cls,semScope="both"){
 cls=cls||curClass();
 const gd=S.grades[String(cls.grade)];
 const cr=gd.creative||{domains:[],activities:[]};
 const sems=semScope==="1"?[1]:semScope==="2"?[2]:[1,2];
 const semLbl=semScope==="1"?"1학기":semScope==="2"?"2학기":"1·2학기";
 const tblSem=sm=>{
  const acts=(cr.activities||[]).filter(a=>+a.sem===sm);
  let cum=0;
  return `<h3>${sm}학기 창의적 체험활동 진도표</h3>
   <table><thead><tr><th>순</th><th>월</th><th>영역</th><th>세부영역</th><th>활동 주제</th><th>시수</th><th>누계</th><th>비고</th></tr></thead><tbody>
   ${acts.map((a,i)=>{
    cum+=+a.hours||0;
    const dObj=CREATIVE_DOMAINS.find(x=>x.id===a.domain);
    return `<tr><td>${i+1}</td><td>${esc(a.month||"")}</td><td>${esc(dObj?dObj.name:a.domain)}</td><td>${esc(a.subarea||"")}</td><td class="left">${esc(a.title)}</td><td>${a.hours}</td><td>${cum}</td><td>${esc(a.note||"")}</td></tr>`;
   }).join("")||'<tr><td colspan="8">등록된 활동이 없습니다.</td></tr>'}
   <tr class="sum-row"><td colspan="5">${sm}학기 합계</td><td colspan="3">${cum}시간</td></tr>
   </tbody></table>`;
 };
 return `<h2>${cls.grade}학년 ${S.school.year}학년도 창의적 체험활동 ${semLbl} 차시 진도표</h2>`+sems.map((sm,i)=>(i?'<div class="page-break"></div>':"")+tblSem(sm)).join("");
}

function docProjectsHtml(grade){
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], cls=classesOfGrade(grade)[0]||curClass();
 const p1=curClassSem(cls,1).progress||[], p2=curClassSem(cls,2).progress||[];
 const allP=[...p1,...p2];
 if(!gd.projects.length)return `<h2>${grade}학년 프로젝트 학습 계획</h2><p>등록된 프로젝트가 없습니다.</p>`;
 return `<h2>${grade}학년 교육과정 재구성·프로젝트 학습 계획 (총 ${gd.projects.length}건)</h2>`
  +`<table><thead><tr><th>순</th><th>프로젝트 주제</th><th>시기</th><th>목표/묶인 차시</th><th>핵심역량</th></tr></thead><tbody>
   ${gd.projects.map((pr,i)=>`<tr><td>${i+1}</td><td class="left"><b>${esc(pr.title)}</b></td><td>${esc(pr.term||"1학기")}</td><td>${pr.ids.length}/${pr.target}차시</td><td>${esc(pr.competency||"")}</td></tr>`).join("")}
  </tbody></table>`
  +gd.projects.map((pr,i)=>`<h3>${i+1}. ${esc(pr.title)} (${pr.ids.length}/${pr.target}차시)</h3>
   <table><thead><tr><th>과목</th><th>차시</th><th>단원</th><th>학습내용</th></tr></thead><tbody>
   ${pr.ids.map(id=>{const p=allP.find(x=>x.id===id);return p?`<tr><td>${esc(p.subject)}</td><td>${p.seq}</td><td>${esc(p.unit||"")}</td><td class="left">${esc(p.title)}</td></tr>`:"";}).join("")||'<tr><td colspan="4">묶인 차시가 없습니다.</td></tr>'}
   </tbody></table>`).join("");
}

/* ---------- Ⅲ-2. 학기별 주차별 연간 시간 운영 계획표 생성기 (참조 6~7쪽 동일 구조) ---------- */
function buildWeeklyTimeOpTable(cls,sem,sem1Totals){
 const gd=S.grades[String(cls.grade)];
 const [st,en]=semRange(sem);
 const _pIso=s=>{const [y,m,d]=String(s).split("-").map(Number);return new Date(y,(m||1)-1,d||1);};
 const _fIso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
 const holDates=noClassDates(S.school.events,st,en);
 const allHol=holidaysInRange(st,en);
 const evByDate={};
 [...(S.school.events||[]),...allHol].forEach(e=>{
  if(!evByDate[e.date])evByDate[e.date]=[];
  const d=_pIso(e.date);
  const tag=`${d.getMonth()+1}.${d.getDate()}(${"일월화수목금토"[d.getDay()]}) ${e.name}`;
  if(!evByDate[e.date].includes(tag))evByDate[e.date].push(tag);
 });
 const adjMap={};(S.school.dayAdjustments||[]).forEach(a=>adjMap[a.date]=a);

 // 시작일이 속한 주의 월요일부터 종료일이 속한 주의 토요일까지 주차 구성
 const weeks=[];
 let cur=_pIso(st), endD=_pIso(en);
 const startDow=cur.getDay();
 const monOff=startDow===0?-6:1-startDow;
 cur.setDate(cur.getDate()+monOff);
 let wkNo=1;
 while(cur<=endD){
  const dates=[];
  let inSemAny=false;
  for(let i=0;i<6;i++){
   const d=new Date(cur.getFullYear(),cur.getMonth(),cur.getDate()+i);
   const iso=_fIso(d);
   const inSem=(iso>=st&&iso<=en);
   if(inSem)inSemAny=true;
   dates.push({d,iso,inSem,dow:i+1});
  }
  if(inSemAny){
   // 주의 대표 월(목요일 또는 학기 내 첫 날 기준)
   const rep=dates.find(x=>x.inSem&&x.dow===3)||dates.find(x=>x.inSem)||dates[0];
   const month=rep.d.getMonth()+1;
   let holCnt=0, teachDays=0, evtDays=0, dayHrs=[0,0,0,0,0,0];
   const evTexts=[];
   dates.forEach((x,i)=>{
    if(x.inSem&&evByDate[x.iso])evTexts.push(...evByDate[x.iso]);
    if(!x.inSem||i===5)return;
    const isFullEvt=(S.school.events||[]).some(e=>e.date===x.iso&&e.type==="전일행사");
    if(holDates.has(x.iso)&&!isFullEvt){holCnt++;return;}
    if(isFullEvt){evtDays++;return;}
    teachDays++;
    const base=gd.periods[i]||0;
    const adj=adjMap[x.iso];
    dayHrs[i]=adj?Math.max(1,Math.min(10,+adj.periods||base)):base;
   });
   const totDays=teachDays+evtDays;
   const totHrs=dayHrs.reduce((a,b)=>a+b,0);
   weeks.push({month,wkNo:wkNo++,dates,holCnt,teachDays,evtDays,totDays,dayHrs,totHrs,evTexts});
  }
  cur.setDate(cur.getDate()+7);
 }

 // 월별 병합 및 수업일수 집계
 const monthDays={};
 weeks.forEach(w=>{monthDays[w.month]=(monthDays[w.month]||0)+w.totDays;});
 const tot={dayCnt:[0,0,0,0,0,0],hol:0,teach:0,evt:0,days:0,hrs:[0,0,0,0,0,0],sumH:0};
 weeks.forEach(w=>{
  tot.hol+=w.holCnt;tot.teach+=w.teachDays;tot.evt+=w.evtDays;tot.days+=w.totDays;tot.sumH+=w.totHrs;
  for(let i=0;i<6;i++){
   if(w.dayHrs[i]>0)tot.dayCnt[i]++;
   tot.hrs[i]+=w.dayHrs[i];
  }
 });

 const rowsHtml=[];
 for(let i=0;i<weeks.length;i++){
  const w=weeks[i];
  const isFirstM=(i===0||weeks[i-1].month!==w.month);
  let mSpan=1;
  if(isFirstM){while(i+mSpan<weeks.length&&weeks[i+mSpan].month===w.month)mSpan++;}
  rowsHtml.push(`<tr>
   ${isFirstM?`<td rowspan="${mSpan}"><b>${w.month}</b></td>`:""}
   <td><b>${w.wkNo}</b></td>
   ${w.dates.map(x=>`<td>${x.inSem?x.d.getDate():""}</td>`).join("")}
   <td>${w.holCnt}</td><td>${w.teachDays}</td><td>${w.evtDays}</td><td><b>${w.totDays}</b></td>
   ${w.dayHrs.map(h=>`<td>${h}</td>`).join("")}<td><b>${w.totHrs}</b></td>
   ${isFirstM?`<td rowspan="${mSpan}"><b>${monthDays[w.month]}</b></td>`:""}
   <td class="left">${esc(w.evTexts.join("\n"))}</td>
  </tr>`);
 }

 let footerRows=`<tr class="sum-row"><td colspan="2">${sem}학기 계</td>
  ${tot.dayCnt.map(c=>`<td>${c}</td>`).join("")}
  <td>${tot.hol}</td><td>${tot.teach}</td><td>${tot.evt}</td><td><b>${tot.days}</b></td>
  ${tot.hrs.map(h=>`<td>${h}</td>`).join("")}<td><b>${tot.sumH}</b></td><td><b>${tot.days}</b></td>
  <td class="left">${sem===1?"◈여름방학":"◈겨울·학년말방학"}</td></tr>`;
 if(sem===2&&sem1Totals){
  const s1=sem1Totals;
  footerRows+=`<tr class="sum-row"><td colspan="2">1학기 계</td>
   ${s1.dayCnt.map(c=>`<td>${c}</td>`).join("")}
   <td>${s1.hol}</td><td>${s1.teach}</td><td>${s1.evt}</td><td><b>${s1.days}</b></td>
   ${s1.hrs.map(h=>`<td>${h}</td>`).join("")}<td><b>${s1.sumH}</b></td><td><b>${s1.days}</b></td>
   <td class="left">◈여름방학</td></tr>`;
  footerRows+=`<tr class="sum-row"><td colspan="2">연간 계</td>
   ${tot.dayCnt.map((c,i)=>`<td>${c+s1.dayCnt[i]}</td>`).join("")}
   <td>${tot.hol+s1.hol}</td><td>${tot.teach+s1.teach}</td><td>${tot.evt+s1.evt}</td><td><b>${tot.days+s1.days}</b></td>
   ${tot.hrs.map((h,i)=>`<td>${h+s1.hrs[i]}</td>`).join("")}<td><b>${tot.sumH+s1.sumH}</b></td><td><b>${tot.days+s1.days}</b></td>
   <td class="left">◈연간 총 수업일수 ${tot.days+s1.days}일 / ${tot.sumH+s1.sumH}시간</td></tr>`;
 }

 const html=`<h4>${S.school.year}학년도 ${sem}학기</h4>
  <table class="compact" data-cols="3,3,3,3,3,3,3,3,4,3,3,4,3,3,3,3,3,3,4,4,35"><thead>
   <tr><th rowspan="2">월</th><th rowspan="2">주</th><th colspan="6">요일별 날짜</th><th rowspan="2">휴일수</th><th colspan="3">수업일수</th><th colspan="7">요일별 수업시수</th><th rowspan="2">월별수업일수</th><th rowspan="2">주요행사 및 휴업일</th></tr>
   <tr><th>월</th><th>화</th><th>수</th><th>목</th><th>금</th><th>토</th><th>교</th><th>행</th><th>계</th><th>월</th><th>화</th><th>수</th><th>목</th><th>금</th><th>토</th><th>계</th></tr>
  </thead><tbody>${rowsHtml.join("")}${footerRows}</tbody></table>`;
 return {html,totals:tot,weeks};
}

/* ---------- Ⅲ-3. 연간 교육과정 진도표 (참조 8~13쪽 3~4과목 묶음 주차별 구조) ---------- */
function buildAnnualProgressGridHtml(cls,sem,weeks){
 const gd=S.grades[String(cls.grade)];
 const prog=(curClassSem(cls,sem).progress||[]).filter(p=>!p.excess);
 const subjNames=gd.subjects.map(s=>s.name);
 const groups=[];
 for(let i=0;i<subjNames.length;i+=3){
  if(subjNames.length-i===4){groups.push(subjNames.slice(i,i+4));break;}
  groups.push(subjNames.slice(i,i+3));
 }
 const wkCount=Math.max(1,weeks.length);

 const bySubj={};
 subjNames.forEach(sn=>{
  const list=prog.filter(p=>p.subject===sn);
  const buckets=Array.from({length:wkCount},()=>[]);
  list.forEach((p,idx)=>{
   const wi=Math.min(wkCount-1,Math.floor(idx*wkCount/Math.max(1,list.length)));
   buckets[wi].push(p);
  });
  bySubj[sn]={buckets,total:list.length};
 });

 return groups.map((grp,gi)=>{
  const rows=[];
  for(let i=0;i<weeks.length;i++){
   const w=weeks[i];
   const isFirstM=(i===0||weeks[i-1].month!==w.month);
   let mSpan=1;
   if(isFirstM){while(i+mSpan<weeks.length&&weeks[i+mSpan].month===w.month)mSpan++;}
   const dFirst=w.dates.find(x=>x.inSem)||w.dates[0];
   const dLast=[...w.dates].reverse().find(x=>x.inSem)||w.dates[5];
   const wkLbl=`${w.wkNo}주\n(${dFirst.d.getDate()}~${dLast.d.getDate()})`;
   const cells=grp.map(sn=>{
    const items=(bySubj[sn]&&bySubj[sn].buckets[i])||[];
    if(!items.length)return `<td></td><td>0</td>`;
    const unitMap=new Map();
    items.forEach(it=>{
     const u=it.unit||"학습";
     if(!unitMap.has(u))unitMap.set(u,[]);
     unitMap.get(u).push(it.seq);
    });
    const txt=[...unitMap.entries()].map(([u,seqs])=>`${u}(${seqs.join(",")})`).join("\n");
    return `<td class="left">${esc(txt)}</td><td>${items.length}</td>`;
   }).join("");
   rows.push(`<tr>${isFirstM?`<td rowspan="${mSpan}"><b>${w.month}</b></td>`:""}<td>${esc(wkLbl)}</td>${cells}</tr>`);
  }
  const sumCells=grp.map(sn=>`<td colspan="2"><b>${(bySubj[sn]&&bySubj[sn].total)||0}</b></td>`).join("");
  const colsSpec=grp.length===4?"4,7,18,4,18,4,18,4,19,4":grp.length===3?"4,8,25,4,25,4,26,4":"4,8,38,5,40,5";
  return `${gi?'<div class="page-break"></div>':""}
   <h4 class="center">연간 교육과정 진도표 (${S.school.year}학년도 ${sem}학기)</h4>
   <table class="compact" data-cols="${colsSpec}"><thead>
    <tr><th>월</th><th>주</th>${grp.map(sn=>`<th colspan="2">${esc(sn)}</th>`).join("")}</tr>
   </thead><tbody>${rows.join("")}<tr class="sum-row"><td colspan="2">계</td>${sumCells}</tr></tbody></table>`;
 }).join("");
}

/* ---------- Ⅳ-1. 교과 운영 계획 (2022 개정 실제 교과 목표·역량·성취기준·핵심아이디어 정식표 — 참조 15~27쪽) ---------- */
function buildSubjectOpTablesHtml(grade){
 const gd=S.grades[grade], band=bandKeyOf(grade), bandLbl=`【${band.replace("-","~")}학년군】`;
 const curBand=(typeof SUBJECT_CURRICULUM_2022!=="undefined"&&SUBJECT_CURRICULUM_2022[band])||{};
 const bandMap=STANDARDS_DB_2022[band]||{};
 const targetSubjs=gd.subjects.filter(s=>s.name!=="창체");
 return targetSubjs.map((s,si)=>{
  const spacedName=s.name==="학교자율시간"?"학교자율시간":(s.name.replace(/\s+/g,"").split("").join(" ")+" 과");
  const curData=curBand[s.name];
  let rowsHtml="";
  if(curData){
   const goalTxt=(curData.goal||[]).join("\n");
   const compTxt=curData.competency||`◦【교과역량】${s.competency||""}`;
   rowsHtml+=`<tr><td class="shade" data-cp="5"><b>목표</b></td><td colspan="2" class="left">${esc(goalTxt).replace(/\n/g,"<br>")}</td></tr>`;
   rowsHtml+=`<tr><td class="shade" data-cp="5"><b>교과역량</b></td><td colspan="2" class="left">${esc(compTxt)}</td></tr>`;
   (curData.domains||[]).forEach(d=>{
    const hasIdeas=d.ideas&&d.ideas.length>0;
    rowsHtml+=`<tr>
     <td class="shade" ${hasIdeas?'rowspan="2"':""} data-cp="5"><b>${esc(d.name)}</b></td>
     <td class="shade" data-cp="5"><b>성취<br>기준</b></td>
     <td class="left">${(d.stds||[]).map(st=>esc(st)).join("<br>")}</td>
    </tr>`;
    if(hasIdeas){
     rowsHtml+=`<tr>
      <td class="shade" data-cp="5"><b>핵심<br>아이<br>디어</b></td>
      <td class="left">${d.ideas.map(id=>esc(id)).join("<br>")}</td>
     </tr>`;
    }
   });
  }else{
   const domMap=s.name==="학교자율시간"
    ?{"학교자율활동":[`[${grade}자율] ${gd.autonomy.title||"학교자율시간"} 활동에 주도적으로 참여하고 산출물을 공유한다.`]}
    :(bandMap[s.name]||{});
   const domEntries=Object.entries(domMap);
   rowsHtml+=`<tr><td class="shade" data-cp="5"><b>목표</b></td><td colspan="2" class="left">${esc(s.name==="학교자율시간"?(gd.autonomy.desc||"학교 여건과 학생 흥미를 반영한 자율적 탐구·프로젝트 역량을 기른다."):`2022 개정 ${s.name} 교육과정의 핵심 개념과 역량을 기른다.`)}</td></tr>`;
   rowsHtml+=`<tr><td class="shade" data-cp="5"><b>교과역량</b></td><td colspan="2" class="left">◦【교과역량】${esc(s.competency||"핵심역량 함양")}</td></tr>`;
   rowsHtml+=domEntries.map(([dom,stds])=>`<tr>
     <td class="shade" data-cp="5"><b>${esc(dom)}</b></td>
     <td class="shade" data-cp="5"><b>성취<br>기준</b></td>
     <td class="left">${stds.map(st=>esc(st)).join("<br>")}</td>
    </tr>`).join("");
  }
  return `<div class="subj-banner${si?" page-break":""}" data-subj-name="${esc(spacedName)}" data-subj-band="${esc(bandLbl)}">${esc(spacedName)} ${esc(bandLbl)}</div>
   <table data-cols="9,6,85"><tbody>${rowsHtml}</tbody></table>`;
 }).join("");
}

/* ---------- Ⅳ-3. 범교과학습 지도 계획 (안전 51차시 + 범교과 주제별 상세표 — 참조 34~40쪽) ---------- */
function buildSafetyAndTopicsDetailHtml(cls){
 const gd=S.grades[String(cls.grade)];
 const ev=evaluateGrade(String(cls.grade));
 const allP=[...(curClassSem(cls,1).progress||[]).map(p=>({...p,sem:1})),...(curClassSem(cls,2).progress||[]).map(p=>({...p,sem:2}))].filter(p=>!p.excess);

 const safRows=[];
 SAFETY_7_DOMAINS.forEach(dom=>{
  const list=allP.filter(p=>p.safetyId===dom.id);
  if(!list.length){
   safRows.push(`<tr><td class="shade"><b>${esc(dom.name)}<br>(0)</b></td><td>-</td><td colspan="5">배정 차시 없음</td></tr>`);
   return;
  }
  list.forEach((p,idx)=>{
   safRows.push(`<tr>
    ${idx===0?`<td class="shade" rowspan="${list.length}"><b>${esc(dom.name)}<br>(${list.length})</b></td>`:""}
    <td>${esc(p.safetySub||dom.subcats[0])}</td>
    <td>${esc(p.subject)}</td><td class="left">${esc(p.unit||"-")}</td>
    <td class="left">${esc(p.title||"-")}</td><td>${esc(p.pages||"-")}</td><td>${p.sem}학기 ${p.seq}차시</td>
   </tr>`);
  });
 });
 const safSubjCnt={};
 allP.filter(p=>p.safetyId).forEach(p=>{const k=p.subject.slice(0,1);safSubjCnt[k]=(safSubjCnt[k]||0)+1;});
 const safSubjSummary=Object.entries(safSubjCnt).map(([k,v])=>`${k}(${v})`).join(", ");

 const topicTables=(gd.topics||[]).map(t=>{
  const list=allP.filter(p=>(p.tags||[]).includes(t.name));
  const subCnt={};
  list.forEach(p=>{const k=p.subject.slice(0,1);subCnt[k]=(subCnt[k]||0)+1;});
  const subTxt=Object.entries(subCnt).map(([k,v])=>`${k}(${v})`).join(", ");
  return `<h4>▣ ${esc(t.name)} 계획</h4>
   <table class="compact" data-cols="10,8,22,42,9,9"><thead><tr><th>시기</th><th>과목</th><th>단원</th><th>학습 내용</th><th>쪽</th><th>차시</th></tr></thead><tbody>
   ${list.map((p,i)=>`<tr><td>${p.sem}학기</td><td>${esc(p.subject)}</td><td class="left">${esc(p.unit||"-")}</td><td class="left">${esc(p.title||"-")}</td><td>${esc(p.pages||"-")}</td><td>${i+1}/${list.length}</td></tr>`).join("")||'<tr><td colspan="6">배정된 차시가 없습니다.</td></tr>'}
   <tr class="sum-row"><td colspan="6">◆ 총 시수: ${list.length}시간 (기준 ${t.req}시간)${subTxt?`   ▶ 과목별 시수: ${subTxt}`:""}</td></tr>
   </tbody></table>`;
 }).join("");

 return `<h4>▣ 학교 안전교육 계획(학교 안전교육 7대 표준안)</h4>
  <table class="compact" data-cols="11,12,8,18,28,8,15"><thead><tr><th>영역</th><th>중분류</th><th>과목</th><th>단원</th><th>학습 내용</th><th>쪽수</th><th>일시</th></tr></thead><tbody>
  ${safRows.join("")}
  <tr class="sum-row"><td colspan="7">◆ 합계: ${ev.safety.totalActual}시간 (법정 기준 51시간)${safSubjSummary?`   ${safSubjSummary}`:""}</td></tr>
  </tbody></table>
  ${topicTables}`;
}

/* ---------- Ⅳ-5. 교육과정 재구성 계획 병합표 (참조 41쪽 동일 구조) ---------- */
function buildReorgProjectTableHtml(grade,cls){
 const gd=S.grades[grade];
 const allP=[...(curClassSem(cls,1).progress||[]),...(curClassSem(cls,2).progress||[])].filter(p=>!p.excess);
 const rows=[];
 (gd.projects||[]).forEach((pr,idx)=>{
  const items=(pr.ids||[]).map(id=>allP.find(x=>x.id===id)).filter(Boolean);
  const bySubj=new Map();
  items.forEach(p=>{
   if(!bySubj.has(p.subject))bySubj.set(p.subject,{units:new Set(),cnt:0});
   const rec=bySubj.get(p.subject);
   if(p.unit)rec.units.add(p.unit);
   rec.cnt++;
  });
  const entries=[...bySubj.entries()];
  if(!entries.length){
   const uList=(typeof REAL_UNITS_BY_GRADE!=="undefined"&&REAL_UNITS_BY_GRADE[grade]&&REAL_UNITS_BY_GRADE[grade]["1"])||{};
   const uKor=(uList["국어"]&&uList["국어"][0]&&uList["국어"][0].u)||"교과 핵심 단원";
   rows.push(`<tr><td>${idx+1}</td><td class="left"><b>${esc(pr.title)}</b></td><td>${esc(pr.term||"1학기")}</td><td>국어·통합</td><td class="left">${esc(uKor)}</td><td>${pr.target}</td><td><b>${pr.target}</b></td><td>${esc(pr.competency||"핵심역량")}</td></tr>`);
   return;
  }
  const totCnt=items.length;
  entries.forEach(([sn,rec],ei)=>{
   rows.push(`<tr>
    ${ei===0?`<td rowspan="${entries.length}">${idx+1}</td><td rowspan="${entries.length}" class="left"><b>${esc(pr.title)}</b></td><td rowspan="${entries.length}">${esc(pr.term||"1학기")}</td>`:""}
    <td>${esc(sn)}</td><td class="left">${esc([...rec.units].join(", ")||"-")}</td><td>${rec.cnt}</td>
    ${ei===0?`<td rowspan="${entries.length}"><b>${totCnt}</b></td><td rowspan="${entries.length}">${esc(pr.competency||"핵심역량")}</td>`:""}
   </tr>`);
  });
 });
 return `<table data-cols="5,22,10,9,24,7,7,16"><thead><tr><th>순</th><th>주제</th><th>학습시기</th><th>관련 교과</th><th>관련 단원</th><th colspan="2">관련 차시</th><th>핵심역량</th></tr></thead><tbody>
  ${rows.join("")||'<tr><td colspan="8">등록된 교육과정 재구성 프로젝트가 없습니다.</td></tr>'}
 </tbody></table>
 <p>※ 세부 내용은 별도계획에 의함</p>`;
}

/* ---------- 실제 5장(Ⅰ~Ⅴ) 학년교육과정 편성·운영 계획 전체 (참조 46쪽 경운초 표준 레이아웃 완전 일치) ---------- */
function docCurriculum5ChHtml(grade){
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], doc=gd.curriculumDoc, gClasses=classesOfGrade(grade), repCls=gClasses[0]||curClass();
 const sc=S.school, pair=bandPairOf(grade), bKey=bandKeyOf(grade), bStd=BAND_STANDARDS_2022[bKey];
 const ann1=getAnnualData(repCls,1), ann2=getAnnualData(repCls,2);
 const w1=Math.max(1,Math.ceil(ann1.lessons.length/5)), w2=Math.max(1,Math.ceil(ann2.lessons.length/5));
 const sem1Time=buildWeeklyTimeOpTable(repCls,1,null);
 const sem2Time=buildWeeklyTimeOpTable(repCls,2,sem1Time.totals);

 // Ⅲ-1. 교과별 연간 배당 기준 (2년 병렬표)
 const isSecond=(grade===pair[1]);
 const otherGrade=isSecond?pair[0]:pair[1];
 const subjListNoAuto=gd.subjects;
 let sBaseT=0,sP1B=0,sP1A=0,sP2B=0,sP2A=0,sBandT=0;
 const allocRows=subjListNoAuto.map(s=>{
  const curAnn=(+s.plan1||0)+(+s.plan2||0);
  const otherObj=S.grades[otherGrade]&&S.grades[otherGrade].subjects.find(x=>x.name===s.name);
  const othBase=otherObj?(+otherObj.base||0):(s.base||0);
  const othAnn=otherObj?((+otherObj.plan1||0)+(+otherObj.plan2||0)):(gd.prevYearPlans[s.name]||othBase);
  const y1B=isSecond?othBase:(+s.base||0), y1A=isSecond?othAnn:curAnn;
  const y2B=isSecond?(+s.base||0):othBase, y2A=isSecond?curAnn:othAnn;
  const bStdVal=bStd.subjects[s.name]||(y1B+y2B);
  const d1=y1A-y1B, d2=y2A-y2B, bTot=y1A+y2A, bDiff=bTot-bStdVal;
  const r1=y1B>0?Math.round((d1/y1B)*100)+"%":"-";
  const r2=y2B>0?Math.round((d2/y2B)*100)+"%":"-";
  sBaseT+=bStdVal;sP1B+=y1B;sP1A+=y1A;sP2B+=y2B;sP2A+=y2A;sBandT+=bTot;
  return `<tr><td>${esc(s.group||"교과")}</td><td><b>${esc(s.name)}</b></td><td>${bStdVal}</td>
   <td>${y1B}</td><td><b>${y1A}</b></td><td>${d1>0?"+":""}${d1}</td><td>${r1}</td>
   <td>${y2B}</td><td><b>${y2A}</b></td><td>${d2>0?"+":""}${d2}</td><td>${r2}</td>
   <td><b>${bTot}</b></td><td>${bDiff>0?"+":""}${bDiff}</td></tr>`;
 }).join("");
 const sumD1=sP1A-sP1B, sumD2=sP2A-sP2B, sumBD=sBandT-sBaseT;

 // Ⅳ-2. 창체 편제·시간배당 및 1·2학기 운영표
 const crDoms=gd.creative.domains||[];
 const crS1=crDoms.reduce((a,d)=>a+(+d.sem1||0),0), crS2=crDoms.reduce((a,d)=>a+(+d.sem2||0),0);
 const crTableOf=sem=>{
  const acts=(gd.creative.activities||[]).filter(a=>+a.sem===sem);
  let cum=0;
  return `<h4>${sc.year}학년도 ${sem}학기</h4>
   <table class="compact" data-cols="7,24,33,12,6,6,12"><thead><tr><th>월</th><th>학습주제</th><th>활동 내용</th><th>영역</th><th>실시</th><th>누계</th><th>비고</th></tr></thead><tbody>
   ${acts.map(a=>{
    cum+=+a.hours||0;
    const dObj=CREATIVE_DOMAINS.find(x=>x.id===a.domain);
    return `<tr><td>${esc(a.month)}</td><td class="left">${esc(a.title)}</td><td class="left">▪ ${esc(a.subarea||a.title)}</td><td>${esc(dObj?dObj.name:a.domain)}</td><td>${a.hours}</td><td>${cum}</td><td>${esc(a.note||"")}</td></tr>`;
   }).join("")||'<tr><td colspan="7">등록된 활동이 없습니다.</td></tr>'}
   <tr class="sum-row"><td colspan="7">▶ ${sem}학기 총 시수: ${crDoms.map(d=>`${d.name}(${sem===1?d.sem1:d.sem2}시간)`).join("   ")}</td></tr>
   </tbody></table>`;
 };

 // Ⅰ-3. 실태 분석 (학생 4면 병합)
 const anaList=doc.analysis||[];
 const stuAna=anaList.filter(a=>String(a.cat||"").startsWith("학생"));
 const othAna=anaList.filter(a=>!String(a.cat||"").startsWith("학생"));
 const anaRows=[
  ...stuAna.map((a,i)=>`<tr>${i===0?`<td class="shade" rowspan="${stuAna.length}" data-cp="5"><b>학생</b></td>`:""}<td class="shade" data-cp="5"><b>${esc(a.cat.replace(/^학생\(|\)$/g,"")||"실태")}</b></td><td class="left">◇ ${esc(a.status)}</td><td class="left">▶ ${esc(a.implication)}</td></tr>`),
  ...othAna.map(a=>`<tr><td class="shade" colspan="2" data-cp="5"><b>${esc(a.cat)}</b></td><td class="left">◇ ${esc(a.status)}</td><td class="left">▶ ${esc(a.implication)}</td></tr>`)
 ].join("")||'<tr><td colspan="4">입력된 실태 분석이 없습니다.</td></tr>';

 const goals=(doc.goals||[]).filter(Boolean);
 const goalLabels=["가","나","다","라","마","바"];
 const specLines=String(doc.specialFeature||"").split("\n").map(x=>x.trim()).filter(Boolean);
 const totalStu=(+doc.boyCount||0)+(+doc.girlCount||0);
 const subjOnlyList=gd.subjects.filter(s=>s.name!=="창체"&&s.name!=="학교자율시간").map(s=>s.name);
 const weekSum=gd.periods.reduce((a,b)=>a+b,0);
 const schShort=(sc.name||"학교").replace(/초등학교$/,"");
 const tocRow=(title,isMaj)=>`<p class="${isMaj?"bold":""}">${isMaj?esc(title):"   "+esc(title)}  ${"·".repeat(Math.max(8,46-title.length))}</p>`;

 return `
  <!-- 표지 (참조 PDF 1쪽 동일 구조) -->
  <table class="borderless" data-cols="22,78"><tbody>
   <tr><td data-bf="10" data-cp="11"><b>${sc.year}학년도</b></td><td data-bf="20" class="right" data-cp="13">미래를 배운다 함께 성장한다</td></tr>
  </tbody></table>
  <div class="spacer" data-lines="3"></div>
  <table class="borderless" data-cols="33,34,33"><tbody>
   <tr><td data-bf="11"> </td><td data-bf="12"> </td><td data-bf="13"> </td></tr>
  </tbody></table>
  <p class="center cover-sub">${esc(sc.coverSlogan||"즐겁게 배우고 바르게 성장하는 학생")}</p>
  <h1>${grade}학년 교육과정</h1>
  <table class="borderless" data-cols="33,34,33"><tbody>
   <tr><td data-bf="11"> </td><td data-bf="12"> </td><td data-bf="13"> </td></tr>
  </tbody></table>
  <div class="spacer" data-lines="14"></div>
  <p class="center cover-school">${esc((sc.name||"대구경운초등학교").split("").join(" "))}</p>
  <p class="center">(${sc.year}학년도 ${grade}학년 교육과정 편성·운영 계획)</p>

  <!-- 차 례 (참조 PDF 2쪽 동일 구조) -->
  <div class="toc-banner page-break">차   례</div>
  <div class="spacer" data-lines="1"></div>
  ${tocRow("Ⅰ. 학년교육과정의 기저",true)}
  ${tocRow(`1. ${sc.officeName||"대구·서부 교육의 방향"}`,false)}
  ${tocRow(`2. ${schShort} 교육의 방향`,false)}
  ${tocRow("3. 학년 실태 분석",false)}
  <div class="spacer" data-lines="1"></div>
  ${tocRow("Ⅱ. 학년·학급 경영",true)}
  ${tocRow("1. 학년 교육 목표",false)}
  ${tocRow("2. 학년 경영 중점",false)}
  ${tocRow("3. 학년 교육 특색",false)}
  ${tocRow("4. 학년 경영 조직 및 지도 중점",false)}
  <div class="spacer" data-lines="1"></div>
  ${tocRow("Ⅲ. 학년교육과정 편제와 시간 운영 계획",true)}
  ${tocRow("1. 편제와 시간 배당",false)}
  ${tocRow("2. 연간 시간 운영 계획",false)}
  ${tocRow("3. 교육과정 연간지도 계획",false)}
  ${tocRow("4. 교육과정 자율화 계획",false)}
  <div class="spacer" data-lines="1"></div>
  ${tocRow("Ⅳ. 교육과정 운영",true)}
  ${tocRow("1. 교과 운영 계획",false)}
  ${tocRow("2. 창의적 체험활동 운영 계획",false)}
  ${tocRow("3. 범교과학습 지도 계획",false)}
  ${tocRow("4. 현장체험학습 운영 계획",false)}
  ${tocRow("5. 교육과정 재구성 계획",false)}
  <div class="spacer" data-lines="1"></div>
  ${tocRow("Ⅴ. 역량기반 과정중심 평가",true)}
  ${tocRow("1. 교과 평가",false)}
  ${tocRow("2. 창의적 체험활동 평가",false)}
  ${tocRow("3. 행동특성 및 종합의견",false)}

  <!-- Ⅰ장 -->
  <h2 class="page-break">Ⅰ. 학년교육과정의 기저</h2>
  <h3>1. ${esc(sc.officeName||"대구·서부 교육의 방향")}</h3>
  <table data-cols="100"><tbody>
   <tr><td data-bf="18" data-cp="9">미래를 배운다 함께 성장한다<br>삶을 주도하며 미래를 만들어가는 사람</td></tr>
   <tr><td class="left" data-bf="2">· 따뜻한 마음을 키워 올바른 인성을 기르겠습니다<br>· 학습역량을 높여 모두의 성장을 돕겠습니다<br>· 더 넓고 두터운 지원으로 모두의 가능성을 열겠습니다<br>· 학교의 안전을 채워 건강한 성장을 지원하겠습니다<br>· 교육공동체가 힘을 모아 배움의 장을 넓히겠습니다</td></tr>
  </tbody></table>
  <table data-cols="18,82"><tbody>
   <tr><td data-bf="10" data-cp="11"><b>역점추진과제</b></td><td class="left" data-bf="2">${esc(sc.officeTasks||"· (시교육청) 배움의 본질에 충실한 깊이 있는 탐구중심 학생주도수업\n· (서부) 전통이 살아있는 문화예술교육").replace(/\s*\/\s*/g,"\n· ")}</td></tr>
  </tbody></table>

  <h3 class="page-break">2. ${esc(schShort)} 교육의 방향</h3>
  <table data-cols="12,22,22,22,22"><tbody>
   <tr><td data-bf="19" data-cp="5"><b>교육<br>비전</b></td><td colspan="4" data-bf="18" data-cp="10"><b>${esc(sc.vision||"")}</b></td></tr>
   <tr><td data-bf="19" data-cp="5"><b>학습자상</b></td><td colspan="4" data-bf="18" data-cp="10"><b>${esc(sc.learner||"꿈을 키우며 배려와 창의로 세상을 밝히는 학생")}</b></td></tr>
   <tr><td data-bf="19" data-cp="5"><b>교육<br>목표</b></td>
    <td data-bf="14" data-cp="5"><b>${esc((sc.pillars||[])[0]||"바르게 행동하고\n따뜻한 학생")}</b></td>
    <td data-bf="15" data-cp="5"><b>${esc((sc.pillars||[])[1]||"배움과 성장을\n주도하는 학생")}</b></td>
    <td data-bf="16" data-cp="5"><b>${esc((sc.pillars||[])[2]||"소질을 찾아\n꿈을 키워가는 학생")}</b></td>
    <td data-bf="17" data-cp="5"><b>${esc((sc.pillars||[])[3]||"몸과 마음이\n건강한 학생")}</b></td>
   </tr>
   <tr><td data-bf="19" rowspan="2" data-cp="5"><b>미래<br>역량</b></td>
    <td data-bf="14" data-cp="5">바른 인성으로<br>상호 존중의<br>마음 기르기</td>
    <td data-bf="15" data-cp="5">개념기반 탐구학습<br>실천으로<br>미래역량 기르기</td>
    <td data-bf="16" data-cp="5">꿈과 끼를 키우는<br>교육활동으로<br>문화 지식인 기르기</td>
    <td data-bf="17" data-cp="5">스포츠클럽 활성화로<br>행복한<br>생활체육인 기르기</td>
   </tr>
   <tr>
    <td class="left">【협력적 소통 역량】<br>· 마음을 여는 관계존중 교육<br>· 나눔과 배려의 인성교육<br>· 따뜻한 독서인문교육<br>· 신뢰와 소통의 공동체 조성</td>
    <td class="left">【창의적 사고 역량】<br>· 실력을 기르는 기초·기본 교육<br>· 교육과정-수업-평가-기록 일체화<br>· 미래사회 대비 창의융합교육<br>· 수업 중심 학교문화 조성</td>
    <td class="left">【자기관리 역량】<br>· 체험 중심 진로교육 활성화<br>· 1인 1예술 심미적 소양 함양<br>· 잠재력을 꽃 피우는 맞춤형 교육<br>· 자아정체성·회복탄력성 마음교육</td>
    <td class="left">【공동체 역량】<br>· 전교생이 즐기는 생활체육 교육<br>· 자기존중 건강·체험활동 전개<br>· 365 행복하고 안전한 배움터<br>· 스포츠클럽 평생체육 기반 다지기</td>
   </tr>
   <tr><td data-bf="19" data-cp="5"><b>학교<br>특색</b></td><td colspan="4" class="left" data-bf="5">${esc(sc.schoolFeatures||"UP① 인성과 실력을 겸비한 인재를 육성하는 『High Five 경운』\nUP② 배움의 빛을 따뜻하게 나누고 미래를 누리는 『온빛 경운교육』").replace(/\s*\/\s*/g,"\n")}</td></tr>
   <tr><td data-bf="19" data-cp="5"><b>교육<br>중점</b></td><td colspan="4" class="left" data-bf="2">${esc(sc.schoolFocus||"사람답게 살아가는 힘 키우기 · 지혜롭게 생각하고 살아가는 힘 키우기\n당당하게 살아가는 힘 키우기 · 건강하게 살아가는 힘 키우기 · 다 함께 살아가는 힘 키우기")}</td></tr>
  </tbody></table>

  <h3 class="page-break">3. 학년 실태 분석</h3>
  <table data-cols="9,10,41,40"><thead><tr><th colspan="2">구분</th><th>실  태</th><th>시사점 및 교육과정 반영</th></tr></thead><tbody>
   ${anaRows}
  </tbody></table>

  <!-- Ⅱ장 (참조 PDF 6쪽 동일 구조) -->
  <h2 class="page-break">Ⅱ. 학년·학급 경영</h2>
  <h3>1. 학년 교육 목표</h3>
  ${goals.map((g,i)=>`<p>${goalLabels[i]||String(i+1)}. ${esc(g)}</p>`).join("")||"<p>가. 학년 교육목표를 입력하세요.</p>"}

  <h3>2. 학년 경영 중점</h3>
  <div class="slogan-box">${esc(doc.slogan||`소통으로 공감하고 협력으로 문제를 해결하는 행복한 ${grade}학년`)}</div>
  <table data-cols="10,33,57"><thead><tr><th>영 역</th><th>경 영 중 점</th><th>실 천 내 용</th></tr></thead><tbody>
   ${(doc.priorities||[]).map(p=>`<tr><td class="shade" data-cp="5"><b>${esc(p.area).replace(/\n/g,"<br>")}</b></td><td class="left">${esc(p.focus).replace(/\n/g,"<br>")}</td><td class="left">${esc(p.action).replace(/\n/g,"<br>")}</td></tr>`).join("")}
  </tbody></table>

  <h3>3. 학년 교육 특색</h3>
  <div class="feature-box">${specLines.length?specLines.map(l=>`⊙ ${esc(l)}`).join("\n"):"⊙ 학년 교육 특색을 입력하세요."}</div>

  <h3>4. 학년 경영 조직 및 지도 중점</h3>
  <table data-cols="6,9,13,38,13,10,11"><thead><tr><th>학반</th><th>담 임</th><th>연구교과</th><th>학급 특색</th><th>학교업무</th><th>학년업무</th><th>동아리활동</th></tr></thead><tbody>
   ${gClasses.map(c=>`<tr><td><b>${c.classNo}</b></td><td>${esc(c.teacher||"")}</td><td>${esc(c.researchSubject||"")}</td><td class="left">${esc(c.classFeature||"")}</td><td>${esc(c.schoolDuty||"")}</td><td>${esc(c.gradeDuty||"")}</td><td>${esc(c.clubName||"")}</td></tr>`).join("")}
  </tbody></table>

  <!-- Ⅲ장 -->
  <h2 class="page-break">Ⅲ. 학년교육과정 편제와 시간 운영 계획</h2>
  <h3>1. 편제와 시간 배당</h3>
  <h4>가. 편제</h4>
  <p>1) 1~6학년 교육과정은 교과(군)와 창의적 체험활동으로 편성한다.</p>
  <p>2) ${grade}학년 교과는 ${subjOnlyList.join(", ")} ${subjOnlyList.length}과목${gd.autonomy&&gd.autonomy.enabled?` 및 학교자율시간(${esc(gd.autonomy.title)})`:""}으로 편성한다.</p>
  <p>3) ${grade}학년 창의적 체험활동은 자율·자치 활동, 동아리 활동, 진로 활동으로 운영한다.</p>
  <p>4) ${grade}학년 창의적 체험활동 중 자율·자치 활동은 자율 활동, 자치 활동으로 운영한다.</p>
  <p>5) ${grade}학년 창의적 체험활동 중 동아리 활동은 학술·문화 및 여가 활동, 봉사활동으로 운영한다.</p>
  <p>6) ${grade}학년 창의적 체험활동 중 진로 활동은 진로 탐색 활동, 진로 설계 및 실천활동으로 운영한다.</p>

  <h4>나. 시간 배당</h4>
  <h4 class="center">◐ 교과별 연간 배당 기준 ◑</h4>
  <table class="compact" data-cols="7,12,8,7,7,6,7,7,7,6,7,10,9"><thead>
   <tr><th rowspan="2" colspan="2">구분</th><th rowspan="2">기준시수</th><th colspan="4">${pair[0]}학년(${isSecond?sc.year-1:sc.year}학년도)</th><th colspan="4">${pair[1]}학년(${isSecond?sc.year:sc.year+1}학년도)</th><th rowspan="2">학년군 합계시수</th><th rowspan="2">학년군 증감</th></tr>
   <tr><th>기준</th><th>본교</th><th>증감</th><th>비율</th><th>기준</th><th>본교</th><th>증감</th><th>비율</th></tr>
  </thead><tbody>
   ${allocRows}
   <tr class="sum-row"><td colspan="2">연간수업시간수</td><td>${sBaseT}</td><td>${sP1B}</td><td>${sP1A}</td><td>${sumD1>0?"+":""}${sumD1}</td><td>${sP1B?((sumD1/sP1B)*100).toFixed(1)+"%":"-"}</td><td>${sP2B}</td><td>${sP2A}</td><td>${sumD2>0?"+":""}${sumD2}</td><td>${sP2B?((sumD2/sP2B)*100).toFixed(1)+"%":"-"}</td><td>${sBandT}</td><td>${sumBD>0?"+":""}${sumBD}</td></tr>
  </tbody></table>

  <h4 class="center">◐ 평상기 및 탄력적 시정 운영기 운영 시간 ◑</h4>
  <table data-cols="16,29,9,27,9,10"><thead>
   <tr><th rowspan="2">구 분</th><th colspan="2">1 학 기</th><th colspan="2">2 학 기</th><th rowspan="2">계 (${w1+w2}주)</th></tr>
   <tr><th>기 간 (${sc.sem1Start} ~ ${sc.sem1End})</th><th>주수</th><th>기 간 (${sc.sem2Start} ~ ${sc.sem2End})</th><th>주수</th></tr>
  </thead><tbody>
   <tr><td><b>평상기</b></td><td>1학기 정규 수업 기간</td><td>${w1}주</td><td>2학기 정규 수업 기간</td><td>${w2}주</td><td>${w1+w2}주</td></tr>
   <tr><td><b>탄력적 시정 운영기</b></td><td>현장체험·생존수영·프로젝트 주간</td><td>탄력 운영</td><td>학예발표회·진로연계 주간</td><td>탄력 운영</td><td>학년 협의</td></tr>
  </tbody></table>

  <h4 class="center">◐ 주간 기준 수업 시수 ◑</h4>
  <table data-cols="22,13,13,13,13,13,13"><thead><tr><th>학년</th><th>월</th><th>화</th><th>수</th><th>목</th><th>금</th><th>계</th></tr></thead><tbody>
   <tr><td><b>${grade}학년</b></td>${gd.periods.map(p=>`<td>${p}</td>`).join("")}<td><b>${weekSum}</b></td></tr>
  </tbody></table>

  <h3 class="page-break">2. 연간 시간 운영 계획</h3>
  ${sem1Time.html}
  <div class="page-break"></div>
  ${sem2Time.html}

  <h3 class="page-break">3. 교육과정 연간지도 계획</h3>
  ${buildAnnualProgressGridHtml(repCls,1,sem1Time.weeks)}
  <div class="page-break"></div>
  ${buildAnnualProgressGridHtml(repCls,2,sem2Time.weeks)}

  <h3 class="page-break">4. 교육과정 자율화 계획</h3>
  <h4>가. 실태 분석</h4>
  <table data-cols="16,84"><thead><tr><th>구 분</th><th>실태 분석 내용</th></tr></thead><tbody>
   <tr><td class="shade" data-cp="5"><b>학생 실태</b></td><td class="left">${totalStu?`- 남학생(${doc.boyCount||0}명), 여학생(${doc.girlCount||0}명), 총 ${totalStu}명<br>`:""}${(stuAna.map(a=>"- "+esc(a.status)).join("<br>"))||"- 학년 실태 분석 내용"}</td></tr>
   <tr><td class="shade" data-cp="5"><b>환경 실태</b></td><td class="left">- ${esc((anaList.find(a=>a.cat.includes("환경")||a.cat.includes("학부모"))||{status:"학교 교육에 대한 신뢰와 기대가 높음"}).status)}</td></tr>
   <tr><td class="shade" data-cp="5"><b>학력 실태</b></td><td class="left">- ${esc((anaList.find(a=>a.cat.includes("학습"))||{status:"탐구와 토론 중심의 협력적 배움 활동에서 높은 동기를 보임"}).status)}</td></tr>
  </tbody></table>
  <h4>나. 중점 영역 선정</h4>
  <p>1) 유 형 : 협력 프로젝트 및 학생주도 탐구 중심 교육${gd.autonomy&&gd.autonomy.enabled?` / 학교자율시간(${esc(gd.autonomy.title)} ${gd.autonomy.hours}시간)`:""}</p>
  <p>2) 운영단위 : 학년 단위 운영</p>
  <table data-cols="24,76"><thead><tr><th>과 목 · 영역</th><th>중점 운영 프로그램</th></tr></thead><tbody>
   <tr><td><b>${gd.autonomy&&gd.autonomy.enabled?esc(gd.autonomy.title):"교과 통합 프로젝트"}</b></td><td class="left">${gd.autonomy&&gd.autonomy.enabled?`• ${esc(gd.autonomy.desc||"")}`:`• ${esc(doc.slogan||"협력 프로젝트 중심 교육과정 재구성 운영")}`}</td></tr>
  </tbody></table>
  <h4>다. 시수 운영</h4>
  ${docPlanHtml(grade)}

  <!-- Ⅳ장 -->
  <h2 class="page-break">Ⅳ. 교육과정 운영</h2>
  <h3>1. 교과 운영 계획</h3>
  ${buildSubjectOpTablesHtml(grade)}

  <h3 class="page-break">2. 창의적 체험활동 운영 계획</h3>
  <h4>가. 목표</h4>
  <p>창의적 체험활동은 학생들이 창의적인 다양한 활동에 주도적으로 참여함으로써 개인의 소질과 잠재력을 계발·신장하여 창의적인 삶의 태도를 기르고 공동체 의식을 함양하도록 하는 데 목표가 있다. 초등학교에서는 자신의 개성과 소질을 탐색하고 발견하여 공동체 생활에 필요한 기본 생활 습관과 시민의식을 기른다.</p>
  <h4>나. 기본 방향</h4>
  <p>1) 창의적 체험활동의 자율·자치, 동아리, 진로 활동이 서로 연계되고, 창의적 체험활동과 교과(군)가 상호 연계되며, 지역사회와 연계되도록 함</p>
  <p>2) 학생의 기초 생활 습관의 형성, 공동체 의식 함양에 중점을 둠</p>
  <p>3) 개성과 소질의 발현에 중점을 둠</p>
  <p>4) 학생의 자주적인 실천 활동을 중시하여 학생과 교사가 공동으로 협의하거나 학생들의 힘으로 활동 계획 수립 및 역할을 분담하도록 지원</p>
  <p>5) 학교와 지역사회의 특성을 고려하여 융통성 있게 편성해야 함</p>
  <h4>다. 운영</h4>
  <p>1) 창의적 체험활동은 학생들의 발달 수준, 학교의 여건 등을 종합적으로 고려하여 영역을 선택적으로 편성·운영할 수 있다.</p>
  <p>2) 자율·자치활동은 일상생활에 필요한 질서와 예절을 익혀 기본 생활 습관을 형성할 수 있도록 운영한다.</p>
  <p>3) 동아리활동은 학생들이 동아리를 선택하고 동아리에 참여하여 활동의 즐거움을 느끼고, 학생의 발달 단계를 고려하여 봉사의 의미를 깨닫는 학습 활동에 중점을 둔다.</p>
  <p>4) 진로 활동은 긍정적 자아 개념 형성, 일의 중요성 이해를 위한 진로 체험, 다양한 직업 세계의 탐색, 진로 기초소양 함양 등을 위한 활동을 계획하여 운영할 수 있다.</p>
  <h4>라. 영역별 내용 체계</h4>
  <table data-cols="14,22,64"><thead><tr><th>영역</th><th>활동</th><th>내용</th></tr></thead><tbody>
   <tr><td class="shade" rowspan="2" data-cp="5"><b>자율·자치<br>활동</b></td><td>자율 활동</td><td class="left">주제 탐구 활동, 적응 및 개척 활동, 프로젝트형 봉사활동</td></tr>
   <tr><td>자치 활동</td><td class="left">기본생활습관 형성 활동, 관계 형성 및 소통 활동, 공동체 자치활동</td></tr>
   <tr><td class="shade" rowspan="2" data-cp="5"><b>동아리<br>활동</b></td><td>학술·문화 및 여가 활동</td><td class="left">학술 동아리, 예술 동아리, 스포츠 동아리, 놀이 동아리</td></tr>
   <tr><td>봉사활동</td><td class="left">교내 봉사활동, 지역사회 봉사활동, 청소년 단체 활동</td></tr>
   <tr><td class="shade" rowspan="2" data-cp="5"><b>진로<br>활동</b></td><td>진로 탐색 활동</td><td class="left">자아탐색 활동, 진로이해 활동, 직업이해 활동, 정보탐색 활동</td></tr>
   <tr><td>진로 설계 및 실천 활동</td><td class="left">진로 준비 활동, 진로 계획 활동, 진로 체험 활동</td></tr>
  </tbody></table>

  <h4 class="page-break">마. 편제와 시간 배당</h4>
  <table data-cols="16,48,12,12,12"><thead><tr><th>영역</th><th>세부 영역</th><th>1학기</th><th>2학기</th><th>총계</th></tr></thead><tbody>
   ${crDoms.map(d=>`<tr><td><b>${esc(d.name)}</b></td><td class="left">${esc(d.detail||"")}</td><td>${d.sem1}</td><td>${d.sem2}</td><td><b>${(+d.sem1||0)+(+d.sem2||0)}</b></td></tr>`).join("")}
   <tr class="sum-row"><td colspan="2">${grade}학년 시간 배당</td><td>${crS1}</td><td>${crS2}</td><td>${crS1+crS2}</td></tr>
  </tbody></table>
  <h4 class="center">◐ 영역별 세부 활동내용 ◑</h4>
  <table data-cols="14,16,58,12"><thead><tr><th>영역</th><th>세부영역</th><th>활동 내용</th><th>비고</th></tr></thead><tbody>
   ${crDoms.map(d=>`<tr><td><b>${esc(d.name)}<br>(${(+d.sem1||0)+(+d.sem2||0)})</b></td><td>${esc(d.name)}</td><td class="left">${esc(d.detail||"")}</td><td></td></tr>`).join("")}
   <tr class="sum-row"><td colspan="2">시수 합계</td><td colspan="2">${crS1+crS2}시간</td></tr>
  </tbody></table>

  <h4 class="page-break">바. 창의적 체험활동 연간 운영 계획</h4>
  ${crTableOf(1)}
  <div class="page-break"></div>
  ${crTableOf(2)}

  <h3 class="page-break">3. 범교과학습 지도 계획</h3>
  ${buildSafetyAndTopicsDetailHtml(repCls)}

  <h3 class="page-break">4. 현장체험학습 운영 계획</h3>
  <table data-cols="7,13,13,27,18,10,12"><thead><tr><th>횟수</th><th>학습 날짜</th><th>장소</th><th>학습주제</th><th>시수운영 계획</th><th>이동 방법</th><th>버스 대수</th></tr></thead><tbody>
   ${(doc.fieldTrips||[]).map((f,i)=>`<tr><td>${i+1}회</td><td>${esc(f.date)}</td><td>${esc(f.place)}</td><td class="left">${esc(f.theme).replace(/\n/g,"<br>")}</td><td>${esc(f.hours).replace(/\n/g,"<br>")}</td><td>${esc(f.transport)}</td><td>${esc(f.buses)}</td></tr>`).join("")||'<tr><td colspan="7">등록된 현장체험학습이 없습니다.</td></tr>'}
  </tbody></table>

  <h3>5. 교육과정 재구성 계획</h3>
  ${buildReorgProjectTableHtml(grade,repCls)}

  <!-- Ⅴ장 -->
  <h2 class="page-break">Ⅴ. 역량기반 과정중심 평가</h2>
  <h3>1. 교과 평가</h3>
  <h4>가. 목적 및 방침</h4>
  <p>학력 평가를 통하여 교육과정 목표의 달성도를 측정하며, 학습 지도에 필요한 제반 자료를 수집·활용하여 그것을 수업에 반영함으로써 학생 개개인의 성장을 돕고, 교수·학습 개선을 위한 자료로 활용하려는 데 그 목적이 있다.</p>
  <p>1) 학습의 결과에 대한 일제 고사를 지양하여 교수·학습 방법의 개별화를 추구한다.</p>
  <p>2) 학습결과 중심의 평가에서 학습과정 중심의 평가로 전환하며, 정규 수업 시간 내 수행평가를 실시한다. (과제형·숙제형 수행평가 금지)</p>
  <p>3) 점수·등급·석차를 산출하지 않으며, 상·중·하 3단계 성취수준과 문장 서술형으로 기록·피드백한다.</p>
  <p>4) 모든 평가의 계획은 학교 교육 계획에 의거 학년에서 주관하여 실시하되 그 시기와 방법도 학년에서 정한다.</p>
  <p>5) 수행평가의 확대 실시로 인지적 영역뿐만 아니라 정의적·심동적 영역에 대한 종합적이고 전인적인 평가를 중시한다.</p>
  <p>6) 수행평가는 각 교과별 영역을 고루 평가하며, ${+grade<=2?"1~2학년 바른·슬기로운·즐거운 생활은 통합 기록한다.":"3~6학년 학교자율시간도 평가계획에 포함하여 운영한다."}</p>
  <p>7) 수업·평가 중 생성형 AI 활용 시 허용 범위·출처 표기 규칙을 사전 안내하며, 학생 개인정보를 입력하지 않고 AI 탐지기 결과만으로 부정행위를 단정하지 않는다.</p>
  <p>8) 평가 자료는 수합 보관하고, 학기 초 학교알리미 및 가정통신문을 통해 항시 공개한다.</p>

  <h4>나. 평가의 실제</h4>
  <table data-cols="15,10,10,65"><thead><tr><th>평가 내용</th><th>대 상</th><th>시 기</th><th>평가 방법</th></tr></thead><tbody>
   <tr><td><b>수시평가</b></td><td>전 학년</td><td>연중</td><td class="left">· 시간마다 필요시에 실시하고 결손 학습 보완을 하여 학습 능력 신장을 위한 개별 지도<br>· 교육의 질적 개선을 위한 교수·학습 과정에 투입<br>· 관찰, 체크리스트, 저널, 서·논술형 등 다양한 평가 방법을 활용<br>· 수업 중 진단평가, 수업 종료 시 형성평가, 단원 종료 시 총괄평가 등으로 실시</td></tr>
   <tr><td><b>과정중심<br>수행평가</b></td><td>전 학년</td><td>연중</td><td class="left">· 서술(주관식), 논술, 구술, 토론, 실기, 실험, 실습, 면접, 관찰, 연구보고서, 포트폴리오 등 다양한 수행평가 방법 활용<br>· 학년별로 수행평가 기준안(상·중·하)을 작성하여 평가<br>· 사전 예고제로 충분한 안내 및 준비 시간 확보</td></tr>
  </tbody></table>

  <h4>다. 교과 영역별 과정중심 수행평가 계획 (상·중·하)</h4>
  <table class="compact" data-cols="7,6,9,12,24,11,6,25"><thead><tr><th>교과</th><th>학기</th><th>영역</th><th>단원(주제)</th><th>성취기준(2022 원문) · 평가요소</th><th>평가방법</th><th>시기</th><th>평가기준 (상·중·하)</th></tr></thead><tbody>
   ${(doc.evaluations||[]).map(e=>{
    const lv=e.levels||{};
    const lvTxt=[lv.very?`[상] ${esc(lv.very)}`:"",lv.good?`[중] ${esc(lv.good)}`:"",lv.effort?`[하] ${esc(lv.effort)}`:""].filter(Boolean).join("<br>");
    return `<tr><td><b>${esc(e.subject)}</b></td><td>${esc(e.sem)}</td><td>${esc(e.domain||"")}</td><td class="left">${esc(e.unit||"-")}</td><td class="left">${esc(e.standard)}${e.element?`<br>▶ ${esc(e.element)}`:""}</td><td>${esc(e.method)}</td><td>${esc(e.timing||"수시")}</td><td class="left">${lvTxt||"-"}</td></tr>`;
   }).join("")||'<tr><td colspan="8">등록된 평가계획이 없습니다.</td></tr>'}
  </tbody></table>
  <p>※ 세부 내용은 별도계획(학기별 교과학습 평가계획서)에 의함</p>

  <h4>라. 결시자(미응시자) · 전입생 · 이의신청 처리 기준</h4>
  <p>1) 결시자(미응시자): 질병·출석인정 결석 등으로 평가에 참여하지 못한 학생은 가급적 동일 학기 내 별도 일시를 정하여 보충 평가 기회를 부여한다.</p>
  <p>2) 전입생: 전입 전 학교에서 이미 평가를 실시한 영역은 본교 기준에 준하여 인정하고, 미실시 영역은 별도 평가 기회를 부여한다.</p>
  <p>3) 이의신청: 평가 결과 통지일로부터 5일(공휴일 제외) 이내에 담임교사 또는 전담교사에게 이의신청할 수 있으며, 학교 학업성적관리위원회의 심의를 거쳐 결과를 회신한다.</p>

  <h3 class="page-break">2. 창의적 체험활동 평가</h3>
  <h4>가. 기본방향</h4>
  <p>1) 학생의 인성역량 강화를 위하여 협력적 문제해결의 과정과 결과가 충분히 반영되도록 평가한다.</p>
  <p>2) 과정 중심의 평가를 실시하며 활동 계획, 과정 또는 방법, 집단의 변화 또는 발전, 학생 개인의 발달 등을 고려하여 종합적으로 평가한다.</p>
  <p>3) 기능 평가, 행동 평가, 태도 평가 등의 누가 기록을 다양하게 활용하여 평가한다.</p>
  <p>4) 현장 학습의 조사, 탐구 활동의 보고서 등을 활용한다.</p>
  <p>5) 활동에 대한 지적, 정서적, 신체적 측면을 고르게 평가한다.</p>
  <p>6) 학생의 내재적인 동기와 자발적인 활동을 우선적으로 평가한다.</p>
  <p>7) 평소의 활동 상황을 누가 기록한 자료를 토대로 활동 실적, 진보의 정도, 행동의 변화, 특기 사항 등을 종합하여 평가한다.</p>
  <p>8) 개인별 평가와 집단별 평가를 조화롭게 평가한다.</p>
  <p>9) 학생 자신에 의한 평가, 학생 상호간의 평가를 고려하여 교사가 평가한다.</p>

  <h4>나. 평가 내용 및 방법</h4>
  <table data-cols="12,9,20,41,18"><thead><tr><th>영역</th><th>대상</th><th>평가 요소</th><th>평가 내용</th><th>평가 방법</th></tr></thead><tbody>
   <tr><td><b>자율·자치<br>활동</b></td><td rowspan="3">${grade}학년</td><td class="left">· 자율 활동<br>· 자치 활동</td><td class="left">· 생활 변화에의 적응 정도, 원만한 학교생활<br>· 민주적 의사 결정 정도, 협동심, 유대감<br>· 행사에의 자발적 참여도, 창의성</td><td rowspan="3">체크리스트,<br>관찰법,<br>활동기록,<br>보고서 등<br>평가영역에 따라<br>다양하게 활용</td></tr>
   <tr><td><b>동아리<br>활동</b></td><td class="left">· 학술·문화 및 여가 활동<br>· 봉사활동</td><td class="left">· 자발적 참여도, 창의성, 협동심<br>· 문화 예술적 정서 함양, 특기 적성 및 소질 계발<br>· 봉사 활동 실적 및 적극적 참여도</td></tr>
   <tr><td><b>진로<br>활동</b></td><td class="left">· 진로 탐색 활동<br>· 진로 설계 및 실천 활동</td><td class="left">· 소질과 적성 계발, 올바른 진로 계획 수립 정도<br>· 직업의 중요성 인식 정도, 자아존중감 형성 정도</td></tr>
  </tbody></table>

  <h4>다. 평가 기준</h4>
  <table data-cols="18,82"><thead><tr><th>기 준</th><th>평가 내용</th></tr></thead><tbody>
   <tr><td><b>참여도</b></td><td class="left">활동에 대한 흥미와 관심, 실천 활동에 대한 적극성, 자주성 등의 관점에서 평가</td></tr>
   <tr><td><b>협력도</b></td><td class="left">집단 활동 참여 정도, 실천 활동 협동성, 협력의 지속성 등의 관점에서 평가</td></tr>
   <tr><td><b>열성도</b></td><td class="left">활동에 대한 책임감, 실천에 있어서의 지속성, 능동성, 창의성 등의 관점에서 평가</td></tr>
   <tr><td><b>그 외 활동실적</b></td><td class="left">창의적 체험활동 실적을 통해 종합적으로 이루어 낸 실적이나 결과 평가 반영</td></tr>
  </tbody></table>
  <p>1) 영역별로 담임 또는 담당 교사가 수시로 평가하되, 담임교사가 종합한다.</p>
  <p>2) 평가의 결과는 평소의 활동 상황을 누가 기록한 자료를 토대로 활동 실적, 진보의 정도, 행동의 변화, 특기 사항 등을 종합하여 문장으로 기록한다.</p>
  <p>3) 학생을 비교하는 상대 평가가 아닌, 학생 각자의 성취도나 변화를 진단하는 절대 평가가 되도록 한다.</p>

  <h3>3. 행동특성 및 종합의견</h3>
  <h4>가. 기본방향</h4>
  <p>1) 행동특성 및 종합의견은 수시로 관찰하여 누가 기록된 행동특성을 바탕으로 총체적으로 학생을 이해할 수 있는 종합의견을 담임교사가 문장으로 입력한다.</p>
  <p>2) 장점과 단점은 누가 기록된 사실에 근거하여 입력하되, 단점을 입력하는 경우에는 변화 가능성과 함께 작성한다.</p>
  <h4>나. 행동특성별 평가 장면과 평가 관점</h4>
  <p>1) 수업 시간, 쉬는 시간, 방과 후 생활 등 학교생활 전반을 평가 장면으로 설정한다.</p>
  <p>2) 평가 장면에 따라 행동 특성을 관찰하여 평가를 실시한다.</p>`;
}

function docAssessmentPlanHtml(grade,semScope="both"){
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], doc=gd.curriculumDoc;
 const allEvals=doc.evaluations||[];
 const evals=semScope==="1"?allEvals.filter(e=>String(e.sem||"1학기").includes("1"))
  :semScope==="2"?allEvals.filter(e=>String(e.sem||"1학기").includes("2")):allEvals;
 const semLbl=semScope==="1"?"1학기":semScope==="2"?"2학기":"1·2학기";
 const scaleDesc="상 / 중 / 하 (3단계)";
 return `<h1>${esc(S.school.name||"초등학교")} ${S.school.year}학년도 ${grade}학년 ${semLbl} 교과학습 평가계획서</h1>
  <p style="text-align:center">적용 교육과정: 2022 개정 교육과정 · 성취수준 체계: ${scaleDesc} · 교육부훈령 제555호 · 학교알리미 공시 표준 양식</p>
  <h2>1. ${grade}학년 교과학습 평가 기본 방침 (초등 과정중심평가 필수반영사항)</h2>
  <table><thead><tr><th style="width:18%">구분</th><th>운영 지침 (초등 과정중심평가 · 훈령 제555호 기준)</th></tr></thead><tbody>
   <tr><td><b>수립·심의·공개</b></td><td class="left">학년(군)협의회에서 수립 → <b>학업성적관리위원회 심의</b> → 학교장 최종 결정 후 <b>학기 초 학생·학부모에게 공개</b>한다. 계획 변경 시 반드시 학업성적관리위원회 <b>재심의</b>를 거쳐 평가 실시 전에 재공지한다.</td></tr>
   <tr><td><b>선행·과제형 금지</b></td><td class="left">배울 기회를 주지 않은 내용·교육과정 범위 밖 출제(선행평가)를 금지하며, 수행평가는 <b>정규 교과 수업시간 중</b>에 실시한다. 가정에서 제작해 오는 <b>과제형(숙제형) 수행평가는 금지</b>한다.</td></tr>
   <tr><td><b>과정·피드백·자기평가</b></td><td class="left">결과뿐 아니라 학습·사고·문제해결 과정을 관찰·기록하며, <b>수행 도중 피드백 및 수정·개선 기회</b>와 <b>학생 자기평가</b> 성찰 기회를 제공한다. 동료평가 반영 시 사전 공지와 교사의 최종 검토를 거친다.</td></tr>
   <tr><td><b>점수·석차 미산출</b></td><td class="left">교과별 점수·등급·석차를 산출하지 않으며, 성취기준 도달 정도(${scaleDesc} 척도별 수행 특성)와 성장 피드백을 문장 서술형으로 학교생활기록부에 종합 기록한다.</td></tr>
   <tr><td><b>학년군 특이사항</b></td><td class="left">${+grade<=2?"1~2학년 바른 생활·슬기로운 생활·즐거운 생활은 특정 교과가 누락되지 않도록 통합적으로 평가·기록한다.":"3~6학년 학교자율시간 과목(활동)도 성취기준 기반 평가계획에 포함하여 학생의 개별적 특성과 성장을 문장으로 기록한다."}</td></tr>
   <tr><td><b>AI 활용 공정성</b></td><td class="left">수업·평가에서 생성형 AI를 활용하는 경우 허용 범위·출처 표기·유의 사항을 사전 안내하며, 학생 개인정보를 입력하지 않고 AI 탐지기 결과만으로 부정행위를 단정하지 않는다.</td></tr>
  </tbody></table>
  <h2>2. 교과 영역별 과정중심 수행평가 세부 계획 (${semLbl} · ${evals.length}건)</h2>
  <table class="compact"><thead><tr><th>교과</th><th>학기·시기</th><th>영역·단원</th><th>성취기준 (2022 원문) · 평가요소</th><th>수업·평가 방법, 연계의 주안점</th><th>평가기준 (상·중·하)</th></tr></thead><tbody>
  ${evals.map(e=>{
   const lv=e.levels||{};
   const linkTxt=(e.lessonLink&&e.lessonLink.trim())?e.lessonLink.trim():(typeof buildRuleLessonLink==="function"?buildRuleLessonLink(e.subject,e.domain,e.unit,e.method,e.standard):e.method||"");
   const lvTxt=[lv.very?`<b>[상]</b> ${esc(lv.very)}`:"",lv.good?`<b>[중]</b> ${esc(lv.good)}`:"",lv.effort?`<b>[하]</b> ${esc(lv.effort)}`:""].filter(Boolean).join("<br>");
   return `<tr><td><b>${esc(e.subject)}</b></td><td>${esc(e.sem)}<br>${esc(e.timing||"수시")}</td><td class="left"><b>${esc(e.domain||"")}</b><br>${esc(e.unit||"-")}</td><td class="left">${esc(e.standard)}${e.element?`<br>▶ <b>평가요소:</b> ${esc(e.element)}`:""}</td><td class="left">${esc(linkTxt).replace(/\n/g,"<br>")}</td><td class="left">${lvTxt||"-"}</td></tr>`;
  }).join("")||'<tr><td colspan="6">등록된 평가계획이 없습니다. 7단계 수행평가 빌더에서 영역별 평가를 추가해 주세요.</td></tr>'}
  </tbody></table>
  <h2>3. 학생 맞춤형 조정 · 예외 처리 · 사후 관리 기준</h2>
  <table><thead><tr><th style="width:18%">구분</th><th>처리 기준 (시·도 학업성적관리 시행지침 및 학교 규정 준용)</th></tr></thead><tbody>
   <tr><td><b>특수·개별 맞춤 조정</b></td><td class="left">특수교육대상학생(개별화교육계획 IEP 연계), 다문화 학생 등 개별 학생의 발달 수준과 특성에 따라 성취기준 도달을 공정하게 확인할 수 있도록 평가 방법을 조정한다(임의 면제 금지).</td></tr>
   <tr><td><b>결시자·미응시자</b></td><td class="left">질병·출석인정 결석 등으로 평가에 참여하지 못한 학생에게는 동일 학기 내 별도 일시를 정하여 보충 평가 기회를 부여한다. 장기 결석 등은 학교 학업성적관리규정에 따라 처리한다.</td></tr>
   <tr><td><b>전입·전출 학적변동</b></td><td class="left">전입 전 학교에서 이미 평가를 실시한 영역은 본교 기준에 준하여 인정하고, 미실시 영역은 별도 평가 기회를 부여한다.</td></tr>
   <tr><td><b>결과 확인·이의신청·보관</b></td><td class="left">학생 본인이 결과를 확인하되 타인에게 성적 정보가 노출되지 않도록 보호한다. 평가 결과 통지일로부터 학교 규정 기한 내 이의신청 시 학업성적관리위원회 심의를 거쳐 처리하며, 수행평가 결과물은 확인 완료 후 심의된 보관 기간 동안 보관한다.</td></tr>
  </tbody></table>`;
}

function buildDocHtml(kind,opts={}){
 const g=opts.grade||curGradeStr(), cls=opts.cls||curClass(), sem=opts.sem||curSem();
 const semScope=opts.semScope||(typeof exportSemScope!=="undefined"?exportSemScope:"both");
 const sems=semScope==="1"?[1]:semScope==="2"?[2]:[1,2];
 const semLbl=semScope==="1"?"1학기":semScope==="2"?"2학기":"1·2학기";
 switch(kind){
  case "eval":return docEvalHtml();
  case "curriculum":return docCurriculum5ChHtml(g);
  case "assessment":return docAssessmentPlanHtml(g,semScope);
  case "plan":return `<h1>${esc(S.school.name)} ${g}학년 시수 편성표</h1>`+docPlanHtml(g);
  case "events":return `<h1>${esc(S.school.name)} ${S.school.year}학년도 학사일정</h1>`+docEventsHtml();
  case "classes":return `<h1>${esc(S.school.name)} 학급별 기초시간표 (${semLbl})</h1>`+sems.map((sm,i)=>(i?'<div class="page-break"></div>':"")+docClassesHtml(opts.onlyGrade,sm)).join("");
  case "teachers":return `<h1>${esc(S.school.name)} 전담교사별 시간표 (${semLbl})</h1>`+sems.map((sm,i)=>(i?'<div class="page-break"></div>':"")+docTeachersHtml(sm)).join("");
  case "rooms":return `<h1>${esc(S.school.name)} 특별실별 시간표 (${semLbl})</h1>`+sems.map((sm,i)=>(i?'<div class="page-break"></div>':"")+docRoomsHtml(sm)).join("");
  case "annual":return `<h1>${esc(S.school.name)} 연간시간표 (${semLbl})</h1>`+docAnnualHtml(cls,sem,semScope);
  case "weekly":return docWeeklyHtml(cls,sem,opts.weekStart,opts);
  case "creative":return `<h1>${esc(S.school.name)} ${g}학년 창체 운영계획 (${semLbl})</h1>`+docCreativeHtml(g,semScope);
  case "safety":return `<h1>${esc(S.school.name)} ${g}학년 학교안전교육(51차시)</h1>`+docSafetyHtml(cls);
  case "topics":return `<h1>${esc(S.school.name)} ${g}학년 범교과 지도계획</h1>`+docTopicsHtml(cls);
  case "progress":return `<h1>${esc(S.school.name)} 교과·창체 전 과목 진도표 (${semLbl})</h1>`+sems.map((sm,i)=>(i?'<div class="page-break"></div>':"")+docProgressHtml(cls,sm)).join("");
  case "progress_annual_grid":return `<h1>${esc(S.school.name)} 교육과정 연간지도 계획 진도표</h1>`+docProgressAnnualGridHtml(cls);
  case "progress_unit":return `<h1>${esc(S.school.name)} 교과별 단원·차시 요약 진도표</h1>`+docProgressUnitSummaryHtml(cls);
  case "progress_subject":return `<h1>${esc(S.school.name)} 교과별 단독 진도표 (${semLbl})</h1>`+docProgressSubjectHtml(cls,sem,opts.subject,semScope);
  case "progress_creative":return `<h1>${esc(S.school.name)} 창체 학기별 진도표 (${semLbl})</h1>`+docProgressCreativeHtml(cls,semScope);
  case "projects":return `<h1>${esc(S.school.name)} 프로젝트 학습 계획</h1>`+docProjectsHtml(g);
  default:return docCurriculum5ChHtml(g);
 }
}

/* ---------- HTML 블록을 XLSX 다중 시트로 자동 변환 ---------- */
function htmlToXlsxSheets(html,defaultName){
 const blocks=parseHtmlToBlocks(html);
 const sheets=[];
 let curTitle=defaultName||"교육과정";
 let curRows=[];
 const flush=()=>{
  if(curRows.length){sheets.push({name:curTitle,rows:curRows});curRows=[];}
 };
 blocks.forEach(b=>{
  if(b.type==="h1"){
   curRows.push({kind:"title",cells:[b.text]});
  }else if(b.type==="h2"){
   flush();
   curTitle=b.text.replace(/^[ⅠⅡⅢⅣⅤ\d\.\s]+/,"").trim()||defaultName;
   curRows.push({kind:"title",cells:[b.text]});
  }else if(b.type==="h3"){
   curRows.push({kind:"title",cells:[b.text]});
  }else if(b.type==="p"){
   curRows.push({kind:"data",cells:[b.text]});
  }else if(b.type==="table"){
   const occ=[];
   b.rows.forEach((r,ri)=>{
    if(!occ[ri])occ[ri]=[];
    const outCells=[];
    let col=0;
    r.cells.forEach(c=>{
     while(occ[ri][col]){outCells[col]="";col++;}
     const numVal=/^-?\d+(\.\d+)?$/.test(c.text)?Number(c.text):c.text;
     outCells[col]=numVal;
     for(let rr=0;rr<c.rowspan;rr++){
      if(!occ[ri+rr])occ[ri+rr]=[];
      for(let cc=0;cc<c.colspan;cc++){
       occ[ri+rr][col+cc]=true;
       if(rr===0&&cc>0)outCells[col+cc]="";
      }
     }
     col+=c.colspan;
    });
    const isHdr=r.cells.every(c=>c.header);
    curRows.push({kind:isHdr?"header":r.isSum?"sum":"data",cells:outCells});
   });
   curRows.push({kind:"data",cells:[""]});
  }
 });
 flush();
 return sheets.length?sheets:[{name:defaultName||"문서",rows:[{kind:"data",cells:["내용 없음"]}]}];
}

function triggerBlobDownload(name,blob){
 const url=URL.createObjectURL(blob);
 const a=document.createElement("a");
 a.href=url;a.download=name;a.style.display="none";
 document.body.appendChild(a);a.click();a.remove();
 return url;
}

/* ---------- 3종 원클릭 내보내기 실행 함수 ---------- */
const CLEAN_FILE_PREFIX={
 eval:"전교교육과정_총괄표",
 curriculum:"학년교육과정_전체",
 assessment:"과정중심_평가계획표",
 plan:"시수편성표",
 events:"연간학사일정",
 classes:"학급별_기초시간표",
 teachers:"전담교사별_시간표",
 rooms:"특별실별_시간표",
 annual:"연간시간표_통계",
 weekly:"주간학습안내",
 progress_annual_grid:"연간지도계획_3과목진도표",
 progress:"전과목_차시별진도표",
 progress_unit:"교과별_단원요약진도표",
 progress_subject:"교과단독_진도표",
 progress_creative:"창체_진도표",
 creative:"창의적체험활동_계획",
 safety:"학교안전교육_51차시",
 topics:"범교과_지도계획",
 projects:"프로젝트학습_계획"
};

async function exportDocHwpx(kind,opts={}){
 try{
  const meta=DOC_CATALOG.find(d=>d.id===kind)||{label:kind,landscape:false,semSplit:false};
  const targetGrade=String(opts.grade||curGradeStr());
  const targetCls=opts.cls||curClass();
  const semScope=opts.semScope||(typeof exportSemScope!=="undefined"?exportSemScope:"both");
  const semTag=meta.semSplit?(semScope==="1"?"_1학기":semScope==="2"?"_2학기":"_1·2학기"):"";
  let blob, fname;
  if(kind==="curriculum"&&typeof buildCurriculumHwpxFromTemplate==="function"){
   blob=await buildCurriculumHwpxFromTemplate(targetGrade);
   fname=`(붙임)${S.school.year}학년도_${targetGrade}학년_교육과정_편성·운영_계획.hwpx`;
  }else if(kind==="assessment"&&typeof buildAssessmentHwpxFromTemplate==="function"){
   blob=await buildAssessmentHwpxFromTemplate(targetGrade,semScope);
   fname=`${S.school.year}학년도_${targetGrade}학년${semTag}_과정중심평가계획표.hwpx`;
  }else if((kind==="progress"||kind==="progress_subject"||kind==="progress_creative")&&typeof buildProgressHwpxFromTemplate==="function"){
   const subjFilter=kind==="progress_creative"?"창체":kind==="progress_subject"?(opts.subject||exportProgressSubject||"국어"):"";
   blob=await buildProgressHwpxFromTemplate(targetCls,semScope,subjFilter);
   const subjTag=subjFilter?`_${subjFilter}`:"_전과목";
   fname=`${S.school.year}학년도_${targetCls.grade}학년${targetCls.classNo}반${semTag}${subjTag}_진도표.hwpx`;
  }else{
   const html=buildDocHtml(kind,{...opts,semScope});
   const title=`${S.school.name||"학교"} ${S.school.year} ${meta.label}`;
   blob=await buildHwpxFromHtml(html,title,meta.landscape,{onePage:kind==="weekly"});
   const prefix=CLEAN_FILE_PREFIX[kind]||kind;
   const subjTag=(kind==="progress_subject"&&(opts.subject||exportProgressSubject))?`_${opts.subject||exportProgressSubject}`:"";
   if(kind==="weekly"&&opts.weekStart){
    const wkTag=opts.wkNo?`${opts.wkNo}주_`:"";
    fname=`${prefix}_${targetCls.grade}학년${targetCls.classNo}반_${wkTag}${opts.weekStart.replace(/-/g,"")}.hwpx`;
   }else{
    fname=`${prefix}${subjTag}_${targetGrade}학년${semTag}_${todayCompact()}.hwpx`;
   }
  }
  const url=triggerBlobDownload(fname,blob);
  const sizeKb=(blob.size/1024).toFixed(1);
  showToastHtml(`✔ HWPX 생성 완료 (${sizeKb}KB) · 자동 저장이 안 되면 클릭: <a href="${url}" download="${esc(fname)}" style="color:inherit;text-decoration:underline;font-weight:800">${esc(fname)}</a>`,"ok");
 }catch(e){
  showToast(`⚠ HWPX 생성 실패: ${e.message}`,"err");
 }
}

async function exportDocXlsx(kind,opts={}){
 try{
  const meta=DOC_CATALOG.find(d=>d.id===kind)||{label:kind,semSplit:false};
  const semScope=opts.semScope||(typeof exportSemScope!=="undefined"?exportSemScope:"both");
  const semTag=meta.semSplit?(semScope==="1"?"_1학기":semScope==="2"?"_2학기":"_1·2학기"):"";
  const html=buildDocHtml(kind,{...opts,semScope});
  const sheets=htmlToXlsxSheets(html,meta.label.slice(0,22));
  const blob=await buildXlsxBlob(sheets);
  const prefix=CLEAN_FILE_PREFIX[kind]||kind;
  const subjTag=(kind==="progress_subject"&&(opts.subject||exportProgressSubject))?`_${opts.subject||exportProgressSubject}`:"";
  let fname;
  if(kind==="weekly"&&opts.weekStart){
   const cObj=opts.cls||curClass();
   const wkTag=opts.wkNo?`${opts.wkNo}주_`:"";
   fname=`${prefix}_${cObj.grade}학년${cObj.classNo}반_${wkTag}${opts.weekStart.replace(/-/g,"")}.xlsx`;
  }else{
   fname=`${prefix}${subjTag}_${opts.grade||curGradeStr()}학년${semTag}_${todayCompact()}.xlsx`;
  }
  const url=triggerBlobDownload(fname,blob);
  const sizeKb=(blob.size/1024).toFixed(1);
  showToastHtml(`✔ 엑셀 생성 완료 (${sizeKb}KB · 시트 ${sheets.length}개) · 자동 저장이 안 되면 클릭: <a href="${url}" download="${esc(fname)}" style="color:inherit;text-decoration:underline;font-weight:800">${esc(fname)}</a>`,"ok");
 }catch(e){
  showToast(`⚠ 엑셀 생성 실패: ${e.message}`,"err");
 }
}

async function exportAllXlsxWorkbook(){
 try{
  const targets=["eval","plan","events","classes","teachers","rooms","annual","progress_annual_grid","progress_unit","progress","creative","safety","topics","projects"];
  const allSheets=[];
  targets.forEach(k=>{
   const meta=DOC_CATALOG.find(d=>d.id===k);
   const shs=htmlToXlsxSheets(buildDocHtml(k),meta.label.slice(0,16));
   allSheets.push(...shs);
  });
  const blob=await buildXlsxBlob(allSheets);
  const fname=`${S.school.name||"학교"}_${S.school.year}_전교교육과정_통합_${todayCompact()}.xlsx`;
  const url=triggerBlobDownload(fname,blob);
  const sizeKb=(blob.size/1024).toFixed(1);
  showToastHtml(`✔ 전교 통합 엑셀 생성 완료 (${sizeKb}KB · ${allSheets.length}개 시트) · 자동 저장이 안 되면 클릭: <a href="${url}" download="${esc(fname)}" style="color:inherit;text-decoration:underline;font-weight:800">${esc(fname)}</a>`,"ok");
 }catch(e){
  showToast(`⚠ 통합 엑셀 생성 실패: ${e.message}`,"err");
 }
}

/* ---------- 특정 학년 또는 전교(1~6학년) 선택 일괄 제작 (HWPX/ZIP · XLSX · PDF) ---------- */
async function exportSelectedGradesHwpx(grades){
 try{
  const list=(grades&&grades.length)?grades:[curGradeStr()];
  if(list.length===1){
   return exportDocHwpx("curriculum",{grade:list[0]});
  }
  const entries=[];
  for(const g of list){
   const hBlob=typeof buildCurriculumHwpxFromTemplate==="function"
    ?await buildCurriculumHwpxFromTemplate(g)
    :await buildHwpxFromHtml(docCurriculum5ChHtml(g),`${S.school.name||"학교"} ${S.school.year}학년도 ${g}학년 교육과정 편성·운영 계획`,false);
   const bytes=new Uint8Array(await hBlob.arrayBuffer());
   entries.push({name:`(붙임)${S.school.year}학년도_${g}학년_교육과정_편성·운영_계획.hwpx`,data:bytes,store:true});
  }
  const zipBlob=await buildZipArchive(entries,"application/zip");
  const tag=list.length===6?"전학년(1-6)":list.join(",")+"학년";
  const fname=`${S.school.name||"학교"}_${S.school.year}_${tag}_교육과정_HWPX_${todayCompact()}.zip`;
  const url=triggerBlobDownload(fname,zipBlob);
  const sizeKb=(zipBlob.size/1024).toFixed(1);
  showToastHtml(`✔ 선택 ${list.length}개 학년 HWPX 일괄 묶음 생성 완료 (${sizeKb}KB) · 자동 저장이 안 되면 클릭: <a href="${url}" download="${esc(fname)}" style="color:inherit;text-decoration:underline;font-weight:800">${esc(fname)}</a>`,"ok");
 }catch(e){
  showToast(`⚠ 다학년 HWPX 일괄 생성 실패: ${e.message}`,"err");
 }
}

/* ---------- 학년부장용 동학년 전 반 교사 배분 일괄 ZIP 패키지 ---------- */
async function exportGradePackageZip(grade,semScope){
 try{
  grade=String(grade||curGradeStr());
  semScope=semScope||(typeof exportSemScope!=="undefined"?exportSemScope:"both");
  const semTag=semScope==="1"?"1학기":semScope==="2"?"2학기":"1·2학기";
  const gClasses=classesOfGrade(grade);
  const entries=[];
  const addBlob=async(name,blob)=>{
   const bytes=new Uint8Array(await blob.arrayBuffer());
   entries.push({name,data:bytes,store:true});
  };

  // 1. 학년 교육과정 편성·운영 계획 전체 (원본 마스터 틀)
  if(typeof buildCurriculumHwpxFromTemplate==="function"){
   await addBlob(`01_${S.school.year}학년도_${grade}학년_교육과정_편성·운영_계획.hwpx`,await buildCurriculumHwpxFromTemplate(grade));
  }
  // 2. 학년 과정중심 평가계획표 (샘플 원본 틀)
  if(typeof buildAssessmentHwpxFromTemplate==="function"){
   await addBlob(`02_${S.school.year}학년도_${grade}학년_${semTag}_과정중심평가계획표.hwpx`,await buildAssessmentHwpxFromTemplate(grade,semScope));
  }
  // 3. 동학년 학급별 기초시간표
  const ttHtml=buildDocHtml("classes",{onlyGrade:grade,semScope});
  await addBlob(`03_${S.school.year}학년도_${grade}학년_${semTag}_학급별_기초시간표.hwpx`,await buildHwpxFromHtml(ttHtml,`${grade}학년 기초시간표`,false));

  // 4. 반별 전 과목 진도표 (진도표 샘플 원본 틀) + 1주 주간학습안내 (한 장 HWPX)
  for(const c of gClasses){
   if(typeof buildProgressHwpxFromTemplate==="function"){
    await addBlob(`반별_진도표/${grade}학년_${c.classNo}반_${semTag}_전과목_진도표.hwpx`,await buildProgressHwpxFromTemplate(c,semScope,""));
   }
   const wkSem=semScope==="2"?2:1;
   const wkHtml=buildDocHtml("weekly",{cls:c,sem:wkSem,wkNo:1,shade:S.ui.weeklyShade!==false});
   await addBlob(`반별_주간학습안내/${grade}학년_${c.classNo}반_${wkSem}학기_1주_주간학습안내.hwpx`,await buildHwpxFromHtml(wkHtml,`${grade}학년 ${c.classNo}반 주간학습안내`,false,{onePage:true}));
  }

  const zipBlob=await buildZipArchive(entries,"application/zip");
  const fname=`${S.school.name||"학교"}_${S.school.year}_${grade}학년_전반(${gClasses.length}학급)_교사배분패키지_${semTag}_${todayCompact()}.zip`;
  const url=triggerBlobDownload(fname,zipBlob);
  const sizeKb=(zipBlob.size/1024).toFixed(1);
  showToastHtml(`✔ ${grade}학년 전 반(${gClasses.length}학급 · 총 ${entries.length}개 HWPX) 배분 패키지 생성 완료 (${sizeKb}KB) · 클릭: <a href="${url}" download="${esc(fname)}" style="color:inherit;text-decoration:underline;font-weight:800">${esc(fname)}</a>`,"ok");
 }catch(e){
  showToast(`⚠ 학년 배분 패키지 생성 실패: ${e.message}`,"err");
 }
}

async function exportSelectedGradesXlsx(grades){
 try{
  const list=(grades&&grades.length)?grades:[curGradeStr()];
  if(list.length===1){
   return exportDocXlsx("curriculum",{grade:list[0]});
  }
  const allSheets=[];
  allSheets.push(...htmlToXlsxSheets(docEvalHtml(),"전교총괄"));
  list.forEach(g=>{
   const shs=htmlToXlsxSheets(docPlanHtml(g),`${g}학년_시수`);
   allSheets.push(...shs);
   allSheets.push(...htmlToXlsxSheets(docCreativeHtml(g),`${g}학년_창체`));
   const rep=classesOfGrade(g)[0];
   if(rep)allSheets.push(...htmlToXlsxSheets(docSafetyHtml(rep),`${g}학년_안전51`));
  });
  const blob=await buildXlsxBlob(allSheets);
  const tag=list.length===6?"전학년(1-6)":list.join(",")+"학년";
  const fname=`${S.school.name||"학교"}_${S.school.year}_${tag}_교육과정_${todayCompact()}.xlsx`;
  const url=triggerBlobDownload(fname,blob);
  const sizeKb=(blob.size/1024).toFixed(1);
  showToastHtml(`✔ 선택 ${list.length}개 학년 통합 엑셀 생성 완료 (${sizeKb}KB · ${allSheets.length}개 시트) · 클릭: <a href="${url}" download="${esc(fname)}" style="color:inherit;text-decoration:underline;font-weight:800">${esc(fname)}</a>`,"ok");
 }catch(e){
  showToast(`⚠ 다학년 엑셀 생성 실패: ${e.message}`,"err");
 }
}

function printSelectedGradesPdf(grades){
 const list=(grades&&grades.length)?grades:[curGradeStr()];
 $("#pageStyle").textContent=`@page{size:A4 portrait;margin:12mm}`;
 $("#printArea").innerHTML=list.map((g,idx)=>(idx?'<div class="page-break"></div>':"")+docCurriculum5ChHtml(g)).join("");
 window.print();
}

function openDocPreview(kind,opts={}){
 const meta=DOC_CATALOG.find(d=>d.id===kind)||{label:kind,landscape:false};
 const html=buildDocHtml(kind,opts);
 modalState={type:"preview",kind,label:meta.label,landscape:meta.landscape,html,opts};
 render();
}

function printDocPdf(kind,opts={}){
 const meta=DOC_CATALOG.find(d=>d.id===kind)||{label:kind,landscape:false};
 $("#pageStyle").textContent=`@page{size:A4 ${meta.landscape?"landscape":"portrait"};margin:12mm}`;
 $("#printArea").innerHTML=buildDocHtml(kind,opts);
 window.print();
}

/* ---------- 학교 HWPX 제출 양식 자리표시자 채우기 ---------- */
const HWPX_PLACEHOLDERS=["학교명","학년도","학년","반","학년반","담임","학기","시작일","종료일","오늘날짜","교육비전","학년목표","학년특색","안전총시수","자율시간제목","자율시간시수"];
async function fillSchoolHwpxTemplate(file){
 const buf=new Uint8Array(await file.arrayBuffer());
 const zip=await unzipEntries(buf);
 if(!zip.names.includes("mimetype")||!zip.names.some(n=>/^Contents\/section\d+\.xml$/i.test(n)))
  throw new Error("올바른 HWPX 파일이 아닙니다.");
 const cls=curClass(), gd=curGradeObj(), ev=evaluateGrade(curGradeStr());
 const [st,en]=semRange(curSem());
 const vals={
  "학교명":S.school.name||"","학년도":String(S.school.year||""),"학년":curGradeStr(),
  "반":String(cls.classNo||""),"학년반":classLabel(cls),"담임":cls.teacher||"",
  "학기":String(curSem()),"시작일":st,"종료일":en,
  "오늘날짜":todayCompact().replace(/(\d{4})(\d{2})(\d{2})/,"$1-$2-$3"),
  "교육비전":S.school.vision||"",
  "학년목표":(gd.curriculumDoc.goals||[]).filter(Boolean).join(" / "),
  "학년특색":gd.curriculumDoc.specialFeature||"",
  "안전총시수":String(ev.safety.totalActual),
  "자율시간제목":gd.autonomy.title||"","자율시간시수":String(gd.autonomy.hours||0)
 };
 const enc=new TextEncoder();
 let replaced=0;
 const names=[...zip.names].sort((a,b)=>(a==="mimetype"?-1:0)-(b==="mimetype"?-1:0));
 const entries=[];
 for(const name of names){
  let data=await zip.read(name);
  if(/^Contents\/(section\d+|masterPage\d+)\.xml$/i.test(name)&&data){
   const doc=xmlDoc(data);
   elsByLocal(doc,"p").filter(p=>!elsByLocal(p,"tbl").length).forEach(p=>{
    const ts=elsByLocal(p,"t");if(!ts.length)return;
    const joined=ts.map(t=>t.textContent).join("");
    if(!joined.includes("{{"))return;
    let changed=false;
    const out=joined.replace(/\{\{\s*([^{}]+?)\s*\}\}/g,(m,k)=>{
     const kk=k.trim();
     if(Object.prototype.hasOwnProperty.call(vals,kk)){replaced++;changed=true;return vals[kk];}
     return m;
    });
    if(changed){ts[0].textContent=out;ts.slice(1).forEach(t=>t.textContent="");}
   });
   let xml=new XMLSerializer().serializeToString(doc);
   if(!xml.startsWith("<?xml"))xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+xml;
   data=enc.encode(xml);
  }
  entries.push({name,data,store:name==="mimetype"});
 }
 const blob=await buildZipArchive(entries,"application/hwp+zip");
 const outName=file.name.replace(/\.hwpx$/i,"")+"_채움_"+todayCompact()+".hwpx";
 triggerBlobDownload(outName,blob);
 showToast(`✔ 학교 틀 HWPX 채우기 완료 (${replaced}곳 치환): ${outName}`,"ok");
}
