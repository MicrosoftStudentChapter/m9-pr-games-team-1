// keyboard, touch and controller
let inputMode='keyboard',menuGuard=0;
const keys={arrowright:0,d:0,arrowdown:1,s:1,arrowleft:2,a:2,arrowup:3,w:3};
const inPlay=()=>!dialog.open&&['PLAYING','READY_COUNTDOWN'].includes(state);
function setMode(m,pointer=false){
 document.body.classList.toggle('pointer',pointer);
 if(m===inputMode&&document.body.dataset.input)return;
 inputMode=m;document.body.dataset.input=m;prompts()
}
// held directions, newest last. a press is turned into a map direction once,
// so holding left makes one left turn and not circles
const heldDirs=[];
function hold(id,key,pressed){
 let h=heldDirs.find(h=>h.id===id);
 if(h&&!pressed)return;
 if(h)heldDirs.splice(heldDirs.indexOf(h),1);
 heldDirs.push(h={id,done:true});
 if(!pressed||!inPlay())return;
 const p=round.p;expire();
 h.d=worldDir(p,key);h.from=p.d;h.done=false;
 steer(p,h.d);expire()
}
// after any turn the old presses mean nothing. running forward has nothing left to do
function expire(){for(const h of heldDirs)if(h.from!==round.p.d||h.d===round.p.d)h.done=true}
function drop(id){
 const i=heldDirs.findIndex(h=>h.id===id);if(i<0)return;
 heldDirs.splice(i,1);keepWish()
}
// steer the newest again every frame until it is taken
function keepWish(){
 if(!heldDirs.length||!inPlay())return;
 expire();const h=heldDirs.at(-1);if(!h.done)steer(round.p,h.d)
}
// button hints for each device
const cap=(t,c='')=>'<kbd class="'+c+'">'+t+'</kbd>',padA=cap('A','a'),padB=cap('B','b'),padX=cap('X','x'),padY=cap('Y','y'),dpad=cap('D-PAD');
const howRow=(k,t)=>'<span>'+k+'</span><span>'+t+'</span>';
const hints={
 keyboard:{
  home:cap('↑ ↓ ← →')+'or'+cap('WASD')+'move'+cap('ENTER')+'select',
  runner:cap('← →')+'choose'+cap('ENTER')+'start'+cap('ESC')+'back',
  menu:cap('↑ ↓')+'move'+cap('ENTER')+'select'+cap('ESC')+'back',
  features:cap('↑ ↓')+'move'+cap('← →')+'change'+cap('ESC')+'back',
  letters:'Type, or use'+cap('↑ ↓ ← →')+cap('ENTER')+'save'+cap('ESC')+'skip',
  result:cap('ENTER')+'select'+cap('ESC')+'main menu',
  help:howRow(cap('W')+cap('↑'),'Run forward')+howRow(cap('A')+cap('D')+cap('← →'),'Turn at the next opening')+howRow(cap('S')+cap('↓'),'Turn around')+howRow('Press early','The turn waits for its opening')+howRow(cap('SPACE'),'Ability: Glitch boosts, Shadow phases')+howRow(cap('M'),'Change the map')+howRow(cap('P'),'Pause')
 },
 gamepad:{
  home:dpad+'move'+padA+'select'+padY+'features',
  runner:dpad+'choose'+padA+'start'+padB+'back',
  menu:dpad+'move'+padA+'select'+padB+'back',
  features:dpad+'move and change'+padB+'back',
  letters:dpad+'change letters'+padA+'save'+padB+'skip'+cap('START')+'try again',
  result:padA+'select'+padB+'main menu',
  help:howRow(dpad+'↑','Run forward')+howRow(dpad+'← →','Turn at the next opening')+howRow(dpad+'↓','Turn around')+howRow('Press early','The turn waits for its opening')+howRow(padA,'Ability: Glitch boosts, Shadow phases')+howRow(padX,'Change the map')+howRow(cap('START'),'Pause')
 },
 touch:{
  help:howRow('Swipe up','Run forward')+howRow('Swipe left or right','Turn at the next opening')+howRow('Swipe down','Turn around')+howRow('Swipe early','The turn waits for its opening')+howRow('Tap the ability','Glitch boosts, Shadow phases')+howRow('Tap Ⅱ','Pause')
 }
};
const hint=name=>'<div class="hint for-'+name+'" data-hint="'+name+'">'+(hints[inputMode][name]||'')+'</div>';
function prompts(){document.querySelectorAll('[data-hint]').forEach(el=>el.innerHTML=hints[inputMode][el.dataset.hint]||'')}
let toastTimer;
function toast(text){
 const el=$('#toast');el.textContent=text;
 // reopen so it sits above dialogs
 if(el.showPopover){if(el.matches(':popover-open'))el.hidePopover();el.showPopover()}
 el.classList.add('on');clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>{el.classList.remove('on');el.hidePopover?.()},2400)
}

// menu focus: go to the nearest button that way
function navItems(){
 return (dialog.open?[dialog]:[screenEl,$('header')]).flatMap(el=>[...el.querySelectorAll('button')]).filter(b=>!b.disabled&&b.tabIndex>=0&&b.getClientRects().length)
}
function navFocus(){
 if(inPlay()){document.activeElement?.blur();return}
 const root=dialog.open?dialog:screenEl;
 (root.querySelector('#initials,.selected,.row')||root.querySelector('.primary')||root.querySelector('button'))?.focus({preventScroll:true})
}
// 40px so near ties keep the first one
function nearest(from,items,d){
 const middle=b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]};
 const [x,y]=middle(from),[dx,dy]=dirs[d];let best,score=Infinity,far,edge=-4;
 for(const b of items){
  if(b===from)continue;
  const [bx,by]=middle(b),along=(bx-x)*dx+(by-y)*dy,side=Math.abs((bx-x)*dy)+Math.abs((by-y)*dx);
  if(dx&&side>40)continue;
  if(along>4&&along+side*2<score-40){score=along+side*2;best=b}
  if(along<edge){edge=along;far=b}
 }
 return best||far
}
// no menu input while a round is ending
const waiting=()=>performance.now()<menuGuard||['WON','LOST'].includes(state)&&!round.shown;
function navMove(d){
 if(waiting())return;
 if(asking())return moveLetter(d);
 const items=navItems(),now=document.activeElement,i=items.indexOf(now);
 if(i<0)return navFocus();
 let to;
 if(dialog.open){
  if(now.dataset.k&&(d===0||d===2))return changeFeature(now.dataset.k,d?-1:1);
  to=items[(i+(d<2?1:items.length-1))%items.length]
 }else to=nearest(now,items,d);
 if(!to)return;
 if(to.matches('.card')&&!now.matches('.card'))to=$('.selected')||to;
 to.focus({preventScroll:true});to.scrollIntoView({block:'nearest'});
 if(to.matches('.card'))pick(Number(to.dataset.i))
}
function navPress(){
 if(waiting())return;
 const now=document.activeElement;
 if(asking()&&(now.tagName!=='BUTTON'||now.closest('#initials'))){submit();fx('ui');return}
 if(!navItems().includes(now))return navFocus();
 if(now.matches('.card')){start();fx('ui')}else now.click()
}
function navBack(){
 if(waiting())return;
 if(dialog.open){if(dialog.querySelector('[data-do=resume]'))resume();else closeBox()}
 else if(state==='CHARACTER_SELECTION'||round?.shown)menu();
 else return;
 fx('ui')
}

window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 const k=e.key.toLowerCase(),d=keys[k];
 setMode('keyboard');unlock();if(d!=null)hold(k,d,!e.repeat);
 if(inPlay()){
  if(d!=null||k===' '||k==='escape')e.preventDefault();
  if(e.repeat)return;
  if(k===' ')actions.ability();
  else if(k==='m')cycleMap();
  else if(k==='p'||k==='escape')pause();
  return
 }
 if(asking()){
  if(/^[a-z0-9]$/.test(k)){e.preventDefault();if(!e.repeat)typeLetter(k.toUpperCase());return}
  if(k==='backspace'){e.preventDefault();moveLetter(2);return}
  if(k===' '&&!document.activeElement.matches('[data-do=submit],[data-do=close]')){e.preventDefault();return}
 }
 if(d!=null){e.preventDefault();if(!e.repeat||!heldDirs.find(h=>h.id===k)?.old)navMove(d)}
 else if(k==='enter'||k===' '){e.preventDefault();if(!e.repeat)navPress()}
 else if(k==='escape'){e.preventDefault();if(!e.repeat)navBack()}
 else if(k==='p'&&state==='PAUSED'&&!e.repeat)resume()
});
window.addEventListener('keyup',e=>{
 // mac hides keyups while cmd is down
 if(e.key==='Meta')heldDirs.length=0;else drop(e.key.toLowerCase())
});
// space already worked on keydown, don't click twice
window.addEventListener('keyup',e=>{if(e.key===' '&&document.activeElement.tagName==='BUTTON')e.preventDefault()});
for(const type of ['pointerdown','pointermove'])window.addEventListener(type,e=>{
 if(type==='pointermove'&&Math.abs(e.movementX)+Math.abs(e.movementY)<3)return;
 setMode(e.pointerType==='mouse'?'keyboard':'touch',true)
},true);

// controller: d-pad, A B X Y and start. sticks and bumpers are ignored
const padButtons=[0,1,2,3,9,12,13,14,15],padSteer={12:3,13:1,14:2,15:0},padHeld={};
let padSync=false,padRepeat=0,padOwner=0,padNext=0;
function padPoll(ms){
 requestAnimationFrame(padPoll);
 let list=[];try{list=navigator.getGamepads?.()||[]}catch{}
 for(let i=0;i<Math.max(4,list.length);i++){
  const g=list[i],known=i in padHeld;
  if(!g||!g.connected){if(known){delete padHeld[i];for(const b in padSteer)drop(i+':'+b);padGone()}continue}
  let now=0;for(const b of padButtons)if(g.buttons[b]?.pressed)now|=1<<b;
  const hit=now&~(padHeld[i]||0);padHeld[i]=now;
  // first press only wakes the controller
  if(!known||padSync){if(!known)padFound();if(now)padWake();padRepeat=0;continue}
  for(const b in padSteer)now>>b&1?hold(i+':'+b,padSteer[b],hit>>b&1):drop(i+':'+b);
  if(hit){
   setMode('gamepad');padWake();padRepeat=0;
   for(const b of padButtons)if(hit>>b&1){
    if(b>9&&!inPlay()){padRepeat=b;padOwner=i;padNext=ms+400}
    padPress(b)
   }
  }else if(padRepeat&&padOwner===i){
   if(inPlay()||!(now>>padRepeat&1))padRepeat=0;
   else if(ms>=padNext){padNext=ms+120;padPress(padRepeat)}
  }
 }
 padSync=false;keepWish()
}
function padPress(b){
 const d=padSteer[b];
 if(inPlay()){
  if(b===0)actions.ability();
  else if(b===2)cycleMap();
  else if(b===9)pause();
  return
 }
 if(d!=null)navMove(d);
 else if(b===0)navPress();
 else if(b===1)navBack();
 else if(b===3){if(dialog.open&&$('.feat'))navBack();else if(state==='PAUSED'||state==='MENU'&&!dialog.open){features();fx('ui')}}
 else if(b===9){if(state==='PAUSED')resume();else if(round?.shown&&!waiting())begin()}
}
let soundAsked=false;
function padWake(){
 unlock();
 // some browsers want a key or click before sound
 if(!soundAsked){soundAsked=true;setTimeout(()=>{if(ac?.state==='suspended'&&(music||sfx))toast('PRESS ANY KEY FOR SOUND')},2600)}
}
function padFound(){setMode('gamepad');if(!inPlay()&&!navItems().includes(document.activeElement))navFocus();toast('CONTROLLER CONNECTED')}
function padGone(){
 padRepeat=0;if(!Object.keys(padHeld).length&&inputMode==='gamepad')setMode('keyboard');
 pause();toast('CONTROLLER DISCONNECTED')
}
// no stuck buttons after alt-tab
function letGo(){padSync=true;padRepeat=0;heldDirs.length=0;touch=null}
window.addEventListener('blur',letGo);window.addEventListener('focus',letGo);
