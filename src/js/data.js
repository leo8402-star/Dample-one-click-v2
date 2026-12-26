"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clone=x=>JSON.parse(JSON.stringify(x??null));
const DAYS=["월","화","수","목","금"];
const GRADES=["1","2","3","4","5","6"];

const COLORS={
 "국어":"#f4dfd4","수학":"#dce6da","사회":"#f2e5c2","과학":"#dbe9d2","영어":"#e3ddf0",
 "음악":"#f2dce1","미술":"#f5e2ca","체육":"#d6eae4","도덕":"#e8dced","실과":"#efe7c4",
 "창체":"#e8e1d0","학교자율시간":"#d8e7f6",
 "바른 생활":"#e8dced","슬기로운 생활":"#dbe9d2","즐거운 생활":"#f2dce1"
};

/* ---------- 로컬 날짜 유틸 (UTC 밀림 방지) ---------- */
function parseDateStr(v){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v||""));
 if(!m)return null;
 const y=+m[1],mo=+m[2],d=+m[3],dt=new Date(Date.UTC(y,mo-1,d));
 if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d)return null;
 return{y,m:mo,d};
}
function fmtDateStr(y,m,d){return y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");}
function dowOf(v){const a=parseDateStr(v);return a?new Date(Date.UTC(a.y,a.m-1,a.d)).getUTCDay():-1;}
function addDaysStr(v,n){
 const a=parseDateStr(v);if(!a)return v;
 const dt=new Date(Date.UTC(a.y,a.m-1,a.d+n));
 return fmtDateStr(dt.getUTCFullYear(),dt.getUTCMonth()+1,dt.getUTCDate());
}
function eachDateStr(start,end,fn){
 if(!parseDateStr(start)||!parseDateStr(end)||start>end)return;
 for(let cur=start;cur<=end;cur=addDaysStr(cur,1))fn(cur,dowOf(cur));
}
function validDateStr(v){return typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!!parseDateStr(v);}

/* ---------- 한국 공휴일 (2025~2030 음력·대체공휴일 포함 + 그 외 연도 법정공휴일 자동 적용) ---------- */
const HOLIDAYS_MAP={
 "2025-01-01":"신정","2025-01-28":"설날 연휴","2025-01-29":"설날","2025-01-30":"설날 연휴",
 "2025-03-01":"삼일절","2025-03-03":"대체공휴일(삼일절)","2025-05-05":"어린이날·부처님오신날",
 "2025-05-06":"대체공휴일(부처님오신날)","2025-06-03":"대통령선거일","2025-06-06":"현충일",
 "2025-08-15":"광복절","2025-10-03":"개천절","2025-10-05":"추석 연휴","2025-10-06":"추석",
 "2025-10-07":"추석 연휴","2025-10-08":"대체공휴일(추석)","2025-10-09":"한글날","2025-12-25":"성탄절",

 "2026-01-01":"신정","2026-02-16":"설날 연휴","2026-02-17":"설날","2026-02-18":"설날 연휴",
 "2026-03-01":"삼일절","2026-03-02":"대체공휴일(삼일절)","2026-05-05":"어린이날",
 "2026-05-24":"부처님오신날","2026-05-25":"대체공휴일(부처님오신날)","2026-06-03":"지방선거일",
 "2026-06-06":"현충일","2026-08-15":"광복절","2026-08-17":"대체공휴일(광복절)",
 "2026-09-24":"추석 연휴","2026-09-25":"추석","2026-09-26":"추석 연휴",
 "2026-10-03":"개천절","2026-10-05":"대체공휴일(개천절)","2026-10-09":"한글날","2026-12-25":"성탄절",

 "2027-01-01":"신정","2027-02-06":"설날 연휴","2027-02-07":"설날","2027-02-08":"설날 연휴","2027-02-09":"대체공휴일(설날)",
 "2027-03-01":"삼일절","2027-05-05":"어린이날","2027-05-13":"부처님오신날","2027-06-06":"현충일",
 "2027-08-15":"광복절","2027-08-16":"대체공휴일(광복절)","2027-09-14":"추석 연휴","2027-09-15":"추석","2027-09-16":"추석 연휴",
 "2027-10-03":"개천절","2027-10-04":"대체공휴일(개천절)","2027-10-09":"한글날","2027-10-11":"대체공휴일(한글날)","2027-12-25":"성탄절","2027-12-27":"대체공휴일(성탄절)",

 "2028-01-01":"신정","2028-01-26":"설날 연휴","2028-01-27":"설날","2028-01-28":"설날 연휴",
 "2028-03-01":"삼일절","2028-04-12":"국회의원선거일","2028-05-02":"부처님오신날","2028-05-05":"어린이날","2028-06-06":"현충일",
 "2028-08-15":"광복절","2028-10-02":"추석 연휴","2028-10-03":"추석·개천절","2028-10-04":"추석 연휴","2028-10-05":"대체공휴일(추석)",
 "2028-10-09":"한글날","2028-12-25":"성탄절",

 "2029-01-01":"신정","2029-02-12":"설날 연휴","2029-02-13":"설날","2029-02-14":"설날 연휴",
 "2029-03-01":"삼일절","2029-05-05":"어린이날","2029-05-07":"대체공휴일(어린이날)","2029-05-20":"부처님오신날",
 "2029-05-21":"대체공휴일(부처님오신날)","2029-06-06":"현충일","2029-08-15":"광복절",
 "2029-09-21":"추석 연휴","2029-09-22":"추석","2029-09-23":"추석 연휴","2029-09-24":"대체공휴일(추석)",
 "2029-10-03":"개천절","2029-10-09":"한글날","2029-12-25":"성탄절",

 "2030-01-01":"신정","2030-02-02":"설날 연휴","2030-02-03":"설날","2030-02-04":"설날 연휴","2030-02-05":"대체공휴일(설날)",
 "2030-03-01":"삼일절","2030-05-05":"어린이날","2030-05-06":"대체공휴일(어린이날)","2030-05-09":"부처님오신날",
 "2030-06-06":"현충일","2030-08-15":"광복절","2030-09-11":"추석 연휴","2030-09-12":"추석","2030-09-13":"추석 연휴",
 "2030-10-03":"개천절","2030-10-09":"한글날","2030-12-25":"성탄절"
};
const HOLIDAYS_EXACT_YEARS=new Set(["2025","2026","2027","2028","2029","2030"]);
const HOLIDAYS_FIXED=[
 ["01-01","신정"],["03-01","삼일절"],["05-05","어린이날"],
 ["06-06","현충일"],["08-15","광복절"],["10-03","개천절"],["10-09","한글날"],["12-25","성탄절"]
];
function holidayName(date){
 if(HOLIDAYS_MAP[date])return HOLIDAYS_MAP[date];
 const y=String(date||"").slice(0,4);
 if(HOLIDAYS_EXACT_YEARS.has(y))return "";
 const f=HOLIDAYS_FIXED.find(([md])=>md===String(date||"").slice(5));
 return f?f[1]:"";
}
function holidaysInRange(start,end){
 const out=[];
 eachDateStr(start,end,cur=>{const n=holidayName(cur);if(n)out.push({date:cur,name:n,type:"공휴일"});});
 return out;
}
function noClassDates(events,start,end){
 const set=new Set(holidaysInRange(start,end).map(h=>h.date));
 (events||[]).forEach(e=>{if(e.type==="휴업일"||e.type==="전일행사")set.add(e.date);});
 return set;
}
/* 임의 학년도에 맞는 표준 학기 시작·종료일 계산 (주말·공휴일 자동 회피) */
function _nearestSchoolDay(dateStr,dir=1){
 let cur=dateStr;
 for(let i=0;i<10;i++){
  const d=dowOf(cur);
  if(d>=1&&d<=5&&!holidayName(cur))return cur;
  cur=addDaysStr(cur,dir);
 }
 return dateStr;
}
function defaultTermDatesForYear(year){
 const y=Math.max(2020,Math.min(2040,parseInt(year,10)||2027));
 // 1학기 시작: 3월 2일 이후 첫 평일(공휴일 제외)
 const sem1Start=_nearestSchoolDay(fmtDateStr(y,3,2),1);
 // 1학기 종료: 7월 16~22일 사이 금요일(공휴일 제외)
 let sem1End=fmtDateStr(y,7,18);
 for(let d=16;d<=22;d++){
  const cand=fmtDateStr(y,7,d);
  if(dowOf(cand)===5&&!holidayName(cand)){sem1End=cand;break;}
 }
 // 2학기 시작: 8월 22~28일 사이 월요일(공휴일 제외)
 let sem2Start=fmtDateStr(y,8,24);
 for(let d=22;d<=28;d++){
  const cand=fmtDateStr(y,8,d);
  if(dowOf(cand)===1&&!holidayName(cand)){sem2Start=cand;break;}
 }
 // 2학기 종료: 12월 30일 이전 마지막 평일(공휴일 제외)
 const sem2End=_nearestSchoolDay(fmtDateStr(y,12,30),-1);
 return {sem1Start,sem1End,sem2Start,sem2End};
}
/* 날짜 문자열(YYYY-MM-DD)의 연도를 targetYear로 이동 (필요 시 주말·공휴일 회피) */
function shiftDateToYear(dateStr,targetYear,avoidNonSchoolDay=true){
 const p=parseDateStr(dateStr);
 if(!p)return dateStr;
 const maxD=new Date(Date.UTC(targetYear,p.m,0)).getUTCDate();
 const cand=fmtDateStr(targetYear,p.m,Math.min(p.d,maxD));
 return avoidNonSchoolDay?_nearestSchoolDay(cand,1):cand;
}

/* ---------- 2022 개정 초등학교 교육과정 기준 편제 (전 학년 적용, 안전한 생활 폐지) ---------- */
const BAND_STANDARDS_2022={
 "1-2":{
  total:1744,
  subjects:{"국어":482,"수학":256,"바른 생활":144,"슬기로운 생활":224,"즐거운 생활":400,"창체":238},
  autonomyMin:0
 },
 "3-4":{
  total:1972,
  subjects:{"국어":408,"사회":204,"도덕":68,"수학":272,"과학":204,"체육":204,"음악":136,"미술":136,"영어":136,"창체":204},
  autonomyMin:29
 },
 "5-6":{
  total:2176,
  subjects:{"국어":408,"사회":204,"도덕":68,"수학":272,"과학":204,"실과":136,"체육":204,"음악":136,"미술":136,"영어":204,"창체":204},
  autonomyMin:32
 }
};

/* 학년별 기준 시수 및 기본 요일별 교시 (2022 개정 교육과정 + 실제 학교 편제 반영) */
const GRADE_PRESETS_2022={
 "1":{
  band:"1-2",periods:[5,5,5,5,4],annualBase:860,autonomyMin:0,
  subjects:[
   {name:"국어",group:"교과",base:244,weekly:7,pub:"국정",competency:"비판적·창의적 사고, 의사소통"},
   {name:"수학",group:"교과",base:120,weekly:4,pub:"천재교육",competency:"문제해결, 추론, 의사소통"},
   {name:"바른 생활",group:"통합",base:67,weekly:2,pub:"국정",competency:"자기관리, 공동체 역량"},
   {name:"슬기로운 생활",group:"통합",base:106,weekly:3,pub:"국정",competency:"지식정보처리, 탐구 역량"},
   {name:"즐거운 생활",group:"통합",base:187,weekly:5,pub:"국정",competency:"심미적 감성, 신체·표현 역량"},
   {name:"창체",group:"창체",base:136,weekly:3,pub:"해당 없음",competency:"자율·자치, 공동체, 진로 역량"}
  ]
 },
 "2":{
  band:"1-2",periods:[5,5,5,5,5],annualBase:884,autonomyMin:0,
  subjects:[
   {name:"국어",group:"교과",base:238,weekly:7,pub:"국정",competency:"비판적·창의적 사고, 의사소통"},
   {name:"수학",group:"교과",base:136,weekly:4,pub:"천재교육",competency:"문제해결, 추론, 의사소통"},
   {name:"바른 생활",group:"통합",base:77,weekly:2,pub:"국정",competency:"자기관리, 공동체 역량"},
   {name:"슬기로운 생활",group:"통합",base:118,weekly:3,pub:"국정",competency:"지식정보처리, 탐구 역량"},
   {name:"즐거운 생활",group:"통합",base:213,weekly:6,pub:"국정",competency:"심미적 감성, 신체·표현 역량"},
   {name:"창체",group:"창체",base:102,weekly:3,pub:"해당 없음",competency:"자율·자치, 공동체, 진로 역량"}
  ]
 },
 "3":{
  band:"3-4",periods:[6,6,5,6,6],annualBase:986,autonomyMin:29,
  subjects:[
   {name:"국어",group:"교과",base:204,weekly:6,pub:"국정",competency:"비판적·창의적 사고, 디지털·미디어"},
   {name:"사회",group:"사회/도덕",base:102,weekly:3,pub:"비상교육",competency:"창의적 사고, 비판적 사고, 문제해결"},
   {name:"도덕",group:"사회/도덕",base:34,weekly:1,pub:"국정",competency:"자기존중 및 관리, 도덕적 사고"},
   {name:"수학",group:"교과",base:136,weekly:4,pub:"천재교육",competency:"문제해결, 추론, 의사소통"},
   {name:"과학",group:"과학/실과",base:102,weekly:3,pub:"동아출판",competency:"과학적 탐구능력, 문제해결력"},
   {name:"체육",group:"체육",base:102,weekly:3,pub:"아이스크림미디어",competency:"움직임 수행, 건강 관리"},
   {name:"음악",group:"예술",base:68,weekly:2,pub:"미래엔",competency:"감성 역량, 창의성, 자기주도"},
   {name:"미술",group:"예술",base:68,weekly:2,pub:"지학사",competency:"심미적 감성, 창의·융합"},
   {name:"영어",group:"영어",base:68,weekly:2,pub:"YBM",competency:"영어 의사소통 역량"},
   {name:"창체",group:"창체",base:102,weekly:3,pub:"해당 없음",competency:"자율·자치, 동아리, 진로 역량"}
  ]
 },
 "4":{
  band:"3-4",periods:[6,6,5,6,6],annualBase:986,autonomyMin:29,
  subjects:[
   {name:"국어",group:"교과",base:204,weekly:6,pub:"국정",competency:"비판적·창의적 사고, 디지털·미디어"},
   {name:"사회",group:"사회/도덕",base:102,weekly:3,pub:"비상교육",competency:"창의적 사고, 비판적 사고, 문제해결"},
   {name:"도덕",group:"사회/도덕",base:34,weekly:1,pub:"국정",competency:"자기존중 및 관리, 도덕적 사고"},
   {name:"수학",group:"교과",base:136,weekly:4,pub:"천재교육",competency:"문제해결, 추론, 의사소통"},
   {name:"과학",group:"과학/실과",base:102,weekly:3,pub:"동아출판",competency:"과학적 탐구능력, 문제해결력"},
   {name:"체육",group:"체육",base:102,weekly:3,pub:"아이스크림미디어",competency:"움직임 수행, 건강 관리"},
   {name:"음악",group:"예술",base:68,weekly:2,pub:"미래엔",competency:"감성 역량, 창의성, 자기주도"},
   {name:"미술",group:"예술",base:68,weekly:2,pub:"지학사",competency:"심미적 감성, 창의·융합"},
   {name:"영어",group:"영어",base:68,weekly:2,pub:"YBM",competency:"영어 의사소통 역량"},
   {name:"창체",group:"창체",base:102,weekly:3,pub:"해당 없음",competency:"자율·자치, 동아리, 진로 역량"}
  ]
 },
 "5":{
  band:"5-6",periods:[6,6,6,6,6],annualBase:1088,autonomyMin:32,
  subjects:[
   {name:"국어",group:"교과",base:204,weekly:6,pub:"국정",competency:"비판적·창의적 사고, 디지털·미디어"},
   {name:"사회",group:"사회/도덕",base:102,weekly:3,pub:"비상교육",competency:"창의적 사고, 비판적 사고, 공동체"},
   {name:"도덕",group:"사회/도덕",base:34,weekly:1,pub:"국정",competency:"자기존중 및 관리, 도덕적 대인관계"},
   {name:"수학",group:"교과",base:136,weekly:4,pub:"천재교육",competency:"문제해결, 추론, 정보처리"},
   {name:"과학",group:"과학/실과",base:102,weekly:3,pub:"동아출판",competency:"과학적 탐구, 참여와 평생학습"},
   {name:"실과",group:"과학/실과",base:68,weekly:2,pub:"비상교육",competency:"실천적 문제해결, 생활자립, SW·AI"},
   {name:"체육",group:"체육",base:102,weekly:3,pub:"아이스크림미디어",competency:"움직임 수행, 건강 관리"},
   {name:"음악",group:"예술",base:68,weekly:2,pub:"미래엔",competency:"감성 역량, 창의성, 소통"},
   {name:"미술",group:"예술",base:68,weekly:2,pub:"지학사",competency:"심미적 감성, 시각적 소통"},
   {name:"영어",group:"영어",base:102,weekly:3,pub:"YBM",competency:"영어 의사소통, 공동체 역량"},
   {name:"창체",group:"창체",base:102,weekly:3,pub:"해당 없음",competency:"자율·자치, 동아리, 진로 역량"}
  ]
 },
 "6":{
  band:"5-6",periods:[6,6,6,6,6],annualBase:1088,autonomyMin:32,
  subjects:[
   {name:"국어",group:"교과",base:204,weekly:6,pub:"국정",competency:"비판적·창의적 사고, 디지털·미디어"},
   {name:"사회",group:"사회/도덕",base:102,weekly:3,pub:"비상교육",competency:"창의적 사고, 비판적 사고, 공동체"},
   {name:"도덕",group:"사회/도덕",base:34,weekly:1,pub:"국정",competency:"자기존중 및 관리, 도덕적 대인관계"},
   {name:"수학",group:"교과",base:136,weekly:4,pub:"천재교육",competency:"문제해결, 추론, 정보처리"},
   {name:"과학",group:"과학/실과",base:102,weekly:3,pub:"동아출판",competency:"과학적 탐구, 참여와 평생학습"},
   {name:"실과",group:"과학/실과",base:68,weekly:2,pub:"비상교육",competency:"실천적 문제해결, 생활자립, SW·AI"},
   {name:"체육",group:"체육",base:102,weekly:3,pub:"아이스크림미디어",competency:"움직임 수행, 건강 관리"},
   {name:"음악",group:"예술",base:68,weekly:2,pub:"미래엔",competency:"감성 역량, 창의성, 소통"},
   {name:"미술",group:"예술",base:68,weekly:2,pub:"지학사",competency:"심미적 감성, 시각적 소통"},
   {name:"영어",group:"영어",base:102,weekly:3,pub:"YBM",competency:"영어 의사소통, 공동체 역량"},
   {name:"창체",group:"창체",base:102,weekly:3,pub:"해당 없음",competency:"자율·자치, 동아리, 진로 역량"}
  ]
 }
};

/* ---------- 학교안전교육 7대 표준안 (연간 51차시 이상, 영역별 ±20% 조정 허용) ---------- */
const SAFETY_7_DOMAINS=[
 {id:"life",name:"생활안전",req:12,minSem:2,subcats:["시설 및 제품이용 안전","신체활동 안전","식품·물놀이 안전"],kw:"생활안전,신체활동,운동,물놀이,시설,제품,놀이,식품"},
 {id:"traffic",name:"교통안전",req:11,minSem:2,subcats:["보행자 안전","자전거·이륜차 안전","대중교통 안전"],kw:"교통,횡단보도,보행,자전거,어린이 보호구역,표지판,대중교통"},
 {id:"violence",name:"폭력예방 및 신변보호",req:8,minSem:2,subcats:["학교폭력 예방","성폭력·유괴 예방","가정폭력·아동학대 예방"],kw:"폭력,학교폭력,유괴,신변,아동학대,가정폭력,성폭력,성교육,생명"},
 {id:"drug",name:"약물 및 사이버중독 예방",req:10,minSem:2,subcats:["약물·흡연·음주 오남용 예방","사이버·스마트폰·도박 중독 예방"],kw:"약물,흡연,음주,사이버,스마트폰,인터넷,도박,중독,디지털윤리"},
 {id:"disaster",name:"재난안전",req:6,minSem:1,subcats:["화재 안전","지진·풍수해·자연재난","사회재난·감염병"],kw:"재난,화재,대피,지진,화산,태풍,감염병,훈련"},
 {id:"job",name:"직업안전",req:2,minSem:1,subcats:["실험·실습 안전","직업 안전 수칙"],kw:"실험실,실습,직업안전,안전 수칙,공구,조리"},
 {id:"firstaid",name:"응급처치",req:2,minSem:1,subcats:["응급상황 대처","심폐소생술(CPR)"],kw:"응급,처치,심폐소생,구급,119,화상,골절"}
];

/* ---------- 범교과 학습주제 10대 영역 + 현장 법정의무교육 ---------- */
const CROSS_CURRICULAR_PRESETS=[
 {name:"안전·건강교육",cat:"10대 범교과",req:12,kw:"안전,건강,보건,감염병,생존수영,식품,영양"},
 {name:"인성교육",cat:"10대 범교과",req:8,kw:"인성,정직,책임,배려,감사,마음,존중,예절"},
 {name:"진로교육",cat:"10대 범교과",req:6,kw:"진로,직업,꿈,적성,미래"},
 {name:"민주시민교육",cat:"10대 범교과",req:6,kw:"민주,자치,선거,토의,공공,참여,규칙"},
 {name:"인권교육",cat:"10대 범교과",req:4,kw:"인권,존중,차별,장애인식,장애이해"},
 {name:"다문화교육",cat:"10대 범교과",req:4,kw:"다문화,다양한 문화,세계,이해"},
 {name:"통일교육",cat:"10대 범교과",req:4,kw:"통일,평화,남북,한반도"},
 {name:"독도교육",cat:"10대 범교과",req:4,kw:"독도,우리 땅,영토,문화유산"},
 {name:"경제·금융교육",cat:"10대 범교과",req:4,kw:"경제,금융,소비,용돈,저축,시장"},
 {name:"환경·지속가능발전교육",cat:"10대 범교과",req:6,kw:"환경,생태,기후,재활용,지속가능,에너지"},
 {name:"학교폭력예방교육",cat:"법정의무",req:6,kw:"학교폭력,어울림,친구 사랑,갈등"},
 {name:"양성평등·성교육",cat:"법정의무",req:4,kw:"양성평등,성평등,성폭력,성교육"},
 {name:"생명존중·자살예방교육",cat:"법정의무",req:4,kw:"생명,존중,자살예방,마음,사회정서"},
 {name:"아동학대·가정폭력예방",cat:"법정의무",req:4,kw:"아동학대,가정폭력,가족,보호"},
 {name:"디지털역량·SW·AI윤리",cat:"필수권장",req:6,kw:"디지털,소프트웨어,AI,인공지능,데이터,정보통신윤리,매체"}
];

/* ---------- 창의적 체험활동 3대 영역 (2022 개정) ---------- */
const CREATIVE_DOMAINS=[
 {id:"auto",name:"자율·자치활동",subareas:["자율활동","자치활동","봉사연계활동","학교행사·적응활동"],
  samples:["시업식·학급세우기","학급 자치 회의","전교·학급 임원선거","현장체험학습","안전·보건·법정의무교육","학교 체육대회·발표회","환경정화 봉사활동","방학식·종업식"]},
 {id:"club",name:"동아리활동",subareas:["학술·문화·예술활동","스포츠·여가활동"],
  samples:["동요·합창 동아리","연극 표현 동아리","난타·국악 동아리","보드게임·창의수학 동아리","스포츠클럽 활동","독서·토론 동아리"]},
 {id:"career",name:"진로활동",subareas:["자기이해","진로탐색","진로설계 및 실천","진로연계교육"],
  samples:["나의 강점·적성 탐색","진로 체험의 날","표준화 심리검사","과학·진로 축제","상급학년 진로연계교육","직업인 인터뷰·탐구"]}
];

const PUBLISHER_OPTIONS=["국정","천재교육","비상교육","동아출판","미래엔","지학사","아이스크림미디어","YBM","대교","금성출판사","해당 없음"];
const NATIONAL_SUBJECTS=["국어","도덕","바른 생활","슬기로운 생활","즐거운 생활"];
const ROOM_FOR_SUBJECT={"과학":"과학실","음악":"음악실","체육":"체육관","미술":"미술실","실과":"실과실","영어":"영어실"};

const TABS=[
 {id:"info",label:"1. 학교정보·통합투입"},
 {id:"schedule",label:"2. 학사·행사·체험"},
 {id:"plan",label:"3. 시수·자율시간"},
 {id:"timetable",label:"4. 시간표·전담·특별실"},
 {id:"annual",label:"5. 연간시간표 설정"},
 {id:"operation",label:"6. 진도·창체·안전·범교과"},
 {id:"manage",label:"7. 학년경영·평가계획"},
 {id:"check",label:"8. 최종 오류점검·자동개선"},
 {id:"export",label:"9. 문서제작·나이스"}
];

/* ---------- 초등 과정중심평가 교육청 지침 교과별 대표 방법·유의사항 (훈령 제555호·2022 개정 기준) ---------- */
const ASSESSMENT_GUIDE_BY_SUBJECT={
 "국어":{methods:["구술·발표","토의·토론","서술·논술형","포트폴리오","자기·동료평가","관찰평가"],note:"주장·해석의 방향이 아니라 이유와 근거의 타당성 평가 · 맞춤법·글씨체는 별도 피드백으로 분리"},
 "수학":{methods:["서술·논술형","조작 관찰","구술 면담","프로젝트(통계)","관찰평가"],note:"정답 여부뿐 아니라 문제 해결 전략과 추론 과정 중시 · 답만 적은 경우 말이나 그림으로 이유 확인"},
 "바른 생활":{methods:["상시 관찰","체크리스트","실천 점검표","자기평가","역할극"],note:"지필시험 지양, 일상 활동 속 실천·참여 과정을 누적 관찰 (1~2학년 통합 기록)"},
 "슬기로운 생활":{methods:["활동지","관찰평가","구술·발표","탐구 기록장","포트폴리오"],note:"탐구 과정과 참여 태도를 누적 관찰 (1~2학년 통합 기록)"},
 "즐거운 생활":{methods:["작품 평가","관찰평가","놀이·표현 참여","실기·발표","포트폴리오"],note:"표현 과정과 협동 놀이 참여 태도 중심 관찰 (1~2학년 통합 기록)"},
 "사회":{methods:["탐구 보고서","프로젝트","토의·토론","서술·논술형","지도·사료 분석","역할극","자기평가"],note:"단순 암기보다 자료 해석력·의사결정력·공동체 참여 태도 평가 · 모둠 활동 시 개인별 기여 분리 관찰"},
 "도덕":{methods:["도덕적 딜레마 토론","역할극","성찰 일지","실천 점검표","관찰평가","자기평가"],note:"특정 입장(찬/반)보다 판단 근거와 성찰의 깊이 평가 · 개인 가정사는 평가 배제 및 비밀 보호"},
 "과학":{methods:["실험·실습 관찰","탐구 보고서","서술·논술형","산출물 제작","관찰평가"],note:"오차 원인을 분석하는 과학적 탐구 과정과 안전 수칙 준수·협력 태도를 높이 평가"},
 "실과":{methods:["실기·실습","산출물 평가","프로젝트","코딩·SW 시연","동료평가"],note:"미적 완성도보다 설계→제작→점검→개선 과정과 안전·위생·협력 태도 중심 평가"},
 "체육":{methods:["실기(기능 수행) 관찰","경기 참여·전략","자기·동료평가","운동 일지","관찰평가"],note:"절대 기록보다 초기 수준 대비 향상도·안전·페어플레이 중시 · 신체적 제한 학생 대체 기준 마련"},
 "음악":{methods:["실기(가창·기악)","감상문·구술","창작 악보·리듬","관찰평가","자기·동료평가"],note:"타고난 음감·기교보다 음악적 요소 이해, 표현 노력, 앙상블 협력 태도 평가"},
 "미술":{methods:["작품 제작 과정 관찰","포트폴리오","감상문·비평","실기·표현","자기·동료평가"],note:"그림 실력보다 발상의 독창성, 재료 활용 과정, 자신의 의도 표현력 중시"},
 "영어":{methods:["구술·역할극","듣기·읽기 이해","짧은 글쓰기·포스터","관찰평가","자기·동료평가"],note:"문법적 완벽성보다 의사소통 의지·의미 전달력·자연스러움 중시 (3~4학년 음성 언어 중심)"},
 "학교자율시간":{methods:["프로젝트","산출물 전시","활동 일지","관찰평가","자기·동료평가"],note:"별도 지필평가 없이 활동 과정의 주도적 참여와 성장 기록 (3~6학년 과정중심 평가)"}
};

