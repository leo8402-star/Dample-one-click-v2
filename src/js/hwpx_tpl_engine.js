/* ---------- 실제 경운초 공식 HWPX 마스터 틀 채우기 엔진 (1~6학년 공용) ---------- */
const _HWP_NS = "http://www.hancom.co.kr/hwpml/2011/paragraph";

function _b64ToBytes(b64){
 const bin=atob(b64);
 const len=bin.length;
 const out=new Uint8Array(len);
 for(let i=0;i<len;i++)out[i]=bin.charCodeAt(i);
 return out;
}

function _directChildren(el,local){
 const res=[];
 for(let n=el.firstChild;n;n=n.nextSibling){
  if(n.nodeType===1&&(n.localName===local||n.tagName.endsWith(":"+local)))res.push(n);
 }
 return res;
}

function _firstChild(el,local){
 for(let n=el.firstChild;n;n=n.nextSibling){
  if(n.nodeType===1&&(n.localName===local||n.tagName.endsWith(":"+local)))return n;
 }
 return null;
}

/* 수정된 <hp:p>의 고정 linesegarray만 제거하여 한컴오피스가 줄바꿈·셀높이를 정상 자동계산하게 함 */
function _stripLineseg(p){
 _directChildren(p,"linesegarray").forEach(ls=>p.removeChild(ls));
}

/* <hp:p> 직속 run의 첫 번째 <hp:t> 텍스트를 치환 (표/도형 내부는 건드리지 않음) */
function _setDirectParaText(p,text){
 const runs=_directChildren(p,"run");
 const tNodes=[];
 for(const r of runs){
  // 도형/표가 들어있는 run은 건드리지 않음
  if(_firstChild(r,"tbl")||_firstChild(r,"rect")||_firstChild(r,"pic"))continue;
  for(const t of _directChildren(r,"t"))tNodes.push(t);
 }
 if(tNodes.length){
  tNodes[0].textContent=String(text??"");
  for(let i=1;i<tNodes.length;i++)tNodes[i].textContent="";
 }else if(runs.length){
  const t=p.ownerDocument.createElementNS(_HWP_NS,"hp:t");
  t.textContent=String(text??"");
  runs[0].appendChild(t);
 }
 _stripLineseg(p);
}

/* <hp:tc> 내부 텍스트를 줄 단위로 채움 (첫 <hp:p> 서식 100% 복제, linesegarray 제거) */
function _setCellLines(tc,textOrLines){
 if(!tc)return;
 const subList=_firstChild(tc,"subList");
 if(!subList)return;
 const ps=_directChildren(subList,"p");
 if(!ps.length)return;
 // 중첩 표가 들어있는 셀은 덮어쓰지 않음
 if(elsByLocal(subList,"tbl").length)return;

 const lines=Array.isArray(textOrLines)
  ?textOrLines.map(x=>String(x??""))
  :String(textOrLines??"").split(/\r?\n/);
 const finalLines=lines.length?lines:[""];

 // 텍스트 run을 가진 가장 첫 p를 스타일 프로토타입으로 사용
 let protoBase=ps[0];
 for(const p of ps){
  const hasT=_directChildren(p,"run").some(r=>_directChildren(r,"t").length>0);
  if(hasT){protoBase=p;break;}
 }
 const proto=protoBase.cloneNode(true);
 _stripLineseg(proto);

 // 프로토타입 내 첫 텍스트 run만 남기고 중복 run 정리
 const pRuns=_directChildren(proto,"run");
 let keptRun=null;
 for(const r of pRuns){
  if(!keptRun&&!_firstChild(r,"tbl")&&!_firstChild(r,"rect")&&!_firstChild(r,"pic")){
   keptRun=r;
   const ts=_directChildren(r,"t");
   if(!ts.length){
    const t=proto.ownerDocument.createElementNS(_HWP_NS,"hp:t");
    r.appendChild(t);
   }else{
    for(let i=1;i<ts.length;i++)r.removeChild(ts[i]);
   }
  }else{
   proto.removeChild(r);
  }
 }
 if(!keptRun){
  const r=proto.ownerDocument.createElementNS(_HWP_NS,"hp:run");
  r.setAttribute("charPrIDRef","0");
  const t=proto.ownerDocument.createElementNS(_HWP_NS,"hp:t");
  r.appendChild(t);
  proto.appendChild(r);
 }

 // 기존 p 모두 제거 후 줄별 p 삽입
 ps.forEach(p=>subList.removeChild(p));
 for(const line of finalLines){
  const pNew=proto.cloneNode(true);
  const tNode=elsByLocal(pNew,"t")[0];
  if(tNode)tNode.textContent=line;
  subList.appendChild(pNew);
 }
}

function _getTrs(tbl){return _directChildren(tbl,"tr");}
function _getTcs(tr){return _directChildren(tr,"tc");}

function _tcAtCol(tr,col){
 for(const tc of _getTcs(tr)){
  const addr=_firstChild(tc,"cellAddr");
  if(addr&&+addr.getAttribute("colAddr")===col)return tc;
 }
 return null;
}

function _setCell(tr,col,val){
 const tc=_tcAtCol(tr,col);
 if(tc)_setCellLines(tc,val);
}

/* 모든 행의 cellAddr/@rowAddr를 0..N-1로 재정렬하고 tbl/@rowCnt 및 <hp:sz height> 갱신 */
function _reindexTable(tbl){
 const trs=_getTrs(tbl);
 let totalH=0;
 trs.forEach((tr,ri)=>{
  let rowH=0;
  _getTcs(tr).forEach(tc=>{
   const addr=_firstChild(tc,"cellAddr");
   if(addr)addr.setAttribute("rowAddr",String(ri));
   const sp=_firstChild(tc,"cellSpan");
   const sz=_firstChild(tc,"cellSz");
   if(sz&&(!sp||sp.getAttribute("rowSpan")==="1")){
    const h=+sz.getAttribute("height")||0;
    if(h>0&&(!rowH||h<rowH))rowH=h;
   }
  });
  totalH+=(rowH||1800);
 });
 tbl.setAttribute("rowCnt",String(trs.length));
 const tSz=_firstChild(tbl,"sz");
 if(tSz&&totalH>0)tSz.setAttribute("height",String(totalH));
 // 표를 감싼 <hp:p>의 오래된 linesegarray 제거 (이전 높이 캐시로 인한 공백 방지)
 let anc=tbl.parentNode;
 while(anc&&anc.nodeType===1){
  if(anc.localName==="p"){_stripLineseg(anc);break;}
  anc=anc.parentNode;
 }
}

/* <hp:t> 내부의 <hp:tab/> 등 자식 요소는 보존하고 텍스트 노드(TEXT_NODE)만 치환 */
function _replaceTextNodesOnly(el,search,repl){
 let changed=false;
 for(let n=el.firstChild;n;n=n.nextSibling){
  if(n.nodeType===3&&n.nodeValue&&n.nodeValue.includes(search)){
   n.nodeValue=n.nodeValue.replace(search,repl);
   changed=true;
  }
 }
 return changed;
}

/* 헤더 headerCnt행 + 푸터 footerCnt행을 유지하고, 가운데 동적 데이터 행을 rowsData로 교체
   rowsData: Array<Object<colAddr, string|string[]>>
   bfSpec?: {single, first, mid, last} — 행 위치별 원본 borderFillIDRef 적용 (중간 행 이중선 반복 방지) */
function _rebuildDynamicRows(tbl,headerCnt,footerCnt,rowsData,bfSpec){
 const origTrs=_getTrs(tbl);
 if(origTrs.length<=headerCnt+footerCnt)return;
 const protoTr=origTrs[headerCnt].cloneNode(true);
 // 프로토타입 행 모든 셀의 rowSpan을 1로 초기화
 _getTcs(protoTr).forEach(tc=>{
  const sp=_firstChild(tc,"cellSpan");
  if(sp)sp.setAttribute("rowSpan","1");
 });
 const footerTrs=footerCnt>0?origTrs.slice(origTrs.length-footerCnt):[];
 const firstFooter=footerTrs[0]||null;
 // 기존 데이터 행 제거
 for(let i=headerCnt;i<origTrs.length-footerCnt;i++){
  tbl.removeChild(origTrs[i]);
 }
 const list=rowsData.length?rowsData:[{}];
 const total=list.length;
 list.forEach((rowObj,ri)=>{
  const tr=protoTr.cloneNode(true);
  const bfMap=bfSpec?(total===1?bfSpec.single:(ri===0?bfSpec.first:(ri===total-1?bfSpec.last:bfSpec.mid))):null;
  // 모든 셀 초기화 후 지정된 col만 채움 + 행 위치별 borderFillIDRef 적용
  _getTcs(tr).forEach(tc=>{
   const addr=_firstChild(tc,"cellAddr");
   const c=addr?+addr.getAttribute("colAddr"):-1;
   if(bfMap&&bfMap[String(c)]){
    tc.setAttribute("borderFillIDRef",bfMap[String(c)]);
   }
   if(Object.prototype.hasOwnProperty.call(rowObj,c)){
    _setCellLines(tc,rowObj[c]);
   }else{
    _setCellLines(tc,"");
   }
  });
  if(firstFooter)tbl.insertBefore(tr,firstFooter);
  else tbl.appendChild(tr);
 });
 _reindexTable(tbl);
}

/* [startRow, endRowExcl) 구간에서 colAddr의 셀을 단일 라벨로 전체 세로 병합 */
function _mergeSingleSpan(tbl,startRow,endRowExcl,colAddr,label){
 const trs=_getTrs(tbl);
 const span=endRowExcl-startRow;
 if(span<=0||startRow>=trs.length)return;
 const firstTc=_tcAtCol(trs[startRow],colAddr);
 if(firstTc){
  const sp=_firstChild(firstTc,"cellSpan");
  if(sp)sp.setAttribute("rowSpan",String(span));
  const sz=_firstChild(firstTc,"cellSz");
  if(sz){
   const baseH=+sz.getAttribute("height")||1800;
   sz.setAttribute("height",String(baseH*span));
  }
  if(label!==undefined)_setCellLines(firstTc,label);
 }
 for(let r=startRow+1;r<endRowExcl&&r<trs.length;r++){
  const tc=_tcAtCol(trs[r],colAddr);
  if(tc)trs[r].removeChild(tc);
 }
}

/* [startRow, endRowExcl) 구간에서 groupKeys[i-startRow]가 연속 동일한 행들의 colAddr 셀을 세로 병합 */
function _mergeByGroupKey(tbl,startRow,endRowExcl,colAddr,groupKeys){
 const trs=_getTrs(tbl);
 let i=startRow;
 while(i<endRowExcl&&i<trs.length){
  const key=groupKeys[i-startRow];
  let j=i+1;
  while(j<endRowExcl&&j<trs.length&&key&&groupKeys[j-startRow]===key)j++;
  const span=j-i;
  if(span>1){
   const firstTc=_tcAtCol(trs[i],colAddr);
   if(firstTc){
    const sp=_firstChild(firstTc,"cellSpan");
    if(sp)sp.setAttribute("rowSpan",String(span));
    const sz=_firstChild(firstTc,"cellSz");
    if(sz){
     const baseH=+sz.getAttribute("height")||1800;
     sz.setAttribute("height",String(baseH*span));
    }
   }
   for(let r=i+1;r<j;r++){
    const tc=_tcAtCol(trs[r],colAddr);
    if(tc)trs[r].removeChild(tc);
   }
  }
  i=j;
 }
}

/* 문서 전체 <hp:p>, <hp:tbl>, <hp:rect>, <hp:pic>의 id/instid 중복 방지 */
function _assignUniqueIds(root){
 let seq=1000001;
 const seenP=new Set();
 elsByLocal(root,"p").forEach(p=>{
  const id=p.getAttribute("id");
  if(!id||id==="0"||seenP.has(id)){
   p.setAttribute("id",String(seq++));
  }
  seenP.add(p.getAttribute("id"));
 });
 let objSeq=2000001;
 const seenObj=new Set();
 ["tbl","rect","pic","container","line"].forEach(tag=>{
  elsByLocal(root,tag).forEach(el=>{
   const id=el.getAttribute("id");
   if(!id||seenObj.has(id)){
    el.setAttribute("id",String(objSeq++));
   }
   seenObj.add(el.getAttribute("id"));
   if(el.hasAttribute("instid")){
    const iid=el.getAttribute("instid");
    if(!iid||seenObj.has("i:"+iid)){
     el.setAttribute("instid",String(objSeq++));
    }
    seenObj.add("i:"+el.getAttribute("instid"));
   }
  });
 });
}

/* 3~6학년 Ⅲ-2 연간시간운영표(19열)용 5개 교과 그룹 매핑 */
function _semOpBucketsForGrade(grade){
 const g=+grade;
 if(g<=2){
  return [
   {label:"국어",names:["국어"]},
   {label:"수학",names:["수학"]},
   {label:"바생",names:["바른 생활","바른생활","바생"]},
   {label:"슬생",names:["슬기로운 생활","슬기로운생활","슬생"]},
   {label:"즐생",names:["즐거운 생활","즐거운생활","즐생"]}
  ];
 }
 if(g<=4){
  return [
   {label:"국어",names:["국어"]},
   {label:"사회·도덕",names:["사회","도덕"]},
   {label:"수학",names:["수학"]},
   {label:"과학",names:["과학"]},
   {label:"예체·영어",names:["체육","음악","미술","영어","학교자율시간"]}
  ];
 }
 return [
  {label:"국어",names:["국어"]},
  {label:"사회·도덕",names:["사회","도덕"]},
  {label:"수학",names:["수학"]},
  {label:"과학·실과",names:["과학","실과"]},
  {label:"예체·영어",names:["체육","음악","미술","영어","학교자율시간"]}
 ];
}

/* 주차별 과목 배정 시수 분배 계산 */
function _computeWeeklySubjectDist(repCls,sem,weeks){
 const gd=S.grades[String(repCls.grade)];
 const prog=(curClassSem(repCls,sem).progress||[]).filter(p=>!p.excess);
 const wkCount=Math.max(1,weeks.length);
 const subjNames=gd.subjects.map(s=>s.name);
 const bySubj={};
 subjNames.forEach(sn=>{
  const list=prog.filter(p=>p.subject===sn);
  const buckets=Array.from({length:wkCount},()=>[]);
  list.forEach((p,idx)=>{
   const wi=Math.min(wkCount-1,Math.floor(idx*wkCount/Math.max(1,list.length)));
   buckets[wi].push(p);
  });
  bySubj[sn]={buckets,total:list.length};
 });
 return bySubj;
}

/* Ⅲ-2 (19열) 연간 시간 운영 계획 표 채우기 */
function _fillSemOpTable(tbl,grade,sem,repCls,weeks){
 const sc=S.school, gd=S.grades[grade];
 const buckets=_semOpBucketsForGrade(grade);
 const bySubj=_computeWeeklySubjectDist(repCls,sem,weeks);
 const trs=_getTrs(tbl);
 // R00: 학년도/학기 & 학년
 _setCell(trs[0],0,`${sc.year}학년도 ${sem}학기`);
 _setCell(trs[0],13,`${grade}학년`);
 // R02: 5개 교과 열 헤더 (col 6..10)
 buckets.forEach((b,bi)=>_setCell(trs[2],6+bi,b.label));

 // 월별 수업일수 합계
 const monthDays={};
 weeks.forEach(w=>{monthDays[w.month]=(monthDays[w.month]||0)+w.totDays;});

 // 창체 3영역 학기 비율
 const crDoms=gd.creative.domains||[];
 const crA=crDoms[0]?(sem===1?+crDoms[0].sem1||0:+crDoms[0].sem2||0):0;
 const crC=crDoms[1]?(sem===1?+crDoms[1].sem1||0:+crDoms[1].sem2||0):0;
 const crR=crDoms[2]?(sem===1?+crDoms[2].sem1||0:+crDoms[2].sem2||0):0;
 const crSumPlan=Math.max(1,crA+crC+crR);

 const sums={teach:0,evt:0,days:0,b:[0,0,0,0,0],subjTot:0,cA:0,cC:0,cR:0,cTot:0,grand:0};
 const rowsData=[];
 const mKeys=[];

 weeks.forEach((w,wi)=>{
  const dFirst=w.dates.find(x=>x.inSem)||w.dates[0];
  const dLast=[...w.dates].reverse().find(x=>x.inSem)||w.dates[5];
  const periodStr=`${dFirst.d.getMonth()+1}.${dFirst.d.getDate()}~${dLast.d.getDate()}`;
  const bVals=buckets.map(b=>b.names.reduce((acc,sn)=>acc+((bySubj[sn]&&bySubj[sn].buckets[wi])?bySubj[sn].buckets[wi].length:0),0));
  const subjSum=bVals.reduce((a,x)=>a+x,0);
  const crTotal=(bySubj["창체"]&&bySubj["창체"].buckets[wi])?bySubj["창체"].buckets[wi].length:0;
  // 창체 영역 분배
  const wA=Math.round(crTotal*(crA/crSumPlan));
  const wC=Math.round(crTotal*(crC/crSumPlan));
  const wR=Math.max(0,crTotal-wA-wC);
  const wAadj=wA+(crTotal-(wA+wC+wR));
  const grand=subjSum+crTotal;

  sums.teach+=w.teachDays;sums.evt+=w.evtDays;sums.days+=w.totDays;
  bVals.forEach((v,bi)=>sums.b[bi]+=v);
  sums.subjTot+=subjSum;
  sums.cA+=wAadj;sums.cC+=wC;sums.cR+=wR;sums.cTot+=crTotal;
  sums.grand+=grand;

  const mKey=String(w.month);
  mKeys.push(mKey);
  rowsData.push({
   0:`${w.month}\n[${monthDays[w.month]}]`,
   1:String(w.wkNo),
   2:periodStr,
   3:String(w.teachDays),
   4:String(w.evtDays),
   5:String(w.totDays),
   6:String(bVals[0]),
   7:String(bVals[1]),
   8:String(bVals[2]),
   9:String(bVals[3]),
   10:String(bVals[4]),
   11:String(subjSum),
   12:String(wAadj),
   14:String(wC),
   15:String(wR),
   16:String(crTotal),
   17:String(grand),
   18:(w.evTexts||[]).join("\n")
  });
 });

 _rebuildDynamicRows(tbl,3,1,rowsData);
 _mergeByGroupKey(tbl,3,3+rowsData.length,0,mKeys);

 // 합계 푸터 행
 const foot=_getTrs(tbl)[3+rowsData.length];
 if(foot){
  _setCell(foot,0,`${sem}학기 계`);
  _setCell(foot,3,String(sums.teach));
  _setCell(foot,4,String(sums.evt));
  _setCell(foot,5,String(sums.days));
  sums.b.forEach((v,bi)=>_setCell(foot,6+bi,String(v)));
  _setCell(foot,11,String(sums.subjTot));
  _setCell(foot,12,String(sums.cA));
  _setCell(foot,14,String(sums.cC));
  _setCell(foot,15,String(sums.cR));
  _setCell(foot,16,String(sums.cTot));
  _setCell(foot,17,String(sums.grand));
  _setCell(foot,18,sem===1?"◈여름방학":"◈겨울·학년말방학");
 }
}

/* Ⅲ-3 (10열: 월|주|프로젝트|과목1(내용,시수)|과목2(내용,시수)|과목3(내용,시수)) 채우기 */
function _fillAnnualChunkTable(tbl,grade,sem,weeks,bySubj,chunk){
 const sc=S.school;
 const trs=_getTrs(tbl);
 _setCell(trs[0],0,`${sc.year}학년도 ${sem}학기`);
 _setCell(trs[0],6,`${grade}학년`);
 // R01: 과목 헤더 (col 3, 5, 8)
 _setCell(trs[1],3,chunk[0]||"");
 _setCell(trs[1],5,chunk[1]||"");
 _setCell(trs[1],8,chunk[2]||"");

 const cum=[0,0,0];
 const rowsData=[];
 const mKeys=[];

 weeks.forEach((w,wi)=>{
  const dFirst=w.dates.find(x=>x.inSem)||w.dates[0];
  const dLast=[...w.dates].reverse().find(x=>x.inSem)||w.dates[5];
  const wkLbl=`${w.wkNo}주\n(${dFirst.d.getDate()}~${dLast.d.getDate()})`;
  const row={0:String(w.month),1:wkLbl,2:""};
  const colPairs=[[3,4],[5,7],[8,9]];
  chunk.forEach((sn,ci)=>{
   const [cTxt,cCnt]=colPairs[ci];
   if(!sn){row[cTxt]="";row[cCnt]="";return;}
   const items=(bySubj[sn]&&bySubj[sn].buckets[wi])||[];
   cum[ci]+=items.length;
   if(!items.length){
    row[cTxt]="";
    row[cCnt]=`0\n—\n${cum[ci]}`;
   }else{
    const unitMap=new Map();
    items.forEach(it=>{
     const u=it.unit||"학습";
     if(!unitMap.has(u))unitMap.set(u,[]);
     unitMap.get(u).push(it.seq);
    });
    const txt=[...unitMap.entries()].map(([u,seqs])=>`${u}(${seqs.join(",")})`).join("\n");
    row[cTxt]=txt;
    row[cCnt]=`${items.length}\n—\n${cum[ci]}`;
   }
  });
  mKeys.push(String(w.month));
  rowsData.push(row);
 });

 _rebuildDynamicRows(tbl,2,1,rowsData);
 _mergeByGroupKey(tbl,2,2+rowsData.length,0,mKeys);

 const foot=_getTrs(tbl)[2+rowsData.length];
 if(foot){
  _setCell(foot,0,"계");
  _setCell(foot,2,chunk[0]?String(cum[0]):"");
  _setCell(foot,5,chunk[1]?String(cum[1]):"");
  _setCell(foot,8,chunk[2]?String(cum[2]):"");
 }
}

/* Ⅳ-1 교과별 운영표 (목표 / 교과역량 / 영역별 성취기준+핵심아이디어) 채우기 */
function _fillSubjectOpTable(tbl,grade,subjObj,curData,bandMap,gd){
 const origTrs=_getTrs(tbl);
 // R00: 목표, R01: 교과역량, R02: 성취기준 프로토타입, R03: 핵심아이디어 프로토타입
 const protoStd=origTrs[2].cloneNode(true);
 const protoIdea=origTrs[3].cloneNode(true);
 // 기존 R02, R03 제거
 tbl.removeChild(origTrs[3]);
 tbl.removeChild(origTrs[2]);

 let goalLines, compTxt, doms;
 if(curData){
  goalLines=(curData.goal&&curData.goal.length)?curData.goal:[`2022 개정 ${subjObj.name} 교육과정의 핵심 개념과 역량을 기른다.`];
  compTxt=curData.competency||`◦【교과역량】${subjObj.competency||"핵심역량 함양"}`;
  doms=curData.domains||[];
 }else if(subjObj.name==="학교자율시간"){
  goalLines=[gd.autonomy.desc||"학교 여건과 학생 흥미를 반영한 자율적 탐구·프로젝트 역량을 기른다."];
  compTxt=`◦【교과역량】자기관리 역량, 창의적 사고 역량, 협력적 소통 역량`;
  doms=[{name:gd.autonomy.title||"학교자율활동",stds:[`[${grade}자율] ${gd.autonomy.title||"학교자율시간"} 활동에 주도적으로 참여하고 산출물을 공유한다.`],ideas:[]}];
 }else{
  const dm=bandMap[subjObj.name]||{};
  goalLines=[`2022 개정 ${subjObj.name} 교육과정의 핵심 개념과 역량을 기른다.`];
  compTxt=`◦【교과역량】${subjObj.competency||"핵심역량 함양"}`;
  doms=Object.entries(dm).map(([name,stds])=>({name,stds,ideas:[]}));
 }

 _setCell(origTrs[0],1,goalLines);
 _setCell(origTrs[1],1,compTxt);

 if(!doms.length){
  doms=[{name:subjObj.name,stds:[`${grade}학년 ${subjObj.name} 핵심 성취기준 달성`],ideas:[]}];
 }

 for(const d of doms){
  const hasIdeas=d.ideas&&d.ideas.length>0;
  const trStd=protoStd.cloneNode(true);
  const tcDom=_tcAtCol(trStd,0);
  if(tcDom){
   const sp=_firstChild(tcDom,"cellSpan");
   if(sp)sp.setAttribute("rowSpan",hasIdeas?"2":"1");
   _setCellLines(tcDom,d.name);
  }
  _setCell(trStd,1,"성취\n기준");
  _setCell(trStd,2,(d.stds&&d.stds.length)?d.stds:["-"]);
  tbl.appendChild(trStd);

  if(hasIdeas){
   const trIdea=protoIdea.cloneNode(true);
   _setCell(trIdea,1,"핵심\n아이\n디어");
   _setCell(trIdea,2,d.ideas);
   tbl.appendChild(trIdea);
  }
 }
 // 배너 바로 아래에서 페이지 끊김 없이 자연스럽게 시작·분할되도록 보장
 tbl.setAttribute("pageBreak","CELL");
 const pos=_firstChild(tbl,"pos");
 if(pos)pos.setAttribute("treatAsChar","0");
 // 마지막 행 외곽 하단 테두리 적용
 const lastBf=HWPX_TPL_MAP.bf&&HWPX_TPL_MAP.bf.sec4SubjLastRow;
 const finalTrs=_getTrs(tbl);
 if(lastBf&&finalTrs.length>2){
  const lastTr=finalTrs[finalTrs.length-1];
  _getTcs(lastTr).forEach(tc=>{
   const addr=_firstChild(tc,"cellAddr");
   const c=addr?addr.getAttribute("colAddr"):"";
   if(lastBf[c])tc.setAttribute("borderFillIDRef",lastBf[c]);
  });
 }
 _reindexTable(tbl);
}

/* Ⅳ-2 바. 창체 1·2학기 운영표 (8열) 채우기 */
function _fillCreativeSemTable(tbl,grade,sem,gd){
 const sc=S.school;
 const trs=_getTrs(tbl);
 _setCell(trs[0],0,`${sc.year}학년도 ${sem}학기`);
 _setCell(trs[0],4,`${grade}학년`);

 const acts=(gd.creative.activities||[]).filter(a=>+a.sem===sem);
 const rowsData=[];
 const wkKeys=[];
 acts.forEach((a,idx)=>{
  const dObj=CREATIVE_DOMAINS.find(x=>x.id===a.domain);
  const mStr=String(a.month||"").trim()||`${sem}학기`;
  wkKeys.push(mStr);
  rowsData.push({
   0:String(idx+1),
   1:mStr,
   2:a.subarea||a.title||"-",
   3:a.title||"-",
   5:`${a.hours||1}시간`,
   6:dObj?dObj.name:(a.domain||"자율·자치"),
   7:a.note||""
  });
 });
 if(!rowsData.length){
  rowsData.push({0:"-",1:"-",2:"-",3:"등록된 창의적 체험활동이 없습니다.",5:"0",6:"-",7:""});
 }
 _rebuildDynamicRows(tbl,2,1,rowsData);

 const crDoms=gd.creative.domains||[];
 const semSum=crDoms.reduce((acc,d)=>acc+(sem===1?+d.sem1||0:+d.sem2||0),0);
 const summaryParts=crDoms.map(d=>`${d.name.slice(0,2)}:${sem===1?d.sem1:d.sem2}`).join(", ");
 const foot=_getTrs(tbl)[2+rowsData.length];
 if(foot){
  _setCell(foot,0,`▶ ${sem}학기 총 시수: ${semSum}시간 [ ${summaryParts} ]`);
 }
}

/* Ⅴ-1. 교과 영역별 과정중심 수행평가 계획표 (상·중·하) — fieldTrip 7열 표 서식 100% 복제 */
function _buildEvalTableParagraph(protoFieldTripP,doc,grade){
 const pClone=protoFieldTripP.cloneNode(true);
 pClone.removeAttribute("pageBreak");
 const tbl=elsByLocal(pClone,"tbl")[0];
 if(!tbl)return null;
 tbl.setAttribute("pageBreak","CELL");
 const pos=_firstChild(tbl,"pos");
 if(pos)pos.setAttribute("treatAsChar","0");

 // 7열 너비 재조정 (합계 48220 유지 — 원본 A4 세로 표 너비와 100% 일치)
 const colWidths=[4000,4600,7200,8800,5200,14620,3800];
 _getTrs(tbl).forEach(tr=>{
  _getTcs(tr).forEach((tc,ci)=>{
   const sz=_firstChild(tc,"cellSz");
   if(sz&&colWidths[ci])sz.setAttribute("width",String(colWidths[ci]));
  });
 });

 const hdr=_getTrs(tbl)[0];
 ["교과","영역","단원·평가요소","성취기준(2022)","평가방법","성취수준 (상·중·하)","시기"].forEach((h,ci)=>_setCell(hdr,ci,h));

 const evals=doc.evaluations||[];
 const rowsData=evals.map(e=>{
  const lv=e.levels||{};
  const lvLines=[
   lv.very?`[상] ${lv.very}`:"",
   lv.good?`[중] ${lv.good}`:"",
   lv.effort?`[하] ${lv.effort}`:""
  ].filter(Boolean);
  return {
   0:`${e.subject}\n(${e.sem||"1학기"})`,
   1:e.domain||"-",
   2:[e.unit||"-",e.element?`▶ ${e.element}`:""].filter(Boolean),
   3:e.standard||"-",
   4:e.method||"-",
   5:lvLines.length?lvLines:["-"],
   6:e.timing||"수시"
  };
 });
 if(!rowsData.length){
  rowsData.push({0:"-",1:"-",2:"등록된 평가계획이 없습니다.",3:"-",4:"-",5:"-",6:"-"});
 }
 _rebuildDynamicRows(tbl,1,0,rowsData,HWPX_TPL_MAP.bf&&HWPX_TPL_MAP.bf.sec4FieldTripP);
 return pClone;
}

/* ---------- 메인 엔트리: 마스터 HWPX 틀에 현재 학년 교육과정 데이터 주입 ---------- */
async function buildCurriculumHwpxFromTemplate(grade){
 if(typeof HWPX_MASTER_TPL_B64==="undefined"||typeof HWPX_TPL_MAP==="undefined"){
  throw new Error("마스터 HWPX 서식 틀이 로드되지 않았습니다.");
 }
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], doc=gd.curriculumDoc, gClasses=classesOfGrade(grade), repCls=gClasses[0]||curClass();
 const sc=S.school, pair=bandPairOf(grade), bKey=bandKeyOf(grade), bStd=BAND_STANDARDS_2022[bKey];
 const isSecond=(grade===pair[1]);
 const otherGrade=isSecond?pair[0]:pair[1];
 const schName=sc.name||"대구경운초등학교";
 const schShort=schName.replace(/초등학교$/,"").replace(/^대구/,"")||schName;
 const officeName=sc.officeName||"대구·서부 교육의 방향";
 const ev=evaluateGrade(grade);

 // 1. 마스터 템플릿 ZIP 해제 & section0.xml 파싱
 const tplBytes=_b64ToBytes(HWPX_MASTER_TPL_B64);
 const zip=await unzipEntries(tplBytes);
 const secBytes=await zip.read("Contents/section0.xml");
 const xmlDocument=xmlDoc(secBytes);
 if(xmlDocument.getElementsByTagName("parsererror").length){
  throw new Error("마스터 HWPX section0.xml 파싱 실패");
 }
 const secRoot=xmlDocument.documentElement;
 const origPs=Array.from(secRoot.children);
 const origTbls=elsByLocal(secRoot,"tbl");

 // 랜드마크 DOM 참조 고정 (이후 노드 삽입/삭제에도 불변)
 const P={}, T={};
 for(const [k,idx] of Object.entries(HWPX_TPL_MAP.p))P[k]=origPs[idx];
 for(const [k,idx] of Object.entries(HWPX_TPL_MAP.t)){
  T[k]=Array.isArray(idx)?idx.map(i=>origTbls[i]):origTbls[idx];
 }

 // Ⅴ-1 수행평가 표 복제용 원본 7열 표 스냅샷 (Ⅳ-4 수정 전 확보)
 const evalTableProtoP=P.sec4FieldTripP.cloneNode(true);

 // ===== [표지] =====
 // P000: 2026학년도 초록 배지
 const coverYearPs=elsByLocal(P.coverYear,"p");
 if(coverYearPs.length)_setDirectParaText(coverYearPs[0],`${sc.year}학년도`);

 // TBL#00 R01: 표지 슬로건 + N학년 교육과정
 const coverCell=_tcAtCol(_getTrs(T.coverTitleTblP)[1],0);
 if(coverCell){
  const cPs=_directChildren(_firstChild(coverCell,"subList"),"p");
  if(cPs.length>=2){
   _setDirectParaText(cPs[0],`${sc.coverSlogan||"바르게 생각하고 슬기롭게 생활하는 학생"} `);
   // 제목 p는 첫 t에 "N학년 교육", 둘째 t에 "과정" 서식 유지
   const titleTs=elsByLocal(cPs[1],"t");
   if(titleTs.length>=2){
    titleTs[0].textContent=`${grade}학년 교육`;
    titleTs[1].textContent="과정";
    for(let i=2;i<titleTs.length;i++)titleTs[i].textContent="";
    _stripLineseg(cPs[1]);
   }else{
    _setDirectParaText(cPs[1],`${grade}학년 교육과정`);
   }
  }
 }

 // TBL#01: 학교명
 const schTrs=_getTrs(T.coverSchoolTblP);
 _setCell(schTrs[0],1,schName);
 if(!schName.includes("경운")){
  _setCell(schTrs[1],1,`${sc.year}학년도 ${grade}학년 교육과정 편성·운영 계획`);
 }

 // ===== [차례] (<hp:tab/> 점선 리더를 100% 보존하기 위해 TEXT_NODE만 치환) =====
 const BF=HWPX_TPL_MAP.bf||{};
 if(officeName!=="대구·서부 교육의 방향"){
  elsByLocal(P.tocOffice,"t").forEach(t=>{
   if(_replaceTextNodesOnly(t,"대구·서부 교육의 방향",officeName))_stripLineseg(P.tocOffice);
  });
 }
 if(schShort!=="경운"){
  elsByLocal(P.tocSchool,"t").forEach(t=>{
   if(_replaceTextNodesOnly(t,"경운 교육의 방향",`${schShort} 교육의 방향`))_stripLineseg(P.tocSchool);
  });
 }

 // ===== [Ⅰ-1. 교육청 교육의 방향] =====
 _setDirectParaText(P.sec1OfficeTitle,`1. ${officeName}`);
 if(sc.officeTasks&&!sc.officeTasks.includes("배움의 본질에 충실한")){
  const boxPs=elsByLocal(P.sec1OfficeBox,"p");
  if(boxPs.length>=2){
   const taskLines=sc.officeTasks.split(/\s*\/\s*|\r?\n/).map(x=>x.trim()).filter(Boolean).map(x=>x.startsWith("∙")||x.startsWith("·")?x:`∙ ${x}`);
   _setDirectParaText(boxPs[boxPs.length-1],taskLines.join("   "));
  }
 }

 // ===== [Ⅰ-2. 학교 교육의 방향] (경운초는 원본 2쪽 도표·색상·아이콘 100% 그대로 보존) =====
 if(!schName.includes("경운")){
  _setDirectParaText(P.sec1SchoolTitle,`2. ${schShort} 교육의 방향`);
  const dirMainTrs=_getTrs(T.sec1SchoolDirP[0]);
  if(sc.vision)_setCell(dirMainTrs[0],1,sc.vision);
  if(sc.learner)_setCell(dirMainTrs[2],1,sc.learner);
  if(sc.schoolFeatures){
   const featLines=sc.schoolFeatures.split(/\s*\/\s*|\r?\n/).map(x=>x.trim()).filter(Boolean);
   if(featLines.length)_setCell(dirMainTrs[8],1,featLines);
  }
  if(sc.schoolFocus){
   _setCell(dirMainTrs[10],1,sc.schoolFocus.split(/\r?\n/).filter(Boolean));
  }
  const dirPillarTrs=_getTrs(T.sec1SchoolDirP[1]);
  if(sc.pillars&&sc.pillars.length&&dirPillarTrs[0]){
   for(let i=0;i<4;i++){
    if(sc.pillars[i])_setCell(dirPillarTrs[0],i,sc.pillars[i]);
   }
  }
 }

 // ===== [Ⅰ-3. 학년 실태 분석] =====
 const anaList=doc.analysis||[];
 const anaTrs=_getTrs(T.sec1AnalysisP);
 const findAna=(kw,fallbackIdx)=>anaList.find(a=>String(a.cat||"").includes(kw))||anaList[fallbackIdx]||{status:"",implication:""};
 const anaTargets=[
  [1,findAna("학습",0)],
  [2,findAna("생활",1)],
  [3,findAna("신체",2)],
  [4,findAna("환경",3)],
  [5,findAna("학부모",4)],
  [6,findAna("교사",5)]
 ];
 anaTargets.forEach(([ri,item])=>{
  if(anaTrs[ri]){
   _setCell(anaTrs[ri],2,item.status?`◊ ${item.status}`:"-");
   _setCell(anaTrs[ri],3,item.implication?`► ${item.implication}`:"-");
  }
 });

 // ===== [Ⅱ. 학년·학급 경영] =====
 // 1. 학년 교육 목표
 const goals=(doc.goals||[]).filter(Boolean);
 const goalLabels=["가","나","다","라","마","바"];
 const goalPs=[P.sec2Goal1,P.sec2Goal2,P.sec2Goal3];
 for(let i=0;i<3;i++){
  if(goals[i])_setDirectParaText(goalPs[i],`${goalLabels[i]}. ${goals[i]}`);
  else if(i>0)secRoot.removeChild(goalPs[i]);
 }
 let lastGoalP=goalPs[Math.min(2,Math.max(0,goals.length-1))];
 for(let i=3;i<goals.length;i++){
  const gp=P.sec2Goal3.cloneNode(true);
  _setDirectParaText(gp,`${goalLabels[i]||String(i+1)}. ${goals[i]}`);
  secRoot.insertBefore(gp,lastGoalP.nextSibling);
  lastGoalP=gp;
 }

 // 2. 학년 경영 중점 (슬로건 + 3열 표)
 _setCell(_getTrs(T.sec2SloganP)[0],0,doc.slogan||`소통으로 공감하고 협력으로 문제를 해결하는 행복한 ${grade}학년`);
 const priRows=(doc.priorities||[]).map(p=>({
  0:p.area||"",
  1:p.focus||"",
  2:p.action||""
 }));
 if(priRows.length)_rebuildDynamicRows(T.sec2MgmtP,1,0,priRows,BF.sec2MgmtP);

 // 3. 학년 교육 특색
 const specLines=String(doc.specialFeature||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  .map(l=>l.startsWith("⊙")?l:`⊙ ${l}`);
 _setCell(_getTrs(T.sec2FeatureP)[0],0,specLines.length?specLines:["⊙ 학년 교육 특색"]);

 // 4. 학년 경영 조직 및 지도 중점
 const orgRows=gClasses.map(c=>({
  0:String(c.classNo),
  1:c.teacher||"",
  2:c.researchSubject||"",
  3:c.classFeature||"",
  4:c.schoolDuty||"",
  5:c.gradeDuty||"",
  6:c.clubName||""
 }));
 _rebuildDynamicRows(T.sec2OrgP,1,0,orgRows,BF.sec2OrgP);

 // ===== [Ⅲ-1. 편제와 시간 배당] =====
 const subjOnly=gd.subjects.filter(s=>s.name!=="창체");
 const subjOnlyNames=subjOnly.map(s=>s.name);
 _setDirectParaText(P.sec3SubjListP,`2) 교과는 ${subjOnlyNames.join(", ")}${gd.autonomy&&gd.autonomy.enabled&&!subjOnlyNames.includes("학교자율시간")?`, 학교자율시간(${gd.autonomy.title})`:""}로 한다.`);

 // TBL#10 (14열: 교과별 연간 배당 기준)
 const hTrs=_getTrs(T.sec3HoursTblP);
 _setCell(hTrs[0],2,`${grade}학년`);
 _setCell(hTrs[1],3,`${pair[0]}학년(${isSecond?sc.year-1:sc.year}학년도)`);
 _setCell(hTrs[1],7,`${pair[1]}학년(${isSecond?sc.year:sc.year+1}학년도)`);

 let sBaseT=0,sP1B=0,sP1A=0,sP2B=0,sP2A=0,sBandT=0;
 const hoursRows=[];
 subjOnly.forEach(s=>{
  const curAnn=(+s.plan1||0)+(+s.plan2||0);
  const otherObj=S.grades[otherGrade]&&S.grades[otherGrade].subjects.find(x=>x.name===s.name);
  const othBase=otherObj?(+otherObj.base||0):(+s.base||0);
  const othAnn=otherObj?((+otherObj.plan1||0)+(+otherObj.plan2||0)):(gd.prevYearPlans[s.name]||othBase);
  const y1B=isSecond?othBase:(+s.base||0), y1A=isSecond?othAnn:curAnn;
  const y2B=isSecond?(+s.base||0):othBase, y2A=isSecond?curAnn:othAnn;
  const bStdVal=bStd.subjects[s.name]||(y1B+y2B);
  const d1=y1A-y1B, d2=y2A-y2B, bTot=y1A+y2A, bDiff=bTot-bStdVal;
  const r1=y1B>0?Math.round((d1/y1B)*100)+"%":"0%";
  const r2=y2B>0?Math.round((d2/y2B)*100)+"%":"0%";
  const rB=bStdVal>0?((bDiff/bStdVal)*100).toFixed(1)+"%":"0%";
  sBaseT+=bStdVal;sP1B+=y1B;sP1A+=y1A;sP2B+=y2B;sP2A+=y2A;sBandT+=bTot;
  hoursRows.push({
   0:"교\n과",1:s.name,2:String(bStdVal),
   3:String(y1B),4:String(y1A),5:(d1>0?"+":"")+d1,6:r1,
   7:String(y2B),8:String(y2A),9:(d2>0?"+":"")+d2,10:r2,
   11:String(bTot),12:(bDiff>0?"+":"")+bDiff,13:rB
  });
 });
 _rebuildDynamicRows(T.sec3HoursTblP,3,2,hoursRows,BF.sec3HoursTblP);
 _mergeSingleSpan(T.sec3HoursTblP,3,3+hoursRows.length,0,"교\n과");

 // 창체 행 & 합계 행
 const creObj=gd.subjects.find(s=>s.name==="창체")||{base:0,plan1:0,plan2:0};
 const creOther=S.grades[otherGrade]&&S.grades[otherGrade].subjects.find(x=>x.name==="창체");
 const cCurAnn=(+creObj.plan1||0)+(+creObj.plan2||0);
 const cOthB=creOther?(+creOther.base||0):(+creObj.base||0);
 const cOthA=creOther?((+creOther.plan1||0)+(+creOther.plan2||0)):cOthB;
 const cy1B=isSecond?cOthB:(+creObj.base||0), cy1A=isSecond?cOthA:cCurAnn;
 const cy2B=isSecond?(+creObj.base||0):cOthB, cy2A=isSecond?cCurAnn:cOthA;
 const cStdVal=bStd.subjects["창체"]||(cy1B+cy2B);
 const cd1=cy1A-cy1B, cd2=cy2A-cy2B, cTot=cy1A+cy2A, cDiff=cTot-cStdVal;
 const afterTrs=_getTrs(T.sec3HoursTblP);
 const creRow=afterTrs[3+hoursRows.length];
 const totRow=afterTrs[4+hoursRows.length];
 if(creRow){
  _setCell(creRow,2,String(cStdVal));
  _setCell(creRow,3,String(cy1B));_setCell(creRow,4,String(cy1A));
  _setCell(creRow,5,(cd1>0?"+":"")+cd1);_setCell(creRow,6,cy1B?Math.round((cd1/cy1B)*100)+"%":"0%");
  _setCell(creRow,7,String(cy2B));_setCell(creRow,8,String(cy2A));
  _setCell(creRow,9,(cd2>0?"+":"")+cd2);_setCell(creRow,10,cy2B?Math.round((cd2/cy2B)*100)+"%":"0%");
  _setCell(creRow,11,String(cTot));_setCell(creRow,12,(cDiff>0?"+":"")+cDiff);
  _setCell(creRow,13,cStdVal?((cDiff/cStdVal)*100).toFixed(1)+"%":"0%");
 }
 const gBaseT=sBaseT+cStdVal, gP1B=sP1B+cy1B, gP1A=sP1A+cy1A, gP2B=sP2B+cy2B, gP2A=sP2A+cy2A, gBandT=sBandT+cTot;
 const gd1=gP1A-gP1B, gd2=gP2A-gP2B, gBD=gBandT-gBaseT;
 if(totRow){
  _setCell(totRow,2,gBaseT.toLocaleString());
  _setCell(totRow,3,String(gP1B));_setCell(totRow,4,String(gP1A));
  _setCell(totRow,5,(gd1>0?"+":"")+gd1);_setCell(totRow,6,gP1B?((gd1/gP1B)*100).toFixed(1)+"%":"0%");
  _setCell(totRow,7,String(gP2B));_setCell(totRow,8,String(gP2A));
  _setCell(totRow,9,(gd2>0?"+":"")+gd2);_setCell(totRow,10,gP2B?((gd2/gP2B)*100).toFixed(1)+"%":"0%");
  _setCell(totRow,11,gBandT.toLocaleString());_setCell(totRow,12,(gBD>0?"+":"")+gBD);
  _setCell(totRow,13,gBaseT?((gBD/gBaseT)*100).toFixed(1)+"%":"0%");
 }

 // TBL#11 (평상기 및 탄력적 시정 운영기) & TBL#12 (주간 기준 수업 시수)
 const sem1Time=buildWeeklyTimeOpTable(repCls,1,null);
 const sem2Time=buildWeeklyTimeOpTable(repCls,2,sem1Time.totals);
 const w1=sem1Time.weeks.length, w2=sem2Time.weeks.length;
 const pTrs=_getTrs(T.sec3PeriodTblP);
 _setCell(pTrs[0],5,`계\n(${w1+w2}주)`);
 _setCell(pTrs[1],1,`기 간\n(${sc.sem1Start} ~ ${sc.sem1End})`);
 _setCell(pTrs[1],2,`주수\n(${w1})`);
 _setCell(pTrs[1],3,`기 간\n(${sc.sem2Start} ~ ${sc.sem2End})`);
 _setCell(pTrs[1],4,`주수\n(${w2})`);
 _setCell(pTrs[2],1,`1학기 정규 수업 기간`);_setCell(pTrs[2],2,`${w1}주`);
 _setCell(pTrs[2],3,`2학기 정규 수업 기간`);_setCell(pTrs[2],4,`${w2}주`);
 _setCell(pTrs[2],5,`${w1+w2}주`);

 const wkTrs=_getTrs(T.sec3WeeklyTblP);
 const wkSum=gd.periods.reduce((a,b)=>a+b,0);
 _setCell(wkTrs[1],0,`${grade}학년`);
 gd.periods.forEach((v,i)=>_setCell(wkTrs[1],i+1,String(v)));
 _setCell(wkTrs[1],6,String(wkSum));

 // ===== [Ⅲ-2. 연간 시간 운영 계획 (1학기 · 2학기)] =====
 _fillSemOpTable(T.sec3Sem1OpP,grade,1,repCls,sem1Time.weeks);
 _fillSemOpTable(T.sec3Sem2OpP,grade,2,repCls,sem2Time.weeks);

 // ===== [Ⅲ-3. 교육과정 연간지도 계획 (3과목 묶음 주차별 진도표)] =====
 const allSubjNames=gd.subjects.map(s=>s.name);
 const chunks=[];
 for(let i=0;i<allSubjNames.length;i+=3){
  const c=allSubjNames.slice(i,i+3);
  while(c.length<3)c.push("");
  chunks.push(c);
 }
 let annualIdx=0;
 for(const [sem,weeks] of [[1,sem1Time.weeks],[2,sem2Time.weeks]]){
  const bySubj=_computeWeeklySubjectDist(repCls,sem,weeks);
  for(const chunk of chunks){
   const pClone=P.sec3AnnualProtoP.cloneNode(true);
   if(annualIdx>0)pClone.setAttribute("pageBreak","1");
   const tblClone=elsByLocal(pClone,"tbl")[0];
   _fillAnnualChunkTable(tblClone,grade,sem,weeks,bySubj,chunk);
   secRoot.insertBefore(pClone,P.sec3AnnualProtoP);
   annualIdx++;
  }
 }
 secRoot.removeChild(P.sec3AnnualProtoP);

 // ===== [Ⅲ-4. 교육과정 자율화 계획] =====
 const totalStu=(+doc.boyCount||0)+(+doc.girlCount||0);
 const stuAna=anaList.filter(a=>String(a.cat||"").startsWith("학생"));
 const autoAnaTrs=_getTrs(T.sec3AutoAnalysisP);
 const stuLines=[];
 if(totalStu)stuLines.push(`- 남학생(${doc.boyCount||0}명), 여학생(${doc.girlCount||0}명), 총 ${totalStu}명`);
 stuAna.forEach(a=>{if(a.status)stuLines.push(`- ${a.status}`);});
 _setCell(autoAnaTrs[1],1,stuLines.length?stuLines:["- 학년 학생 실태 분석 내용"]);
 _setCell(autoAnaTrs[2],1,`- ${findAna("환경",3).status||"학교 교육에 대한 학부모의 신뢰와 기대가 높음"}`);
 _setCell(autoAnaTrs[3],1,`- ${findAna("학습",0).status||"탐구와 활동 중심의 배움에 높은 흥미를 보임"}`);

 _setDirectParaText(P.sec3AutoTypeP,`1) 유 형 : 협력 프로젝트 및 학생주도 탐구 중심 교육${gd.autonomy&&gd.autonomy.enabled?` / 학교자율시간(${gd.autonomy.title} ${gd.autonomy.hours}시간)`:""}`);
 const progTrs=_getTrs(T.sec3AutoProgP);
 _setCell(progTrs[1],0,gd.autonomy&&gd.autonomy.enabled?(gd.autonomy.title||"학교자율시간"):"교과 통합 프로젝트");
 _setCell(progTrs[1],1,gd.autonomy&&gd.autonomy.enabled?(gd.autonomy.desc||"학교자율시간 중심 탐구 활동"):(doc.slogan||"협력 프로젝트 중심 교육과정 재구성 운영"));

 // TBL#21: 자율화 시수 운영
 let autoBaseSum=0, autoAnnSum=0;
 const autoRows=subjOnly.map(s=>{
  const b=+s.base||0, a=(+s.plan1||0)+(+s.plan2||0), d=a-b;
  autoBaseSum+=b;autoAnnSum+=a;
  return {0:"교과",1:s.name,2:String(b),3:(d>0?"+":"")+d,4:String(a),5:b?Math.round((d/b)*100)+"%":"0%"};
 });
 _rebuildDynamicRows(T.sec3AutoHoursP,1,2,autoRows,BF.sec3AutoHoursP);
 _mergeSingleSpan(T.sec3AutoHoursP,1,1+autoRows.length,0,"교과");
 const ahTrs=_getTrs(T.sec3AutoHoursP);
 const creB=+creObj.base||0, creA=cCurAnn, creD=creA-creB;
 _setCell(ahTrs[1+autoRows.length],2,String(creB));
 _setCell(ahTrs[1+autoRows.length],3,(creD>0?"+":"")+creD);
 _setCell(ahTrs[1+autoRows.length],4,String(creA));
 _setCell(ahTrs[1+autoRows.length],5,creB?Math.round((creD/creB)*100)+"%":"0%");
 const allB=autoBaseSum+creB, allA=autoAnnSum+creA, allD=allA-allB;
 _setCell(ahTrs[2+autoRows.length],2,String(allB));
 _setCell(ahTrs[2+autoRows.length],3,(allD>0?"+":"")+allD);
 _setCell(ahTrs[2+autoRows.length],4,String(allA));
 _setCell(ahTrs[2+autoRows.length],5,allB?Math.round((allD/allB)*100)+"%":"0%");

 // TBL#22: 과목별 증감 운영 계획
 const diffSubjs=gd.subjects.filter(s=>((+s.plan1||0)+(+s.plan2||0))!==(+s.base||0));
 const diffRows=diffSubjs.length
  ?diffSubjs.map((s,i)=>{
   const b=+s.base||0, a=(+s.plan1||0)+(+s.plan2||0), d=a-b;
   return {
    0:String(i+1),1:s.name,2:String(b),3:String(a),4:(d>0?"+":"")+d,
    5:d>0?`${s.name} 시수 증배를 통한 기초·탐구 역량 강화`:`${s.name} 시수 조정 및 ${gd.autonomy&&gd.autonomy.enabled?gd.autonomy.title:"교육과정 재구성"} 연계 운영`
   };
  })
  :[{0:"1",1:"전 교과",2:String(allB),3:String(allA),4:"0",5:"2022 개정 교육과정 기준 시수 준수 운영"}];
 _rebuildDynamicRows(T.sec3AutoDiffP,2,0,diffRows,BF.sec3AutoDiffP);

 // ===== [Ⅳ-1. 교과 운영 계획 (2022 개정 실제 교과별 배너 + 성취기준·핵심아이디어)] =====
 const curBand=(typeof SUBJECT_CURRICULUM_2022!=="undefined"&&SUBJECT_CURRICULUM_2022[bKey])||{};
 const bandMap=STANDARDS_DB_2022[bKey]||{};
 const bandLbl=`【${bKey.replace("-","~")}학년군】`;

 subjOnly.forEach((s,si)=>{
  const bClone=P.sec4SubjBannerP.cloneNode(true);
  if(si>0)bClone.setAttribute("pageBreak","1");
  else bClone.removeAttribute("pageBreak");
  const snClean=s.name.replace(/\s+/g,"");
  const spacedName=snClean==="학교자율시간"?"학교자율시간"
   :snClean==="실과"?"실  과"
   :snClean==="바른생활"?"바른 생활과"
   :snClean==="슬기로운생활"?"슬기로운 생활과"
   :snClean==="즐거운생활"?"즐거운 생활과"
   :(snClean.split("").join(" ")+" 과");
  // 둥근 점선 박스 내부 <hp:p> 치환
  const rectPs=elsByLocal(bClone,"p");
  if(rectPs.length)_setDirectParaText(rectPs[0],spacedName);
  // 박스 앞뒤 여백 공백 보정(【3~4학년군】/【5~6학년군】 줄바꿈 방지) 및 학년군 텍스트 치환
  _directChildren(bClone,"run").forEach(r=>{
   if(_firstChild(r,"rect"))return;
   _directChildren(r,"t").forEach(t=>{
    if(t.textContent.includes("【")){
     t.textContent=bandLbl;
    }else if(/^\s{20,}$/.test(t.textContent)){
     t.textContent=" ".repeat(44);
    }else if(t.textContent==="   "){
     t.textContent="  ";
    }
   });
  });
  _stripLineseg(bClone);

  const tCloneP=P.sec4SubjTblP.cloneNode(true);
  const tClone=elsByLocal(tCloneP,"tbl")[0];
  _fillSubjectOpTable(tClone,grade,s,curBand[s.name],bandMap,gd);

  secRoot.insertBefore(bClone,P.sec4SubjBannerP);
  secRoot.insertBefore(tCloneP,P.sec4SubjBannerP);
 });
 secRoot.removeChild(P.sec4SubjBannerP);
 secRoot.removeChild(P.sec4SubjTblP);

 // ===== [Ⅳ-2. 창의적 체험활동 운영 계획] =====
 const crDoms=gd.creative.domains||[];
 const crS1=crDoms.reduce((a,d)=>a+(+d.sem1||0),0), crS2=crDoms.reduce((a,d)=>a+(+d.sem2||0),0);
 const c29Trs=_getTrs(T.sec4CreTbl29P);
 _setCell(c29Trs[0],2,`${grade}학년`);
 const d0=crDoms[0]||{sem1:0,sem2:0,detail:""}, d1=crDoms[1]||{sem1:0,sem2:0,detail:""}, d2=crDoms[2]||{sem1:0,sem2:0,detail:""};
 const d0Tot=(+d0.sem1||0)+(+d0.sem2||0), d1Tot=(+d1.sem1||0)+(+d1.sem2||0), d2Tot=(+d2.sem1||0)+(+d2.sem2||0);
 const d0Auto1=Math.max(0,Math.round((+d0.sem1||0)*0.85)), d0Gov1=(+d0.sem1||0)-d0Auto1;
 const d0Auto2=Math.max(0,Math.round((+d0.sem2||0)*0.85)), d0Gov2=(+d0.sem2||0)-d0Auto2;
 _setCell(c29Trs[2],2,String(d0Auto1));_setCell(c29Trs[2],3,String(d0Auto2));
 _setCell(c29Trs[2],4,String(d0Auto1+d0Auto2));_setCell(c29Trs[2],5,String(d0Tot));
 _setCell(c29Trs[3],2,String(d0Gov1));_setCell(c29Trs[3],3,String(d0Gov2));_setCell(c29Trs[3],4,String(d0Gov1+d0Gov2));
 _setCell(c29Trs[4],2,String(+d1.sem1||0));_setCell(c29Trs[4],3,String(+d1.sem2||0));
 _setCell(c29Trs[4],4,String(d1Tot));_setCell(c29Trs[4],5,String(d1Tot));
 _setCell(c29Trs[5],2,String(+d2.sem1||0));_setCell(c29Trs[5],3,String(+d2.sem2||0));
 _setCell(c29Trs[5],4,String(d2Tot));
 _setCell(c29Trs[6],0,`${grade}학년 시간 배당`);
 _setCell(c29Trs[6],2,String(crS1));_setCell(c29Trs[6],3,String(crS2));_setCell(c29Trs[6],4,String(crS1+crS2));
 _setCell(c29Trs[7],0,`${pair[0]}~${pair[1]}학년군별 시간 배당`);
 _setCell(c29Trs[7],2,String(bStd.subjects["창체"]||204));

 const c30Trs=_getTrs(T.sec4CreTbl30P);
 _setCell(c30Trs[1],0,`자율·자치 활동\n(${d0Tot})`);
 _setCell(c30Trs[1],1,`자율활동\n(${d0Auto1+d0Auto2})`);
 _setCell(c30Trs[1],2,d0.detail||"적응·주제탐구·안전 및 학교행사 활동");
 _setCell(c30Trs[2],1,`자치활동\n(${d0Gov1+d0Gov2})`);
 _setCell(c30Trs[2],2,"학급자치회, 기본생활습관 형성, 인성·소통 활동");
 _setCell(c30Trs[3],0,`동아리 활동\n(${d1Tot})`);
 _setCell(c30Trs[3],1,`학술·문화 및 여가\n(${d1Tot})`);
 _setCell(c30Trs[3],2,d1.detail||"학급·학년 동아리 및 봉사활동");
 _setCell(c30Trs[4],0,`진로 활동\n(${d2Tot})`);
 _setCell(c30Trs[4],1,`진로탐색·설계\n(${d2Tot})`);
 _setCell(c30Trs[4],2,d2.detail||"진로탐색·직업체험 및 진로연계 활동");
 _setCell(c30Trs[5],2,`${crS1+crS2}시간`);

 _fillCreativeSemTable(T.sec4CreSem1P,grade,1,gd);
 _fillCreativeSemTable(T.sec4CreSem2P,grade,2,gd);

 // ===== [Ⅳ-3. 범교과학습 지도 계획 (안전 51차시 + 범교과 주제별 상세표)] =====
 const allP=[...(curClassSem(repCls,1).progress||[]).map(p=>({...p,sem:1})),...(curClassSem(repCls,2).progress||[]).map(p=>({...p,sem:2}))].filter(p=>!p.excess);
 const safTrs0=_getTrs(T.sec4SafetyP);
 _setCell(safTrs0[0],5,`${grade}학년`);

 const safRows=[], safKeys=[];
 SAFETY_7_DOMAINS.forEach(dom=>{
  const list=allP.filter(p=>p.safetyId===dom.id);
  if(!list.length){
   safKeys.push(dom.id);
   safRows.push({0:`${dom.name}\n(0)`,1:"-",2:"-",3:"-",4:"배정 차시 없음",6:"-",7:"-"});
   return;
  }
  list.forEach(p=>{
   safKeys.push(dom.id);
   safRows.push({
    0:`${dom.name}\n(${list.length})`,
    1:p.safetySub||dom.subcats[0]||"-",
    2:p.subject||"-",
    3:p.unit||"-",
    4:p.title||"-",
    6:p.pages||"-",
    7:`${p.sem}학기 ${p.seq}차시`
   });
  });
 });
 _rebuildDynamicRows(T.sec4SafetyP,2,1,safRows);
 _mergeByGroupKey(T.sec4SafetyP,2,2+safRows.length,0,safKeys);
 const safFoot=_getTrs(T.sec4SafetyP)[2+safRows.length];
 if(safFoot)_setCell(safFoot,0,`◆ 합계: ${ev.safety.totalActual}시간 (법정 기준 51시간)`);

 // 범교과 개별 계획표 복제
 const topics=gd.topics||[];
 topics.forEach(t=>{
  const list=allP.filter(p=>(p.tags||[]).includes(t.name));
  const hClone=P.sec4TopicHeadP.cloneNode(true);
  _setDirectParaText(hClone,`▣ ${t.name} 지도 계획`);
  const tPClone=P.sec4TopicTblP.cloneNode(true);
  const tTbl=elsByLocal(tPClone,"tbl")[0];
  const tRows=list.length
   ?list.map((p,i)=>({
    0:`${p.sem}학기`,1:p.subject||"-",2:p.unit||"-",3:p.title||"-",4:`${i+1}/${list.length}`
   }))
   :[{0:"-",1:"-",2:"-",3:"배정된 차시가 없습니다.",4:"0"}];
  _rebuildDynamicRows(tTbl,1,1,tRows,BF.sec4TopicTblP);
  const tFoot=_getTrs(tTbl)[1+tRows.length];
  if(tFoot){
   _setCell(tFoot,0,`이수시간 (기준 ${t.req}시간)`);
   _setCell(tFoot,4,String(list.length));
  }
  secRoot.insertBefore(hClone,P.sec4TopicHeadP);
  secRoot.insertBefore(tPClone,P.sec4TopicHeadP);
 });
 secRoot.removeChild(P.sec4TopicHeadP);
 secRoot.removeChild(P.sec4TopicTblP);

 // ===== [Ⅳ-4. 현장체험학습 운영 계획] =====
 const ftRows=(doc.fieldTrips||[]).map((f,i)=>({
  0:`${i+1}회`,1:f.date||"",2:f.place||"",3:f.theme||"",4:f.hours||"",5:f.transport||"",6:f.buses||""
 }));
 if(!ftRows.length)ftRows.push({0:"-",1:"-",2:"-",3:"등록된 현장체험학습이 없습니다.",4:"-",5:"-",6:"-"});
 _rebuildDynamicRows(T.sec4FieldTripP,1,0,ftRows,BF.sec4FieldTripP);

 // ===== [Ⅳ-5. 교육과정 재구성(프로젝트) 학습 계획] =====
 const projRows=[], projKeys=[];
 (gd.projects||[]).forEach((pr,idx)=>{
  const items=(pr.ids||[]).map(id=>allP.find(x=>x.id===id)).filter(Boolean);
  const bySubj=new Map();
  items.forEach(p=>{
   if(!bySubj.has(p.subject))bySubj.set(p.subject,{units:new Set(),cnt:0});
   const rec=bySubj.get(p.subject);
   if(p.unit)rec.units.add(p.unit);
   rec.cnt++;
  });
  const entries=[...bySubj.entries()];
  const pKey=`p_${idx}`;
  if(!entries.length){
   projKeys.push(pKey);
   projRows.push({
    0:String(idx+1),1:pr.title||"",2:pr.term||"1학기",
    3:"교과통합",4:"핵심 단원",5:String(pr.target||0),6:String(pr.target||0),7:pr.competency||"핵심역량"
   });
  }else{
   const totCnt=items.length;
   entries.forEach(([sn,rec])=>{
    projKeys.push(pKey);
    projRows.push({
     0:String(idx+1),1:pr.title||"",2:pr.term||"1학기",
     3:sn,4:[...rec.units].join(", ")||"-",5:String(rec.cnt),6:String(totCnt),7:pr.competency||"핵심역량"
    });
   });
  }
 });
 if(!projRows.length){
  projKeys.push("none");
  projRows.push({0:"-",1:"등록된 교육과정 재구성 프로젝트가 없습니다.",2:"-",3:"-",4:"-",5:"-",6:"-",7:"-"});
 }
 _rebuildDynamicRows(T.sec4ProjectP,1,0,projRows);
 [0,1,2,6,7].forEach(c=>_mergeByGroupKey(T.sec4ProjectP,1,1+projRows.length,c,projKeys));

 // ===== [Ⅴ. 역량기반 과정중심 평가] =====
 // Ⅴ-1 나. 평가의 실제 뒤에 '다. 교과 영역별 과정중심 수행평가 계획 (상·중·하)' 삽입
 const evalHeadingBase=P.sec5EvalActualP.previousElementSibling||P.sec5EvalNoteP;
 const evalSubHeadP=evalHeadingBase.cloneNode(true);
 evalSubHeadP.removeAttribute("pageBreak");
 _setDirectParaText(evalSubHeadP,`다. 교과 영역별 과정중심 수행평가 계획 (상·중·하)`);
 const evalTblP=_buildEvalTableParagraph(evalTableProtoP,doc,grade);
 if(evalTblP){
  secRoot.insertBefore(evalSubHeadP,P.sec5EvalNoteP);
  secRoot.insertBefore(evalTblP,P.sec5EvalNoteP);
 }

 // Ⅴ-2 창체 평가 대상 학년군 갱신
 _setCell(_getTrs(T.sec5CreEvalP)[1],1,`${pair[0]}-${pair[1]} 학년`);

 // ===== [ID 유일성 보장 & XML 직렬화 + ZIP 재패키징] =====
 _assignUniqueIds(secRoot);
 let secXmlOut=new XMLSerializer().serializeToString(xmlDocument);
 if(!secXmlOut.startsWith("<?xml"))secXmlOut='<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>'+secXmlOut;

 const enc=new TextEncoder();
 const docTitle=`${sc.year}학년도 ${grade}학년 교육과정 편성·운영 계획`;
 const prvText=`<${sc.year}학년도>\n\n<${sc.coverSlogan||""} ${grade}학년 교육과정>\n<${schName}>\n\nⅠ. 학년교육과정의 기저\nⅡ. 학년·학급 경영\nⅢ. 학년교육과정 편제와 시간 운영 계획\nⅣ. 교육과정 운영\nⅤ. 역량기반 과정중심 평가\n`;

 const names=[...zip.names].sort((a,b)=>(a==="mimetype"?-1:0)-(b==="mimetype"?-1:0));
 const outEntries=[];
 for(const name of names){
  let data;
  if(name==="Contents/section0.xml"){
   data=enc.encode(secXmlOut);
  }else if(name==="Preview/PrvText.txt"){
   data=enc.encode(prvText);
  }else if(name==="Contents/content.hpf"){
   let hpf=new TextDecoder("utf-8").decode(await zip.read(name));
   hpf=hpf.replace(/<opf:title>[^<]*<\/opf:title>/,`<opf:title>${xmlEsc(docTitle)}</opf:title>`);
   data=enc.encode(hpf);
  }else{
   data=await zip.read(name);
  }
  outEntries.push({name,data,store:name==="mimetype"});
 }
 return buildZipArchive(outEntries,"application/hwp+zip");
}

function _setRowAddr(tr,rowIdx){
 _getTcs(tr).forEach(tc=>{
  const addr=_firstChild(tc,"cellAddr");
  if(addr)addr.setAttribute("rowAddr",String(rowIdx));
 });
}

/* ---------- 공용: 복제된 첫 문단에서 secPr/ctrl 제거 + pageBreak 설정 ---------- */
function _clonePageTablePara(protoP,isFirst){
 const p=protoP.cloneNode(true);
 _stripLineseg(p);
 if(!isFirst){
  p.setAttribute("pageBreak","1");
  _directChildren(p,"run").forEach(r=>{
   _directChildren(r,"secPr").forEach(n=>r.removeChild(n));
   _directChildren(r,"ctrl").forEach(n=>r.removeChild(n));
  });
 }else{
  p.setAttribute("pageBreak","0");
 }
 const tbl=elsByLocal(p,"tbl")[0];
 if(tbl){
  tbl.setAttribute("pageBreak","CELL");
  tbl.setAttribute("repeatHeader","1");
  const pos=_firstChild(tbl,"pos");
  if(pos)pos.setAttribute("treatAsChar","0");
 }
 return p;
}

/* ---------- 1. 과정중심평가계획표(샘플).hwpx 원본 틀 채우기 엔진 ---------- */
async function buildAssessmentHwpxFromTemplate(grade,semScope="both"){
 if(typeof ASSESSMENT_SAMPLE_TPL_B64==="undefined")throw new Error("평가계획표 샘플 틀 데이터가 로드되지 않았습니다.");
 grade=String(grade||curGradeStr());
 const gd=S.grades[grade], doc=gd.curriculumDoc, sc=S.school;
 const targetSems=semScope==="1"?["1학기"]:semScope==="2"?["2학기"]:["1학기","2학기"];

 const rawBytes=_b64ToBytes(ASSESSMENT_SAMPLE_TPL_B64);
 const zip=await unzipEntries(rawBytes);
 const secBytes=await zip.read("Contents/section0.xml");
 const xmlDocument=xmlDoc(secBytes);
 const secRoot=xmlDocument.documentElement;
 const protoP=_directChildren(secRoot,"p")[0];
 if(!protoP)throw new Error("평가계획표 샘플 틀에서 기준 표를 찾지 못했습니다.");

 // 원본 TBL[0]에서 프로토타입 행 추출: R0(제목), R1(학년도·학년), R2(헤더), R3~R5(상/중/하 3행 블록), Rlast(총 횟수)
 const protoTbl=elsByLocal(protoP,"tbl")[0];
 const protoTrs=_getTrs(protoTbl);
 const rowTitleProto=protoTrs[0].cloneNode(true);
 const rowMetaProto=protoTrs[1].cloneNode(true);
 const rowHeadProto=protoTrs[2].cloneNode(true);
 const rowTopProto=protoTrs[3].cloneNode(true);
 const rowMidProto=protoTrs[4].cloneNode(true);
 const rowBotProto=protoTrs[5].cloneNode(true);
 const rowSumProto=protoTrs[protoTrs.length-1].cloneNode(true);

 // 학기 × 교과별 평가 항목 수집
 const subjOrder=gd.subjects.filter(s=>s.name!=="창체").map(s=>s.name);
 const evals=doc.evaluations||[];
 const groups=[];
 targetSems.forEach(semLbl=>{
  const semEvals=evals.filter(e=>String(e.sem||"1학기").includes(semLbl.slice(0,1)));
  const seen=new Set();
  const orderedSubjs=[...subjOrder,...semEvals.map(e=>e.subject)].filter(sn=>{
   if(!sn||seen.has(sn))return false;seen.add(sn);return true;
  });
  orderedSubjs.forEach(sn=>{
   const list=semEvals.filter(e=>e.subject===sn);
   if(list.length)groups.push({semLbl,subject:sn,items:list});
  });
 });
 // 등록된 평가계획이 0건이어도 빈 양식 1장이 안전하게 생성되도록 처리
 if(!groups.length){
  const fallbackSubj=subjOrder[0]||"국어";
  groups.push({
   semLbl:targetSems[0],
   subject:fallbackSubj,
   items:[{
    timing:"수시",standard:"[성취기준 미등록] 7단계 수행평가 빌더에서 성취기준을 추가해 주세요.",
    unit:"-",domain:"핵심영역",element:"평가요소를 입력하세요.",
    lessonLink:typeof buildRuleLessonLink==="function"?buildRuleLessonLink(fallbackSubj,"핵심영역","","관찰평가·서술·논술형",""):"",
    levels:{very:"상 도달 기준",good:"중 도달 기준",effort:"하 도달 기준"}
   }]
  });
 }

 // 기존 문단 비우고 그룹별 표 생성 (원본 서식·테두리·폰트 100% 보존)
 _directChildren(secRoot,"p").forEach(ch=>secRoot.removeChild(ch));

 groups.forEach((grp,gIdx)=>{
  const pNode=_clonePageTablePara(protoP,gIdx===0);
  const tbl=elsByLocal(pNode,"tbl")[0];
  _getTrs(tbl).forEach(tr=>tbl.removeChild(tr));

  const subjTitle=grp.subject==="학교자율시간"
   ?"학교자율시간 교수학습 및 평가 운영계획"
   :`${grp.subject}과 교수학습 및 평가 운영계획`;

  const r0=rowTitleProto.cloneNode(true);
  _setCell(r0,0,subjTitle);
  _setRowAddr(r0,0);
  tbl.appendChild(r0);

  const r1=rowMetaProto.cloneNode(true);
  _setCell(r1,0,`${sc.year}학년도 ${grp.semLbl}`);
  _setCell(r1,6,`${grade}학년`);
  _setRowAddr(r1,1);
  tbl.appendChild(r1);

  const r2=rowHeadProto.cloneNode(true);
  _setRowAddr(r2,2);
  tbl.appendChild(r2);

  let rowIdx=3;
  let totalH=5500;
  grp.items.forEach(ev=>{
   const lv=ev.levels||{};
   const linkTxt=(ev.lessonLink&&ev.lessonLink.trim())
    ?ev.lessonLink.trim()
    :(typeof buildRuleLessonLink==="function"
      ?buildRuleLessonLink(ev.subject||grp.subject,ev.domain||"",ev.unit||"",ev.method||"",ev.standard||"")
      :`[수업 연계 과정중심평가]\n⇒(${ev.method||"관찰평가·서술·논술형"}) 정규 수업 중 수행 및 과정 중 피드백·자기평가 실시`);

   const rt=rowTopProto.cloneNode(true);
   _setCell(rt,0,ev.timing||"수시");
   _setCell(rt,1,ev.standard||"");
   _setCell(rt,2,ev.unit||"-");
   _setCell(rt,3,ev.domain||"핵심영역");
   _setCell(rt,4,ev.element||"-");
   _setCell(rt,5,linkTxt);
   _setCell(rt,7,"상");
   _setCell(rt,8,lv.very||"-");
   _setRowAddr(rt,rowIdx++);
   tbl.appendChild(rt);

   const rm=rowMidProto.cloneNode(true);
   _setCell(rm,7,"중");
   _setCell(rm,8,lv.good||"-");
   _setRowAddr(rm,rowIdx++);
   tbl.appendChild(rm);

   const rb=rowBotProto.cloneNode(true);
   _setCell(rb,7,"하");
   _setCell(rb,8,lv.effort||"-");
   _setRowAddr(rb,rowIdx++);
   tbl.appendChild(rb);

   totalH+=12500;
  });

  const rSum=rowSumProto.cloneNode(true);
  _setCell(rSum,0,`▶ ${grp.semLbl} ${grp.subject} 총 횟수: ${grp.items.length}회  (정규 수업 내 과정중심평가 · 과제형 금지 · 학업성적관리위원회 심의)`);
  _setRowAddr(rSum,rowIdx++);
  tbl.appendChild(rSum);

  tbl.setAttribute("rowCnt",String(rowIdx));
  const sz=_firstChild(tbl,"sz");
  if(sz)sz.setAttribute("height",String(totalH+1500));
  secRoot.appendChild(pNode);
 });

 _assignUniqueIds(secRoot);
 let secXmlOut=new XMLSerializer().serializeToString(xmlDocument);
 if(!secXmlOut.startsWith("<?xml"))secXmlOut='<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>'+secXmlOut;

 const enc=new TextEncoder();
 const semTag=semScope==="1"?"1학기":semScope==="2"?"2학기":"1·2학기";
 const docTitle=`${sc.year}학년도 ${grade}학년 ${semTag} 과정중심 교수학습 및 평가 운영계획`;
 const prvText=groups.map(g=>`${g.subject}과 교수학습 및 평가 운영계획 (${sc.year}학년도 ${g.semLbl} ${grade}학년 · ${g.items.length}회)`).join("\n");

 const names=[...zip.names].sort((a,b)=>(a==="mimetype"?-1:0)-(b==="mimetype"?-1:0));
 const outEntries=[];
 for(const name of names){
  let data;
  if(name==="Contents/section0.xml")data=enc.encode(secXmlOut);
  else if(name==="Preview/PrvText.txt")data=enc.encode(prvText);
  else if(name==="Contents/content.hpf"){
   let hpf=new TextDecoder("utf-8").decode(await zip.read(name));
   hpf=hpf.replace(/<opf:title>[^<]*<\/opf:title>/,`<opf:title>${xmlEsc(docTitle)}</opf:title>`);
   data=enc.encode(hpf);
  }else data=await zip.read(name);
  outEntries.push({name,data,store:name==="mimetype"});
 }
 return buildZipArchive(outEntries,"application/hwp+zip");
}

/* ---------- 2. 진도표(샘플).hwpx 원본 틀 채우기 엔진 ---------- */
async function buildProgressHwpxFromTemplate(cls,semScope="both",subjectFilter=""){
 if(typeof PROGRESS_SAMPLE_TPL_B64==="undefined")throw new Error("진도표 샘플 틀 데이터가 로드되지 않았습니다.");
 cls=cls||curClass();
 const gd=S.grades[String(cls.grade)], sc=S.school;
 const targetSems=semScope==="1"?[1]:semScope==="2"?[2]:[1,2];

 const rawBytes=_b64ToBytes(PROGRESS_SAMPLE_TPL_B64);
 const zip=await unzipEntries(rawBytes);
 const secBytes=await zip.read("Contents/section0.xml");
 const xmlDocument=xmlDoc(secBytes);
 const secRoot=xmlDocument.documentElement;
 const protoP=_directChildren(secRoot,"p")[0];
 if(!protoP)throw new Error("진도표 샘플 틀에서 기준 표를 찾지 못했습니다.");

 const protoTbl=elsByLocal(protoP,"tbl")[0];
 const protoTrs=_getTrs(protoTbl);
 const rowTitleProto=protoTrs[0].cloneNode(true);
 const rowMetaProto=protoTrs[1].cloneNode(true);
 const rowHeadProto=protoTrs[2].cloneNode(true);
 // R3에서 7개 셀(c0,c1,c2,c3[2x1],c5,c6,c7) 프로토타입 추출 후 모든 rowSpan=1로 정규화
 const rowDataProto=protoTrs[3].cloneNode(true);
 _getTcs(rowDataProto).forEach(tc=>{
  const sp=_firstChild(tc,"cellSpan");
  if(sp)sp.setAttribute("rowSpan","1");
  const csz=_firstChild(tc,"cellSz");
  if(csz)csz.setAttribute("height","2200");
 });
 const rowSumProto=protoTrs[protoTrs.length-1].cloneNode(true);

 // 학기별 주차 계산 헬퍼
 const weekNumOf=(sem,iso)=>{
  if(!iso)return "";
  const [st]=semRange(sem);
  if(!st)return "";
  const stDow=dowOf(st);
  const monOff=stDow===0?-6:1-stDow;
  const firstMon=addDaysStr(st,monOff);
  const d1=parseDateStr(firstMon), d2=parseDateStr(iso);
  if(!d1||!d2)return "";
  const diff=Math.floor((Date.UTC(d2.y,d2.m-1,d2.d)-Date.UTC(d1.y,d1.m-1,d1.d))/86400000);
  return String(Math.max(1,Math.floor(diff/7)+1));
 };
 const fmtShortDate=iso=>{
  if(!iso)return "";
  const p=parseDateStr(iso);
  if(!p)return iso;
  const dow=dowOf(iso);
  return `${p.m}.${p.d}(${DAYS[dow-1]||""})`;
 };

 // 대상 (학기, 과목) 목록 생성
 const tables=[];
 targetSems.forEach(sem=>{
  const cs=curClassSem(cls,sem);
  const ann=getAnnualData(cls,sem);
  // 과목별 수업 날짜 목록 매핑
  const dateMap={};
  ann.lessons.forEach(l=>{
   l.cells.forEach((sn,pi)=>{
    if(!sn)return;
    if(!dateMap[sn])dateMap[sn]=[];
    const meta=(l.cellMeta&&l.cellMeta[pi])||{};
    dateMap[sn].push({date:l.date,event:meta.kind==="event"?(meta.note||l.event||"행사"):""});
   });
  });

  const targetSubjs=subjectFilter
   ?gd.subjects.filter(s=>s.name===subjectFilter)
   :gd.subjects;

  targetSubjs.forEach(s=>{
   const items=(cs.progress||[]).filter(p=>!p.excess&&p.subject===s.name).sort((a,b)=>a.seq-b.seq);
   if(!items.length&&!subjectFilter)return;
   // 단원별 총 차시 계산 (1/4, 2/4 ... 형식)
   const unitTotals={};
   items.forEach(p=>{const u=p.unit||"핵심 학습";unitTotals[u]=(unitTotals[u]||0)+1;});
   const unitSeen={};
   const dList=dateMap[s.name]||[];

   const rows=items.map((p,idx)=>{
    const u=p.unit||"핵심 학습";
    unitSeen[u]=(unitSeen[u]||0)+1;
    const slot=dList[idx]||null;
    const iso=slot?slot.date:"";
    const wk=weekNumOf(sem,iso);
    const sDom=p.safetyId?SAFETY_7_DOMAINS.find(d=>d.id===p.safetyId):null;
    const remarks=[
     sDom?`[안전:${sDom.name}]`:"",
     ...(p.tags||[]).map(t=>`◈${t}`),
     slot&&slot.event?`◈${slot.event}`:"",
     p.memo||""
    ].filter(Boolean).join(" ");
    return {
     wk,
     dateTxt:fmtShortDate(iso),
     unit:u,
     title:p.title||"",
     chasi:`${unitSeen[u]}/${unitTotals[u]}`,
     pages:p.pages||"",
     remark:remarks
    };
   });
   tables.push({sem,subject:s.name,publisher:s.publisher||"",rows});
  });
 });

 if(!tables.length){
  tables.push({sem:targetSems[0],subject:subjectFilter||(gd.subjects[0]&&gd.subjects[0].name)||"국어",publisher:"",rows:[]});
 }

 _directChildren(secRoot,"p").forEach(ch=>secRoot.removeChild(ch));

 tables.forEach((tb,tIdx)=>{
  const pNode=_clonePageTablePara(protoP,tIdx===0);
  const tbl=elsByLocal(pNode,"tbl")[0];
  _getTrs(tbl).forEach(tr=>tbl.removeChild(tr));

  const r0=rowTitleProto.cloneNode(true);
  _setCell(r0,0,`${tb.subject} 교육과정 연간지도계획`);
  _setRowAddr(r0,0);
  tbl.appendChild(r0);

  const r1=rowMetaProto.cloneNode(true);
  _setCell(r1,0,`${sc.year}학년도 ${tb.sem}학기`);
  _setCell(r1,4,`${cls.grade}학년 ${cls.classNo}반`);
  _setRowAddr(r1,1);
  tbl.appendChild(r1);

  const r2=rowHeadProto.cloneNode(true);
  _setRowAddr(r2,2);
  tbl.appendChild(r2);

  const dataRows=tb.rows.length?tb.rows:[{wk:"-",dateTxt:"-",unit:"-",title:"등록된 차시가 없습니다.",chasi:"-",pages:"",remark:""}];
  const wkKeys=[], unitKeys=[];
  dataRows.forEach((row,ri)=>{
   const tr=rowDataProto.cloneNode(true);
   _setCell(tr,0,row.wk);
   _setCell(tr,1,row.dateTxt);
   _setCell(tr,2,row.unit);
   _setCell(tr,3,row.title);
   _setCell(tr,5,row.chasi);
   _setCell(tr,6,row.pages);
   _setCell(tr,7,row.remark);
   _setRowAddr(tr,3+ri);
   tbl.appendChild(tr);
   wkKeys.push(row.wk?`w:${row.wk}`:`u:${ri}`);
   unitKeys.push(row.unit?`u:${row.unit}`:`x:${ri}`);
  });

  // 원본 진도표(샘플)처럼 같은 주(col 0), 같은 단원명(col 2) 연속 행을 깔끔하게 병합!
  _mergeByGroupKey(tbl,3,3+dataRows.length,0,wkKeys);
  _mergeByGroupKey(tbl,3,3+dataRows.length,2,unitKeys);

  const rSum=rowSumProto.cloneNode(true);
  _setCell(rSum,0,`▶ ${tb.sem}학기 총 시수: ${tb.rows.length} 시간${tb.publisher?`   (출판사: ${tb.publisher})`:""}`);
  _setRowAddr(rSum,3+dataRows.length);
  tbl.appendChild(rSum);

  const totalRows=3+dataRows.length+1;
  tbl.setAttribute("rowCnt",String(totalRows));
  const sz=_firstChild(tbl,"sz");
  if(sz)sz.setAttribute("height",String(5800+dataRows.length*2200+1400));
  secRoot.appendChild(pNode);
 });

 _assignUniqueIds(secRoot);
 let secXmlOut=new XMLSerializer().serializeToString(xmlDocument);
 if(!secXmlOut.startsWith("<?xml"))secXmlOut='<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>'+secXmlOut;

 const enc=new TextEncoder();
 const semTag=semScope==="1"?"1학기":semScope==="2"?"2학기":"1·2학기";
 const subjTag=subjectFilter||"전과목";
 const docTitle=`${sc.year}학년도 ${cls.grade}학년 ${cls.classNo}반 ${semTag} ${subjTag} 진도표`;
 const prvText=tables.map(t=>`${t.subject} 교육과정 연간지도계획 (${sc.year}학년도 ${t.sem}학기 ${cls.grade}학년 ${cls.classNo}반 · ${t.rows.length}시간)`).join("\n");

 const names=[...zip.names].sort((a,b)=>(a==="mimetype"?-1:0)-(b==="mimetype"?-1:0));
 const outEntries=[];
 for(const name of names){
  let data;
  if(name==="Contents/section0.xml")data=enc.encode(secXmlOut);
  else if(name==="Preview/PrvText.txt")data=enc.encode(prvText);
  else if(name==="Contents/content.hpf"){
   let hpf=new TextDecoder("utf-8").decode(await zip.read(name));
   hpf=hpf.replace(/<opf:title>[^<]*<\/opf:title>/,`<opf:title>${xmlEsc(docTitle)}</opf:title>`);
   data=enc.encode(hpf);
  }else data=await zip.read(name);
  outEntries.push({name,data,store:name==="mimetype"});
 }
 return buildZipArchive(outEntries,"application/hwp+zip");
}

