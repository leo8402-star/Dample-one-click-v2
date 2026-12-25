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
 const fonts=langs.map(l=>`<hh:fontface lang="${l}" fontCnt="1"><hh:font id="0" face="함초롬돋움" type="TTF" isEmbedded="0"/></hh:fontface>`).join("");
 const bf=(id,border,bg)=>{
  const b=s=>`<hh:${s} type="${border?"SOLID":"NONE"}" width="0.12 mm" color="#333333"/>`;
  return `<hh:borderFill id="${id}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">`
   +b("leftBorder")+b("rightBorder")+b("topBorder")+b("bottomBorder")
   +`<hc:fillBrush><hc:winBrush faceColor="${bg}" hatchColor="#999999" alpha="0"/></hc:fillBrush></hh:borderFill>`;
 };
 const cp=(id,h,bold,color="#000000")=>
  `<hh:charPr id="${id}" height="${h}" textColor="${color}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="1">${bold?"<hh:bold/>":""}`
  +'<hh:fontRef hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>'
  +'<hh:ratio hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>'
  +'<hh:spacing hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>'
  +'<hh:relSz hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>'
  +'<hh:offset hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/></hh:charPr>';
 const pp=(id,align,ls)=>
  `<hh:paraPr id="${id}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0">`
  +`<hh:align horizontal="${align}" vertical="BASELINE"/>`
  +'<hh:heading type="NONE" idRef="0" level="0"/>'
  +'<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="KEEP_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>'
  +`<hh:lineSpacing type="PERCENT" value="${ls}" unit="HWPUNIT"/>`
  +'<hh:border borderFillIDRef="1" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>';

 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +`<hh:head ${HWPX_NS_DECL} version="1.2" secCnt="1">`
  +'<hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/>'
  +'<hh:refList>'
  +`<hh:fontfaces itemCnt="7">${fonts}</hh:fontfaces>`
  +'<hh:borderFills itemCnt="4">'
  +bf(1,false,"none")+bf(2,true,"none")+bf(3,true,"#E8EEF7")+bf(4,true,"#F5EFE3")
  +'</hh:borderFills>'
  +'<hh:charProperties itemCnt="6">'
  +cp(0,1000,false)+cp(1,1600,true,"#1A2944")+cp(2,1250,true,"#1A2944")+cp(3,1050,true,"#24385C")+cp(4,900,true)+cp(5,900,false)
  +'</hh:charProperties>'
  +'<hh:tabProperties itemCnt="1"><hh:tabPr id="0" autoTabLeft="0" autoTabRight="0"/></hh:tabProperties>'
  +'<hh:paraProperties itemCnt="5">'
  +pp(0,"JUSTIFY",155)+pp(1,"CENTER",155)+pp(2,"LEFT",145)+pp(3,"CENTER",130)+pp(4,"LEFT",130)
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
   if(tag==="h1"||tag==="h2"||tag==="h3"){
    blocks.push({type:tag,text:getText(el),pageBreak:el.classList.contains("page-break")});
   }else if(tag==="p"){
    const t=getText(el);
    if(t)blocks.push({type:"p",text:t,center:(el.getAttribute("style")||"").includes("center")});
   }else if(tag==="ul"||tag==="ol"){
    [...el.children].forEach(li=>blocks.push({type:"p",text:"· "+getText(li)}));
   }else if(tag==="table"){
    const rows=[...el.querySelectorAll("tr")].map(tr=>({
     isSum:tr.classList.contains("sum-row"),
     cells:[...tr.children].filter(c=>c.tagName==="TH"||c.tagName==="TD").map(c=>({
      text:getText(c),
      header:c.tagName==="TH",
      colspan:Math.max(1,+c.getAttribute("colspan")||1),
      rowspan:Math.max(1,+c.getAttribute("rowspan")||1),
      left:c.classList.contains("left")||(c.getAttribute("style")||"").includes("left")
     }))
    })).filter(r=>r.cells.length);
    if(rows.length)blocks.push({type:"table",rows});
   }else if(el.children.length)walk(el);
  });
 };
 walk(doc.body);
 return blocks;
}

const HWPX_H={0:1000,1:1600,2:1250,3:1050,4:900,5:900};
let hwpxPid=0;
function makeHwpxPara(text,cpId,ppId,width,pageBreak){
 const h=HWPX_H[cpId]||1000;
 const lines=String(text||"").split("\n");
 const runs=lines.map((line,i)=>
  `<hp:run charPrIDRef="${cpId}">${i?"<hp:lineBreak/>":""}${line?`<hp:t>${xmlEsc(line)}</hp:t>`:"<hp:t/>"}</hp:run>`
 ).join("");
 return `<hp:p id="${++hwpxPid}" paraPrIDRef="${ppId}" styleIDRef="0" pageBreak="${pageBreak?1:0}" columnBreak="0" merged="0">${runs}`
  +`<hp:linesegarray><hp:lineseg textpos="0" vertpos="0" vertsize="${h}" textheight="${h}" baseline="${Math.round(h*0.85)}" spacing="550" horzpos="0" horzsize="${Math.max(1200,width)}" flags="393216"/></hp:linesegarray></hp:p>`;
}

function makeHwpxTable(block,contentWidth,tblId){
 // 2D 점유 그리드로 rowSpan·colSpan 정확한 colAddr 계산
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

 // 열 너비 분배
 const weights=Array(colCnt).fill(2);
 placedRows.forEach(r=>r.cells.forEach(c=>{
  const maxLen=Math.max(2,...c.text.split("\n").map(s=>s.length));
  const w=Math.min(26,maxLen)/c.colspan;
  for(let k=0;k<c.colspan&&c.colAddr+k<colCnt;k++)weights[c.colAddr+k]=Math.max(weights[c.colAddr+k],w);
 }));
 const wSum=weights.reduce((a,b)=>a+b,0);
 const widths=weights.map(w=>Math.max(1800,Math.floor(contentWidth*w/wSum)));
 const scale=contentWidth/widths.reduce((a,b)=>a+b,0);
 for(let i=0;i<widths.length;i++)widths[i]=Math.floor(widths[i]*scale);
 widths[widths.length-1]+=contentWidth-widths.reduce((a,b)=>a+b,0);

 const rowHeights=placedRows.map(r=>{
  let lines=1;
  r.cells.forEach(c=>{
   const w=widths.slice(c.colAddr,c.colAddr+c.colspan).reduce((a,b)=>a+b,0);
   const per=Math.max(2,Math.floor((w-500)/820));
   const need=c.text.split("\n").reduce((a,s)=>a+Math.max(1,Math.ceil(s.length/per)),0);
   lines=Math.max(lines,Math.ceil(need/c.rowspan));
  });
  return Math.max(1650,lines*1220+420);
 });
 const totalH=rowHeights.reduce((a,b)=>a+b,0);

 const trs=placedRows.map((r,ri)=>{
  const tcs=r.cells.map(c=>{
   const w=widths.slice(c.colAddr,c.colAddr+c.colspan).reduce((a,b)=>a+b,0);
   const h=rowHeights.slice(ri,ri+c.rowspan).reduce((a,b)=>a+b,0);
   const bfId=c.header?3:r.isSum?4:2;
   return `<hp:tc name="" header="${c.header?1:0}" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${bfId}">`
    +'<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">'
    +makeHwpxPara(c.text,(c.header||r.isSum)?4:5,c.left?4:3,w-500,false)
    +'</hp:subList>'
    +`<hp:cellAddr colAddr="${c.colAddr}" rowAddr="${c.rowAddr}"/>`
    +`<hp:cellSpan colSpan="${c.colspan}" rowSpan="${c.rowspan}"/>`
    +`<hp:cellSz width="${w}" height="${h}"/>`
    +'<hp:cellMargin left="240" right="240" top="130" bottom="130"/></hp:tc>';
  }).join("");
  return `<hp:tr>${tcs}</hp:tr>`;
 }).join("");

 return `<hp:p id="${++hwpxPid}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="0">`
  +`<hp:tbl id="${tblId}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${placedRows.length}" colCnt="${colCnt}" cellSpacing="0" borderFillIDRef="2" noAdjust="0">`
  +`<hp:sz width="${contentWidth}" widthRelTo="ABSOLUTE" height="${totalH}" heightRelTo="ABSOLUTE" protect="0"/>`
  +'<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>'
  +'<hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="240" right="240" top="130" bottom="130"/>'
  +trs+'</hp:tbl><hp:t/></hp:run></hp:p>';
}

async function buildHwpxFromHtml(html,title,landscape){
 hwpxPid=0;
 const blocks=parseHtmlToBlocks(html);
 const pageW=landscape?84186:59528, pageH=landscape?59528:84186;
 const margin=4252, cw=pageW-margin*2;
 const secPr='<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" outlineShapeIDRef="1" memoShapeIDRef="1" textVerticalWidthHead="0" masterPageCnt="0">'
  +'<hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>'
  +'<hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>'
  +'<hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>'
  +`<hp:pagePr landscape="${landscape?"WIDELY":"NARROWLY"}" width="${pageW}" height="${pageH}" gutterType="LEFT_ONLY">`
  +`<hp:margin header="2835" footer="2835" gutter="0" left="${margin}" right="${margin}" top="3402" bottom="3402"/></hp:pagePr>`
  +'</hp:secPr>';
 const firstP=`<hp:p id="${++hwpxPid}" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="0">${secPr}<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl></hp:run></hp:p>`;
 let tblId=1000;
 const bodyXml=blocks.map(b=>{
  if(b.type==="table")return makeHwpxTable(b,cw,++tblId);
  if(b.type==="h1")return makeHwpxPara(b.text,1,1,cw,false);
  if(b.type==="h2")return makeHwpxPara(b.text,2,2,cw,!!b.pageBreak);
  if(b.type==="h3")return makeHwpxPara(b.text,3,2,cw,false);
  return makeHwpxPara(b.text,0,b.center?1:0,cw,false);
 }).join("");
 const secXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+`<hs:sec ${HWPX_NS_DECL}>${firstP}${bodyXml}</hs:sec>`;
 const prvText=blocks.map(b=>b.type==="table"?b.rows.map(r=>r.cells.map(c=>c.text.replace(/\n/g," ")).join("\t")).join("\n"):b.text).join("\n");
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
