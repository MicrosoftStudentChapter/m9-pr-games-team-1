// writes a real .xlsx file without a library: a zip of a few small xml files, not compressed
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?n>>>1^0xedb88320:n>>>1;return n>>>0});
function crc32(bytes){let c=~0;for(const b of bytes)c=c>>>8^crcTable[(c^b)&255];return ~c>>>0}
function zipFiles(files,date=new Date()){
 const time=date.getHours()<<11|date.getMinutes()<<5|date.getSeconds()>>1,day=date.getFullYear()-1980<<9|date.getMonth()+1<<5|date.getDate();
 const parts=[],index=[];let at=0,indexSize=0;
 const add=(list,sizes)=>{
  const v=new DataView(new ArrayBuffer(sizes.reduce((n,[size])=>n+size,0)));let i=0;
  for(const [size,n] of sizes){size===2?v.setUint16(i,n,true):v.setUint32(i,n,true);i+=size}
  list.push(new Uint8Array(v.buffer));return i
 };
 for(const [name,text] of files){
  const path=new TextEncoder().encode(name),data=new TextEncoder().encode(text),start=at;
  const about=[[2,20],[2,0x800],[2,0],[2,time],[2,day],[4,crc32(data)],[4,data.length],[4,data.length],[2,path.length],[2,0]];
  at+=add(parts,[[4,0x04034b50],...about])+path.length+data.length;parts.push(path,data);
  indexSize+=add(index,[[4,0x02014b50],[2,20],...about,[2,0],[2,0],[2,0],[4,0],[4,start]])+path.length;index.push(path)
 }
 parts.push(...index);
 add(parts,[[4,0x06054b50],[2,0],[2,0],[2,files.length],[2,files.length],[4,indexSize],[4,at],[2,0]]);
 const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;
 for(const p of parts){out.set(p,i);i+=p.length}
 return out
}
// control characters are not allowed in xml
const xmlText=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
// strings become text cells and never formulas, numbers stay numbers
function xlsxBytes(rows,widths,sheet='Sheet1',date=new Date()){
 const head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',main='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pack='http://schemas.openxmlformats.org/package/2006',type='application/vnd.openxmlformats-officedocument.spreadsheetml.';
 // styles: 0 number, 1 text, 2 bold header
 const cell=(v,r,c)=>{
  const ref=String.fromCharCode(65+c)+(r+1);
  return typeof v==='number'&&isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" s="'+(r?1:2)+'" t="inlineStr"><is><t xml:space="preserve">'+xmlText(v??'')+'</t></is></c>'
 };
 const last=String.fromCharCode(64+widths.length)+Math.max(2,rows.length);
 return zipFiles([
  ['[Content_Types].xml',head+'<Types xmlns="'+pack+'/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+type+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+type+'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="'+type+'styles+xml"/></Types>'],
  ['_rels/.rels',head+'<Relationships xmlns="'+pack+'/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',head+'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="'+xmlText(sheet)+'" sheetId="1" r:id="rId1"/></sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels',head+'<Relationships xmlns="'+pack+'/relationships"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>'],
  // number format 49 is text, so editing a cell in Excel keeps it text too
  ['xl/styles.xml',head+'<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
  ['xl/worksheets/sheet1.xml',head+'<worksheet xmlns="'+main+'"><sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.map((row,r)=>'<row r="'+(r+1)+'">'+row.map((v,c)=>cell(v,r,c)).join('')+'</row>').join('')+'</sheetData><ignoredErrors><ignoredError sqref="A2:'+last+'" numberStoredAsText="1"/></ignoredErrors></worksheet>']
 ],date)
}
const visitorSheet=list=>xlsxBytes([['Name','Phone','WhatsApp updates','Signed up','Games','Best score'],...list.map(v=>[v.name,v.phone,v.ok?'Yes':'No',v.at,Number(v.games)||0,Number(v.best)||0])],[28,18,18,18,9,12],'Visitors');
const sheetFile=day=>'space-runners-visitors-'+day+'.xlsx';
