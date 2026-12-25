/* ---------- 14종 교육과정 문서 생성기 (HWPX · XLSX · PDF 통합) ---------- */
const DOC_CATALOG=[
 {id:"eval",label:"전교 교육과정 편성·시수·오류점검 총괄표 (1~6학년)",landscape:true,group:"학교 전체"},
 {id:"curriculum",label:"학년 교육과정 편성·운영 계획 (Ⅰ~Ⅴ장 전체)",landscape:false,group:"학년 교육과정"},
 {id:"assessment",label:"학기별 교과학습 평가계획서 (학교알리미 공시 표준)",landscape:true,group:"학년 교육과정"},
 {id:"plan",label:"학년·학년군 시수 편성표 (자율화 증감율)",landscape:true,group:"편성·학사"},
 {id:"events",label:"연간 학사일정 및 단축·연장수업표",landscape:false,group:"편성·학사"},
 {id:"classes",label:"학년·전교 학급별 기초시간표",landscape:true,group:"시간표·전담"},
 {id:"teachers",label:"전교 전담교사별 시간표 및 시수 집계",landscape:true,group:"시간표·전담"},
 {id:"rooms",label:"특별실별 사용 시간표",landscape:true,group:"시간표·전담"},
 {id:"annual",label:"연간시간표 (학기 전체 전개)",landscape:true,group:"시간표·전담"},
 {id:"weekly",label:"주간학습안내 (선택 주)",landscape:false,group:"시간표·전담"},
 {id:"creative",label:"창의적 체험활동(3영역) 연간 운영계획",landscape:false,group:"창체·안전·범교과"},
 {id:"safety",label:"학교안전교육 7대 표준안(51차시) 계획",landscape:true,group:"창체·안전·범교과"},
 {id:"topics",label:"범교과 학습주제·의무교육 지도계획",landscape:true,group:"창체·안전·범교과"},
 {id:"progress",label:"교과·창체 연간 진도표 (출판사 포함)",landscape:true,group:"진도·프로젝트"},
 {id:"projects",label:"교육과정 재구성·프로젝트 학습 계획",landscape:false,group:"진도·프로젝트"}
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

function docClassesHtml(onlyGrade){
 const list=onlyGrade?classesOfGrade(onlyGrade):S.classes;
 const sem=curSem();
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

function docTeachersHtml(){
 const sem=curSem();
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

function docRoomsHtml(){
 const sem=curSem();
 if(!S.rooms.length)return "<h2>특별실별 시간표</h2><p>등록된 특별실이 없습니다.</p>";
 return `<h2>전교 특별실별 사용 시간표 (${sem}학기)</h2>`+S.rooms.map(r=>{
  const mat=buildRoomMatrix(r.id,sem);
  return `<h3>${esc(r.name)} (동시 수용 ${r.capacity}학급)</h3>
   <table><thead><tr><th>교시</th>${DAYS.map(d=>`<th>${d}요일</th>`).join("")}</tr></thead><tbody>
   ${mat.map((row,p)=>`<tr><th>${p+1}교시</th>${row.map(items=>`<td>${items.map(x=>`${esc(x.label)} ${esc(x.subject)}${x.teacher?" ("+esc(x.teacher)+")":""}`).join("<br>")}</td>`).join("")}</tr>`).join("")}
   </tbody></table>`;
 }).join("");
}

function docAnnualHtml(cls,sem){
 cls=cls||curClass();sem=sem||curSem();
 const data=getAnnualData(cls,sem);
 return `<h2>${classLabel(cls)} ${sem}학기 연간시간표 (수업일 ${data.lessons.length}일 · 확보 ${data.cap}시간)</h2>
  <table><thead><tr><th>날짜</th><th>요일</th>${Array.from({length:data.maxP},(_,p)=>`<th>${p+1}교시</th>`).join("")}<th>행사·단축/연장</th></tr></thead><tbody>
  ${data.lessons.map(l=>`<tr><td>${l.date}</td><td>${DAYS[l.day]}</td>${Array.from({length:data.maxP},(_,p)=>`<td>${esc(l.cells[p]||"")}</td>`).join("")}<td class="left">${esc(l.event)}${l.adjustment?" / "+esc(l.adjustment):""}</td></tr>`).join("")}
  </tbody></table>`;
}

function docWeeklyHtml(cls,sem,weekStart){
 cls=cls||curClass();sem=sem||curSem();
 const data=getAnnualData(cls,sem);
 const first=weekStart||(data.lessons[0]?data.lessons[0].date:semRange(sem)[0]);
 const weekEnd=addDaysStr(first,6);
 const weekLessons=data.lessons.filter(l=>l.date>=first&&l.date<=weekEnd);
 const cs=curClassSem(cls,sem);
 // 주간 진도 매칭
 const seqCounter={};
 data.lessons.forEach(l=>{
  if(l.date<first)l.cells.forEach(c=>{if(c)seqCounter[c]=(seqCounter[c]||0)+1;});
 });
 const rows=[];
 weekLessons.forEach(l=>{
  l.cells.forEach((subj,p)=>{
   if(!subj)return;
   seqCounter[subj]=(seqCounter[subj]||0)+1;
   const pr=(cs.progress||[]).find(x=>!x.excess&&x.subject===subj&&x.seq===seqCounter[subj]);
   rows.push(`<tr><td>${l.date.slice(5)} (${DAYS[l.day]})</td><td>${p+1}교시</td><td><b>${esc(subj)}</b></td><td>${seqCounter[subj]}차시</td><td class="left">${esc(pr?pr.title:"")}</td><td class="left">${esc(l.event||"")}</td></tr>`);
  });
 });
 return `<h2>${classLabel(cls)} 주간학습안내 (${first} ~ ${weekEnd})</h2>
  <p>담임: ${esc(cls.teacher||"")} · 학급 특색: ${esc(cls.classFeature||"")}</p>
  <table><thead><tr><th>날짜</th><th>교시</th><th>교과</th><th>차시</th><th>학습 내용</th><th>안내·행사</th></tr></thead>
  <tbody>${rows.join("")||'<tr><td colspan="6">선택한 주에 수업일이 없습니다.</td></tr>'}</tbody></table>`;
}

function docCreativeHtml(grade){
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], cr=gd.creative;
 let s1=0,s2=0;
 const domRows=(cr.domains||[]).map(d=>{
  const tot=(+d.sem1||0)+(+d.sem2||0);s1+=+d.sem1||0;s2+=+d.sem2||0;
  return `<tr><td><b>${esc(d.name)}</b></td><td>${d.sem1}</td><td>${d.sem2}</td><td><b>${tot}</b></td><td class="left">${esc(d.detail||"")}</td></tr>`;
 }).join("");
 const actRows=(cr.activities||[]).map(a=>{
  const dObj=CREATIVE_DOMAINS.find(x=>x.id===a.domain);
  return `<tr><td>${a.sem}학기</td><td>${esc(a.month)}</td><td>${esc(dObj?dObj.name:a.domain)}</td><td>${esc(a.subarea||"")}</td><td class="left">${esc(a.title)}</td><td>${a.hours}</td><td>${esc(a.note||"")}</td></tr>`;
 }).join("");
 return `<h2>${grade}학년 창의적 체험활동 운영 계획 (2022 개정 3영역)</h2>
  <h3>1. 영역별 편제와 시간 배당</h3>
  <table><thead><tr><th>영역</th><th>1학기</th><th>2학기</th><th>총계</th><th>주요 활동 내용</th></tr></thead>
  <tbody>${domRows}<tr class="sum-row"><td>합계</td><td>${s1}</td><td>${s2}</td><td>${s1+s2}</td><td>-</td></tr></tbody></table>
  <h3>2. 창의적 체험활동 연간 운영 계획</h3>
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
 return `<h2>${classLabel(cls)} ${sem}학기 교과·창체 연간 진도표</h2>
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

/* ---------- 실제 5장(Ⅰ~Ⅴ) 학년교육과정 편성·운영 계획 전체 (실제 학교 HWPX 구조 준수) ---------- */
function docCurriculum5ChHtml(grade){
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], doc=gd.curriculumDoc, gClasses=classesOfGrade(grade), repCls=gClasses[0]||curClass();
 const ann1=getAnnualData(repCls,1), ann2=getAnnualData(repCls,2);
 const w1=Math.max(1,Math.ceil(ann1.lessons.length/5)), w2=Math.max(1,Math.ceil(ann2.lessons.length/5));

 // 창체 1·2학기 주간 운영 계획표 (실제 경운초 TBL#41 형식)
 const crTableOf=sem=>{
  const acts=(gd.creative.activities||[]).filter(a=>+a.sem===sem);
  return `<h4>${S.school.year}학년도 ${sem}학기 ${grade}학년 창의적 체험활동 연간 운영 계획</h4>
   <table><thead><tr><th>월</th><th>영역</th><th>세부영역</th><th>활동·학습 주제</th><th>시수</th><th>비고</th></tr></thead><tbody>
   ${acts.map(a=>{const dObj=CREATIVE_DOMAINS.find(x=>x.id===a.domain);
    return `<tr><td>${esc(a.month)}</td><td>${esc(dObj?dObj.name:a.domain)}</td><td>${esc(a.subarea||"-")}</td><td class="left">${esc(a.title)}</td><td>${a.hours}</td><td>${esc(a.note||"")}</td></tr>`;
   }).join("")||'<tr><td colspan="6">등록된 활동이 없습니다.</td></tr>'}
   </tbody></table>`;
 };

 return `<h1>${S.school.year}학년도 ${grade}학년 교육과정 편성·운영 계획</h1>
  <p style="text-align:center"><b>${esc(S.school.name||"초등학교")}</b> · ${grade}학년 (${gClasses.length}학급 · 담임 ${gClasses.map(c=>esc(c.teacher||c.classNo+"반")).join(", ")})</p>

  <h3>차 례</h3>
  <table><thead><tr><th>장</th><th>주요 구성 내용</th></tr></thead><tbody>
   <tr><td><b>Ⅰ. 학년교육과정의 기저</b></td><td class="left">1. 학교 교육의 방향 · 2. 학년 실태 분석</td></tr>
   <tr><td><b>Ⅱ. 학년·학급 경영</b></td><td class="left">1. 학년 교육 목표 · 2. 학년 경영 중점 · 3. 학년 교육 특색 · 4. 학년 경영 조직</td></tr>
   <tr><td><b>Ⅲ. 학년교육과정 편제와 시간 운영</b></td><td class="left">1. 편제와 시간 배당 · 2. 연간 시간 운영 · 3. 학교자율시간 · 4. 연간 학사일정</td></tr>
   <tr><td><b>Ⅳ. 교육과정 운영</b></td><td class="left">1. 교과 운영 · 2. 창의적 체험활동(3영역) · 3. 안전교육(7대 51차시) 및 범교과 · 4. 현장체험학습 · 5. 교육과정 재구성(프로젝트)</td></tr>
   <tr><td><b>Ⅴ. 역량기반 과정중심 평가</b></td><td class="left">1. 교과 평가의 실제 · 2. 과정중심 수행평가 계획 · 3. 창체 평가 · 4. 행동특성 및 종합의견</td></tr>
  </tbody></table>

  <h2 class="page-break">Ⅰ. 학년교육과정의 기저</h2>
  <h3>1. 학교 교육의 방향</h3>
  <table><thead><tr><th>교육비전</th><th colspan="3">${esc(S.school.vision||"")}</th></tr></thead><tbody>
   <tr>${(S.school.pillars||["","","",""]).slice(0,4).map(p=>`<td>${esc(p)}</td>`).join("")}</tr>
  </tbody></table>
  <h3>2. 학년 실태 분석</h3>
  <table><thead><tr><th>구분</th><th>실태</th><th>시사점 및 교육과정 반영</th></tr></thead><tbody>
  ${(doc.analysis||[]).map(a=>`<tr><td><b>${esc(a.cat)}</b></td><td class="left">${esc(a.status)}</td><td class="left">${esc(a.implication)}</td></tr>`).join("")||'<tr><td colspan="3">입력된 실태 분석이 없습니다.</td></tr>'}
  </tbody></table>

  <h2 class="page-break">Ⅱ. 학년·학급 경영</h2>
  <h3>1. 학년 교육 목표</h3>
  <ul>${(doc.goals||[]).filter(Boolean).map(g=>`<li>${esc(g)}</li>`).join("")||"<li>학년 교육목표를 입력하세요.</li>"}</ul>
  <h3>2. 학년 경영 중점</h3>
  <table><thead><tr><th>영역</th><th>경영 중점</th><th>실천 내용</th></tr></thead><tbody>
  ${(doc.priorities||[]).map(p=>`<tr><td><b>${esc(p.area)}</b></td><td class="left">${esc(p.focus)}</td><td class="left">${esc(p.action)}</td></tr>`).join("")}
  </tbody></table>
  <h3>3. 학년 교육 특색</h3>
  <p>⊙ ${esc(doc.specialFeature||"미입력")}</p>
  <h3>4. 학년 경영 조직</h3>
  <table><thead><tr><th>학반</th><th>담임</th><th>연구교과</th><th>학급 특색</th><th>학교업무</th><th>학년업무</th><th>동아리</th></tr></thead><tbody>
  ${gClasses.map(c=>`<tr><td>${c.grade}-${c.classNo}</td><td>${esc(c.teacher||"")}</td><td>${esc(c.researchSubject||"")}</td><td class="left">${esc(c.classFeature||"")}</td><td>${esc(c.schoolDuty||"")}</td><td>${esc(c.gradeDuty||"")}</td><td>${esc(c.clubName||"")}</td></tr>`).join("")}
  </tbody></table>

  <h2 class="page-break">Ⅲ. 학년교육과정 편제와 시간 운영 계획</h2>
  ${docPlanHtml(grade)}
  <h3>연간 시간 운영 계획 (주수·수업일수)</h3>
  <table><thead><tr><th>구분</th><th>1학기 (${S.school.sem1Start} ~ ${S.school.sem1End})</th><th>2학기 (${S.school.sem2Start} ~ ${S.school.sem2End})</th><th>연간 계</th></tr></thead><tbody>
   <tr><td><b>수업 주수</b></td><td>약 ${w1}주</td><td>약 ${w2}주</td><td><b>약 ${w1+w2}주</b></td></tr>
   <tr><td><b>수업 일수</b></td><td>${ann1.lessons.length}일</td><td>${ann2.lessons.length}일</td><td><b>${ann1.lessons.length+ann2.lessons.length}일</b></td></tr>
   <tr><td><b>확보 시수</b></td><td>${ann1.cap}시간</td><td>${ann2.cap}시간</td><td><b>${ann1.cap+ann2.cap}시간</b></td></tr>
  </tbody></table>
  ${gd.autonomy&&gd.autonomy.enabled?`<h3>학교자율시간 운영 계획</h3>
   <table><thead><tr><th>과목·활동명</th><th>운영 학기</th><th>확보 시수</th><th>주요 운영 내용</th></tr></thead><tbody>
   <tr><td><b>${esc(gd.autonomy.title)}</b></td><td>${gd.autonomy.semester}학기</td><td>${gd.autonomy.hours}시간</td><td class="left">${esc(gd.autonomy.desc||"")}</td></tr>
   </tbody></table>`:""}
  ${docEventsHtml()}

  <h2 class="page-break">Ⅳ. 교육과정 운영</h2>
  <h3>1. 교과 운영 계획 (교과역량 · 채택 출판사)</h3>
  <table><thead><tr><th>교과</th><th>출판사</th><th>핵심 교과역량</th></tr></thead><tbody>
  ${gd.subjects.map(s=>`<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.publisher||"미선택")}</td><td class="left">${esc(s.competency||"")}</td></tr>`).join("")}
  </tbody></table>
  ${docClassesHtml(grade)}
  ${docCreativeHtml(grade)}
  ${crTableOf(1)}
  ${crTableOf(2)}
  <div class="page-break"></div>
  ${docSafetyHtml(repCls)}
  <div class="page-break"></div>
  ${docTopicsHtml(repCls)}
  <h3>4. 현장체험학습 운영 계획</h3>
  <table><thead><tr><th>횟수</th><th>학습 날짜</th><th>장소</th><th>학습주제</th><th>시수운영 계획</th><th>이동 방법</th><th>버스 대수</th></tr></thead><tbody>
  ${(doc.fieldTrips||[]).map((f,i)=>`<tr><td>${i+1}회</td><td>${esc(f.date)}</td><td>${esc(f.place)}</td><td class="left">${esc(f.theme)}</td><td>${esc(f.hours)}</td><td>${esc(f.transport)}</td><td>${esc(f.buses)}</td></tr>`).join("")||'<tr><td colspan="7">등록된 현장체험학습이 없습니다.</td></tr>'}
  </tbody></table>
  ${docProjectsHtml(grade)}

  <h2 class="page-break">Ⅴ. 역량기반 과정중심 평가</h2>
  <h3>1. 초등 과정중심평가 기본 방침 (2022 개정 · 교육청 평가 지침)</h3>
  <table><thead><tr><th>구분</th><th>운영 원칙 및 세부 내용</th></tr></thead><tbody>
   <tr><td><b>수시·과정중심 평가</b></td><td class="left">일제식 지필평가를 지양하고, 정규 수업 시간 내 학생의 학습 과정과 성장을 확인하는 과정중심 수행평가를 실시한다. (<b>과제형·숙제형 수행평가 금지</b>)</td></tr>
   <tr><td><b>성취수준·서술형 기록</b></td><td class="left">점수·등급·석차를 산출하지 않으며, 성취기준 도달 정도(${(doc.evaluations||[]).some(e=>e.scale==="4"||(e.levels&&e.levels.normal))?"4단계(매우 잘함/잘함/보통/노력 요함)":"3단계(매우 잘함/잘함/노력 요함)"})와 문장 서술형으로 기록·피드백한다.${+grade<=2?" 1~2학년 바른·슬기로운·즐거운 생활은 통합하여 기록한다.":" 3~6학년 학교자율시간도 평가계획에 포함하여 운영한다."}</td></tr>
   <tr><td><b>생성형 AI 활용 기준</b></td><td class="left">수업·평가 중 생성형 AI 활용 시 허용 범위·출처 표기 규칙을 사전 안내하며, 학생 개인정보를 입력하지 않고 AI 탐지기 결과만으로 부정행위를 단정하지 않는다.</td></tr>
  </tbody></table>
  <h3>2. 교과 영역별 과정중심 수행평가 계획</h3>
  <table><thead><tr><th>교과</th><th>학기</th><th>영역</th><th>단원(주제)</th><th>성취기준(2022 원문) · 평가요소</th><th>평가방법</th><th>시기</th><th>평가기준 (성취수준)</th></tr></thead><tbody>
  ${(doc.evaluations||[]).map(e=>{
   const lv=e.levels||{};
   const lvTxt=[lv.very?`[매우 잘함] ${esc(lv.very)}`:"",lv.good?`[잘함] ${esc(lv.good)}`:"",lv.normal?`[보통] ${esc(lv.normal)}`:"",lv.effort?`[노력 요함] ${esc(lv.effort)}`:""].filter(Boolean).join("<br>");
   return `<tr><td><b>${esc(e.subject)}</b></td><td>${esc(e.sem)}</td><td>${esc(e.domain||"")}</td><td class="left">${esc(e.unit||"-")}</td><td class="left">${esc(e.standard)}${e.element?`<br>▶ ${esc(e.element)}`:""}</td><td>${esc(e.method)}</td><td>${esc(e.timing||"수시")}</td><td class="left">${lvTxt||"-"}</td></tr>`;
  }).join("")||'<tr><td colspan="8">등록된 평가계획이 없습니다.</td></tr>'}
  </tbody></table>
  <h3>3. 결시자(미응시자) · 전입생 · 이의신청 처리 기준</h3>
  <ul>
   <li><b>결시자(미응시자) 처리:</b> 질병·출석인정 결석 등으로 평가에 참여하지 못한 학생은 가급적 동일 학기 내 별도 일시를 정하여 보충 평가 기회를 부여한다. 장기 결석 등으로 평가가 불가능한 경우 학교 학업성적관리규정에 따라 처리한다.</li>
   <li><b>전입생 처리:</b> 전입 전 학교에서 이미 평가를 실시한 영역은 전입교의 성취수준 기준에 준하여 인정하거나, 미실시 영역에 한하여 별도 평가 기회를 부여한다.</li>
   <li><b>이의신청 절차:</b> 학생·학부모가 평가 결과에 이의가 있는 경우 통지일로부터 5일(공휴일 제외) 이내에 담임교사 또는 교과전담교사에게 이의신청할 수 있으며, 학교 학업성적관리위원회의 심의를 거쳐 결과를 회신한다.</li>
  </ul>
  <h3>4. 창의적 체험활동 평가 계획</h3>
  <table><thead><tr><th>영역</th><th>대상</th><th>평가 요소</th><th>평가 내용</th><th>평가 방법</th></tr></thead><tbody>
   <tr><td><b>자율·자치활동</b></td><td>${grade}학년</td><td class="left">자치적응 · 창의주제활동 · 봉사연계활동</td><td class="left">기본생활습관, 학급자치 참여도, 공동체 배려 실천</td><td>관찰법, 체크리스트, 활동기록</td></tr>
   <tr><td><b>동아리활동</b></td><td>${grade}학년</td><td class="left">학술·문화·예술·스포츠·여가활동</td><td class="left">자발적 참여도, 창의성, 협동심, 소질 계발</td><td>관찰법, 실기·작품, 포트폴리오</td></tr>
   <tr><td><b>진로활동</b></td><td>${grade}학년</td><td class="left">자기이해 · 진로탐색 · 진로설계 및 실천</td><td class="left">소질·적성 탐색, 진로 계획 수립 및 실천 태도</td><td>자기평가, 활동보고서, 관찰법</td></tr>
  </tbody></table>
  <table><thead><tr><th>평가 기준</th><th>세부 평가 내용</th></tr></thead><tbody>
   <tr><td><b>참여도</b></td><td class="left">활동에 대한 흥미와 관심, 실천 활동에 대한 적극성 및 자주성</td></tr>
   <tr><td><b>협력도</b></td><td class="left">집단 활동 참여 정도, 실천 활동 협동성, 협력의 지속성</td></tr>
   <tr><td><b>열성도</b></td><td class="left">활동에 대한 책임감, 실천에 있어서의 지속성, 능동성 및 창의성</td></tr>
   <tr><td><b>활동실적</b></td><td class="left">창의적 체험활동 실적을 통해 종합적으로 이루어 낸 결과 및 성장 정도</td></tr>
  </tbody></table>
  <h3>5. 행동특성 및 종합의견</h3>
  <ul>
   <li>수시로 관찰하여 누가 기록된 행동특성을 바탕으로 총체적으로 학생을 이해할 수 있는 종합의견을 담임교사가 문장으로 입력한다.</li>
   <li>장점과 단점은 누가 기록된 사실에 근거하여 입력하되, 단점을 입력하는 경우에는 변화 가능성과 함께 작성한다.</li>
  </ul>`;
}

function docAssessmentPlanHtml(grade){
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], doc=gd.curriculumDoc;
 const evals=doc.evaluations||[];
 const has4=evals.some(e=>e.scale==="4"||(e.levels&&e.levels.normal));
 const scaleDesc=has4?"4단계 (매우 잘함 / 잘함 / 보통 / 노력 요함)":"3단계 (매우 잘함 / 잘함 / 노력 요함)";
 return `<h1>${esc(S.school.name||"초등학교")} ${S.school.year}학년도 ${grade}학년 교과학습 평가계획서</h1>
  <p style="text-align:center">적용 교육과정: 2022 개정 교육과정 · 성취수준 체계: ${scaleDesc} · 학교알리미 공시 표준 양식</p>
  <h2>1. ${grade}학년 교과학습 평가 기본 방침</h2>
  <table><thead><tr><th>영역</th><th>운영 지침 (초등 과정중심평가 · 훈령 제555호 기준)</th></tr></thead><tbody>
   <tr><td><b>정규 수업 내 수행평가</b></td><td class="left">일제식 지필평가를 지양하고 정규 수업 시간 중 학생의 학습 과정과 성장을 관찰·평가한다. 가정에서 수행하는 <b>과제형(숙제형) 수행평가는 금지</b>한다.</td></tr>
   <tr><td><b>점수·석차 미산출</b></td><td class="left">교과별 점수·등급·석차를 산출하지 않으며, 성취기준 도달 정도(${scaleDesc})와 구체적 성장 피드백을 문장 서술형으로 기록한다.</td></tr>
   <tr><td><b>학년군 특이사항</b></td><td class="left">${+grade<=2?"1~2학년 바른 생활·슬기로운 생활·즐거운 생활은 교과 특성을 살려 통합적으로 평가·기록한다.":"3~6학년 학교자율시간 운영 과목·활동도 평가계획에 포함하여 학생의 참여와 성장을 문장으로 기록한다."}</td></tr>
   <tr><td><b>생성형 AI 활용 가이드라인</b></td><td class="left">수업·평가에서 생성형 AI를 활용하는 경우 허용 범위와 출처 표기 규칙을 사전 안내하며, 학생 개인정보를 입력하지 않고 AI 탐지기 결과만으로 부정행위를 단정하지 않는다.</td></tr>
  </tbody></table>
  <h2>2. 교과 영역별 과정중심 수행평가 세부 계획 (${evals.length}건)</h2>
  <table><thead><tr><th>교과</th><th>학기</th><th>영역</th><th>단원(주제)</th><th>성취기준 (2022 개정 원문)</th><th>평가요소</th><th>평가방법</th><th>시기</th><th>평가기준 (성취수준)</th></tr></thead><tbody>
  ${evals.map(e=>{
   const lv=e.levels||{};
   const lvTxt=[lv.very?`[매우 잘함] ${esc(lv.very)}`:"",lv.good?`[잘함] ${esc(lv.good)}`:"",lv.normal?`[보통] ${esc(lv.normal)}`:"",lv.effort?`[노력 요함] ${esc(lv.effort)}`:""].filter(Boolean).join("<br>");
   return `<tr><td><b>${esc(e.subject)}</b></td><td>${esc(e.sem)}</td><td>${esc(e.domain||"")}</td><td class="left">${esc(e.unit||"-")}</td><td class="left">${esc(e.standard)}</td><td class="left">${esc(e.element||"-")}</td><td>${esc(e.method)}</td><td>${esc(e.timing||"수시")}</td><td class="left">${lvTxt||"-"}</td></tr>`;
  }).join("")||'<tr><td colspan="9">등록된 평가계획이 없습니다. 6단계 수행평가 빌더에서 영역별 평가를 추가해 주세요.</td></tr>'}
  </tbody></table>
  <h2>3. 결시자(미응시자) · 전입생 · 이의신청 처리 기준</h2>
  <table><thead><tr><th>구분</th><th>처리 기준 (학교 학업성적관리규정 준용)</th></tr></thead><tbody>
   <tr><td><b>결시자(미응시자)</b></td><td class="left">질병·출석인정 결석 등으로 평가에 참여하지 못한 학생에게는 가급적 동일 학기 내 별도 일시를 정하여 보충 평가 기회를 부여한다. 장기 결석 등으로 평가가 어려운 경우 학업성적관리규정에 따라 처리한다.</td></tr>
   <tr><td><b>전입생</b></td><td class="left">전입 전 학교에서 이미 평가를 실시한 영역은 본교 성취수준 기준에 준하여 인정하고, 미실시 영역은 별도 평가 기회를 부여한다.</td></tr>
   <tr><td><b>이의신청 및 확인</b></td><td class="left">평가 결과 통지일로부터 5일(공휴일 제외) 이내에 학생·학부모가 담임교사 또는 전담교사에게 이의신청할 수 있으며, 학업성적관리위원회 심의를 거쳐 결과를 회신한다.</td></tr>
  </tbody></table>`;
}

function buildDocHtml(kind,opts={}){
 const g=opts.grade||curGradeStr(), cls=opts.cls||curClass(), sem=opts.sem||curSem();
 switch(kind){
  case "eval":return docEvalHtml();
  case "curriculum":return docCurriculum5ChHtml(g);
  case "assessment":return docAssessmentPlanHtml(g);
  case "plan":return `<h1>${esc(S.school.name)} ${g}학년 시수 편성표</h1>`+docPlanHtml(g);
  case "events":return `<h1>${esc(S.school.name)} ${S.school.year}학년도 학사일정</h1>`+docEventsHtml();
  case "classes":return `<h1>${esc(S.school.name)} 학급별 기초시간표</h1>`+docClassesHtml(opts.onlyGrade);
  case "teachers":return `<h1>${esc(S.school.name)} 전담교사별 시간표</h1>`+docTeachersHtml();
  case "rooms":return `<h1>${esc(S.school.name)} 특별실별 시간표</h1>`+docRoomsHtml();
  case "annual":return `<h1>${esc(S.school.name)} 연간시간표</h1>`+docAnnualHtml(cls,sem);
  case "weekly":return `<h1>${esc(S.school.name)} 주간학습안내</h1>`+docWeeklyHtml(cls,sem,opts.weekStart);
  case "creative":return `<h1>${esc(S.school.name)} ${g}학년 창체 운영계획</h1>`+docCreativeHtml(g);
  case "safety":return `<h1>${esc(S.school.name)} ${g}학년 학교안전교육(51차시)</h1>`+docSafetyHtml(cls);
  case "topics":return `<h1>${esc(S.school.name)} ${g}학년 범교과 지도계획</h1>`+docTopicsHtml(cls);
  case "progress":return `<h1>${esc(S.school.name)} 진도표</h1>`+docProgressHtml(cls,sem);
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
 assessment:"교과학습_평가계획서",
 plan:"시수편성표",
 events:"연간학사일정",
 classes:"학급별_기초시간표",
 teachers:"전담교사별_시간표",
 rooms:"특별실별_시간표",
 annual:"연간시간표",
 weekly:"주간학습안내",
 creative:"창의적체험활동_계획",
 safety:"학교안전교육_51차시",
 topics:"범교과_지도계획",
 progress:"연간진도표",
 projects:"프로젝트학습_계획"
};

async function exportDocHwpx(kind,opts={}){
 try{
  const meta=DOC_CATALOG.find(d=>d.id===kind)||{label:kind,landscape:false};
  const html=buildDocHtml(kind,opts);
  const title=`${S.school.name||"학교"} ${S.school.year} ${meta.label}`;
  const blob=await buildHwpxFromHtml(html,title,meta.landscape);
  const prefix=CLEAN_FILE_PREFIX[kind]||kind;
  const fname=`${prefix}_${opts.grade||curGradeStr()}학년_${todayCompact()}.hwpx`;
  const url=triggerBlobDownload(fname,blob);
  const sizeKb=(blob.size/1024).toFixed(1);
  showToastHtml(`✔ HWPX 생성 완료 (${sizeKb}KB) · 자동 저장이 안 되면 클릭: <a href="${url}" download="${esc(fname)}" style="color:inherit;text-decoration:underline;font-weight:800">${esc(fname)}</a>`,"ok");
 }catch(e){
  showToast(`⚠ HWPX 생성 실패: ${e.message}`,"err");
 }
}

async function exportDocXlsx(kind,opts={}){
 try{
  const meta=DOC_CATALOG.find(d=>d.id===kind)||{label:kind};
  const html=buildDocHtml(kind,opts);
  const sheets=htmlToXlsxSheets(html,meta.label.slice(0,22));
  const blob=await buildXlsxBlob(sheets);
  const prefix=CLEAN_FILE_PREFIX[kind]||kind;
  const fname=`${prefix}_${opts.grade||curGradeStr()}학년_${todayCompact()}.xlsx`;
  const url=triggerBlobDownload(fname,blob);
  const sizeKb=(blob.size/1024).toFixed(1);
  showToastHtml(`✔ 엑셀 생성 완료 (${sizeKb}KB · 시트 ${sheets.length}개) · 자동 저장이 안 되면 클릭: <a href="${url}" download="${esc(fname)}" style="color:inherit;text-decoration:underline;font-weight:800">${esc(fname)}</a>`,"ok");
 }catch(e){
  showToast(`⚠ 엑셀 생성 실패: ${e.message}`,"err");
 }
}

async function exportAllXlsxWorkbook(){
 try{
  const targets=["eval","plan","events","classes","teachers","rooms","creative","safety","topics","projects"];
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
   const html=docCurriculum5ChHtml(g);
   const title=`${S.school.name||"학교"} ${S.school.year}학년도 ${g}학년 교육과정 편성·운영 계획`;
   const hBlob=await buildHwpxFromHtml(html,title,false);
   const bytes=new Uint8Array(await hBlob.arrayBuffer());
   entries.push({name:`(붙임)${S.school.year}학년도_${g}학년_교육과정_편성운영계획.hwpx`,data:bytes,store:true});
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
