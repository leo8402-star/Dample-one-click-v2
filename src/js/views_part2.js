/* ---------- 탭 5: 학교안전교육(7대 표준안 51차시) & 범교과 학습주제 ---------- */
function renderSafetyTopicsTab(){
 const cls=curClass(), gd=curGradeObj();
 const mode=subTab.safety||"safety7";
 const safety=getSafetySummary(cls);
 const topics=getTopicSummary(cls);
 const lackTopics=topics.filter(t=>t.lack>0);

 let content="";
 if(mode==="safety7"){
  content=`<div class="grid4" style="margin-bottom:14px">
   <div class="kpi ${safety.totalActual>=51?"ok":"err"}">
    <div class="kpi-label">연간 안전교육 총 배정</div>
    <div class="kpi-val">${safety.totalActual} / 51차시</div>
    <div class="kpi-sub">1학기 ${safety.rows.reduce((a,r)=>a+r.sem1,0)} · 2학기 ${safety.rows.reduce((a,r)=>a+r.sem2,0)}</div>
   </div>
   <div class="kpi ${safety.rows.every(r=>r.actual>=r.minAllowed)?"ok":"err"}">
    <div class="kpi-label">7대 영역 허용범위(±20%)</div>
    <div class="kpi-val">${safety.rows.filter(r=>r.actual>=r.minAllowed).length} / 7영역</div>
    <div class="kpi-sub">영역별 최소 기준 충족 수</div>
   </div>
   <div class="kpi ${safety.rows.every(r=>r.semSpreadOk)?"ok":"warn"}">
    <div class="kpi-label">1·2학기 분산 실시</div>
    <div class="kpi-val">${safety.rows.filter(r=>r.semSpreadOk).length} / 7영역</div>
    <div class="kpi-sub">학기별 최소 횟수 분산 여부</div>
   </div>
   <div class="kpi ${safety.drillsOk?"ok":"err"}">
    <div class="kpi-label">재난대비훈련 (연 2종↑)</div>
    <div class="kpi-val">${safety.drills.length} / 2종</div>
    <div class="kpi-sub">${safety.drillsOk?"법정 기준 충족":"재난훈련 추가 필요"}</div>
   </div>
  </div>

  <div class="card" style="margin-bottom:14px">
   <div class="flex-between">
    <div class="inline-row">
     <button type="button" class="btn" id="autoAssignSafety">안전 51차시 부족분 자동 배정</button>
     <button type="button" class="btn sub" data-goto="6">진도표에서 직접 태그 편집 →</button>
    </div>
    ${exportBarHtml("safety")}
   </div>
  </div>

  <h3>학교안전교육 7대 표준안 영역별 현황 (1+2학기 연간 합계)</h3>
  <div class="tbl-wrap"><table>
   <thead><tr><th>안전 7대 영역</th><th>법정 기준</th><th>허용(±20%)</th><th>1학기</th><th>2학기</th><th>연간 배정</th><th>학기 분산</th><th>판정</th></tr></thead>
   <tbody>
    ${safety.rows.map(r=>`<tr>
     <td class="left"><b>${esc(r.name)}</b><div class="small">${esc(r.subcats.join(" · "))}</div></td>
     <td>${r.req}차시</td><td>${r.minAllowed}~${r.maxAllowed}</td>
     <td>${r.sem1}</td><td>${r.sem2}</td><td><b>${r.actual}차시</b></td>
     <td><span class="pill ${r.semSpreadOk?"ok":"warn"}">${r.semSpreadOk?"분산충족":"학기확인"}</span></td>
     <td><span class="pill ${r.ok?"ok":r.actual>=r.minAllowed?"warn":"err"}">${r.ok?"충족":r.actual>=r.minAllowed?"주의":"부족"}</span></td>
    </tr>`).join("")}
    <tr class="sum-row">
     <td>합계</td><td>51차시</td><td>51차시 이상</td>
     <td>${safety.rows.reduce((a,r)=>a+r.sem1,0)}</td><td>${safety.rows.reduce((a,r)=>a+r.sem2,0)}</td>
     <td>${safety.totalActual}차시</td><td>-</td><td>${safety.totalOk?"법정충족":"점검필요"}</td>
    </tr>
   </tbody>
  </table></div>

  <div class="card" style="margin-top:14px">
   <h3 style="margin-top:0">재난대비훈련 실시 계획 (매 학년도 서로 다른 유형 2종 이상 필수)</h3>
   <div class="inline-row" style="margin-bottom:8px">
    <input id="newDrill" placeholder="예: 태풍·풍수해 대피 훈련 (9월)" style="flex:1;min-width:220px">
    <button type="button" class="btn sm" id="addDrillBtn">훈련 추가</button>
   </div>
   <div class="inline-row">
    ${safety.drills.map((d,i)=>`<span class="tag safety">${esc(d)} <button type="button" data-del-drill="${i}">×</button></span>`).join("")||'<span class="small">등록된 훈련이 없습니다.</span>'}
   </div>
  </div>

  <h3>안전교육 7대 표준안 세부 배정 목록 (클릭 시 해제 가능)</h3>
  <div class="tbl-wrap" style="max-height:360px;overflow:auto"><table>
   <thead><tr><th>영역</th><th>중분류</th><th>학기</th><th>일시</th><th>교과</th><th>학습내용</th><th>해제</th></tr></thead>
   <tbody>
    ${safety.rows.flatMap(r=>[...r.items1.map(p=>({...p,sem:1,r})),...r.items2.map(p=>({...p,sem:2,r}))]).map(x=>`<tr>
     <td><b>${esc(x.r.name)}</b></td><td>${esc(x.safetySub||x.r.subcats[0])}</td><td>${x.sem}학기</td>
     <td>${lessonKoreanWhen(cls,x.sem,x.subject,x.seq)}</td><td>${esc(x.subject)}</td>
     <td class="left">${esc(x.title)}</td>
     <td><button type="button" class="btn sm sub" data-unassign-safety="${x.sem}:${x.id}">해제</button></td>
    </tr>`).join("")||'<tr><td colspan="7">배정된 안전교육 차시가 없습니다.</td></tr>'}
   </tbody>
  </table></div>`;
 }else{
  content=`<div class="card" style="margin-bottom:14px">
   <div class="flex-between">
    <div class="inline-row">
     <button type="button" class="btn" id="autoAssignTopicsBtn">범교과 부족 시수 자동 배정</button>
     <button type="button" class="btn sub" id="loadAllPresetsBtn">표준 15개 주제 일괄 탑재</button>
    </div>
    ${exportBarHtml("topics")}
   </div>
  </div>
  ${lackTopics.length
   ?`<div class="notice warn">⚠ 부족한 범교과·의무교육 ${lackTopics.length}건: ${lackTopics.map(t=>`${t.name}(-${t.lack})`).join(", ")}</div>`
   :`<div class="notice ok">✔ 등록된 ${topics.length}개 범교과·법정의무교육 시수를 모두 충족했습니다!</div>`}

  <div class="tbl-wrap"><table>
   <thead><tr><th>구분</th><th>범교과·의무교육 주제</th><th>요구 시수</th><th>1학기</th><th>2학기</th><th>연간 합계</th><th>상태</th><th>찾는 낱말</th><th>삭제</th></tr></thead>
   <tbody>
    ${topics.map((t,idx)=>`<tr>
     <td><span class="pill info">${esc(t.cat||"범교과")}</span></td>
     <td class="left"><b>${esc(t.name)}</b></td>
     <td><input data-topic-req="${idx}" type="number" min="0" value="${t.req}"></td>
     <td>${t.sem1}</td><td>${t.sem2}</td><td><b>${t.actual}</b></td>
     <td><span class="pill ${t.lack===0?"ok":"err"}">${t.lack===0?"충족":t.lack+"시간 부족"}</span></td>
     <td class="left"><input data-topic-kw="${idx}" value="${esc(t.kw||"")}" style="text-align:left"></td>
     <td><button type="button" class="btn sm sub" data-del-topic="${idx}">삭제</button></td>
    </tr>`).join("")}
   </tbody>
  </table></div>

  <div class="inline-row" style="margin:12px 0">
   <input id="newTopicName" placeholder="새 주제명 (예: 도박예방교육)" style="width:210px">
   <select id="newTopicCat" style="width:130px"><option>10대 범교과</option><option>법정의무</option><option>필수권장</option><option>학교특색</option></select>
   <input id="newTopicReq" type="number" min="1" value="2" style="width:85px">
   <input id="newTopicKw" placeholder="찾는 낱말(쉼표 구분)" style="flex:1;min-width:160px">
   <button type="button" class="btn sm" id="addTopicBtn">주제 추가</button>
  </div>

  <h3>범교과별 배정 차시 모아보기</h3>
  ${topics.map(t=>{
   const all=[...t.items1.map(p=>({...p,sem:1})),...t.items2.map(p=>({...p,sem:2}))];
   return `<details style="margin:6px 0;border:1px solid var(--line);border-radius:10px;padding:8px 12px;background:var(--paper2)">
    <summary><b>${esc(t.name)}</b> — 요구 ${t.req}시간 / 배정 ${t.actual}시간 (${t.lack===0?"충족":t.lack+"시간 부족"})</summary>
    <div class="tbl-wrap" style="margin-top:8px"><table>
     <thead><tr><th>학기</th><th>일시</th><th>교과</th><th>차시</th><th>학습내용</th><th>해제</th></tr></thead>
     <tbody>${all.map(p=>`<tr><td>${p.sem}학기</td><td>${lessonKoreanWhen(cls,p.sem,p.subject,p.seq)}</td><td>${esc(p.subject)}</td><td>${p.seq}</td>
      <td class="left">${esc(p.title)}</td><td><button type="button" class="btn sm sub" data-unassign-topic="${p.sem}:${p.id}:${esc(t.name)}">해제</button></td></tr>`).join("")||'<tr><td colspan="6">배정 차시 없음</td></tr>'}</tbody>
    </table></div>
   </details>`;
  }).join("")}`;
 }

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">6.</span> ${cls.grade}학년 학교안전교육(51차시) · 범교과 학습주제</h2>
   <p class="hint">학교안전교육 7대 표준안(51차시 + 재난훈련 2종)과 범교과 10대·법정의무교육 시수를 자동·수동으로 완벽하게 관리합니다.</p>
  </div>
  <div class="page-tools">${exportBarHtml(mode==="safety7"?"safety":"topics")}</div>
 </div>
 <div class="subtabs">
  <button type="button" class="${mode==="safety7"?"on":""}" data-subtab="safety:safety7">학교안전교육 7대 표준안 (${safety.totalActual}/51차시)</button>
  <button type="button" class="${mode==="topics"?"on":""}" data-subtab="safety:topics">범교과 10대·의무교육 (${topics.length-lackTopics.length}/${topics.length} 충족)</button>
 </div>
 ${content}`;
}

/* ---------- 탭 6: 진도표 · 교과서 출판사 · 프로젝트 학습 ---------- */
function renderProgressTab(){
 const cls=curClass(), gd=curGradeObj(), sem=curSem(), cs=curClassSem(cls,sem);
 if(!gd.subjects.some(s=>s.name===progSubject)&&gd.subjects.length)progSubject=gd.subjects[0].name;
 const subjObj=gd.subjects.find(s=>s.name===progSubject);
 const rows=(cs.progress||[]).filter(p=>p.subject===progSubject).sort((a,b)=>a.seq-b.seq);
 const proj=gd.projects.find(p=>p.id===curProjectId)||gd.projects[0]||null;
 const allSemP=[...(curClassSem(cls,1).progress||[]),...(curClassSem(cls,2).progress||[])];

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">7.</span> ${classLabel(cls)} (${sem}학기) 진도표 · 교과서 출판사 · 프로젝트</h2>
   <p class="hint">과목별 교과서 출판사를 설정하고, 각 차시의 학습내용과 안전·범교과 태그를 직접 수정할 수 있습니다.</p>
  </div>
  <div class="page-tools">${exportBarHtml("progress")}</div>
 </div>

 <div class="card" style="margin-bottom:16px">
  <div class="card-title"><h3 style="margin:0">${gd.grade}학년 교과서 출판사 설정 (학년 공통)</h3>
   <span class="small">미선택 과목: ${gd.subjects.filter(s=>!s.publisher).length}개</span>
  </div>
  <div class="grid4">
   ${gd.subjects.map((s,idx)=>`<div style="background:#fff;border:1px solid var(--line);border-radius:9px;padding:8px 10px">
    <div style="font-weight:800;font-size:13.5px;margin-bottom:4px">${esc(s.name)} <span class="small">(${s.group})</span></div>
    <select data-pub-idx="${idx}" style="min-height:33px;padding:4px 8px">
     <option value="">미선택</option>
     ${PUBLISHER_OPTIONS.map(o=>`<option value="${esc(o)}" ${s.publisher===o?"selected":""}>${esc(o)}</option>`).join("")}
    </select>
   </div>`).join("")}
  </div>
 </div>

 <div class="card-title">
  <div class="inline-row">
   <h3 style="margin:0">교과별 연간 진도표</h3>
   <select id="progSubjSel" style="width:170px;min-height:34px">
    ${gd.subjects.map(s=>`<option value="${esc(s.name)}" ${s.name===progSubject?"selected":""}>${esc(s.name)} (${sem===1?s.plan1:s.plan2}차시)</option>`).join("")}
   </select>
   <span class="small">출판사: <b>${esc(subjObj?subjObj.publisher||"미선택":"")}</b></span>
  </div>
 </div>
 <div class="tbl-wrap" style="max-height:420px;overflow:auto"><table>
  <thead><tr><th style="width:62px">차시</th><th style="width:105px">수업일</th><th style="width:90px">단원</th><th>학습 내용</th><th style="width:260px">안전(7대) · 범교과 태그 (수동 편집)</th></tr></thead>
  <tbody>
   ${rows.map(p=>{
    const sDom=SAFETY_7_DOMAINS.find(d=>d.id===p.safetyId);
    return `<tr class="${p.excess?"excess":""}">
     <td>${p.seq}${p.excess?"(초과)":""}</td>
     <td>${p.excess?"-":lessonDateStr(cls,sem,p.subject,p.seq)}</td>
     <td><input data-prog-unit="${p.id}" value="${esc(p.unit||"")}"></td>
     <td class="left"><input data-prog-title="${p.id}" value="${esc(p.title||"")}" style="text-align:left"></td>
     <td class="left">
      ${sDom?`<span class="tag safety">안전:${esc(sDom.name)}</span>`:""}
      ${(p.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join("")}
      <button type="button" class="btn sm sub" data-edit-tags="${p.id}" style="margin-left:4px">태그 편집</button>
     </td>
    </tr>`;
   }).join("")||'<tr><td colspan="5">이 학기에 배정된 차시가 없습니다.</td></tr>'}
  </tbody>
 </table></div>

 <div class="card" style="margin-top:18px">
  <div class="card-title">
   <h3>교육과정 재구성 · 프로젝트 학습 (복수 프로젝트 전체 출력 지원)</h3>
   ${exportBarHtml("projects")}
  </div>
  <div class="inline-row" style="margin-bottom:10px">
   <input id="newProjTitle" placeholder="새 프로젝트 주제" style="flex:1;min-width:200px">
   <select id="newProjTarget" style="width:105px"><option value="30">30차시</option><option value="60">60차시</option><option value="16">16차시</option></select>
   <input id="newProjComp" placeholder="핵심역량" style="width:150px">
   <button type="button" class="btn sm" id="addProjBtn">프로젝트 추가</button>
  </div>
  ${gd.projects.length?`<div class="inline-row" style="margin-bottom:10px">
   <select id="selProjId" style="width:360px">
    ${gd.projects.map(p=>`<option value="${p.id}" ${proj&&p.id===proj.id?"selected":""}>${esc(p.title)} (${p.ids.length}/${p.target}차시)</option>`).join("")}
   </select>
   <input id="projKwInp" placeholder="추천 낱말 (예: 환경, 안전)" style="width:190px">
   <button type="button" class="btn sm navy" id="projAutoPickBtn">낱말로 차시 자동 묶기</button>
   ${proj?`<button type="button" class="btn sm danger" id="delProjBtn">선택 프로젝트 삭제</button>`:""}
  </div>`:""}
  ${proj?`<div class="bar ${proj.ids.length>=proj.target?"good":"warn"}" style="margin-bottom:8px"><i style="width:${Math.min(100,Math.round(proj.ids.length/proj.target*100))}%"></i></div>
   <div class="small" style="margin-bottom:8px"><b>${esc(proj.title)}</b> — ${proj.ids.length}/${proj.target}차시 묶임 · 핵심역량: ${esc(proj.competency||"미입력")}</div>
   <div class="log" style="max-height:170px">
    ${proj.ids.map(id=>{const p=allSemP.find(x=>x.id===id);return p?`<div class="flex-between" style="padding:3px 0;border-bottom:1px solid var(--line)"><span><b>${esc(p.subject)} ${p.seq}차시</b> — ${esc(p.title)}</span><button type="button" class="btn sm sub" data-proj-rem="${id}">빼기</button></div>`:"";}).join("")||"묶인 차시가 없습니다."}
   </div>`:""}
 </div>`;
}

/* ---------- 탭 7: 실제 5장(Ⅰ~Ⅴ) 학년교육과정 자동 생성기 ---------- */
function renderCurriculumTab(){
 const g=curGradeStr(), gd=curGradeObj(), doc=gd.curriculumDoc, gClasses=classesOfGrade(g);
 const ev=evaluateGrade(g);
 const mode=subTab.curriculum||"overview";

 let pane="";
 if(mode==="overview"){
  pane=`<div class="grid2">
   <div class="card">
    <h3 style="margin-top:0">Ⅰ. 학년교육과정의 기저 — 실태 분석</h3>
    ${(doc.analysis||[]).map((a,i)=>`<div style="background:#fff;border:1px solid var(--line);border-radius:9px;padding:10px;margin-bottom:8px">
     <div class="flex-between"><b>${esc(a.cat)}</b><button type="button" class="btn sm sub" data-del-ana="${i}">삭제</button></div>
     <label>실태</label><input data-ana="${i}:status" value="${esc(a.status)}">
     <label>시사점 및 교육과정 반영</label><input data-ana="${i}:implication" value="${esc(a.implication)}">
    </div>`).join("")}
    <div class="inline-row">
     <input id="newAnaCat" placeholder="구분(예: 교사 실태)" style="width:130px">
     <input id="newAnaSt" placeholder="실태 요약" style="flex:1">
     <button type="button" class="btn sm" id="addAnaBtn">추가</button>
    </div>
   </div>

   <div class="card">
    <h3 style="margin-top:0">Ⅱ. 학년 교육목표 & 학년 특색</h3>
    ${[0,1,2].map(i=>`<label>학년 교육목표 ${i+1}</label>
     <input data-goal="${i}" value="${esc((doc.goals||[])[i]||"")}">`).join("")}
    <label>학년 교육 특색 (⊙)</label>
    <input id="specialFeatureInp" value="${esc(doc.specialFeature||"")}">
    <h3>학년 경영 중점</h3>
    ${(doc.priorities||[]).map((p,i)=>`<div class="inline-row" style="margin-bottom:6px">
     <input data-prio="${i}:area" value="${esc(p.area)}" style="width:110px" placeholder="영역">
     <input data-prio="${i}:focus" value="${esc(p.focus)}" style="flex:1" placeholder="경영 중점">
     <input data-prio="${i}:action" value="${esc(p.action)}" style="flex:1" placeholder="실천 내용">
    </div>`).join("")}
   </div>
  </div>

  <div class="card" style="margin-top:16px">
   <h3 style="margin-top:0">Ⅱ-4. ${g}학년 학급 경영 조직표</h3>
   <div class="tbl-wrap"><table>
    <thead><tr><th>반</th><th>담임</th><th>연구교과</th><th>학급 특색</th><th>학교업무</th><th>학년업무</th><th>동아리</th></tr></thead>
    <tbody>
     ${gClasses.map(c=>`<tr>
      <td><b>${c.grade}-${c.classNo}</b></td>
      <td><input data-cls-f="${c.id}:teacher" value="${esc(c.teacher||"")}"></td>
      <td><input data-cls-f="${c.id}:researchSubject" value="${esc(c.researchSubject||"")}"></td>
      <td><input data-cls-f="${c.id}:classFeature" value="${esc(c.classFeature||"")}" style="text-align:left"></td>
      <td><input data-cls-f="${c.id}:schoolDuty" value="${esc(c.schoolDuty||"")}"></td>
      <td><input data-cls-f="${c.id}:gradeDuty" value="${esc(c.gradeDuty||"")}"></td>
      <td><input data-cls-f="${c.id}:clubName" value="${esc(c.clubName||"")}"></td>
     </tr>`).join("")}
    </tbody>
   </table></div>
  </div>`;
 }else if(mode==="trips"){
  pane=`<div class="grid2">
   <div class="card">
    <h3 style="margin-top:0">Ⅳ-4. 현장체험학습 운영 계획</h3>
    <div class="inline-row" style="margin-bottom:8px">
     <input id="ftDate" type="date" style="width:140px">
     <input id="ftPlace" placeholder="장소" style="width:140px">
     <input id="ftTheme" placeholder="학습주제" style="flex:1">
     <input id="ftHours" placeholder="시수(예:6시간)" style="width:100px">
     <button type="button" class="btn sm" id="addFtBtn">추가</button>
    </div>
    <div class="tbl-wrap"><table>
     <thead><tr><th>날짜</th><th>장소</th><th>학습주제</th><th>시수</th><th>이동</th><th>삭제</th></tr></thead>
     <tbody>
      ${(doc.fieldTrips||[]).map((f,i)=>`<tr><td>${esc(f.date)}</td><td>${esc(f.place)}</td><td class="left">${esc(f.theme)}</td>
       <td>${esc(f.hours)}</td><td>${esc(f.transport||"전세버스")}</td>
       <td><button type="button" class="btn sm sub" data-del-ft="${i}">삭제</button></td></tr>`).join("")||'<tr><td colspan="6">없음</td></tr>'}
     </tbody>
    </table></div>
   </div>

   <div class="card">
    <h3 style="margin-top:0">Ⅴ. 역량기반 과정중심 평가 계획</h3>
    <div class="inline-row" style="margin-bottom:8px">
     <select id="evSubj" style="width:100px">${gd.subjects.filter(s=>s.name!=="창체").map(s=>`<option>${esc(s.name)}</option>`).join("")}</select>
     <select id="evSem" style="width:85px"><option>1학기</option><option>2학기</option></select>
     <input id="evStd" placeholder="핵심 성취기준·평가내용" style="flex:1">
     <input id="evMethod" placeholder="평가방법" style="width:110px">
     <button type="button" class="btn sm" id="addEvalPlanBtn">추가</button>
    </div>
    <div class="tbl-wrap"><table>
     <thead><tr><th>교과</th><th>학기</th><th>성취기준·평가요소</th><th>방법</th><th>시기</th><th>삭제</th></tr></thead>
     <tbody>
      ${(doc.evaluations||[]).map((e,i)=>`<tr><td><b>${esc(e.subject)}</b></td><td>${esc(e.sem)}</td>
       <td class="left">${esc(e.standard)}</td><td>${esc(e.method)}</td><td>${esc(e.timing||"수시")}</td>
       <td><button type="button" class="btn sm sub" data-del-evplan="${i}">삭제</button></td></tr>`).join("")||'<tr><td colspan="6">없음</td></tr>'}
     </tbody>
    </table></div>
   </div>
  </div>`;
 }else{
  pane=`<div class="preview-sheet" style="border:1px solid var(--line);border-radius:12px;max-height:620px;overflow:auto">${docCurriculum5ChHtml(g)}</div>`;
 }

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">8.</span> ${g}학년 교육과정 편성·운영 계획 (Ⅰ~Ⅴ장 자동 제작)</h2>
   <p class="hint">실제 초등학교 학년교육과정(Ⅰ.기저 · Ⅱ.경영 · Ⅲ.편제/시수 · Ⅳ.운영/창체/안전/범교과 · Ⅴ.과정중심평가)을 원클릭으로 조립·출력합니다. <span class="pill ${ev.statusClass}">${ev.statusText}</span></p>
  </div>
  <div class="page-tools">${exportBarHtml("curriculum")}</div>
 </div>
 <div class="subtabs">
  <button type="button" class="${mode==="overview"?"on":""}" data-subtab="curriculum:overview">Ⅰ~Ⅱ장 기저·목표·경영조직</button>
  <button type="button" class="${mode==="trips"?"on":""}" data-subtab="curriculum:trips">Ⅳ~Ⅴ장 현장체험·과정중심평가</button>
  <button type="button" class="${mode==="full"?"on":""}" data-subtab="curriculum:full">완성 문서(Ⅰ~Ⅴ장) 전체 미리보기</button>
 </div>
 ${pane}`;
}

/* ---------- 탭 8: 원클릭 내보내기 센터(HWPX·XLSX·PDF) & 나이스 대조 ---------- */
function renderExportTab(){
 const cls=curClass(), sem=curSem(), cs=curClassSem(cls,sem);
 return `<div class="page-head">
  <div>
   <h2><span class="step-no">9.</span> 원클릭 문서 내보내기 (HWPX · 엑셀 · PDF) & 나이스 대조</h2>
   <p class="hint">모든 학교·학년 교육과정 문서를 한글(HWPX), 엑셀(XLSX), PDF(인쇄) 3가지 형식으로 한 번에 내보낼 수 있습니다.</p>
  </div>
  <div class="page-tools">
   <button type="button" class="btn good" id="exportAllXlsxBtn">전교 통합 엑셀(.xlsx) 한 방에 받기</button>
   <button type="button" class="btn navy" data-exp-hwpx="curriculum">${curGradeStr()}학년 교육과정(Ⅰ~Ⅴ) HWPX</button>
  </div>
 </div>

 <div class="tbl-wrap"><table>
  <thead><tr><th>분류</th><th>문서명</th><th>미리보기</th><th>한글 (HWPX)</th><th>엑셀 (XLSX)</th><th>PDF / 인쇄</th></tr></thead>
  <tbody>
   ${DOC_CATALOG.map(d=>`<tr>
    <td><span class="pill info">${esc(d.group)}</span></td>
    <td class="left"><b>${esc(d.label)}</b></td>
    <td><button type="button" class="btn sm sub" data-preview="${d.id}">미리보기</button></td>
    <td><button type="button" class="btn sm hwpx" data-exp-hwpx="${d.id}">HWPX 받기</button></td>
    <td><button type="button" class="btn sm xlsx" data-exp-xlsx="${d.id}">엑셀 받기</button></td>
    <td><button type="button" class="btn sm pdf" data-exp-pdf="${d.id}">PDF/인쇄</button></td>
   </tr>`).join("")}
  </tbody>
 </table></div>

 <div class="grid2" style="margin-top:18px">
  <div class="card">
   <h3 style="margin-top:0">학교 제출 양식 HWPX 틀 자동 채우기</h3>
   <p class="small">학교 고유 HWPX 양식에 <code>{{학교명}}</code>, <code>{{학년}}</code>, <code>{{안전총시수}}</code> 등을 넣어두고 올리면 자동으로 치환해 내려받습니다.</p>
   <div style="margin:8px 0;line-height:1.8">${HWPX_PLACEHOLDERS.map(k=>`<span class="tag">{{${k}}}</span>`).join("")}</div>
   <button type="button" class="btn navy" id="fillHwpxBtn">학교 틀 HWPX 선택해 채우기</button>
   <input type="file" id="fillHwpxInput" accept=".hwpx" style="display:none">
  </div>

  <div class="card">
   <h3 style="margin-top:0">제출물 체크리스트</h3>
   <div class="tbl-wrap"><table>
    <thead><tr><th>제출 문서</th><th>마감일</th><th>상태</th></tr></thead>
    <tbody>
     ${(S.submissions||[]).map((s,i)=>`<tr>
      <td class="left">${esc(s.name)}</td>
      <td><input data-sub-due="${i}" type="date" value="${esc(s.due||"")}"></td>
      <td><select data-sub-st="${i}">${["미작성","작성중","완료","제출함"].map(o=>`<option ${o===s.status?"selected":""}>${o}</option>`).join("")}</select></td>
     </tr>`).join("")}
    </tbody>
   </table></div>
  </div>
 </div>

 <div class="card" style="margin-top:18px">
  <h3 style="margin-top:0">나이스(NEIS) 학급시간표 대조 (${classLabel(cls)} · ${sem}학기)</h3>
  <p class="small">나이스 학급시간표를 복사해 붙여넣고 대조하면 현재 기초시간표와 다른 칸만 정확히 찾아냅니다.</p>
  <textarea id="neisText" placeholder="국어 수학 사회 과학 국어&#10;수학 국어 영어 체육 수학">${esc(cs.neisText||"")}</textarea>
  <div style="margin-top:8px"><button type="button" class="btn" id="compareNeisBtn">기초시간표와 대조하기</button></div>
  ${neisDiffs.length?`<div class="tbl-wrap" style="margin-top:10px"><table>
   <thead><tr><th>확인</th><th>요일·교시</th><th>프로그램 기초시간표</th><th>나이스 시간표</th></tr></thead>
   <tbody>
    ${neisDiffs.map((d,i)=>`<tr>
     <td><input type="checkbox" data-neis-ok="${i}" ${cs.neisApproved&&cs.neisApproved[i]?"checked":""}></td>
     <td><b>${DAYS[d.day]}요일 ${d.period+1}교시</b></td><td>${esc(d.mine||"(빈칸)")}</td><td class="bad">${esc(d.theirs||"(빈칸)")}</td>
    </tr>`).join("")}
   </tbody>
  </table></div>`:(cs.neisText?`<p class="good" style="margin-top:8px">✔ 대조 완료 — 차이가 있는 칸이 없습니다 (대조 버튼을 눌러 최신화하세요).</p>`:"")}
 </div>`;
}

/* ---------- 모달 (문서 미리보기 / 개별 차시 안전·범교과 태그 수동 편집) ---------- */
function renderModal(){
 if(!modalState)return "";
 if(modalState.type==="preview"){
  return `<div class="modal-bg" id="modalBg"><div class="modal-box">
   <div class="modal-head">
    <h3>문서 미리보기 — ${esc(modalState.label)}</h3>
    <div class="exp-row">
     <button type="button" class="btn sm hwpx" data-exp-hwpx="${modalState.kind}">HWPX 저장</button>
     <button type="button" class="btn sm xlsx" data-exp-xlsx="${modalState.kind}">엑셀 저장</button>
     <button type="button" class="btn sm pdf" data-exp-pdf="${modalState.kind}">PDF / 인쇄</button>
     <button type="button" class="btn sm sub" id="closeModalBtn">닫기</button>
    </div>
   </div>
   <div class="modal-body"><div class="preview-sheet">${modalState.html}</div></div>
  </div></div>`;
 }
 if(modalState.type==="tags"){
  const cls=curClass(), gd=curGradeObj(), sem=curSem(), cs=curClassSem(cls,sem);
  const p=(cs.progress||[]).find(x=>x.id===modalState.progId);
  if(!p)return "";
  return `<div class="modal-bg" id="modalBg"><div class="modal-box" style="max-width:640px">
   <div class="modal-head">
    <h3>안전·범교과 태그 편집 — ${esc(p.subject)} ${p.seq}차시</h3>
    <button type="button" class="btn sm sub" id="closeModalBtn">완료</button>
   </div>
   <div class="modal-body">
    <p><b>학습내용:</b> ${esc(p.title||"(미입력)")}</p>
    <label>학교안전교육 7대 표준안 영역 지정</label>
    <select id="modalSafetyDom">
     <option value="">지정 안 함</option>
     ${SAFETY_7_DOMAINS.map(d=>`<option value="${d.id}" ${p.safetyId===d.id?"selected":""}>${esc(d.name)}</option>`).join("")}
    </select>
    <label>안전 중분류 (선택)</label>
    <input id="modalSafetySub" value="${esc(p.safetySub||"")}" placeholder="예: 보행자 안전, 화재 안전 등">
    <label style="margin-top:14px">범교과·법정의무교육 주제 체크 (복수 선택 가능)</label>
    <div class="grid2" style="margin-top:6px">
     ${(gd.topics||[]).map(t=>`<label style="display:flex;align-items:center;gap:8px;margin:2px 0;font-weight:600;cursor:pointer">
      <input type="checkbox" data-modal-topic="${esc(t.name)}" ${(p.tags||[]).includes(t.name)?"checked":""}> ${esc(t.name)}
     </label>`).join("")}
    </div>
   </div>
  </div></div>`;
 }
 return "";
}
