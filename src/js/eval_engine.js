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
  {id:"creative",tab:4,name:"창의적 체험활동 3영역 균형",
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
  {id:"timetable",tab:3,name:"기초시간표·전담·특별실 충돌",
   state:ttOk?"ok":"err",
   msg:ttOk?`${gClasses.length}학급 배치 완료 · 충돌 0건`
    :[emptyCells?`빈 칸 ${emptyCells}개`:"",gradeConf.length?`충돌 ${gradeConf.length}건`:""].filter(Boolean).join(" · ")},
  {id:"doc",tab:7,name:"진도표·출판사·학년교육과정(Ⅰ~Ⅴ)",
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
