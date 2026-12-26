/* ---------- 전교(1~6학년) 통합 상태 관리 + IndexedDB/localStorage 이중 저장 ---------- */
const STORE_KEY="dample-oneclick-v21", PREV_KEY="dample-oneclick-v20";
const IDB_NAME="DampleCurriculumDB", IDB_STORE="state";

function bandKeyOf(grade){
 const g=+grade||4;
 return g<=2?"1-2":g<=4?"3-4":"5-6";
}
function bandPairOf(grade){
 const g=+grade||4;
 return g<=2?["1","2"]:g<=4?["3","4"]:["5","6"];
}

/* 샘플 교과별 단원·차시 제목 풀 (안전 7대·범교과 키워드 고르게 포함) */
const SAMPLE_TITLES={
 "국어":["작품 읽고 생각 나누기","인권 존중하며 토의하기","환경 보호 글쓰기","교통안전 표어 만들기","인성 이야기 읽기","중심 생각 파악하기","매체와 디지털윤리 살피기","우리말과 독도 이야기","생명 존중 편지 쓰기","약물 오남용 예방 안내문 쓰기"],
 "수학":["큰 수와 생활 통계","각도와 도형 탐구","곱셈과 나눗셈 활용","경제·금융 용돈 기입장","막대그래프와 안전 통계","규칙 찾고 설명하기","분수의 덧셈과 뺄셈","소수와 생활 측정","자료 정리와 문제해결","횡단보도 안전 거리 계산"],
 "사회":["우리 지역의 모습과 공공기관","인권과 민주주의·자치","환경 문제와 지속가능발전","재난 안전 지도 만들기","진로와 직업 세계 탐색","교통의 발달과 보행자 안전","우리 지역 문화유산과 독도","다문화 사회 이해하기","평화와 통일 이야기","경제 활동과 현명한 소비"],
 "과학":["식물과 생태계 지키기","물의 상태 변화와 기후","실험실 안전 수칙 익히기","화산과 지진 재난 대피","빛과 그림자 탐구","날씨와 태풍 안전","자석과 생활 제품 안전","생물과 환경 보전","에너지 절약 실천","과학 탐구 발표하기"],
 "실과":["생활 속 소프트웨어·AI 이해","건강한 식생활과 식품안전","조리 실습과 직업안전","가정생활과 양성평등","디지털 정보통신윤리 실천","친환경 생활 용품 만들기"],
 "영어":["자기소개와 친구 사랑","건강한 생활 습관 말하기","직업 이름과 진로 말하기","교통안전 표지판 읽기","날씨와 환경 말하기","길 안내와 보행 안전","다양한 문화 인사하기","좋아하는 활동 표현하기"],
 "음악":["노래 부르며 인성 기르기","리듬 악기 협동 연주","우리나라 민요와 통일 노래","환경 사랑 노래 부르기","합창으로 마음 모으기","생활 속 소리 탐색"],
 "미술":["환경 보호 포스터 그리기","색으로 마음·생명 표현","재활용품 작품 만들기","안전 표지판 디자인하기","우리 지역·독도 풍경 그리기","다문화 전통 무늬 꾸미기"],
 "체육":["체력 운동과 신체활동 안전","물놀이·생존수영 안전","구기 운동과 시설 안전","자전거 교통안전 수칙","응급처치·심폐소생술 기초","협동 스포츠와 학교폭력 예방"],
 "도덕":["정직과 책임·인성 실천","생명 존중과 자살예방","인권 존중과 장애인식개선","학교폭력 예방과 친구 사랑","가정폭력·아동학대 예방과 가족","사이버·스마트폰 중독 예방과 예절"],
 "바른 생활":["학교생활 규칙과 인성","친구와 사이좋게(학교폭력 예방)","가족 사랑과 아동학대 예방","우리나라와 독도·통일 사랑","공공장소 예절과 민주시민","생명 존중과 배려 실천"],
 "슬기로운 생활":["등하굣길 교통안전 살펴보기","우리 동네와 환경 지키기","계절 변화와 재난 안전","건강한 식생활과 감염병 예방","다양한 직업과 나의 꿈","우리 주변 안전 시설 탐구"],
 "즐거운 생활":["신체활동 안전 놀이","노래와 율동으로 마음 나누기","재활용품 만들기(환경)","다문화 세계 놀이 체험","화재·지진 대피 역할놀이","응급상황 119 신고 놀이"],
 "창체":["자율·자치: 학급세우기 및 규칙 정하기","안전교육: 화재·지진 대피 훈련","안전교육: 흡연·약물·사이버·도박 중독 예방","안전교육: 응급처치 및 심폐소생술 실습","법정의무: 학교폭력·성폭력·유괴 예방","동아리: 학술·문화·예술 동아리 활동","진로: 나의 꿈과 적성 탐색하기","봉사·행사: 환경정화 및 현장체험학습"],
 "학교자율시간":["온라인 협업과 디지털윤리","생활 속 데이터 수집·분석","AI 활용 문제해결 프로젝트","지역사회 안전·환경 탐구","프로젝트 발표와 성찰"]
};

function makeEmptyTimetable(){return Array.from({length:7},()=>Array(5).fill(""));}

/* 학기별 수업일 및 연간 배당 시수 계산 */
function computeTermCounts(periods,timetable,events,dayAdjustments,start,end){
 const hol=noClassDates(events,start,end);
 const counts={};
 let days=0,cap=0;
 eachDateStr(start,end,(iso,dow)=>{
  if(dow>=1&&dow<=5&&!hol.has(iso)){
   days++;
   const base=periods[dow-1]||0;
   const adj=(dayAdjustments||[]).find(a=>a.date===iso);
   const total=adj?Math.max(1,Math.min(10,+adj.periods||base)):base;
   cap+=total;
   for(let p=0;p<total;p++){
    const subj=p<base?(timetable[p]&&timetable[p][dow-1])||"":((adj&&adj.extraSubjects&&adj.extraSubjects[p-base])||"");
    if(subj)counts[subj]=(counts[subj]||0)+1;
   }
  }
 });
 return {counts,days,cap};
}

function buildSampleTimetable(grade,subjects,periods){
 const grid=makeEmptyTimetable();
 const bag=[];
 subjects.forEach(s=>{
  const w=+s.weekly||0;
  for(let i=0;i<w;i++)bag.push(s.name);
 });
 // 결정론적·균형 배치 (같은 날 같은 과목 최대 2회)
 const totalSlots=periods.reduce((a,b)=>a+b,0);
 const ordered=bag.slice(0,totalSlots);
 let cursor=0;
 for(let pass=0;pass<3&&ordered.length;pass++){
  for(let d=0;d<5;d++){
   for(let p=0;p<periods[d];p++){
    if(grid[p][d])continue;
    let pickIdx=-1;
    for(let k=0;k<ordered.length;k++){
     const idx=(cursor+k)%ordered.length;
     const name=ordered[idx];
     const sameDay=grid.filter(r=>r[d]===name).length;
     if(sameDay<(pass===0?1:pass===1?2:3)){pickIdx=idx;break;}
    }
    if(pickIdx>=0){
     grid[p][d]=ordered.splice(pickIdx,1)[0];
     cursor++;
    }
   }
  }
 }
 return grid;
}

function generateProgressForSem(subjects,sem,grade,autoTag){
 const gStr=String(grade||"4"), semStr=String(sem||1);
 const realGradeUnits=(typeof REAL_UNITS_BY_GRADE!=="undefined"&&REAL_UNITS_BY_GRADE[gStr]&&REAL_UNITS_BY_GRADE[gStr][semStr])||{};
 const realGradeLessons=(typeof REAL_LESSONS_BY_GRADE!=="undefined"&&REAL_LESSONS_BY_GRADE[gStr])||{};
 const out=[];
 let id=1;
 subjects.forEach(s=>{
  const plan=sem===1?(+s.plan1||0):(+s.plan2||0);
  if(plan<=0)return;
  const autoFallbackUnits=+grade>=5
   ?[{u:"1. 디지털 사회와 데이터 이해",n:8},{u:"2. 슬기로운 AI·정보 활용",n:8},{u:"3. 온라인 협업 문제해결 프로젝트",n:8},{u:"4. 프로젝트 발표와 성찰",n:8}]
   :[{u:"1. 우리 고장 생태 환경 탐색",n:7},{u:"2. 생활안전 지도 만들기",n:8},{u:"3. 마을 생태·안전 실천 프로젝트",n:8},{u:"4. 탐구 결과 공유와 성찰",n:6}];
  const units=realGradeUnits[s.name]||(s.name==="학교자율시간"?autoFallbackUnits:[]);
  const lessons=realGradeLessons[s.name]||[];
  const pool=SAMPLE_TITLES[s.name]||[s.name+" 핵심 개념 탐구",s.name+" 활동 및 적용"];

  // 실제 교과서 단원별 차시 비율에 맞춰 plan 차시 전개
  const expandedUnits=[];
  if(units.length){
   const totalRef=units.reduce((a,x)=>a+(x.n||1),0);
   units.forEach(x=>{
    const cnt=Math.max(1,Math.round((x.n||1)*plan/Math.max(1,totalRef)));
    for(let k=0;k<cnt;k++)expandedUnits.push({u:x.u,subIdx:k+1});
   });
  }
  const lessonByUnit={};
  lessons.forEach(ls=>{
   if(!lessonByUnit[ls.u])lessonByUnit[ls.u]=[];
   lessonByUnit[ls.u].push(ls);
  });
  const unitLessonCursor={};

  for(let i=1;i<=plan;i++){
   const pick=expandedUnits[i-1]||expandedUnits[expandedUnits.length-1];
   const unitName=pick?pick.u:`${Math.floor((i-1)/Math.max(4,Math.ceil(plan/5)))+1}단원`;
   const subNo=pick?pick.subIdx:i;
   let title="", pages="";
   if(autoTag){
    const uList=lessonByUnit[unitName];
    if(uList&&uList.length){
     const ci=unitLessonCursor[unitName]||0;
     if(ci<uList.length){
      title=uList[ci].t;
      pages=uList[ci].p||"";
      unitLessonCursor[unitName]=ci+1;
     }
    }
    if(!title){
     const anyLs=lessons[(i-1)%Math.max(1,lessons.length)];
     if(anyLs&&lessons.length>=6&&i<=lessons.length){
      title=anyLs.t;pages=anyLs.p||"";
     }else{
      title=`${unitName} (${subNo}차시) — ${pool[(i-1)%pool.length]}`;
     }
    }
   }
   out.push({id:id++,subject:s.name,seq:i,unit:unitName,pages,title,tags:[],safetyId:"",safetySub:"",excess:false});
  }
 });
 return out;
}

function autoPopulateSafetyAndTopics(progressList,safetyTargets,topics,sem){
 // 안전 7대 표준안 (학기당 목표의 절반씩 고르게 배정)
 SAFETY_7_DOMAINS.forEach(dom=>{
  const target=safetyTargets[dom.id]??dom.req;
  const semNeed=sem===1?Math.ceil(target/2):Math.floor(target/2);
  const kws=dom.kw.split(",");
  const cand=progressList.filter(p=>!p.excess&&!p.safetyId&&kws.some(k=>p.title.includes(k)));
  const fallback=progressList.filter(p=>!p.excess&&!p.safetyId&&(p.subject==="창체"||p.subject==="체육"||p.subject==="도덕"||p.subject==="바른 생활"||p.subject==="슬기로운 생활"));
  const pool=cand.concat(fallback);
  let placed=0;
  for(let i=0;i<pool.length&&placed<semNeed;i++){
   const p=pool[i];
   if(p.safetyId)continue;
   p.safetyId=dom.id;
   p.safetySub=dom.subcats[placed%dom.subcats.length];
   placed++;
  }
 });
 // 범교과 태그 배정
 (topics||[]).forEach(t=>{
  const semNeed=sem===1?Math.ceil(t.req/2):Math.floor(t.req/2);
  const kws=(t.kw||"").split(",").map(x=>x.trim()).filter(Boolean);
  const cand=progressList.filter(p=>!p.excess&&kws.some(k=>p.title.includes(k)));
  let placed=0;
  for(let i=0;i<cand.length&&placed<semNeed;i++){
   if(!cand[i].tags.includes(t.name)){cand[i].tags.push(t.name);placed++;}
  }
 });
}

function createGradeObj(grade,isSample,schoolEvents,dayAdjustments,sem1Range,sem2Range){
 const gStr=String(grade);
 const preset=GRADE_PRESETS_2022[gStr];
 const periods=clone(preset.periods);
 const subjects=preset.subjects.map(s=>({
  name:s.name,group:s.group,base:s.base,delta:0,
  plan1:Math.round(s.base/2),plan2:s.base-Math.round(s.base/2),
  weekly:s.weekly,publisher:s.pub,competency:s.competency
 }));

 // 6학년 샘플에는 실제 경운초 6학년처럼 학교자율시간 32시간 편성 예시 반영!
 const autonomy={
  enabled:isSample&&(+grade===3||+grade===4||+grade===5||+grade===6),
  title:+grade>=5?"정보화 사회와 인공지능(데이터·AI)":"우리 고장 생태·안전 탐구",
  hours:+grade>=5?32:+grade>=3?29:0,
  semester:2,
  desc:+grade>=5?"온라인 협업, 슬기로운 데이터 생활, AI 문제해결 프로젝트":"지역 생태 조사, 생활안전 지도 제작, 마을 프로젝트"
 };
 if(isSample&&autonomy.enabled){
  // 2022 개정 학교자율시간 시수 확보 (감축분 합 = 학교자율시간 시수, 교과별 ±20% 이내 준수)
  const cuts=+grade>=5?{"국어":-10,"사회":-6,"수학":-8,"과학":-8}:{"국어":-10,"사회":-6,"수학":-7,"과학":-6};
  let sumCut=0;
  subjects.forEach(s=>{
   if(cuts[s.name]){
    s.delta=cuts[s.name];
    const ann=s.base+s.delta;
    s.plan1=Math.round(ann/2);s.plan2=ann-s.plan1;
    sumCut+=-cuts[s.name];
   }
  });
  subjects.push({
   name:"학교자율시간",group:"자율시간",base:0,delta:sumCut,
   plan1:0,plan2:sumCut,weekly:2,publisher:"해당 없음",
   competency:"디지털·AI 기초소양, 창의적 문제해결"
  });
 }

 // 창체 3영역 배당
 const crTotal=(subjects.find(s=>s.name==="창체")||{base:102}).base;
 const autoH=+grade===1?102:68;
 const clubH=25;
 const careerH=Math.max(9,crTotal-autoH-clubH);
 const creative={
  domains:[
   {id:"auto",name:"자율·자치활동",sem1:Math.ceil(autoH/2),sem2:Math.floor(autoH/2),
    detail:+grade===1?"입학초기 적응활동(34), 학급자치, 학교행사, 안전·의무교육":"학급세우기, 자치회의, 학교행사, 생존수영, 법정의무교육"},
   {id:"club",name:"동아리활동",sem1:Math.ceil(clubH/2),sem2:Math.floor(clubH/2),
    detail:+grade<=2?"동요·표현 동아리":+grade<=4?"연극·창의 동아리":"난타·스포츠·학술 동아리"},
   {id:"career",name:"진로활동",sem1:Math.ceil(careerH/2),sem2:Math.floor(careerH/2),
    detail:+grade===6?"자기이해, 진로탐색, 중학교 진로연계교육":"나의 강점 탐색, 진로체험, 진로설계"}
  ],
  activities:isSample?[
   {sem:1,month:"3월",domain:"auto",subarea:"자율활동",title:"시업식 및 학급세우기",hours:3,note:"학교행사"},
   {sem:1,month:"3월",domain:"auto",subarea:"자치활동",title:"학급 임원선거 및 자치회의",hours:2,note:"자치"},
   {sem:1,month:"4월",domain:"auto",subarea:"자율활동",title:"봄 현장체험학습 및 안전교육",hours:6,note:"안전연계"},
   {sem:1,month:"5월",domain:"club",subarea:"학술·문화·예술활동",title:"학년 특색 동아리 활동 (1학기)",hours:Math.ceil(clubH/2),note:"정기운영"},
   {sem:1,month:"6월",domain:"career",subarea:"진로탐색",title:"진로 체험의 날 및 적성 탐색",hours:Math.ceil(careerH/2),note:"진로"},
   {sem:2,month:"9월",domain:"auto",subarea:"자치활동",title:"2학기 학급 자치회 및 다모임",hours:4,note:"자치"},
   {sem:2,month:"10월",domain:"club",subarea:"학술·문화·예술활동",title:"학년 특색 동아리 활동 (2학기)",hours:Math.floor(clubH/2),note:"발표회 연계"},
   {sem:2,month:"11월",domain:"career",subarea:"진로설계 및 실천",title:+grade===6?"중학교 진로연계교육 프로젝트":"꿈 발표회 및 진로 포트폴리오",hours:Math.floor(careerH/2),note:"진로연계"}
  ]:[]
 };

 const safetyTargets={};
 SAFETY_7_DOMAINS.forEach(d=>safetyTargets[d.id]=d.req);

 const topics=CROSS_CURRICULAR_PRESETS.slice(0,12).map(t=>({name:t.name,cat:t.cat,req:t.req,kw:t.kw}));

 // 학년군 이전 학년 시수 (짝수 학년은 직전 홀수 학년 기준값 기본 탑재)
 const prevYearPlans={};
 const pair=bandPairOf(grade);
 const prevPreset=GRADE_PRESETS_2022[pair[0]];
 prevPreset.subjects.forEach(s=>{prevYearPlans[s.name]=s.base;});

 return {
  grade:gStr,
  periods,
  subjects,
  prevYearPlans,
  autonomy,
  creative,
  safety:{
   targets:safetyTargets,
   drills:isSample?["화재 대피 훈련 (4월)","지진 대피 훈련 (10월)"]:[]
  },
  topics,
  projects:isSample?[
   {id:1,title:`${gStr}학년 우리 동네 안전·환경 프로젝트`,target:30,term:"1학기",competency:"공동체·문제해결",ids:[]},
   {id:2,title:`${gStr}학년 배움과 성장 융합 프로젝트`,target:30,term:"2학기",competency:"창의적 사고·소통",ids:[]}
  ]:[],
  curriculumDoc:{
   slogan:isSample?`소통으로 공감하고 협력으로 문제를 해결하는 행복한 ${gStr}학년`:"",
   boyCount:isSample?35:0,
   girlCount:isSample?29:0,
   analysis:isSample?[
    {cat:"학생(학습면)",status:`교과 내용의 추상화가 시작되며 학습 의욕은 높으나 자기주도적 학습 습관 정착이 필요함`,implication:`기초 학력 진단 맞춤형 보충 및 배움 공책 활용 메타인지 훈련 강화`},
    {cat:"학생(생활면)",status:`스마트폰 사용 증가로 사이버 예절 지도가 필요하며, 규칙 준수와 자기 조절 능력이 발달 중인 시기임`,implication:`학급 자치 활동과 고운 말 쓰기를 통해 자율적 준법정신과 도덕성 함양`},
    {cat:"학생(신체면)",status:`움직임이 커지고 활동량이 많아지는 반면, 일상 속 위험 상황 인지 및 안전 대처는 미숙함`,implication:`놀이·체육 활동 시 안전 수칙 습관화 및 안전 51차시 체험형 운영 강화`},
    {cat:"학생(환경면)",status:`정서적 지지 및 가정 내 학습 지원 환경에 개인별 격차가 존재함`,implication:`심리적 안전망 구축 및 학교 중심의 완결형 교육과정 운영`},
    {cat:"학부모",status:`맞벌이 가구 비율이 높고 기초학력·안전·디지털 역량 교육에 대한 학교 신뢰와 기대가 높음`,implication:`온라인 알림장·유연한 상담 창구로 소외 없는 교육 참여 보장`},
    {cat:"교사",status:`학생 맞춤형 생활지도 역량과 에듀테크·교구 활용 수업 전문성을 보유함`,implication:`학년 공통 생활 협약 수립 및 일관된 협력적 학년 교육과정 운영`}
   ]:[],
   goals:isSample?[
    "통합적인 기초 학력을 정착시키고 지적 성장의 토대를 마련한다.",
    "스스로 문제를 발견하고 해결하는 자기주도적 역량을 강화한다.",
    "소통하며 함께 협력하여 과제를 수행하는 능력을 신장한다.",
    "존중과 공감으로 공동체의 평화에 기여하는 성숙한 민주 시민 의식을 함양한다."
   ]:["","","",""],
   priorities:isSample?[
    {area:"교과",focus:"• 협력중심 프로젝트학습 활성화\n• 자기주도적 학습 습관 형성",action:"① 교과 간 통합 설계를 통한 융합적 사고력 신장\n② 사회적 상호작용 중심의 협동적 탐구 문화 조성"},
    {area:"창의적\n체험활동",focus:"• 자율·자치 활동\n• 동아리 활동\n• 진로 활동",action:"① 학생 주도의 학급 자치 문화를 조성하여 성숙한 시민 의식의 기틀을 마련함\n② 타인과 소통하며 함께 만들어가는 체험 활동을 통해 소질을 계발함\n③ 자신의 강점과 가치관을 이해하여 미래 지향적 진로 설계 역량을 강화함"},
    {area:"생활\n지도",focus:"• 존중과 공감의 회복적 생활교육을 통한 평화로운 교실 만들기\n• 바른 언어 습관 및 기본 생활 습관의 내면화",action:"① 관계의 회복과 소통을 통한 심리적 안전망 구축 및 평화 공동체 구현\n② 일상의 실천을 통한 자율적 도덕성 및 올바른 인성 가치 내면화"}
   ]:[],
   specialFeature:isSample?`협동 중심의 프로젝트 학습을 통한 소통과 협력의 공동체 가치 내면화\n공감과 배려의 회복적 생활교육을 통한 건강한 또래 관계 및 사회성 기르기`:"",
   fieldTrips:isSample?[
    {seq:1,date:"2027-05-07",place:"병암서원",theme:"어린이 선비가 되어요\n선비정신 알고 생활 예절 익히기",hours:"자2, 체2, 도2\n(자율2)",transport:"버스",buses:"학급별 1대"},
    {seq:2,date:"2027-05-13~19",place:"서구청소년수련관",theme:"생존수영\n생존을 위한 수영의 기초 익히기",hours:"체10",transport:"버스",buses:"학년별 1대"}
   ]:[],
   evaluations:isSample?subjects.filter(s=>s.name!=="창체"&&s.name!=="학교자율시간").slice(0,6).map(s=>{
    const bMap=(typeof STANDARDS_DB_2022!=="undefined"&&STANDARDS_DB_2022[bandKeyOf(gStr)]&&STANDARDS_DB_2022[bandKeyOf(gStr)][s.name])||{};
    const domName=Object.keys(bMap)[0]||"핵심 영역";
    const stdTxt=(bMap[domName]&&bMap[domName][0])||`[${gStr}학년 ${s.name}] 핵심 성취기준 도달 및 적용`;
    const uList=(typeof REAL_UNITS_BY_GRADE!=="undefined"&&REAL_UNITS_BY_GRADE[gStr]&&REAL_UNITS_BY_GRADE[gStr]["1"]&&REAL_UNITS_BY_GRADE[gStr]["1"][s.name])||[];
    const uName=(uList[0]&&uList[0].u)||"1단원";
    const core=stdTxt.replace(/\[[246][가-힣]{1,3}\d{2}-\d{2}\]\s*/g,"").replace(/\.$/,"").trim();
    const shortCore=core.length>48?core.slice(0,48)+"…":core;
    return {
     subject:s.name,sem:"1학기",domain:domName,unit:uName,standard:stdTxt,
     element:`• ${shortCore}`,method:"서술·논술형·관찰평가",timing:"4~6월",scale:"3",
     levels:{
      very:`${shortCore} 활동을 스스로 구체적이고 정확하게 수행하며 모범을 보임.`,
      good:`${shortCore} 활동의 핵심 내용을 이해하고 대체로 잘 수행함.`,
      effort:`교사나 친구의 안내를 받아 ${shortCore} 활동의 기초적인 부분에 참여하려 노력함.`
     }
    };
   }):[]
  }
 };
}

function sampleState(){
 const sem1Start="2027-03-02", sem1End="2027-07-16";
 const sem2Start="2027-08-23", sem2End="2027-12-30";
 const events=[
  {date:"2027-03-02",name:"시업식·입학식",type:"행사"},
  {date:"2027-03-19",name:"학부모 상담 주간",type:"행사"},
  {date:"2027-04-16",name:"봄 현장체험학습",type:"전일행사"},
  {date:"2027-05-04",name:"재량휴업일",type:"휴업일"},
  {date:"2027-05-14",name:"스승의 날·사제존중행사",type:"행사"},
  {date:"2027-06-11",name:"어울림 체육대회",type:"전일행사"},
  {date:"2027-07-16",name:"여름방학식",type:"행사"},
  {date:"2027-08-23",name:"2학기 개학식",type:"행사"},
  {date:"2027-10-15",name:"가을 현장체험학습",type:"전일행사"},
  {date:"2027-11-05",name:"학예 발표회",type:"행사"},
  {date:"2027-12-30",name:"겨울방학식",type:"행사"}
 ];
 const dayAdjustments=[
  {date:"2027-05-21",periods:4,reason:"학부모 공개수업 단축",extraSubjects:[]},
  {date:"2027-06-18",periods:7,reason:"시수 보충 연장수업",extraSubjects:["국어"]}
 ];

 const grades={};
 GRADES.forEach(g=>{
  grades[g]=createGradeObj(g,true,events,dayAdjustments,[sem1Start,sem1End],[sem2Start,sem2End]);
 });

 // 전교 전담교사 4명 & 특별실 4곳 (현실적인 주당 21시간 이하 배정: 영어 20h, 과학 18h, 체육 18h, 음악 16h)
 const teachers=[
  {id:"t-eng",name:"이영어",subject:"영어",grades:["3","4","5","6"],maxWeekly:21},
  {id:"t-sci",name:"박과학",subject:"과학",grades:["4","5","6"],maxWeekly:21},
  {id:"t-pe",name:"정체육",subject:"체육",grades:["4","5","6"],maxWeekly:21},
  {id:"t-mus",name:"최음악",subject:"음악",grades:["3","4","5","6"],maxWeekly:20}
 ];
 const rooms=[
  {id:"r-sci",name:"과학실",capacity:1},
  {id:"r-mus",name:"음악실",capacity:1},
  {id:"r-gym",name:"체육관",capacity:2},
  {id:"r-eng",name:"영어실",capacity:1}
 ];

 // 전교 1~6학년 각 2학급 (총 12학급) — 전담 충돌 없이 자동 배치!
 const classes=[];
 const teacherNames=["김샘플","이샘플","박샘플","최샘플","정샘플","강샘플","조샘플","윤샘플","장샘플","임샘플","한샘플","서샘플"];
 const usedTeacherSlots={}; // teacherId|day-period
 const usedTeacherCount={}; // teacherId -> weekly count
 const usedRoomSlots={}; // roomId|day-period -> count
 let cIdx=0;

 GRADES.forEach(g=>{
  const gd=grades[g];
  for(let cNo=1;cNo<=2;cNo++){
   const id=`c-${g}-${cNo}`;
   const tt1=buildSampleTimetable(g,gd.subjects,gd.periods);
   const asg1={};
   // 전담·특별실 충돌 없는 슬롯으로 자동 조정 및 배정
   if(+g>=3){
    const specSubjects=["영어","과학","체육","음악"];
    specSubjects.forEach(sp=>{
     const rawT=teachers.find(x=>x.subject===sp&&(!x.grades||x.grades.includes(g)));
     const r=rooms.find(x=>x.name===ROOM_FOR_SUBJECT[sp]);
     const pos=[];
     for(let p=0;p<7;p++)for(let d=0;d<5;d++)if(tt1[p][d]===sp)pos.push([d,p]);
     pos.forEach(([d,p])=>{
      const t=(rawT&&(usedTeacherCount[rawT.id]||0)<rawT.maxWeekly)?rawT:null;
      if(!t&&!r)return;
      const key=d+"-"+p;
      const tBusy=t&&usedTeacherSlots[t.id+"|"+key];
      const rBusy=r&&(usedRoomSlots[r.id+"|"+key]||0)>=r.capacity;
      if(!tBusy&&!rBusy){
       asg1[key]={teacherId:t?t.id:"",roomId:r?r.id:""};
       if(t){usedTeacherSlots[t.id+"|"+key]=id;usedTeacherCount[t.id]=(usedTeacherCount[t.id]||0)+1;}
       if(r)usedRoomSlots[r.id+"|"+key]=(usedRoomSlots[r.id+"|"+key]||0)+1;
      }else{
       let swapped=false;
       for(let td=0;td<5&&!swapped;td++){
        for(let tp=0;tp<gd.periods[td]&&!swapped;tp++){
         const tv=tt1[tp][td];
         if(!tv||specSubjects.includes(tv))continue;
         const tkey=td+"-"+tp;
         if(t&&usedTeacherSlots[t.id+"|"+tkey])continue;
         if(r&&(usedRoomSlots[r.id+"|"+tkey]||0)>=r.capacity)continue;
         tt1[tp][td]=sp;tt1[p][d]=tv;
         asg1[tkey]={teacherId:t?t.id:"",roomId:r?r.id:""};
         if(t){usedTeacherSlots[t.id+"|"+tkey]=id;usedTeacherCount[t.id]=(usedTeacherCount[t.id]||0)+1;}
         if(r)usedRoomSlots[r.id+"|"+tkey]=(usedRoomSlots[r.id+"|"+tkey]||0)+1;
         swapped=true;
        }
       }
      }
     });
    });
   }

   if(cNo===1){
    const tc1=computeTermCounts(gd.periods,tt1,events,dayAdjustments,sem1Start,sem1End);
    gd.subjects.forEach(s=>{
     if(s.name==="학교자율시간"){
      s.plan1=0;s.plan2=gd.autonomy.hours;
     }else{
      const annTarget=s.base+(s.delta||0);
      const c1=tc1.counts[s.name]||Math.round(annTarget/2);
      s.plan1=c1;
      s.plan2=Math.max(0,annTarget-c1);
     }
    });
   }

   const prog1=generateProgressForSem(gd.subjects,1,g,true);
   const prog2=generateProgressForSem(gd.subjects,2,g,true);
   autoPopulateSafetyAndTopics(prog1,gd.safety.targets,gd.topics,1);
   autoPopulateSafetyAndTopics(prog2,gd.safety.targets,gd.topics,2);

   if(cNo===1&&gd.projects.length>=2){
    gd.projects[0].ids=prog1.filter(p=>p.safetyId||p.tags.includes("환경·지속가능발전교육")||p.tags.includes("안전·건강교육")).slice(0,30).map(p=>p.id);
    if(gd.projects[0].ids.length<30){
     prog1.forEach(p=>{if(gd.projects[0].ids.length<30&&!gd.projects[0].ids.includes(p.id))gd.projects[0].ids.push(p.id);});
    }
    gd.projects[1].ids=prog2.slice(0,30).map(p=>p.id);
   }

   classes.push({
    id,grade:g,classNo:cNo,teacher:teacherNames[cIdx++%teacherNames.length],
    researchSubject:cNo===1?"국어, 수학, 과학":"사회, 체육, 미술",
    classFeature:cNo===1?"서로 배려하며 함께 성장하는 배움 공동체":"스스로 질문하고 탐구하는 즐거운 교실",
    schoolDuty:cNo===1?"교육과정·연구":"생활·안전",
    gradeDuty:cNo===1?"학년부장":"학년연구",
    clubName:gd.creative.domains[1].detail,
    sem:{
     1:{timetable:clone(tt1),fixed:{},assignments:clone(asg1),progress:prog1,progressVariants:{},neisText:"",neisApproved:{}},
     2:{timetable:clone(tt1),fixed:{},assignments:clone(asg1),progress:prog2,progressVariants:{},neisText:"",neisApproved:{}}
    }
   });
  }
 });

 const c41=classes.find(c=>c.id==="c-4-1");
 if(c41){
  const tt=c41.sem[1].timetable;
  const copy=clone(tt);
  if(copy[0]&&copy[0][0])copy[0][0]=copy[0][0]==="국어"?"수학":"국어";
  c41.sem[1].neisText=copy.slice(0,6).map(r=>r.map(v=>v||"-").join(" ")).join("\n");
 }

 return {
  version:22,
  sample:true,
  school:{
   name:"대구경운초등학교",
   year:2027,
   coverSlogan:"즐겁게 배우고 바르게 성장하는 학생",
   officeName:"대구·서부 교육의 방향",
   officeTasks:"(시교육청) 배움의 본질에 충실한 깊이 있는 탐구중심 학생주도수업 / (서부) 전통이 살아있는 문화예술교육",
   vision:"배움의 빛을 따뜻하게 나누고 미래를 누리는 온빛 경운교육",
   learner:"꿈을 키우며 배려와 창의로 세상을 밝히는 학생",
   schoolFeatures:"UP① 인성과 실력을 겸비한 인재를 육성하는 『High Five 경운』 / UP② 배움의 빛을 따뜻하게 나누고 미래를 누리는 『온빛 경운교육』",
   schoolFocus:"사람답게 살아가는 힘 키우기 · 지혜롭게 생각하고 살아가는 힘 키우기 · 당당하게 살아가는 힘 키우기 · 건강하게 살아가는 힘 키우기 · 다 함께 살아가는 힘 키우기",
   pillars:["바르게 행동하고 따뜻한 학생","배움과 성장을 주도하는 학생","소질을 찾아 꿈을 키워가는 학생","몸과 마음이 건강한 학생"],
   sem1Start,sem1End,sem2Start,sem2End,
   events,dayAdjustments
  },
  manual:{},
  grades,
  classes,
  teachers,
  rooms,
  ui:{grade:"4",classId:"c-4-1",semester:1},
  submissions:[
   {name:"전교 교육과정 편성·시수 점검표",due:"2027-02-19",status:"완료"},
   {name:"학년 교육과정 편성·운영 계획(Ⅰ~Ⅴ장)",due:"2027-02-24",status:"작성중"},
   {name:"전담·특별실 시간표 확정본",due:"2027-02-26",status:"완료"},
   {name:"학교안전교육 7대 표준안(51차시) 계획",due:"2027-02-26",status:"완료"},
   {name:"범교과·창체 연간 운영 계획",due:"2027-03-02",status:"작성중"},
   {name:"나이스 기초시간표 입력 대조",due:"2027-03-10",status:"미작성"}
  ],
  intakeLog:["<b>[2027학년도 전교 샘플 탑재]</b> 2022 개정 1~6학년(12학급), 전담 4명, 특별실 4곳, 안전 51차시, 학교자율시간 샘플이 준비되어 바로 체험할 수 있습니다."]
 };
}

function blankState(){
 const sem1Start="2027-03-02", sem1End="2027-07-16";
 const sem2Start="2027-08-23", sem2End="2027-12-30";
 const grades={};
 const classes=[];
 GRADES.forEach(g=>{
  grades[g]=createGradeObj(g,false,[],[],[sem1Start,sem1End],[sem2Start,sem2End]);
  const gd=grades[g];
  classes.push({
   id:`c-${g}-1`,grade:g,classNo:1,teacher:"",researchSubject:"",classFeature:"",schoolDuty:"",gradeDuty:"",clubName:"",
   sem:{
    1:{timetable:makeEmptyTimetable(),fixed:{},assignments:{},progress:generateProgressForSem(gd.subjects,1,g,false),progressVariants:{},neisText:"",neisApproved:{}},
    2:{timetable:makeEmptyTimetable(),fixed:{},assignments:{},progress:generateProgressForSem(gd.subjects,2,g,false),progressVariants:{},neisText:"",neisApproved:{}}
   }
  });
 });
 return {
  version:22,sample:false,
  school:{name:"",year:2027,coverSlogan:"",officeName:"시·도 및 지역교육청 교육의 방향",officeTasks:"",vision:"",learner:"",schoolFeatures:"",schoolFocus:"",pillars:["","","",""],sem1Start,sem1End,sem2Start,sem2End,events:[],dayAdjustments:[]},
  manual:{},grades,classes,teachers:[],rooms:[],
  ui:{grade:"4",classId:"c-4-1",semester:1},
  submissions:[
   {name:"전교 교육과정 편성·시수 점검표",due:"",status:"미작성"},
   {name:"학년 교육과정 편성·운영 계획(Ⅰ~Ⅴ장)",due:"",status:"미작성"},
   {name:"전담·특별실 시간표 확정본",due:"",status:"미작성"},
   {name:"학교안전교육 7대 표준안(51차시) 계획",due:"",status:"미작성"}
  ],
  intakeLog:[]
 };
}

/* ---------- 상태 접근 헬퍼 ---------- */
let S=sampleState();
let tab=0, subTab={timetable:"class",safety:"safety7",curriculum:"overview"};
let selChip=null, selCell=null, undoStack=[], curProjectId=1, progSubject="국어";
let neisDiffs=[], intakeText="", intakeFiles=[], toastMsg="", toastKind="ok";
let assignMode=false, assignTeacherId="", assignRoomId="";
let modalState=null; // {type:"preview"|"tags", ...}
let annualCache=new Map();

function invalidateCache(){annualCache.clear();}
function curGradeStr(){return String(S.ui.grade||"4");}
function curGradeObj(){return S.grades[curGradeStr()]||S.grades["4"];}
function curSem(){return S.ui.semester===2?2:1;}
function semRange(sem){
 return sem===2?[S.school.sem2Start,S.school.sem2End]:[S.school.sem1Start,S.school.sem1End];
}
/* 학년도 변경/타 연도 자료 투입 시 학기 기간·공휴일·일정·체험학습·제출일 일괄 자동 동기화 */
function applySchoolYear(newYear,opts={}){
 const y=Math.max(2020,Math.min(2040,parseInt(newYear,10)||2027));
 const oldY=parseInt(S.school.year,10)||2027;
 S.school.year=y;
 const terms=defaultTermDatesForYear(y);
 if(!opts.keepTerms||!String(S.school.sem1Start||"").startsWith(String(y))){
  S.school.sem1Start=terms.sem1Start;
  S.school.sem1End=terms.sem1End;
  S.school.sem2Start=terms.sem2Start;
  S.school.sem2End=terms.sem2End;
 }
 if(oldY!==y){
  const oldStr=String(oldY), newStr=String(y);
  // 기존 연도(oldY)에 묶여 있던 행사·단축수업·제출일·현장체험 날짜를 새 연도로 자연스럽게 전환
  (S.school.events||[]).forEach(e=>{
   if(String(e.date||"").startsWith(oldStr)){
    if(/시업식|입학식/.test(e.name))e.date=S.school.sem1Start;
    else if(/여름방학식/.test(e.name))e.date=S.school.sem1End;
    else if(/2학기\s*개학식/.test(e.name))e.date=S.school.sem2Start;
    else if(/겨울방학식|종업식/.test(e.name))e.date=S.school.sem2End;
    else e.date=shiftDateToYear(e.date,y,true);
   }
  });
  (S.school.dayAdjustments||[]).forEach(a=>{
   if(String(a.date||"").startsWith(oldStr))a.date=shiftDateToYear(a.date,y,true);
  });
  (S.submissions||[]).forEach(sub=>{
   if(String(sub.due||"").startsWith(oldStr))sub.due=shiftDateToYear(sub.due,y,false);
  });
  GRADES.forEach(g=>{
   const fts=S.grades[g]&&S.grades[g].curriculumDoc&&S.grades[g].curriculumDoc.fieldTrips;
   (fts||[]).forEach(f=>{
    if(String(f.date||"").startsWith(oldStr))f.date=f.date.replace(oldStr,newStr);
   });
  });
 }
 invalidateCache();
 return terms;
}
function classesOfGrade(grade){return (S.classes||[]).filter(c=>String(c.grade)===String(grade)).sort((a,b)=>a.classNo-b.classNo);}
function curClass(){
 let c=(S.classes||[]).find(x=>x.id===S.ui.classId);
 if(!c){
  const list=classesOfGrade(curGradeStr());
  c=list[0]||S.classes[0];
  if(c)S.ui.classId=c.id;
 }
 return c;
}
function curClassSem(cls,sem){
 cls=cls||curClass();sem=sem||curSem();
 if(!cls.sem)cls.sem={};
 if(!cls.sem[sem])cls.sem[sem]={timetable:makeEmptyTimetable(),fixed:{},assignments:{},progress:[],progressVariants:{},neisText:"",neisApproved:{}};
 return cls.sem[sem];
}
function classLabel(c){return c?`${c.grade}학년 ${c.classNo}반`:"미지정";}
function teacherById(id){return (S.teachers||[]).find(t=>t.id===id)||null;}
function roomById(id){return (S.rooms||[]).find(r=>r.id===id)||null;}
function assignmentLabel(a){
 if(!a)return "";
 const t=teacherById(a.teacherId),r=roomById(a.roomId);
 return [t?t.name+"T":"",r?r.name:""].filter(Boolean).join("·");
}
function gradeInfoLine(g){
 g=String(g||curGradeStr());
 return `${S.school.year}학년도 ${g}학년 (${curSem()}학기)`;
}
function classInfoLine(c){
 c=c||curClass();
 return `${S.school.year}학년도 ${classLabel(c)} (${curSem()}학기)`;
}

/* ---------- 연간시간표 캐시 엔진 (O(1) 날짜 조회 · 개별 교시 수정/행사 오버라이드 반영) ---------- */
function getAnnualData(cls,sem){
 cls=cls||curClass();sem=sem||curSem();
 const gd=S.grades[String(cls.grade)];
 const key=`${cls.id}|${sem}`;
 if(annualCache.has(key))return annualCache.get(key);
 const cs=curClassSem(cls,sem);
 const overrides=cs.annualOverrides||{};
 const [start,end]=semRange(sem);
 const hol=noClassDates(S.school.events,start,end);
 const evMap={};
 (S.school.events||[]).filter(e=>e.type==="행사").forEach(e=>{
  evMap[e.date]=evMap[e.date]?(evMap[e.date]+", "+e.name):e.name;
 });
 const lessons=[], counts={}, seqDateMap={};
 const crSubCounts={auto:0,club:0,career:0};
 // 창체 기본 3영역 비율 (명시적 crDom 없을 때 분배 기준)
 const crDoms=(gd.creative&&gd.creative.domains)||[];
 const crPlanA=crDoms[0]?(sem===1?+crDoms[0].sem1||0:+crDoms[0].sem2||0):0;
 const crPlanC=crDoms[1]?(sem===1?+crDoms[1].sem1||0:+crDoms[1].sem2||0):0;
 const crPlanR=crDoms[2]?(sem===1?+crDoms[2].sem1||0:+crDoms[2].sem2||0):0;
 let crUnassigned=0;

 let cap=0, maxP=Math.max(...gd.periods,1);
 eachDateStr(start,end,(iso,dow)=>{
  if(dow>=1&&dow<=5&&!hol.has(iso)){
   const day=dow-1, base=gd.periods[day]||0;
   const adj=(S.school.dayAdjustments||[]).find(a=>a.date===iso);
   const total=adj?Math.max(1,Math.min(10,+adj.periods||base)):base;
   cap+=total;
   if(total>maxP)maxP=total;
   const cells=[], cellMeta=[];
   const dayOv=overrides[iso]||{};
   for(let p=0;p<total;p++){
    const baseSubj=p<base?(cs.timetable[p]&&cs.timetable[p][day])||"":((adj&&adj.extraSubjects&&adj.extraSubjects[p-base])||"");
    const ov=dayOv[p];
    const v=(ov&&typeof ov.subj==="string")?ov.subj:baseSubj;
    const isModified=!!(ov&&typeof ov.subj==="string"&&(ov.subj!==baseSubj||ov.kind==="event"||ov.kind==="theme"));
    const meta=ov?{kind:ov.kind||(ov.subj!==baseSubj?"edit":"base"),baseSubj,note:ov.note||"",crDom:ov.crDom||""}:{kind:"base",baseSubj,note:"",crDom:""};
    cells.push(v);
    cellMeta.push(meta);
    if(v){
     counts[v]=(counts[v]||0)+1;
     const seq=counts[v];
     seqDateMap[v+"|"+seq]={date:iso,dow:DAYS[day],period:p+1};
     if(v==="창체"){
      if(meta.crDom&&Object.prototype.hasOwnProperty.call(crSubCounts,meta.crDom))crSubCounts[meta.crDom]++;
      else crUnassigned++;
     }
    }
   }
   const diff=total-base;
   const adjLbl=adj&&diff!==0?`${diff<0?"단축":"연장"} ${total}교시${adj.reason?"("+adj.reason+")":""}`:"";
   lessons.push({date:iso,day,cells,cellMeta,event:evMap[iso]||"",basePeriods:base,periods:total,adjustment:adjLbl});
  }
 });
 // 미지정 창체 차시는 3영역 계획 비율로 배분하여 통계표 표시
 if(crUnassigned>0){
  const planSum=Math.max(1,crPlanA+crPlanC+crPlanR);
  const addC=Math.round(crUnassigned*(crPlanC/planSum));
  const addR=Math.round(crUnassigned*(crPlanR/planSum));
  const addA=Math.max(0,crUnassigned-addC-addR);
  crSubCounts.auto+=addA;crSubCounts.club+=addC;crSubCounts.career+=addR;
 }
 const res={lessons,counts,seqDateMap,cap,maxP,crSubCounts};
 annualCache.set(key,res);
 return res;
}
function lessonSlotInfo(cls,sem,subject,seq){
 const data=getAnnualData(cls,sem);
 return data.seqDateMap[subject+"|"+seq]||null;
}
function lessonDateStr(cls,sem,subject,seq){
 const info=lessonSlotInfo(cls,sem,subject,seq);
 return info?info.date:"-";
}
function lessonKoreanWhen(cls,sem,subject,seq){
 const info=lessonSlotInfo(cls,sem,subject,seq);
 if(!info)return "-";
 const m=+info.date.slice(5,7), d=+info.date.slice(8,10);
 return `${m}.${d}(${info.dow})-${info.period}교시`;
}

/* ---------- 진도 행 수 동기화 (초과 보관) ---------- */
function syncProgressForClass(cls,sem){
 const gd=S.grades[String(cls.grade)];
 const cs=curClassSem(cls,sem);
 if(!Array.isArray(cs.progress))cs.progress=[];
 let maxId=cs.progress.reduce((m,p)=>Math.max(m,p.id||0),0);
 gd.subjects.forEach(s=>{
  const plan=sem===1?(+s.plan1||0):(+s.plan2||0);
  const rows=cs.progress.filter(p=>p.subject===s.name).sort((a,b)=>a.seq-b.seq);
  rows.forEach(p=>{p.excess=p.seq>plan;});
  let have=rows.filter(p=>!p.excess).length;
  let maxSeq=Math.max(0,...rows.map(p=>p.seq||0));
  while(have<plan){
   have++;maxSeq++;
   cs.progress.push({id:++maxId,subject:s.name,seq:maxSeq,unit:"",pages:"",title:"",tags:[],safetyId:"",safetySub:"",excess:false});
  }
 });
}
function syncGradeProgress(grade){
 classesOfGrade(grade).forEach(c=>{syncProgressForClass(c,1);syncProgressForClass(c,2);});
}

/* ---------- IndexedDB + localStorage 저장/불러오기 ---------- */
function openIDB(){
 return new Promise((resolve,reject)=>{
  if(typeof indexedDB==="undefined"){reject(new Error("no-idb"));return;}
  const req=indexedDB.open(IDB_NAME,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(IDB_STORE))req.result.createObjectStore(IDB_STORE);};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
}
async function idbSet(val){
 try{
  const db=await openIDB();
  const tx=db.transaction(IDB_STORE,"readwrite");
  tx.objectStore(IDB_STORE).put(val,STORE_KEY);
 }catch(e){}
}
async function idbGet(){
 try{
  const db=await openIDB();
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(IDB_STORE,"readonly");
   const req=tx.objectStore(IDB_STORE).get(STORE_KEY);
   req.onsuccess=()=>resolve(req.result||null);
   req.onerror=()=>reject(req.error);
  });
 }catch(e){return null;}
}
function save(){
 invalidateCache();
 idbSet(S);
 try{localStorage.setItem(STORE_KEY,JSON.stringify(S));}catch(e){}
}
async function hydrateState(){
 const fromIdb=await idbGet();
 if(fromIdb&&fromIdb.grades&&fromIdb.classes){
  if(fromIdb.sample&&(fromIdb.version||0)<22){S=sampleState();save();return;}
  S=fromIdb;return;
 }
 try{
  const raw=localStorage.getItem(STORE_KEY);
  if(raw){
   const parsed=JSON.parse(raw);
   if(parsed&&parsed.grades&&parsed.classes){
    if(parsed.sample&&(parsed.version||0)<22){S=sampleState();save();return;}
    S=parsed;return;
   }
  }
 }catch(e){}
 S=sampleState();
}

/* ---------- 학년·교사별 JSON 원클릭 취합(병합) ---------- */
function mergeSchoolJson(incoming){
 if(!incoming||!incoming.grades||!Array.isArray(incoming.classes))
  throw new Error("v2.0 형식의 백업 JSON이 아닙니다.");
 let mergedGrades=0, mergedClasses=0;
 Object.entries(incoming.grades).forEach(([g,gd])=>{
  if(S.grades[g]&&gd&&Array.isArray(gd.subjects)){
   // 기존 데이터가 비어 있거나 incoming이 작업된 경우 병합
   if(!incoming.sample||S.sample){
    S.grades[g]=clone(gd);mergedGrades++;
   }
  }
 });
 incoming.classes.forEach(ic=>{
  const idx=S.classes.findIndex(c=>String(c.grade)===String(ic.grade)&&+c.classNo===+ic.classNo);
  if(idx>=0){S.classes[idx]=clone(ic);mergedClasses++;}
  else{S.classes.push(clone(ic));mergedClasses++;}
 });
 (incoming.teachers||[]).forEach(t=>{
  if(!S.teachers.some(x=>x.name===t.name&&x.subject===t.subject))S.teachers.push(clone(t));
 });
 (incoming.rooms||[]).forEach(r=>{
  if(!S.rooms.some(x=>x.name===r.name))S.rooms.push(clone(r));
 });
 S.sample=false;
 save();
 return {mergedGrades,mergedClasses};
}
