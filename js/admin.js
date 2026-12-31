// admin, on top of the game: for the person who runs the stall. who signed up, is the Excel file fine, clear the screen, delete people.
// the PIN only keeps people who pass by out. the Excel file is open on the Desktop anyway,
// and anyone who can use the developer tools of this browser gets past this page.
// it has its own shadow root, so the styles and ids of the game stay out of it
let adminOpen=()=>false,openAdmin,closeAdmin;
(()=>{
const pinCheck={rounds:600000,salt:'f75c5f4ff032ee8c44bea49a62fb5e19',hash:'1bd15ee1aa524185fe4d1313a5f0c7d46cf701d762cd5fc3e7f38c3467f16132'};
const triesKey='pixelpanic.space3d.pintries';
const host=document.createElement('div'),root=host.attachShadow({mode:'open'});host.id='admin';host.hidden=true;
root.innerHTML=`<style>
*{box-sizing:border-box}[hidden]{display:none!important}
:host{all:initial;position:fixed;inset:0;z-index:20;overflow:auto;color-scheme:dark;--ice:#4cf4ff;--line:#6c5bb0;font:17px/1.5 Arial,sans-serif;color:#f4f0ff;background:#070a24}
#all-of-it{margin:0 auto;max-width:1240px;padding:24px 20px 60px}
h1,h2,button,.big,th{font-family:Consolas,'Courier New',monospace}
h1{font-size:30px;margin:0;letter-spacing:.04em;text-shadow:0 3px #3b2478}h2{font-size:22px;margin:0 0 12px;color:var(--ice)}
p{margin:0 0 12px}
header{display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:20px}
main>section,#lock{background:#13103a;border:2px solid var(--line);border-radius:6px;padding:20px;margin-bottom:20px}
button{font-weight:bold;font-size:16px;line-height:1.3;letter-spacing:.05em;padding:9px 14px;border:2px solid #8f7bd8;border-radius:4px;background:#211c56;color:#f4f0ff;cursor:pointer}
button:hover{border-color:var(--ice)}
.go{background:#ffcd39;border-color:#b75c19;color:#331e0a}
.bad{border-color:#ff8f7a;color:#ffb3a3}
:is(button,input):focus-visible{outline:3px solid #fff;outline-offset:3px}
button:disabled{opacity:.45;cursor:default}
#lock{max-width:440px;margin:12vh auto 0}#lock h1{margin-bottom:12px}#lock label{display:block;margin-bottom:12px}
#pin{display:block;width:100%;font:inherit;font-size:24px;letter-spacing:.3em;-webkit-text-security:disc;color:#fff;background:#0e0b2c;border:2px solid var(--line);border-radius:4px;padding:9px 11px}
.error{color:#ffb3a3;font-weight:bold}.error:empty,.note:empty{display:none}
.numbers{display:flex;flex-wrap:wrap;gap:10px 44px;margin-bottom:14px}.big{display:block;font-size:42px;font-weight:bold;line-height:1.1;color:var(--ice)}
.row{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:12px}
.note{border-left:4px solid #ffcd39;padding-left:12px}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #37306f;white-space:nowrap}th{color:var(--ice);font-size:15px}td:first-child{white-space:normal;overflow-wrap:break-word;min-width:150px;max-width:300px}td:last-child{text-align:right;white-space:normal}
#board{margin:0;padding-left:1.6em}#board li{margin-bottom:8px}#board button{font-size:14px;padding:4px 9px;margin-left:10px}tr.off td{color:#9a92c4}
header{flex-wrap:wrap}.leave{margin-right:8px}a{color:var(--ice);font-weight:bold}
td button{font-size:14px;padding:5px 9px}
:host([hidden]){display:none}
</style><div id="all-of-it"><form id="lock"><h1>ADMIN</h1><p>Enter your PIN.</p><label>PIN<input id="pin" inputmode="numeric" autocomplete="off" maxlength="24"></label><p id="lockerror" class="error" role="alert"></p><button class="go" id="unlock">OPEN</button> <button type="button" class="leave">BACK TO THE GAME</button></form>
<main hidden><header><h1>SPACE RUNNERS ADMIN</h1><span><button class="leave">BACK TO THE GAME</button> <button id="lockup">LOCK</button></span></header>
<p id="error" class="error" role="alert"></p>
<section id="away" hidden><h2>VISITOR LIST</h2><p>Names and numbers are only on the stall laptop. Start the game there with the start-stall file, then open the admin there. Here you can only clear the top five of this browser.</p><p><a href="http://127.0.0.1:8470/#admin">OPEN IT ON THIS COMPUTER</a></p></section>
<section class="local"><div class="numbers"><div><span class="big" id="all"></span>signed up</div><div><span class="big" id="today"></span>today</div><div><span class="big" id="waiting"></span>entries waiting</div></div>
<p id="link"></p><p class="note" id="cloud"></p>
<div class="row"><button class="go" id="download">DOWNLOAD EXCEL</button><span>A spare copy. The real file on the Desktop is written by itself after every sign up and every game.</span></div></section>
<section><h2>TOP FIVE ON THE SCREEN</h2><ol id="board"></ol><p id="noboard">No scores on the screen.</p></section>
<div class="row" id="clear"></div>
<section class="local"><h2>EVERYBODY</h2><div class="row" id="cleared"></div><p>Clearing takes people off this list and off the top five. The Excel file keeps all of them.</p><div class="scroll"><table><thead><tr><th>Name</th><th>Phone</th><th>Best</th><th>Last</th><th>Games</th><th>Signed up</th><th>Last played</th><th></th></tr></thead><tbody id="table"></tbody></table></div><p id="empty">Nobody has signed up yet.</p>
<div class="row" id="wipe" style="margin-top:16px"></div><p>Deleting is different: it takes people out of the Excel file for good. The daily copies in the folder "Space Runners backups" on the Desktop keep them until you delete those yourself.</p></section></main></div>`;
document.body.append(host);
const el=id=>root.getElementById(id);
async function pinOk(pin){
 const salt=Uint8Array.from(pinCheck.salt.match(/../g),h=>parseInt(h,16)),key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin.replace(/\s/g,'')),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:pinCheck.rounds},key,256);
 return [...new Uint8Array(bits)].map(b=>b.toString(16).padStart(2,'0')).join('')===pinCheck.hash
}
// wrong tries: two are free, then 5 s, 10 s, 20 s and so on up to 10 minutes. a reload does not help
const pinWait=tries=>tries<3?0:Math.min(600,5*2**(tries-3))*1000;
const readTries=()=>{try{return JSON.parse(localStorage.getItem(triesKey))||{n:0,at:0}}catch{return {n:0,at:0}}};
function countDown(){
 const t=readTries(),left=Math.min(pinWait(t.n),t.at+pinWait(t.n)-Date.now());
 el('unlock').disabled=left>0;
 if(left>0){el('lockerror').textContent='That PIN is not right. Try again in '+Math.ceil(left/1000)+' s.';setTimeout(countDown,500)}
 else if(t.n)el('lockerror').textContent='That PIN is not right.'
}
let isOpen=false,asked='',idle,people=null;
function lock(){
 isOpen=false;asked='';people=null;showCleared=false;clearTimeout(idle);root.querySelector('main').hidden=true;el('lock').hidden=false;
 el('table').textContent=el('board').textContent=el('pin').value=el('lockerror').textContent='';
 if(readTries().n)countDown();
 el('pin').focus()
}
async function unlock(){
 el('unlock').disabled=true;
 const good=await pinOk(el('pin').value);el('pin').value='';el('unlock').disabled=false;
 try{localStorage.setItem(triesKey,JSON.stringify(good?{n:0,at:0}:{n:readTries().n+1,at:Date.now()}))}catch{}
 if(!good)return countDown();
 isOpen=true;el('lock').hidden=true;root.querySelector('main').hidden=false;host.scrollTop=0;stayOpen();
 // without the local server there is no visitor list, only the top five of this browser
 el('away').hidden=keeperPage;for(const s of root.querySelectorAll('.local'))s.hidden=!keeperPage;
 if(keeperPage)await show();else draw();
 root.querySelector('main .leave').focus()
}
// locks itself when nobody touches the page
function stayOpen(){if(!isOpen)return;clearTimeout(idle);idle=setTimeout(closeAdmin,600000)}

const make=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e};
const today=()=>visitorTime().slice(0,10);
// the file together with the entries that still wait
async function currentBook(){
 const at=await keeperPick(),waiting=readQueue();addEntries(at.book,waiting);
 return {at,waiting}
}
const show=()=>keeperJob(async()=>{
 if(!isOpen)return;
 let waiting=[];try{waiting=readQueue()}catch{}
 try{
  const {at}=await currentBook();people=bookPeople(at.book);
  keeper.wait=waiting.length&&at.locked?'open':waiting.length?keeper.wait:'';
  const extra=keeper.file>1?' An earlier file could not be read, please look at it on the Desktop.':'';
  el('link').textContent=(at.version==='none'?'The Excel file is made with the first sign up.':'Excel file on the Desktop: '+fileName(keeper.file)+'.')+extra+(at.locked?' It is open in another program, new entries wait until it is closed.':'')
 }catch(e){keeper.wait=waitReasons[e.message]?e.message:'write';el('link').textContent=''}
 if(!isOpen)return;
 el('error').textContent=keeper.wait?waitReasons[keeper.wait]+(waiting.length?' Nothing is lost, the waiting entries are kept in this browser.':''):'';
 el('cloud').textContent=keeper.cloud?'The Desktop of this laptop is copied to a cloud account, so the list is not only on this laptop. Turn that off for the Desktop to keep the promise on the sign up page.':'';
 el('waiting').textContent=waiting.length;draw()
});
// Cleared people are only off the screen, the Excel file keeps them. Saved as phone: games played by then,
// so somebody who plays again shows up again. always stays off, for names nobody should see
const clearedKey='pixelpanic.space3d.cleared',always=1e9;
const stored=(k,none)=>{try{return JSON.parse(localStorage.getItem(k))??none}catch{return none}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));if(k===boardKey)boardChanged()}catch{el('error').textContent='The browser could not save this.'}};
const personKey=v=>cleanPhone(v.phone)||'name '+v.name;
const isCleared=(v,map)=>Number(v.games||0)<=(map[personKey(v)]??-1);
const boardWithout=gone=>store(boardKey,stored(boardKey,[]).filter(s=>!gone(s)));
function clearOne(v){store(clearedKey,{...stored(clearedKey,{}),[personKey(v)]:always});boardWithout(s=>s.phone&&s.phone===cleanPhone(v.phone));draw()}
function bringBack(v){const map=stored(clearedKey,{});delete map[personKey(v)];store(clearedKey,map);draw()}
function clearScreen(){
 const map=stored(clearedKey,{});
 for(const v of people||[])map[personKey(v)]=Math.max(map[personKey(v)]??0,Number(v.games||0));
 asked='';store(clearedKey,map);store(boardKey,[]);draw()
}
let showCleared=false;
const button=(text,cls,f)=>{const b=make('button',text,cls);b.onclick=f;return b};
function draw(){
 const everybody=people||[],map=stored(clearedKey,{}),list=everybody.filter(v=>!isCleared(v,map)),off=everybody.length-list.length;
 el('all').textContent=people?list.length:'?';el('today').textContent=people?list.filter(v=>v.at.startsWith(today())).length:'?';
 el('download').disabled=!everybody.length;el('empty').hidden=!people||!!list.length;
 el('empty').textContent=off?'Nobody new since the screen was cleared.':'Nobody has signed up yet.';
 if(!off)showCleared=false;
 el('table').replaceChildren(...[...showCleared?everybody:list].reverse().map(v=>{
  const gone=isCleared(v,map),tr=make('tr','',gone?'off':''),td=make('td'),phone=cleanPhone(v.phone);for(const t of [v.name,v.phone,v.best,v.last,v.games,v.at,v.played])tr.append(make('td',t));
  if(asked!==phone||!phone)td.append(gone?button('BRING BACK','',()=>bringBack(v)):button('CLEAR','',()=>clearOne(v)),' ');
  if(phone)td.append(...confirming(phone,'DELETE FROM EXCEL','Delete '+v.name+' for good?',()=>remove(phone)));tr.append(td);return tr
 }));
 const board=stored(boardKey,[]);
 el('board').replaceChildren(...board.map((s,i)=>{
  const li=make('li');li.append(make('b',s.name),' '+s.score+' ',button('REMOVE','',()=>{store(boardKey,stored(boardKey,[]).filter((x,j)=>j!==i||x.name!==s.name));draw()}));return li
 }));
 el('noboard').hidden=!!board.length;
 el('clear').replaceChildren(...list.length||board.length?confirming('clear','CLEAR THE SCREEN',keeperPage?'Start fresh? The Excel file keeps everything.':'Clear the top five of this browser?',clearScreen,'YES, CLEAR'):[]);
 el('cleared').replaceChildren(...off?[button(showCleared?'HIDE CLEARED':'SHOW CLEARED ('+off+')','',()=>{showCleared=!showCleared;draw()})]:[]);
 el('wipe').replaceChildren(...everybody.length?confirming('all','DELETE ALL FROM EXCEL','Delete all '+everybody.length+' and their scores for good?',()=>remove('')):[])
}
// a button that asks once more in its own place
function confirming(id,label,question,yes,yesLabel='YES, DELETE'){
 if(asked!==id)return [button(label,id==='clear'?'go':'bad',()=>{asked=id;draw();root.querySelector('[data-ask]')?.focus()})];
 const no=button('KEEP','',()=>{asked='';draw()});no.dataset.ask='';
 return [make('span',question+' ','error'),button(yesLabel,'bad',yes),document.createTextNode(' '),no]
}
// out of the waiting entries, the game that runs now, and every file we ever used
async function remove(phone){
 asked='';let trouble='';
 await keeperJob(async()=>{
  try{
   for(let n=1;n<10;n++){
    const at=await keeperOpen(n);if(at.version==='none')continue;
    if(!at.book){trouble=fileName(n)+' could not be read, look in there yourself.';continue}
    await keeperChange(n,book=>removePeople(book,phone))
   }
   localStorage.setItem(forgetKey,phone||'all');localStorage.removeItem(forgetKey);
   if(visitor&&(!phone||visitor.phone===phone))clearVisitor();
   writeQueue(phone?readQueue().filter(e=>e.phone!==phone):[])
   boardWithout(s=>phone?s.phone===phone:true)
  }catch(e){trouble='Not deleted. '+(waitReasons[e.message]||waitReasons.write)}
 });
 await show();if(trouble)el('error').textContent=trouble
}
el('lock').onsubmit=e=>{e.preventDefault();if(!el('unlock').disabled&&!el('unlock').hidden)unlock()};
el('lockup').onclick=lock;
el('download').onclick=()=>keeperJob(async()=>{
 try{
  const {at}=await currentBook(),url=URL.createObjectURL(new Blob([bookBytes(at.book)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=make('a');
  a.href=url;a.download='space-runners-visitors-'+today()+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
 }catch(e){el('error').textContent=waitReasons[e.message]||waitReasons.write}
});
for(const type of ['pointerdown','pointermove','keydown'])host.addEventListener(type,stayOpen);
// the game must not react to what is typed here
for(const type of ['keydown','keyup'])host.addEventListener(type,e=>{if(type==='keydown'&&e.key==='Escape')closeAdmin();e.stopPropagation()});
for(const b of root.querySelectorAll('.leave'))b.onclick=()=>closeAdmin();
adminOpen=()=>!host.hidden;
openAdmin=()=>{
 if(adminOpen())return;
 host.hidden=false;for(const e of document.body.children)if(e!==host&&!e.inert){e.inert=true;e.dataset.behind=''}
 lock()
};
closeAdmin=()=>{
 if(!adminOpen())return;
 lock();host.hidden=true;for(const e of document.querySelectorAll('[data-behind]')){e.inert=false;delete e.dataset.behind}
 if(location.hash==='#admin')history.replaceState(null,'',location.href.split('#')[0]);
 idleFrom=performance.now();navFocus()
};
// keep up with a game in another tab, but not while a question is open
setInterval(()=>{if(isOpen&&!asked&&keeperPage)show()},5000)
})();
