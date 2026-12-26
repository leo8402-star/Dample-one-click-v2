/* ---------- 앱 셸 렌더링 · 이벤트 바인딩 · 초기화 ---------- */
const TAB_RENDERERS=[
 renderInfoTab, renderScheduleTab, renderPlanTab, renderTimetableTab,
 renderAnnualEditorTab, renderOperationTab, renderManageTab, renderCheckTab, renderExportTab
];
let selectedExportGrades=["1","2","3","4","5","6"];
let exportProgressSubject="국어";
let exportSemScope="both"; // "1" | "2" | "both"
let evalBuilder={subject:"국어",domain:"",unit:"",selectedStds:[],methods:["서술·논술형","관찰평가"],sem:"1학기",timing:"4월",element:"",lessonLink:"",scale:"3",levels:{very:"",good:"",normal:"",effort:""}};
let globalHistory=[]; // 최대 20단계 자동 스냅샷 (Ctrl+Z 타임머신)
let guideHidden=false;

function pushGlobalSnapshot(label){
 try{
  const snap=JSON.stringify(S);
  if(globalHistory.length&&globalHistory[globalHistory.length-1].data===snap)return;
  globalHistory.push({label:label||"직전 작업",data:snap,tab});
  if(globalHistory.length>20)globalHistory.shift();
 }catch(e){}
}
function performGlobalUndo(){
 if(!globalHistory.length){showToast("되돌릴 직전 작업 기록이 없습니다.","info");return;}
 const prev=globalHistory.pop();
 try{
  S=JSON.parse(prev.data);
  invalidateCache();save();
  showToast(`↩ 되돌리기 완료: [${prev.label}] 이전 상태로 복구했습니다.`,"ok");
  render();
 }catch(e){
  showToast("⚠ 되돌리기 실패: "+e.message,"err");
 }
}

function computeStepStatuses(g,cls,sem,ev){
 const gd=S.grades[g], doc=gd.curriculumDoc||{};
 const dSem=getAnnualData(cls,sem);
 const annDiff=gd.subjects.reduce((a,s)=>a+Math.abs((dSem.counts[s.name]||0)-(sem===1?(+s.plan1||0):(+s.plan2||0))),0);
 const pick=id=>ev.items.find(x=>x.id===id)||{state:"ok",msg:""};
 const hrSt=pick("hours").state, auSt=pick("autonomy").state, ttSt=pick("timetable").state;
 const st3=(hrSt==="err"||auSt==="err")?"err":(hrSt==="warn"||auSt==="warn")?"warn":"ok";
 const crSt=pick("creative").state, safSt=pick("safety").state, topSt=pick("topics").state;
 const st6=(crSt==="err"||safSt==="err"||topSt==="err")?"err":(crSt==="warn"||safSt==="warn"||topSt==="warn")?"warn":"ok";
 const hasEval=(doc.evaluations||[]).length>0;
 const hasGoal=(doc.goals||[]).filter(Boolean).length>=2;
 const st7=(hasEval&&hasGoal)?"ok":"warn";
 const st8=ev.errorCount>0?"err":ev.warnCount>0?"warn":"ok";

 return [
  {state:(S.school.name&&S.school.sem1Start)?"ok":"warn",msg:"1단계에서 학교명·출판사·학기 일정을 확인하세요."},
  {state:(S.school.events||[]).length>=2?"ok":"warn",msg:"2단계에서 학사일정과 주요 행사를 등록하세요."},
  {state:st3,msg:`3단계 시수·자율시간을 확인하세요 (${pick("hours").msg}).`},
  {state:ttSt,msg:`4단계 기초시간표·전담·특별실 충돌을 확인하세요 (${pick("timetable").msg}).`},
  {state:annDiff===0?"ok":"warn",msg:`5단계 연간시간표에서 ${sem}학기 교과별 증감을 0으로 맞추세요 (자동맞추기 가능).`},
  {state:st6,msg:"6단계에서 [교육과정 내용에 어울리게 재분배] 버튼으로 진도·안전 51차시·범교과를 완성하세요."},
  {state:st7,msg:"7단계에서 학년 교육목표와 과정중심 수행평가 계획을 1건 이상 등록하세요."},
  {state:st8,msg:`8단계 최종 오류점검에서 남은 ${ev.errorCount?"오류":"확인사항"}을 자동 개선으로 해결하세요.`},
  {state:ev.errorCount===0?"ok":"warn",msg:"9단계에서 학년교육과정·평가계획표·진도표 HWPX를 바로 내려받으세요."}
 ];
}

let toastHtml="";
function showToast(msg,kind="ok"){
 toastMsg=msg;toastHtml="";toastKind=kind;
 const box=msg?`<div class="notice ${kind}" style="margin:0 0 12px">${esc(msg)}</div>`:"";
 const el=$("#toastBox"); if(el)el.innerHTML=box;
 const wg=$("#wgToast"); if(wg)wg.innerHTML=box;
}
function showToastHtml(html,kind="ok"){
 toastMsg="";toastHtml=html;toastKind=kind;
 const box=html?`<div class="notice ${kind}" style="margin:0 0 12px">${html}</div>`:"";
 const el=$("#toastBox"); if(el)el.innerHTML=box;
 const wg=$("#wgToast"); if(wg)wg.innerHTML=box;
}

function switchGrade(g){
 g=String(g);
 if(!S.grades[g])return;
 S.ui.grade=g;
 const list=classesOfGrade(g);
 if(list.length&&!list.some(c=>c.id===S.ui.classId))S.ui.classId=list[0].id;
 selChip=null;selCell=null;undoStack=[];neisDiffs=[];
 const gd=S.grades[g];
 if(gd.subjects.length){progSubject=gd.subjects[0].name;exportProgressSubject=gd.subjects[0].name;}
 curProjectId=gd.projects.length?gd.projects[0].id:1;
 evalBuilder.scale="3";
 evalBuilder.domain="";evalBuilder.unit="";evalBuilder.selectedStds=[];
 evalBuilder.element="";evalBuilder.lessonLink="";evalBuilder.levels={very:"",good:"",normal:"",effort:""};
 save();render();
}

function switchClassId(id){
 const c=S.classes.find(x=>x.id===id);
 if(!c)return;
 S.ui.classId=c.id;
 S.ui.grade=String(c.grade);
 selChip=null;selCell=null;undoStack=[];neisDiffs=[];
 save();render();
}

function render(){
 const g=curGradeStr(), cls=curClass(), sem=curSem();
 const gClasses=classesOfGrade(g);
 const ev=evaluateGrade(g);
 const stepSt=computeStepStatuses(g,cls,sem,ev);
 const doneCnt=stepSt.filter(x=>x.state==="ok").length;
 const nextIdx=stepSt.findIndex(x=>x.state!=="ok");
 const lastSnap=globalHistory.length?globalHistory[globalHistory.length-1].label:"";

 $("#headActions").innerHTML=`
  <span class="status-chip ${S.sample?"":"mine"}">${S.sample?`● ${S.school.year}학년도 샘플 체험 중`:`● 우리 학교 자료 (${S.school.year}학년도)`}</span>
  <button type="button" class="btn sm sub" id="btnGlobalUndo" ${globalHistory.length?"":"disabled"} title="${lastSnap?`Ctrl+Z · 직전 작업 취소: ${esc(lastSnap)}`:"되돌릴 기록 없음 (Ctrl+Z)"}">↩ 되돌리기${globalHistory.length?` (${globalHistory.length})`:""}</button>
  <button type="button" class="btn sm ${geminiKey()?"good":"sub"}" data-open-api>${geminiKey()?"✔ API 연결됨":"⚙ API 설정"}</button>
  <button type="button" class="btn sm sub" id="btnBlankStart">새 학교로 시작</button>
  <button type="button" class="btn sm sub" id="btnRestoreSample">2027 샘플 복원</button>`;

 $("#contextBar").innerHTML=`
  <div class="ctx-group">
   <span class="ctx-label">학년</span>
   <div class="seg-btns">
    ${GRADES.map(gr=>`<button type="button" data-ctx-grade="${gr}" class="${gr===g?"on":""}">${gr}학년</button>`).join("")}
   </div>
   <span class="ctx-label" style="margin-left:6px">학급</span>
   <select id="ctxClassSel" class="ctx-select">
    ${gClasses.map(c=>`<option value="${c.id}" ${c.id===cls.id?"selected":""}>${c.grade}-${c.classNo}반${c.teacher?" ("+esc(c.teacher)+")":""}</option>`).join("")}
   </select>
   <span class="ctx-label" style="margin-left:6px">학기</span>
   <div class="seg-btns">
    <button type="button" data-ctx-sem="1" class="${sem===1?"on":""}">1학기</button>
    <button type="button" data-ctx-sem="2" class="${sem===2?"on":""}">2학기</button>
   </div>
  </div>
  <div class="ctx-score" data-goto="7" title="8단계 최종 오류점검·자동개선으로 이동">
   <span>${esc(S.school.name||"학교 미입력")} · ${g}학년 점검</span>
   <span class="pill ${ev.statusClass}">${ev.statusText}</span>
  </div>`;

 $("#steps").innerHTML=TABS.map((t,idx)=>{
  const st=stepSt[idx]||{state:"ok"};
  const icon=st.state==="ok"?"✔":st.state==="err"?"!":"•";
  return `<button type="button" data-tab="${idx}" class="${idx===tab?"on":""}" title="${esc(st.msg)}"><span>${t.label}</span><i class="step-dot ${st.state}">${icon}</i></button>`;
 }).join("");

 const guideHtml=guideHidden?"":(nextIdx>=0
  ?`<div class="guide-bar">
    <span>🧭 <b>${g}학년 진행도 ${doneCnt}/9단계 완료</b> · 다음 추천 작업: ${esc(stepSt[nextIdx].msg)}</span>
    <div class="inline-row" style="gap:6px">
     ${nextIdx!==tab?`<button type="button" class="btn sm navy" data-goto="${nextIdx}">${nextIdx+1}단계로 바로 이동 →</button>`:""}
     <button type="button" class="btn sm sub" id="hideGuideBtn" title="안내 숨기기">×</button>
    </div>
   </div>`
  :`<div class="guide-bar done">
    <span>🎉 <b>${g}학년 교육과정 9/9단계 모두 준비 완료!</b> 9단계에서 학년교육과정·평가계획표·진도표 HWPX를 바로 제작하세요.</span>
    <div class="inline-row" style="gap:6px">
     ${tab!==8?`<button type="button" class="btn sm good" data-goto="8">9단계 문서 제작 →</button>`:""}
     <button type="button" class="btn sm sub" id="hideGuideBtn" title="안내 숨기기">×</button>
    </div>
   </div>`);

 $("#main").innerHTML=`${guideHtml}<div id="toastBox">${toastHtml?`<div class="notice ${toastKind}" style="margin:0 0 12px">${toastHtml}</div>`:toastMsg?`<div class="notice ${toastKind}" style="margin:0 0 12px">${esc(toastMsg)}</div>`:""}</div>
  <section class="tab">${TAB_RENDERERS[tab]()}</section>`;
 $("#modalHost").innerHTML=renderModal();

 bindAll();
}

function bindAll(){
 // 헤더 & 컨텍스트 바
 const bUndo=$("#btnGlobalUndo");
 if(bUndo)bUndo.onclick=performGlobalUndo;
 const bHideG=$("#hideGuideBtn");
 if(bHideG)bHideG.onclick=()=>{guideHidden=true;render();};
 $$("[data-open-api],#openApiModalBtn").forEach(b=>b.onclick=()=>{modalState={type:"api"};render();});
 const bBlank=$("#btnBlankStart");
 if(bBlank)bBlank.onclick=()=>{
  if(confirm("샘플 데이터를 지우고 빈 학교(2027학년도 · 2022 개정 표준 시수)로 새로 시작할까요?")){
   pushGlobalSnapshot("새 학교로 초기화");
   S=blankState();tab=0;toastMsg="새 학교로 초기화했습니다. 1단계에서 학교명과 과목별 출판사를 선택해 시작하세요.";toastHtml="";toastKind="info";save();render();
  }
 };
 const bRest=$("#btnRestoreSample");
 if(bRest)bRest.onclick=()=>{
  if(confirm("현재 자료를 지우고 2027학년도 전교 샘플(1~6학년 12학급)로 복원할까요?")){
   pushGlobalSnapshot("2027 샘플 복원");
   S=sampleState();toastMsg="2027학년도 전교 샘플을 복원했습니다.";toastHtml="";toastKind="ok";save();render();
  }
 };
 $$("[data-ctx-grade]").forEach(b=>b.onclick=()=>switchGrade(b.dataset.ctxGrade));
 $$("[data-switch-grade]").forEach(c=>c.onclick=()=>switchGrade(c.dataset.switchGrade));
 const ctxCls=$("#ctxClassSel");
 if(ctxCls)ctxCls.onchange=()=>switchClassId(ctxCls.value);
 $$("[data-ctx-sem]").forEach(b=>b.onclick=()=>{S.ui.semester=+b.dataset.ctxSem;selChip=null;selCell=null;save();render();});

 // 탭 & 서브탭 이동
 $$("[data-tab]").forEach(b=>b.onclick=()=>{tab=+b.dataset.tab;toastMsg="";toastHtml="";render();window.scrollTo(0,0);});
 $$("[data-goto]").forEach(b=>b.onclick=()=>{tab=+b.dataset.goto;toastMsg="";toastHtml="";render();window.scrollTo(0,0);});
 $$("[data-subtab]").forEach(b=>b.onclick=()=>{
  const [k,v]=b.dataset.subtab.split(":");
  subTab[k]=v;render();
 });

 // 공용 3종 내보내기 버튼 + 학년 선택 일괄 제작
 $$("[data-exp-hwpx]").forEach(b=>b.onclick=()=>exportDocHwpx(b.dataset.expHwpx));
 $$("[data-exp-xlsx]").forEach(b=>b.onclick=()=>exportDocXlsx(b.dataset.expXlsx));
 $$("[data-exp-pdf]").forEach(b=>b.onclick=()=>printDocPdf(b.dataset.expPdf));
 $$("[data-preview]").forEach(b=>b.onclick=()=>openDocPreview(b.dataset.preview));
 $$("[data-exp-grade-cb]").forEach(cb=>cb.onchange=()=>{
  const g=cb.dataset.expGradeCb;
  if(cb.checked&&!selectedExportGrades.includes(g))selectedExportGrades.push(g);
  if(!cb.checked)selectedExportGrades=selectedExportGrades.filter(x=>x!==g);
  selectedExportGrades.sort();render();
 });
 const selAllG=$("#selAllGradesBtn"), selCurG=$("#selCurGradeBtn");
 if(selAllG)selAllG.onclick=()=>{selectedExportGrades=[...GRADES];render();};
 if(selCurG)selCurG.onclick=()=>{selectedExportGrades=[curGradeStr()];render();};
 const bHwpx=$("#batchHwpxBtn"), bXlsx=$("#batchXlsxBtn"), bPdf=$("#batchPdfBtn");
 if(bHwpx)bHwpx.onclick=()=>{if(!selectedExportGrades.length)return alert("최소 1개 학년을 선택하세요.");exportSelectedGradesHwpx(selectedExportGrades);};
 if(bXlsx)bXlsx.onclick=()=>{if(!selectedExportGrades.length)return alert("최소 1개 학년을 선택하세요.");exportSelectedGradesXlsx(selectedExportGrades);};
 if(bPdf)bPdf.onclick=()=>{if(!selectedExportGrades.length)return alert("최소 1개 학년을 선택하세요.");printSelectedGradesPdf(selectedExportGrades);};
 $$("[data-pillar]").forEach(inp=>inp.onchange=()=>{
  if(!Array.isArray(S.school.pillars))S.school.pillars=["","","",""];
  S.school.pillars[+inp.dataset.pillar]=inp.value;S.sample=false;save();
 });
 const allXlsx1=$("#exportAllXlsxTop"), allXlsx2=$("#exportAllXlsxBtn");
 if(allXlsx1)allXlsx1.onclick=exportAllXlsxWorkbook;
 if(allXlsx2)allXlsx2.onclick=exportAllXlsxWorkbook;

 // 모달 닫기 및 태그/API 설정
 const cMod=$("#closeModalBtn"), mBg=$("#modalBg");
 if(cMod)cMod.onclick=()=>{modalState=null;render();};
 if(mBg)mBg.onclick=e=>{if(e.target===mBg){modalState=null;render();}};
 if(modalState&&modalState.type==="tags"){
  const cs=curClassSem(), p=(cs.progress||[]).find(x=>x.id===modalState.progId);
  const sDom=$("#modalSafetyDom"), sSub=$("#modalSafetySub");
  if(sDom&&p)sDom.onchange=()=>{p.safetyId=sDom.value;const d=SAFETY_7_DOMAINS.find(x=>x.id===sDom.value);p.safetySub=d?d.subcats[0]:"";S.sample=false;save();render();};
  if(sSub&&p)sSub.onchange=()=>{p.safetySub=sSub.value;S.sample=false;save();};
  $$("[data-modal-topic]").forEach(cb=>cb.onchange=()=>{
   if(!p)return;
   if(!Array.isArray(p.tags))p.tags=[];
   const nm=cb.dataset.modalTopic;
   if(cb.checked&&!p.tags.includes(nm))p.tags.push(nm);
   if(!cb.checked)p.tags=p.tags.filter(x=>x!==nm);
   S.sample=false;save();
  });
 }

 // API 키 저장 / 테스트 / 삭제 공용 바인딩 (1단계 카드 + 모달)
 const bindApiControls=(keySel,modelSel,saveSel,testSel,delSel)=>{
  const sb=$(saveSel), tb=$(testSel), db=$(delSel);
  if(sb)sb.onclick=()=>{
   const k=($(keySel)?.value||"").trim(), m=($(modelSel)?.value||"").trim();
   if(k)localStorage.setItem(GEMINI_KEY_STORE,k);
   localStorage.setItem(GEMINI_MODEL_STORE,m||"gemini-2.5-flash");
   geminiMsg=k?"✔ Gemini API 키를 이 브라우저에 저장했습니다.":"✔ 모델 설정을 저장했습니다.";
   render();
  };
  if(tb)tb.onclick=async()=>{
   const k=($(keySel)?.value||"").trim(), m=($(modelSel)?.value||"").trim();
   if(k)localStorage.setItem(GEMINI_KEY_STORE,k);
   if(m)localStorage.setItem(GEMINI_MODEL_STORE,m);
   if(!geminiKey()){geminiMsg="⚠ 먼저 API 키를 입력해 주세요.";render();return;}
   geminiMsg="⏳ Gemini API 연결을 테스트하는 중…";render();
   try{
    const ok=await testGeminiConnection();
    geminiMsg=ok?`✔ Gemini API 연결 성공 (${geminiModel()})`:"⚠ 응답 형식이 예상과 다릅니다.";
   }catch(e){geminiMsg="✘ 연결 실패: "+e.message;}
   render();
  };
  if(db)db.onclick=()=>{
   if(!confirm("저장된 Gemini API 키를 삭제할까요?"))return;
   localStorage.removeItem(GEMINI_KEY_STORE);
   geminiMsg="Gemini API 키를 삭제했습니다.";render();
  };
 };
 bindApiControls("#geminiKeyInp","#geminiModelInp","#saveGeminiBtn","#testGeminiBtn","#delGeminiBtn");
 bindApiControls("#modalGeminiKey","#modalGeminiModel","#modalSaveGemini","#modalTestGemini","#modalDelGemini");

 // 1단계: 기본정보 · 학급 구성 · 출판사 초기 설정 · 자료 투입
 $$("[data-school]").forEach(inp=>inp.onchange=()=>{
  const k=inp.dataset.school;
  if(k==="year"){
   const ny=Math.max(2020,Math.min(2040,parseInt(inp.value,10)||2027));
   if(ny!==S.school.year){
    const t=applySchoolYear(ny);
    showToast(`✔ ${ny}학년도 기준으로 전환했습니다 (학기 ${t.sem1Start}~${t.sem2End} · 공휴일·일정 자동 맞춤).`,"ok");
   }
  }else{
   S.school[k]=inp.type==="number"?+inp.value:inp.value;
   // 1학기 시작일 연도를 다른 연도로 직접 변경한 경우 학년도 및 나머지 학기일도 자동 동기화
   if(k==="sem1Start"&&validDateStr(S.school.sem1Start)){
    const sy=+S.school.sem1Start.slice(0,4);
    if(sy>=2020&&sy<=2040&&sy!==S.school.year){
     const savedStart=S.school.sem1Start;
     applySchoolYear(sy);
     S.school.sem1Start=savedStart;
     showToast(`✔ 입력한 시작일에 맞춰 ${sy}학년도 기준(공휴일·학기·일정)으로 자동 전환했습니다.`,"ok");
    }
   }
  }
  S.manual[k]=true;S.sample=false;save();render();
 });
 $$("[data-pub-custom-btn]").forEach(b=>b.onclick=()=>{
  const idx=+b.dataset.pubCustomBtn;
  const inp=document.querySelector(`[data-pub-custom="${idx}"]`);
  const val=(inp?.value||"").trim();
  if(!val)return alert("직접 입력할 출판사 이름을 넣어 주세요.");
  curGradeObj().subjects[idx].publisher=val;S.sample=false;save();render();
 });
 const syncPubs=$("#syncPubsAllGrades");
 if(syncPubs)syncPubs.onclick=()=>{
  const map={};
  curGradeObj().subjects.forEach(s=>{if(s.publisher)map[s.name]=s.publisher;});
  ["3","4","5","6"].forEach(g=>{
   S.grades[g].subjects.forEach(s=>{if(map[s.name])s.publisher=map[s.name];});
  });
  S.sample=false;save();showToast("✔ 현재 학년의 과목별 출판사를 3~6학년 동일 과목에 일괄 적용했습니다.","ok");render();
 };
 const applyCnt=$("#applyClassCounts");
 if(applyCnt)applyCnt.onclick=()=>{
  GRADES.forEach(g=>{
   const inp=document.querySelector(`[data-grade-count="${g}"]`);
   const target=Math.max(1,Math.min(15,+(inp&&inp.value)||1));
   const existing=classesOfGrade(g);
   if(existing.length<target){
    const gd=S.grades[g];
    for(let n=existing.length+1;n<=target;n++){
     S.classes.push({
      id:`c-${g}-${n}-${Date.now()%10000}`,grade:g,classNo:n,teacher:"",researchSubject:"",classFeature:"",schoolDuty:"",gradeDuty:"",clubName:"",
      sem:{
       1:{timetable:makeEmptyTimetable(),fixed:{},assignments:{},progress:generateProgressForSem(gd.subjects,1,g,false),progressVariants:{},neisText:"",neisApproved:{}},
       2:{timetable:makeEmptyTimetable(),fixed:{},assignments:{},progress:generateProgressForSem(gd.subjects,2,g,false),progressVariants:{},neisText:"",neisApproved:{}}
      }
     });
    }
   }else if(existing.length>target){
    const removeIds=new Set(existing.slice(target).map(c=>c.id));
    S.classes=S.classes.filter(c=>!removeIds.has(c.id));
   }
  });
  S.sample=false;save();showToast(`✔ 전교 학급 구성을 총 ${S.classes.length}학급으로 반영했습니다.`,"ok");render();
 };
 const expJ=$("#exportJsonBtn");
 if(expJ)expJ.onclick=()=>{
  const copy=clone(S);
  triggerBlobDownload(`${S.school.name||"학교"}_${S.school.year}_교육과정백업_${todayCompact()}.json`,
   new Blob([JSON.stringify(copy,null,1)],{type:"application/json"}));
  showToast("✔ 전체 JSON 백업 파일을 저장했습니다.","ok");
 };
 const mergeBtn=$("#mergeJsonBtn"), mergeInp=$("#mergeJsonInput");
 if(mergeBtn&&mergeInp){
  mergeBtn.onclick=()=>mergeInp.click();
  mergeInp.onchange=async e=>{await handleIntakeFiles(e.target.files);e.target.value="";};
 }
 const drop=$("#drop"), pickF=$("#pickFileBtn"), fInp=$("#fileInput");
 if(drop){
  pickF.onclick=()=>fInp.click();
  fInp.onchange=e=>{handleIntakeFiles(e.target.files);e.target.value="";};
  drop.ondragover=e=>{e.preventDefault();drop.classList.add("over");};
  drop.ondragleave=()=>drop.classList.remove("over");
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove("over");handleIntakeFiles(e.dataTransfer.files);};
  $("#parsePasteBtn").onclick=()=>{intakeText=$("#pasteText").value;parseIntakeText(intakeText,"텍스트 붙여넣기");};
  $("#sampleIntakeBtn").onclick=()=>{
   intakeText="2027학년도 4학년\n2027-04-21 과학의 날 체험행사\n2027-09-24 가을 운동회 전일행사\n인성교육 10시간, 환경·지속가능발전교육 8시간";
   parseIntakeText(intakeText,"예시 텍스트");
  };
 }

 // 6단계 AI 추천단어 칩 & API 문장 생성
 $$("[data-ai-chip]").forEach(b=>b.onclick=()=>{
  const [inpId,word]=b.dataset.aiChip.split("|");
  const inp=document.getElementById(inpId);
  if(!inp)return;
  const cur=inp.value.split(",").map(x=>x.trim()).filter(Boolean);
  if(!cur.includes(word))cur.push(word);
  inp.value=cur.join(", ");
  inp.focus();
 });
 $$("[data-ai-gen]").forEach(b=>b.onclick=async()=>{
  const [kind,targetKey,inpId]=b.dataset.aiGen.split("|");
  const inp=document.getElementById(inpId);
  const kw=(inp?.value||"").trim();
  if(!geminiKey()){
   geminiMsg="AI 문장 생성을 사용하려면 먼저 Gemini API 키를 저장해 주세요.";
   modalState={type:"api"};render();return;
  }
  if(!kw){showToast("⚠ 추천단어를 누르거나 키워드를 먼저 입력해 주세요.","warn");if(inp)inp.focus();return;}
  geminiBusy=true;
  showToast(`⏳ "${kw}" 키워드로 ${curGradeStr()}학년 교육과정 문장을 생성하고 있습니다…`,"info");
  render();
  try{
   const gd=curGradeObj(), doc=gd.curriculumDoc;
   const extra={subject:kind==="evaluation"?($("#evSubj")?.value||"국어"):""};
   const res=await generateCurriculumSentence(kind,kw,extra);
   if(kind==="analysis"){
    const item=doc.analysis[+targetKey];
    if(item){if(res.status)item.status=res.status;if(res.implication)item.implication=res.implication;}
   }else if(kind==="goal"){
    doc.goals[+targetKey]=res.text||"";
   }else if(kind==="priority"){
    const pr=doc.priorities[+targetKey];
    if(pr){if(res.focus)pr.focus=res.focus;if(res.action)pr.action=res.action;}
   }else if(kind==="special"){
    doc.specialFeature=res.text||"";
   }else if(kind==="classFeature"){
    const cls=targetKey==="batch"?classesOfGrade(curGradeStr())[0]:S.classes.find(c=>c.id===targetKey);
    if(cls&&res.text)cls.classFeature=res.text;
   }else if(kind==="evaluation"){
    geminiBusy=false;S.sample=false;save();render();
    const sInp=$("#evStd"), mInp=$("#evMethod");
    if(sInp&&res.standard)sInp.value=res.standard;
    if(mInp&&res.method)mInp.value=res.method;
    showToast("✔ 과정중심 평가요소·방법 문장을 생성했습니다. [추가] 버튼을 눌러 목록에 넣으세요.","ok");
    return;
   }
   S.sample=false;save();
   showToast("✔ AI 문장을 생성해 바로 반영했습니다. 필요하면 자유롭게 다듬어 쓰세요.","ok");
  }catch(e){
   showToast("⚠ AI 문장 생성 실패: "+e.message,"err");
  }finally{
   geminiBusy=false;render();
  }
 });

 // 탭 2: 시수 · 학교자율시간 · 학사일정
 const resetP=$("#resetGradePreset");
 if(resetP)resetP.onclick=()=>{
  const g=curGradeStr();
  if(!confirm(`${g}학년 시수 편제를 2022 개정 교육과정 표준으로 초기화할까요?`))return;
  const fresh=createGradeObj(g,false,S.school.events,S.school.dayAdjustments,semRange(1),semRange(2));
  S.grades[g].subjects=fresh.subjects;
  S.grades[g].periods=fresh.periods;
  syncGradeProgress(g);save();showToast(`✔ ${g}학년을 2022 개정 표준 편제로 초기화했습니다.`,"ok");render();
 };
 $$("[data-gperiod]").forEach(inp=>inp.onchange=()=>{
  curGradeObj().periods[+inp.dataset.gperiod]=Math.max(1,Math.min(7,+inp.value||5));
  S.sample=false;save();render();
 });
 $$("[data-subj]").forEach(inp=>inp.onchange=()=>{
  const gd=curGradeObj(), s=gd.subjects[+inp.dataset.subj];
  s[inp.dataset.k]=Math.max(0,Math.round(+inp.value||0));
  if(inp.dataset.k==="plan1"||inp.dataset.k==="plan2")syncGradeProgress(gd.grade);
  S.sample=false;save();render();
 });
 const autoTog=$("#autoToggle");
 if(autoTog)autoTog.onchange=()=>{
  const gd=curGradeObj();gd.autonomy.enabled=autoTog.checked;
  if(autoTog.checked&&!gd.subjects.some(s=>s.name==="학교자율시간")){
   const hrs=gd.autonomy.hours||GRADE_PRESETS_2022[gd.grade].autonomyMin||29;
   gd.subjects.push({name:"학교자율시간",group:"자율시간",base:0,delta:hrs,plan1:gd.autonomy.semester===1?hrs:0,plan2:gd.autonomy.semester===2?hrs:0,weekly:2,publisher:"해당 없음",competency:"학교자율 역량"});
  }else if(!autoTog.checked){
   gd.subjects=gd.subjects.filter(s=>s.name!=="학교자율시간");
  }
  syncGradeProgress(gd.grade);S.sample=false;save();render();
 };
 $$("[data-auto-f]").forEach(el=>el.onchange=()=>{
  const gd=curGradeObj(), f=el.dataset.autoF;
  gd.autonomy[f]=(f==="hours"||f==="semester")?+el.value:el.value;
  S.sample=false;save();render();
 });
 const autoAlloc=$("#autoAllocateHours");
 if(autoAlloc)autoAlloc.onclick=()=>{
  const gd=curGradeObj();
  gd.autonomy.enabled=true;
  const need=Math.max(1,+gd.autonomy.hours||GRADE_PRESETS_2022[gd.grade].autonomyMin||29);
  // 체육·음악·미술·창체 제외 주요 교과에서 20% 범위 내 균등 감축
  const donors=gd.subjects.filter(s=>["국어","사회","수학","과학","실과"].includes(s.name)&&s.base>0);
  // 먼저 기준시수로 리셋 후 감축
  donors.forEach(s=>{s.plan1=Math.round(s.base/2);s.plan2=s.base-s.plan1;});
  let left=need;
  let guard=0;
  while(left>0&&guard++<200){
   let progressed=false;
   for(const s of donors){
    if(left<=0)break;
    const ann=s.plan1+s.plan2;
    const minAllow=Math.ceil(s.base*0.81);
    if(ann>minAllow){
     if(gd.autonomy.semester===1&&s.plan1>0)s.plan1--;
     else if(s.plan2>0)s.plan2--;
     else s.plan1--;
     left--;progressed=true;
    }
   }
   if(!progressed)break;
  }
  let autoS=gd.subjects.find(s=>s.name==="학교자율시간");
  if(!autoS){autoS={name:"학교자율시간",group:"자율시간",base:0,delta:need,plan1:0,plan2:0,weekly:2,publisher:"해당 없음",competency:"학교자율 역량"};gd.subjects.push(autoS);}
  autoS.plan1=gd.autonomy.semester===1?need:0;
  autoS.plan2=gd.autonomy.semester===2?need:0;
  syncGradeProgress(gd.grade);S.sample=false;save();
  showToast(`✔ 교과별 ±20% 이내 감축으로 학교자율시간 ${need}시간을 자동 확보했습니다.`,"ok");render();
 };
 const addEv=$("#addEventBtn");
 if(addEv)addEv.onclick=()=>{
  const date=$("#evDate").value, name=$("#evName").value.trim(), type=$("#evType").value;
  if(!date||!name)return alert("날짜와 행사명을 입력하세요.");
  S.school.events.push({date,name,type});S.sample=false;save();render();
 };
 $$("[data-del-event]").forEach(b=>b.onclick=()=>{S.school.events.splice(+b.dataset.delEvent,1);save();render();});
 const addAdj=$("#addAdjBtn");
 if(addAdj)addAdj.onclick=()=>{
  const date=$("#adjDate").value, periods=+$("#adjPeriods").value, reason=$("#adjReason").value.trim();
  if(!date||!periods)return alert("날짜와 교시 수를 입력하세요.");
  const idx=S.school.dayAdjustments.findIndex(a=>a.date===date);
  const rec={date,periods,reason,extraSubjects:["국어","수학"]};
  if(idx>=0)S.school.dayAdjustments[idx]=rec;else S.school.dayAdjustments.push(rec);
  S.sample=false;save();render();
 };
 $$("[data-del-adj]").forEach(b=>b.onclick=()=>{S.school.dayAdjustments.splice(+b.dataset.delAdj,1);save();render();});

 // 탭 3: 시간표 · 전담 · 특별실
 const autoGen=$("#autoGenTT");
 if(autoGen)autoGen.onclick=()=>{
  const cs=curClassSem();
  undoStack.push(JSON.stringify({timetable:cs.timetable,assignments:cs.assignments}));
  const res=autoGenerateClassTimetable(curClass(),curSem());
  S.sample=false;save();
  showToast(res.unplaced.length?`⚠ ${res.unplaced.length}시간 미배치 (교시 수 확인)`:`✔ 전담·특별실 충돌을 피해 ${classLabel(curClass())} 시간표를 자동 생성했습니다. (전교 충돌 ${res.conflicts.length}건)`,res.conflicts.length?"warn":"ok");
  render();
 };
 const autoAsg=$("#autoAssignSpec");
 if(autoAsg)autoAsg.onclick=()=>{
  const cls=curClass(), gd=curGradeObj(), sem=curSem(), cs=curClassSem(cls,sem);
  let done=0, skip=0;
  for(let d=0;d<5;d++)for(let p=0;p<gd.periods[d];p++){
   const subj=cs.timetable[p]&&cs.timetable[p][d];if(!subj)continue;
   const t=S.teachers.find(x=>x.subject===subj);
   const r=S.rooms.find(x=>x.name===ROOM_FOR_SUBJECT[subj]);
   if(!t&&!r)continue;
   const reasons=assignmentConflictReasons(d,p,t?t.id:"",r?r.id:"",cls.id,sem);
   if(reasons.length){skip++;continue;}
   cs.assignments[d+"-"+p]={teacherId:t?t.id:"",roomId:r?r.id:""};done++;
  }
  save();showToast(`✔ 전담·특별실 ${done}칸 자동 지정 완료`+(skip?` (충돌 건너뜀 ${skip}칸)`:""),skip?"warn":"ok");render();
 };
 const autoAllSch=$("#autoAssignAllSchool");
 if(autoAllSch)autoAllSch.onclick=()=>{
  const sem=curSem();
  S.classes.forEach(c=>{
   if(+c.grade>=3)autoGenerateClassTimetable(c,sem);
  });
  const conf=allSchoolConflicts(sem);
  save();showToast(`✔ 전교 3~6학년 시간표 및 전담·특별실 일괄 재배정 완료 (충돌 ${conf.length}건)`,conf.length?"warn":"ok");render();
 };
 const undoBtn=$("#undoTT");
 if(undoBtn)undoBtn.onclick=()=>{
  if(!undoStack.length)return;
  const prev=JSON.parse(undoStack.pop()), cs=curClassSem();
  cs.timetable=prev.timetable;cs.assignments=prev.assignments||{};save();render();
 };
 const clearBtn=$("#clearTT");
 if(clearBtn)clearBtn.onclick=()=>{
  if(!confirm("현재 학급의 기초시간표를 비울까요?"))return;
  const cs=curClassSem();
  undoStack.push(JSON.stringify({timetable:cs.timetable,assignments:cs.assignments}));
  cs.timetable=makeEmptyTimetable();cs.assignments={};save();render();
 };
 const mSubj=$("#modeSubjBtn"), mAsg=$("#modeAsgBtn");
 if(mSubj)mSubj.onclick=()=>{assignMode=false;render();};
 if(mAsg)mAsg.onclick=()=>{assignMode=true;selChip=null;selCell=null;render();};
 const selT=$("#selAsgTeacher"), selR=$("#selAsgRoom");
 if(selT)selT.onchange=()=>{assignTeacherId=selT.value;};
 if(selR)selR.onchange=()=>{assignRoomId=selR.value;};

 const addT=$("#addTeacherBtn");
 if(addT)addT.onclick=()=>{
  const name=$("#newTName").value.trim();if(!name)return alert("전담교사 성명을 입력하세요.");
  S.teachers.push({id:"t"+Date.now(),name,subject:$("#newTSubj").value,grades:["3","4","5","6"],maxWeekly:+$("#newTMax").value||21});
  save();render();
 };
 $$("[data-del-teacher]").forEach(b=>b.onclick=()=>{
  const id=b.dataset.delTeacher;
  S.classes.forEach(c=>[1,2].forEach(sm=>Object.values(curClassSem(c,sm).assignments||{}).forEach(a=>{if(a&&a.teacherId===id)a.teacherId="";})));
  S.teachers=S.teachers.filter(t=>t.id!==id);save();render();
 });
 const addR=$("#addRoomBtn");
 if(addR)addR.onclick=()=>{
  const name=$("#newRName").value.trim();if(!name)return alert("특별실 이름을 입력하세요.");
  S.rooms.push({id:"r"+Date.now(),name,capacity:Math.max(1,+$("#newRCap").value||1)});save();render();
 };
 $$("[data-del-room]").forEach(b=>b.onclick=()=>{
  const id=b.dataset.delRoom;
  S.classes.forEach(c=>[1,2].forEach(sm=>Object.values(curClassSem(c,sm).assignments||{}).forEach(a=>{if(a&&a.roomId===id)a.roomId="";})));
  S.rooms=S.rooms.filter(r=>r.id!==id);save();render();
 });
 const selWk=$("#selWeekStart");
 if(selWk)selWk.onchange=()=>{subTab.weekStart=selWk.value;render();};

 // 시간표 드래그&드롭 / 클릭 배치
 let dragInfo=null;
 $$("[data-chip]").forEach(ch=>{
  ch.ondragstart=()=>{dragInfo={type:"chip",subj:ch.dataset.chip};};
  ch.onclick=()=>{selChip=selChip===ch.dataset.chip?null:ch.dataset.chip;selCell=null;assignMode=false;render();};
 });
 $$("[data-cell]").forEach(cell=>{
  const [d,p]=cell.dataset.cell.split("-").map(Number);
  cell.ondragstart=()=>{dragInfo={type:"cell",d,p};};
  cell.ondragover=e=>e.preventDefault();
  cell.ondrop=e=>{
   e.preventDefault();if(!dragInfo)return;
   const cs=curClassSem();
   undoStack.push(JSON.stringify({timetable:cs.timetable,assignments:cs.assignments}));
   if(dragInfo.type==="chip"){cs.timetable[p][d]=dragInfo.subj;}
   else if(dragInfo.type==="cell"){
    const tmp=cs.timetable[p][d];cs.timetable[p][d]=cs.timetable[dragInfo.p][dragInfo.d];cs.timetable[dragInfo.p][dragInfo.d]=tmp;
   }
   dragInfo=null;S.sample=false;save();render();
  };
  cell.onclick=()=>{
   const cls=curClass(), sem=curSem(), cs=curClassSem(cls,sem), key=d+"-"+p;
   if(assignMode){
    if(!cs.timetable[p][d])return showToast("⚠ 먼저 과목을 넣은 뒤 전담·특별실을 지정하세요.","warn");
    if(!assignTeacherId&&!assignRoomId){delete cs.assignments[key];save();showToast("✔ 해당 칸의 전담·특별실 지정을 해제했습니다.","info");render();return;}
    const reasons=assignmentConflictReasons(d,p,assignTeacherId,assignRoomId,cls.id,sem);
    if(reasons.length)return showToast("⚠ "+reasons.join(" "),"err");
    cs.assignments[key]={teacherId:assignTeacherId,roomId:assignRoomId};save();showToast("✔ 전담·특별실을 지정했습니다.","ok");render();return;
   }
   if(selChip){
    undoStack.push(JSON.stringify({timetable:cs.timetable,assignments:cs.assignments}));
    cs.timetable[p][d]=selChip;selChip=null;S.sample=false;save();render();return;
   }
   if(selCell){
    const[sd,sp]=selCell;
    if(sd===d&&sp===p){selCell=null;render();return;}
    undoStack.push(JSON.stringify({timetable:cs.timetable,assignments:cs.assignments}));
    const tmp=cs.timetable[p][d];cs.timetable[p][d]=cs.timetable[sp][sd];cs.timetable[sp][sd]=tmp;
    selCell=null;S.sample=false;save();render();return;
   }
   if(cs.timetable[p][d]){selCell=[d,p];render();}
  };
 });
 const trash=$("#trash");
 if(trash){
  trash.ondragover=e=>e.preventDefault();
  trash.ondrop=e=>{
   e.preventDefault();
   if(dragInfo&&dragInfo.type==="cell"){
    const cs=curClassSem();
    undoStack.push(JSON.stringify({timetable:cs.timetable,assignments:cs.assignments}));
    cs.timetable[dragInfo.p][dragInfo.d]="";delete cs.assignments[dragInfo.d+"-"+dragInfo.p];
    dragInfo=null;save();render();
   }
  };
 }

 // 탭 4: 창체 3영역
 $$("[data-cr-dom]").forEach(inp=>inp.onchange=()=>{
  const [idx,k]=inp.dataset.crDom.split(":");
  const d=curGradeObj().creative.domains[+idx];
  d[k]=k==="detail"?inp.value:Math.max(0,+inp.value||0);
  S.sample=false;save();render();
 });
 $$("[data-cr-sample]").forEach(b=>b.onclick=()=>{
  const [dom,title]=b.dataset.crSample.split("|");
  curGradeObj().creative.activities.push({sem:curSem(),month:curSem()===1?"4월":"10월",domain:dom,subarea:"",title,hours:2,note:"예시추가"});
  S.sample=false;save();render();
 });
 const addCr=$("#addCrActBtn");
 if(addCr)addCr.onclick=()=>{
  const title=$("#crTitle").value.trim();if(!title)return alert("활동명을 입력하세요.");
  curGradeObj().creative.activities.push({
   sem:+$("#crSem").value,month:$("#crMonth").value.trim()||"3월",domain:$("#crDom").value,
   subarea:"",title,hours:Math.max(1,+$("#crHours").value||1),note:$("#crNote").value.trim()
  });
  S.sample=false;save();render();
 };
 $$("[data-del-cract]").forEach(b=>b.onclick=()=>{curGradeObj().creative.activities.splice(+b.dataset.delCract,1);save();render();});

 // 6단계: 교육과정 내용에 어울리게 진도·안전(51)·범교과 일괄 재분배
 const redistBtn=$("#redistributeCurrBtn");
 if(redistBtn)redistBtn.onclick=()=>{
  pushGlobalSnapshot("6단계 교육과정 내용 재분배");
  const cls=curClass();
  const r=redistributeCurriculumByContent(cls);
  showToast(`✔ ${classLabel(cls)} 교육과정 내용에 어울리게 재분배 완료! (1·2학기 진도 ${r.progressCount}차시 · 안전 ${r.safetyCount}차시 · 범교과 ${r.topicCount}건 · Ctrl+Z 되돌리기 가능)`,"ok");
  render();
 };

 // 탭 5: 안전 51차시 & 범교과
 const autoSaf=$("#autoAssignSafety");
 if(autoSaf)autoSaf.onclick=()=>{
  const cls=curClass(), gd=curGradeObj();
  autoPopulateSafetyAndTopics(curClassSem(cls,1).progress,gd.safety.targets,gd.topics,1);
  autoPopulateSafetyAndTopics(curClassSem(cls,2).progress,gd.safety.targets,gd.topics,2);
  S.sample=false;save();showToast("✔ 1·2학기 진도에 안전교육 7대 표준안 부족 차시를 자동 배정했습니다.","ok");render();
 };
 const addDr=$("#addDrillBtn");
 if(addDr)addDr.onclick=()=>{
  const v=$("#newDrill").value.trim();if(!v)return;
  curGradeObj().safety.drills.push(v);S.sample=false;save();render();
 };
 $$("[data-del-drill]").forEach(b=>b.onclick=()=>{curGradeObj().safety.drills.splice(+b.dataset.delDrill,1);save();render();});
 $$("[data-unassign-safety]").forEach(b=>b.onclick=()=>{
  const[sm,id]=b.dataset.unassignSafety.split(":").map(Number);
  const p=(curClassSem(curClass(),sm).progress||[]).find(x=>x.id===id);
  if(p){p.safetyId="";p.safetySub="";save();render();}
 });
 const autoTop=$("#autoAssignTopicsBtn");
 if(autoTop)autoTop.onclick=()=>{
  const cls=curClass(), gd=curGradeObj();
  autoPopulateSafetyAndTopics(curClassSem(cls,1).progress,{},gd.topics,1);
  autoPopulateSafetyAndTopics(curClassSem(cls,2).progress,{},gd.topics,2);
  S.sample=false;save();showToast("✔ 범교과·의무교육 부족 차시를 자동 배정했습니다.","ok");render();
 };
 const loadPre=$("#loadAllPresetsBtn");
 if(loadPre)loadPre.onclick=()=>{
  const gd=curGradeObj();
  CROSS_CURRICULAR_PRESETS.forEach(pr=>{
   if(!gd.topics.some(t=>t.name===pr.name))gd.topics.push(clone(pr));
  });
  save();showToast("✔ 10대 범교과 및 법정의무교육 15종 표준 프리셋을 탑재했습니다.","ok");render();
 };
 $$("[data-topic-req]").forEach(inp=>inp.onchange=()=>{curGradeObj().topics[+inp.dataset.topicReq].req=Math.max(0,+inp.value||0);save();render();});
 $$("[data-topic-kw]").forEach(inp=>inp.onchange=()=>{curGradeObj().topics[+inp.dataset.topicKw].kw=inp.value;save();});
 $$("[data-del-topic]").forEach(b=>b.onclick=()=>{curGradeObj().topics.splice(+b.dataset.delTopic,1);save();render();});
 const addTop=$("#addTopicBtn");
 if(addTop)addTop.onclick=()=>{
  const name=$("#newTopicName").value.trim();if(!name)return alert("주제명을 입력하세요.");
  curGradeObj().topics.push({name,cat:$("#newTopicCat").value,req:+$("#newTopicReq").value||2,kw:$("#newTopicKw").value.trim()||name.replace("교육","")});
  save();render();
 };
 $$("[data-unassign-topic]").forEach(b=>b.onclick=()=>{
  const parts=b.dataset.unassignTopic.split(":");
  const sm=+parts[0], id=+parts[1], tName=parts.slice(2).join(":");
  const p=(curClassSem(curClass(),sm).progress||[]).find(x=>x.id===id);
  if(p){p.tags=(p.tags||[]).filter(x=>x!==tName);save();render();}
 });

 // 탭 6: 진도표 · 출판사 · 프로젝트
 $$("[data-pub-idx]").forEach(sel=>sel.onchange=()=>{curGradeObj().subjects[+sel.dataset.pubIdx].publisher=sel.value;save();render();});
 const ps=$("#progSubjSel");if(ps)ps.onchange=()=>{progSubject=ps.value;render();};
 $$("[data-prog-unit]").forEach(inp=>inp.onchange=()=>{const p=curClassSem().progress.find(x=>x.id===+inp.dataset.progUnit);if(p){p.unit=inp.value;save();}});
 $$("[data-prog-title]").forEach(inp=>inp.onchange=()=>{const p=curClassSem().progress.find(x=>x.id===+inp.dataset.progTitle);if(p){p.title=inp.value;save();}});
 $$("[data-edit-tags]").forEach(b=>b.onclick=()=>{modalState={type:"tags",progId:+b.dataset.editTags};render();});

 const addPrj=$("#addProjBtn");
 if(addPrj)addPrj.onclick=()=>{
  const title=$("#newProjTitle").value.trim();if(!title)return alert("프로젝트 주제를 입력하세요.");
  const gd=curGradeObj(), id=Math.max(0,...gd.projects.map(p=>p.id))+1;
  gd.projects.push({id,title,target:+$("#newProjTarget").value||30,term:curSem()+"학기",competency:$("#newProjComp").value.trim(),ids:[]});
  curProjectId=id;save();render();
 };
 const selPrj=$("#selProjId");if(selPrj)selPrj.onchange=()=>{curProjectId=+selPrj.value;render();};
 const delPrj=$("#delProjBtn");
 if(delPrj)delPrj.onclick=()=>{
  const gd=curGradeObj();gd.projects=gd.projects.filter(p=>p.id!==curProjectId);
  curProjectId=gd.projects[0]?gd.projects[0].id:0;save();render();
 };
 const autoPrj=$("#projAutoPickBtn");
 if(autoPrj)autoPrj.onclick=()=>{
  const kw=$("#projKwInp").value.trim();if(!kw)return alert("추천 낱말을 입력하세요.");
  const gd=curGradeObj(), proj=gd.projects.find(p=>p.id===curProjectId);if(!proj)return;
  const kws=kw.split(",").map(x=>x.trim()).filter(Boolean);
  const pool=[...(curClassSem(curClass(),1).progress||[]),...(curClassSem(curClass(),2).progress||[])].filter(p=>!p.excess);
  let added=0;
  for(const p of pool){
   if(proj.ids.length>=proj.target)break;
   if(!proj.ids.includes(p.id)&&kws.some(k=>(p.title||"").includes(k))){proj.ids.push(p.id);added++;}
  }
  save();showToast(`✔ "${kw}" 관련 차시 ${added}개를 프로젝트에 묶었습니다.`,"ok");render();
 };
 $$("[data-proj-rem]").forEach(b=>b.onclick=()=>{
  const proj=curGradeObj().projects.find(p=>p.id===curProjectId);
  if(proj){proj.ids=proj.ids.filter(id=>id!==+b.dataset.projRem);save();render();}
 });

 // 탭 7: 5장 학년교육과정 편집
 $$("[data-ana]").forEach(inp=>inp.onchange=()=>{
  const[i,k]=inp.dataset.ana.split(":");curGradeObj().curriculumDoc.analysis[+i][k]=inp.value;save();
 });
 $$("[data-del-ana]").forEach(b=>b.onclick=()=>{curGradeObj().curriculumDoc.analysis.splice(+b.dataset.delAna,1);save();render();});
 const addAna=$("#addAnaBtn");
 if(addAna)addAna.onclick=()=>{
  const cat=$("#newAnaCat").value.trim()||"실태", st=$("#newAnaSt").value.trim();if(!st)return;
  curGradeObj().curriculumDoc.analysis.push({cat,status:st,implication:""});save();render();
 };
 $$("[data-goal]").forEach(inp=>inp.onchange=()=>{curGradeObj().curriculumDoc.goals[+inp.dataset.goal]=inp.value;save();});
 const slgInp=$("#gradeSloganInp");if(slgInp)slgInp.onchange=()=>{curGradeObj().curriculumDoc.slogan=slgInp.value;save();};
 const boyInp=$("#boyCountInp");if(boyInp)boyInp.onchange=()=>{curGradeObj().curriculumDoc.boyCount=Math.max(0,+boyInp.value||0);save();};
 const girlInp=$("#girlCountInp");if(girlInp)girlInp.onchange=()=>{curGradeObj().curriculumDoc.girlCount=Math.max(0,+girlInp.value||0);save();};
 const sfInp=$("#specialFeatureInp");if(sfInp)sfInp.onchange=()=>{curGradeObj().curriculumDoc.specialFeature=sfInp.value;save();};
 $$("[data-prio]").forEach(inp=>inp.onchange=()=>{
  const[i,k]=inp.dataset.prio.split(":");curGradeObj().curriculumDoc.priorities[+i][k]=inp.value;save();
 });
 $$("[data-cls-f]").forEach(inp=>inp.onchange=()=>{
  const[cid,k]=inp.dataset.clsF.split(":");const c=S.classes.find(x=>x.id===cid);if(c){c[k]=inp.value;save();}
 });
 const addFt=$("#addFtBtn");
 if(addFt)addFt.onclick=()=>{
  const place=$("#ftPlace").value.trim();if(!place)return alert("장소를 입력하세요.");
  curGradeObj().curriculumDoc.fieldTrips.push({date:$("#ftDate").value,place,theme:$("#ftTheme").value.trim(),hours:$("#ftHours").value.trim()||"6시간",transport:"전세버스",buses:"2대"});
  save();render();
 };
 $$("[data-del-ft]").forEach(b=>b.onclick=()=>{curGradeObj().curriculumDoc.fieldTrips.splice(+b.dataset.delFt,1);save();render();});
 // 6단계 원클릭 영역별 수행평가 빌더 (할루시네이션 0% — 2022 원문 · 초등 과정중심평가 지침)
 $$("[data-eb-subj]").forEach(b=>b.onclick=()=>{
  const subj=b.dataset.ebSubj;
  evalBuilder.subject=subj;evalBuilder.domain="";evalBuilder.unit="";evalBuilder.selectedStds=[];
  evalBuilder.element="";evalBuilder.levels={very:"",good:"",normal:"",effort:""};
  const guide=ASSESSMENT_GUIDE_BY_SUBJECT[subj];
  if(guide&&guide.methods&&guide.methods.length)evalBuilder.methods=guide.methods.slice(0,2);
  render();
 });
 $$("[data-eb-dom]").forEach(b=>b.onclick=()=>{
  evalBuilder.domain=b.dataset.ebDom;evalBuilder.selectedStds=[];
  evalBuilder.element="";evalBuilder.levels={very:"",good:"",normal:"",effort:""};
  render();
 });
 $$("[data-eb-unit]").forEach(b=>b.onclick=()=>{
  evalBuilder.unit=b.dataset.ebUnit;render();
 });
 const ebUnitInp=$("#ebUnitInp");if(ebUnitInp)ebUnitInp.onchange=()=>{evalBuilder.unit=ebUnitInp.value;};
 const ebElemInp=$("#ebElementInp");if(ebElemInp)ebElemInp.onchange=()=>{evalBuilder.element=ebElemInp.value;};
 const ebLvV=$("#ebLvVery");if(ebLvV)ebLvV.onchange=()=>{evalBuilder.levels.very=ebLvV.value;};
 const ebLvG=$("#ebLvGood");if(ebLvG)ebLvG.onchange=()=>{evalBuilder.levels.good=ebLvG.value;};
 const ebLvN=$("#ebLvNormal");if(ebLvN)ebLvN.onchange=()=>{evalBuilder.levels.normal=ebLvN.value;};
 const ebLvE=$("#ebLvEffort");if(ebLvE)ebLvE.onchange=()=>{evalBuilder.levels.effort=ebLvE.value;};
 $$("[data-eb-scale]").forEach(b=>b.onclick=()=>{
  evalBuilder.scale=b.dataset.ebScale;
  if(evalBuilder.scale==="3")evalBuilder.levels.normal="";
  render();
 });
 $$("[data-eb-std]").forEach(cb=>cb.onchange=()=>{
  const g=curGradeStr(), gd=curGradeObj(), band=bandKeyOf(g);
  const isAutoSubj=(evalBuilder.subject==="학교자율시간");
  const stds=isAutoSubj
   ?[`[${g}자율] ${gd.autonomy.title||"학교자율시간"} 활동에 주도적으로 참여하고 산출물을 공유한다.`]
   :((STANDARDS_DB_2022[band]&&STANDARDS_DB_2022[band][evalBuilder.subject]&&STANDARDS_DB_2022[band][evalBuilder.subject][evalBuilder.domain])||[]);
  const st=stds[+cb.dataset.ebStd];if(!st)return;
  if(cb.checked&&!evalBuilder.selectedStds.includes(st))evalBuilder.selectedStds.push(st);
  if(!cb.checked)evalBuilder.selectedStds=evalBuilder.selectedStds.filter(x=>x!==st);
 });
 $$("[data-eb-method]").forEach(b=>b.onclick=()=>{
  const m=b.dataset.ebMethod;
  if(evalBuilder.methods.includes(m))evalBuilder.methods=evalBuilder.methods.filter(x=>x!==m);
  else evalBuilder.methods.push(m);
  render();
 });
 $$("[data-eb-sem]").forEach(b=>b.onclick=()=>{evalBuilder.sem=b.dataset.ebSem;render();});
 $$("[data-eb-timing]").forEach(b=>b.onclick=()=>{evalBuilder.timing=b.dataset.ebTiming;render();});
 const ebAutoRubric=$("#ebAutoRubricBtn");
 if(ebAutoRubric)ebAutoRubric.onclick=()=>{
  if(!evalBuilder.selectedStds.length){showToast("⚠ 먼저 ④ 2022 개정 성취기준 원문을 1개 이상 체크해 주세요.","warn");return;}
  const unit=($("#ebUnitInp")?.value||evalBuilder.unit||"").trim();
  const method=evalBuilder.methods.length?evalBuilder.methods.join("·"):"관찰평가·서술·논술형";
  const res=buildRuleRubricFromStandard(evalBuilder.selectedStds[0],evalBuilder.subject,evalBuilder.domain,unit,method);
  const lv=res.levels||{};
  evalBuilder.element=res.element||"";
  evalBuilder.lessonLink=res.lessonLink||"";
  evalBuilder.levels={very:lv.very||"",good:lv.good||"",normal:"",effort:lv.effort||""};
  showToast("✔ 선택한 성취기준 원문 기반 평가요소·수업연계·상·중·하 기준을 자동 생성했습니다.","ok");
  render();
 };
 const ebAiRubric=$("#ebAiRubricBtn");
 if(ebAiRubric)ebAiRubric.onclick=async()=>{
  if(!geminiKey()){modalState={type:"api"};render();return;}
  if(!evalBuilder.selectedStds.length){showToast("⚠ 먼저 ④ 2022 개정 성취기준 원문을 1개 이상 체크해 주세요.","warn");return;}
  const unit=($("#ebUnitInp")?.value||evalBuilder.unit||"").trim();
  const method=evalBuilder.methods.length?evalBuilder.methods.join("·"):"관찰평가·서술·논술형";
  geminiBusy=true;render();
  try{
   const res=await generateRubricWithGemini(evalBuilder.subject,evalBuilder.domain,unit,evalBuilder.selectedStds.join(" / "),method);
   const lv=res.levels||{};
   if(res.element)evalBuilder.element=res.element;
   if(res.lessonLink)evalBuilder.lessonLink=res.lessonLink;
   evalBuilder.levels={
    very:lv.very||evalBuilder.levels.very,
    good:lv.good||evalBuilder.levels.good,
    normal:"",
    effort:lv.effort||evalBuilder.levels.effort
   };
   showToast("✔ 성취기준 원문 범위 내에서 AI가 수업·평가 연계 및 상·중·하 기준을 다듬었습니다.","ok");
  }catch(e){
   showToast("⚠ AI 성취수준 생성 실패: "+e.message,"err");
  }finally{
   geminiBusy=false;render();
  }
 };
 const ebAdd=$("#ebAddBtn");
 if(ebAdd)ebAdd.onclick=()=>{
  const unit=($("#ebUnitInp")?.value||evalBuilder.unit||"").trim();
  let element=($("#ebElementInp")?.value||evalBuilder.element||"").trim();
  let lessonLink=($("#ebLessonLinkInp")?.value||evalBuilder.lessonLink||"").trim();
  if(!evalBuilder.selectedStds.length){showToast("⚠ ④ 실제 2022 개정 성취기준 원문을 1개 이상 체크해 주세요.","warn");return;}
  const method=evalBuilder.methods.length?evalBuilder.methods.join("·"):"관찰평가·서술·논술형";
  let lv={
   very:($("#ebLvVery")?.value||evalBuilder.levels.very||"").trim(),
   good:($("#ebLvGood")?.value||evalBuilder.levels.good||"").trim(),
   normal:"",
   effort:($("#ebLvEffort")?.value||evalBuilder.levels.effort||"").trim()
  };
  if(!lv.very&&!lv.good&&!lv.effort){
   const auto=buildRuleRubricFromStandard(evalBuilder.selectedStds[0],evalBuilder.subject,evalBuilder.domain,unit,method);
   const alv=auto.levels||{};
   if(!element)element=auto.element||"";
   if(!lessonLink)lessonLink=auto.lessonLink||"";
   lv={very:alv.very||"",good:alv.good||"",normal:"",effort:alv.effort||""};
  }
  if(!lessonLink)lessonLink=buildRuleLessonLink(evalBuilder.subject,evalBuilder.domain,unit,method,evalBuilder.selectedStds[0]);
  curGradeObj().curriculumDoc.evaluations.push({
   subject:evalBuilder.subject,
   sem:evalBuilder.sem,
   domain:evalBuilder.domain||"핵심영역",
   unit:unit||"-",
   standard:evalBuilder.selectedStds.join(" / "),
   element,
   lessonLink,
   method,
   timing:evalBuilder.timing||"수시",
   scale:"3",
   levels:lv
  });
  evalBuilder.selectedStds=[];evalBuilder.element="";evalBuilder.lessonLink="";evalBuilder.levels={very:"",good:"",normal:"",effort:""};
  S.sample=false;save();
  showToast(`✔ ${evalBuilder.subject} [${evalBuilder.domain}] 영역 과정중심 수행평가(상·중·하)를 추가했습니다.`,"ok");
  render();
 };
 $$("[data-del-evplan]").forEach(b=>b.onclick=()=>{curGradeObj().curriculumDoc.evaluations.splice(+b.dataset.delEvplan,1);save();render();});

 // 5단계: 연간시간표 설정 (과목 칩 드래그 투입 + 부족 시수 하이라이트 + 작은 시간표 클릭/드래그 자리바꾸기 + 하루 통째로 맞바꾸기 + 주간학습안내 연동)
 $$("[data-ae-drag]").forEach(el=>{
  el.ondragstart=e=>{
   e.dataTransfer.effectAllowed="copy";
   e.dataTransfer.setData("text/plain","brush|"+el.dataset.aeDrag);
  };
 });
 // 통계표 과목 헤더: 클릭 시 부족 시수 보충 추천 칸 하이라이트, 드래그 시 바로 투입
 $$("[data-ae-hl]").forEach(el=>{
  el.onclick=()=>{
   const nm=el.dataset.aeHl;
   annualState.hlDeficit=(annualState.hlDeficit===nm)?"":nm;
   annualState.selCell="";annualState.selDay="";
   render();
  };
 });
 $$("[data-ae-brush]").forEach(el=>{
  el.setAttribute("draggable","true");
  el.ondragstart=e=>{
   e.dataTransfer.effectAllowed="copy";
   e.dataTransfer.setData("text/plain","brush|"+el.dataset.aeBrush);
  };
 });
 $$("[data-ae-page]").forEach(b=>b.onclick=()=>{annualState.page=+b.dataset.aePage;annualState.selCell="";annualState.selDay="";render();});
 const aePrev=$("#aePrevPage"), aeNext=$("#aeNextPage");
 if(aePrev)aePrev.onclick=()=>{annualState.page=Math.max(0,annualState.page-1);annualState.selCell="";annualState.selDay="";render();};
 if(aeNext)aeNext.onclick=()=>{annualState.page=annualState.page+1;annualState.selCell="";annualState.selDay="";render();};
 const aeCancelSwap=$("#aeCancelSwapBtn");
 if(aeCancelSwap)aeCancelSwap.onclick=()=>{annualState.selCell="";render();};
 const aeCancelHl=$("#aeCancelHlBtn");
 if(aeCancelHl)aeCancelHl.onclick=()=>{annualState.hlDeficit="";render();};
 const aeCancelDay=$("#aeCancelDayBtn");
 if(aeCancelDay)aeCancelDay.onclick=()=>{annualState.selDay="";render();};

 // 요일 제목 클릭: 두 날짜 하루 통째로 맞바꾸기
 $$("[data-ae-day]").forEach(th=>{
  const iso=th.dataset.aeDay;
  th.onclick=()=>{
   annualState.selCell="";annualState.hlDeficit="";
   if(!annualState.selDay){
    annualState.selDay=iso;
    render();
    return;
   }
   if(annualState.selDay===iso){
    annualState.selDay="";
    render();
    return;
   }
   const d1=annualState.selDay;
   const cnt=swapAnnualDays(curClass(),curSem(),d1,iso);
   annualState.selDay="";
   showToast(`✔ ${d1.slice(5)} ↔ ${iso.slice(5)} 하루 수업 ${cnt}교시를 통째로 맞바꿨습니다 (Ctrl+Z로 되돌리기 가능).`,"ok");
   render();
  };
 });

 $$("[data-ae-cell]").forEach(td=>{
  const cellKey=td.dataset.aeCell;
  const [iso,pStr]=cellKey.split("|");
  const p=+pStr;
  // 클릭: 보충 하이라이트 모드면 즉시 해당 과목으로 채우기, 아니면 작은 시간표 내 바로 순서 바꾸기
  td.onclick=()=>{
   if(annualState.hlDeficit&&td.dataset.aeCand==="1"){
    setAnnualCell(curClass(),curSem(),iso,p,annualState.hlDeficit,"");
    showToast(`✔ ${iso.slice(5)} ${p+1}교시에 [${annualState.hlDeficit}] 보충 수업을 반영했습니다 (Ctrl+Z 되돌리기 가능).`,"ok");
    render();
    return;
   }
   if(!annualState.selCell){
    annualState.selCell=cellKey;
    annualState.selDay="";
    render();
    return;
   }
   if(annualState.selCell===cellKey){
    annualState.selCell="";
    render();
    return;
   }
   const [i1,p1]=annualState.selCell.split("|");
   swapAnnualCells(curClass(),curSem(),i1,+p1,iso,p);
   annualState.selCell="";
   showToast(`✔ ${i1.slice(5)} ${+p1+1}교시 ↔ ${iso.slice(5)} ${p+1}교시 순서를 바꿨습니다.`,"ok");
   render();
  };
  // 드래그: 셀↔셀 맞바꾸기 및 위 과목칩 드래그 투입
  td.ondragstart=e=>{
   e.dataTransfer.effectAllowed="move";
   e.dataTransfer.setData("text/plain","cell|"+cellKey);
  };
  td.ondragover=e=>{e.preventDefault();td.classList.add("ae-c-drop");};
  td.ondragleave=()=>td.classList.remove("ae-c-drop");
  td.ondrop=e=>{
   e.preventDefault();
   td.classList.remove("ae-c-drop");
   const raw=e.dataTransfer.getData("text/plain")||"";
   if(raw.startsWith("brush|")){
    const [,subj,crDom]=raw.split("|");
    setAnnualCell(curClass(),curSem(),iso,p,subj,crDom||"");
    annualState.selCell="";
    render();
   }else if(raw.startsWith("cell|")){
    const [,i1,p1]=raw.split("|");
    if(swapAnnualCells(curClass(),curSem(),i1,+p1,iso,p)){
     annualState.selCell="";
     showToast(`✔ ${i1.slice(5)} ${+p1+1}교시 ↔ ${iso.slice(5)} ${p+1}교시 순서를 바꿨습니다.`,"ok");
     render();
    }
   }
  };
 });

 const aeAuto=$("#aeAutoBalanceBtn");
 if(aeAuto)aeAuto.onclick=()=>{
  pushGlobalSnapshot(`${curSem()}학기 연간시수 자동맞추기`);
  const res=autoBalanceAnnualTimetable(curClass(),curSem());
  S.sample=false;save();
  showToast(res.changed>0?`✔ ${curSem()}학기 연간시간표 ${res.changed}칸을 자동 조정해 교과별 시수를 맞췄습니다 (Ctrl+Z 되돌리기 가능).`:`✔ ${curSem()}학기 연간시수가 이미 기준과 일치합니다.`,"ok");
  render();
 };
 const aeCopy=$("#aeCopyGradeBtn");
 if(aeCopy)aeCopy.onclick=()=>{
  const cls=curClass(), sem=curSem(), cs=curClassSem(cls,sem);
  const others=classesOfGrade(cls.grade).filter(c=>c.id!==cls.id);
  if(!others.length){showToast("동학년 다른 학급이 없습니다.","info");return;}
  if(!confirm(`${classLabel(cls)}의 ${sem}학기 연간시간표 수정 내역을 ${cls.grade}학년 다른 ${others.length}개 반에도 일괄 적용할까요?`))return;
  pushGlobalSnapshot("동학년 전 반 연간시간표 일괄적용");
  others.forEach(oc=>{curClassSem(oc,sem).annualOverrides=clone(cs.annualOverrides||{});});
  S.sample=false;invalidateCache();save();
  showToast(`✔ ${cls.grade}학년 전 학급(${others.length+1}반)에 ${sem}학기 연간시간표를 일괄 적용했습니다.`,"ok");
  render();
 };
 const aeApplyRng=$("#aeApplyBaseRangeBtn");
 if(aeApplyRng)aeApplyRng.onclick=()=>{
  const rs=$("#aeRangeStart")?.value||"", re=$("#aeRangeEnd")?.value||"";
  if(!validDateStr(rs)||!validDateStr(re)||rs>re){showToast("⚠ 올바른 시작일·종료일을 선택해 주세요.","warn");return;}
  pushGlobalSnapshot("기초시간표 구간 초기화");
  annualState.rangeStart=rs;annualState.rangeEnd=re;
  const cs=curClassSem(curClass(),curSem());
  let cleared=0;
  Object.keys(cs.annualOverrides||{}).forEach(iso=>{
   if(iso>=rs&&iso<=re){cleared+=Object.keys(cs.annualOverrides[iso]).length;delete cs.annualOverrides[iso];}
  });
  S.sample=false;invalidateCache();save();
  showToast(`✔ ${rs} ~ ${re} 구간에 기초시간표를 적용했습니다 (수정 내역 ${cleared}칸 초기화).`,"ok");
  render();
 };
 const aeAddAdj=$("#aeAddAdjBtn");
 if(aeAddAdj)aeAddAdj.onclick=()=>{
  const date=$("#aeAdjDate")?.value||"", periods=Math.max(1,Math.min(8,+($("#aeAdjPeriods")?.value||4))), reason=($("#aeAdjReason")?.value||"").trim();
  if(!validDateStr(date)){showToast("⚠ 날짜를 선택해 주세요.","warn");return;}
  pushGlobalSnapshot("단축·연장수업 추가");
  S.school.dayAdjustments=(S.school.dayAdjustments||[]).filter(a=>a.date!==date);
  S.school.dayAdjustments.push({date,periods,reason,extraSubjects:[]});
  S.sample=false;invalidateCache();save();showToast(`✔ ${date} ${periods}교시 단축·연장수업을 반영했습니다.`,"ok");render();
 };
 $$("[data-ae-del-adj]").forEach(b=>b.onclick=()=>{
  pushGlobalSnapshot("단축·연장수업 삭제");
  S.school.dayAdjustments=(S.school.dayAdjustments||[]).filter(a=>a.date!==b.dataset.aeDelAdj);
  S.sample=false;invalidateCache();save();render();
 });
 const aeAddEv=$("#aeAddEvBtn");
 if(aeAddEv)aeAddEv.onclick=()=>{
  const date=$("#aeEvDate")?.value||"", name=($("#aeEvName")?.value||"").trim(), type=$("#aeEvType")?.value||"행사";
  if(!validDateStr(date)||!name){showToast("⚠ 행사 날짜와 이름을 입력해 주세요.","warn");return;}
  pushGlobalSnapshot("행사 일정 추가");
  S.school.events.push({date,name,type});
  S.sample=false;invalidateCache();save();showToast(`✔ ${date} [${type}] ${name} 일정을 추가했습니다.`,"ok");render();
 };
 $$("[data-ae-del-ev]").forEach(b=>b.onclick=()=>{
  pushGlobalSnapshot("행사 일정 삭제");
  const [dt,nm]=b.dataset.aeDelEv.split("|");
  S.school.events=(S.school.events||[]).filter(e=>!(e.date===dt&&e.name===nm));
  S.sample=false;invalidateCache();save();render();
 });

 // 5단계 주 클릭 → 주간학습안내 모달 열기 / 음영 ON·OFF / 시간표 연동 수정 / 준비물 자동추출 / 월별 인사말 / e알리미 복사 / HWPX / 바로 인쇄
 $$("[data-ae-open-week]").forEach(el=>{
  const openWk=()=>{
   const [weekMon,wkNoStr]=el.dataset.aeOpenWeek.split("|");
   toastMsg="";toastHtml="";
   modalState={type:"weeklyGuide",weekMon,wkNo:+wkNoStr||0,selSlot:""};
   render();
  };
  el.onclick=openWk;
  el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openWk();}};
 });
 if(modalState&&modalState.type==="weeklyGuide"){
  const saveWeeklyEditsFromDom=(silent)=>{
   const cls=curClass(), sem=curSem(), cs=curClassSem(cls,sem);
   const weekMon=modalState.weekMon;
   if(!cs.weeklyGuides)cs.weeklyGuides={};
   if(!cs.weeklyGuides[weekMon])cs.weeklyGuides[weekMon]={slotNotes:{},notice:""};
   const store=cs.weeklyGuides[weekMon];
   if(!store.slotNotes)store.slotNotes={};
   let updated=0;
   $$("tr[data-wg-row]").forEach(tr=>{
    const slotKey=tr.dataset.wgRow;
    const prId=tr.dataset.wgPrid||"";
    const subj=tr.dataset.wgSubj||"";
    const seq=+tr.dataset.wgSeq||0;
    const unitVal=(tr.querySelector(`[data-wg-unit="${slotKey}"]`)?.value||"").trim();
    const titleVal=(tr.querySelector(`[data-wg-title="${slotKey}"]`)?.value||"").trim();
    const noteVal=(tr.querySelector(`[data-wg-note="${slotKey}"]`)?.value||"").trim();
    store.slotNotes[slotKey]=noteVal;
    let pr=prId?(cs.progress||[]).find(x=>x.id===prId):null;
    if(!pr&&subj&&seq>0){
     pr=(cs.progress||[]).find(x=>!x.excess&&x.subject===subj&&x.seq===seq)||null;
    }
    if(pr){
     if(pr.unit!==unitVal||pr.title!==titleVal||pr.memo!==noteVal){
      pr.unit=unitVal;pr.title=titleVal;pr.memo=noteVal;updated++;
     }
    }else if(subj&&(unitVal||titleVal||noteVal)){
     if(!cs.progress)cs.progress=[];
     cs.progress.push({id:uid("pr"),subject:subj,seq:seq||1,unit:unitVal,title:titleVal,pages:"",safetyId:"",safetySub:"",tags:[],memo:noteVal,excess:false});
     updated++;
    }
   });
   const noticeEl=$("#wgNoticeInp");
   if(noticeEl)store.notice=noticeEl.value;
   S.sample=false;invalidateCache();save();
   if(!silent)showToast(`✔ ${modalState.wkNo?modalState.wkNo+"주 ":""}주간학습안내 수정 내용을 반영했습니다${updated?` (진도·비고 ${updated}건 반영)`:""}.`,"ok");
  };

  // 주간학습안내 창 내 시간표 클릭 스왑 / 드래그 스왑 / 과목 변경 → 5단계 작은 시간표 즉시 연동!
  $$("[data-wg-slot]").forEach(td=>{
   const sk=td.dataset.wgSlot;
   const [iso,pStr]=sk.split("|");
   const p=+pStr;
   td.onclick=()=>{
    saveWeeklyEditsFromDom(true);
    if(!modalState.selSlot){
     modalState.selSlot=sk;
     render();
     return;
    }
    if(modalState.selSlot===sk){
     modalState.selSlot="";
     render();
     return;
    }
    const [i1,p1]=modalState.selSlot.split("|");
    if(swapAnnualCells(curClass(),curSem(),i1,+p1,iso,p)){
     modalState.selSlot="";
     showToast(`✔ ${i1.slice(5)} ${+p1+1}교시 ↔ ${iso.slice(5)} ${p+1}교시 순서를 변경했습니다 (5단계 연간시간표 자동 연동).`,"ok");
     render();
    }
   };
   td.ondragstart=e=>{
    e.dataTransfer.effectAllowed="move";
    e.dataTransfer.setData("text/plain","wgslot|"+sk);
   };
   td.ondragover=e=>{e.preventDefault();td.classList.add("wg-slot-drop");};
   td.ondragleave=()=>td.classList.remove("wg-slot-drop");
   td.ondrop=e=>{
    e.preventDefault();
    td.classList.remove("wg-slot-drop");
    const raw=e.dataTransfer.getData("text/plain")||"";
    if(raw.startsWith("wgslot|")){
     saveWeeklyEditsFromDom(true);
     const [,i1,p1]=raw.split("|");
     if(swapAnnualCells(curClass(),curSem(),i1,+p1,iso,p)){
      modalState.selSlot="";
      showToast(`✔ ${i1.slice(5)} ${+p1+1}교시 ↔ ${iso.slice(5)} ${p+1}교시 순서를 변경했습니다 (5단계 연간시간표 자동 연동).`,"ok");
      render();
     }
    }
   };
  });
  const wgApply=$("#wgSlotApplyBtn"), wgEv=$("#wgSlotEvBtn"), wgReset=$("#wgSlotResetBtn"), wgCancel=$("#wgSlotCancelBtn");
  if(wgApply&&modalState.selSlot)wgApply.onclick=()=>{
   saveWeeklyEditsFromDom(true);
   const [si,sp]=modalState.selSlot.split("|");
   const newSubj=$("#wgSlotSubjSel")?.value||"";
   if(newSubj){
    setAnnualCell(curClass(),curSem(),si,+sp,newSubj,"");
    modalState.selSlot="";
    showToast(`✔ ${si.slice(5)} ${+sp+1}교시를 [${newSubj}] 과목으로 변경했습니다 (5단계 연간시간표 자동 연동).`,"ok");
    render();
   }
  };
  if(wgEv&&modalState.selSlot)wgEv.onclick=()=>{
   saveWeeklyEditsFromDom(true);
   const [si,sp]=modalState.selSlot.split("|");
   setAnnualCell(curClass(),curSem(),si,+sp,"__event__","");
   modalState.selSlot="";
   showToast(`✔ ${si.slice(5)} ${+sp+1}교시 행사수업 표시를 전환했습니다 (5단계 연간시간표 자동 연동).`,"ok");
   render();
  };
  if(wgReset&&modalState.selSlot)wgReset.onclick=()=>{
   saveWeeklyEditsFromDom(true);
   const [si,sp]=modalState.selSlot.split("|");
   setAnnualCell(curClass(),curSem(),si,+sp,"__reset__","");
   modalState.selSlot="";
   showToast(`✔ ${si.slice(5)} ${+sp+1}교시를 기초시간표로 복원했습니다.`,"ok");
   render();
  };
  if(wgCancel)wgCancel.onclick=()=>{modalState.selSlot="";render();};

  // 🎒 이번 주 준비물 자동 추출
  const wgExt=$("#wgExtractSuppliesBtn");
  if(wgExt)wgExt.onclick=()=>{
   saveWeeklyEditsFromDom(true);
   const wg=buildWeeklyGuideData(curClass(),curSem(),modalState.weekMon);
   const items=new Set();
   wg.rows.forEach(r=>{
    const txt=`${r.subj} ${r.unit} ${r.title} ${r.note}`;
    if(r.subj==="체육"||/운동|스포츠|체력|경기/.test(txt))items.add("체육복·운동화·물통");
    if(r.subj==="미술"||/그리기|만들기|꾸미기|포스터|작품/.test(txt))items.add("색연필·사인펜·가위·풀");
    if(r.subj==="과학"||/실험|관찰|탐구/.test(txt))items.add("실험관찰·필기도구");
    if(r.subj==="음악"||/리코더|악기|연주/.test(txt))items.add("리코더(또는 학급 악기)·음악책");
    if(/수영|물놀이/.test(txt))items.add("수영복·수모·수경·수건");
    if(/현장체험|소풍/.test(txt))items.add("도시락·돗자리·물통·편한 복장");
    if(/도형|각도|측정|자/.test(txt))items.add("자·각도기");
    if(/독서|책 읽기/.test(txt))items.add("읽을 책 1권");
   });
   const line=`• [이번 주 준비물] ${items.size?[...items].join(", "):"교과서, 필기도구, 실내화, 개인 물통"}`;
   const ta=$("#wgNoticeInp");
   if(ta){
    const cur=ta.value.trim();
    const cleaned=cur.split("\n").filter(x=>!x.includes("[이번 주 준비물]")).join("\n");
    ta.value=(cleaned?cleaned+"\n":"")+line;
    saveWeeklyEditsFromDom(true);
    showToast(`✔ 이번 주 수업 내용에서 준비물 ${items.size||1}종을 자동 추출해 안내사항에 넣었습니다.`,"ok");
   }
  };

  // ✨ 월별 학부모 인사말·안전수칙 원클릭 칩
  const GREET_MAP={
   spring:"• 따뜻한 봄날 새 학기를 맞아 즐겁게 등교하고 있습니다. 등하굣길 횡단보도 보행 안전과 개인 위생 수칙을 가정에서도 함께 지도해 주세요.",
   may:"• 야외 활동과 현장체험학습이 많은 5월입니다. 활동하기 편한 복장과 물통을 챙겨 주시고, 야외 안전 수칙을 미리 이야기 나눠 주세요.",
   summer:"• 본격적인 더위와 장마가 시작되었습니다. 우산·여벌 양말을 준비하고, 물놀이·빗길 교통안전 및 식중독 예방(손 씻기)에 유의합시다.",
   autumn:"• 독서와 배움이 깊어지는 가을입니다. 일교차가 크니 겉옷을 챙겨 입고, 매일 15분 이상 책 읽는 습관을 함께 응원해 주세요.",
   winter:"• 추운 날씨와 호흡기 감염병이 유행하는 시기입니다. 따뜻한 복장과 개인 물통을 챙기고, 빙판길 미끄럼 안전에 각별히 주의합시다."
  };
  $$("[data-wg-greet]").forEach(btn=>btn.onclick=()=>{
   const txt=GREET_MAP[btn.dataset.wgGreet]||"";
   const ta=$("#wgNoticeInp");
   if(ta&&txt){
    const cur=ta.value.trim();
    if(!cur.includes(txt.slice(0,18)))ta.value=(cur?cur+"\n":"")+txt;
    saveWeeklyEditsFromDom(true);
    showToast("✔ 월별 학부모 인사말·안전수칙을 추가했습니다.","ok");
   }
  });

  // 📱 e알리미 · 하이클래스 알림장용 1초 복사
  const wgCopy=$("#wgCopyAlimiBtn");
  if(wgCopy)wgCopy.onclick=async()=>{
   saveWeeklyEditsFromDom(true);
   const wg=buildWeeklyGuideData(curClass(),curSem(),modalState.weekMon);
   const wkLbl=modalState.wkNo?`${modalState.wkNo}주 `:"";
   const dayLines=wg.days.map(dy=>{
    const dHdr=`[${dy.iso.slice(5)}(${DAYS[dy.d]})]`;
    if(dy.holN)return `${dHdr} 공휴일 (${dy.holN})`;
    if(dy.closedEv)return `${dHdr} 휴업일 (${dy.closedEv.name})`;
    if(dy.fullEv)return `${dHdr} 전일행사 (${dy.fullEv.name})`;
    const subjs=dy.gridCells.filter(c=>c&&c.kind==="lesson"&&c.subj).map((c,i)=>`${i+1}.${c.subj}${c.isSpec?"(전담)":""}`).join(" ");
    return `${dHdr} ${subjs||"수업 없음"}`;
   }).join("\n");
   const alimiText=`📌 [${S.school.name||"초등학교"} ${classLabel(wg.cls)}] ${wkLbl}주간학습안내\n🗓 기간: ${wg.weekMon} ~ ${wg.weekFri}\n\n📚 요일별 시간표\n${dayLines}\n\n📣 주간 안내사항\n${wg.notice||""}`;
   try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
     await navigator.clipboard.writeText(alimiText);
    }else{
     const tmp=document.createElement("textarea");tmp.value=alimiText;document.body.appendChild(tmp);tmp.select();document.execCommand("copy");tmp.remove();
    }
    showToast("✔ e알리미·하이클래스 알림장용 주간학습안내를 클립보드에 복사했습니다! 바로 붙여넣기 하세요.","ok");
   }catch(e){
    const tmp=document.createElement("textarea");tmp.value=alimiText;document.body.appendChild(tmp);tmp.select();document.execCommand("copy");tmp.remove();
    showToast("✔ 알림장용 텍스트를 복사했습니다.","ok");
   }
  };

  $$("[data-wg-unit],[data-wg-title],[data-wg-note],#wgNoticeInp").forEach(el=>{
   el.onchange=()=>saveWeeklyEditsFromDom(true);
  });
  const wgShade=$("#wgShadeToggle");
  if(wgShade)wgShade.onchange=()=>{
   saveWeeklyEditsFromDom(true);
   S.ui.weeklyShade=wgShade.checked;
   save();render();
  };
  const shiftWeek=delta=>{
   saveWeeklyEditsFromDom(true);
   const wks=buildAnnualEditorWeeks(curClass(),curSem()).weeks;
   const idx=wks.findIndex(w=>w.mon===modalState.weekMon);
   const nxt=wks[idx+delta];
   if(nxt){toastMsg="";toastHtml="";modalState={type:"weeklyGuide",weekMon:nxt.mon,wkNo:nxt.wkNo,selSlot:""};render();}
  };
  const wgPrev=$("#wgPrevWeek"), wgNext=$("#wgNextWeek");
  if(wgPrev)wgPrev.onclick=()=>shiftWeek(-1);
  if(wgNext)wgNext.onclick=()=>shiftWeek(1);

  const onSave=()=>{saveWeeklyEditsFromDom(false);render();};
  const onHwpx=()=>{
   saveWeeklyEditsFromDom(true);
   exportDocHwpx("weekly",{cls:curClass(),sem:curSem(),weekStart:modalState.weekMon,wkNo:modalState.wkNo,shade:S.ui.weeklyShade!==false});
  };
  const onPrint=()=>{
   saveWeeklyEditsFromDom(true);
   printDocPdf("weekly",{cls:curClass(),sem:curSem(),weekStart:modalState.weekMon,wkNo:modalState.wkNo,shade:S.ui.weeklyShade!==false});
  };
  const onClose=()=>{saveWeeklyEditsFromDom(true);modalState=null;render();};
  ["#wgSaveBtn","#wgSaveBtn2"].forEach(id=>{const b=$(id);if(b)b.onclick=onSave;});
  ["#wgHwpxBtn","#wgHwpxBtn2"].forEach(id=>{const b=$(id);if(b)b.onclick=onHwpx;});
  ["#wgPrintBtn","#wgPrintBtn2"].forEach(id=>{const b=$(id);if(b)b.onclick=onPrint;});
  ["#closeModalBtn","#closeModalBtn2"].forEach(id=>{const b=$(id);if(b)b.onclick=onClose;});
  const mBgW=$("#modalBg");
  if(mBgW)mBgW.onclick=e=>{if(e.target===mBgW)onClose();};
 }

 // 8단계: 오류 자동 개선 (미리보기 → 확인 후 반영)
 const afGrade=$("#autoFixGradeBtn"), afSchool=$("#autoFixSchoolBtn");
 if(afGrade)afGrade.onclick=()=>{
  const plan=planAutoFixes("grade");
  modalState={type:"autofix",plan};render();
 };
 if(afSchool)afSchool.onclick=()=>{
  const plan=planAutoFixes("school");
  modalState={type:"autofix",plan};render();
 };
 const closeM2=$("#closeModalBtn2");
 if(closeM2&&modalState&&modalState.type==="autofix")closeM2.onclick=()=>{modalState=null;render();};
 const confirmAf=$("#confirmAutoFixBtn");
 if(confirmAf)confirmAf.onclick=()=>{
  if(modalState&&modalState.type==="autofix"&&modalState.plan){
   pushGlobalSnapshot("8단계 오류 자동 개선 반영");
   const cnt=modalState.plan.changes.length;
   const afterErr=modalState.plan.after.errors;
   applyAutoFixPlan(modalState.plan);
   modalState=null;
   showToast(`✔ 오류 자동 개선 ${cnt}건을 확인 후 반영했습니다! (전교 남은 오류: ${afterErr}건 · Ctrl+Z 되돌리기 가능)`,"ok");
   render();
  }
 };

 // 9단계: 학기 출력 범위 · 동학년 전 반 배분 ZIP · 교과별 단독 진도표 과목 선택 · 학교 틀 채우기 · 제출물 · 나이스 대조
 $$("[data-exp-sem-scope]").forEach(b=>b.onclick=()=>{exportSemScope=b.dataset.expSemScope;render();});
 const bGradePkg=$("#batchGradePkgBtn");
 if(bGradePkg)bGradePkg.onclick=()=>exportGradePackageZip(curGradeStr(),exportSemScope);
 const expSubjSel=$("#exportProgSubjSel");
 if(expSubjSel)expSubjSel.onchange=()=>{exportProgressSubject=expSubjSel.value;};

 const fillBtn=$("#fillHwpxBtn"), fillInp=$("#fillHwpxInput");
 if(fillBtn&&fillInp){
  fillBtn.onclick=()=>fillInp.click();
  fillInp.onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   try{await fillSchoolHwpxTemplate(f);}catch(err){showToast("⚠ "+err.message,"err");}
   e.target.value="";
  };
 }
 $$("[data-sub-due]").forEach(inp=>inp.onchange=()=>{S.submissions[+inp.dataset.subDue].due=inp.value;save();});
 $$("[data-sub-st]").forEach(sel=>sel.onchange=()=>{S.submissions[+sel.dataset.subSt].status=sel.value;save();});
 const cmpN=$("#compareNeisBtn");
 if(cmpN)cmpN.onclick=()=>{
  const cs=curClassSem(), gd=curGradeObj(), txt=$("#neisText").value;
  cs.neisText=txt;
  const names=new Set(gd.subjects.map(s=>s.name));
  const grid=txt.trim().split(/\n/).map(line=>line.split(/[\t,]+|\s+/).map(x=>x.trim()).filter(x=>names.has(x)||x==="-"||x==="빈칸"));
  neisDiffs=[];
  grid.forEach((row,p)=>row.slice(0,5).forEach((v,d)=>{
   const mine=cs.timetable[p]?cs.timetable[p][d]||"":"";
   const theirs=(v==="-"||v==="빈칸")?"":v;
   if(mine!==theirs)neisDiffs.push({day:d,period:p,mine,theirs});
  }));
  save();render();
 };
 $$("[data-neis-ok]").forEach(cb=>cb.onchange=()=>{const cs=curClassSem();if(!cs.neisApproved)cs.neisApproved={};cs.neisApproved[cb.dataset.neisOk]=cb.checked;save();});
}

/* ---------- 전역 단축키 (Ctrl+Z / Cmd+Z 실행 취소) ---------- */
window.addEventListener("keydown",e=>{
 if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==="z"){
  const tag=(document.activeElement&&document.activeElement.tagName||"").toLowerCase();
  if(tag==="input"||tag==="textarea"||tag==="select")return;
  if(globalHistory.length){
   e.preventDefault();
   performGlobalUndo();
  }
 }
});

/* ---------- 부트스트랩 ---------- */
(async function init(){
 await hydrateState();
 render();
})();
