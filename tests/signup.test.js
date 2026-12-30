const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),{spawn,spawnSync,execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),source=['xlsx','signup'].map(f=>fs.readFileSync(path.join(root,'js',f+'.js'),'utf8')).join('\n');
const has=(cmd,...a)=>!spawnSync(cmd,a).error,skip=!has('perl','-v')||!has('python3','-V')?'needs perl and python3':false;
const main='Space Runners visitors.xlsx',sleep=ms=>new Promise(r=>setTimeout(r,ms));
// one browser tab with a pretend page. data is its local storage, shared between tabs when passed on
function tab({base='',data={},full=false,hostname='127.0.0.1',protocol='http:'}={}){
 const localStorage={getItem:k=>data[k]??null,setItem(k,v){if(full)throw Error('full');data[k]=String(v)},removeItem(k){delete data[k]}};
 const document={querySelector:()=>null,createElement:()=>({}),body:{append(){}}},window={addEventListener(){}};
 // the repeating check is off, tests ask for a sync themselves
 const run=new Function('localStorage','document','window','location','fetch','setTimeout',source.replace('if(stallPage)keeperTick()','')+'\n;return code=>eval(code)')(localStorage,document,window,{protocol,hostname},(u,o)=>fetch(base+u,o),(f,ms)=>ms<1000?setTimeout(f,ms):0);
 return {run,data,queue:()=>JSON.parse(data['pixelpanic.space3d.queue']||'[]')}
}
let nextPort=8961;
async function stall(t,{desktop=fs.mkdtempSync(path.join(os.tmpdir(),'stall-')),port=nextPort+=5}={}){
 const child=spawn('perl',[path.join(root,'stall/server.pl'),'--no-open'],{env:{...process.env,STALL_DESKTOP:desktop,STALL_PORT:port}});let out='';
 child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>out+=d);
 for(let i=0;i<100&&!out.includes('Keep this window');i++)await sleep(50);
 const stop=()=>new Promise(r=>{if(child.exitCode!=null||child.signalCode)return r();child.on('exit',r);child.kill()});
 t.after(async()=>{await stop();fs.rmSync(desktop,{recursive:true,force:true})});
 const file=path.join(desktop,main),base=out.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
 const open=async more=>{const b=tab({base,...more});await b.run('keeperHello()');return b};
 return {desktop,file,base,port,stop,open,out:()=>out}
}
const python=(code,...a)=>execFileSync('python3',['-I','-c',code,...a],{encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf8'}});
// reads the file with python, not with our own code. {sheet:[[cell text]]}, formulas as {f,v}
const readFile=file=>JSON.parse(python(`
import sys,json,zipfile,xml.etree.ElementTree as E
z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None
for n in z.namelist():
  if n.endswith(('.xml','.rels')):E.fromstring(z.read(n))
s='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
sh=[''.join(t.text or '' for t in i.iter(s+'t')) for i in E.fromstring(z.read('xl/sharedStrings.xml'))] if 'xl/sharedStrings.xml' in z.namelist() else []
out={}
for i,sheet in enumerate(E.fromstring(z.read('xl/workbook.xml')).iter(s+'sheet')):
  rows={};last=0
  for row in E.fromstring(z.read('xl/worksheets/sheet%d.xml'%(i+1))).iter(s+'row'):
    r=int(row.get('r'));assert r>last;last=r;cells={};lc=0
    for c in row:
      n=0
      for ch in c.get('r').rstrip('0123456789'):n=n*26+ord(ch)-64
      assert n>lc and c.get('r').endswith(str(r));lc=n
      v=c.find(s+'v');f=c.find(s+'f');t=c.get('t')
      x=sh[int(v.text)] if t=='s' else ''.join(q.text or '' for q in c.iter(s+'t')) if t=='inlineStr' else (v.text if v is not None else '')
      if f is not None:x={'f':f.text,'v':x}
      elif t in('s','inlineStr'):x='T:'+x
      if x!='':cells[n]=x
    if cells:rows[r]=[cells.get(k,'') for k in range(1,max(cells)+1)]
  out[sheet.get('name')]=rows
print(json.dumps(out))`,file));
const signup=(b,name,phone)=>b.run('saveVisitor')(name,phone),game=(b,score,won=false)=>b.run('noteGame')({score,crystals:4,round:1,won}),sync=b=>b.run('keeperSync()');
const heads=['Name','Phone','Best score','Last score','Games','Signed up','Last played'].map(h=>'T:'+h),stamp=/^T:\d{4}-\d\d-\d\d \d\d:\d\d$/;

test('phone numbers',()=>{
 const phone=tab().run('cleanPhone');
 for(const s of ['9000000001','90000 00001','090000 00001','+91 90000 00001','+91-90000-00001','91 9000000001','+91 090000 00001','0091 90000 00001','(90000) 00001','\u202a+91 90000 00001\u202c'])assert.equal(phone(s),'+919000000001',s);
 assert.equal(phone('9190000001'),'+919190000001');assert.equal(phone('+1 202 555 0100'),'+12025550100');
 for(const s of ['','abc','5000000001','900000000','90000000011','+91 50000 00001','+91 90000 0000','+1234567','+1234567890123456','9000000001x','+','++919000000001','+0123456789'])assert.equal(phone(s),'',s)
});
test('names',()=>{
 const name=tab().run('cleanName');assert.equal(name('  Asha   Test \n'),'Asha Test');
 for(const s of ['हिन्दी','李雷',"O'Brien & <b>",'=1+1','Jo','x'.repeat(40)])assert.equal(name(s),s);
 for(const s of ['','   ','A','x'.repeat(41)])assert.equal(name(s),'')
});
test('no local server: nothing is asked and nothing is stored',async()=>{
 for(const where of [{protocol:'file:',hostname:''},{protocol:'https:',hostname:'htmlpreview.github.io'},{base:'http://127.0.0.1:9'}]){
  const b=tab(where);await b.run('keeperHello()');assert.equal(b.run('canSave()'),false);
  let done=0;b.run('askVisitor')(()=>done++);assert.equal(done,1);assert.equal(signup(b,'Asha Test','+919000000001'),false);assert.equal(game(b,5),false);assert.deepEqual(b.data,{})
 }
});
test('full browser storage is reported',()=>{const b=tab({full:true});b.run('keeper.up=true');assert.equal(signup(b,'Asha Test','+919000000001'),false);assert.equal(b.run('visitor'),null)});

test('sign ups and games land in the file as text and numbers',{skip},async t=>{
 const s=await stall(t),b=await s.open();
 for(const [name,phone] of [['=1+1','+919000000001'],["O'Brien & <b>",'+919000000002'],['हिन्दी 🚀','+12025550100']]){assert.ok(signup(b,name,phone));await sync(b)}
 game(b,900);await sync(b);await sleep(1100);game(b,400,true);await sync(b);assert.deepEqual(b.queue(),[]);
 const f=readFile(s.file);assert.deepEqual(f.Visitors[1],heads);
 assert.deepEqual([2,3].map(r=>f.Visitors[r].slice(0,5)),[['T:=1+1','T:+919000000001','','','0'],["T:O'Brien & <b>",'T:+919000000002','','','0']]);
 assert.deepEqual(f.Visitors[4].slice(0,5),['T:हिन्दी 🚀','T:+12025550100','900','400','2']);assert.match(f.Visitors[4][5],stamp);assert.match(f.Visitors[4][6],stamp);
 assert.deepEqual([2,3].map(r=>f.Scores[r].slice(0,6)),[['T:हिन्दी 🚀','T:+12025550100','900','4','1','T:Lost'],['T:हिन्दी 🚀','T:+12025550100','400','4','1','T:Won']]);
 // the same phone again is the same row, a skipped visitor is no row
 signup(b,'Asha Again','+919000000002');b.run('clearVisitor()');game(b,5000);await sync(b);
 const g=readFile(s.file);assert.equal(Object.keys(g.Visitors).length,4);assert.equal(g.Visitors[3][0],"T:O'Brien & <b>");assert.equal(Object.keys(g.Scores).length,3);
 assert.deepEqual(fs.readdirSync(s.desktop).sort(),['Space Runners backups',main])
});
// a file as Excel saves it: deflated, shared strings, moved and extra columns, a formula, an extra sheet, empty styled rows
const excelFile=file=>python(`
import sys,zipfile
n='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';h='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\\r\\n'
st=['Notes','Name','Phone','Best score','Games','Signed up','Last played','Asha Edited','call back &amp; ask','2026-01-01 10:00','Score','Crystals','Round','Result','Time','Total','Last score']
c=lambda r,i,s=0:'<c r="%s" s="%d" t="s"><v>%d</v></c>'%(r,s,i)
z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED)
z.writestr('[Content_Types].xml',h+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>')
z.writestr('_rels/.rels',h+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+R+'/officeDocument" Target="xl/workbook.xml"/></Relationships>')
z.writestr('xl/workbook.xml',h+'<workbook '+n+' xmlns:r="'+R+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="Visitors" sheetId="1" r:id="rId1"/><sheet name="Scores" sheetId="2" r:id="rId2"/><sheet name="My plan" sheetId="3" r:id="rId3"/></sheets><calcPr calcId="191029"/></workbook>')
z.writestr('xl/_rels/workbook.xml.rels',h+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+''.join('<Relationship Id="rId%d" Type="%s/worksheet" Target="/xl/worksheets/sheet%d.xml"/>'%(i,R,i) for i in(1,2,3))+'<Relationship Id="rId4" Type="'+R+'/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId5" Type="'+R+'/styles" Target="styles.xml"/></Relationships>')
z.writestr('xl/sharedStrings.xml',h+'<sst '+n+' count="20" uniqueCount="%d">'%len(st)+''.join('<si><r><t>Asha </t></r><r><rPr><b/></rPr><t>Edited</t></r></si>' if i==7 else '<si><t>'+x+'</t></si>' for i,x in enumerate(st))+'</sst>')
z.writestr('xl/styles.xml',h+'<styleSheet '+n+'><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="2" borderId="0" xfId="0" applyFill="1"/></cellXfs></styleSheet>')
z.writestr('xl/worksheets/sheet1.xml',h+'<worksheet '+n+'><dimension ref="A1:H3"/><sheetData><row r="1" spans="1:8">'+c('A1',0)+c('B1',1)+c('C1',2)+c('D1',3)+c('E1',16)+c('F1',4)+c('G1',5)+c('H1',6)+c('I1',15)+'</row><row r="2" spans="1:9">'+c('A2',8,1)+c('B2',7)+'<c r="C2"><v>9.19000000001E11</v></c><c r="D2"><v>777</v></c><c r="F2"><v>3</v></c>'+c('G2',9)+'<c r="I2"><f>D2+F2</f><v>780</v></c></row><row r="3"><c r="A3" s="1"/><c r="C3" s="1"/></row><row r="9"><c r="A9" s="1"/></row></sheetData><conditionalFormatting sqref="D2:D9"><cfRule type="top10" priority="1" rank="1"/></conditionalFormatting></worksheet>')
z.writestr('xl/worksheets/sheet2.xml',h+'<worksheet '+n+'><sheetData><row r="1">'+c('A1',1)+c('B1',2)+c('C1',10)+c('D1',11)+c('E1',12)+c('F1',13)+c('G1',14)+'</row></sheetData></worksheet>')
z.writestr('xl/worksheets/sheet3.xml',h+'<worksheet '+n+'><sheetData><row r="1">'+c('A1',7)+'</row></sheetData></worksheet>')
z.close()`,file);
test('a file edited in Excel keeps columns, colours, formulas and sheets',{skip},async t=>{
 const s=await stall(t),b=await s.open();excelFile(s.file);const before=fs.readFileSync(s.file);
 signup(b,'Asha Typed','90000 00001'.replace(/^/,'+91').replace(' ',''));game(b,1200,true);await sync(b);signup(b,'Ravi Test','+919000000002');await sync(b);assert.deepEqual(b.queue(),[]);
 const f=readFile(s.file);
 assert.deepEqual(f.Visitors[1].slice(0,9),['Notes','Name','Phone','Best score','Last score','Games','Signed up','Last played','Total'].map(x=>'T:'+x));
 assert.deepEqual(f.Visitors[2].slice(0,7),['T:call back & ask','T:Asha Edited','9.19000000001E11','1200','1200','4','T:2026-01-01 10:00']);assert.deepEqual(f.Visitors[2][8],{f:'D2+F2',v:'780'});
 assert.deepEqual(f.Visitors[3].slice(0,6),['','T:Ravi Test','T:+919000000002','','','0']);assert.deepEqual(f['My plan'][1],['T:Asha Edited']);
 const raw=python(`import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print(z.read('xl/worksheets/sheet1.xml').decode(),z.read('xl/workbook.xml').decode())`,s.file);
 for(const x of ['conditionalFormatting','cfRule','<c r="A2" s="1"','<c r="A9" s="1"','fullCalcOnLoad="1"','calcId="191029"'])assert.ok(raw.includes(x),x);
 // the backup is the file from before the first change today
 const backups=fs.readdirSync(path.join(s.desktop,'Space Runners backups'));assert.equal(backups.length,1);assert.match(backups[0],/^Space Runners visitors \d{4}-\d\d-\d\d\.xlsx$/);
 assert.deepEqual(fs.readFileSync(path.join(s.desktop,'Space Runners backups',backups[0])),before);
 // deleting takes the person out of the list of words too, but not the same words of the other sheet
 await b.run(`keeperChange(1,book=>removePeople(book,'+919000000001'))`);
 const g=readFile(s.file);assert.deepEqual(g.Visitors[2].filter(x=>x&&!x.f),[]);assert.equal(g.Visitors[2][8].f,'D2+F2');assert.equal(g.Scores[2],undefined);assert.equal(g.Visitors[3][1],'T:Ravi Test');assert.deepEqual(g['My plan'][1],['T:Asha Edited']);
 const words=python(`import sys,zipfile;print(zipfile.ZipFile(sys.argv[1]).read('xl/sharedStrings.xml').decode())`,s.file);assert.ok(!words.includes('call back'))
});
test('a removed column comes back at the end',{skip},async t=>{
 const s=await stall(t),b=await s.open();signup(b,'Asha Test','+919000000001');await sync(b);
 await b.run(`keeperChange(1,book=>{const v=book.sheets.Visitors;putCell(v,1,v.cols.Name,'Student')})`);signup(b,'Ravi Test','+919000000002');await sync(b);
 const f=readFile(s.file);assert.deepEqual(f.Visitors[1],['T:Student',...heads.slice(1),'T:Name']);assert.equal(f.Visitors[2][0],'T:Asha Test');assert.equal(f.Visitors[3][7],'T:Ravi Test')
});
test('while Excel has the file open entries wait',{skip},async t=>{
 const s=await stall(t),b=await s.open();signup(b,'Asha Test','+919000000001');await sync(b);const before=fs.readFileSync(s.file);
 for(const lock of ['~$'+main,'.~lock.'+main+'#']){
  fs.writeFileSync(path.join(s.desktop,lock),'x');signup(b,'Ravi Test','+919000000002');await sync(b);
  assert.equal(b.run('keeper.wait'),'open');assert.ok(b.queue().length);assert.deepEqual(fs.readFileSync(s.file),before);
  fs.rmSync(path.join(s.desktop,lock))
 }
 // a new tab after a restart of the browser still has them
 const c=await s.open({data:b.data});await sync(c);assert.deepEqual(c.queue(),[]);assert.equal(c.run('keeper.wait'),'');assert.equal(readFile(s.file).Visitors[3][0],'T:Ravi Test');assert.equal(readFile(s.file).Visitors[4],undefined)
});
test('a broken file is never written over, a second file is used',{skip},async t=>{
 const s=await stall(t),b=await s.open();signup(b,'Asha Test','+919000000001');await sync(b);
 const half=fs.readFileSync(s.file).subarray(0,900);fs.writeFileSync(s.file,half);
 signup(b,'Ravi Test','+919000000002');await sync(b);assert.equal(b.run('keeper.wait'),'broken');assert.equal(b.queue().length,1);assert.deepEqual(fs.readdirSync(s.desktop),[main]);
 b.run('keeper.bad[1]-=13000');await sync(b);assert.deepEqual(b.queue(),[]);assert.deepEqual(fs.readFileSync(s.file),half);
 assert.equal(readFile(path.join(s.desktop,'Space Runners visitors 2.xlsx')).Visitors[2][0],'T:Ravi Test')
});
test('two tabs at once lose nothing and write nothing twice',{skip},async t=>{
 const s=await stall(t),a=await s.open(),b=await s.open(),jobs=[];
 for(let i=1;i<7;i++)for(const [k,x] of [a,b].entries()){signup(x,'Person '+k+i,'+9190000'+k+'000'+i);jobs.push(sync(x))}
 await Promise.all(jobs);for(const x of [a,b])while(x.queue().length)await sync(x);
 const names=Object.values(readFile(s.file).Visitors).slice(1).map(r=>r[0]);assert.equal(names.length,12);assert.equal(new Set(names).size,12);
 // the same waiting entry sent by two tabs, or again after a lost answer
 game(a,700);const kept=a.data['pixelpanic.space3d.queue'];await sync(a);a.data['pixelpanic.space3d.queue']=kept;await sync(a);await a.run(`keeperChange(1,book=>addEntries(book,${kept}))`);
 const f=readFile(s.file);assert.equal(Object.keys(f.Scores).length,2);assert.equal(Object.values(f.Visitors).find(r=>r[0]==='T:Person 06')[4],'1')
});
test('the server is stopped and started again in between',{skip},async t=>{
 const s=await stall(t),b=await s.open();signup(b,'Asha Test','+919000000001');await sync(b);await s.stop();
 game(b,300);await sync(b);assert.equal(b.run('keeper.wait'),'server');assert.equal(b.run('canSave()'),false);assert.equal(b.queue().length,1);
 const again=await stall(t,{desktop:s.desktop,port:s.port});assert.equal(again.base,s.base);await sync(b);assert.deepEqual(b.queue(),[]);assert.equal(b.run('canSave()'),true);assert.equal(readFile(s.file).Scores[2][2],'300')
});
test('the server refuses other websites, wrong tokens, wrong files and tricks',{skip},async t=>{
 const s=await stall(t),b=await s.open(),token=b.run('keeper.token'),good=Buffer.from(b.run('newBookBytes()'));fs.writeFileSync(path.join(s.desktop,'secret.html'),'x');
 const ask=(url,{method='GET',headers={},body}={})=>new Promise((ok,no)=>{const q=http.request({host:'127.0.0.1',port:s.port,path:url,method,headers:{...(body?{'Content-Length':body.length}:{}),...headers}},r=>{let d='';r.on('data',x=>d+=x);r.on('end',()=>ok({code:r.statusCode,body:d,headers:r.headers}))});q.on('error',no);q.end(body)});
 const code=async(...a)=>(await ask(...a)).code,mine={'X-Stall':token,'X-Version':'none'},put=(headers,body=good,n='n=1')=>code('/stall/file?'+n,{method:'PUT',headers:{...mine,...headers},body});
 assert.equal(await code('/stall/hello'),403);assert.equal(await code('/stall/hello',{headers:{'X-Stall':'1',Origin:'https://evil.example'}}),403);assert.equal(await code('/stall/hello',{headers:{'X-Stall':'1','Sec-Fetch-Site':'cross-site'}}),403);
 for(const Host of ['evil.example','evil.example:'+s.port,'localhost:'+s.port])assert.equal(await code('/',{headers:{Host}}),403,Host);
 assert.equal(await code('/stall/file?n=1'),403);assert.equal(await code('/stall/file?n=1',{headers:{'X-Stall':'0'.repeat(48)}}),403);
 assert.equal(await put({'X-Stall':'bad'}),403);assert.equal(await put({Origin:'null'}),403);assert.equal(await put({Origin:'http://127.0.0.1:1'}),403);
 for(const body of ['hello','PK\3\4 not really',good.subarray(0,500),Buffer.from('<html>[Content_Types].xml xl/workbook.xml')])assert.equal(await put({},Buffer.from(body)),400);
 assert.equal(await put({'Content-Length':String(21*1024*1024)},Buffer.alloc(21*1024*1024)).catch(()=>413),413);
 for(const n of ['n=0','n=10','n=../x','','n=1&n=2','n=1%00'])assert.equal(await put({},good,n),400,n);
 assert.equal(await code('/stall/file?n=1',{method:'DELETE',headers:mine}),405);assert.equal(await code('/index.html',{method:'POST'}),405);
 assert.equal(fs.existsSync(s.file),false);assert.equal(await put({}),200);assert.equal(await put({}),409);assert.equal(await put({'X-Version':'0'.repeat(64)}),409);
 for(const p of ['/.git','/.git/config','/.gitignore','/js/../.gitignore','/../v3-signup/index.html','/%2e%2e/index.html','/js/%2e%2e/index.html','/..%2findex.html','/js//xlsx.js','/stall/server.pl','/STALL/server.pl','/tests/load.js','/package.json','/README.md','/js','/js/','/js/none.js',s.desktop+'/secret.html','/js/signup.js%00.png','/js\\signup.js','/start-stall.sh'])assert.equal(await code(p),404,p);
 for(const p of ['/','/index.html','/organiser.html','/js/signup.js?x=1','/vendor/three.min.js','/css/signup.css'])assert.equal(await code(p),200,p);
 const r=await ask('/',{headers:{Origin:'https://evil.example'}});assert.equal(r.headers['access-control-allow-origin'],undefined);assert.equal(r.headers['x-frame-options'],'DENY');
 // a second start finds the first one
 const more=spawnSync('sh',[path.join(root,'start-stall.sh'),'--no-open'],{env:{...process.env,STALL_DESKTOP:s.desktop,STALL_PORT:s.port},encoding:'utf8',timeout:10000});assert.match(more.stdout,/Already running/);assert.equal(more.status,0)
});
test('spare connections do not block the server',{skip},async t=>{
 const s=await stall(t),net=require('node:net'),idle=Array.from({length:12},()=>net.connect(s.port,'127.0.0.1'));
 assert.equal((await fetch(s.base+'/')).status,200);idle.forEach(c=>c.destroy())
});
