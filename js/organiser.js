// the page for the person who runs the stall: who signed up, is the Excel file fine, clear the screen, delete people.
// the PIN only keeps people who pass by out. the Excel file is open on the Desktop anyway,
// and anyone who can use the developer tools of this browser gets past this page
const pinCheck={rounds:600000,salt:'f75c5f4ff032ee8c44bea49a62fb5e19',hash:'1bd15ee1aa524185fe4d1313a5f0c7d46cf701d762cd5fc3e7f38c3467f16132'};
const triesKey='pixelpanic.space3d.pintries';
const el=id=>document.getElementById(id);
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
 isOpen=false;asked='';people=null;showCleared=false;clearTimeout(idle);document.querySelector('main').hidden=true;el('lock').hidden=false;
 el('table').textContent=el('board').textContent=el('pin').value=el('lockerror').textContent='';
 if(readTries().n)countDown();
 el('pin').focus()
}
async function unlock(){
 el('unlock').disabled=true;
 const good=await pinOk(el('pin').value);el('pin').value='';el('unlock').disabled=false;
 try{localStorage.setItem(triesKey,JSON.stringify(good?{n:0,at:0}:{n:readTries().n+1,at:Date.now()}))}catch{}
 if(!good)return countDown();
 isOpen=true;el('lock').hidden=true;document.querySelector('main').hidden=false;stayOpen();await show();
 // came here with DOWNLOAD EXCEL in the game: only once, not again after a lock
 if(location.hash==='#download'){history.replaceState(null,'',location.pathname);if(isOpen)el('download').click()}
}
// locks itself when nobody touches the page
function stayOpen(){if(!isOpen)return;clearTimeout(idle);idle=setTimeout(lock,600000)}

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
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{el('error').textContent='The browser could not save this.'}};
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
 el('clear').replaceChildren(...list.length||board.length?confirming('clear','CLEAR THE SCREEN','Start fresh? The Excel file keeps everything.',clearScreen,'YES, CLEAR'):[],
  ...off?[button(showCleared?'HIDE CLEARED':'SHOW CLEARED ('+off+')','',()=>{showCleared=!showCleared;draw()})]:[]);
 el('wipe').replaceChildren(...everybody.length?confirming('all','DELETE ALL FROM EXCEL','Delete all '+everybody.length+' and their scores for good?',()=>remove('')):[])
}
// a button that asks once more in its own place
function confirming(id,label,question,yes,yesLabel='YES, DELETE'){
 if(asked!==id)return [button(label,id==='clear'?'go':'bad',()=>{asked=id;draw();document.querySelector('[data-ask]')?.focus()})];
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
for(const type of ['pointerdown','pointermove','keydown'])addEventListener(type,stayOpen);
// keep up with the game in the other tab, but not while a question is open
setInterval(()=>{if(isOpen&&!asked)show()},5000);
(async()=>{
 const up=await keeperHello()&&globalThis.crypto?.subtle;
 el('lockinfo').textContent=up?'Enter your PIN.':'This page only works on the stall laptop, with the game started by the start-stall file.';
 el('pin').parentNode.hidden=el('unlock').hidden=!up;if(up)lock()
})();
