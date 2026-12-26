/* ---------- 5단계: 교과 진도 · 창체(3영역) · 안전(51차시) · 범교과 · 프로젝트 ---------- */
function renderOperationTab(){
 const cls=curClass(), gd=curGradeObj(), sem=curSem(), cs=curClassSem(cls,sem);
 const mode=subTab.operation||"progress";
 const safety=getSafetySummary(cls), topics=getTopicSummary(cls);
 const lackTopics=topics.filter(t=>t.lack>0);
 const cr=gd.creative;
 const crSubj=gd.subjects.find(s=>s.name==="창체");
 const target1=crSubj?+crSubj.plan1||0:0, target2=crSubj?+crSubj.plan2||0:0, targetAll=target1+target2;
 const s1=cr.domains.reduce((a,d)=>a+(+d.sem1||0),0), s2=cr.domains.reduce((a,d)=>a+(+d.sem2||0),0), sAll=s1+s2;

 let body="";
 if(mode==="progress"){
  if(!gd.subjects.some(s=>s.name===progSubject)&&gd.subjects.length)progSubject=gd.subjects[0].name;
  const subjObj=gd.subjects.find(s=>s.name===progSubject);
  const rows=(cs.progress||[]).filter(p=>p.subject===progSubject).sort((a,b)=>a.seq-b.seq);
  body=`<div class="card-title">
    <div class="inline-row">
     <h3 style="margin:0">${classLabel(cls)} (${sem}학기) 교과·창체 진도표</h3>
     <select id="progSubjSel" style="width:175px;min-height:34px">
      ${gd.subjects.map(s=>`<option value="${esc(s.name)}" ${s.name===progSubject?"selected":""}>${esc(s.name)} (${sem===1?s.plan1:s.plan2}차시)</option>`).join("")}
     </select>
     <span class="small">출판사: <b>${esc(subjObj?subjObj.publisher||"미선택":"")}</b></span>
    </div>
    ${exportBarHtml("progress")}
   </div>
   <div class="tbl-wrap" style="max-height:460px;overflow:auto"><table>
    <thead><tr><th style="width:62px">차시</th><th style="width:105px">수업일</th><th style="width:90px">단원</th><th>학습 내용</th><th style="width:260px">안전(7대) · 범교과 태그</th></tr></thead>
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
     }).join("")||'<tr><td colspan="5">배정된 차시가 없습니다.</td></tr>'}
    </tbody>
   </table></div>`;
 }else if(mode==="creative"){
  const match=(sAll===targetAll);
  body=`<div class="notice ${match?"ok":"warn"}">
    ${match?`✔ 창체 3영역 합계(${sAll}시간)가 ${gd.grade}학년 창체 배당 시수(${targetAll}시간)와 일치합니다.`
     :`⚠ 창체 3영역 합계(${sAll}시간) ≠ 창체 배당 시수(${targetAll}시간: 1학기 ${target1} / 2학기 ${target2})`}
   </div>
   <div class="card-title"><h3>창의적 체험활동 3영역 배당</h3>${exportBarHtml("creative")}</div>
   <div class="tbl-wrap"><table>
    <thead><tr><th>영역</th><th>1학기 시수</th><th>2학기 시수</th><th>연간 총계</th><th>주요 활동 내용</th></tr></thead>
    <tbody>
     ${cr.domains.map((d,idx)=>`<tr>
      <td><b>${esc(d.name)}</b></td>
      <td><input data-cr-dom="${idx}:sem1" type="number" min="0" value="${d.sem1}"></td>
      <td><input data-cr-dom="${idx}:sem2" type="number" min="0" value="${d.sem2}"></td>
      <td><b>${(+d.sem1||0)+(+d.sem2||0)}시간</b></td>
      <td class="left"><input data-cr-dom="${idx}:detail" value="${esc(d.detail||"")}" style="text-align:left"></td>
     </tr>`).join("")}
     <tr class="sum-row"><td>합계 (목표 ${target1}/${target2}/${targetAll})</td><td>${s1}</td><td>${s2}</td><td>${sAll}시간</td><td>-</td></tr>
    </tbody>
   </table></div>
   <div class="card" style="margin-top:14px">
    <h3 style="margin-top:0">창체 연간 운영 계획 (예시 칩 클릭으로 간편 추가)</h3>
    <div style="margin-bottom:8px">
     ${CREATIVE_DOMAINS.map(cd=>`<div style="margin-bottom:4px"><b class="small">${cd.name}:</b>
      ${cd.samples.map(sm=>`<button type="button" class="btn sm sub" style="margin:2px" data-cr-sample="${cd.id}|${esc(sm)}">+ ${esc(sm)}</button>`).join("")}
     </div>`).join("")}
    </div>
    <div class="inline-row" style="margin-bottom:8px">
     <select id="crSem" style="width:90px"><option value="1">1학기</option><option value="2">2학기</option></select>
     <input id="crMonth" placeholder="월(4월)" style="width:85px">
     <select id="crDom" style="width:135px">${CREATIVE_DOMAINS.map(d=>`<option value="${d.id}">${d.name}</option>`).join("")}</select>
     <input id="crTitle" placeholder="세부 활동명" style="flex:1;min-width:150px">
     <input id="crHours" type="number" min="1" max="40" value="2" style="width:75px">
     <input id="crNote" placeholder="비고" style="width:100px">
     <button type="button" class="btn sm" id="addCrActBtn">추가</button>
    </div>
    <div class="tbl-wrap"><table>
     <thead><tr><th>학기</th><th>월</th><th>영역</th><th>활동 내용</th><th>시수</th><th>비고</th><th>삭제</th></tr></thead>
     <tbody>
      ${(cr.activities||[]).map((a,idx)=>{
       const dObj=CREATIVE_DOMAINS.find(x=>x.id===a.domain);
       return `<tr><td>${a.sem}학기</td><td>${esc(a.month)}</td><td>${esc(dObj?dObj.name:a.domain)}</td>
        <td class="left">${esc(a.title)}</td><td><b>${a.hours}</b></td><td>${esc(a.note||"")}</td>
        <td><button type="button" class="btn sm sub" data-del-cract="${idx}">삭제</button></td></tr>`;
      }).join("")||'<tr><td colspan="7">활동을 추가하세요.</td></tr>'}
     </tbody>
    </table></div>
   </div>`;
 }else if(mode==="safety"){
  body=`<div class="grid4" style="margin-bottom:14px">
    <div class="kpi ${safety.totalActual>=51?"ok":"err"}"><div class="kpi-label">연간 안전교육 총 배정</div><div class="kpi-val">${safety.totalActual} / 51차시</div><div class="kpi-sub">1학기 ${safety.rows.reduce((a,r)=>a+r.sem1,0)} · 2학기 ${safety.rows.reduce((a,r)=>a+r.sem2,0)}</div></div>
    <div class="kpi ${safety.rows.every(r=>r.actual>=r.minAllowed)?"ok":"err"}"><div class="kpi-label">7대 영역 허용(±20%)</div><div class="kpi-val">${safety.rows.filter(r=>r.actual>=r.minAllowed).length} / 7영역</div><div class="kpi-sub">최소 기준 충족</div></div>
    <div class="kpi ${safety.rows.every(r=>r.semSpreadOk)?"ok":"warn"}"><div class="kpi-label">1·2학기 분산 실시</div><div class="kpi-val">${safety.rows.filter(r=>r.semSpreadOk).length} / 7영역</div><div class="kpi-sub">학기별 분산 여부</div></div>
    <div class="kpi ${safety.drillsOk?"ok":"err"}"><div class="kpi-label">재난대비훈련(2종↑)</div><div class="kpi-val">${safety.drills.length} / 2종</div><div class="kpi-sub">${safety.drillsOk?"충족":"추가 필요"}</div></div>
   </div>
   <div class="card" style="margin-bottom:14px">
    <div class="flex-between">
     <button type="button" class="btn" id="autoAssignSafety">안전 51차시 부족분 자동 배정</button>
     ${exportBarHtml("safety")}
    </div>
   </div>
   <div class="tbl-wrap"><table>
    <thead><tr><th>7대 안전 영역</th><th>기준</th><th>허용(±20%)</th><th>1학기</th><th>2학기</th><th>연간</th><th>분산</th><th>상태</th></tr></thead>
    <tbody>
     ${safety.rows.map(r=>`<tr><td class="left"><b>${esc(r.name)}</b></td><td>${r.req}</td><td>${r.minAllowed}~${r.maxAllowed}</td><td>${r.sem1}</td><td>${r.sem2}</td><td><b>${r.actual}</b></td>
      <td><span class="pill ${r.semSpreadOk?"ok":"warn"}">${r.semSpreadOk?"충족":"확인"}</span></td>
      <td><span class="pill ${r.ok?"ok":r.actual>=r.minAllowed?"warn":"err"}">${r.ok?"충족":r.actual>=r.minAllowed?"확인":"부족"}</span></td></tr>`).join("")}
     <tr class="sum-row"><td>합계</td><td>51</td><td>51↑</td><td>${safety.rows.reduce((a,r)=>a+r.sem1,0)}</td><td>${safety.rows.reduce((a,r)=>a+r.sem2,0)}</td><td>${safety.totalActual}</td><td>-</td><td>${safety.totalOk?"충족":"확인"}</td></tr>
    </tbody>
   </table></div>
   <div class="card" style="margin-top:14px">
    <h3 style="margin-top:0">재난대비훈련 (매 학년도 2종 이상 필수)</h3>
    <div class="inline-row" style="margin-bottom:8px">
     <input id="newDrill" placeholder="예: 태풍·풍수해 대피 훈련 (9월)" style="flex:1">
     <button type="button" class="btn sm" id="addDrillBtn">훈련 추가</button>
    </div>
    <div class="inline-row">${safety.drills.map((d,i)=>`<span class="tag safety">${esc(d)} <button type="button" data-del-drill="${i}">×</button></span>`).join("")||'<span class="small">없음</span>'}</div>
   </div>`;
 }else{
  const proj=gd.projects.find(p=>p.id===curProjectId)||gd.projects[0]||null;
  const allSemP=[...(curClassSem(cls,1).progress||[]),...(curClassSem(cls,2).progress||[])];
  body=`<div class="card" style="margin-bottom:14px">
    <div class="flex-between">
     <div class="inline-row">
      <button type="button" class="btn" id="autoAssignTopicsBtn">범교과 부족 시수 자동 배정</button>
      <button type="button" class="btn sub" id="loadAllPresetsBtn">표준 15종 주제 탑재</button>
     </div>
     ${exportBarHtml("topics")}
    </div>
   </div>
   <div class="tbl-wrap"><table>
    <thead><tr><th>구분</th><th>범교과·의무교육 주제</th><th>요구</th><th>1학기</th><th>2학기</th><th>연간</th><th>상태</th><th>찾는 낱말</th><th>삭제</th></tr></thead>
    <tbody>
     ${topics.map((t,idx)=>`<tr><td><span class="pill info">${esc(t.cat||"범교과")}</span></td><td class="left"><b>${esc(t.name)}</b></td>
      <td><input data-topic-req="${idx}" type="number" min="0" value="${t.req}"></td><td>${t.sem1}</td><td>${t.sem2}</td><td><b>${t.actual}</b></td>
      <td><span class="pill ${t.lack===0?"ok":"err"}">${t.lack===0?"충족":t.lack+"부족"}</span></td>
      <td class="left"><input data-topic-kw="${idx}" value="${esc(t.kw||"")}" style="text-align:left"></td>
      <td><button type="button" class="btn sm sub" data-del-topic="${idx}">삭제</button></td></tr>`).join("")}
    </tbody>
   </table></div>
   <div class="inline-row" style="margin:10px 0 18px">
    <input id="newTopicName" placeholder="새 주제명" style="width:190px">
    <select id="newTopicCat" style="width:125px"><option>10대 범교과</option><option>법정의무</option><option>필수권장</option><option>학교특색</option></select>
    <input id="newTopicReq" type="number" min="1" value="2" style="width:75px">
    <input id="newTopicKw" placeholder="찾는 낱말(쉼표 구분)" style="flex:1">
    <button type="button" class="btn sm" id="addTopicBtn">주제 추가</button>
   </div>
   <div class="card">
    <div class="card-title"><h3>교육과정 재구성 · 프로젝트 학습</h3>${exportBarHtml("projects")}</div>
    <div class="inline-row" style="margin-bottom:8px">
     <input id="newProjTitle" placeholder="새 프로젝트 주제" style="flex:1;min-width:180px">
     <select id="newProjTarget" style="width:100px"><option value="30">30차시</option><option value="60">60차시</option><option value="16">16차시</option></select>
     <input id="newProjComp" placeholder="핵심역량" style="width:140px">
     <button type="button" class="btn sm" id="addProjBtn">추가</button>
    </div>
    ${gd.projects.length?`<div class="inline-row" style="margin-bottom:8px">
     <select id="selProjId" style="width:340px">${gd.projects.map(p=>`<option value="${p.id}" ${proj&&p.id===proj.id?"selected":""}>${esc(p.title)} (${p.ids.length}/${p.target}차시)</option>`).join("")}</select>
     <input id="projKwInp" placeholder="추천 낱말(예: 환경, 안전)" style="width:180px">
     <button type="button" class="btn sm navy" id="projAutoPickBtn">차시 자동 묶기</button>
     ${proj?`<button type="button" class="btn sm danger" id="delProjBtn">삭제</button>`:""}
    </div>`:""}
    ${proj?`<div class="log" style="max-height:160px">${proj.ids.map(id=>{const p=allSemP.find(x=>x.id===id);return p?`<div class="flex-between" style="padding:3px 0;border-bottom:1px solid var(--line)"><span><b>${esc(p.subject)} ${p.seq}차시</b> — ${esc(p.title)}</span><button type="button" class="btn sm sub" data-proj-rem="${id}">빼기</button></div>`:"";}).join("")||"묶인 차시 없음"}</div>`:""}
   </div>`;
 }

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">6단계.</span> ${gd.grade}학년 교과 진도 · 창체(3영역) · 안전(51) · 범교과 · 프로젝트</h2>
   <p class="hint">5단계 연간시간표에서 확정된 날짜·시수를 바탕으로 Ⅳ장 진도표, 창의적 체험활동, 안전교육 7대 표준안, 범교과·프로젝트를 편성합니다.</p>
  </div>
  <div class="page-tools">
   <button type="button" class="btn navy" id="redistributeCurrBtn">✨ 교육과정 내용에 어울리게 재분배</button>
  </div>
 </div>
 <div class="subtabs">
  <button type="button" class="${mode==="progress"?"on":""}" data-subtab="operation:progress">1. 교과·창체 진도표</button>
  <button type="button" class="${mode==="creative"?"on":""}" data-subtab="operation:creative">2. 창체 3영역 (${sAll}/${targetAll})</button>
  <button type="button" class="${mode==="safety"?"on":""}" data-subtab="operation:safety">3. 안전교육 7대 (${safety.totalActual}/51)</button>
  <button type="button" class="${mode==="topics"?"on":""}" data-subtab="operation:topics">4. 범교과 (${topics.length-lackTopics.length}/${topics.length}) · 프로젝트</button>
 </div>
 ${body}
 ${stepFooterHtml(5)}`;
}

/* ---------- 7단계 AI 문장 생성 보조 박스 헬퍼 ---------- */
function aiSentenceBoxHtml(kind,targetKey,placeholder,btnLabel="AI 문장 생성"){
 const chips=AI_KEYWORD_PRESETS[kind]||[];
 const inpId=`aiKw_${kind}_${targetKey}`;
 return `<div style="background:#f6f9fe;border:1px solid #cddaf0;border-radius:9px;padding:8px 10px;margin:6px 0 10px">
  <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-bottom:6px">
   <span class="small" style="font-weight:800;color:var(--navy)">추천단어:</span>
   ${chips.map(w=>`<button type="button" class="btn sm sub" style="min-height:24px;padding:1px 8px;font-size:12px" data-ai-chip="${inpId}|${esc(w)}">${esc(w)}</button>`).join("")}
  </div>
  <div class="inline-row" style="gap:6px">
   <input id="${inpId}" placeholder="${esc(placeholder)}" style="flex:1;min-width:150px;min-height:32px;padding:4px 9px;font-size:13px">
   <button type="button" class="btn sm navy" data-ai-gen="${kind}|${targetKey}|${inpId}" ${geminiBusy?"disabled":""}>${geminiBusy?"생성 중…":btnLabel}</button>
  </div>
 </div>`;
}

/* ---------- 7단계: 학년 경영(Ⅰ~Ⅱ장) · 역량기반 과정중심 평가(Ⅴ장) ---------- */
function renderManageTab(){
 const g=curGradeStr(), gd=curGradeObj(), doc=gd.curriculumDoc, gClasses=classesOfGrade(g);
 const apiConnected=!!geminiKey();
 return `<div class="page-head">
  <div>
   <h2><span class="step-no">7단계.</span> ${g}학년 경영(Ⅰ~Ⅱ장) · 역량기반 과정중심 평가(Ⅴ장)</h2>
   <p class="hint">추천단어를 누르거나 키워드를 입력해 <b>AI 문장 생성</b>을 누르면, 실제 학년교육과정 샘플 길이(1문장)에 맞춰 바로 문장을 채워줍니다.</p>
  </div>
  <div class="page-tools">
   <button type="button" class="btn sm ${apiConnected?"good":"sub"}" id="openApiModalBtn">${apiConnected?"✔ Gemini API 연결됨":"⚙ Gemini API 설정"}</button>
   <button type="button" class="btn sub sm" data-preview="curriculum">Ⅰ~Ⅴ장 완성 미리보기</button>
  </div>
 </div>

 ${!apiConnected?`<div class="notice info" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
  <span>💡 <b>AI 문장 생성</b>을 쓰려면 먼저 Gemini API 키를 연결해 주세요. (키가 없어도 모든 항목을 직접 입력할 수 있습니다.)</span>
  <button type="button" class="btn sm navy" data-open-api>API 키 연결하기</button>
 </div>`:""}

 <div class="grid2">
  <div class="card">
   <h3 style="margin-top:0">Ⅰ-2. 학년 실태 분석</h3>
   ${(doc.analysis||[]).map((a,i)=>`<div style="background:#fff;border:1px solid var(--line);border-radius:9px;padding:10px;margin-bottom:8px">
    <div class="flex-between"><b>${esc(a.cat)}</b><button type="button" class="btn sm sub" data-del-ana="${i}">삭제</button></div>
    ${aiSentenceBoxHtml("analysis",String(i),"키워드 입력 (예: 기초학력, 협력 활동)","실태·시사점 생성")}
    <label>실태</label><input data-ana="${i}:status" value="${esc(a.status)}">
    <label>시사점 및 교육과정 반영</label><input data-ana="${i}:implication" value="${esc(a.implication)}">
   </div>`).join("")}
   <div class="inline-row">
    <input id="newAnaCat" placeholder="구분(교사 실태)" style="width:120px">
    <input id="newAnaSt" placeholder="실태 요약" style="flex:1">
    <button type="button" class="btn sm" id="addAnaBtn">항목 추가</button>
   </div>
  </div>

  <div class="card">
   <h3 style="margin-top:0">Ⅱ-1~3. 학년 교육목표(가~라) · 경영 슬로건 · 중점 · 특색</h3>
   <div class="grid3" style="margin-bottom:8px">
    <div style="grid-column:span 1"><label style="margin-top:0">학년 경영 슬로건</label><input id="gradeSloganInp" value="${esc(doc.slogan||"")}" placeholder="예: 소통으로 공감하고 협력으로 문제를 해결하는 행복한 학년"></div>
    <div><label style="margin-top:0">남학생 수 (명)</label><input id="boyCountInp" type="number" min="0" value="${doc.boyCount||0}"></div>
    <div><label style="margin-top:0">여학생 수 (명)</label><input id="girlCountInp" type="number" min="0" value="${doc.girlCount||0}"></div>
   </div>
   ${[0,1,2,3].map(i=>`<div style="background:#fff;border:1px solid var(--line);border-radius:9px;padding:9px 10px;margin-bottom:8px">
    <label style="margin-top:0">학년 교육목표 ${["가","나","다","라"][i]}.</label>
    ${aiSentenceBoxHtml("goal",String(i),"키워드 입력 (예: 자존감, 자기주도, 문제해결)","목표 문장 생성")}
    <input data-goal="${i}" value="${esc((doc.goals||[])[i]||"")}">
   </div>`).join("")}

   <div style="background:#fff;border:1px solid var(--line);border-radius:9px;padding:9px 10px;margin-bottom:10px">
    <label style="margin-top:0">학년 교육 특색 (⊙)</label>
    ${aiSentenceBoxHtml("special","main","키워드 입력 (예: 생태, 안전, 협력 프로젝트)","학년특색 생성")}
    <input id="specialFeatureInp" value="${esc(doc.specialFeature||"")}">
   </div>

   <h3>학년 경영 중점</h3>
   ${(doc.priorities||[]).map((p,i)=>`<div style="background:#fff;border:1px solid var(--line);border-radius:9px;padding:9px 10px;margin-bottom:8px">
    ${aiSentenceBoxHtml("priority",String(i),"키워드 입력 (예: 개념기반 탐구, 배움공책)","중점·실천 생성")}
    <div class="inline-row" style="gap:6px">
     <input data-prio="${i}:area" value="${esc(p.area)}" style="width:105px" placeholder="영역">
     <input data-prio="${i}:focus" value="${esc(p.focus)}" style="flex:1" placeholder="경영 중점">
     <input data-prio="${i}:action" value="${esc(p.action)}" style="flex:1" placeholder="실천 내용">
    </div>
   </div>`).join("")}
  </div>
 </div>

 <div class="card" style="margin-top:16px">
  <h3 style="margin-top:0">Ⅱ-4. ${g}학년 학급 경영 조직표</h3>
  ${aiSentenceBoxHtml("classFeature","batch","학급 특색 키워드 (예: 배려, 질문, 자치) — 선택 반에 생성","1반 특색 생성")}
  <div class="tbl-wrap"><table>
   <thead><tr><th>반</th><th>담임</th><th>연구교과</th><th>학급 특색</th><th>학교업무</th><th>학년업무</th><th>동아리</th><th>AI</th></tr></thead>
   <tbody>
    ${gClasses.map(c=>`<tr>
     <td><b>${c.grade}-${c.classNo}</b></td>
     <td><input data-cls-f="${c.id}:teacher" value="${esc(c.teacher||"")}"></td>
     <td><input data-cls-f="${c.id}:researchSubject" value="${esc(c.researchSubject||"")}"></td>
     <td><input data-cls-f="${c.id}:classFeature" value="${esc(c.classFeature||"")}" style="text-align:left"></td>
     <td><input data-cls-f="${c.id}:schoolDuty" value="${esc(c.schoolDuty||"")}"></td>
     <td><input data-cls-f="${c.id}:gradeDuty" value="${esc(c.gradeDuty||"")}"></td>
     <td><input data-cls-f="${c.id}:clubName" value="${esc(c.clubName||"")}"></td>
     <td><button type="button" class="btn sm navy" data-ai-gen="classFeature|${c.id}|aiKw_classFeature_batch" title="위 키워드로 이 반 학급 특색 생성" ${geminiBusy?"disabled":""}>생성</button></td>
    </tr>`).join("")}
   </tbody>
  </table></div>
 </div>

 <div class="card" style="margin-top:16px;border:2px solid var(--navy);background:#fbfcfe">
  <div class="card-title">
   <h3 style="margin:0">Ⅴ. 원클릭 영역별 과정중심 수행평가 빌더 (초등 과정중심평가 지침 · 학교알리미 공시 표준)</h3>
   <div class="inline-row">
    <span class="pill ok">2022 성취기준 원문 682개</span>
    ${exportBarHtml("assessment")}
   </div>
  </div>
  <div class="notice info" style="margin:6px 0 12px;font-weight:600;font-size:12.5px;line-height:1.55">
   <b>초등학교 과정중심평가 계획 필수반영사항 (훈령 제555호 · 2022 개정):</b><br>
   ① <b>절차·공개:</b> 학년(군)협의회 수립 → 학업성적관리위원회 심의 → 학교장 결정 → 학기 초 학생·학부모 공개 (변경 시 재심의·실시 전 재공지)<br>
   ② <b>수업–평가–피드백 일체화:</b> 정규 수업 내 수행(<b>선행평가·과제형 금지</b>), <b>수행 도중 피드백 및 수정·개선 기회</b>, <b>자기평가</b>(동료평가 반영 시 사전 공지·교사 검토)<br>
   ③ <b>채점·맞춤 조정·사후관리:</b> 점수·석차 미산출(<b>상·중·하 척도별 수행 특성</b>), <b>특수교육대상학생(IEP)·결시자·전입생</b> 처리 기준, <b>이의신청·보관·AI 활용 사전 안내</b> 자동 반영
  </div>

  ${(()=>{
   const band=bandKeyOf(g);
   const bandMap=STANDARDS_DB_2022[band]||{};
   const subjList=gd.subjects.filter(s=>s.name!=="창체").map(s=>s.name);
   if(!evalBuilder.subject||!subjList.includes(evalBuilder.subject))evalBuilder.subject=subjList[0]||"국어";
   const isAutoSubj=(evalBuilder.subject==="학교자율시간");
   const domMap=isAutoSubj?{"학교자율활동":[`[${g}자율] ${gd.autonomy.title||"학교자율시간"} 활동에 주도적으로 참여하고 산출물을 공유한다.`]}:(bandMap[evalBuilder.subject]||{});
   const domList=Object.keys(domMap);
   if(!evalBuilder.domain||!domList.includes(evalBuilder.domain))evalBuilder.domain=domList[0]||"핵심 영역";
   const stds=domMap[evalBuilder.domain]||[];
   const guide=ASSESSMENT_GUIDE_BY_SUBJECT[evalBuilder.subject]||{methods:["서술·논술형","실기","관찰평가","토의·토론","포트폴리오","자기·동료평가"],note:"정규 수업 시간 내 학생의 참여 과정과 산출물로 평가하고 구체적 피드백 제공"};

   const dbUnits=(GYEONGUN_UNITS_DB[g]&&GYEONGUN_UNITS_DB[g][evalBuilder.subject])||[];
   const progUnits=[...new Set([...(curClassSem(curClass(),1).progress||[]),...(curClassSem(curClass(),2).progress||[])]
    .filter(p=>!p.excess&&p.subject===evalBuilder.subject&&p.unit).map(p=>p.unit))];
   const allUnits=[...new Set([...dbUnits,...progUnits])];
   const months=["3월","4월","5월","6월","7월","9월","10월","11월","12월"];

   return `
   <div style="margin-bottom:10px">
    <div class="small" style="font-weight:800;margin-bottom:4px">① 교과 선택 (3~6학년 학교자율시간 포함)</div>
    <div class="inline-row" style="gap:5px">
     ${subjList.map(s=>`<button type="button" class="btn sm ${evalBuilder.subject===s?"navy":"sub"}" data-eb-subj="${esc(s)}">${esc(s)}</button>`).join("")}
    </div>
    <div class="small" style="margin-top:5px;color:var(--navy-d)"><b>[${esc(evalBuilder.subject)} 평가·피드백 유의사항]</b> ${esc(guide.note)}</div>
   </div>

   <div style="margin-bottom:10px">
    <div class="small" style="font-weight:800;margin-bottom:4px">② 평가 영역 선택 (${esc(evalBuilder.subject)} · ${domList.length}개 영역)</div>
    <div class="inline-row" style="gap:5px">
     ${domList.map(d=>`<button type="button" class="btn sm ${evalBuilder.domain===d?"":"sub"}" data-eb-dom="${esc(d)}">${esc(d)} (${(domMap[d]||[]).length})</button>`).join("")||'<span class="small">영역 정보 없음</span>'}
    </div>
   </div>

   <div style="margin-bottom:10px">
    <div class="small" style="font-weight:800;margin-bottom:4px">③ 경운초 교과서 단원 클릭 (또는 직접 입력)</div>
    <div class="inline-row" style="gap:4px;margin-bottom:6px">
     ${allUnits.map(u=>`<button type="button" class="btn sm ${evalBuilder.unit===u?"navy":"sub"}" style="min-height:28px;font-size:12.5px" data-eb-unit="${esc(u)}">${esc(u)}</button>`).join("")||'<span class="small">등록된 단원이 없습니다. 아래에 직접 입력하세요.</span>'}
    </div>
    <input id="ebUnitInp" value="${esc(evalBuilder.unit||"")}" placeholder="선택한 단원명 (직접 입력·수정 가능)" style="max-width:420px;min-height:34px">
   </div>

   <div style="margin-bottom:10px">
    <div class="small" style="font-weight:800;margin-bottom:4px">④ 2022 개정 성취기준 원문 체크 (복수 선택 가능 — 원문 그대로 반영)</div>
    <div class="log" style="max-height:200px;background:#fff;margin-top:0">
     ${stds.map((st,i)=>`<label style="display:flex;align-items:flex-start;gap:8px;margin:5px 0;font-weight:500;font-size:13.5px;cursor:pointer">
      <input type="checkbox" data-eb-std="${i}" ${evalBuilder.selectedStds.includes(st)?"checked":""} style="margin-top:2px;flex:none">
      <span>${esc(st)}</span>
     </label>`).join("")||'<div class="small">해당 영역의 성취기준 원문이 없습니다.</div>'}
    </div>
   </div>

   <div class="grid2" style="margin-bottom:10px">
    <div>
     <div class="small" style="font-weight:800;margin-bottom:4px">⑤ ${esc(evalBuilder.subject)} 권장 과정중심평가 방법 클릭 (과제형 금지)</div>
     <div class="inline-row" style="gap:4px">
      ${guide.methods.map(m=>`<button type="button" class="btn sm ${evalBuilder.methods.includes(m)?"navy":"sub"}" style="min-height:28px;font-size:12.5px" data-eb-method="${esc(m)}">${esc(m)}</button>`).join("")}
     </div>
    </div>
    <div>
     <div class="small" style="font-weight:800;margin-bottom:4px">⑥ 학기 · 평가 시기 선택 (성취수준: 1~6학년 공통 상/중/하)</div>
     <div class="inline-row" style="gap:4px;margin-bottom:5px">
      <button type="button" class="btn sm ${evalBuilder.sem==="1학기"?"navy":"sub"}" data-eb-sem="1학기">1학기</button>
      <button type="button" class="btn sm ${evalBuilder.sem==="2학기"?"navy":"sub"}" data-eb-sem="2학기">2학기</button>
      <span class="pill ok">성취수준: 상 / 중 / 하</span>
     </div>
     <div class="inline-row" style="gap:4px">
      ${months.map(mo=>`<button type="button" class="btn sm ${evalBuilder.timing===mo?"":"sub"}" style="min-height:26px;font-size:12px;padding:2px 7px" data-eb-timing="${mo}">${mo}</button>`).join("")}
     </div>
    </div>
   </div>

   <div style="background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:12px">
    <div class="flex-between" style="margin-bottom:8px">
     <b class="small" style="color:var(--navy-d)">⑦ 평가요소 및 성취수준 (상 · 중 · 하 평가기준) — 공시 표준 필수 항목</b>
     <div class="inline-row" style="gap:5px">
      <button type="button" class="btn sm sub" id="ebAutoRubricBtn">원문 기반 자동 채우기 (오프라인)</button>
      <button type="button" class="btn sm navy" id="ebAiRubricBtn" ${geminiBusy?"disabled":""}>${geminiBusy?"생성 중…":"원문 기반 AI 다듬기"}</button>
     </div>
    </div>
    <label style="margin-top:0">평가요소</label>
    <input id="ebElementInp" value="${esc(evalBuilder.element||"")}" placeholder="예: 글쓴이의 의견과 자신의 의견 비교하기" style="min-height:34px;margin-bottom:6px">
    <label style="margin-top:4px">수업·평가 방법, 연계의 주안점 (수업 활동 · 과정 중 피드백 · 자기평가 포함 — 샘플 HWPX 양식 자동 반영)</label>
    <textarea id="ebLessonLinkInp" rows="3" style="font-size:13px;margin-bottom:6px" placeholder="자동 채우기 버튼을 누르면 [수업모형, 그와 연계한 평가] · 피드백 · 자기평가 문구가 생성됩니다.">${esc(evalBuilder.lessonLink||"")}</textarea>
    <div class="grid3" style="gap:8px">
     <div><label style="margin:2px 0">상</label><input id="ebLvVery" value="${esc(evalBuilder.levels.very||"")}" placeholder="상 도달 기준" style="min-height:32px;font-size:13px"></div>
     <div><label style="margin:2px 0">중</label><input id="ebLvGood" value="${esc(evalBuilder.levels.good||"")}" placeholder="중 도달 기준" style="min-height:32px;font-size:13px"></div>
     <div><label style="margin:2px 0">하</label><input id="ebLvEffort" value="${esc(evalBuilder.levels.effort||"")}" placeholder="하 도달 기준" style="min-height:32px;font-size:13px"></div>
    </div>
    <div style="margin-top:10px;text-align:right">
     <button type="button" class="btn" id="ebAddBtn">+ 선택한 영역·단원 과정중심 수행평가 추가</button>
    </div>
   </div>`;
  })()}

  ${(()=>{
   const evs=doc.evaluations||[];
   const banRe=/숙제|가정에서\s*제작|과제형\s*수행|점수\s*부여|석차|등수|일제고사/;
   const banHits=[];
   evs.forEach(e=>{
    const blob=[e.element,e.lessonLink,e.method,e.levels?.very,e.levels?.good,e.levels?.effort].join(" ");
    const m=blob.match(banRe);
    if(m)banHits.push(`${e.subject}(${m[0]})`);
   });
   const moCnt={};
   evs.forEach(e=>{const mo=(e.timing||"수시").match(/\d+월/);if(mo)moCnt[mo[0]]=(moCnt[mo[0]]||0)+1;});
   const peakMos=Object.entries(moCnt).filter(([,c])=>c>=5).map(([m,c])=>`${m} ${c}건`);
   const allSubjs=gd.subjects.filter(s=>s.name!=="창체").map(s=>s.name);
   const regSubjs=new Set(evs.map(e=>e.subject));
   const missSubjs=allSubjs.filter(s=>!regSubjs.has(s));
   const linkOkCnt=evs.filter(e=>{
    const txt=(e.lessonLink&&e.lessonLink.trim())?e.lessonLink:(typeof buildRuleLessonLink==="function"?buildRuleLessonLink(e.subject,e.domain,e.unit,e.method,e.standard):"");
    return txt.includes("피드백")&&txt.includes("자기평가");
   }).length;

   return `<div class="eval-diag-bar">
    <div class="eval-diag-card ${banHits.length?"err":""}">
     <b>${banHits.length?"🔴 금지어·선행평가 주의":"🟢 금지어·과제형 점검"}</b>
     <span>${banHits.length?`금지 표현 ${banHits.length}건: ${esc(banHits.slice(0,3).join(", "))}`:"숙제·과제형·점수·석차 표현 0건 (안전)"}</span>
    </div>
    <div class="eval-diag-card ${peakMos.length?"warn":""}">
     <b>${peakMos.length?"🟡 월별 평가 쏠림 주의":"🟢 월별 학생 부담 균형"}</b>
     <span>${peakMos.length?`집중 월: ${esc(peakMos.join(", "))} — 분산 권장`:evs.length?"특정 월 과밀 없음 (분산 적정)":"평가를 추가하면 자동 진단됩니다"}</span>
    </div>
    <div class="eval-diag-card ${missSubjs.length?"warn":""}">
     <b>${missSubjs.length?"🟡 교과·영역 누락 확인":"🟢 전 교과 평가 등록"}</b>
     <span>${allSubjs.length-missSubjs.length}/${allSubjs.length}교과 등록${missSubjs.length?` · 미등록: ${esc(missSubjs.slice(0,4).join(", "))}${missSubjs.length>4?" 외":""}`:" 완료"}</span>
    </div>
    <div class="eval-diag-card ${evs.length&&linkOkCnt<evs.length?"warn":""}">
     <b>${evs.length&&linkOkCnt<evs.length?"🟡 피드백·자기평가 보완":"🟢 피드백·자기평가 연계"}</b>
     <span>${evs.length?`${linkOkCnt}/${evs.length}건 수업·피드백·자기평가 반영`:"자동 채우기 시 100% 필수 반영"}</span>
    </div>
   </div>`;
  })()}

  <h3 style="margin-top:6px">${g}학년 영역별 과정중심 수행평가 계획 목록 (${(doc.evaluations||[]).length}건)</h3>
  <div class="tbl-wrap"><table>
   <thead><tr><th>교과</th><th>학기</th><th>영역</th><th>단원</th><th>성취기준(2022 원문) · 평가요소</th><th>평가방법</th><th>시기</th><th>평가기준 (상·중·하)</th><th>삭제</th></tr></thead>
   <tbody>
    ${(doc.evaluations||[]).map((e,i)=>{
     const lv=e.levels||{};
     const lvHtml=[
      lv.very?`<b>상:</b> ${esc(lv.very)}`:"",
      lv.good?`<b>중:</b> ${esc(lv.good)}`:"",
      lv.effort?`<b>하:</b> ${esc(lv.effort)}`:""
     ].filter(Boolean).join("<br>");
     return `<tr>
      <td><b>${esc(e.subject)}</b></td><td>${esc(e.sem)}</td>
      <td><span class="pill info">${esc(e.domain||"핵심영역")}</span></td>
      <td class="left">${esc(e.unit||"-")}</td>
      <td class="left">${esc(e.standard)}${e.element?`<div class="small" style="margin-top:3px;color:var(--navy)">${esc(e.element)}</div>`:""}</td>
      <td>${esc(e.method)}</td><td>${esc(e.timing||"수시")}</td>
      <td class="left small" style="min-width:220px;line-height:1.4">${lvHtml||"-"}</td>
      <td><button type="button" class="btn sm sub" data-del-evplan="${i}">삭제</button></td>
     </tr>`;
    }).join("")||'<tr><td colspan="9">위에서 교과·영역·단원·성취기준을 클릭해 수행평가를 추가하세요.</td></tr>'}
   </tbody>
  </table></div>
 </div>

 ${stepFooterHtml(6)}`;
}

/* ---------- 8단계: 최종 오류점검 · 자동 개선 (미리보기 → 확인 후 반영) ---------- */
function renderCheckTab(){
 const ev=evaluateSchool();
 const curEv=ev.byGrade.find(g=>g.grade===curGradeStr())||ev.byGrade[0];
 const errCls=ev.totalErrors?"err":ev.totalWarns?"warn":"ok";
 const hasCurIssue=(curEv.errorCount+curEv.warnCount)>0;
 const hasAnyIssue=(ev.totalErrors+ev.totalWarns+ev.conflicts.length)>0;

 return `<div class="page-head">
  <div>
   <h2><span class="step-no">8단계.</span> 최종 오류점검 · 자동 개선 (검수)</h2>
   <p class="hint">1~7단계 전교(1~6학년 · ${ev.totalClasses}학급) 교육과정을 점검하고, 오류가 발견되면 <b>자동 개선안(변경 전·후)을 먼저 확인한 뒤 승인하여 반영</b>할 수 있습니다.</p>
  </div>
  <div class="page-tools">${exportBarHtml("eval")}</div>
 </div>

 <div class="card" style="margin-bottom:16px;border:2px solid ${hasAnyIssue?"var(--terra)":"var(--good)"};background:${hasAnyIssue?"#fff9f7":"#f4fbf6"}">
  <div class="flex-between" style="flex-wrap:wrap;gap:10px">
   <div>
    <h3 style="margin:0 0 4px">${hasAnyIssue?`🔧 오류·확인 사항 발견 (전교 오류 ${ev.totalErrors}건 · 확인 ${ev.totalWarns}건 · 충돌 ${ev.conflicts.length}건)`:"✔ 전교 1~6학년 교육과정 오류 0건 (완벽 충족)"}</h3>
    <div class="small">${hasAnyIssue?"자동 개선 버튼을 누르면 즉시 덮어쓰지 않고, <b>항목별 변경 전·후 비교표</b>를 먼저 보여드립니다. 확인 후 [반영]을 누를 때만 적용됩니다.":"모든 법정 시수·±20%·자율시간·창체·안전 51차시·범교과·전담 시간표가 정상입니다."}</div>
   </div>
   <div class="inline-row" style="gap:8px">
    <button type="button" class="btn ${hasCurIssue?"":"sub"}" id="autoFixGradeBtn">✨ ${curEv.grade}학년 오류 자동 개선 (확인 후 반영)</button>
    <button type="button" class="btn ${hasAnyIssue?"navy":"sub"}" id="autoFixSchoolBtn">⚡ 전교(1~6학년) 일괄 자동 개선 (확인 후 반영)</button>
   </div>
  </div>
 </div>

 <div class="grid4" style="margin-bottom:16px">
  <div class="kpi ${errCls}"><div class="kpi-label">전교 편성 오류</div><div class="kpi-val">${ev.totalErrors===0?"이상 없음":`오류 ${ev.totalErrors}건`}</div><div class="kpi-sub">이상 없는 학년 ${ev.cleanGrades}/6 · 확인 ${ev.totalWarns}건</div></div>
  <div class="kpi ${ev.conflicts.length?"err":"ok"}"><div class="kpi-label">전담·특별실 충돌</div><div class="kpi-val">${ev.conflicts.length}건</div><div class="kpi-sub">전담 ${S.teachers.length}명 · 특별실 ${S.rooms.length}곳</div></div>
  <div class="kpi ${ev.byGrade.every(g=>g.safety.totalOk)?"ok":"warn"}"><div class="kpi-label">안전 51차시 충족</div><div class="kpi-val">${ev.byGrade.filter(g=>g.safety.totalOk).length} / 6학년</div><div class="kpi-sub">7대 표준안 + 재난훈련 2종</div></div>
  <div class="kpi"><div class="kpi-label">선택 학년 (${curEv.grade}학년)</div><div class="kpi-val">${curEv.planSum}시간 <span class="pill ${curEv.statusClass}">${curEv.statusText}</span></div><div class="kpi-sub">${curEv.classCount}학급 · 안전 ${curEv.safety.totalActual}/51</div></div>
 </div>

 ${ev.conflicts.length?`<div class="notice">⚠ 전교 전담·특별실 충돌 ${ev.conflicts.length}건: ${esc(ev.conflicts.slice(0,5).join(" / "))}</div>`
  :`<div class="notice ok">✔ 전교 전담교사·특별실 시간표 충돌이 0건입니다.</div>`}

 <h3>전교 1~6학년 최종 점검표 (학년 클릭 시 아래 상세 점검 표시)</h3>
 <div class="tbl-wrap" style="margin-bottom:16px"><table>
  <thead><tr><th>학년</th><th>학급</th><th>연간시수</th><th>2022시수</th><th>자율시간</th><th>창체3영역</th><th>안전(51)</th><th>범교과</th><th>시간표·전담</th><th>최종상태</th></tr></thead>
  <tbody>
   ${ev.byGrade.map(g=>{
    const pick=id=>g.items.find(x=>x.id===id);
    const pill=it=>`<span class="pill ${it.state}">${it.state==="ok"?"충족":it.state==="warn"?"확인":"오류"}</span>`;
    const isOn=g.grade===curGradeStr();
    return `<tr style="${isOn?"background:#edf3fb":""}">
     <td><button type="button" class="btn sm ${isOn?"navy":"sub"}" data-switch-grade="${g.grade}">${g.grade}학년</button></td>
     <td>${g.classCount}반</td><td><b>${g.planSum}</b></td>
     <td>${pill(pick("hours"))}</td><td>${pill(pick("autonomy"))}</td><td>${pill(pick("creative"))}</td>
     <td><b>${g.safety.totalActual}/51</b></td><td>${pill(pick("topics"))}</td><td>${pill(pick("timetable"))}</td>
     <td><span class="pill ${g.statusClass}">${g.statusText}</span></td>
    </tr>`;
   }).join("")}
  </tbody>
 </table></div>

 <div class="card white">
  <div class="card-title"><h3>${curEv.grade}학년 항목별 상세 점검 (클릭하면 해당 수정 단계로 바로 이동)</h3></div>
  <ul class="check-list">
   ${curEv.items.map(it=>`<li data-goto="${it.tab}">
    <div>
     <span class="pill ${it.state}">${it.state==="ok"?"충족":it.state==="warn"?"확인":"오류"}</span>
     <b style="margin-left:6px">${esc(it.name)}</b>
     <div class="small" style="margin-top:2px">${esc(it.msg)}</div>
    </div>
    <span class="small">수정하러 가기 →</span>
   </li>`).join("")}
  </ul>
 </div>

 ${stepFooterHtml(7)}`;
}

/* ---------- 9단계: 학년교육과정 일괄/선택 제작 · 각종 진도표 포함 19종 문서 내보내기 · 나이스 ---------- */
function renderExportTab(){
 const cls=curClass(), gd=curGradeObj(), sem=curSem(), cs=curClassSem(cls,sem);
 const selList=selectedExportGrades;
 if(!gd.subjects.some(s=>s.name===exportProgressSubject)&&gd.subjects.length){
  exportProgressSubject=gd.subjects[0].name;
 }
 return `<div class="page-head">
  <div>
   <h2><span class="step-no">9단계.</span> 문서 제작 · 내보내기 (HWPX · 엑셀 · PDF) · 나이스</h2>
   <p class="hint">전 학년(1~6학년) 또는 선택 학년의 <b>실제 학년교육과정(Ⅰ~Ⅴ장)</b>과 <b>각종 진도표 5종·연간시간표·평가계획서·안전 51차시</b>를 원클릭으로 제작합니다.</p>
  </div>
 </div>

 <div class="card" style="margin-bottom:18px;border:2px solid var(--navy);background:#f6f9fe">
  <div class="card-title">
   <h3 style="margin:0">학년교육과정 편성·운영 계획 (표지·차례·Ⅰ~Ⅴ장) 선택 / 일괄 제작</h3>
   <div class="inline-row">
    <button type="button" class="btn sm sub" id="selAllGradesBtn">전교 1~6학년 전체 선택</button>
    <button type="button" class="btn sm sub" id="selCurGradeBtn">현재 학년(${curGradeStr()}학년)만 선택</button>
   </div>
  </div>
  <div class="inline-row" style="margin:10px 0 14px;gap:14px">
   ${GRADES.map(g=>`<label style="display:inline-flex;align-items:center;gap:6px;margin:0;cursor:pointer;background:#fff;padding:6px 12px;border:1px solid var(--line2);border-radius:8px">
    <input type="checkbox" data-exp-grade-cb="${g}" ${selList.includes(g)?"checked":""}> <b>${g}학년</b>
   </label>`).join("")}
  </div>
  <div class="inline-row">
   <button type="button" class="btn navy" id="batchHwpxBtn">선택 ${selList.length}개 학년 HWPX 제작 ${selList.length>1?"(ZIP 일괄)":"(단일 HWPX)"}</button>
   <button type="button" class="btn good" id="batchXlsxBtn">선택 ${selList.length}개 학년 엑셀(.xlsx) 제작</button>
   <button type="button" class="btn" id="batchPdfBtn">선택 ${selList.length}개 학년 PDF / 인쇄</button>
   <button type="button" class="btn sub" data-preview="curriculum">${curGradeStr()}학년 미리보기</button>
   <button type="button" class="btn hwpx" id="batchGradePkgBtn" title="학년부장용: 현재 학년 전체 반의 교육과정·평가계획표·기초시간표·반별 진도표·주간학습안내 HWPX를 ZIP 하나로 일괄 생성">📦 ${curGradeStr()}학년 전 반(${classesOfGrade(curGradeStr()).length}학급) 교사 배분 ZIP</button>
  </div>
  <p class="small" style="margin:8px 0 0">※ 1개 학년만 선택하면 해당 학년 <code>.hwpx</code> 파일 1개가, 2~6개 학년을 선택하면 각 학년 <code>.hwpx</code>가 모두 들어 있는 <code>.zip</code> 묶음 파일이 한 번에 생성됩니다.</p>
 </div>

 <div class="card-title" style="flex-wrap:wrap;gap:10px">
  <div>
   <h3 style="margin:0">개별 문서별 원클릭 내보내기 (${DOC_CATALOG.length}종 전체 · 샘플 원본양식 HWPX · 엑셀 · PDF/인쇄)</h3>
   <div class="small" style="margin-top:3px">학기별 출력이 자연스러운 문서(평가계획서·진도표·시간표·창체)는 아래 선택한 학기 범위대로 출력되며, 연간 통합 문서는 나누지 않고 전체로 출력됩니다.</div>
  </div>
  <div class="inline-row" style="gap:8px">
   <div class="seg-btns" role="group" aria-label="출력 학기 범위">
    <button type="button" data-exp-sem-scope="1" class="${exportSemScope==="1"?"on":""}">1학기만</button>
    <button type="button" data-exp-sem-scope="2" class="${exportSemScope==="2"?"on":""}">2학기만</button>
    <button type="button" data-exp-sem-scope="both" class="${exportSemScope==="both"?"on":""}">1·2학기 모두</button>
   </div>
   <button type="button" class="btn sm good" id="exportAllXlsxBtn">전교 통합 엑셀(전 시트) 한 방에 받기</button>
  </div>
 </div>
 <div class="tbl-wrap"><table>
  <thead><tr><th>분류</th><th>문서명</th><th>출력 범위</th><th>미리보기</th><th>한글 (HWPX)</th><th>엑셀 (XLSX)</th><th>PDF / 인쇄</th></tr></thead>
  <tbody>
   ${DOC_CATALOG.map(d=>{
    const isSubjProg=(d.id==="progress_subject");
    const subjPicker=isSubjProg?` <select id="exportProgSubjSel" style="width:130px;min-height:28px;padding:2px 6px;font-size:12.5px;display:inline-block;margin-left:6px">${gd.subjects.map(s=>`<option value="${esc(s.name)}" ${s.name===exportProgressSubject?"selected":""}>${esc(s.name)}</option>`).join("")}</select>`:"";
    const tplBadge=d.tpl?` <span class="pill info" style="font-size:10.5px;padding:1px 6px;margin-left:4px">${esc(d.tpl)}</span>`:"";
    const scopeTxt=d.semSplit?(exportSemScope==="1"?"1학기만":exportSemScope==="2"?"2학기만":"1·2학기 모두"):"연간 통합";
    const scopePill=d.semSplit?`<span class="pill ok">${scopeTxt}</span>`:`<span class="pill" style="background:#f1f5f9;color:#475569">${scopeTxt}</span>`;
    return `<tr style="${d.group==="각종 진도표"?"background:#fafdff":""}">
     <td><span class="pill ${d.group==="각종 진도표"?"ok":"info"}">${esc(d.group)}</span></td>
     <td class="left"><b>${esc(d.label)}</b>${tplBadge}${subjPicker}</td>
     <td>${scopePill}</td>
     <td><button type="button" class="btn sm sub" data-preview="${d.id}">미리보기</button></td>
     <td><button type="button" class="btn sm hwpx" data-exp-hwpx="${d.id}">HWPX 받기</button></td>
     <td><button type="button" class="btn sm xlsx" data-exp-xlsx="${d.id}">엑셀 받기</button></td>
     <td><button type="button" class="btn sm pdf" data-exp-pdf="${d.id}">PDF/인쇄</button></td>
    </tr>`;
   }).join("")}
  </tbody>
 </table></div>

 <div class="grid2" style="margin-top:18px">
  <div class="card">
   <h3 style="margin-top:0">학교 제출 양식 HWPX 틀 자동 채우기</h3>
   <p class="small">학교 고유 HWPX 양식에 아래 자리표시자를 넣어 두고 올리면 자동으로 값을 채워 내려받습니다.</p>
   <div style="margin:8px 0;line-height:1.8">${HWPX_PLACEHOLDERS.map(k=>`<span class="tag">{{${k}}}</span>`).join("")}</div>
   <button type="button" class="btn navy" id="fillHwpxBtn">학교 틀 HWPX 선택해 채우기</button>
   <input type="file" id="fillHwpxInput" accept=".hwpx" style="display:none">
  </div>

  <div class="card">
   <h3 style="margin-top:0">나이스(NEIS) 학급시간표 대조 (${classLabel(cls)} · ${sem}학기)</h3>
   <textarea id="neisText" placeholder="국어 수학 사회 과학 국어&#10;수학 국어 영어 체육 수학">${esc(cs.neisText||"")}</textarea>
   <div style="margin-top:8px"><button type="button" class="btn sm" id="compareNeisBtn">기초시간표와 대조</button></div>
   ${neisDiffs.length?`<div class="tbl-wrap" style="margin-top:8px"><table>
    <thead><tr><th>확인</th><th>요일·교시</th><th>프로그램</th><th>나이스</th></tr></thead>
    <tbody>${neisDiffs.map((d,i)=>`<tr><td><input type="checkbox" data-neis-ok="${i}" ${cs.neisApproved&&cs.neisApproved[i]?"checked":""}></td>
     <td>${DAYS[d.day]} ${d.period+1}교시</td><td>${esc(d.mine||"(빈칸)")}</td><td class="bad">${esc(d.theirs||"(빈칸)")}</td></tr>`).join("")}</tbody>
   </table></div>`:""}
  </div>
 </div>

 ${stepFooterHtml(8)}`;
}

/* ---------- 모달 (주간학습안내 편집 / 문서 미리보기 / 개별 차시 태그 편집 / 오류 자동 개선 확인 / API 설정) ---------- */
function renderModal(){
 if(!modalState)return "";
 if(modalState.type==="weeklyGuide"){
  const cls=curClass(), sem=curSem();
  const wg=buildWeeklyGuideData(cls,sem,modalState.weekMon);
  const shade=S.ui.weeklyShade!==false;
  const allWks=(typeof buildAnnualEditorWeeks==="function")?buildAnnualEditorWeeks(cls,sem).weeks:[];
  const curIdx=allWks.findIndex(w=>w.mon===wg.weekMon);
  const wkNo=modalState.wkNo||(curIdx>=0?allWks[curIdx].wkNo:"");
  const hasPrev=curIdx>0, hasNext=curIdx>=0&&curIdx<allWks.length-1;
  const specCnt=wg.rows.filter(r=>r.isSpec).length;
  const evRowCnt=wg.rows.filter(r=>r.isEvent).length+wg.days.filter(d=>d.holN||d.closedEv||d.fullEv).length;
  const cellCls=(isSpec,isEvent)=>{
   if(!shade)return "";
   if(isSpec&&isEvent)return "wg-both";
   if(isEvent)return "wg-event";
   if(isSpec)return "wg-spec";
   return "";
  };

  return `<div class="modal-bg" id="modalBg"><div class="modal-box" style="max-width:1120px">
   <div class="modal-head">
    <div class="inline-row" style="gap:8px">
     <button type="button" class="btn sm sub" id="wgPrevWeek" ${hasPrev?"":"disabled"} title="이전 주 주간학습안내">◀ 이전 주</button>
     <h3>📅 ${classLabel(wg.cls)} ${wkNo?wkNo+"주 ":""}주간학습안내 <span class="small" style="font-weight:700">(${wg.weekMon} ~ ${wg.weekFri})</span></h3>
     <button type="button" class="btn sm sub" id="wgNextWeek" ${hasNext?"":"disabled"} title="다음 주 주간학습안내">다음 주 ▶</button>
    </div>
    <div class="exp-row">
     <button type="button" class="btn sm sub" id="wgCopyAlimiBtn" title="e알리미·하이클래스·학교종이 알림장용 텍스트 복사">📱 e알리미 복사</button>
     <button type="button" class="btn sm good" id="wgSaveBtn">💾 수정 내용 반영</button>
     <button type="button" class="btn sm hwpx" id="wgHwpxBtn">📄 HWPX 저장</button>
     <button type="button" class="btn sm pdf" id="wgPrintBtn">🖨 바로 인쇄</button>
     <button type="button" class="btn sm sub" id="closeModalBtn">닫기</button>
    </div>
   </div>
   <div class="modal-body">
    <div id="wgToast">${toastHtml?`<div class="notice ${toastKind}" style="margin:0 0 12px">${toastHtml}</div>`:toastMsg?`<div class="notice ${toastKind}" style="margin:0 0 12px">${esc(toastMsg)}</div>`:""}</div>
    <div class="wg-bar">
     <label class="wg-toggle-lbl">
      <input type="checkbox" id="wgShadeToggle" ${shade?"checked":""}>
      전담·행사 표 음영 표시 (${shade?"켜짐 · HWPX·인쇄 동시 반영":"꺼짐 · 흰색 표로 출력"})
     </label>
     <div class="wg-legend">
      <span class="wg-sw ${shade?"spec":"off"}">하늘색: 전담수업 (${specCnt}차시)</span>
      <span class="wg-sw ${shade?"event":"off"}">살구색: 행사·공휴 (${evRowCnt}건)</span>
      <span class="wg-sw ${shade?"both":"off"}">분홍색: 전담+행사</span>
     </div>
    </div>

    <div class="flex-between" style="margin-bottom:6px">
     <h4 style="margin:0;color:var(--navy-d)">1. 주간 시간표 (월~금) — 클릭·드래그로 바로 순서/과목 수정 (5단계 연간시간표 자동 연동)</h4>
     <span class="small">칸 클릭 → 다른 칸 클릭(또는 드래그): 순서 바꾸기</span>
    </div>
    ${modalState.selSlot?(()=>{
     const [si,sp]=modalState.selSlot.split("|");
     const sDow=dowOf(si)-1;
     const sDay=wg.days.find(d=>d.iso===si);
     const sCell=sDay&&sDay.gridCells[+sp];
     const curSubj=(sCell&&sCell.subj)||"";
     return `<div class="notice info flex-between" style="margin:0 0 8px;padding:7px 12px;font-size:13px">
      <div class="inline-row" style="gap:7px">
       <span>🔄 <b>선택됨:</b> ${si.slice(5)}(${DAYS[sDow]||""}) ${+sp+1}교시 <b>[${esc(curSubj||"빈칸")}]</b> — 다른 칸 클릭 시 순서 바꾸기 · 또는 과목 변경:</span>
       <select id="wgSlotSubjSel" style="width:130px;min-height:28px;padding:2px 6px;font-size:12.5px">
        ${wg.gd.subjects.map(s=>`<option value="${esc(s.name)}" ${s.name===curSubj?"selected":""}>${esc(s.name)}</option>`).join("")}
       </select>
       <button type="button" class="btn sm navy" id="wgSlotApplyBtn">과목 반영</button>
       <button type="button" class="btn sm sub" id="wgSlotEvBtn">📌 행사수업 전환</button>
       <button type="button" class="btn sm sub" id="wgSlotResetBtn">↺ 기초복원</button>
      </div>
      <button type="button" class="btn sm sub" id="wgSlotCancelBtn">선택 해제</button>
     </div>`;
    })():""}
    <div class="tbl-wrap" style="margin:0 0 14px"><table class="wg-matrix">
     <thead>
      <tr>
       <th style="width:62px">교시</th>
       ${wg.days.map(dy=>{
        const subEv=dy.holN||dy.closedEv?.name||dy.fullEv?.name||(dy.normalEvs.length?dy.normalEvs.map(e=>e.name).join("·"):"");
        return `<th>${dy.iso.slice(5)} (${DAYS[dy.d]})${subEv?`<div class="small" style="font-size:10.5px;font-weight:700;color:#8a4f0a">${esc(subEv)}</div>`:""}</th>`;
       }).join("")}
      </tr>
     </thead>
     <tbody>
      ${Array.from({length:wg.maxP},(_,p)=>`<tr>
       <td><b>${p+1}교시</b></td>
       ${wg.days.map(dy=>{
        const c=dy.gridCells[p];
        if(!c||c.kind==="empty")return `<td></td>`;
        if(c.kind==="holiday"||c.kind==="closed"||c.kind==="fullevent"){
         const lbl=c.kind==="holiday"?`[공휴일] ${c.label}`:c.kind==="closed"?`[휴업일] ${c.label}`:`[전일행사] ${c.label}`;
         return `<td class="${shade?"wg-event":""}">${p===0?`<b>${esc(lbl)}</b>`:""}</td>`;
        }
        const slotKey=`${dy.iso}|${p}`;
        const isSel=(modalState.selSlot===slotKey);
        const badge=[];
        if(c.isSpec)badge.push(`전담:${c.specLabel||"전담"}`);
        if(c.isEvent)badge.push(c.eventLabel||"행사");
        return `<td class="wg-slot-cell ${cellCls(c.isSpec,c.isEvent)}${isSel?" wg-slot-sel":""}" draggable="true" data-wg-slot="${slotKey}" title="클릭: 선택/순서 바꾸기 · 드래그로 다른 교시와 맞바꾸기"><b>${esc(c.subj)}</b>${badge.length?`<br><span class="wg-cell-badge">${esc(badge.join(" · "))}</span>`:""}</td>`;
       }).join("")}
      </tr>`).join("")}
     </tbody>
    </table></div>

    <div class="flex-between" style="margin-bottom:6px">
     <h4 style="margin:0;color:var(--navy-d)">2. 요일·교시별 학습 내용 (바로 클릭해 수정 → 6단계 진도표·HWPX·인쇄에 즉시 반영)</h4>
     <span class="small">총 <b>${wg.rows.length}차시</b> · 칸을 수정하면 자동으로 저장되며 [수정 내용 반영]으로 확정할 수 있습니다.</span>
    </div>
    <div class="tbl-wrap" style="margin:0 0 14px"><table class="wg-edit-tbl">
     <thead>
      <tr>
       <th style="width:86px">날짜</th>
       <th style="width:52px">교시</th>
       <th style="width:88px">교과(차시)</th>
       <th style="width:170px">단원</th>
       <th>학습 내용</th>
       <th style="width:215px">전담 · 행사 · 준비물(비고)</th>
      </tr>
     </thead>
     <tbody>
      ${wg.rows.map(r=>{
       const rCls=cellCls(r.isSpec,r.isEvent);
       return `<tr class="${rCls}" data-wg-row="${r.slotKey}" data-wg-prid="${esc(r.prId)}" data-wg-subj="${esc(r.subj)}" data-wg-seq="${r.seq}">
        <td>${r.iso.slice(5)} (${DAYS[r.day]})</td>
        <td><b>${r.period+1}</b></td>
        <td><b>${esc(r.subj)}</b>${r.seq?` <span class="small">(${r.seq})</span>`:""}</td>
        <td><input type="text" data-wg-unit="${r.slotKey}" value="${esc(r.unit)}" placeholder="단원명 입력"></td>
        <td><input type="text" data-wg-title="${r.slotKey}" value="${esc(r.title)}" placeholder="학습 내용 입력"></td>
        <td class="left">
         ${r.isSpec?`<span class="wg-tag spec">전담:${esc(r.specLabel||"전담")}</span>`:""}
         ${r.isEvent?`<span class="wg-tag event">행사:${esc(r.eventLabel||"행사")}</span>`:""}
         <input type="text" data-wg-note="${r.slotKey}" value="${esc(r.note)}" placeholder="준비물·안내 입력">
        </td>
       </tr>`;
      }).join("")||'<tr><td colspan="6" style="padding:18px;color:var(--muted)">이 주에 배정된 정규 수업이 없습니다 (방학·휴업일·전일행사).</td></tr>'}
     </tbody>
    </table></div>

    <div class="flex-between" style="margin-bottom:4px">
     <h4 style="margin:0;color:var(--navy-d)">3. 주간 안내사항 (가정통신 · 안전 · 준비물)</h4>
     <button type="button" class="btn sm navy" id="wgExtractSuppliesBtn">🎒 이번 주 준비물 자동 추출</button>
    </div>
    <div class="wg-helper-box">
     <span class="small" style="font-weight:800;color:var(--navy)">✨ 월별 학부모 인사말·안전수칙 원클릭 추가:</span>
     <button type="button" class="btn sm sub" data-wg-greet="spring">🌸 3~4월 새학기·교통안전</button>
     <button type="button" class="btn sm sub" data-wg-greet="may">🌿 5월 체험·야외안전</button>
     <button type="button" class="btn sm sub" data-wg-greet="summer">☔ 6~7월 장마·물놀이</button>
     <button type="button" class="btn sm sub" data-wg-greet="autumn">🍂 9~10월 환절기·독서</button>
     <button type="button" class="btn sm sub" data-wg-greet="winter">❄️ 11~12월 독감·겨울안전</button>
    </div>
    <textarea id="wgNoticeInp" rows="4" style="font-size:13.5px;line-height:1.55" placeholder="이번 주 가정통신, 행사 안내, 준비물, 안전 수칙을 입력하세요.">${esc(wg.notice)}</textarea>

    <div class="flex-between" style="margin-top:14px">
     <span class="small">※ HWPX 저장과 바로 인쇄 모두 상단의 <b>[전담·행사 표 음영 표시]</b> 켜짐/꺼짐 설정이 그대로 적용됩니다.</span>
     <div class="exp-row">
      <button type="button" class="btn sm good" id="wgSaveBtn2">💾 수정 내용 반영</button>
      <button type="button" class="btn sm hwpx" id="wgHwpxBtn2">📄 HWPX 저장</button>
      <button type="button" class="btn sm pdf" id="wgPrintBtn2">🖨 바로 인쇄</button>
      <button type="button" class="btn sm sub" id="closeModalBtn2">닫기</button>
     </div>
    </div>
   </div>
  </div></div>`;
 }
 if(modalState.type==="autofix"){
  const p=modalState.plan;
  const scopeLbl=p.scope==="school"?"전교 1~6학년 전체":`${p.targetGrades[0]}학년`;
  return `<div class="modal-bg" id="modalBg"><div class="modal-box" style="max-width:820px">
   <div class="modal-head">
    <h3>✨ 오류 자동 개선 미리보기 — ${scopeLbl} (확인 후 반영)</h3>
    <button type="button" class="btn sm sub" id="closeModalBtn">취소</button>
   </div>
   <div class="modal-body">
    <div class="grid4" style="margin-bottom:14px">
     <div class="kpi ${p.after.errors===0?"ok":"err"}"><div class="kpi-label">전교 오류</div><div class="kpi-val">${p.before.errors}건 → ${p.after.errors}건</div><div class="kpi-sub">${p.after.errors===0?"모두 해소":"추가 확인 필요"}</div></div>
     <div class="kpi ${p.after.warns===0?"ok":"warn"}"><div class="kpi-label">확인(경고)</div><div class="kpi-val">${p.before.warns}건 → ${p.after.warns}건</div><div class="kpi-sub">권장 기준 점검</div></div>
     <div class="kpi ${p.after.conflicts===0?"ok":"err"}"><div class="kpi-label">전담·특별실 충돌</div><div class="kpi-val">${p.before.conflicts}건 → ${p.after.conflicts}건</div><div class="kpi-sub">충돌 회피 배치</div></div>
     <div class="kpi ok"><div class="kpi-label">이상 없는 학년</div><div class="kpi-val">${p.before.cleanGrades}/6 → ${p.after.cleanGrades}/6</div><div class="kpi-sub">개선 후 결과</div></div>
    </div>
    ${p.changes.length?`
     <p class="small" style="margin:0 0 8px">아래 <b>${p.changes.length}건</b>의 자동 개선 내용을 확인한 뒤, <b>[✔ 확인하고 결과 반영]</b> 버튼을 누르면 실제 교육과정 자료에 적용됩니다.</p>
     <div class="tbl-wrap" style="max-height:340px;overflow:auto"><table>
      <thead><tr><th style="width:62px">학년</th><th style="width:145px">점검 항목</th><th>변경 전 (오류·미충족)</th><th>변경 후 (자동 개선안)</th></tr></thead>
      <tbody>
       ${p.changes.map(c=>`<tr><td><b>${c.grade}학년</b></td><td><b>${esc(c.cat)}</b></td><td class="left small" style="color:var(--err)">${esc(c.before)}</td><td class="left small" style="color:var(--good);font-weight:700">${esc(c.after)}</td></tr>`).join("")}
      </tbody>
     </table></div>
     <div class="flex-between" style="margin-top:14px">
      <button type="button" class="btn sub" id="closeModalBtn2">취소 (반영 안 함)</button>
      <button type="button" class="btn good" id="confirmAutoFixBtn">✔ 확인하고 결과 반영 (${p.changes.length}건 적용)</button>
     </div>`
     :`<div class="notice ok">✔ ${scopeLbl}에 자동으로 개선할 오류·미충족 항목이 없습니다!</div>
       <div style="text-align:right;margin-top:12px"><button type="button" class="btn navy" id="closeModalBtn2">닫기</button></div>`}
   </div>
  </div></div>`;
 }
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
 if(modalState.type==="api"){
  return `<div class="modal-bg" id="modalBg"><div class="modal-box" style="max-width:560px">
   <div class="modal-head">
    <h3>Gemini API 연동 설정</h3>
    <button type="button" class="btn sm sub" id="closeModalBtn">닫기</button>
   </div>
   <div class="modal-body">
    <p class="small" style="margin-top:0">본인의 Google AI Studio(<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>)에서 발급한 Gemini API 키를 넣으면 7단계 문장 생성 등 AI 기능을 사용할 수 있습니다. 키는 이 브라우저에만 저장되고 백업 JSON에는 포함되지 않습니다.</p>
    <label>Gemini API 키 ${geminiKey()?'<span class="good">(저장됨)</span>':''}</label>
    <input id="modalGeminiKey" type="password" autocomplete="off" placeholder="${geminiKey()?"저장됨 — 변경 시 새 키 입력":"AIza... 키 붙여넣기"}">
    <label>모델 이름</label>
    <input id="modalGeminiModel" value="${esc(geminiModel())}" placeholder="gemini-2.5-flash">
    <div class="inline-row" style="margin-top:12px">
     <button type="button" class="btn navy" id="modalSaveGemini">키 저장</button>
     <button type="button" class="btn sub" id="modalTestGemini">연결 테스트</button>
     <button type="button" class="btn danger" id="modalDelGemini">키 삭제</button>
    </div>
    ${geminiMsg?`<div class="notice info" style="margin-top:12px">${esc(geminiMsg)}</div>`:""}
   </div>
  </div></div>`;
 }
 return "";
}
