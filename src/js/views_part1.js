/* ---------- 공통 내보내기 3종 버튼 & 단계 이동 바 ---------- */
function exportBarHtml(docId,extraBtns=""){
 return `<div class="exp-row">
  ${extraBtns}
  <button type="button" class="btn sm sub" data-preview="${docId}">미리보기</button>
  <button type="button" class="btn sm hwpx" data-exp-hwpx="${docId}">HWPX</button>
  <button type="button" class="btn sm xlsx" data-exp-xlsx="${docId}">엑셀</button>
  <button type="button" class="btn sm pdf" data-exp-pdf="${docId}">PDF/인쇄</button>
 </div>`;
}
function stepFooterHtml(curIdx){
 const prev=curIdx>0?`<button type="button" class="btn sub" data-goto="${curIdx-1}">← 이전: ${TABS[curIdx-1].label}</button>`:`<span></span>`;
 const next=curIdx<TABS.length-1?`<button type="button" class="btn navy" data-goto="${curIdx+1}">다음: ${TABS[curIdx+1].label} →</button>`:`<span></span>`;
 return `<div class="flex-between" style="margin-top:24px;padding-top:16px;border-top:1px solid var(--line)">${prev}${next}</div>`;
}

/* ---------- 1단계: 학교 기본정보 · 전교 학급 구성 · 원클릭 통합 자료 투입구 ---------- */
function renderInfoTab(){
 const sc=S.school;
 return `<div class="page-head">
  <div>
   <h2><span class="step-no">1단계.</span> 학교 기본정보 · 통합 자료 투입구</h2>
   <p class="hint">왼쪽에 학교 정보를 직접 단계별로 입력하거나, 오른쪽 <b>통합 자료 투입구</b>에 엑셀(.xlsx)·한글(.hwpx) 파일을 넣으면 1~6단계 항목을 한꺼번에 자동으로 채워줍니다.</p>
  </div>
  <div class="page-tools">
   <button type="button" class="btn sub sm" id="exportJsonBtn">전체 JSON 백업</button>
   <button type="button" class="btn navy sm" id="mergeJsonBtn">학년·학급 JSON 취합</button>
   <input type="file" id="mergeJsonInput" accept=".json" multiple style="display:none">
  </div>
 </div>

 <div class="grid2">
  <div class="card">
   <h3 style="margin-top:0">학교 기본정보 & 교육 방향 (직접 입력)</h3>
   <div class="grid2">
    <div><label>학교명</label><input data-school="name" value="${esc(sc.name)}" placeholder="예: 경운초등학교"></div>
    <div><label>학년도</label><input data-school="year" type="number" value="${sc.year}"></div>
   </div>
   <label>학교 교육비전</label>
   <input data-school="vision" value="${esc(sc.vision||"")}" placeholder="예: 배움의 빛을 따뜻하게 나누고 미래를 누리는 온빛 경운교육">
   <div class="grid2">
    <div><label>표지 슬로건</label><input data-school="coverSlogan" value="${esc(sc.coverSlogan||"")}" placeholder="예: 즐겁게 배우고 바르게 성장하는 학생"></div>
    <div><label>학습자상</label><input data-school="learner" value="${esc(sc.learner||"")}" placeholder="예: 꿈을 키우며 배려와 창의로 세상을 밝히는 학생"></div>
   </div>
   <div class="grid2">
    <div><label>시·지역교육청 (Ⅰ-1)</label><input data-school="officeName" value="${esc(sc.officeName||"")}" placeholder="예: 대구·서부 교육의 방향"></div>
    <div><label>교육청 역점추진과제</label><input data-school="officeTasks" value="${esc(sc.officeTasks||"")}" placeholder="예: 탐구중심 학생주도수업 / 문화예술교육"></div>
   </div>
   <label>학교 특색 (Ⅰ-2)</label>
   <input data-school="schoolFeatures" value="${esc(sc.schoolFeatures||"")}" placeholder="예: UP① High Five 경운 / UP② 온빛 경운교육">
   <label>학교 교육 목표 (4개 지표)</label>
   <div class="grid2">
    ${[0,1,2,3].map(i=>`<input data-pillar="${i}" value="${esc((sc.pillars||[])[i]||"")}" placeholder="교육목표 ${i+1}">`).join("")}
   </div>

   <h3>전교 학급 수 일괄 구성 (1~6학년)</h3>
   <p class="small">학년별 반 수를 지정하면 학급이 자동 생성·정리됩니다. (이미 입력한 학급 자료는 보존)</p>
   <div class="grid6">
    ${GRADES.map(g=>`<div><label style="text-align:center">${g}학년</label>
     <input data-grade-count="${g}" type="number" min="1" max="15" value="${classesOfGrade(g).length}" style="text-align:center"></div>`).join("")}
   </div>
   <div style="margin-top:10px">
    <button type="button" class="btn" id="applyClassCounts">전교 학급 구성 적용</button>
   </div>
  </div>

  <div class="card white">
   <h3 style="margin-top:0">통합 자료 투입구 (1~6단계 한꺼번에 자동 입력)</h3>
   <p class="small">학교 시수편성 엑셀(<b>.xlsx</b>), 학년교육과정 한글(<b>.hwpx</b>), 워드(<b>.docx</b>), 백업(<b>.json</b>)을 여러 개 동시에 넣을 수 있습니다. 학교명·학급조직·학사일정·현장체험·교과시수·자율시간·범교과·학년특색을 자동 인식해 각 단계에 분배합니다.</p>
   <div id="drop">
    <div><b>한글(.hwpx) · 엑셀(.xlsx) · 워드(.docx) · 취합(.json)</b><br>여기로 끌어다 놓거나 파일을 선택하세요 (복수 파일 가능)</div>
    <button type="button" class="btn" id="pickFileBtn">파일 선택하기</button>
    <input type="file" id="fileInput" multiple style="display:none">
   </div>
   <label>또는 주요 정보 텍스트 붙여넣기 (학사일정·시수·범교과 등)</label>
   <textarea id="pasteText" placeholder="예) 2027학년도 4학년&#10;2027-04-16 봄 현장체험학습&#10;인성교육 8시간, 환경·지속가능발전교육 6시간">${esc(intakeText)}</textarea>
   <div class="inline-row" style="margin-top:8px">
    <button type="button" class="btn" id="parsePasteBtn">붙여넣은 내용 자동 분배</button>
    <button type="button" class="btn sub" id="sampleIntakeBtn">예시 텍스트 넣어보기</button>
   </div>
   ${intakeFiles.length?`<div class="log"><b>투입 파일 처리 현황</b><ul>${intakeFiles.slice(-8).map(f=>`<li>${f.ok?"✔":f.ok===false?"✘":"⏳"} <b>${esc(f.name)}</b> — ${esc(f.status)}</li>`).join("")}</ul></div>`:""}
   ${S.intakeLog.length?`<div class="log"><b>단계별 자동 분배 기록</b><ul>${S.intakeLog.slice(-10).map(x=>`<li>${x}</li>`).join("")}</ul></div>`:""}
  </div>
 </div>

 <div class="card" style="margin-top:16px">
  <div class="card-title">
   <h3 style="margin:0">처음 시작 설정 — ${curGradeStr()}학년 과목별 교과서 출판사 선택</h3>
   <div class="inline-row">
    <span class="small">미선택: <b>${curGradeObj().subjects.filter(s=>!s.publisher).length}과목</b></span>
    <button type="button" class="btn sm navy" id="syncPubsAllGrades">현재 출판사를 3~6학년 동일 과목에 일괄 적용</button>
   </div>
  </div>
  <p class="small" style="margin:0 0 10px">처음 시작할 때 과목별 출판사를 골라두면 3단계 시수표·5단계 진도표·8단계 학년교육과정에 자동 반영됩니다. 목록에 없는 출판사는 직접 입력할 수 있습니다.</p>
  <div class="grid4">
   ${curGradeObj().subjects.map((s,idx)=>{
    const opts=["",...PUBLISHER_OPTIONS];
    if(s.publisher&&!opts.includes(s.publisher))opts.push(s.publisher);
    return `<div style="background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px">
     <div class="flex-between" style="margin-bottom:6px"><b>${esc(s.name)}</b><span class="small">${esc(s.group||"교과")}</span></div>
     <select data-pub-idx="${idx}" style="min-height:34px;padding:4px 8px;margin-bottom:6px">
      ${opts.map(o=>`<option value="${esc(o)}" ${s.publisher===o?"selected":""}>${o?esc(o):"미선택"}</option>`).join("")}
     </select>
     <div class="inline-row" style="gap:4px">
      <input data-pub-custom="${idx}" placeholder="직접 입력" style="flex:1;min-height:30px;padding:3px 7px;font-size:12.5px">
      <button type="button" class="btn sm sub" data-pub-custom-btn="${idx}">적용</button>
     </div>
    </div>`;
   }).join("")}
  </div>
 </div>

 <div class="card white" style="margin-top:16px">
  <div class="card-title">
   <h3 style="margin:0">AI(Gemini API) 연동 설정</h3>
   <span class="pill ${geminiKey()?"ok":"warn"}">${geminiKey()?"API 키 연결됨":"미설정 (선택)"}</span>
  </div>
  <p class="small" style="margin:0 0 10px">본인의 Google Gemini API 키를 저장하면 6단계(실태분석·학년목표·경영중점·학년/학급특색·평가계획)에서 추천단어나 키워드로 교육과정 문장을 자동 생성합니다. 키는 이 브라우저에만 저장되며 JSON 백업에 포함되지 않습니다.</p>
  <div class="grid3">
   <div><label>Gemini API 키</label><input id="geminiKeyInp" type="password" autocomplete="off" placeholder="${geminiKey()?"저장됨 — 변경 시 새 키 입력":"AIza... 키 붙여넣기"}"></div>
   <div><label>모델 이름</label><input id="geminiModelInp" value="${esc(geminiModel())}" placeholder="gemini-2.5-flash"></div>
   <div style="display:flex;align-items:flex-end;gap:6px;flex-wrap:wrap">
    <button type="button" class="btn sm navy" id="saveGeminiBtn">키 저장</button>
    <button type="button" class="btn sm sub" id="testGeminiBtn">연결 테스트</button>
    <button type="button" class="btn sm danger" id="delGeminiBtn">삭제</button>
   </div>
  </div>
  ${geminiMsg?`<p class="small" style="margin:8px 0 0;font-weight:700">${esc(geminiMsg)}</p>`:""}
 </div>

 ${stepFooterHtml(0)}`;
}

/* ---------- 2단계: 연간 학사일정 · 행사 · 단축/연장수업 · 현장체험학습 ---------- */
function renderScheduleTab(){
 const sc=S.school, g=curGradeStr(), gd=curGradeObj(), doc=gd.curriculumDoc;
 const allHol=[...holidaysInRange(sc.sem1Start,sc.sem1End),...holidaysInRange(sc.sem2Start,sc.sem2End)];
 const evRows=[...sc.events.map((e,idx)=>({...e,idx,auto:false})),...allHol.map(h=>({...h,auto:true}))]
  .sort((a,b)=>a.date.localeCompare(b.date));
 const repCls=classesOfGrade(g)[0]||curClass();
 const ann1=getAnnualData(repCls,1), ann2=getAnnualData(repCls,2);

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">2단계.</span> 연간 학사일정 · 행사 · 단축/연장 · 현장체험학습</h2>
   <p class="hint">1·2학기 기간과 학교 행사, 휴업일, 단축·연장수업일을 입력하면 모든 학년의 수업일수와 확보 시수가 자동 계산됩니다.</p>
  </div>
  <div class="page-tools">${exportBarHtml("events")}</div>
 </div>

 <div class="card" style="margin-bottom:16px">
  <h3 style="margin-top:0">${sc.year}학년도 학기 기간 설정 (2025~2030 공휴일·대체공휴일 자동 반영 · 연도 변경 시 자동 전환)</h3>
  <div class="grid4">
   <div><label>1학기 시작일</label><input data-school="sem1Start" type="date" value="${sc.sem1Start}"></div>
   <div><label>1학기 종료일</label><input data-school="sem1End" type="date" value="${sc.sem1End}"></div>
   <div><label>2학기 시작일</label><input data-school="sem2Start" type="date" value="${sc.sem2Start}"></div>
   <div><label>2학기 종료일</label><input data-school="sem2End" type="date" value="${sc.sem2End}"></div>
  </div>
  <p class="small" style="margin:8px 0 0">현재 ${g}학년 기준: 1학기 수업일 <b>${ann1.lessons.length}일</b> (확보 ${ann1.cap}시간) · 2학기 수업일 <b>${ann2.lessons.length}일</b> (확보 ${ann2.cap}시간) · 연간 총 <b>${ann1.lessons.length+ann2.lessons.length}일</b></p>
 </div>

 <div class="grid2">
  <div class="card">
   <h3 style="margin-top:0">전교 학사일정 (행사 · 전일행사 · 휴업일 · 공휴일)</h3>
   <div class="inline-row" style="margin-bottom:8px">
    <input id="evDate" type="date" style="width:145px">
    <input id="evName" placeholder="행사·일정명" style="flex:1;min-width:120px">
    <select id="evType" style="width:110px"><option>행사</option><option>전일행사</option><option>휴업일</option></select>
    <button type="button" class="btn sm" id="addEventBtn">추가</button>
   </div>
   <div class="tbl-wrap" style="max-height:310px;overflow:auto"><table>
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
   <p class="small">단축일은 뒷교시가 제외되고, 연장일은 보충 교시가 추가되어 연간시간표와 진도 날짜에 자동 반영됩니다.</p>
   <div class="inline-row" style="margin-bottom:8px">
    <input id="adjDate" type="date" style="width:145px">
    <input id="adjPeriods" type="number" min="1" max="8" placeholder="교시(예:4)" style="width:95px">
    <input id="adjReason" placeholder="사유(예: 공개수업)" style="flex:1;min-width:110px">
    <button type="button" class="btn sm" id="addAdjBtn">지정</button>
   </div>
   <div class="tbl-wrap" style="max-height:310px;overflow:auto"><table>
    <thead><tr><th>날짜</th><th>교시</th><th>사유</th><th>삭제</th></tr></thead>
    <tbody>
     ${(sc.dayAdjustments||[]).map((a,i)=>`<tr><td>${a.date}</td><td><b>${a.periods}교시</b></td><td class="left">${esc(a.reason||"")}</td>
      <td><button type="button" class="btn sm sub" data-del-adj="${i}">삭제</button></td></tr>`).join("")||'<tr><td colspan="4">지정된 단축·연장수업일이 없습니다.</td></tr>'}
    </tbody>
   </table></div>
  </div>
 </div>

 <div class="card" style="margin-top:16px">
  <h3 style="margin-top:0">${g}학년 현장체험학습 운영 계획 (Ⅳ-4장 반영)</h3>
  <div class="inline-row" style="margin-bottom:8px">
   <input id="ftDate" type="date" style="width:145px">
   <input id="ftPlace" placeholder="장소" style="width:160px">
   <input id="ftTheme" placeholder="학습주제" style="flex:1;min-width:160px">
   <input id="ftHours" placeholder="시수(예: 6시간)" style="width:120px">
   <button type="button" class="btn sm" id="addFtBtn">추가</button>
  </div>
  <div class="tbl-wrap"><table>
   <thead><tr><th>횟수</th><th>학습 날짜</th><th>장소</th><th>학습주제</th><th>시수운영</th><th>이동</th><th>삭제</th></tr></thead>
   <tbody>
    ${(doc.fieldTrips||[]).map((f,i)=>`<tr><td>${i+1}회</td><td>${esc(f.date)}</td><td>${esc(f.place)}</td><td class="left">${esc(f.theme)}</td>
     <td>${esc(f.hours)}</td><td>${esc(f.transport||"전세버스")}</td>
     <td><button type="button" class="btn sm sub" data-del-ft="${i}">삭제</button></td></tr>`).join("")||'<tr><td colspan="7">등록된 현장체험학습이 없습니다.</td></tr>'}
   </tbody>
  </table></div>
 </div>

 ${stepFooterHtml(1)}`;
}

/* ---------- 3단계: 학년 시수 편성 · 학교자율시간 · 교과서 출판사 ---------- */
function renderPlanTab(){
 const g=curGradeStr(), gd=curGradeObj(), cls=curClass(), sem=curSem();
 const preset=GRADE_PRESETS_2022[g], pair=bandPairOf(g), bStd=BAND_STANDARDS_2022[bandKeyOf(g)];
 const ann1=getAnnualData(cls,1), ann2=getAnnualData(cls,2);
 const plan1Sum=gd.subjects.reduce((a,s)=>a+(+s.plan1||0),0);
 const plan2Sum=gd.subjects.reduce((a,s)=>a+(+s.plan2||0),0);
 const annSum=plan1Sum+plan2Sum, baseSum=gd.subjects.reduce((a,s)=>a+(+s.base||0),0);
 const activeAnn=sem===1?ann1:ann2;

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">3단계.</span> ${g}학년 시수 편성 · 학교자율시간 · 교과서 출판사</h2>
   <p class="hint">2022 개정 교육과정 기준 시수 대비 ±20% 자율화 증감율과 학년군(${pair[0]}~${pair[1]}학년군) 2년 총량을 편성합니다.</p>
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

 <h3>${g}학년 교과·창체 시수 배당표 (자율화 증감율)</h3>
 <div class="tbl-wrap"><table>
  <thead><tr><th>영역</th><th>교과</th><th>2022 기준</th><th>1학기 계획</th><th>2학기 계획</th><th>연간 배당</th><th>증감(율)</th><th>주당 시수</th><th>${sem}학기 전개</th><th>출판사</th></tr></thead>
  <tbody>
   ${gd.subjects.map((s,idx)=>{
    const ann=(+s.plan1||0)+(+s.plan2||0), diff=ann-(+s.base||0);
    const pct=s.base>0?((diff/s.base)*100):0;
    const over=s.base>0&&Math.abs(pct)>20.01;
    const deployed=activeAnn.counts[s.name]||0;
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
     <td><select data-pub-idx="${idx}" style="min-width:110px">
      <option value="">미선택</option>
      ${PUBLISHER_OPTIONS.map(o=>`<option value="${esc(o)}" ${s.publisher===o?"selected":""}>${esc(o)}</option>`).join("")}
     </select></td>
    </tr>`;
   }).join("")}
   <tr class="sum-row">
    <td colspan="2">합계</td><td>${baseSum}</td><td>${plan1Sum}</td><td>${plan2Sum}</td><td>${annSum}</td>
    <td>${annSum-baseSum>=0?"+":""}${annSum-baseSum}</td>
    <td>${gd.subjects.reduce((a,s)=>a+(+s.weekly||0),0)}</td>
    <td>${Object.values(activeAnn.counts).reduce((a,b)=>a+b,0)}</td>
    <td>-</td>
   </tr>
  </tbody>
 </table></div>

 <h3>${pair[0]}~${pair[1]}학년군 2년 총량 시수표</h3>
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

 ${stepFooterHtml(2)}`;
}

/* ---------- 4단계: 시간표 · 전담교사 · 특별실 · 연간/주간시간표 ---------- */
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

  // 실시간 전담·특별실 충돌 제로 히트맵 대상 결정
  const hmT=assignMode
   ?(assignTeacherId?teacherById(assignTeacherId):null)
   :(selChip?(S.teachers||[]).find(x=>x.subject===selChip&&(!x.grades||!x.grades.length||x.grades.includes(String(cls.grade)))):null);
  const hmR=assignMode
   ?(assignRoomId?roomById(assignRoomId):null)
   :(selChip?(S.rooms||[]).find(x=>x.name===ROOM_FOR_SUBJECT[selChip]):null);
  const hmActive=!!(hmT||hmR);

  let gridRows="";
  for(let p=0;p<maxP;p++){
   gridRows+=`<tr><th>${p+1}교시</th>`;
   for(let d=0;d<5;d++){
    if(p>=gd.periods[d]){gridRows+=`<td style="background:#efeae0"></td>`;continue;}
    const v=(cs.timetable[p]&&cs.timetable[p][d])||"";
    const key=d+"-"+p, asg=(cs.assignments||{})[key], aLbl=assignmentLabel(asg);
    const isConf=asg&&(asg.teacherId||asg.roomId)&&assignmentConflictReasons(d,p,asg.teacherId,asg.roomId,cls.id,sem).length>0;
    let hmCls="", hmBadge="";
    if(hmActive){
     let reasons=[];
     if(assignMode){
      reasons=assignmentConflictReasons(d,p,hmT?hmT.id:"",hmR?hmR.id:"",cls.id,sem);
     }else{
      const keyDP=d+"-"+p;
      if(hmT){
       const otherT=(S.classes||[]).filter(oc=>oc.id!==cls.id&&((curClassSem(oc,sem).assignments||{})[keyDP]?.teacherId===hmT.id));
       if(otherT.length)reasons.push(`${otherT.map(c=>`${c.grade}-${c.classNo}반`).join(",")} ${hmT.name}T 사용중`);
      }
      if(hmR){
       const otherR=(S.classes||[]).filter(oc=>oc.id!==cls.id&&((curClassSem(oc,sem).assignments||{})[keyDP]?.roomId===hmR.id));
       if(otherR.length>=Math.max(1,+hmR.capacity||1))reasons.push(`${otherR.map(c=>`${c.grade}-${c.classNo}반`).join(",")} ${hmR.name} 사용중`);
      }
     }
     if(reasons.length){
      hmCls="tt-hm-busy";
      const shortR=reasons[0].slice(0,18);
      hmBadge=`<span class="tt-hm-tag busy" title="${esc(reasons.join(" / "))}">⛔ ${esc(shortR)}</span>`;
     }else{
      hmCls="tt-hm-ok";
      hmBadge=`<span class="tt-hm-tag ok">✔ 비어있음</span>`;
     }
    }
    gridRows+=`<td class="cell ${aLbl?"fixed":""} ${isConf?"conflict":""} ${hmCls} ${selCell&&selCell[0]===d&&selCell[1]===p?"selcell":""}"
     draggable="${v?"true":"false"}" data-cell="${key}" style="background:${COLORS[v]||"#fff"}">
     ${esc(v)}${aLbl?`<span class="assign">${esc(aLbl)}</span>`:""}${hmBadge}</td>`;
   }
   gridRows+="</tr>";
  }

  const hmLabel=[hmT?`${hmT.name}T(${hmT.subject})`:"",hmR?hmR.name:""].filter(Boolean).join(" · ");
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
   ${hmActive?`<div class="notice ok" style="margin:8px 0 0;padding:6px 11px;font-size:12.5px">🟢 <b>충돌 제로 히트맵 작동 중:</b> [${esc(hmLabel)}] — 초록 테두리(✔ 비어있음) 칸에 놓으면 전교 충돌 0건 · 빗금(⛔) 칸은 다른 반 사용 중</div>`
    :`<div class="small" style="margin-top:8px">💡 왼쪽에서 전담 교과(영어·과학·체육·음악 등)를 <b>클릭</b>하면, 전담교사·특별실이 비어 있는 교시가 실시간 초록색 히트맵으로 표시됩니다.</div>`}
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
  ann.lessons.forEach(l=>{const mon=addDaysStr(l.date,-l.day);if(!mondays.includes(mon))mondays.push(mon);});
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
   <h2><span class="step-no">4단계.</span> 시간표 · 전담교사 · 특별실 · 주간학습안내</h2>
   <p class="hint">전교 전담교사와 특별실의 실시간 시간표를 확인하고, 충돌 없이 학급 시간표를 편성합니다.</p>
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
 ${bodyHtml}
 ${stepFooterHtml(3)}`;
}
