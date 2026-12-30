// name and phone number before a game. the organiser page uses the first half too
let visitor=null; // {name,phone,ok,at} of the person playing, or null
const visitorKeyName='pixelpanic.space3d.visitors';
// your own web address, if the game gets one. never a shared host:
// pages of other people on the same address could read the list
const ownHosts=[];
const canSave=()=>location.protocol==='file:'||['localhost','127.0.0.1',...ownHosts].includes(location.hostname);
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
// local date and time, 2026-01-31 14:05
function visitorTime(d=new Date()){
 const two=n=>String(n).padStart(2,'0');
 return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())+' '+two(d.getHours())+':'+two(d.getMinutes())
}
// both throw when the browser gives us no storage, or when it is full
function readVisitors(){
 const list=JSON.parse(localStorage.getItem(visitorKeyName)||'[]');
 if(!Array.isArray(list))throw Error('not a list');
 return list
}
function writeVisitors(list){localStorage.setItem(visitorKeyName,JSON.stringify(list))}
const findVisitor=phone=>{try{return readVisitors().find(v=>v.phone===phone)}catch{}};
// the same phone again updates its row: new name, newest answer, first date
function saveVisitor(name,phone,ok){
 if(!canSave())return null;
 try{
  const list=readVisitors();let v=list.find(v=>v.phone===phone);
  if(v){v.name=name;v.ok=!!ok}
  else list.push(v={name,phone,ok:!!ok,at:visitorTime(),games:0,best:0});
  writeVisitors(list);return v
 }catch{return null}
}
// after each round. someone deleted on the organiser page stays deleted
function noteGame(score){
 if(!visitor||!canSave())return false;
 try{
  const list=readVisitors(),v=list.find(v=>v.phone===visitor.phone);if(!v)return false;
  v.games=(v.games||0)+1;v.best=Math.max(v.best||0,Math.round(score)||0);
  writeVisitors(list);return true
 }catch{return false}
}
function clearVisitor(){visitor=null}

// the page
let signBox=null,signDone,signField,signLowered='',signDeleted=0,signIdle;
const visitorOpen=()=>!!signBox;
const signGet=q=>signBox.querySelector(q);
const signLetters=['1234567890','QWERTYUIOP',"ASDFGHJKL'",'ZXCVBNM.-+'];
function askVisitor(done){
 clearVisitor();closeVisitor();
 if(!canSave())return done();
 signDone=done;signLowered='';
 const key=(k,row,label=k)=>'<button tabindex="-1" class="k'+row+'" data-key="'+k+'">'+label+'</button>';
 const field=(id,label,more)=>'<label for="'+id+'">'+label+'</label><input id="'+id+'" autocomplete="off" autocorrect="off" spellcheck="false" aria-describedby="signerror" '+more+'>';
 signBox=document.createElement('div');signBox.id='signup';
 signBox.innerHTML='<section role="dialog" aria-label="Sign up"><h1>WHO IS PLAYING?</h1><div class="signform">'
  +field('signname','NAME','type="text" maxlength="80" autocapitalize="words" enterkeyhint="next"')
  +field('signphone','PHONE NUMBER','type="tel" maxlength="24" enterkeyhint="done" placeholder="90000 00001"')
  +'<p id="signerror" role="alert"></p><div class="signkeys">'+signLetters.map((row,i)=>[...row].map(k=>key(k,i)).join('')).join('')+key(' ',4,'SPACE')+key('del',4,'DELETE')+key('next',4,'NEXT')+'</div>'
  +'<p class="signnote"></p><label class="signtick"><input id="signok" type="checkbox"><span>Send me hackathon updates on WhatsApp</span></label></div>'
  +'<div class="signends"><button class="primary signsave"><i class="tri"></i>SAVE AND PLAY</button><button class="second signskip">SKIP</button></div>'
  +'<div class="hint signhint-key"><kbd>ENTER</kbd>next, then save<kbd>↑ ↓</kbd>move<kbd>ESC</kbd>skip</div><div class="hint signhint-pad"><kbd>D-PAD</kbd>move<kbd class="a">A</kbd>type<kbd class="b">B</kbd>delete, or skip when empty<kbd>START</kbd>save</div></section>';
 const event=typeof eventInfo==='undefined'?'':eventInfo.name;
 signGet('.signnote').textContent='We use this to send you messages about '+(event||'the hackathon')+' on WhatsApp, only if you tick the box.';
 document.body.append(signBox);document.body.classList.add('signing');
 signField=signGet('#signname');signMark();
 signBox.addEventListener('focusin',e=>{if(e.target.matches('#signname,#signphone')){signField=e.target;signMark()}});
 signBox.addEventListener('input',e=>{if(e.target.id!=='signok')signError('')});
 // a click beside the fields must not take the focus away
 signBox.addEventListener('mousedown',e=>{if(!e.target.closest('input,label'))e.preventDefault()});
 signBox.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.key)signType(b.dataset.key);else if(b.matches('.signsave'))signSave();else signClose()
 });
 window.addEventListener('keydown',signTyping,true);window.addEventListener('pointerdown',signWake,true);signWake();
 // a phone would cover the page with its keyboard right away
 if(signMode()==='gamepad')signGet('[data-key=Q]').focus();else if(signMode()!=='touch')signField.focus()
}
const signMode=()=>typeof inputMode==='undefined'?'keyboard':inputMode;
// hides the page without calling done
function closeVisitor(){
 if(!signBox)return;
 clearTimeout(signIdle);window.removeEventListener('keydown',signTyping,true);window.removeEventListener('pointerdown',signWake,true);
 signBox.remove();signBox=null;document.body.classList.remove('signing')
}
function signClose(){const done=signDone;closeVisitor();done()}
// nobody there: a half typed number must not stay on the screen
function signWake(){
 clearTimeout(signIdle);signIdle=setTimeout(()=>{
  signGet('#signname').value=signGet('#signphone').value='';signGet('#signok').checked=false;signLowered='';signError('');
  signField=signGet('#signname');signMark();if(signBox.contains(document.activeElement))(signMode()==='gamepad'?signGet('[data-key=Q]'):signField).focus()
 },60000)
}
// real typing goes to the field and nowhere else, so W A S D stay letters
function signTyping(e){
 signWake();if(e.ctrlKey||e.metaKey||e.altKey)return;
 const types=e.key.length===1||e.key==='Backspace',now=document.activeElement;
 if(types&&(!signBox.contains(now)||now.dataset.key))signField.focus();
 if(e.isComposing||document.activeElement===signField&&(types||e.key==='ArrowLeft'||e.key==='ArrowRight')){
  e.stopPropagation();if(typeof setMode==='function')setMode('keyboard')
 }
}
function signMark(){
 const phone=signField.id==='signphone';
 for(const f of signBox.querySelectorAll('#signname,#signphone'))f.classList.toggle('on',f===signField);
 for(const b of signBox.querySelectorAll('[data-key]'))b.disabled=phone&&!/^(\d|\+|del|next)$/.test(b.dataset.key);
 signGet('[data-key=next]').textContent=phone?'DONE':'NEXT'
}
function signError(text,field){
 signGet('#signerror').textContent=text;
 for(const f of signBox.querySelectorAll('input'))f.removeAttribute('aria-invalid');
 if(!field)return;
 field.setAttribute('aria-invalid','true');
 if(field.id==='signok')return field.focus();
 signField=field;signMark();
 if(signMode()==='gamepad')signGet(field.id==='signphone'?'[data-key="9"]':'[data-key=Q]').focus();else field.focus()
}
function signType(k){
 const f=signField,phone=f.id==='signphone';
 if(k==='next'){
  if(phone)return signGet('#signok').focus();
  signField=signGet('#signphone');signMark();return signGet('[data-key="9"]').focus()
 }
 signError('');
 if(k==='del'){f.value=[...f.value].slice(0,-1).join('');return}
 if(f.value.length>=(phone?20:40)||k===' '&&(!f.value||f.value.endsWith(' ')))return;
 // capitals at the start of each word
 f.value+=/(^|[ '.-])$/.test(f.value)?k:k.toLowerCase()
}
function signSave(){
 const nameBox=signGet('#signname'),phoneBox=signGet('#signphone'),tick=signGet('#signok'),name=cleanName(nameBox.value),phone=cleanPhone(phoneBox.value);
 if(!name)return signError('Please type your name, 2 to 40 characters. Or press SKIP to just play.',nameBox);
 if(!phone)return signError('Please check the number: 10 digits, starting with 6, 7, 8 or 9. Other countries start with +.',phoneBox);
 // they said yes before. say so once instead of dropping it quietly
 if(!tick.checked&&signLowered!==phone&&findVisitor(phone)?.ok){
  signLowered=phone;return signError('This number gets our updates now. Tick the box to keep them, or save again to stop them.',tick)
 }
 const v=saveVisitor(name,phone,tick.checked);
 if(!v)return signError('This could not be saved, the storage of this browser is full or turned off. Please tell the people at the stall, or press SKIP to play.',phoneBox);
 visitor={name:v.name,phone:v.phone,ok:v.ok,at:v.at};signClose()
}
// input.js sends every key and controller action here while the page is open.
// event is there for a real keyboard only
function visitorKey(action,event){
 if(!signBox||event?.isComposing)return;
 signWake();
 const now=document.activeElement,inField=now===signGet('#signname')||now===signGet('#signphone'),keyboard=/^key/.test(event?.type);
 if(keyboard&&inField&&(event.key.length===1||event.key==='Backspace'||action===0||action===2))return;
 if(keyboard)event.preventDefault();
 if(typeof action==='number')return signMove(action);
 if(action==='start')return signSave();
 if(action==='back'){
  if(keyboard)return signClose();
  if(signField.value){signType('del');signDeleted=performance.now();return}
  // the last delete is often one press too many
  if(performance.now()-signDeleted<700)return;
  if(signField.id==='signphone'&&signGet('#signname').value){signField=signGet('#signname');signMark();return signGet('[data-key=Q]').focus()}
  return signClose()
 }
 if(action!=='press')return;
 if(!inField){if(signBox.contains(now))now.click();else signMove(1);return}
 if(!keyboard)return signGet(now.id==='signphone'?'[data-key="9"]':'[data-key=Q]').focus();
 if(now.id==='signname')signGet('#signphone').focus();else signSave()
}
function signMove(d){
 const row=q=>[...signBox.querySelectorAll(q)].filter(b=>!b.disabled&&b.getClientRects().length);
 const rows=['#signname','#signphone','.k0','.k1','.k2','.k3','.k4','#signok','.signends button'].map(row).filter(r=>r.length);
 const now=document.activeElement,r=rows.findIndex(r=>r.includes(now));
 if(r<0)return(signMode()==='gamepad'?signGet('[data-key="'+(signField.id==='signphone'?9:'Q')+'"]'):signField).focus();
 let to;
 if(d===0||d===2){const n=rows[r].length;to=rows[r][(rows[r].indexOf(now)+(d?n-1:1))%n]}
 else{
  const middle=b=>{const q=b.getBoundingClientRect();return q.left+q.width/2},x=middle(now);
  to=[...rows[r+(d===1?1:-1)]||[now]].sort((a,b)=>Math.abs(middle(a)-x)-Math.abs(middle(b)-x))[0]
 }
 to.focus({preventScroll:true});to.scrollIntoView({block:'nearest'})
}
