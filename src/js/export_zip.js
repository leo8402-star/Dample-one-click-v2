/* ---------- 순수 JS ZIP · HWPX · XLSX(OOXML) 바이너리 패키저 ---------- */
function xmlEsc(s){
 return String(s==null?"":s)
  .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
  .replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}

const CRC_TABLE=(()=>{
 const t=new Uint32Array(256);
 for(let n=0;n<256;n++){
  let c=n;
  for(let k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);
  t[n]=c>>>0;
 }
 return t;
})();

function calcCrc32(bytes){
 let c=0xFFFFFFFF;
 for(let i=0;i<bytes.length;i++)c=CRC_TABLE[(c^bytes[i])&0xFF]^(c>>>8);
 return (c^0xFFFFFFFF)>>>0;
}

async function compressRawDeflate(bytes){
 if(typeof CompressionStream==="undefined")return null;
 try{
  const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
 }catch(e){return null;}
}

/* entries: [{name:string, data:Uint8Array, store?:boolean}] */
async function buildZipArchive(entries,mimeType){
 const enc=new TextEncoder();
 const chunks=[], central=[];
 let offset=0;
 const now=new Date();
 const dosTime=((now.getHours()&31)<<11)|((now.getMinutes()&63)<<5)|((now.getSeconds()>>1)&31);
 const dosDate=(((Math.max(1980,now.getFullYear())-1980)&127)<<9)|(((now.getMonth()+1)&15)<<5)|(now.getDate()&31);

 for(const item of entries){
  const nameBytes=enc.encode(item.name);
  let method=0, payload=item.data;
  if(!item.store){
   const compressed=await compressRawDeflate(item.data);
   if(compressed&&compressed.length<item.data.length){method=8;payload=compressed;}
  }
  const crc=calcCrc32(item.data);

  const lfh=new DataView(new ArrayBuffer(30));
  lfh.setUint32(0,0x04034b50,true);
  lfh.setUint16(4,20,true);
  lfh.setUint16(6,0x0800,true);
  lfh.setUint16(8,method,true);
  lfh.setUint16(10,dosTime,true);
  lfh.setUint16(12,dosDate,true);
  lfh.setUint32(14,crc,true);
  lfh.setUint32(18,payload.length,true);
  lfh.setUint32(22,item.data.length,true);
  lfh.setUint16(26,nameBytes.length,true);
  lfh.setUint16(28,0,true);
  chunks.push(new Uint8Array(lfh.buffer),nameBytes,payload);

  const cdh=new DataView(new ArrayBuffer(46));
  cdh.setUint32(0,0x02014b50,true);
  cdh.setUint16(4,20,true);
  cdh.setUint16(6,20,true);
  cdh.setUint16(8,0x0800,true);
  cdh.setUint16(10,method,true);
  cdh.setUint16(12,dosTime,true);
  cdh.setUint16(14,dosDate,true);
  cdh.setUint32(16,crc,true);
  cdh.setUint32(20,payload.length,true);
  cdh.setUint32(24,item.data.length,true);
  cdh.setUint16(28,nameBytes.length,true);
  cdh.setUint32(42,offset,true);
  central.push(new Uint8Array(cdh.buffer),nameBytes);

  offset+=30+nameBytes.length+payload.length;
 }

 const centralBytes=central.reduce((a,c)=>a+c.length,0);
 const eocd=new DataView(new ArrayBuffer(22));
 eocd.setUint32(0,0x06054b50,true);
 eocd.setUint16(8,entries.length,true);
 eocd.setUint16(10,entries.length,true);
 eocd.setUint32(12,centralBytes,true);
 eocd.setUint32(16,offset,true);

 return new Blob([...chunks,...central,new Uint8Array(eocd.buffer)],{type:mimeType||"application/zip"});
}

/* ---------- 1. 진짜 엑셀(.xlsx) 다중 시트 생성기 ---------- */
function colLetter(n){
 let s="", x=n+1;
 while(x>0){const r=(x-1)%26;s=String.fromCharCode(65+r)+s;x=Math.floor((x-1)/26);}
 return s;
}

function sanitizeSheetName(name,used){
 let s=String(name||"시트").replace(/[\\/?*\[\]:]/g," ").trim().slice(0,28)||"시트";
 let cand=s, i=2;
 while(used.has(cand)){cand=s.slice(0,25)+"_"+(i++);}
 used.add(cand);
 return cand;
}

function buildXlsxSheetXml(rows){
 // 열 너비 추정
 const maxCols=rows.reduce((m,r)=>Math.max(m,r.cells.length),1);
 const colWidths=Array(maxCols).fill(10);
 rows.forEach(r=>{
  r.cells.forEach((v,ci)=>{
   const len=String(v??"").split("\n").reduce((a,l)=>Math.max(a,l.length),0);
   colWidths[ci]=Math.min(46,Math.max(colWidths[ci],Math.round(len*1.55+4)));
  });
 });
 const colsXml="<cols>"+colWidths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")+"</cols>";

 const rowsXml=rows.map((r,ri)=>{
  const styleBase=r.kind==="title"?3:r.kind==="header"?1:r.kind==="sum"?4:2;
  const cellsXml=r.cells.map((raw,ci)=>{
   const ref=colLetter(ci)+(ri+1);
   const isNum=(typeof raw==="number"&&Number.isFinite(raw));
   if(isNum){
    return `<c r="${ref}" s="${styleBase}"><v>${raw}</v></c>`;
   }
   const str=String(raw??"");
   const sId=(r.kind==="data"&&ci>=1&&str.length>16)?5:styleBase;
   return `<c r="${ref}" t="inlineStr" s="${sId}"><is><t xml:space="preserve">${xmlEsc(str)}</t></is></c>`;
  }).join("");
  const ht=r.kind==="title"?26:r.kind==="header"?22:19;
  return `<row r="${ri+1}" ht="${ht}" customHeight="1">${cellsXml}</row>`;
 }).join("");

 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  +colsXml+`<sheetData>${rowsXml}</sheetData></worksheet>`;
}

/* sheets: [{name:string, rows:[{kind:"title"|"header"|"data"|"sum", cells:[]}]}] */
async function buildXlsxBlob(sheets){
 const enc=new TextEncoder();
 const usedNames=new Set();
 const normSheets=(sheets||[]).map((sh,i)=>({
  idx:i+1,
  name:sanitizeSheetName(sh.name,usedNames),
  rows:sh.rows&&sh.rows.length?sh.rows:[{kind:"data",cells:["내용 없음"]}]
 }));

 const contentTypes='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
  +'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
  +'<Default Extension="xml" ContentType="application/xml"/>'
  +'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
  +'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
  +normSheets.map(s=>`<Override PartName="/xl/worksheets/sheet${s.idx}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")
  +'</Types>';

 const rootRels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
  +'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
  +'</Relationships>';

 const workbook='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
  +'<sheets>'
  +normSheets.map(s=>`<sheet name="${xmlEsc(s.name)}" sheetId="${s.idx}" r:id="rId${s.idx}"/>`).join("")
  +'</sheets></workbook>';

 const wbRels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
  +normSheets.map(s=>`<Relationship Id="rId${s.idx}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${s.idx}.xml"/>`).join("")
  +`<Relationship Id="rId${normSheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
  +'</Relationships>';

 // styles: 0=default, 1=header(bold+fill+border+center), 2=data(border+center), 3=title(bold 13pt), 4=sum(bold+warmfill+border), 5=data-left(border+left+wrap)
 const styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  +'<fonts count="3">'
  +'<font><sz val="10"/><name val="맑은 고딕"/></font>'
  +'<font><b/><sz val="10"/><name val="맑은 고딕"/></font>'
  +'<font><b/><sz val="13"/><color rgb="FF1A2944"/><name val="맑은 고딕"/></font>'
  +'</fonts>'
  +'<fills count="4">'
  +'<fill><patternFill patternType="none"/></fill>'
  +'<fill><patternFill patternType="gray125"/></fill>'
  +'<fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF7"/></patternFill></fill>'
  +'<fill><patternFill patternType="solid"><fgColor rgb="FFF4EDE0"/></patternFill></fill>'
  +'</fills>'
  +'<borders count="2">'
  +'<border><left/><right/><top/><bottom/><diagonal/></border>'
  +'<border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right>'
  +'<top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border>'
  +'</borders>'
  +'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  +'<cellXfs count="6">'
  +'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  +'<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
  +'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
  +'<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
  +'<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
  +'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>'
  +'</cellXfs></styleSheet>';

 const files=[
  {name:"[Content_Types].xml",data:enc.encode(contentTypes)},
  {name:"_rels/.rels",data:enc.encode(rootRels)},
  {name:"xl/workbook.xml",data:enc.encode(workbook)},
  {name:"xl/_rels/workbook.xml.rels",data:enc.encode(wbRels)},
  {name:"xl/styles.xml",data:enc.encode(styles)}
 ];
 normSheets.forEach(s=>{
  files.push({name:`xl/worksheets/sheet${s.idx}.xml`,data:enc.encode(buildXlsxSheetXml(s.rows))});
 });
 return buildZipArchive(files,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

/* ---------- 2. 고도화된 HWPX 생성기 (rowSpan/colSpan 2D 격자 정확 처리) ---------- */
const HWPX_NS_DECL='xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" '
 +'xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" '
 +'xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" '
 +'xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" '
 +'xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" '
 +'xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" '
 +'xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" '
 +'xmlns:opf="http://www.idpf.org/2007/opf/" '
 +'xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"';

function makeHwpxHeaderXml(){
 const langs=["HANGUL","LATIN","HANJA","JAPANESE","OTHER","SYMBOL","USER"];
 // 참조 문서(경운초 학년교육과정 HWPX)와 동일한 폰트 매핑: 0=굴림, 1=맑은 고딕, 2=HY울릉도M, 3=함초롬돋움
 const fontList=[
  '<hh:font id="0" face="굴림" type="TTF" isEmbedded="0"/>',
  '<hh:font id="1" face="맑은 고딕" type="TTF" isEmbedded="0"/>',
  '<hh:font id="2" face="HY울릉도M" type="TTF" isEmbedded="0"/>',
  '<hh:font id="3" face="함초롬돋움" type="TTF" isEmbedded="0"/>'
 ].join("");
 const fonts=langs.map(l=>`<hh:fontface lang="${l}" fontCnt="4">${fontList}</hh:fontface>`).join("");
 const bf=(id,border,bg,opts={})=>{
  const lw=opts.lw||"0.12 mm", rw=opts.rw||"0.12 mm", tw=opts.tw||"0.12 mm", bw=opts.bw||"0.12 mm";
  const lt=opts.lt||(border?"SOLID":"NONE"), rt=opts.rt||(border?"SOLID":"NONE"), tt=opts.tt||(border?"SOLID":"NONE"), bt=opts.bt||(border?"SOLID":"NONE");
  const col=opts.color||"#222222";
  const fill=bg==="none"?"":`<hc:fillBrush><hc:winBrush faceColor="${bg}" hatchColor="#999999" alpha="0"/></hc:fillBrush>`;
  return `<hh:borderFill id="${id}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">`
   +`<hh:leftBorder type="${lt}" width="${lw}" color="${col}"/>`
   +`<hh:rightBorder type="${rt}" width="${rw}" color="${col}"/>`
   +`<hh:topBorder type="${tt}" width="${tw}" color="${col}"/>`
   +`<hh:bottomBorder type="${bt}" width="${bw}" color="${col}"/>`
   +fill+`</hh:borderFill>`;
 };
 const cp=(id,h,bold,fontId=1,color="#000000")=>
  `<hh:charPr id="${id}" height="${h}" textColor="${color}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="1">${bold?"<hh:bold/>":""}`
  +`<hh:fontRef hangul="${fontId}" latin="${fontId}" hanja="${fontId}" japanese="${fontId}" other="${fontId}" symbol="${fontId}" user="${fontId}"/>`
  +'<hh:ratio hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>'
  +'<hh:spacing hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>'
  +'<hh:relSz hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>'
  +'<hh:offset hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/></hh:charPr>';
 const pp=(id,align,ls,spPrev=0,spNext=0)=>
  `<hh:paraPr id="${id}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0">`
  +`<hh:align horizontal="${align}" vertical="BASELINE"/>`
  +'<hh:heading type="NONE" idRef="0" level="0"/>'
  +'<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="BREAK_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>'
  +`<hh:margin><hc:intent value="0" unit="HWPUNIT"/><hc:left value="0" unit="HWPUNIT"/><hc:right value="0" unit="HWPUNIT"/><hc:prev value="${spPrev}" unit="HWPUNIT"/><hc:next value="${spNext}" unit="HWPUNIT"/></hh:margin>`
  +`<hh:lineSpacing type="PERCENT" value="${ls}" unit="HWPUNIT"/>`
  +'<hh:border borderFillIDRef="1" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>';

 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +`<hh:head ${HWPX_NS_DECL} version="1.2" secCnt="1">`
  +'<hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/>'
  +'<hh:refList>'
  +`<hh:fontfaces itemCnt="7">${fonts}</hh:fontfaces>`
  +'<hh:borderFills itemCnt="20">'
  +bf(1,false,"none")                                                                        // 1: 투명
  +bf(2,true,"none")                                                                         // 2: 일반 표 셀
  +bf(3,true,"#E9EFF8",{tw:"0.4 mm",bw:"0.4 mm",bt:"DOUBLE_SLIM"})                           // 3: 표 헤더 (이중 밑줄)
  +bf(4,true,"#F5EFE3",{tw:"0.25 mm",bw:"0.4 mm"})                                           // 4: 합계 행
  +bf(5,true,"#FFF4E5",{lw:"0.4 mm",rw:"0.4 mm",tw:"0.4 mm",bw:"0.4 mm"})                    // 5: 슬로건 박스 (연살구)
  +bf(6,true,"#EEF3FA")                                                                      // 6: 좌측 음영 셀 (연하늘)
  +bf(7,true,"#D9D9D9",{lw:"0.4 mm",rw:"0.4 mm",tw:"0.4 mm",bw:"0.4 mm",color:"#666666"})    // 7: 차 례 회색 박스
  +bf(8,true,"#FFFFFF",{lw:"0.3 mm",rw:"0.3 mm",tw:"0.3 mm",bw:"0.3 mm"})                    // 8: 학년 특색 흰 박스
  +bf(9,true,"#EAF1FB",{lt:"DOT",rt:"DOT",tt:"DOT",bt:"DOT",lw:"0.4 mm",rw:"0.4 mm",tw:"0.4 mm",bw:"0.4 mm",color:"#2B4C7E"}) // 9: 교과 점선 배너
  +bf(10,true,"#8CC63F",{lw:"0.25 mm",rw:"0.25 mm",tw:"0.25 mm",bw:"0.25 mm",color:"#6FA332"})// 10: 표지 연도 초록 배지
  +bf(11,false,"#4BA3D9")                                                                    // 11: 표지 컬러바(파랑)
  +bf(12,false,"#B03080")                                                                    // 12: 표지 컬러바(자주)
  +bf(13,false,"#B8B848")                                                                    // 13: 표지 컬러바(올리브)
  +bf(14,true,"#EBF5E6")                                                                     // 14: Ⅰ-2 파스텔 연두
  +bf(15,true,"#E6F0FA")                                                                     // 15: Ⅰ-2 파스텔 하늘
  +bf(16,true,"#FDF1E3")                                                                     // 16: Ⅰ-2 파스텔 주황
  +bf(17,true,"#FCE8EC")                                                                     // 17: Ⅰ-2 파스텔 분홍
  +bf(18,true,"#DCEBFF",{lw:"0.25 mm",rw:"0.25 mm",tw:"0.25 mm",bw:"0.25 mm",color:"#4A76B8"})// 18: Ⅰ-2 비전/학습자상 하늘박스
  +bf(19,true,"#E2E4E8")                                                                     // 19: Ⅰ-2 좌측 회색 라벨
  +bf(20,false,"none")                                                                       // 20: 테두리 없는 배치용 셀
  +'</hh:borderFills>'
  +'<hh:charProperties itemCnt="18">'
  +cp(0,1000,false,1,"#000000")   // 0: 본문 10pt 맑은고딕
  +cp(1,3000,true,2,"#000000")    // 1: 표지 대제목 30pt HY울릉도M
  +cp(2,1800,true,2,"#000000")    // 2: 장 제목(Ⅰ~Ⅴ) 18pt HY울릉도M
  +cp(3,1500,true,2,"#000000")    // 3: 절 제목(1. 2. 3.) 15pt HY울릉도M
  +cp(4,1200,true,2,"#000000")    // 4: 소제목(가. 나. ▣ ◐) 12pt HY울릉도M
  +cp(5,900,true,1,"#000000")     // 5: 표 헤더 9pt 맑은고딕 굵게
  +cp(6,850,false,0,"#000000")    // 6: 표 본문 8.5pt 굴림
  +cp(7,750,false,0,"#000000")    // 7: 조밀 표 본문 7.5pt 굴림
  +cp(8,750,true,1,"#000000")     // 8: 조밀 표 헤더 7.5pt 맑은고딕 굵게
  +cp(9,1500,true,2,"#1A365D")    // 9: 표지 부제·슬로건 15pt HY울릉도M 남색
  +cp(10,1150,true,1,"#000000")   // 10: 슬로건 박스·목차 대항목 11.5pt 맑은고딕 굵게
  +cp(11,1100,true,1,"#FFFFFF")   // 11: 흰색 굵은 글씨 (초록 배지)
  +cp(12,1800,true,2,"#1A2944")   // 12: 표지 학교명 18pt HY울릉도M
  +cp(13,900,true,1,"#1A365D")    // 13: 표 본문 강조(파랑) 9pt 맑은고딕 굵게
  +cp(14,1450,true,2,"#1A2944")   // 14: 한 장 주간학습안내 제목 14.5pt HY울릉도M
  +cp(15,980,true,1,"#1A2944")    // 15: 한 장 소제목 9.8pt 맑은고딕 굵게
  +cp(16,820,false,1,"#222222")   // 16: 한 장 본문·안내 8.2pt 맑은고딕
  +cp(17,780,false,1,"#111111")   // 17: 한 장 표 본문 7.8pt 맑은고딕
  +'</hh:charProperties>'
  +'<hh:tabProperties itemCnt="1"><hh:tabPr id="0" autoTabLeft="0" autoTabRight="0"/></hh:tabProperties>'
  +'<hh:paraProperties itemCnt="14">'
  +pp(0,"JUSTIFY",155,0,220)      // 0: 일반 본문
  +pp(1,"CENTER",155,400,400)     // 1: 가운데 제목 (Ⅰ~Ⅴ장, 표지)
  +pp(2,"LEFT",150,550,280)       // 2: 왼쪽 절 제목 (1. 2. 3.)
  +pp(3,"CENTER",135,40,40)       // 3: 표 셀 가운데
  +pp(4,"LEFT",138,40,40)         // 4: 표 셀 왼쪽
  +pp(5,"LEFT",145,280,160)       // 5: 소제목(가. 나. ▣)
  +pp(6,"CENTER",140,240,200)     // 6: 소제목 가운데(◐...◑)
  +pp(7,"RIGHT",135,40,40)        // 7: 오른쪽 정렬
  +pp(8,"CENTER",115,0,60)        // 8: 한 장 제목
  +pp(9,"CENTER",115,0,120)       // 9: 한 장 메타 줄
  +pp(10,"LEFT",115,150,70)       // 10: 한 장 소제목
  +pp(11,"CENTER",114,12,12)      // 11: 한 장 표 셀 가운데
  +pp(12,"LEFT",114,12,12)        // 12: 한 장 표 셀 왼쪽
  +pp(13,"LEFT",125,20,20)        // 13: 한 장 안내 박스
  +'</hh:paraProperties>'
  +'<hh:styles itemCnt="1"><hh:style id="0" type="PARA" name="바탕글" engName="Normal" paraPrIDRef="0" charPrIDRef="0" nextStyleIDRef="0" langID="1042" lockForm="0"/></hh:styles>'
  +'</hh:refList></hh:head>';
}

function parseHtmlToBlocks(html){
 const doc=new DOMParser().parseFromString(html,"text/html");
 const blocks=[];
 const getText=el=>{
  const c=el.cloneNode(true);
  c.querySelectorAll("br").forEach(br=>br.replaceWith("\n"));
  return c.textContent.replace(/[ \t]+/g," ").split("\n").map(x=>x.trim()).filter((x,i,a)=>x||a.length===1).join("\n").trim();
 };
 const walk=node=>{
  [...node.children].forEach(el=>{
   const tag=el.tagName.toLowerCase();
   const pb=el.classList.contains("page-break");
   if(tag==="div"&&pb&&!el.children.length&&!el.textContent.trim()){
    blocks.push({type:"pagebreak"});
    return;
   }
   if(tag==="div"&&(el.classList.contains("slogan-box")||el.classList.contains("feature-box")||el.classList.contains("toc-banner"))){
    const bg=el.classList.contains("toc-banner")?"toc":el.classList.contains("feature-box")?"feature":"slogan";
    blocks.push({type:"box",text:getText(el),bg,pageBreak:pb});
    return;
   }
   if(tag==="div"&&el.classList.contains("subj-banner")){
    blocks.push({type:"subjbanner",name:el.dataset.subjName||getText(el),band:el.dataset.subjBand||"",pageBreak:pb});
    return;
   }
   if(tag==="div"&&el.classList.contains("spacer")){
    blocks.push({type:"spacer",lines:Math.max(1,+el.dataset.lines||1),pageBreak:pb});
    return;
   }
   if(tag==="h1"||tag==="h2"||tag==="h3"||tag==="h4"){
    blocks.push({type:tag,text:getText(el),pageBreak:pb,center:el.classList.contains("center")||(el.getAttribute("style")||"").includes("center")});
   }else if(tag==="p"){
    const t=getText(el);
    if(t)blocks.push({
     type:"p",text:t,
     center:el.classList.contains("center")||(el.getAttribute("style")||"").includes("center"),
     right:el.classList.contains("right")||(el.getAttribute("style")||"").includes("right"),
     bold:el.classList.contains("bold"),
     sub:el.classList.contains("cover-sub"),
     school:el.classList.contains("cover-school"),
     pageBreak:pb
    });
   }else if(tag==="ul"||tag==="ol"){
    [...el.children].forEach(li=>blocks.push({type:"p",text:"· "+getText(li)}));
   }else if(tag==="table"){
    const compact=el.classList.contains("compact");
    const borderless=el.classList.contains("borderless");
    const rawCols=(el.getAttribute("data-cols")||"").split(",").map(x=>parseFloat(x.trim())).filter(n=>Number.isFinite(n)&&n>0);
    const rows=[...el.querySelectorAll("tr")].map(tr=>({
     isSum:tr.classList.contains("sum-row"),
     cells:[...tr.children].filter(c=>c.tagName==="TH"||c.tagName==="TD").map(c=>({
      text:getText(c),
      header:c.tagName==="TH",
      shade:c.classList.contains("shade"),
      bf:+(c.getAttribute("data-bf")||0),
      cp:+(c.getAttribute("data-cp")||0),
      colspan:Math.max(1,+c.getAttribute("colspan")||1),
      rowspan:Math.max(1,+c.getAttribute("rowspan")||1),
      left:c.classList.contains("left")||(c.getAttribute("style")||"").includes("left"),
      right:c.classList.contains("right")||(c.getAttribute("style")||"").includes("right")
     }))
    })).filter(r=>r.cells.length);
    if(rows.length)blocks.push({type:"table",rows,compact,borderless,cols:rawCols,pageBreak:pb});
   }else if(el.children.length){
    if(pb)blocks.push({type:"pagebreak"});
    walk(el);
   }
  });
 };
 walk(doc.body);
 return blocks;
}

let hwpxPid=0;
// 핵심: <hp:linesegarray>를 넣지 않아 한컴 한글이 실제 폰트·셀 폭에 맞춰 겹침 없이 자동 줄바꿈!
// 그리고 \n마다 별도의 <hp:p>를 생성해 단락 분리·목록 정렬이 깨지지 않게 함.
function makeHwpxParas(text,cpId,ppId,pageBreak){
 const lines=String(text==null?"":text).split("\n");
 if(!lines.length)lines.push("");
 return lines.map((line,i)=>{
  const pb=(i===0&&pageBreak)?1:0;
  return `<hp:p id="${++hwpxPid}" paraPrIDRef="${ppId}" styleIDRef="0" pageBreak="${pb}" columnBreak="0" merged="0">`
   +`<hp:run charPrIDRef="${cpId}">${line?`<hp:t>${xmlEsc(line)}</hp:t>`:"<hp:t/>"}</hp:run></hp:p>`;
 }).join("");
}

function makeHwpxBox(text,bg,contentWidth,tblId,pageBreak,onePage){
 const bfId=bg==="toc"?7:bg==="feature"?8:5;
 const cpId=onePage?16:(bg==="toc"?2:bg==="feature"?0:10);
 const ppId=onePage?13:(bg==="feature"?4:3);
 const padLR=onePage?180:(bg==="toc"?240:320);
 const padTB=onePage?120:(bg==="toc"?200:180);
 const boxH=onePage?1400:1800;
 const outTop=onePage?30:120, outBot=onePage?40:180;
 const w=bg==="toc"?Math.round(contentWidth*0.36):contentWidth;
 const cell=`<hp:tc name="" header="0" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${bfId}">`
  +'<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">'
  +makeHwpxParas(text,cpId,ppId,false)
  +'</hp:subList><hp:cellAddr colAddr="0" rowAddr="0"/><hp:cellSpan colSpan="1" rowSpan="1"/>'
  +`<hp:cellSz width="${w}" height="${boxH}"/><hp:cellMargin left="${padLR}" right="${padLR}" top="${padTB}" bottom="${padTB}"/></hp:tc>`;
 return `<hp:p id="${++hwpxPid}" paraPrIDRef="${onePage?9:1}" styleIDRef="0" pageBreak="${pageBreak?1:0}" columnBreak="0" merged="0"><hp:run charPrIDRef="0">`
  +`<hp:tbl id="${tblId}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="0" rowCnt="1" colCnt="1" cellSpacing="0" borderFillIDRef="${bfId}" noAdjust="0">`
  +`<hp:sz width="${w}" widthRelTo="ABSOLUTE" height="${boxH}" heightRelTo="ABSOLUTE" protect="0"/>`
  +'<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="CENTER" vertOffset="0" horzOffset="0"/>'
  +`<hp:outMargin left="0" right="0" top="${outTop}" bottom="${outBot}"/><hp:inMargin left="${padLR}" right="${padLR}" top="${padTB}" bottom="${padTB}"/>`
  +`<hp:tr>${cell}</hp:tr></hp:tbl><hp:t/></hp:run></hp:p>`;
}

function makeHwpxSubjectBanner(name,band,contentWidth,tblId,pageBreak){
 const w0=Math.round(contentWidth*0.30);
 const w1=contentWidth-w0;
 const c0=`<hp:tc name="" header="0" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="9">`
  +'<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">'
  +makeHwpxParas(name,4,3,false)
  +'</hp:subList><hp:cellAddr colAddr="0" rowAddr="0"/><hp:cellSpan colSpan="1" rowSpan="1"/>'
  +`<hp:cellSz width="${w0}" height="1700"/><hp:cellMargin left="200" right="200" top="120" bottom="120"/></hp:tc>`;
 const c1=`<hp:tc name="" header="0" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="20">`
  +'<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="BOTTOM" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">'
  +makeHwpxParas(band,10,7,false)
  +'</hp:subList><hp:cellAddr colAddr="1" rowAddr="0"/><hp:cellSpan colSpan="1" rowSpan="1"/>'
  +`<hp:cellSz width="${w1}" height="1700"/><hp:cellMargin left="140" right="100" top="100" bottom="80"/></hp:tc>`;
 return `<hp:p id="${++hwpxPid}" paraPrIDRef="0" styleIDRef="0" pageBreak="${pageBreak?1:0}" columnBreak="0" merged="0"><hp:run charPrIDRef="0">`
  +`<hp:tbl id="${tblId}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="0" rowCnt="1" colCnt="2" cellSpacing="0" borderFillIDRef="20" noAdjust="0">`
  +`<hp:sz width="${contentWidth}" widthRelTo="ABSOLUTE" height="1700" heightRelTo="ABSOLUTE" protect="0"/>`
  +'<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>'
  +'<hp:outMargin left="0" right="0" top="140" bottom="80"/><hp:inMargin left="120" right="120" top="80" bottom="80"/>'
  +`<hp:tr>${c0}${c1}</hp:tr></hp:tbl><hp:t/></hp:run></hp:p>`;
}

function makeHwpxTable(block,contentWidth,tblId,pageBreak,onePage){
 const compact=!!block.compact;
 const borderless=!!block.borderless;
 const occupied=[];
 const placedRows=block.rows.map((r,ri)=>{
  if(!occupied[ri])occupied[ri]=[];
  let col=0;
  const cells=[];
  r.cells.forEach(c=>{
   while(occupied[ri][col])col++;
   for(let rr=0;rr<c.rowspan;rr++){
    if(!occupied[ri+rr])occupied[ri+rr]=[];
    for(let cc=0;cc<c.colspan;cc++)occupied[ri+rr][col+cc]=true;
   }
   cells.push({...c,colAddr:col,rowAddr:ri});
   col+=c.colspan;
  });
  return {isSum:r.isSum,cells};
 });
 const colCnt=Math.max(1,...occupied.map(row=>row.length));

 // 명시적 열 비율(data-cols) 우선 사용, 없으면 내용 기반 비례 배분
 let widths;
 if(block.cols&&block.cols.length===colCnt){
  const sum=block.cols.reduce((a,b)=>a+b,0);
  widths=block.cols.map(v=>Math.max(700,Math.floor(contentWidth*v/sum)));
 }else{
  const minColW=compact?Math.min(1100,Math.floor(contentWidth/colCnt)):Math.min(1900,Math.floor(contentWidth/colCnt));
  const weights=Array(colCnt).fill(compact?1.2:2);
  placedRows.forEach(r=>r.cells.forEach(c=>{
   const maxLen=Math.max(1,...c.text.split("\n").map(s=>s.length));
   const cap=compact?20:26;
   const w=Math.min(cap,maxLen)/c.colspan;
   for(let k=0;k<c.colspan&&c.colAddr+k<colCnt;k++)weights[c.colAddr+k]=Math.max(weights[c.colAddr+k],w);
  }));
  const wSum=weights.reduce((a,b)=>a+b,0);
  widths=weights.map(w=>Math.max(minColW,Math.floor(contentWidth*w/wSum)));
 }
 const scale=contentWidth/widths.reduce((a,b)=>a+b,0);
 for(let i=0;i<widths.length;i++)widths[i]=Math.floor(widths[i]*scale);
 widths[widths.length-1]+=contentWidth-widths.reduce((a,b)=>a+b,0);

 const padLR=onePage?(compact?65:80):(compact?95:220);
 const padTB=onePage?(compact?36:50):(compact?75:130);
 const minRowH=onePage?(compact?860:980):(borderless?450:compact?1100:1450);
 const hdrCp=onePage?8:(compact?8:5);
 const bodyCp=onePage?(compact?7:17):(compact?7:6);
 const totalH=placedRows.length*minRowH;

 const trs=placedRows.map((r,ri)=>{
  const tcs=r.cells.map(c=>{
   const w=widths.slice(c.colAddr,c.colAddr+c.colspan).reduce((a,b)=>a+b,0);
   const h=minRowH*c.rowspan;
   const bfId=c.bf?c.bf:(borderless?20:c.header?3:r.isSum?4:c.shade?6:2);
   const cpId=c.cp?c.cp:((c.header||r.isSum)?hdrCp:bodyCp);
   const ppId=onePage?(c.left?12:11):(c.left?4:c.right?7:3);
   return `<hp:tc name="" header="${c.header?1:0}" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${bfId}">`
    +'<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">'
    +makeHwpxParas(c.text,cpId,ppId,false)
    +'</hp:subList>'
    +`<hp:cellAddr colAddr="${c.colAddr}" rowAddr="${c.rowAddr}"/>`
    +`<hp:cellSpan colSpan="${c.colspan}" rowSpan="${c.rowspan}"/>`
    +`<hp:cellSz width="${w}" height="${h}"/>`
    +`<hp:cellMargin left="${padLR}" right="${padLR}" top="${padTB}" bottom="${padTB}"/></hp:tc>`;
  }).join("");
  return `<hp:tr>${tcs}</hp:tr>`;
 }).join("");

 const tblBf=borderless?20:2;
 const outTop=onePage?20:(borderless?40:60);
 const outBot=onePage?60:(borderless?40:140);
 return `<hp:p id="${++hwpxPid}" paraPrIDRef="${onePage?11:0}" styleIDRef="0" pageBreak="${pageBreak?1:0}" columnBreak="0" merged="0"><hp:run charPrIDRef="0">`
  +`<hp:tbl id="${tblId}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="${borderless||onePage?0:1}" rowCnt="${placedRows.length}" colCnt="${colCnt}" cellSpacing="0" borderFillIDRef="${tblBf}" noAdjust="0">`
  +`<hp:sz width="${contentWidth}" widthRelTo="ABSOLUTE" height="${totalH}" heightRelTo="ABSOLUTE" protect="0"/>`
  +'<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>'
  +`<hp:outMargin left="0" right="0" top="${outTop}" bottom="${outBot}"/><hp:inMargin left="${padLR}" right="${padLR}" top="${padTB}" bottom="${padTB}"/>`
  +trs+'</hp:tbl><hp:t/></hp:run></hp:p>';
}

async function buildHwpxFromHtml(html,title,landscape,opts={}){
 hwpxPid=0;
 const onePage=!!opts.onePage;
 const blocks=parseHtmlToBlocks(html);
 // 한컴 HWPX(OWPML) 규격: landscape="WIDELY"가 세로(A4 210x297), landscape="NARROWLY"가 가로(A4 297x210)
 const pageW=landscape?84188:59528, pageH=landscape?59528:84188;
 const mLR=onePage?3402:(landscape?4252:5669); // 한 장 모드: 12mm / 일반 세로: 20mm
 const mTop=onePage?3118:(landscape?3402:5669), mBot=onePage?2835:(landscape?3402:4251);
 const mHF=onePage?850:1417;
 const cw=pageW-mLR*2;
 const secPr='<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" outlineShapeIDRef="1" memoShapeIDRef="1" textVerticalWidthHead="0" masterPageCnt="0">'
  +'<hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>'
  +'<hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>'
  +'<hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="1" hideFirstEmptyLine="0" showLineNumber="0"/>'
  +`<hp:pagePr landscape="${landscape?"NARROWLY":"WIDELY"}" width="${pageW}" height="${pageH}" gutterType="LEFT_ONLY">`
  +`<hp:margin header="${mHF}" footer="${mHF}" gutter="0" left="${mLR}" right="${mLR}" top="${mTop}" bottom="${mBot}"/></hp:pagePr>`
  +'</hp:secPr>';
 const firstP=`<hp:p id="${++hwpxPid}" paraPrIDRef="${onePage?11:0}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${onePage?7:0}">${secPr}<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl>${onePage?"":'<hp:ctrl><hp:pageNum pos="BOTTOM_CENTER" formatType="DIGIT" sideChar="-"/></hp:ctrl>'}</hp:run></hp:p>`;
 let tblId=1000;
 let pendingPb=false;
 const bodyParts=[];
 blocks.forEach(b=>{
  if(b.type==="pagebreak"){pendingPb=true;return;}
  const pb=pendingPb||!!b.pageBreak;
  pendingPb=false;
  if(b.type==="table")bodyParts.push(makeHwpxTable(b,cw,++tblId,pb,onePage));
  else if(b.type==="box")bodyParts.push(makeHwpxBox(b.text,b.bg,cw,++tblId,pb,onePage));
  else if(b.type==="subjbanner")bodyParts.push(makeHwpxSubjectBanner(b.name,b.band,cw,++tblId,pb));
  else if(b.type==="spacer"){
   for(let s=0;s<b.lines;s++)bodyParts.push(makeHwpxParas("",0,0,s===0&&pb));
  }
  else if(b.type==="h1")bodyParts.push(makeHwpxParas(b.text,onePage?14:1,onePage?8:1,pb));
  else if(b.type==="h2")bodyParts.push(makeHwpxParas(b.text,onePage?14:2,onePage?8:1,pb));
  else if(b.type==="h3")bodyParts.push(makeHwpxParas(b.text,onePage?15:3,onePage?10:2,pb));
  else if(b.type==="h4")bodyParts.push(makeHwpxParas(b.text,onePage?15:4,onePage?10:(b.center?6:5),pb));
  else{
   const cpId=onePage?16:(b.school?12:b.sub?9:b.bold?10:0);
   const ppId=onePage?(b.center?9:b.right?7:12):(b.center?1:b.right?7:0);
   bodyParts.push(makeHwpxParas(b.text,cpId,ppId,pb));
  }
 });
 const bodyXml=bodyParts.join("");
 const secXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+`<hs:sec ${HWPX_NS_DECL}>${firstP}${bodyXml}</hs:sec>`;
 const prvText=blocks.filter(b=>b.type!=="pagebreak"&&b.type!=="spacer").map(b=>b.type==="table"?b.rows.map(r=>r.cells.map(c=>c.text.replace(/\n/g," ")).join("\t")).join("\n"):b.type==="subjbanner"?`${b.name} ${b.band}`:b.text).join("\n");
 const nowIso=new Date().toISOString().replace(/\.\d+Z$/,"Z");
 const enc=new TextEncoder();

 const hpf='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +`<opf:package ${HWPX_NS_DECL} version="" unique-identifier="" id="">`
  +`<opf:metadata><opf:title>${xmlEsc(title)}</opf:title><opf:language>ko</opf:language>`
  +`<opf:meta name="creator" content="text">Dample+ 원클릭 교육과정 v2.0</opf:meta>`
  +`<opf:meta name="CreatedDate" content="text">${nowIso}</opf:meta></opf:metadata>`
  +'<opf:manifest><opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>'
  +'<opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/></opf:manifest>'
  +'<opf:spine><opf:itemref idref="header" linear="yes"/><opf:itemref idref="section0"/></opf:spine></opf:package>';
 const container='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf">'
  +'<ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/>'
  +'<ocf:rootfile full-path="Preview/PrvText.txt" media-type="text/plain"/></ocf:rootfiles></ocf:container>';
 const version='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="0" buildNumber="1" os="1" xmlVersion="1.2" application="Dample+ 원클릭 교육과정" appVersion="20"/>';
 const settings='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"><ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/></ha:HWPApplicationSetting>';
 const manifest='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>';

 return buildZipArchive([
  {name:"mimetype",data:enc.encode("application/hwp+zip"),store:true},
  {name:"version.xml",data:enc.encode(version)},
  {name:"Contents/header.xml",data:enc.encode(makeHwpxHeaderXml())},
  {name:"Contents/section0.xml",data:enc.encode(secXml)},
  {name:"Contents/content.hpf",data:enc.encode(hpf)},
  {name:"Preview/PrvText.txt",data:enc.encode(prvText)},
  {name:"settings.xml",data:enc.encode(settings)},
  {name:"META-INF/container.xml",data:enc.encode(container)},
  {name:"META-INF/manifest.xml",data:enc.encode(manifest)}
 ],"application/hwp+zip");
}
