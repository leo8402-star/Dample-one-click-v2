/* ---------- 전교 전담·특별실 충돌 검사 & 학교교육과정 자동 평가 엔진 ---------- */

function teacherWeeklyCount(teacherId,sem){
 sem=sem||curSem();
 let n=0;
 (S.classes||[]).forEach(c=>{
  const cs=curClassSem(c,sem);
  Object.values(cs.assignments||{}).forEach(a=>{if(a&&a.teacherId===teacherId)n++;});
 });
 return n;
}

function assignmentConflictReasons(day,period,teacherId,roomId,forClassId,sem){
 sem=sem||curSem();
 const reasons=[], key=day+"-"+period;
 const cls=(S.classes||[]).find(c=>c.id===forClassId);
 const cs=cls?curClassSem(cls,sem):null;
 const cellSubj=cs&&cs.timetable[period]?cs.timetable[period][day]||"":"";
 const teacher=teacherById(teacherId), room=roomById(roomId);

 if(teacher&&cellSubj&&teacher.subject!=="공통"&&teacher.subject!==cellSubj){
  reasons.push(`${teacher.name}T(${teacher.subject} 전담)은 ${cellSubj} 칸에 배정할 수 없습니다.`);
 }
 let teacherWeekly=0, roomSame=0;
 (S.classes||[]).forEach(c=>{
  const d=curClassSem(c,sem);
  Object.entries(d.assignments||{}).forEach(([k,a])=>{
   if(!a)return;
   const isSelf=c.id===forClassId&&k===key;
   if(teacherId&&a.teacherId===teacherId){
    if(!isSelf)teacherWeekly++;
    if(k===key&&c.id!==forClassId){
     reasons.push(`${DAYS[day]} ${period+1}교시: ${teacher.name}T가 ${classLabel(c)}과 겹칩니다.`);
    }
   }
   if(roomId&&a.roomId===roomId&&k===key&&!isSelf)roomSame++;
  });
 });
 if(teacher&&teacher.maxWeekly>0&&teacherWeekly+1>teacher.maxWeekly){
  reasons.push(`${teacher.name}T 주당 최대 시수(${teacher.maxWeekly}시간) 초과 (현재 ${teacherWeekly}시간).`);
 }
 if(room&&roomSame+1>Math.max(1,+room.capacity||1)){
  reasons.push(`${room.name} 동시 수용(${Math.max(1,+room.capacity||1)}학급) 초과.`);
 }
 return reasons;
}

function allSchoolConflicts(sem){
 sem=sem||curSem();
 const out=[], tSlots={}, rSlots={}, tWeekly={};
 (S.classes||[]).forEach(c=>{
  const d=curClassSem(c,sem);
  Object.entries(d.assignments||{}).forEach(([key,a])=>{
   if(!a||(!a.teacherId&&!a.roomId))return;
   const [day,period]=key.split("-").map(Number);
   const subj=(d.timetable[period]&&d.timetable[period][day])||"";
   const when=`${DAYS[day]} ${period+1}교시`;
   if(!subj)out.push(`${classLabel(c)} ${when}: 빈 칸에 전담·특별실 지정됨`);
   const t=teacherById(a.teacherId), r=roomById(a.roomId);
   if(t){
    if(subj&&t.subject!=="공통"&&t.subject!==subj)
     out.push(`${classLabel(c)} ${when}: ${t.name}T(${t.subject})가 ${subj} 칸에 지정됨`);
    tWeekly[t.id]=(tWeekly[t.id]||0)+1;
    const tk=t.id+"|"+key;
    if(tSlots[tk])out.push(`${when}: ${t.name}T가 ${tSlots[tk]}·${classLabel(c)} 중복 배정`);
    else tSlots[tk]=classLabel(c);
   }
   if(r){
    const rk=r.id+"|"+key;
    rSlots[rk]=(rSlots[rk]||0)+1;
    if(rSlots[rk]>Math.max(1,+r.capacity||1))
     out.push(`${when}: ${r.name} 수용(${Math.max(1,+r.capacity||1)}학급) 초과 (${rSlots[rk]}학급)`);
   }
  });
 });
 (S.teachers||[]).forEach(t=>{
  if(t.maxWeekly>0&&(tWeekly[t.id]||0)>t.maxWeekly)
   out.push(`${t.name}T 주당 시수 ${tWeekly[t.id]}/${t.maxWeekly}시간 초과`);
 });
 return [...new Set(out)];
}

/* ---------- 충돌 회피형 기초시간표 자동생성 ---------- */
function autoGenerateClassTimetable(cls,sem){
 cls=cls||curClass();sem=sem||curSem();
 const gd=S.grades[String(cls.grade)];
 const cs=curClassSem(cls,sem);
 const grid=makeEmptyTimetable();

 // 고정 시간 & 이미 지정된 전담·특별실 시간 보존
 Object.entries(cs.fixed||{}).forEach(([k,v])=>{
  const[d,p]=k.split("-").map(Number);
  if(p<gd.periods[d])grid[p][d]=v;
 });
 Object.entries(cs.assignments||{}).forEach(([k,a])=>{
  if(!a||(!a.teacherId&&!a.roomId))return;
  const[d,p]=k.split("-").map(Number);
  if(p<gd.periods[d]&&cs.timetable[p]&&cs.timetable[p][d])grid[p][d]=cs.timetable[p][d];
 });

 // 다른 학급에서 이미 사용 중인 전담교사/특별실 시간 파악
 const busyTeachers=new Set(), busyRooms={};
 (S.classes||[]).forEach(other=>{
  if(other.id===cls.id)return;
  const ocs=curClassSem(other,sem);
  Object.entries(ocs.assignments||{}).forEach(([k,a])=>{
   if(!a)return;
   if(a.teacherId)busyTeachers.add(a.teacherId+"|"+k);
   if(a.roomId)busyRooms[a.roomId+"|"+k]=(busyRooms[a.roomId+"|"+k]||0)+1;
  });
 });

 // 배치할 과목 목록 (해당 학기 계획시수가 0인 과목은 제외, 전담 과목 우선 배치하여 충돌 최소화!)
 const specNames=new Set((S.teachers||[]).map(t=>t.subject));
 let bag=[];
 gd.subjects.forEach(s=>{
  const semPlan=sem===1?(+s.plan1||0):(+s.plan2||0);
  if(semPlan<=0)return;
  const already=grid.flat().filter(x=>x===s.name).length;
  const need=Math.max(0,(+s.weekly||0)-already);
  for(let i=0;i<need;i++)bag.push(s.name);
 });
 // 주당 총 교시 수 초과 시 비전담 과목 중 계획 적은 순으로 트림
 const maxCap=gd.periods.reduce((a,b)=>a+b,0);
 const fixedCnt=grid.flat().filter(Boolean).length;
 if(fixedCnt+bag.length>maxCap)bag=bag.slice(0,Math.max(0,maxCap-fixedCnt));
 bag.sort((a,b)=>(specNames.has(b)?1:0)-(specNames.has(a)?1:0));

 const newAsg=clone(cs.assignments||{});
 const unplaced=[];

 bag.forEach(name=>{
  const t=(S.teachers||[]).find(x=>x.subject===name&&(!x.grades||!x.grades.length||x.grades.includes(String(cls.grade))));
  const r=(S.rooms||[]).find(x=>x.name===ROOM_FOR_SUBJECT[name]);
  const slots=[];
  for(let d=0;d<5;d++){
   for(let p=0;p<gd.periods[d];p++){
    if(grid[p][d])continue;
    const key=d+"-"+p;
    const sameDay=grid.filter(row=>row[d]===name).length;
    const tBusy=t&&busyTeachers.has(t.id+"|"+key);
    const rBusy=r&&(busyRooms[r.id+"|"+key]||0)>=Math.max(1,+r.capacity||1);
    const penalty=(tBusy?100:0)+(rBusy?50:0)+sameDay*15+Math.random()*3;
    slots.push({d,p,sameDay,tBusy,rBusy,penalty});
   }
  }
  slots.sort((a,b)=>a.penalty-b.penalty);
  const best=slots.find(s=>s.sameDay<2)||slots[0];
  if(best){
   grid[best.p][best.d]=name;
   const key=best.d+"-"+best.p;
   if((t&&!best.tBusy)||(r&&!best.rBusy)){
    newAsg[key]={teacherId:(t&&!best.tBusy)?t.id:"",roomId:(r&&!best.rBusy)?r.id:""};
    if(t&&!best.tBusy)busyTeachers.add(t.id+"|"+key);
    if(r&&!best.rBusy)busyRooms[r.id+"|"+key]=(busyRooms[r.id+"|"+key]||0)+1;
   }
  }else unplaced.push(name);
 });

 cs.timetable=grid;
 cs.assignments=newAsg;
 return {unplaced,conflicts:allSchoolConflicts(sem)};
}

/* ---------- 안전교육 7대 표준안 (51차시) 집계 (연간: 1+2학기 합산) ---------- */
function getSafetySummary(cls){
 cls=cls||curClass();
 const gd=S.grades[String(cls.grade)];
 const p1=(curClassSem(cls,1).progress||[]).filter(p=>!p.excess);
 const p2=(curClassSem(cls,2).progress||[]).filter(p=>!p.excess);

 const rows=SAFETY_7_DOMAINS.map(dom=>{
  const items1=p1.filter(p=>p.safetyId===dom.id);
  const items2=p2.filter(p=>p.safetyId===dom.id);
  const target=gd.safety&&gd.safety.targets&&gd.safety.targets[dom.id]!=null?+gd.safety.targets[dom.id]:dom.req;
  const minAllowed=Math.ceil(dom.req*0.8);
  const maxAllowed=Math.ceil(dom.req*1.2);
  const actual=items1.length+items2.length;
  const semSpreadOk=items1.length>=dom.minSem&&items2.length>=dom.minSem;
  const inRange=actual>=minAllowed;
  return {
   ...dom, target, actual, sem1:items1.length, sem2:items2.length,
   minAllowed, maxAllowed, semSpreadOk,
   ok:actual>=target&&semSpreadOk,
   items1, items2
  };
 });
 const totalActual=rows.reduce((a,r)=>a+r.actual,0);
 const totalTarget=rows.reduce((a,r)=>a+r.target,0);
 const drills=(gd.safety&&Array.isArray(gd.safety.drills))?gd.safety.drills.filter(Boolean):[];
 const drillsOk=drills.length>=2;
 const totalOk=totalActual>=51&&rows.every(r=>r.actual>=r.minAllowed)&&drillsOk;
 return {rows,totalActual,totalTarget,drills,drillsOk,totalOk};
}

/* ---------- 범교과 시수 집계 (연간: 1+2학기 합산) ---------- */
function getTopicSummary(cls){
 cls=cls||curClass();
 const gd=S.grades[String(cls.grade)];
 const p1=(curClassSem(cls,1).progress||[]).filter(p=>!p.excess);
 const p2=(curClassSem(cls,2).progress||[]).filter(p=>!p.excess);
 return (gd.topics||[]).map(t=>{
  const i1=p1.filter(p=>(p.tags||[]).includes(t.name));
  const i2=p2.filter(p=>(p.tags||[]).includes(t.name));
  const actual=i1.length+i2.length;
  return {...t,sem1:i1.length,sem2:i2.length,actual,lack:Math.max(0,(+t.req||0)-actual),items1:i1,items2:i2};
 });
}

/* ---------- 학년 단위 종합 평가 엔진 ---------- */
function evaluateGrade(grade){
 const gStr=String(grade);
 const gd=S.grades[gStr];
 const gClasses=classesOfGrade(gStr);
 const repCls=gClasses[0]||null;
 const sem=curSem();

 // 1. 2022 개정 교과 시수 & ±20% 증감율 검증
 const over20=[], peArtCut=[];
 let baseSum=0, planSum=0, plan1Sum=0, plan2Sum=0;
 gd.subjects.forEach(s=>{
  const ann=(+s.plan1||0)+(+s.plan2||0);
  baseSum+=+s.base||0;
  planSum+=ann;
  plan1Sum+=+s.plan1||0;
  plan2Sum+=+s.plan2||0;
  if(s.base>0){
   const pct=((ann-s.base)/s.base)*100;
   if(Math.abs(pct)>20.01)over20.push(`${s.name}(${pct>0?"+":""}${pct.toFixed(1)}%)`);
   if((s.name==="체육"||s.name==="음악"||s.name==="미술")&&ann<s.base)peArtCut.push(s.name);
  }
 });
 const preset=GRADE_PRESETS_2022[gStr];
 const minTotalOk=planSum>=preset.annualBase;
 const hoursOk=minTotalOk&&over20.length===0&&peArtCut.length===0;

 // 2. 학교자율시간 검증 (3~6학년)
 const needAuto=preset.autonomyMin>0;
 const autoSubj=gd.subjects.find(s=>s.name==="학교자율시간");
 const autoHours=autoSubj?(+autoSubj.plan1||0)+(+autoSubj.plan2||0):0;
 const autoOk=!needAuto||(gd.autonomy&&gd.autonomy.enabled&&autoHours>=preset.autonomyMin);

 // 3. 창체 3영역 합계 일치 검증
 const crSubj=gd.subjects.find(s=>s.name==="창체");
 const crPlan=crSubj?(+crSubj.plan1||0)+(+crSubj.plan2||0):0;
 const crDomSum=(gd.creative&&gd.creative.domains||[]).reduce((a,d)=>a+(+d.sem1||0)+(+d.sem2||0),0);
 const creativeOk=crPlan>0&&crDomSum===crPlan;

 // 4. 안전교육 7대 표준안 (51차시) & 재난훈련 2종
 const safety=repCls?getSafetySummary(repCls):{totalActual:0,totalTarget:51,drills:[],drillsOk:false,totalOk:false,rows:[]};

 // 5. 범교과 충족률
 const topics=repCls?getTopicSummary(repCls):[];
 const topicLack=topics.filter(t=>t.lack>0);
 const topicsOk=topics.length>0&&topicLack.length===0;

 // 6. 시간표·전담 충돌 & 확보 시수
 let emptyCells=0, capDiff=0, blankProg=0, missingPub=0;
 if(repCls){
  const cs=curClassSem(repCls,sem);
  for(let d=0;d<5;d++)for(let p=0;p<gd.periods[d];p++)if(!cs.timetable[p]||!cs.timetable[p][d])emptyCells++;
  const annData=getAnnualData(repCls,sem);
  const termPlan=sem===1?plan1Sum:plan2Sum;
  capDiff=annData.cap-termPlan;
  blankProg=(cs.progress||[]).filter(p=>!p.excess&&!String(p.title||"").trim()).length;
 }
 missingPub=gd.subjects.filter(s=>!s.publisher).length;
 const allConf=allSchoolConflicts(sem);
 const gradeConf=allConf.filter(m=>m.includes(`${gStr}학년`));
 const ttOk=emptyCells===0&&gradeConf.length===0;

 // 7. 진도표 & 학년교육과정(목표·평가계획) 완성도
 const docOk=(gd.curriculumDoc&&gd.curriculumDoc.goals&&gd.curriculumDoc.goals.filter(Boolean).length>=1)
  &&(gd.curriculumDoc&&gd.curriculumDoc.evaluations&&gd.curriculumDoc.evaluations.length>=1)
  &&blankProg===0&&missingPub===0;

 const items=[
  {id:"hours",tab:2,name:"2022 개정 교과 시수 및 ±20% 자율화",
   state:hoursOk?"ok":minTotalOk?"warn":"err",
   msg:hoursOk?`연간 ${planSum}시간 (기준 ${preset.annualBase}↑, ±20% 이내)`:
    [minTotalOk?"":`총 시수 부족(${planSum}/${preset.annualBase})`,
     over20.length?`±20% 초과: ${over20.join(", ")}`:"",
     peArtCut.length?`체육·예술 감축 주의: ${peArtCut.join(", ")}`:""].filter(Boolean).join(" · ")},
  {id:"autonomy",tab:2,name:"학교자율시간 편성 (3~6학년)",
   state:autoOk?"ok":needAuto?"warn":"ok",
   msg:!needAuto?"1~2학년 해당 없음":autoOk?`${gd.autonomy.title||"자율시간"} ${autoHours}시간 확보 (기준 ${preset.autonomyMin}↑)`
    :`미충족 (${autoHours}/${preset.autonomyMin}시간)`},
  {id:"timetable",tab:3,name:"기초시간표·전담·특별실 충돌",
   state:ttOk?"ok":"err",
   msg:ttOk?`${gClasses.length}학급 배치 완료 · 충돌 0건`
    :[emptyCells?`빈 칸 ${emptyCells}개`:"",gradeConf.length?`충돌 ${gradeConf.length}건`:""].filter(Boolean).join(" · ")},
  {id:"creative",tab:5,name:"창의적 체험활동 3영역 균형",
   state:creativeOk?"ok":"err",
   msg:creativeOk?`자율·동아리·진로 합계 ${crDomSum}시간 (창체 시수 일치)`
    :`영역 합계(${crDomSum}) ≠ 창체 배당(${crPlan})`},
  {id:"safety",tab:5,name:"학교안전교육 7대 표준안 (51차시)",
   state:safety.totalOk?"ok":safety.totalActual>=51?"warn":"err",
   msg:`총 ${safety.totalActual}/51차시 · 재난훈련 ${safety.drills.length}/2종`+
    (safety.rows.some(r=>r.actual<r.minAllowed)?` · 부족 영역 있음`:"")},
  {id:"topics",tab:5,name:"범교과 학습주제·의무교육 이수",
   state:topicsOk?"ok":topicLack.length<=2?"warn":"err",
   msg:topicsOk?`${topics.length}개 주제 모두 충족`
    :`부족 ${topicLack.length}건: ${topicLack.slice(0,3).map(t=>`${t.name}(-${t.lack})`).join(", ")}`},
  {id:"doc",tab:6,name:"진도표·출판사·학년경영·평가계획",
   state:docOk?"ok":blankProg===0?"warn":"err",
   msg:docOk?`출판사·진도·목표·평가계획 완비`
    :[blankProg?`빈 진도 ${blankProg}차시`:"",missingPub?`출판사 미선택 ${missingPub}과목`:"",
      !(gd.curriculumDoc&&gd.curriculumDoc.evaluations&&gd.curriculumDoc.evaluations.length)?"평가계획 미작성":""].filter(Boolean).join(" · ")}
 ];

 const errorCount=items.filter(it=>it.state==="err").length;
 const warnCount=items.filter(it=>it.state==="warn").length;
 const okCount=items.filter(it=>it.state==="ok").length;
 const statusText=errorCount?`오류 ${errorCount}건`:warnCount?`확인 ${warnCount}건`:"이상 없음";
 const statusClass=errorCount?"err":warnCount?"warn":"ok";
 return {grade:gStr,classCount:gClasses.length,planSum,baseSum,capDiff,errorCount,warnCount,okCount,statusText,statusClass,items,safety,topics};
}

function evaluateSchool(){
 const byGrade=GRADES.map(g=>evaluateGrade(g));
 const totalErrors=byGrade.reduce((a,x)=>a+x.errorCount,0);
 const totalWarns=byGrade.reduce((a,x)=>a+x.warnCount,0);
 const conflicts=allSchoolConflicts(curSem());
 const totalClasses=(S.classes||[]).length;
 const cleanGrades=byGrade.filter(x=>x.errorCount===0&&x.warnCount===0).length;
 return {byGrade,totalErrors,totalWarns,conflicts,totalClasses,cleanGrades};
}

/* ---------- 연간시간표 시수 자동맞추기 (스쿨마스터 핵심 알고리즘) ---------- */
function autoBalanceAnnualTimetable(cls,sem){
 cls=cls||curClass();sem=sem||curSem();
 const gd=S.grades[String(cls.grade)];
 const cs=curClassSem(cls,sem);
 if(!cs.annualOverrides)cs.annualOverrides={};
 invalidateCache();
 const ann=getAnnualData(cls,sem);
 const lockedKeys=new Set(Object.keys(cs.assignments||{}).filter(k=>cs.assignments[k]&&(cs.assignments[k].teacherId||cs.assignments[k].roomId)));

 const targetMap={};
 gd.subjects.forEach(s=>{targetMap[s.name]=sem===1?(+s.plan1||0):(+s.plan2||0);});
 const curMap={};
 gd.subjects.forEach(s=>{curMap[s.name]=ann.counts[s.name]||0;});

 const deficit=()=>gd.subjects.map(s=>({name:s.name,diff:(targetMap[s.name]||0)-(curMap[s.name]||0)})).filter(x=>x.diff>0).sort((a,b)=>b.diff-a.diff);

 let changed=0;
 const slots=[];
 for(let li=ann.lessons.length-1;li>=0;li--){
  const L=ann.lessons[li];
  for(let p=L.cells.length-1;p>=0;p--){
   const subj=L.cells[p];
   const meta=L.cellMeta&&L.cellMeta[p];
   if(meta&&meta.kind==="event")continue;
   const isSpec=lockedKeys.has(L.day+"-"+p);
   slots.push({iso:L.date,day:L.day,p,subj,isSpec});
  }
 }
 slots.sort((a,b)=>(a.isSpec?1:0)-(b.isSpec?1:0));

 for(const sl of slots){
  const defs=deficit();
  if(!defs.length)break;
  const curS=sl.subj;
  const surDiff=curS?((curMap[curS]||0)-(targetMap[curS]||0)):1;
  if(surDiff>0){
   const pick=defs[0].name;
   if(curS===pick)continue;
   if(!cs.annualOverrides[sl.iso])cs.annualOverrides[sl.iso]={};
   cs.annualOverrides[sl.iso][sl.p]={subj:pick,kind:"edit",note:"연간시수 자동맞춤"};
   if(curS)curMap[curS]=(curMap[curS]||0)-1;
   curMap[pick]=(curMap[pick]||0)+1;
   changed++;
  }
 }
 invalidateCache();
 return {changed,after:getAnnualData(cls,sem)};
}

/* ---------- 오류 점검 → 자동 개선(미리보기 드라이런) → 확인 후 반영 엔진 ---------- */
function planAutoFixes(scope="grade"){
 const targetGrades=scope==="school"?[...GRADES]:[curGradeStr()];
 const origS=S;
 const beforeSchool=evaluateSchool();
 const beforeSummary={
  errors:beforeSchool.totalErrors,
  warns:beforeSchool.totalWarns,
  conflicts:beforeSchool.conflicts.length,
  cleanGrades:beforeSchool.cleanGrades
 };

 const draft=clone(origS);
 const changes=[];
 S=draft;
 invalidateCache();

 try{
  const sem=curSem();
  for(const g of targetGrades){
   const gd=S.grades[g];
   const preset=GRADE_PRESETS_2022[g];
   const gClasses=classesOfGrade(g);
   const repCls=gClasses[0]||null;
   const evBefore=evaluateGrade(g);

   // 1. 2022 개정 교과 시수 & ±20% & 체육·예술 감축 복구
   const hrItem=evBefore.items.find(x=>x.id==="hours");
   if(hrItem&&hrItem.state!=="ok"){
    const fixes=[];
    gd.subjects.forEach(s=>{
     if(s.base<=0)return;
     let ann=(+s.plan1||0)+(+s.plan2||0);
     const minOk=(s.name==="체육"||s.name==="음악"||s.name==="미술")?s.base:Math.ceil(s.base*0.8);
     const maxOk=Math.floor(s.base*1.2);
     if(ann<minOk){
      const add=minOk-ann;
      s.plan1=(+s.plan1||0)+Math.ceil(add/2);
      s.plan2=(+s.plan2||0)+(add-Math.ceil(add/2));
      fixes.push(`${s.name} ${ann}→${minOk}시간`);
     }else if(ann>maxOk){
      s.plan2=Math.max(0,(+s.plan2||0)-Math.ceil((ann-maxOk)/2));
      s.plan1=Math.max(0,maxOk-s.plan2);
      fixes.push(`${s.name} ${ann}→${maxOk}시간`);
     }
    });
    let curTotal=gd.subjects.reduce((a,s)=>a+(+s.plan1||0)+(+s.plan2||0),0);
    if(curTotal<preset.annualBase){
     const lack=preset.annualBase-curTotal;
     const kor=gd.subjects.find(s=>s.name==="국어")||gd.subjects[0];
     if(kor){
      kor.plan1=(+kor.plan1||0)+Math.ceil(lack/2);
      kor.plan2=(+kor.plan2||0)+(lack-Math.ceil(lack/2));
      fixes.push(`총시수 보충(${kor.name} +${lack}시간)`);
     }
    }
    if(fixes.length){
     syncGradeProgress(g);
     changes.push({grade:g,cat:"2022 교과 시수·±20%",before:hrItem.msg,after:`기준 충족 (${fixes.join(", ")})`});
    }
   }

   // 2. 3~6학년 학교자율시간 미충족 자동 편성
   const auItem=evBefore.items.find(x=>x.id==="autonomy");
   if(auItem&&auItem.state!=="ok"&&preset.autonomyMin>0){
    const need=preset.autonomyMin;
    gd.autonomy.enabled=true;
    gd.autonomy.hours=Math.max(+gd.autonomy.hours||0,need);
    if(!gd.autonomy.title)gd.autonomy.title=(g==="3"||g==="4")?"생태·디지털 탐구 프로젝트":"미래사회·진로 융합 프로젝트";
    let aSubj=gd.subjects.find(x=>x.name==="학교자율시간");
    if(!aSubj){
     aSubj={name:"학교자율시간",group:"자율시간",base:0,delta:gd.autonomy.hours,plan1:0,plan2:gd.autonomy.hours,weekly:2,publisher:"해당 없음",competency:"학교자율 역량"};
     gd.subjects.push(aSubj);
    }else{
     const curA=(+aSubj.plan1||0)+(+aSubj.plan2||0);
     if(curA<need)aSubj.plan2=(+aSubj.plan2||0)+(need-curA);
    }
    syncGradeProgress(g);
    changes.push({grade:g,cat:"학교자율시간 편성",before:auItem.msg,after:`${gd.autonomy.title} ${(+aSubj.plan1||0)+(+aSubj.plan2||0)}시간 편성 완료`});
   }

   // 3. 창체 3영역 합계 일치 자동 맞춤
   const crItem=evBefore.items.find(x=>x.id==="creative");
   if(crItem&&crItem.state!=="ok"){
    const crSubj=gd.subjects.find(s=>s.name==="창체");
    if(crSubj&&gd.creative&&gd.creative.domains&&gd.creative.domains.length>=3){
     const t1=+crSubj.plan1||0, t2=+crSubj.plan2||0;
     const d=gd.creative.domains;
     const c1=Math.round(t1*0.25), r1=Math.round(t1*0.15), a1=Math.max(0,t1-c1-r1);
     const c2=Math.round(t2*0.25), r2=Math.round(t2*0.15), a2=Math.max(0,t2-c2-r2);
     d[0].sem1=a1;d[0].sem2=a2;d[1].sem1=c1;d[1].sem2=c2;d[2].sem1=r1;d[2].sem2=r2;
     changes.push({grade:g,cat:"창체 3영역 균형",before:crItem.msg,after:`자율(${a1+a2})·동아리(${c1+c2})·진로(${r1+r2}) = ${t1+t2}시간 일치`});
    }
   }

   // 4. 안전교육 7대 표준안(51차시) & 재난훈련 2종 자동 보강
   const safItem=evBefore.items.find(x=>x.id==="safety");
   if(safItem&&safItem.state!=="ok"&&repCls){
    let added=0;
    if(!gd.safety)gd.safety={targets:{},drills:[]};
    if(!Array.isArray(gd.safety.drills))gd.safety.drills=[];
    ["화재 대피 훈련 (4월)","지진·재난 대피 훈련 (9월)"].forEach(dr=>{
     if(gd.safety.drills.length<2&&!gd.safety.drills.includes(dr))gd.safety.drills.push(dr);
    });
    const sum=getSafetySummary(repCls);
    const pool1=(curClassSem(repCls,1).progress||[]).filter(p=>!p.excess&&!p.safetyId);
    const pool2=(curClassSem(repCls,2).progress||[]).filter(p=>!p.excess&&!p.safetyId);
    sum.rows.forEach(r=>{
     let n1=Math.max(0,r.minSem-r.sem1);
     let n2=Math.max(0,r.minSem-r.sem2);
     let rem=Math.max(0,r.target-(r.actual+n1+n2));
     n1+=Math.ceil(rem/2);n2+=Math.floor(rem/2);
     while(n1>0&&pool1.length){const p=pool1.shift();p.safetyId=r.id;p.safetySub=r.subcats[0];added++;n1--;}
     while(n2>0&&pool2.length){const p=pool2.shift();p.safetyId=r.id;p.safetySub=r.subcats[0];added++;n2--;}
    });
    if(added>0){
     const s1Map=new Map((curClassSem(repCls,1).progress||[]).map(p=>[p.subject+"|"+p.seq,p]));
     const s2Map=new Map((curClassSem(repCls,2).progress||[]).map(p=>[p.subject+"|"+p.seq,p]));
     gClasses.slice(1).forEach(oc=>{
      [[1,s1Map],[2,s2Map]].forEach(([sm,mp])=>{
       (curClassSem(oc,sm).progress||[]).forEach(p=>{
        const ref=mp.get(p.subject+"|"+p.seq);
        if(ref&&ref.safetyId){p.safetyId=ref.safetyId;p.safetySub=ref.safetySub;}
       });
      });
     });
    }
    const afterSaf=getSafetySummary(repCls);
    changes.push({grade:g,cat:"안전교육 7대(51차시)",before:safItem.msg,after:`총 ${afterSaf.totalActual}/51차시 · 재난훈련 ${afterSaf.drills.length}종 충족 (+${added}차시 배정)`});
   }

   // 5. 범교과 부족 차시 자동 배정
   const topItem=evBefore.items.find(x=>x.id==="topics");
   if(topItem&&topItem.state!=="ok"&&repCls){
    const sumT=getTopicSummary(repCls);
    const allP=[...(curClassSem(repCls,1).progress||[]),...(curClassSem(repCls,2).progress||[])].filter(p=>!p.excess);
    let tagged=0;
    sumT.filter(t=>t.lack>0).forEach(t=>{
     const kws=(t.kw||"").split(",").map(x=>x.trim()).filter(Boolean);
     const cands=allP.filter(p=>!(p.tags||[]).includes(t.name));
     cands.sort((a,b)=>{
      const am=kws.some(k=>(a.title||"").includes(k)||(a.unit||"").includes(k))?1:0;
      const bm=kws.some(k=>(b.title||"").includes(k)||(b.unit||"").includes(k))?1:0;
      if(bm!==am)return bm-am;
      return (a.tags||[]).length-(b.tags||[]).length;
     });
     cands.slice(0,t.lack).forEach(p=>{if(!p.tags)p.tags=[];p.tags.push(t.name);tagged++;});
    });
    if(tagged>0){
     changes.push({grade:g,cat:"범교과·의무교육",before:topItem.msg,after:`부족 주제 전량 배정 완료 (+${tagged}건 태그 반영)`});
    }
   }

   // 6. 기초시간표 빈 칸 및 전담·특별실 충돌 자동 해소
   const ttItem=evBefore.items.find(x=>x.id==="timetable");
   if(ttItem&&ttItem.state!=="ok"){
    let fixedCls=0;
    gClasses.forEach(c=>{
     const cs=curClassSem(c,sem);
     let empty=0;
     for(let d=0;d<5;d++)for(let p=0;p<gd.periods[d];p++)if(!cs.timetable[p]||!cs.timetable[p][d])empty++;
     const hasConf=allSchoolConflicts(sem).some(m=>m.includes(classLabel(c)));
     if(empty>0||hasConf){
      if(hasConf)cs.assignments={};
      autoGenerateClassTimetable(c,sem);
      fixedCls++;
     }
    });
    if(fixedCls>0){
     changes.push({grade:g,cat:"기초시간표·전담 충돌",before:ttItem.msg,after:`${fixedCls}개 학급 충돌 회피 자동배치 완료`});
    }
   }

   // 7. 출판사·빈 진도·학년목표·수행평가 계획 보완
   const docItem=evBefore.items.find(x=>x.id==="doc");
   if(docItem&&docItem.state!=="ok"){
    const docFixes=[];
    gd.subjects.forEach(s=>{
     if(!s.publisher){
      const ps=(preset.subjects||[]).find(x=>x.name===s.name);
      s.publisher=(ps&&ps.pub)||(NATIONAL_SUBJECTS.includes(s.name)?"국정":"천재교육");
      docFixes.push(`${s.name} 출판사(${s.publisher})`);
     }
    });
    if(repCls){
     [1,2].forEach(sm=>{
      (curClassSem(repCls,sm).progress||[]).forEach(p=>{
       if(!p.excess&&!String(p.title||"").trim()){
        p.title=`${p.unit||p.subject} 핵심 개념 탐구 및 활동 (${p.seq}차시)`;
        docFixes.push("빈 진도 채움");
       }
      });
     });
    }
    if(!gd.curriculumDoc.goals||!gd.curriculumDoc.goals.filter(Boolean).length){
     gd.curriculumDoc.goals=[`자기주도적 배움과 협력으로 함께 성장하는 ${g}학년`];
     docFixes.push("기본 학년목표 등록");
    }
    if(!gd.curriculumDoc.evaluations||!gd.curriculumDoc.evaluations.length){
     const bKey=bandKeyOf(g), bMap=STANDARDS_DB_2022[bKey]||{};
     const kDom=Object.keys(bMap["국어"]||{})[0]||"읽기";
     const kStd=(bMap["국어"]&&bMap["국어"][kDom]&&bMap["국어"][kDom][0])||`[${g}국] 글의 중심 내용을 파악하고 자신의 생각을 표현한다.`;
     gd.curriculumDoc.evaluations=[{
      subject:"국어",sem:"1학기",domain:kDom,unit:"핵심 단원",standard:kStd,
      element:"• 핵심 내용 파악 및 자신의 생각 정리",method:"서술·논술형, 관찰평가",timing:"5월",scale:"3",
      levels:{very:"핵심 내용을 정확히 파악하고 근거를 들어 논리적으로 표현함.",good:"핵심 내용을 대체로 파악하고 자신의 생각을 정리함.",effort:"교사의 도움을 받아 핵심 내용을 찾고 간단히 표현함."}
     }];
     docFixes.push("과정중심 수행평가 기본 1건 등록");
    }
    if(docFixes.length){
     changes.push({grade:g,cat:"출판사·진도·평가계획",before:docItem.msg,after:[...new Set(docFixes)].slice(0,4).join(", ")});
    }
   }
  }

  invalidateCache();
  const afterSchool=evaluateSchool();
  const afterSummary={
   errors:afterSchool.totalErrors,
   warns:afterSchool.totalWarns,
   conflicts:afterSchool.conflicts.length,
   cleanGrades:afterSchool.cleanGrades
  };
  return {scope,targetGrades,changes,before:beforeSummary,after:afterSummary,draft};
 }finally{
  S=origS;
  invalidateCache();
 }
}

function applyAutoFixPlan(plan){
 if(!plan||!plan.draft)return false;
 S=plan.draft;
 S.sample=false;
 invalidateCache();
 save();
 return true;
}

/* ---------- 전교 전담교사·특별실 매트릭스 데이터 ---------- */
function buildTeacherMatrix(teacherId,sem){
 sem=sem||curSem();
 const grid=Array.from({length:6},()=>Array.from({length:5},()=>[]));
 (S.classes||[]).forEach(c=>{
  const cs=curClassSem(c,sem);
  Object.entries(cs.assignments||{}).forEach(([k,a])=>{
   if(a&&a.teacherId===teacherId){
    const[d,p]=k.split("-").map(Number);
    if(p<6&&d<5){
     const subj=(cs.timetable[p]&&cs.timetable[p][d])||"";
     const r=roomById(a.roomId);
     grid[p][d].push({classId:c.id,label:classLabel(c),subject:subj,room:r?r.name:""});
    }
   }
  });
 });
 return grid;
}

function buildRoomMatrix(roomId,sem){
 sem=sem||curSem();
 const grid=Array.from({length:6},()=>Array.from({length:5},()=>[]));
 (S.classes||[]).forEach(c=>{
  const cs=curClassSem(c,sem);
  Object.entries(cs.assignments||{}).forEach(([k,a])=>{
   if(a&&a.roomId===roomId){
    const[d,p]=k.split("-").map(Number);
    if(p<6&&d<5){
     const subj=(cs.timetable[p]&&cs.timetable[p][d])||"";
     const t=teacherById(a.teacherId);
     grid[p][d].push({classId:c.id,label:classLabel(c),subject:subj,teacher:t?t.name+"T":""});
    }
   }
  });
 });
 return grid;
}

/* ---------- 6단계: 교육과정 내용에 어울리게 진도·안전(51)·범교과 지능 재분배 ---------- */
function redistributeCurriculumByContent(cls){
 cls=cls||curClass();
 const gStr=String(cls.grade);
 const gd=S.grades[gStr];
 if(!gd)return {progressCount:0,safetyCount:0,topicCount:0};

 // 1. 1·2학기 진도표를 실제 2022 개정 교과서 단원·차시 DB와 연간시수에 맞게 재분배
 [1,2].forEach(sem=>{
  const cs=curClassSem(cls,sem);
  const ann=getAnnualData(cls,sem);
  // 실제 연간시간표 시수(또는 계획 시수)에 맞춰 교과별 시수 재정비
  const virtualSubjs=gd.subjects.map(s=>{
   const actualCnt=ann.counts[s.name]||0;
   const planned=sem===1?(+s.plan1||0):(+s.plan2||0);
   const cnt=actualCnt>0?actualCnt:planned;
   return {...s,plan1:sem===1?cnt:s.plan1,plan2:sem===2?cnt:s.plan2};
  });
  cs.progress=generateProgressForSem(virtualSubjs,sem,gStr,false);
  // 기존 태그 초기화 후 내용 적합도 기반으로 재분배
  cs.progress.forEach(p=>{p.safetyId="";p.safetySub="";p.tags=[];});
 });

 const p1=(curClassSem(cls,1).progress||[]).filter(p=>!p.excess);
 const p2=(curClassSem(cls,2).progress||[]).filter(p=>!p.excess);

 // 교과별 안전 7대 영역 적합도 가중치
 const SAF_SUBJ_WEIGHT={
  life:["체육","즐거운 생활","실과","창체","과학","슬기로운 생활"],
  traffic:["사회","슬기로운 생활","체육","창체","국어","바른 생활"],
  violence:["도덕","바른 생활","국어","사회","창체"],
  drug:["실과","도덕","과학","학교자율시간","창체","국어"],
  disaster:["과학","사회","슬기로운 생활","창체","체육"],
  job:["과학","실과","미술","창체","슬기로운 생활"],
  firstaid:["체육","창체","과학","즐거운 생활","실과"]
 };

 const scoreFor=(p,kwStr,prefSubjs)=>{
  const txt=`${p.subject} ${p.unit||""} ${p.title||""}`;
  const kws=String(kwStr||"").split(/[,/\s]+/).map(x=>x.trim()).filter(x=>x.length>=2);
  let sc=0;
  kws.forEach(k=>{if(txt.includes(k))sc+=12;});
  const sIdx=(prefSubjs||[]).indexOf(p.subject);
  if(sIdx>=0)sc+=Math.max(2,10-sIdx*2);
  // 이미 태그가 적은 차시 우대 (특정 차시에 몰림 방지)
  sc-=((p.tags||[]).length*2+(p.safetyId?5:0));
  return sc;
 };

 // 2. 안전교육 7대 표준안(51차시) 1·2학기 균등 분산 + 내용 적합도 최우선 배정
 let safetyAssigned=0;
 SAFETY_7_DOMAINS.forEach(dom=>{
  const target=(gd.safety&&gd.safety.targets&&gd.safety.targets[dom.id]!=null)?+gd.safety.targets[dom.id]:dom.req;
  const need1=Math.max(dom.minSem,Math.ceil(target/2));
  const need2=Math.max(dom.minSem,target-need1);
  const prefs=SAF_SUBJ_WEIGHT[dom.id]||[];

  [[p1,need1],[p2,need2]].forEach(([pool,need])=>{
   const cands=pool.filter(p=>!p.safetyId).map(p=>({p,sc:scoreFor(p,dom.kw,prefs)}))
    .sort((a,b)=>b.sc-a.sc||a.p.seq-b.p.seq);
   // 단원/교과 고르게 분산 선택
   const picked=[];
   const usedSubj={};
   for(const c of cands){
    if(picked.length>=need)break;
    const uCnt=usedSubj[c.p.subject]||0;
    if(c.sc<8&&uCnt>=2&&cands.length>need*2)continue;
    picked.push(c.p);
    usedSubj[c.p.subject]=uCnt+1;
   }
   for(const c of cands){
    if(picked.length>=need)break;
    if(!picked.includes(c.p))picked.push(c.p);
   }
   picked.forEach((p,idx)=>{
    p.safetyId=dom.id;
    p.safetySub=dom.subcats[idx%dom.subcats.length];
    safetyAssigned++;
   });
  });
 });

 // 3. 범교과 15종도 교과·단원·학습내용 적합도 최우선 + 1·2학기 분산 재분배
 const TOPIC_SUBJ_WEIGHT={
  "안전·건강교육":["체육","창체","과학","슬기로운 생활","즐거운 생활"],
  "인성교육":["도덕","바른 생활","국어","창체","음악"],
  "진로교육":["창체","사회","실과","슬기로운 생활","국어"],
  "민주시민교육":["사회","도덕","바른 생활","창체","국어"],
  "인권교육":["도덕","사회","국어","바른 생활","창체"],
  "다문화교육":["사회","도덕","음악","미술","영어","즐거운 생활"],
  "통일교육":["사회","도덕","바른 생활","음악","국어"],
  "독도교육":["사회","국어","미술","바른 생활","창체"],
  "경제·금융교육":["수학","사회","실과","창체"],
  "환경·지속가능발전교육":["과학","사회","미술","슬기로운 생활","학교자율시간"],
  "학교폭력예방교육":["도덕","바른 생활","창체","체육","국어"],
  "양성평등·성교육":["도덕","실과","창체","바른 생활","사회"],
  "생명존중·자살예방교육":["도덕","바른 생활","국어","창체","미술"],
  "아동학대·가정폭력예방":["도덕","바른 생활","창체","사회"],
  "디지털역량·SW·AI윤리":["실과","학교자율시간","국어","도덕","창체"]
 };
 let topicAssigned=0;
 (gd.topics||[]).forEach(t=>{
  const req=+t.req||0;
  if(req<=0)return;
  const need1=Math.ceil(req/2), need2=req-need1;
  const prefs=TOPIC_SUBJ_WEIGHT[t.name]||[];
  [[p1,need1],[p2,need2]].forEach(([pool,need])=>{
   if(need<=0)return;
   const cands=pool.filter(p=>!(p.tags||[]).includes(t.name))
    .map(p=>({p,sc:scoreFor(p,t.kw,prefs)}))
    .sort((a,b)=>b.sc-a.sc||a.p.seq-b.p.seq);
   cands.slice(0,need).forEach(c=>{
    if(!Array.isArray(c.p.tags))c.p.tags=[];
    c.p.tags.push(t.name);
    topicAssigned++;
   });
  });
 });

 // 동학년 다른 반도 진도표 구조 통일이 필요할 수 있으므로 현재 학급에 저장 후 캐시 무효화
 S.sample=false;invalidateCache();save();
 return {progressCount:p1.length+p2.length,safetyCount:safetyAssigned,topicCount:topicAssigned};
}

