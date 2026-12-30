// name and phone number before a game, and the way into the Excel file on this laptop.
// stall/server.pl or server.ps1 keeps the file. without that server the number is checked and forgotten
let visitor=null; // {name,phone,at} of the person playing, or null. phone is '' without the server
// 2 to 40 characters in any script, or ''
function cleanName(s){
 const name=String(s).normalize('NFC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim(),n=[...name].length;
 return n>1&&n<41?name:''
}
// +91XXXXXXXXXX for India, + and 8 to 15 digits for the rest, or ''
function cleanPhone(s){
 let n=String(s).replace(/[\s().\-\u2010-\u2015\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/^00/,'+');
 if(!/^\+?\d+$/.test(n))return '';
 if(n[0]==='+'&&!n.startsWith('+91'))return /^\+[1-9]\d{7,14}$/.test(n)?n:'';
 n=n.replace(/^\+91/,'').replace(/^0/,'');
 if(n.length===12&&n.startsWith('91'))n=n.slice(2);
 return /^[6-9]\d{9}$/.test(n)?'+91'+n:''
}
// local date and time, 2026-01-31 14:05:09
function visitorTime(d=new Date()){
 const two=n=>String(n).padStart(2,'0');
 return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())+' '+two(d.getHours())+':'+two(d.getMinutes())+':'+two(d.getSeconds())
}

// new entries wait in the browser until they are in the file, also over a restart
const queueKey='pixelpanic.space3d.queue',forgetKey='pixelpanic.space3d.forget';
const boardKey='pixelpanic.space3d.scores3d'; // the top five, render3d.js adds the 3d
// both throw when the browser gives us no storage, or when it is full
const readQueue=()=>JSON.parse(localStorage.getItem(queueKey)||'[]');
const writeQueue=q=>localStorage.setItem(queueKey,JSON.stringify(q));
function enqueue(entry){
 try{writeQueue([...readQueue(),{id:Date.now()+'-'+Math.random().toString(36).slice(2),...entry}]);keeperSync();return true}catch{return false}
}
// wait: '' or why entries are waiting: 'server', 'open', 'broken', 'write'
const keeper={token:'',up:false,cloud:false,wait:'',file:1,bad:{},busy:Promise.resolve()};
const keeperPage=location.protocol==='http:'&&location.hostname==='127.0.0.1';
const canSave=()=>keeper.up;
// also while the server is stopped for a moment, entries wait in the browser then
const canAsk=()=>keeper.up||!!keeper.token;
const fileName=n=>'Space Runners visitors'+(n>1?' '+n:'')+'.xlsx';
async function keeperHello(){
 try{
  if(!keeperPage)return false;
  const r=await fetch('/stall/hello',{headers:{'X-Stall':'1'},cache:'no-store'}),a=r.ok&&await r.json();
  keeper.up=a.stall===1;keeper.token=a.token||'';keeper.cloud=!!a.cloud
 }catch{keeper.up=false}
 return keeper.up
}
async function keeperFetch(n,more={}){
 const go=()=>fetch('/stall/file?n='+n,{cache:'no-store',...more,headers:{'X-Stall':keeper.token,...more.headers}});
 try{
  let r=await go();if(r.status===403&&await keeperHello())r=await go(); // the server was started again
  keeper.up=r.status!==403;return r
 }catch{keeper.up=false;throw Error('server')}
}
// the workbook in file n, a new one if there is no file. book is null when it cannot be read
async function keeperOpen(n){
 const r=await keeperFetch(n);
 if(r.status===404)return {n,version:'none',book:await openBook(newBookBytes())};
 if(!r.ok)throw Error(r.status===403?'server':'write');
 const at={n,version:r.headers.get('X-Version'),locked:r.headers.get('X-Locked')==='1',book:null},bytes=new Uint8Array(await r.arrayBuffer());
 try{at.book=await openBook(bytes)}catch{}
 return at
}
// read, change, write. the server says no when the file changed in between, then we start again from the new one
async function keeperChange(n,edit){
 for(let i=0;i<8;i++){
  const at=await keeperOpen(n);if(!at.book)throw Error('broken');
  if(at.locked)throw Error('open');
  if(edit(at.book)===false)return;
  const r=await keeperFetch(n,{method:'PUT',body:bookBytes(at.book),headers:{'X-Version':at.version}});
  if(r.ok)return;
  if(r.status!==409)throw Error(r.status===423?'open':r.status===403?'server':'write');
  await new Promise(f=>setTimeout(f,50+Math.random()*200))
 }
 throw Error('write')
}
// one job after the other in this tab
const keeperJob=job=>keeper.busy=keeper.busy.catch(()=>{}).then(job);
// the first file that can be read. a file that stays unreadable for 12 s is left alone and the next name is used
async function keeperPick(){
 for(let n=1;n<10;n++){
  const at=await keeperOpen(n);
  if(at.book){delete keeper.bad[n];keeper.file=n;return at}
  keeper.bad[n]??=Date.now();if(Date.now()-keeper.bad[n]<12000)throw Error('broken')
 }
 throw Error('broken')
}
const keeperSync=()=>keeperJob(async()=>{
 try{
  const waiting=readQueue();
  if(waiting.length){
   await keeperPick();await keeperChange(keeper.file,book=>addEntries(book,waiting));
   const saved=new Set(waiting.map(e=>e.id));writeQueue(readQueue().filter(e=>!saved.has(e.id)))
  }
  keeper.wait=''
 }catch(e){keeper.wait=['server','open','broken'].includes(e.message)?e.message:'write'}
 keeperSign()
});
const waitReasons={server:'The local server does not answer. Start it again with the start-stall file.',open:'The Excel file is open. Close it in Excel. If it is not open, delete the small file beside it that starts with ~$ or .~lock.',broken:'The Excel file cannot be read right now. A second file is used if it stays like this.',write:'The Excel file cannot be written. Check that the disk is not full and that the program may use the Desktop folder.'};
// a small line on the main menu, without names. the element is in index.html
function keeperSign(){
 const sign=document.querySelector('#savestate');if(!sign)return;
 let n=0;try{n=readQueue().length}catch{}
 sign.hidden=!keeper.wait||!n;sign.textContent=n+' waiting for the Excel file. See the organiser page.'
}
async function keeperTick(){
 // never work on the file in the middle of a round
 if(typeof state==='undefined'||!['PLAYING','READY_COUNTDOWN'].includes(state)){
  if(!keeper.up)await keeperHello();
  let n=0;try{n=readQueue().length}catch{}
  if(n&&keeper.up)await keeperSync();else if(n){keeper.wait='server';keeperSign()}
 }
 setTimeout(keeperTick,5000)
}
if(keeperPage)keeperTick();
// somebody was deleted on the organiser page while they play: do not write them again
window.addEventListener('storage',e=>{if(e.key===forgetKey&&visitor&&(e.newValue==='all'||e.newValue===visitor.phone))clearVisitor()});

function saveVisitor(name,phone){
 const at=visitorTime();
 if(!canAsk()||!enqueue({kind:'signup',name,phone,at:at.slice(0,16)}))return false;
 visitor={name,phone,at};return true
}
// after each finished round: noteGame({score,crystals,round,won})
function noteGame({score,crystals,round,won}){
 return !!visitor?.phone&&enqueue({kind:'game',name:visitor.name,phone:visitor.phone,signed:visitor.at.slice(0,16),at:visitorTime(),score:Math.round(score)||0,crystals:crystals||0,round:round||1,result:won?'Won':'Lost'})
}
function clearVisitor(){visitor=null}

// the page
let signBox=null,signDone,signField,signDeleted=0,signSaves=true,signSame;
const visitorOpen=()=>!!signBox;
const signGet=q=>signBox.querySelector(q);
const signLetters=['1234567890','QWERTYUIOP',"ASDFGHJKL'",'ZXCVBNM.-+'];
// same is there after a lost game: the last player goes on without typing again
function askVisitor(done,same){
 if(!same)clearVisitor();
 closeVisitor();signDone=done;signSame=same;signSaves=canAsk();
 const key=(k,row,label=k)=>'<button tabindex="-1" class="k'+row+'" data-key="'+k+'">'+label+'</button>';
 const field=(id,label,more)=>'<label for="'+id+'">'+label+'</label><input id="'+id+'" autocomplete="off" autocorrect="off" spellcheck="false" aria-describedby="signerror" '+more+'>';
 signBox=document.createElement('div');signBox.id='signup';
 signBox.innerHTML='<section role="dialog" aria-label="Sign up"><h1>WHO IS PLAYING?</h1><div class="signform">'
  +field('signname','NAME','type="text" maxlength="80" autocapitalize="words" enterkeyhint="next"')
  +field('signphone','PHONE NUMBER','type="tel" maxlength="24" enterkeyhint="done" placeholder="90000 00001"')
  +'<p id="signerror" role="alert"></p><div class="signkeys">'+signLetters.map((row,i)=>[...row].map(k=>key(k,i)).join('')).join('')+key(' ',4,'SPACE')+key('del',4,'DELETE')+key('next',4,'NEXT')+'</div>'
  +'<p class="signnote">'+(signSaves?'Saved only on this laptop. We may contact you about the hackathon.':'On this link your number is not saved or sent anywhere. Your first name shows in the top five on this device.')+'</p></div>'
  +'<div class="signends"><button class="primary signsave"><i class="tri"></i>'+(signSaves?'SAVE AND PLAY':'PLAY')+'</button>'+(same?'<button class="second signsame">SAME PLAYER</button>':'')+'<button class="second signskip">SKIP</button></div>'
  +'<div class="hint signhint-key"><kbd>ENTER</kbd>next, then play<kbd>ESC</kbd>'+(same?'same player':'skip')+'</div><div class="hint signhint-pad"><kbd>D-PAD</kbd>move<kbd class="a">A</kbd>type<kbd class="b">B</kbd>delete, or '+(same?'same player':'skip')+' when empty<kbd>START</kbd>play</div></section>';
 document.body.append(signBox);document.body.classList.add('signing');
 signField=signGet('#signname');signMark();
 signBox.addEventListener('focusin',e=>{if(e.target.matches('input')){signField=e.target;signMark()}});
 signBox.addEventListener('input',()=>signError(''));
 // a click beside the fields must not take the focus away
 signBox.addEventListener('mousedown',e=>{if(!e.target.closest('input,label'))e.preventDefault()});
 signBox.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.key)signType(b.dataset.key);else if(b.matches('.signsave'))signSave();else if(b.matches('.signsame'))signBack();else signSkip()
 });
 window.addEventListener('keydown',signTyping,true);
 // a phone would cover the page with its keyboard right away
 if(signMode()!=='touch')signHome()
}
const signMode=()=>typeof inputMode==='undefined'?'keyboard':inputMode;
// the field itself, or the first useful key of the keyboard on the screen
const signHome=()=>(signMode()==='gamepad'?signGet(signField.id==='signphone'?'[data-key="9"]':'[data-key=Q]'):signField).focus();
// hides the page without calling done, input.js does that when nobody is there for a minute
function closeVisitor(){
 if(!signBox)return;
 window.removeEventListener('keydown',signTyping,true);
 signBox.remove();signBox=null;document.body.classList.remove('signing')
}
function signClose(){const done=signDone;closeVisitor();done()}
function signSkip(){clearVisitor();signClose()}
function signBack(){if(signSame)signDone=signSame;else clearVisitor();signClose()}
// typing works wherever the focus is. input.js leaves the letters alone while the page is open
function signTyping(e){
 if(e.ctrlKey||e.metaKey||e.altKey||e.key.length>1&&e.key!=='Backspace')return;
 const now=document.activeElement;if(!signBox.contains(now)||now.dataset.key)signField.focus()
}
function signMark(){
 const phone=signField.id==='signphone';
 for(const f of signBox.querySelectorAll('input'))f.classList.toggle('on',f===signField);
 for(const b of signBox.querySelectorAll('[data-key]'))b.disabled=phone&&!/^(\d|\+|del|next)$/.test(b.dataset.key);
 signGet('[data-key=next]').textContent=phone?'DONE':'NEXT'
}
function signError(text,field){
 signGet('#signerror').textContent=text;
 for(const f of signBox.querySelectorAll('input'))f.removeAttribute('aria-invalid');
 if(!field)return;
 field.setAttribute('aria-invalid','true');signField=field;signMark();signHome()
}
function signType(k){
 const f=signField,phone=f.id==='signphone';
 if(k==='next'){
  if(phone)return signGet('.signsave').focus();
  signField=signGet('#signphone');signMark();return signHome()
 }
 signError('');
 if(k==='del'){f.value=[...f.value].slice(0,-1).join('');return}
 if(f.value.length>=(phone?20:40)||k===' '&&(!f.value||f.value.endsWith(' ')))return;
 // capitals at the start of each word
 f.value+=/(^|[ '.-])$/.test(f.value)?k:k.toLowerCase()
}
function signSave(){
 const nameBox=signGet('#signname'),name=cleanName(nameBox.value);
 if(!name)return signError('Please type your name, 2 to 40 characters. Or press SKIP to just play.',nameBox);
 const phoneBox=signGet('#signphone'),phone=cleanPhone(phoneBox.value);
 if(!phone)return signError('Please check the number: 10 digits, starting with 6, 7, 8 or 9. Other countries start with +.',phoneBox);
 if(!signSaves)visitor={name,phone:'',at:visitorTime()};
 else if(!saveVisitor(name,phone))return signError('This could not be saved. Please tell the people at the stall, or press SKIP to play.',phoneBox);
 signClose()
}
// input.js sends every key and controller action here while the page is open.
// event is there for a real keyboard only
function visitorKey(action,event){
 if(!signBox||event?.isComposing)return;
 const now=document.activeElement,inField=now.matches('#signname,#signphone'),keyboard=/^key/.test(event?.type);
 if(keyboard&&inField&&(event.key.length===1||event.key==='Backspace'||action===0||action===2))return;
 if(keyboard)event.preventDefault();
 if(typeof action==='number')return signMove(action);
 if(action==='start')return signSave();
 if(action==='back'){
  if(keyboard)return signBack();
  if(signField.value){signType('del');signDeleted=performance.now();return}
  // the last delete is often one press too many
  if(performance.now()-signDeleted<700)return;
  if(signField.id==='signphone'&&signGet('#signname').value){signField=signGet('#signname');signMark();return signHome()}
  return signBack()
 }
 if(action!=='press')return;
 if(!inField){if(signBox.contains(now))now.click();else signHome();return}
 if(!keyboard)return signHome();
 if(now.id==='signname')signGet('#signphone').focus();else signSave()
}
function signMove(d){
 const row=q=>[...signBox.querySelectorAll(q)].filter(b=>!b.disabled&&b.getClientRects().length);
 const beside=signGet('#signname').offsetTop===signGet('#signphone').offsetTop;
 const rows=[...beside?['input']:['#signname','#signphone'],'.k0','.k1','.k2','.k3','.k4','.signends button'].map(row).filter(r=>r.length);
 const now=document.activeElement,r=rows.findIndex(r=>r.includes(now));
 if(r<0)return signHome();
 let to;
 if(d===0||d===2){const n=rows[r].length;to=rows[r][(rows[r].indexOf(now)+(d?n-1:1))%n]}
 else{
  const middle=b=>{const q=b.getBoundingClientRect();return q.left+q.width/2},x=middle(now);
  to=[...rows[r+(d===1?1:-1)]||[now]].sort((a,b)=>Math.abs(middle(a)-x)-Math.abs(middle(b)-x))[0]
 }
 to.focus({preventScroll:true});to.scrollIntoView({block:'nearest'})
}
