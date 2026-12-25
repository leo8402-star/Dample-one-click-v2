/* ---------- 공통 내보내기 3종 버튼 헬퍼 ---------- */
function exportBarHtml(docId,extraBtns=""){
 return `<div class="exp-row">
  ${extraBtns}
  <button type="button" class="btn sm sub" data-preview="${docId}">미리보기</button>
  <button type="button" class="btn sm hwpx" data-exp-hwpx="${docId}">HWPX</button>
  <button type="button" class="btn sm xlsx" data-exp-xlsx="${docId}">엑셀</button>
  <button type="button" class="btn sm pdf" data-exp-pdf="${docId}">PDF/인쇄</button>
 </div>`;
}

/* ---------- 탭 0: 전교 현황 · 편성 오류점검 (스쿨마스터 통합 홈) ---------- */
function renderEvalTab(){
 const ev=evaluateSchool();
 const curEv=ev.byGrade.find(g=>g.grade===curGradeStr())||ev.byGrade[0];
 const errCls=ev.totalErrors?"err":ev.totalWarns?"warn":"ok";
 return `<div class="page-head">
  <div>
   <h2><span class="step-no">1.</span> 전교 교육과정 편성 현황 · 오류 점검</h2>
   <p class="hint">${esc(S.school.name||"우리 학교")} ${S.school.year}학년도 전교(1~6학년 · ${ev.totalClasses}학급)의 2022 개정 시수, 창체, 안전(51차시), 범교과, 전담 충돌을 한눈에 확인하고 학년교육과정(Ⅰ~Ⅴ장) 파일을 바로 제작합니다.</p>
  </div>
  <div class="page-tools">
   ${exportBarHtml("eval",`<button type="button" class="btn sm good" id="exportAllXlsxTop">전교 통합 엑셀(.xlsx)</button>`)}
  </div>
 </div>

 <div class="grid4" style="margin-bottom:18px">
  <div class="kpi ${errCls}">
   <div class="kpi-label">전교 편성 오류 점검</div>
   <div class="kpi-val">${ev.totalErrors===0?"이상 없음":`오류 ${ev.totalErrors}건`}</div>
   <div class="kpi-sub">이상 없는 학년 ${ev.cleanGrades}/6 · 확인 ${ev.totalWarns}건</div>
  </div>
  <div class="kpi ${ev.conflicts.length?"err":"ok"}">
   <div class="kpi-label">전교 전담·특별실 충돌</div>
   <div class="kpi-val">${ev.conflicts.length}건</div>
   <div class="kpi-sub">전담 ${S.teachers.length}명 · 특별실 ${S.rooms.length}곳</div>
  </div>
  <div class="kpi ${ev.byGrade.every(g=>g.safety.totalOk)?"ok":"warn"}">
   <div class="kpi-label">안전교육 7대(51차시) 충족</div>
   <div class="kpi-val">${ev.byGrade.filter(g=>g.safety.totalOk).length} / 6학년</div>
   <div class="kpi-sub">51차시 + 재난훈련 2종 이상 기준</div>
  </div>
  <div class="kpi">
   <div class="kpi-label">현재 선택 학년 (${curEv.grade}학년)</div>
   <div class="kpi-val">${curEv.planSum}시간 <span class="pill ${curEv.statusClass}">${curEv.statusText}</span></div>
   <div class="kpi-sub">${curEv.classCount}학급 · 안전 ${curEv.safety.totalActual}/51차시</div>
  </div>
 </div>

 <div class="card-title"><h3>전교 1~6학년 편성 현황 및 학년교육과정(Ⅰ~Ⅴ장) 바로 제작</h3>
  <span class="small">학년을 누르면 해당 학년으로 전환되며, 오른쪽 버튼으로 학년교육과정 HWPX·엑셀·PDF를 즉시 생성합니다.</span>
 </div>
 <div class="tbl-wrap" style="margin-bottom:18px"><table>
  <thead><tr><th>학년</th><th>학급</th><th>연간시수</th><th>자율시간</th><th>창체3영역</th><th>안전(51)</th><th>범교과</th><th>오류점검</th><th>학년교육과정(Ⅰ~Ⅴ) 바로 제작</th></tr></thead>
  <tbody>
   ${ev.byGrade.map(g=>{
    const pick=id=>g.items.find(x=>x.id===id);
    const pill=it=>`<span class="pill ${it.state}">${it.state==="ok"?"충족":it.state==="warn"?"확인":"오류"}</span>`;
    const isOn=g.grade===curGradeStr();
    return `<tr style="${isOn?"background:#edf3fb;font-weight:700":""}">
     <td><button type="button" class="btn sm ${isOn?"navy":"sub"}" data-switch-grade="${g.grade}">${g.grade}학년</button></td>
     <td>${g.classCount}반</td>
     <td><b>${g.planSum}시간</b></td>
     <td>${pill(pick("autonomy"))}</td>
     <td>${pill(pick("creative"))}</td>
     <td><b>${g.safety.totalActual}/51</b></td>
     <td>${pill(pick("topics"))}</td>
     <td><span class="pill ${g.statusClass}">${g.statusText}</span></td>
     <td>
      <div class="exp-row" style="justify-content:center">
       <button type="button" class="btn sm hwpx" data-grade-hwpx="${g.grade}">HWPX</button>
       <button type="button" class="btn sm xlsx" data-grade-xlsx="${g.grade}">엑셀</button>
       <button type="button" class="btn sm pdf" data-grade-pdf="${g.grade}">PDF</button>
      </div>
     </td>
    </tr>`;
   }).join("")}
  </tbody>
 </table></div>

 <div class="grid2">
  <div class="card white">
   <div class="card-title">
    <h3>${curEv.grade}학년 편성·오류 점검 상세</h3>
    ${exportBarHtml("curriculum")}
   </div>
   <ul class="check-list">
    ${curEv.items.map(it=>`<li data-goto="${it.tab}">
     <div>
      <span class="pill ${it.state}">${it.state==="ok"?"충족":it.state==="warn"?"확인":"오류"}</span>
      <b style="margin-left:6px">${esc(it.name)}</b>
      <div class="small" style="margin-top:2px">${esc(it.msg)}</div>
     </div>
     <span class="small">이동 →</span>
    </li>`).join("")}
   </ul>
  </div>

  <div class="card">
   <div class="card-title"><h3>스쿨마스터 핵심 메뉴 바로가기</h3></div>
   ${ev.conflicts.length
    ?`<div class="notice">⚠ 전교 전담·특별실 충돌 ${ev.conflicts.length}건 발생<ul style="margin:6px 0 0;padding-left:18px">${ev.conflicts.slice(0,8).map(c=>`<li>${esc(c)}</li>`).join("")}</ul></div>`
    :`<div class="notice ok">✔ 전교 ${ev.totalClasses}개 학급의 전담교사·특별실 시간표에 충돌이 없습니다.</div>`}
   <div class="grid2" style="margin-top:12px">
    <button type="button" class="btn navy" data-goto="2">시수 편성·자율시간</button>
    <button type="button" class="btn navy" data-goto="3">전담·특별실 시간표</button>
    <button type="button" class="btn sub" data-goto="4">창체(3영역) 편성</button>
    <button type="button" class="btn sub" data-goto="5">안전 51차시·범교과</button>
    <button type="button" class="btn sub" data-goto="6">진도표·프로젝트</button>
    <button type="button" class="btn" data-goto="7">학년교육과정(Ⅰ~Ⅴ) 제작</button>
   </div>
  </div>
 </div>`;
}

/* ---------- 탭 1: 기본정보 · 전교 학급 구성 · 자료 투입구 ---------- */
function renderInfoTab(){
 const sc=S.school;
 return `<div class="page-head">
  <div>
   <h2><span class="step-no">2.</span> 학교 기본정보 · 학급 일괄 구성 · 자료 투입구</h2>
   <p class="hint">학교 기본정보와 학기 기간을 설정하고, HWPX·엑셀·JSON(학년별 취합) 파일을 끌어다 넣어 바로 반영할 수 있습니다.</p>
  </div>
  <div class="page-tools">
   <button type="button" class="btn sub sm" id="exportJsonBtn">전체 JSON 백업</button>
   <button type="button" class="btn navy sm" id="mergeJsonBtn">학년·학급 JSON 취합(병합)</button>
   <input type="file" id="mergeJsonInput" accept=".json" multiple style="display:none">
  </div>
 </div>

 <div class="grid2">
  <div class="card">
   <h3 style="margin-top:0">학교 기본정보 & 교육비전</h3>
   <div class="grid2">
    <div><label>학교명</label><input data-school="name" value="${esc(sc.name)}"></div>
    <div><label>학년도</label><input data-school="year" type="number" value="${sc.year}"></div>
   </div>
   <label>학교 교육비전</label>
   <input data-school="vision" value="${esc(sc.vision||"")}" placeholder="예: 배움의 빛을 따뜻하게 나누고 미래를 열어가는 행복한 학교">
   <div class="grid2">
    <div><label>1학기 시작일</label><input data-school="sem1Start" type="date" value="${sc.sem1Start}"></div>
    <div><label>1학기 종료일</label><input data-school="sem1End" type="date" value="${sc.sem1End}"></div>
    <div><label>2학기 시작일</label><input data-school="sem2Start" type="date" value="${sc.sem2Start}"></div>
    <div><label>2학기 종료일</label><input data-school="sem2End" type="date" value="${sc.sem2End}"></div>
   </div>
   <h3>전교 학급 수 원클릭 일괄 구성</h3>
   <p class="small">각 학년 학급 수를 입력하고 적용하면 학년별 학급이 자동 생성·정리됩니다(기존 작성 학급은 보존).</p>
   <div class="grid6">
    ${GRADES.map(g=>`<div><label style="text-align:center">${g}학년 반 수</label>
     <input data-grade-count="${g}" type="number" min="1" max="15" value="${classesOfGrade(g).length}" style="text-align:center"></div>`).join("")}
   </div>
   <div style="margin-top:10px">
    <button type="button" class="btn" id="applyClassCounts">전교 학급 구성 적용</button>
   </div>
  </div>

  <div class="card">
   <h3 style="margin-top:0">자료 투입구 (HWPX · XLSX · DOCX · JSON 취합)</h3>
   <div id="drop">
    <div><b>한글(.hwpx) · 엑셀(.xlsx) · 워드(.docx) · 취합(.json)</b><br>여기로 끌어다 놓거나 파일을 선택하세요</div>
    <button type="button" class="btn" id="pickFileBtn">파일 선택하기</button>
    <input type="file" id="fileInput" multiple style="display:none">
   </div>
   <label>또는 학사일정·범교과 텍스트 붙여넣기</label>
   <textarea id="pasteText" placeholder="예) 2026-04-17 봄 현장체험학습&#10;인성교육 8시간, 환경·지속가능발전교육 6시간">${esc(intakeText)}</textarea>
   <div class="inline-row" style="margin-top:8px">
    <button type="button" class="btn" id="parsePasteBtn">텍스트 자동 해석</button>
    <button type="button" class="btn sub" id="sampleIntakeBtn">예시 텍스트 넣기</button>
   </div>
   ${intakeFiles.length?`<div class="log"><b>파일 처리 결과</b><ul>${intakeFiles.slice(-8).map(f=>`<li>${f.ok?"✔":f.ok===false?"✘":"⏳"} <b>${esc(f.name)}</b> — ${esc(f.status)}</li>`).join("")}</ul></div>`:""}
   ${S.intakeLog.length?`<div class="log"><b>해석 기록</b><ul>${S.intakeLog.slice(-10).map(x=>`<li>${x}</li>`).join("")}</ul></div>`:""}
  </div>
 </div>

 <div class="card" style="margin-top:18px">
  <div class="card-title"><h3>선택적 개인 Gemini API 키 (오프라인 기본 동작 · 키는 브라우저에만 보관)</h3></div>
  <div class="grid3">
   <div><label>Gemini API 키 ${geminiKey()?'<span class="good">(저장됨)</span>':''}</label>
    <input id="geminiKey" type="password" placeholder="${geminiKey()?"저장됨 — 변경 시 새 키 입력":"AIza..."}"></div>
   <div><label>모델 이름</label><input id="geminiModel" value="${esc(geminiModel())}"></div>
   <div style="display:flex;align-items:flex-end;gap:6px">
    <button type="button" class="btn sub" id="saveGeminiBtn">저장</button>
    <button type="button" class="btn danger sm" id="delGeminiBtn">삭제</button>
   </div>
  </div>
  ${geminiMsg?`<p class="small" style="margin:6px 0 0">${esc(geminiMsg)}</p>`:""}
 </div>`;
}

/* ---------- 탭 2: 시수 · 학사일정 · 학교자율시간 ---------- */
function renderPlanTab(){
 const g=curGradeStr(), gd=curGradeObj(), cls=curClass(), sem=curSem();
 const preset=GRADE_PRESETS_2022[g], pair=bandPairOf(g), bStd=BAND_STANDARDS_2022[bandKeyOf(g)];
 const ann1=getAnnualData(cls,1), ann2=getAnnualData(cls,2);
 const plan1Sum=gd.subjects.reduce((a,s)=>a+(+s.plan1||0),0);
 const plan2Sum=gd.subjects.reduce((a,s)=>a+(+s.plan2||0),0);
 const annSum=plan1Sum+plan2Sum, baseSum=gd.subjects.reduce((a,s)=>a+(+s.base||0),0);
 const activeAnn=sem===1?ann1:ann2;

 // 학사일정 + 공휴일
 const allHol=[...holidaysInRange(S.school.sem1Start,S.school.sem1End),...holidaysInRange(S.school.sem2Start,S.school.sem2End)];
 const evRows=[...S.school.events.map((e,idx)=>({...e,idx,auto:false})),...allHol.map(h=>({...h,auto:true}))]
  .sort((a,b)=>a.date.localeCompare(b.date));

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">3.</span> ${g}학년 시수 편성 · 학교자율시간 · 학사일정</h2>
   <p class="hint">2022 개정 교육과정 기준 시수 대비 ±20% 자율화 증감율과 학년군(${pair[0]}~${pair[1]}학년군) 총량을 자동 검증합니다.</p>
  </div>
  <div class="page-tools">
   <button type="button" class="btn sub sm" id="resetGradePreset">${g}학년 2022 표준 초기화</button>
   ${exportBarHtml("plan")}
  </div>
 </div>

 <div class="grid4" style="margin-bottom:16px">
  <div class="kpi ${annSum>=preset.annualBase?"ok":"err"}">
   <div class="kpi-label">${g}학년 연간 배당 / 기준</div>
   <div class="kpi-val">${annSum} / ${preset.annualBase}시간</div>
   <div class="kpi-sub">편차 ${annSum-preset.annualBase>=0?"+":""}${annSum-preset.annualBase}시간</div>
  </div>
  <div class="kpi ${ann1.cap===plan1Sum?"ok":"warn"}">
   <div class="kpi-label">1학기 확보 가능 / 계획</div>
   <div class="kpi-val">${ann1.cap} / ${plan1Sum}시간</div>
   <div class="kpi-sub">수업일 ${ann1.lessons.length}일 (차이 ${ann1.cap-plan1Sum>=0?"+":""}${ann1.cap-plan1Sum})</div>
  </div>
  <div class="kpi ${ann2.cap===plan2Sum?"ok":"warn"}">
   <div class="kpi-label">2학기 확보 가능 / 계획</div>
   <div class="kpi-val">${ann2.cap} / ${plan2Sum}시간</div>
   <div class="kpi-sub">수업일 ${ann2.lessons.length}일 (차이 ${ann2.cap-plan2Sum>=0?"+":""}${ann2.cap-plan2Sum})</div>
  </div>
  <div class="kpi">
   <div class="kpi-label">요일별 교시 수 (월~금)</div>
   <div class="inline-row" style="margin-top:6px;gap:4px">
    ${gd.periods.map((p,d)=>`<input data-gperiod="${d}" type="number" min="1" max="7" value="${p}" style="width:46px;padding:4px;min-height:32px;text-align:center" title="${DAYS[d]}요일 교시">`).join("")}
   </div>
   <div class="kpi-sub">주당 총 ${gd.periods.reduce((a,b)=>a+b,0)}교시</div>
  </div>
 </div>

 ${preset.autonomyMin>0?`<div class="card" style="margin-bottom:16px">
  <div class="card-title">
   <h3>2022 개정 학교자율시간 편성 (${g}학년 권장 ${preset.autonomyMin}시간 이상)</h3>
   <label style="display:inline-flex;align-items:center;gap:6px;margin:0;cursor:pointer">
    <input type="checkbox" id="autoToggle" ${gd.autonomy.enabled?"checked":""}> 학교자율시간 운영
   </label>
  </div>
  <div class="grid4">
   <div><label>개설 과목·활동명</label><input data-auto-f="title" value="${esc(gd.autonomy.title||"")}"></div>
   <div><label>확보 시수</label><input data-auto-f="hours" type="number" min="0" max="68" value="${gd.autonomy.hours||preset.autonomyMin}"></div>
   <div><label>운영 학기</label>
    <select data-auto-f="semester"><option value="1" ${gd.autonomy.semester===1?"selected":""}>1학기</option><option value="2" ${gd.autonomy.semester===2?"selected":""}>2학기</option></select>
   </div>
   <div style="display:flex;align-items:flex-end">
    <button type="button" class="btn navy" id="autoAllocateHours" style="width:100%">원클릭 시수 확보(±20% 준수)</button>
   </div>
  </div>
  <label>주요 활동 내용</label>
  <input data-auto-f="desc" value="${esc(gd.autonomy.desc||"")}" placeholder="예: 온라인 협업, 데이터 리터러시, 지역 안전·생태 탐구">
 </div>`:""}

 <h3>${g}학년 교과·창체 시수 배당표 (자율화 증감율 자동 검증)</h3>
 <div class="tbl-wrap"><table>
  <thead><tr><th>영역</th><th>교과</th><th>2022 기준</th><th>1학기 계획</th><th>2학기 계획</th><th>연간 배당</th><th>증감(율)</th><th>주당 시수</th><th>${sem}학기 전개</th><th>편차</th></tr></thead>
  <tbody>
   ${gd.subjects.map((s,idx)=>{
    const ann=(+s.plan1||0)+(+s.plan2||0), diff=ann-(+s.base||0);
    const pct=s.base>0?((diff/s.base)*100):0;
    const over=s.base>0&&Math.abs(pct)>20.01;
    const deployed=activeAnn.counts[s.name]||0;
    const termPlan=sem===1?(+s.plan1||0):(+s.plan2||0);
    const tDiff=deployed-termPlan;
    return `<tr>
     <td>${esc(s.group||"교과")}</td>
     <td class="left"><b>${esc(s.name)}</b></td>
     <td><input data-subj="${idx}" data-k="base" type="number" min="0" value="${s.base}"></td>
     <td><input data-subj="${idx}" data-k="plan1" type="number" min="0" value="${s.plan1}"></td>
     <td><input data-subj="${idx}" data-k="plan2" type="number" min="0" value="${s.plan2}"></td>
     <td><b>${ann}</b></td>
     <td class="${over?"bad":diff!==0?"warn-txt":"good"}">${s.base>0?`${diff>0?"+":""}${diff} (${pct>0?"+":""}${pct.toFixed(1)}%)`:"+자율"}</td>
     <td><input data-subj="${idx}" data-k="weekly" type="number" min="0" max="15" value="${s.weekly}"></td>
     <td>${deployed}</td>
     <td class="${tDiff===0?"good":"bad"}">${tDiff>0?"+":""}${tDiff}</td>
    </tr>`;
   }).join("")}
   <tr class="sum-row">
    <td colspan="2">합계</td><td>${baseSum}</td><td>${plan1Sum}</td><td>${plan2Sum}</td><td>${annSum}</td>
    <td>${annSum-baseSum>=0?"+":""}${annSum-baseSum}</td>
    <td>${gd.subjects.reduce((a,s)=>a+(+s.weekly||0),0)}</td>
    <td>${Object.values(activeAnn.counts).reduce((a,b)=>a+b,0)}</td>
    <td>${Object.values(activeAnn.counts).reduce((a,b)=>a+b,0)-(sem===1?plan1Sum:plan2Sum)}</td>
   </tr>
  </tbody>
 </table></div>

 <h3>${pair[0]}~${pair[1]}학년군 2년 총량 점검 (전교 ${pair[0]}·${pair[1]}학년 실시간 연동)</h3>
 <div class="tbl-wrap"><table>
  <thead><tr><th>교과</th><th>${pair[0]}학년 연간</th><th>${pair[1]}학년 연간</th><th>학년군 합계</th><th>2022 학년군 기준</th><th>편차</th></tr></thead>
  <tbody>
   ${Object.entries(bStd.subjects).map(([name,std])=>{
    const sA=S.grades[pair[0]].subjects.find(x=>x.name===name);
    const sB=S.grades[pair[1]].subjects.find(x=>x.name===name);
    const vA=sA?(+sA.plan1||0)+(+sA.plan2||0):0;
    const vB=sB?(+sB.plan1||0)+(+sB.plan2||0):0;
    const tot=vA+vB, dev=tot-std;
    return `<tr><td class="left"><b>${esc(name)}</b></td><td>${vA}</td><td>${vB}</td><td><b>${tot}</b></td><td>${std}</td><td class="${dev>=0?"good":"bad"}">${dev>0?"+":""}${dev}</td></tr>`;
   }).join("")}
  </tbody>
 </table></div>

 <div class="grid2" style="margin-top:18px">
  <div class="card">
   <div class="card-title"><h3>전교 학사일정 (2026~2028 공휴일 자동)</h3>${exportBarHtml("events")}</div>
   <div class="inline-row" style="margin-bottom:8px">
    <input id="evDate" type="date" style="width:150px">
    <input id="evName" placeholder="행사명" style="flex:1;min-width:130px">
    <select id="evType" style="width:110px"><option>행사</option><option>전일행사</option><option>휴업일</option></select>
    <button type="button" class="btn sm" id="addEventBtn">추가</button>
   </div>
   <div class="tbl-wrap" style="max-height:290px;overflow:auto"><table>
    <thead><tr><th>날짜</th><th>요일</th><th>일정명</th><th>구분</th><th>삭제</th></tr></thead>
    <tbody>
     ${evRows.map(e=>`<tr><td>${e.date}</td><td>${"일월화수목금토"[dowOf(e.date)]}</td><td class="left">${esc(e.name)}</td>
      <td>${e.type}${e.auto?"(자동)":""}</td>
      <td>${e.auto?"-":`<button type="button" class="btn sm sub" data-del-event="${e.idx}">삭제</button>`}</td></tr>`).join("")}
    </tbody>
   </table></div>
  </div>

  <div class="card">
   <h3 style="margin-top:0">단축·연장수업일 지정</h3>
   <p class="small">단축일은 뒷교시가 제외되고, 연장일은 지정한 과목이 추가되어 연간시간표와 진도 날짜에 즉시 반영됩니다.</p>
   <div class="inline-row" style="margin-bottom:8px">
    <input id="adjDate" type="date" style="width:150px">
    <input id="adjPeriods" type="number" min="1" max="8" placeholder="교시(예:4)" style="width:95px">
    <input id="adjReason" placeholder="사유(예: 공개수업)" style="flex:1;min-width:120px">
    <button type="button" class="btn sm" id="addAdjBtn">지정</button>
   </div>
   <div class="tbl-wrap" style="max-height:290px;overflow:auto"><table>
    <thead><tr><th>날짜</th><th>교시</th><th>사유</th><th>삭제</th></tr></thead>
    <tbody>
     ${(S.school.dayAdjustments||[]).map((a,i)=>`<tr><td>${a.date}</td><td><b>${a.periods}교시</b></td><td class="left">${esc(a.reason||"")}</td>
      <td><button type="button" class="btn sm sub" data-del-adj="${i}">삭제</button></td></tr>`).join("")||'<tr><td colspan="4">지정된 단축·연장수업일이 없습니다.</td></tr>'}
    </tbody>
   </table></div>
  </div>
 </div>`;
}

/* ---------- 탭 3: 시간표 · 전담교사 실시간 매트릭스 · 특별실 · 연간/주간 ---------- */
function renderTimetableTab(){
 const cls=curClass(), gd=curGradeObj(), sem=curSem(), cs=curClassSem(cls,sem);
 const mode=subTab.timetable||"class";
 const conflicts=allSchoolConflicts(sem);
 const maxP=Math.max(...gd.periods,5);

 const usedWeekly=name=>{let n=0;cs.timetable.forEach(r=>r.forEach(v=>{if(v===name)n++;}));return n;};

 let bodyHtml="";
 if(mode==="class"){
  const chips=gd.subjects.map(s=>{
   const rem=(+s.weekly||0)-usedWeekly(s.name);
   return `<div class="chip ${selChip===s.name?"sel":""} ${rem<=0?"done":""}" draggable="true" data-chip="${esc(s.name)}" style="background:${COLORS[s.name]||"#fff"}">
    <span>${esc(s.name)}</span><span class="rem">남은 ${rem}</span></div>`;
  }).join("");

  let gridRows="";
  for(let p=0;p<maxP;p++){
   gridRows+=`<tr><th>${p+1}교시</th>`;
   for(let d=0;d<5;d++){
    if(p>=gd.periods[d]){gridRows+=`<td style="background:#efeae0"></td>`;continue;}
    const v=(cs.timetable[p]&&cs.timetable[p][d])||"";
    const key=d+"-"+p, asg=(cs.assignments||{})[key], aLbl=assignmentLabel(asg);
    const isConf=asg&&(asg.teacherId||asg.roomId)&&assignmentConflictReasons(d,p,asg.teacherId,asg.roomId,cls.id,sem).length>0;
    gridRows+=`<td class="cell ${aLbl?"fixed":""} ${isConf?"conflict":""} ${selCell&&selCell[0]===d&&selCell[1]===p?"selcell":""}"
     draggable="${v?"true":"false"}" data-cell="${key}" style="background:${COLORS[v]||"#fff"}">
     ${esc(v)}${aLbl?`<span class="assign">${esc(aLbl)}</span>`:""}</td>`;
   }
   gridRows+="</tr>";
  }

  bodyHtml=`<div class="card" style="margin-bottom:14px">
   <div class="flex-between">
    <div class="inline-row">
     <button type="button" class="btn" id="autoGenTT">충돌 회피 자동생성</button>
     <button type="button" class="btn sub" id="autoAssignSpec">전담·특별실 자동지정</button>
     <button type="button" class="btn sub" id="undoTT" ${undoStack.length?"":"disabled"}>↩ 실행취소</button>
     <button type="button" class="btn sub" id="clearTT">비우기</button>
    </div>
    <div class="inline-row">
     <button type="button" class="btn sm ${assignMode?"sub":"navy"}" id="modeSubjBtn">과목 배치</button>
     <button type="button" class="btn sm ${assignMode?"navy":"sub"}" id="modeAsgBtn">전담·특별실 지정</button>
     <select id="selAsgTeacher" style="width:155px;min-height:32px;padding:4px 8px">
      <option value="">전담 지정 안 함</option>
      ${S.teachers.map(t=>`<option value="${t.id}" ${t.id===assignTeacherId?"selected":""}>${esc(t.name)}T (${esc(t.subject)})</option>`).join("")}
     </select>
     <select id="selAsgRoom" style="width:135px;min-height:32px;padding:4px 8px">
      <option value="">특별실 안 함</option>
      ${S.rooms.map(r=>`<option value="${r.id}" ${r.id===assignRoomId?"selected":""}>${esc(r.name)}</option>`).join("")}
     </select>
    </div>
   </div>
   <div class="small" style="margin-top:8px">과목을 끌어다 놓거나 클릭 후 칸을 누르세요. 칸끼리 드래그하면 맞바꾸기됩니다. 전담·특별실 모드에서 칸을 누르면 즉시 지정/해제됩니다.</div>
  </div>
  <div class="ttwrap">
   <div>
    <h3 style="margin:0 0 6px">${classLabel(cls)} 과목</h3>
    ${chips}
    <div id="trash">여기로 끌어다 빼기</div>
   </div>
   <div class="tbl-wrap"><table>
    <thead><tr><th style="width:68px">교시</th>${DAYS.map(d=>`<th>${d}요일</th>`).join("")}</tr></thead>
    <tbody>${gridRows}</tbody>
   </table></div>
  </div>`;
 }else if(mode==="teachers"){
  bodyHtml=`<div class="card" style="margin-bottom:14px">
   <div class="card-title"><h3>전교 전담교사 관리 & 실시간 주간 시간표 (${sem}학기)</h3>${exportBarHtml("teachers")}</div>
   <div class="inline-row" style="margin-bottom:10px">
    <input id="newTName" placeholder="전담교사 성명" style="width:150px">
    <select id="newTSubj" style="width:130px">${["영어","과학","체육","음악","미술","실과","도덕","사회","공통"].map(x=>`<option>${x}</option>`).join("")}</select>
    <input id="newTMax" type="number" min="1" max="35" value="21" style="width:95px" title="주당 최대 시수">
    <button type="button" class="btn sm" id="addTeacherBtn">전담교사 추가</button>
    <button type="button" class="btn sm navy" id="autoAssignAllSchool">전교 전담 일괄 자동배정</button>
   </div>
   <div class="tbl-wrap"><table>
    <thead><tr><th>성명</th><th>교과</th><th>배정 시수</th><th>최대 시수</th><th>상태</th><th>관리</th></tr></thead>
    <tbody>
     ${S.teachers.map(t=>{const cnt=teacherWeeklyCount(t.id,sem);
      return `<tr><td><b>${esc(t.name)} 선생님</b></td><td>${esc(t.subject)}</td><td><b>${cnt}시간</b></td><td>${t.maxWeekly}시간</td>
       <td><span class="pill ${cnt>t.maxWeekly?"err":"ok"}">${cnt>t.maxWeekly?"시수 초과":"적정"}</span></td>
       <td><button type="button" class="btn sm sub" data-del-teacher="${t.id}">삭제</button></td></tr>`;
     }).join("")||'<tr><td colspan="6">전담교사를 추가해 주세요.</td></tr>'}
    </tbody>
   </table></div>
  </div>
  <div class="grid2">
   ${S.teachers.map(t=>{
    const mat=buildTeacherMatrix(t.id,sem);
    return `<div class="card white">
     <div class="card-title"><h3>${esc(t.name)}T (${esc(t.subject)} · 주 ${teacherWeeklyCount(t.id,sem)}/${t.maxWeekly}시간)</h3></div>
     <div class="tbl-wrap"><table>
      <thead><tr><th>교시</th>${DAYS.map(d=>`<th>${d}</th>`).join("")}</tr></thead>
      <tbody>
       ${mat.map((row,p)=>`<tr><th>${p+1}</th>${row.map(items=>{
        const conflict=items.length>1;
        return `<td style="background:${conflict?"#fbe5e0":items.length?"#edf4ff":"#fff"};font-size:12.5px">
         ${items.map(x=>`<div><b>${esc(x.label)}</b><br><span class="small">${esc(x.room||x.subject)}</span></div>`).join("")||"-"}
        </td>`;
       }).join("")}</tr>`).join("")}
      </tbody>
     </table></div>
    </div>`;
   }).join("")}
  </div>`;
 }else if(mode==="rooms"){
  bodyHtml=`<div class="card" style="margin-bottom:14px">
   <div class="card-title"><h3>전교 특별실 관리 & 사용 현황 (${sem}학기)</h3>${exportBarHtml("rooms")}</div>
   <div class="inline-row">
    <input id="newRName" placeholder="특별실 이름 (예: AI실)" style="width:180px">
    <input id="newRCap" type="number" min="1" max="5" value="1" style="width:100px" title="동시 수용 학급">
    <button type="button" class="btn sm" id="addRoomBtn">특별실 추가</button>
   </div>
  </div>
  <div class="grid2">
   ${S.rooms.map(r=>{
    const mat=buildRoomMatrix(r.id,sem);
    return `<div class="card white">
     <div class="card-title"><h3>${esc(r.name)} (수용 ${r.capacity}학급)</h3>
      <button type="button" class="btn sm sub" data-del-room="${r.id}">삭제</button></div>
     <div class="tbl-wrap"><table>
      <thead><tr><th>교시</th>${DAYS.map(d=>`<th>${d}</th>`).join("")}</tr></thead>
      <tbody>
       ${mat.map((row,p)=>`<tr><th>${p+1}</th>${row.map(items=>{
        const over=items.length>r.capacity;
        return `<td style="background:${over?"#fbe5e0":items.length?"#eaf6ee":"#fff"};font-size:12.5px">
         ${items.map(x=>`<div><b>${esc(x.label)}</b> ${esc(x.subject)}</div>`).join("")||"-"}
        </td>`;
       }).join("")}</tr>`).join("")}
      </tbody>
     </table></div>
    </div>`;
   }).join("")}
  </div>`;
 }else if(mode==="annual"){
  const ann=getAnnualData(cls,sem);
  bodyHtml=`<div class="card-title"><h3>${classLabel(cls)} ${sem}학기 연간시간표 (수업일 ${ann.lessons.length}일 · 확보 ${ann.cap}시간)</h3>${exportBarHtml("annual")}</div>
   <div class="tbl-wrap" style="max-height:460px;overflow:auto"><table>
    <thead><tr><th>날짜</th><th>요일</th>${Array.from({length:ann.maxP},(_,p)=>`<th>${p+1}교시</th>`).join("")}<th>행사·단축/연장</th></tr></thead>
    <tbody>
     ${ann.lessons.map(l=>`<tr><td>${l.date}</td><td>${DAYS[l.day]}</td>
      ${Array.from({length:ann.maxP},(_,p)=>`<td>${esc(l.cells[p]||"")}</td>`).join("")}
      <td class="left">${esc(l.event)}${l.adjustment?` <span class="pill warn">${esc(l.adjustment)}</span>`:""}</td></tr>`).join("")}
    </tbody>
   </table></div>`;
 }else if(mode==="weekly"){
  const ann=getAnnualData(cls,sem);
  const mondays=[];
  ann.lessons.forEach(l=>{
   const mon=addDaysStr(l.date,-l.day);
   if(!mondays.includes(mon))mondays.push(mon);
  });
  const selWeek=subTab.weekStart&&mondays.includes(subTab.weekStart)?subTab.weekStart:(mondays[0]||semRange(sem)[0]);
  bodyHtml=`<div class="card-title">
    <div class="inline-row">
     <h3 style="margin:0">${classLabel(cls)} 주간학습안내</h3>
     <select id="selWeekStart" style="width:180px;min-height:34px">
      ${mondays.map((m,i)=>`<option value="${m}" ${m===selWeek?"selected":""}>${i+1}주차 (${m} ~)</option>`).join("")}
     </select>
    </div>
    ${exportBarHtml("weekly")}
   </div>
   <div class="preview-sheet" style="border:1px solid var(--line);border-radius:10px">${docWeeklyHtml(cls,sem,selWeek)}</div>`;
 }

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">4.</span> 시간표 · 전담교사 · 특별실 · 주간학습안내</h2>
   <p class="hint">전교 전담교사와 특별실의 실시간 시간표를 확인하고, 충돌 없이 학급 시간표를 구성합니다.</p>
  </div>
  <div class="page-tools">${exportBarHtml("classes")}</div>
 </div>
 ${conflicts.length?`<div class="notice">⚠ 전교 전담·특별실 충돌 ${conflicts.length}건: ${esc(conflicts.slice(0,3).join(" / "))}</div>`
  :`<div class="notice ok">✔ 전교 전담교사·특별실 충돌 0건 (${sem}학기 전체 ${S.classes.length}학급 기준)</div>`}
 <div class="subtabs">
  <button type="button" class="${mode==="class"?"on":""}" data-subtab="timetable:class">학급 기초시간표 (${classLabel(cls)})</button>
  <button type="button" class="${mode==="teachers"?"on":""}" data-subtab="timetable:teachers">전교 전담교사 시간표 (${S.teachers.length}명)</button>
  <button type="button" class="${mode==="rooms"?"on":""}" data-subtab="timetable:rooms">특별실 시간표 (${S.rooms.length}곳)</button>
  <button type="button" class="${mode==="annual"?"on":""}" data-subtab="timetable:annual">연간시간표 전개</button>
  <button type="button" class="${mode==="weekly"?"on":""}" data-subtab="timetable:weekly">주간학습안내</button>
 </div>
 ${bodyHtml}`;
}

/* ---------- 탭 4: 창의적 체험활동 (2022 개정 3영역) ---------- */
function renderCreativeTab(){
 const g=curGradeStr(), gd=curGradeObj(), cr=gd.creative;
 const crSubj=gd.subjects.find(s=>s.name==="창체");
 const target1=crSubj?+crSubj.plan1||0:0, target2=crSubj?+crSubj.plan2||0:0, targetAll=target1+target2;
 const s1=cr.domains.reduce((a,d)=>a+(+d.sem1||0),0), s2=cr.domains.reduce((a,d)=>a+(+d.sem2||0),0), sAll=s1+s2;
 const match=(sAll===targetAll);

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">5.</span> ${g}학년 창의적 체험활동 (2022 개정 3영역)</h2>
   <p class="hint">자율·자치활동, 동아리활동, 진로활동 3개 영역의 학기별 배당 시수와 연간 운영 계획을 손쉽게 편성합니다.</p>
  </div>
  <div class="page-tools">${exportBarHtml("creative")}</div>
 </div>

 <div class="notice ${match?"ok":"warn"}">
  ${match?`✔ 창체 3영역 합계(${sAll}시간)가 ${g}학년 창체 배당 시수(${targetAll}시간)와 정확히 일치합니다.`
   :`⚠ 창체 3영역 합계(${sAll}시간) ≠ ${g}학년 창체 배당 시수(${targetAll}시간: 1학기 ${target1} / 2학기 ${target2}) — 아래 시수를 조정하세요.`}
 </div>

 <h3>1. 3영역 편제와 시간 배당</h3>
 <div class="tbl-wrap"><table>
  <thead><tr><th>영역</th><th>1학기 시수</th><th>2학기 시수</th><th>연간 총계</th><th>주요 활동 내용 (세부영역)</th></tr></thead>
  <tbody>
   ${cr.domains.map((d,idx)=>`<tr>
    <td><b>${esc(d.name)}</b></td>
    <td><input data-cr-dom="${idx}:sem1" type="number" min="0" value="${d.sem1}"></td>
    <td><input data-cr-dom="${idx}:sem2" type="number" min="0" value="${d.sem2}"></td>
    <td><b>${(+d.sem1||0)+(+d.sem2||0)}시간</b></td>
    <td class="left"><input data-cr-dom="${idx}:detail" value="${esc(d.detail||"")}" style="text-align:left"></td>
   </tr>`).join("")}
   <tr class="sum-row"><td>합계 (목표: ${target1} / ${target2} / ${targetAll})</td><td>${s1}</td><td>${s2}</td><td>${sAll}시간</td><td>-</td></tr>
  </tbody>
 </table></div>

 <div class="card" style="margin-top:16px">
  <div class="card-title"><h3>2. 창체 연간 운영 계획 (세부 활동)</h3>
   <span class="small">예시 활동 칩을 클릭하면 바로 추가됩니다.</span>
  </div>
  <div style="margin-bottom:10px">
   ${CREATIVE_DOMAINS.map(cd=>`<div style="margin-bottom:4px"><b class="small">${cd.name}:</b>
    ${cd.samples.map(sm=>`<button type="button" class="btn sm sub" style="margin:2px" data-cr-sample="${cd.id}|${esc(sm)}">+ ${esc(sm)}</button>`).join("")}
   </div>`).join("")}
  </div>
  <div class="inline-row" style="margin-bottom:10px">
   <select id="crSem" style="width:95px"><option value="1">1학기</option><option value="2">2학기</option></select>
   <input id="crMonth" placeholder="월(예: 4월)" style="width:90px">
   <select id="crDom" style="width:140px">${CREATIVE_DOMAINS.map(d=>`<option value="${d.id}">${d.name}</option>`).join("")}</select>
   <input id="crTitle" placeholder="세부 활동명" style="flex:1;min-width:160px">
   <input id="crHours" type="number" min="1" max="40" value="2" style="width:80px">
   <input id="crNote" placeholder="비고" style="width:110px">
   <button type="button" class="btn sm" id="addCrActBtn">활동 추가</button>
  </div>
  <div class="tbl-wrap"><table>
   <thead><tr><th>학기</th><th>월</th><th>영역</th><th>활동 내용</th><th>시수</th><th>비고</th><th>삭제</th></tr></thead>
   <tbody>
    ${(cr.activities||[]).map((a,idx)=>{
     const dObj=CREATIVE_DOMAINS.find(x=>x.id===a.domain);
     return `<tr><td>${a.sem}학기</td><td>${esc(a.month)}</td><td>${esc(dObj?dObj.name:a.domain)}</td>
      <td class="left">${esc(a.title)}</td><td><b>${a.hours}</b></td><td>${esc(a.note||"")}</td>
      <td><button type="button" class="btn sm sub" data-del-cract="${idx}">삭제</button></td></tr>`;
    }).join("")||'<tr><td colspan="7">활동을 추가하거나 위 예시 칩을 클릭하세요.</td></tr>'}
   </tbody>
  </table></div>
 </div>`;
}
