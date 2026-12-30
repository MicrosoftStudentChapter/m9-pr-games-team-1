// reads and writes real .xlsx files without a library. an .xlsx is a zip of xml files.
// a file that somebody edited keeps everything we do not change: extra columns, colours, sheets
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?n>>>1^0xedb88320:n>>>1;return n>>>0});
function crc32(bytes){let c=~0;for(const b of bytes)c=c>>>8^crcTable[(c^b)&255];return ~c>>>0}
const bytesOf=text=>new TextEncoder().encode(text),textOf=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
// entries: {name,method,crc,size,data}, data as it is stored in the zip
const zipEntry=(name,text)=>{const data=bytesOf(text);return {name,method:0,crc:crc32(data),size:data.length,data}};
function zipBytes(entries,date=new Date()){
 const time=date.getHours()<<11|date.getMinutes()<<5|date.getSeconds()>>1,day=date.getFullYear()-1980<<9|date.getMonth()+1<<5|date.getDate();
 const parts=[],index=[];let at=0,indexSize=0;
 const add=(list,sizes)=>{
  const v=new DataView(new ArrayBuffer(sizes.reduce((n,[size])=>n+size,0)));let i=0;
  for(const [size,n] of sizes){size===2?v.setUint16(i,n,true):v.setUint32(i,n,true);i+=size}
  list.push(new Uint8Array(v.buffer));return i
 };
 for(const {name,method,crc,size,data} of entries){
  const path=bytesOf(name),start=at,about=[[2,20],[2,0x800],[2,method],[2,time],[2,day],[4,crc],[4,data.length],[4,size],[2,path.length],[2,0]];
  at+=add(parts,[[4,0x04034b50],...about])+path.length+data.length;parts.push(path,data);
  indexSize+=add(index,[[4,0x02014b50],[2,20],...about,[2,0],[2,0],[2,0],[4,0],[4,start]])+path.length;index.push(path)
 }
 parts.push(...index);
 add(parts,[[4,0x06054b50],[2,0],[2,0],[2,entries.length],[2,entries.length],[4,indexSize],[4,at],[2,0]]);
 const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;
 for(const p of parts){out.set(p,i);i+=p.length}
 return out
}
async function unpacked(e){
 const data=e.method===0?e.data:e.method===8?new Uint8Array(await new Response(new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()):null;
 if(!data||data.length!==e.size||crc32(data)!==e.crc)throw Error('broken zip entry');
 return data
}
// throws on anything that is not a complete, plain zip
function unzip(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);let end=bytes.length-22;
 while(end>=0&&v.getUint32(end,true)!==0x06054b50)end--;
 if(end<0)throw Error('not a zip');
 const entries=[];let at=v.getUint32(end+16,true);
 for(let n=v.getUint16(end+10,true);n--;){
  if(v.getUint32(at,true)!==0x02014b50||v.getUint16(at+8,true)&1)throw Error('broken zip');
  const long=i=>v.getUint32(at+i,true),short=i=>v.getUint16(at+i,true),start=long(42);
  if(v.getUint32(start,true)!==0x04034b50)throw Error('broken zip');
  const from=start+30+v.getUint16(start+26,true)+v.getUint16(start+28,true),data=bytes.slice(from,from+long(20));
  if(data.length!==long(20))throw Error('broken zip');
  entries.push({name:textOf(bytes.subarray(at+46,at+46+short(28))),method:short(10),crc:long(16),size:long(24),data});
  at+=46+short(28)+short(30)+short(32)
 }
 return entries
}

// xml as a tree that writes back the same text. nodes are {tag,attrs,kids}, other text is a string
const xmlText=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const xmlPlain=s=>s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,(all,h,d,name)=>h?String.fromCodePoint(parseInt(h,16)):d?String.fromCodePoint(+d):{amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[name]??all);
function xmlTree(text){
 const top={tag:'',attrs:{},kids:[]},stack=[top];let size=0;
 for(const [t] of text.replace(/^\ufeff/,'').matchAll(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(?:[^'">]|"[^"]*"|'[^']*')*>|[^<]+/g)){
  size+=t.length;const now=stack.at(-1);
  if(/^<!D/i.test(t))throw Error('doctype');
  if(t[0]!=='<'||t[1]==='!'||t[1]==='?')now.kids.push(t);
  else if(t[1]==='/'){if(stack.length<2||t.slice(2,-1).trim()!==now.tag)throw Error('broken xml');stack.pop()}
  else{
   const node={tag:t.match(/^<([^\s/>]+)/)?.[1],attrs:{},kids:[]};if(!node.tag)throw Error('broken xml');
   for(const [,k,q] of t.slice(node.tag.length+1).matchAll(/([^\s=/]+)\s*=\s*("[^"]*"|'[^']*')/g))node.attrs[k]=q.slice(1,-1).replace(/"/g,'&quot;');
   now.kids.push(node);if(!t.endsWith('/>'))stack.push(node)
  }
 }
 if(stack.length!==1||size!==text.replace(/^\ufeff/,'').length)throw Error('broken xml');
 return top
}
function xmlString(n){
 if(typeof n==='string')return n;
 const kids=n.kids.map(xmlString).join('');if(!n.tag)return kids;
 const open='<'+n.tag+Object.entries(n.attrs).map(([k,v])=>' '+k+'="'+v+'"').join('');
 return kids?open+'>'+kids+'</'+n.tag+'>':open+'/>'
}
const xmlName=n=>n.tag?.replace(/^.*:/,''); // some programs write x:row
const kidsOf=(n,name)=>n.kids.filter(k=>xmlName(k)===name),kidOf=(n,name)=>n.kids.find(k=>xmlName(k)===name);
const allOf=(n,name,out=[])=>{for(const k of n.kids||[]){if(xmlName(k)===name)out.push(k);allOf(k,name,out)}return out};
const beside=(n,name,attrs={},kids=[])=>({tag:n.tag.replace(/[^:]*$/,'')+name,attrs,kids});

// a workbook
const colName=n=>n>26?colName(Math.floor((n-1)/26))+colName((n-1)%26+1):String.fromCharCode(64+n);
const colNumber=ref=>[...ref.replace(/[^A-Z]/g,'')].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
const sheetHeads={Visitors:['Name','Phone','Best score','Last score','Games','Signed up','Last played'],Scores:['Name','Phone','Score','Crystals','Round','Result','Time']};
function newBookBytes(){
 const head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',main='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pack='http://schemas.openxmlformats.org/package/2006',type='application/vnd.openxmlformats-officedocument.spreadsheetml.',names=Object.keys(sheetHeads);
 const widths={Visitors:[28,18,12,12,9,18,18],Scores:[28,18,10,10,9,10,20]};
 return zipBytes([
  ['[Content_Types].xml','<Types xmlns="'+pack+'/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+type+'sheet.main+xml"/>'+names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="'+type+'worksheet+xml"/>').join('')+'<Override PartName="/xl/styles.xml" ContentType="'+type+'styles+xml"/></Types>'],
  ['_rels/.rels','<Relationships xmlns="'+pack+'/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml','<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+names.map((n,i)=>'<sheet name="'+n+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels','<Relationships xmlns="'+pack+'/relationships">'+names.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId9" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>'],
  // format 49 is text, so editing a cell in Excel keeps it text. style 1 is the bold header
  ['xl/styles.xml','<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
  ...names.map((n,i)=>['xl/worksheets/sheet'+(i+1)+'.xml','<worksheet xmlns="'+main+'"><sheetViews><sheetView'+(i?'':' tabSelected="1"')+' workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+widths[n].map((w,c)=>'<col min="'+(c+1)+'" max="'+(c+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData><row r="1">'+sheetHeads[n].map((t,c)=>'<c r="'+colName(c+1)+'1" s="1" t="inlineStr"><is><t>'+t+'</t></is></c>').join('')+'</row></sheetData><ignoredErrors><ignoredError sqref="B2:B100000" numberStoredAsText="1"/></ignoredErrors></worksheet>'])
 ].map(([name,xml])=>zipEntry(name,head+xml)))
}
// throws when the file is broken or is not our workbook any more
async function openBook(bytes){
 const entries=unzip(bytes),parts={},trees={};
 for(const e of entries)parts[e.name]=await unpacked(e);
 const tree=path=>{if(!parts[path])throw Error('missing '+path);return trees[path]??=xmlTree(textOf(parts[path]))};
 const links=path=>{
  const dir=path.replace(/[^/]*$/,''),rels=dir+'_rels/'+path.slice(dir.length)+'.rels';
  return allOf(tree(rels),'Relationship').map(({attrs:a})=>{
   const to=[];for(const s of (a.Target[0]==='/'?a.Target:dir+a.Target).split('/'))if(s==='..')to.pop();else if(s&&s!=='.')to.push(s);
   return {id:a.Id,type:a.Type.replace(/^.*\//,''),path:to.join('/')}
  })
 };
 const main=links('').find(l=>l.type==='officeDocument').path,rels=links(main),part=type=>{const l=rels.find(l=>l.type===type);return l&&tree(l.path)};
 const book={entries,trees,workbook:tree(main),styles:part('styles'),strings:part('sharedStrings'),sheets:{},tables:[]};
 const tabs=allOf(book.workbook,'sheet').map(({attrs:a})=>{
  const id=Object.entries(a).find(([k])=>/:id$/.test(k))?.[1],l=rels.find(l=>l.id===id);
  return l?.type==='worksheet'&&{name:xmlPlain(a.name),tree:tree(l.path)}
 }).filter(Boolean);
 book.tables=tabs.map(t=>t.tree);
 book.items=book.strings?allOf(book.strings,'si'):[];
 for(const name in sheetHeads){
  const tab=tabs.find(t=>t.name.trim().toLowerCase()===name.toLowerCase());
  if(!tab)throw Error('no sheet '+name);
  book.sheets[name]=openSheet(book,tab.tree,sheetHeads[name])
 }
 return book
}
function openSheet(book,tree,heads){
 const data=allOf(tree,'sheetData')[0],s={book,tree,data,rows:new Map(),cols:{}};let at=0;
 // the position is optional in the file, we always want it
 for(const row of kidsOf(data,'row')){
  at=Number(row.attrs.r)||at+1;row.attrs.r=String(at);s.rows.set(at,row);let c=0;
  for(const cell of kidsOf(row,'c')){c=cell.attrs.r?colNumber(cell.attrs.r):c+1;cell.attrs.r=colName(c)+at}
 }
 s.head=[...s.rows.keys()].slice(0,20).find(r=>kidsOf(s.rows.get(r),'c').some(c=>cellText(s,c).trim().toLowerCase()==='phone'));
 if(!s.head)throw Error('no header');
 let end=0;
 for(const c of kidsOf(s.rows.get(s.head),'c')){
  const t=cellText(s,c).trim().toLowerCase(),n=colNumber(c.attrs.r),name=heads.find(h=>h.toLowerCase()===t);
  if(t)end=Math.max(end,n);if(name&&!s.cols[name])s.cols[name]=n
 }
 // a column that was removed or renamed comes back at the end, so nothing is lost
 for(const h of heads)if(!s.cols[h]){s.cols[h]=++end;putCell(s,s.head,end,h,findCell(s,s.head,s.cols.Phone)?.attrs.s)}
 s.next=s.head+1;
 for(const [r,row] of s.rows)if(r>=s.next&&kidsOf(row,'c').some(c=>!kidOf(c,'f')&&cellText(s,c)!==''))s.next=r+1;
 return s
}
const stringText=n=>n.kids.map(k=>xmlName(k)==='t'?xmlPlain(k.kids.join('')):xmlName(k)==='r'?stringText(k):'').join('');
function cellText(s,c){
 if(!c)return '';
 const v=xmlPlain(kidOf(c,'v')?.kids.join('')??'');
 if(c.attrs.t==='s')return s.book.items[v]?stringText(s.book.items[v]):'';
 if(c.attrs.t==='inlineStr')return kidOf(c,'is')?stringText(kidOf(c,'is')):'';
 // a long number may be written as 9.19E11
 return !c.attrs.t||c.attrs.t==='n'?v&&String(Number(v)):v
}
const findCell=(s,r,col)=>{const row=s.rows.get(r);return row&&kidsOf(row,'c').find(c=>colNumber(c.attrs.r)===col)};
const readCell=(s,r,name)=>cellText(s,findCell(s,r,s.cols[name]));
// where a new child belongs, so rows and cells stay in order
function insertBy(parent,node,n,number){
 const i=parent.kids.findIndex(k=>k.tag&&number(k)>n);parent.kids.splice(i<0?parent.kids.length:i,0,node)
}
function putCell(s,r,col,value,style){
 let row=s.rows.get(r);
 if(!row){row=beside(s.data,'row',{r:String(r)});insertBy(s.data,row,r,k=>Number(k.attrs.r));s.rows.set(r,row)}
 delete row.attrs.spans;
 let c=findCell(s,r,col);
 if(!c){c=beside(s.data,'c',{r:colName(col)+r});insertBy(row,c,col,k=>k.attrs.r?colNumber(k.attrs.r):0)}
 if(kidOf(c,'f'))return; // somebody's own formula
 for(const k of ['t','cm','vm'])delete c.attrs[k];
 if(typeof value==='number')c.kids=[beside(c,'v',{},[String(value)])];
 else{
  c.attrs.t='inlineStr';c.kids=[beside(c,'is',{},[beside(c,'t',{'xml:space':'preserve'},[xmlText(value)])])];
  if(!c.attrs.s&&(style??=textStyle(s.book))!=null)c.attrs.s=String(style)
 }
}
// the plain text style of this file, added when it has none
function textStyle(book){
 const list=book.styles&&allOf(book.styles,'cellXfs')[0];if(!list)return null;
 const all=kidsOf(list,'xf'),i=all.findIndex(({attrs:a,kids})=>a.numFmtId==='49'&&[a.fontId,a.fillId,a.borderId].every(n=>!Number(n))&&!kids.length);
 if(i>=0)return i;
 list.kids.push(beside(list,'xf',{numFmtId:'49',fontId:'0',fillId:'0',borderId:'0',xfId:'0',applyNumberFormat:'1'}));list.attrs.count=String(all.length+1);
 return all.length
}
const dataRows=s=>[...s.rows.keys()].filter(r=>r>s.head&&r<s.next);
const rowOf=(s,phone)=>dataRows(s).find(r=>cleanPhone(readCell(s,r,'Phone'))===phone);
function putRow(s,r,values){for(const k in values)putCell(s,r,s.cols[k],values[k])}
// entries: {kind:'signup',name,phone,at} or {kind:'game',name,phone,signed,at,score,crystals,round,result}
function addEntries(book,entries){
 const {Visitors:v,Scores:s}=book.sheets;
 for(const e of entries){
  const game=e.kind==='game';
  // already in the file: the answer of the last save got lost
  if(game&&dataRows(s).some(r=>readCell(s,r,'Time')===e.at&&cleanPhone(readCell(s,r,'Phone'))===e.phone))continue;
  let r=rowOf(v,e.phone);
  if(!r){r=v.next++;putRow(v,r,{Name:e.name,Phone:e.phone,Games:0,'Signed up':game?e.signed:e.at})}
  else if(!readCell(v,r,'Name').trim())putRow(v,r,{Name:e.name});
  if(!game)continue;
  // a cell with somebody's own words in it stays
  const old=k=>Number(readCell(v,r,k)),put=(k,n)=>{if(!isNaN(old(k)))putRow(v,r,{[k]:n})};
  put('Best score',Math.max(old('Best score'),e.score));put('Last score',e.score);put('Games',old('Games')+1);
  putRow(v,r,{'Last played':e.at.slice(0,16)});
  putRow(s,s.next++,{Name:e.name,Phone:e.phone,Score:e.score,Crystals:e.crystals,Round:e.round,Result:e.result,Time:e.at})
 }
}
// empties the rows of one phone number, or all rows. the lines stay, so formulas and colours do not move
function removePeople(book,phone){
 const gone=new Set();
 for(const s of Object.values(book.sheets))for(const r of dataRows(s)){
  if(phone&&cleanPhone(readCell(s,r,'Phone'))!==phone)continue;
  for(const c of kidsOf(s.rows.get(r),'c')){
   if(c.attrs.t==='s')gone.add(kidOf(c,'v')?.kids.join(''));
   if(kidOf(c,'f'))c.kids=c.kids.filter(k=>xmlName(k)!=='v');else c.kids=[];
   delete c.attrs.t
  }
 }
 // Excel keeps the words in a separate list, take them out there too
 for(const t of book.tables)for(const c of allOf(t,'c'))if(c.attrs.t==='s')gone.delete(kidOf(c,'v')?.kids.join(''));
 for(const i of gone)if(book.items[i])book.items[i].kids=[beside(book.items[i],'t')]
}
const bookPeople=({sheets:{Visitors:v}})=>dataRows(v).map(r=>({name:readCell(v,r,'Name'),phone:readCell(v,r,'Phone'),best:readCell(v,r,'Best score'),last:readCell(v,r,'Last score'),games:readCell(v,r,'Games'),at:readCell(v,r,'Signed up'),played:readCell(v,r,'Last played')})).filter(p=>p.name||p.phone);
function bookBytes(book){
 for(const s of Object.values(book.sheets)){const w=allOf(s.tree,'worksheet')[0];w.kids=w.kids.filter(k=>xmlName(k)!=='dimension')}
 // Excel works out all formulas again when it opens the file
 const w=allOf(book.workbook,'workbook')[0];let calc=kidOf(w,'calcPr');
 if(!calc){
  const before=/^(fileVersion|fileSharing|workbookPr|workbookProtection|bookViews|sheets|functionGroups|externalReferences|definedNames|AlternateContent|revisionPtr)$/;
  calc=beside(w,'calcPr');w.kids.splice(w.kids.findLastIndex(k=>before.test(xmlName(k)))+1,0,calc)
 }
 calc.attrs.fullCalcOnLoad='1';
 return zipBytes(book.entries.map(e=>book.trees[e.name]?zipEntry(e.name,xmlString(book.trees[e.name])):e))
}
