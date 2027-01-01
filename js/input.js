// keyboard, touch and controller
let inputMode='keyboard',menuGuard=0;
const keys={arrowright:0,d:0,arrowdown:1,s:1,arrowleft:2,a:2,arrowup:3,w:3};
const inPlay=()=>!dialog.open&&['PLAYING','READY_COUNTDOWN'].includes(state);
function setMode(m,pointer=false){
 document.body.classList.toggle('pointer',pointer);
 if(m===inputMode&&document.body.dataset.input)return;
 inputMode=m;document.body.dataset.input=m;prompts()
}
// The last direction pressed. It is turned into a maze direction once and steered with
// until the runner takes it or the key is let go. Older keys never come back.
let pushed=null;
const downKeys=new Set();let oldKeys=new Set();
function push(id,key){
 const p=round.p;pushed={id,d:worldDir(p,key),from:p.d};
 steer(p,pushed.d);settle()
}
function settle(){if(pushed&&(pushed.from!==round.p.d||pushed.d===round.p.d))pushed=null}
function keepWish(){
 if(!pushed||!inPlay())return;
 settle();if(pushed)steer(round.p,pushed.d)
}
function drop(id){if(pushed?.id===id)pushed=null}
// a press on the stall screen only opens the menu, and one in the replay only skips it
const inReplay=()=>state==='LOST'&&!round.shown&&typeof round.replay==='number'&&round.replay<2;
function anyPress(){
 idleFrom=performance.now();
 if(state==='DEMO'){unlock();menu();fx('ui');oldKeys=new Set(downKeys);return true}
 return skipReplay()
}
// back to the stall screen when nobody is there, see idle in js/settings.js
let idleFrom=0;
function idleCheck(){
 const idle=performance.now()-idleFrom;
 if(adminOpen()){idleFrom=performance.now();return} // it locks itself
 if(visitorOpen()){if(idle>60000){closeVisitor();setting('idle')?attract():menu()}return}
 if(state==='DEMO'||state==='PAUSED'||inPlay()||round&&!round.shown)return;
 if(setting('idle')&&idle>setting('idle')*1000)attract()
}
// controller vibration: [start, length, light motor, heavy motor], times in ms
const rumbles={
 crystal:[[0,150,.9,.4]],near:[[0,190,1,.5]],shield:[[0,260,.9,.7]],hit:[[0,420,1,1]],caught:[[0,750,1,1]],
 win:[[0,160,.8,.6],[240,160,.9,.8],[480,450,1,1]],heart:[[0,120,.4,.7],[190,110,.3,.5]],test:[[0,900,1,1]]
};
let padUsed=-1,rumbleEnd=0,rumbleId=0;
function buzz(kind){
 const now=performance.now(),list=rumbles[kind];
 if(!list||!setting('vibration')||inputMode!=='gamepad'||state==='DEMO')return;
 if(kind==='heart'&&now<rumbleEnd)return; // never cuts a stronger one short
 const id=++rumbleId,[at,len]=list.at(-1);if(kind!=='heart')rumbleEnd=now+at+len;
 for(const [at,len,weak,strong] of list)at?setTimeout(()=>{if(id===rumbleId)rumble(len,weak,strong)},at):rumble(len,weak,strong)
}
function rumble(duration,weakMagnitude,strongMagnitude){
 // not every controller or browser can do it
 try{navigator.getGamepads()[padUsed]?.vibrationActuator?.playEffect?.('dual-rumble',{startDelay:0,duration,weakMagnitude,strongMagnitude})?.catch(()=>{})}catch{}
}
// button hints for each device
const cap=(t,c='')=>'<kbd class="'+c+'">'+t+'</kbd>',padA=cap('A','a'),padB=cap('B','b'),padX=cap('X','x'),padY=cap('Y','y'),dpad=cap('D-PAD');
const howRow=(k,t)=>'<span>'+k+'</span><span>'+t+'</span>';
const hints={
 keyboard:{
  home:cap('↑ ↓ ← →')+'or'+cap('WASD')+'move'+cap('ENTER')+'select',
  runner:cap('← →')+'choose'+cap('ENTER')+'continue'+cap('ESC')+'back',
  keys:cap('↑')+'run'+cap('← →')+'turn'+cap('↓')+'turn around'+cap('SPACE')+'ability',
  stall:'PRESS ANY BUTTON',
  info:cap('ESC')+'back',
  skies:cap('↑ ↓ ← →')+'look'+cap('ENTER')+'choose'+cap('ESC')+'back',
  menu:cap('↑ ↓')+'move'+cap('ENTER')+'select'+cap('ESC')+'back',
  features:cap('↑ ↓')+'move'+cap('← →')+'change'+cap('Q E')+'page'+cap('ESC')+'back',
  result:cap('ENTER')+'select'+cap('ESC')+'main menu',
  help:howRow(cap('W')+cap('↑'),'Run forward')+howRow(cap('A')+cap('D')+cap('← →'),'Turn at the next opening or corner')+howRow(cap('S')+cap('↓'),'Turn around')+howRow('Press early','Keeps one turn ready')+howRow(cap('SPACE'),'Use your ability, Boost or Phase')+howRow(cap('M'),'Change the map')+howRow(cap('P'),'Pause')
 },
 gamepad:{
  home:dpad+'move'+padA+'select'+padY+'features',
  runner:dpad+'choose'+padA+'continue'+padB+'back',
  keys:dpad+'↑ run　← → turn　↓ turn around'+padA+'ability',
  stall:'PRESS ANY BUTTON',
  info:padB+'back',
  skies:dpad+'look'+padA+'choose'+padB+'back',
  menu:dpad+'move'+padA+'select'+padB+'back',
  features:dpad+'move and change'+cap('LB RB')+'page'+padB+'back',
  result:padA+'select'+padB+'main menu',
  help:howRow(dpad+'↑','Run forward')+howRow(dpad+'← →','Turn at the next opening or corner')+howRow(dpad+'↓','Turn around')+howRow('LEFT STICK','Same as the D-pad')+howRow('Press early','Keeps one turn ready')+howRow(padA,'Use your ability, Boost or Phase')+howRow(padX,'Change the map')+howRow(cap('START'),'Pause')
 },
 touch:{
  keys:'Swipe up to run, left or right to turn, down to turn around',
  stall:'TAP TO PLAY',
  help:howRow('Swipe up','Run forward')+howRow('Swipe ← →','Turn at the next opening or corner')+howRow('Swipe down','Turn around')+howRow('Swipe early','Keeps one turn ready')+howRow('Tap the ability','Boost or Phase')+howRow('Tap Ⅱ','Pause')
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
 (root.querySelector(dialog.open?'.row':'.selected')||root.querySelector('.primary')||root.querySelector('button'))?.focus({preventScroll:true})
}
// going up or down, a button above or below counts as straight ahead even if it is wider
function nearest(from,items,d){
 const middle=b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width/2]};
 const [x,y,half]=middle(from),[dx,dy]=dirs[d];let best,score=Infinity,far,edge=-4;
 for(const b of items){
  if(b===from)continue;
  const [bx,by,wide]=middle(b),along=(bx-x)*dx+(by-y)*dy,away=Math.abs(bx-x);
  const side=dx?Math.abs(by-y):Math.max(0,away-half-wide)+away*.05;
  if(dx&&side>40)continue;
  if(along>4&&along+side*2<score-4){score=along+side*2;best=b}
  if(along<edge){edge=along;far=b}
 }
 return best||far
}
// no menu input while a round is ending
const waiting=()=>performance.now()<menuGuard||['WON','LOST'].includes(state)&&!round.shown;
function navMove(d){
 if(waiting())return;
 const items=navItems(),now=document.activeElement,i=items.indexOf(now);
 if(i<0)return navFocus();
 let to;
 if(now.matches('.tab')&&d%2===0)return stepTab(d?-1:1);
 if(now.dataset.k&&(d===0||d===2))return changeFeature(now.dataset.k,d?-1:1);
 if(state==='INFO'&&!dialog.open&&d%2){screenEl.firstChild.scrollBy({top:d===1?140:-140,behavior:'smooth'});return}
 if(dialog.open&&!$('.skies')){
  to=items[(i+(d<2?1:items.length-1))%items.length]
 }else if(now.matches('.card')&&d%2===0){
  // cards go one by one, also when they stand in two rows
  const cards=items.filter(b=>b.matches('.card'));to=cards[(cards.indexOf(now)+(d?cards.length-1:1))%cards.length]
 }else to=nearest(now,items,d);
 if(!to)return;
 if(to.matches('.card')&&!now.matches('.card'))to=$('.selected')||to;
 if(to.matches('.sky'))markSky(now.matches('.sky')?to:to=$('.sky.on'));
 to.focus({preventScroll:true});to.scrollIntoView({block:'nearest'});
 if(to.matches('.card'))actions[to.dataset.do](Number(to.dataset.i))
}
function navPress(){
 if(waiting())return;
 const now=document.activeElement;
 if(!navItems().includes(now))return navFocus();
 if(now.matches('.card')){nextPage();fx('ui')}else now.click()
}
function navBack(){
 if(waiting())return;
 if(dialog.open){if(dialog.querySelector('[data-do=resume]'))resume();else if(dialog.querySelector('.skies'))stageBack();else closeBox()}
 else if(state==='ABILITY_SELECTION')select();
 else if(['CHARACTER_SELECTION','INFO'].includes(state)||round?.shown)menu();
 else return;
 fx('ui')
}

// the sign up page gets these keys, everything else is typed into its fields
const formKeys={arrowright:0,arrowdown:1,arrowleft:2,arrowup:3,enter:'press',escape:'back'};
window.addEventListener('keydown',e=>{
 if(adminOpen()){if(e.key==='Escape')closeAdmin();return}
 idleFrom=performance.now();
 if(e.ctrlKey||e.metaKey||e.altKey||/^F\d+$/.test(e.key))return;
 const k=e.key.toLowerCase(),d=keys[k];
 setMode('keyboard');unlock();downKeys.add(k);
 if(visitorOpen()){const a=formKeys[k];if(a!=null&&!(e.repeat&&isNaN(a)))visitorKey(a,e);return}
 if(!e.repeat&&anyPress()){e.preventDefault();return}
 if(inPlay()){
  if(d!=null||k===' '||k==='escape')e.preventDefault();
  if(e.repeat)return;
  if(d!=null)push(k,d);
  else if(k===' ')actions.ability();
  else if(k==='m')cycleMap();
  else if(k==='p'||k==='escape')pause();
  return
 }

 if((k==='q'||k==='e')&&$('.tabs')){if(!e.repeat)stepTab(k==='q'?-1:1);return}
 if(d!=null){e.preventDefault();if(!e.repeat||!oldKeys.has(k))navMove(d)}
 else if(k==='enter'||k===' '){e.preventDefault();if(!e.repeat)navPress()}
 else if(k==='escape'){e.preventDefault();if(!e.repeat)navBack()}
 else if(k==='p'&&state==='PAUSED'&&!e.repeat)resume()
});
window.addEventListener('keyup',e=>{
 const k=e.key.toLowerCase();downKeys.delete(k);oldKeys.delete(k);drop(k);
 // mac hides keyups while cmd is down
 if(k==='meta'){downKeys.clear();oldKeys.clear();pushed=null}
});
// space already worked on keydown, don't click twice
window.addEventListener('keyup',e=>{if(e.key===' '&&!visitorOpen()&&document.activeElement.tagName==='BUTTON')e.preventDefault()});
for(const type of ['pointerdown','pointermove'])window.addEventListener(type,e=>{
 if(type==='pointermove'&&Math.abs(e.movementX)+Math.abs(e.movementY)<3)return;
 idleFrom=performance.now();
 setMode(e.pointerType==='mouse'?'keyboard':'touch',true);
 if(type==='pointerdown'){usedUp=anyPress();if(usedUp)e.stopPropagation()}
},true);
// the click that belongs to a press that is already used
let usedUp=false;
window.addEventListener('click',e=>{if(usedUp&&e.detail){usedUp=false;e.stopPropagation();e.preventDefault()}},true);

// controller: d-pad, A B X Y and start. the bumpers change the page in Features
const padButtons=[0,1,2,3,4,5,9,12,13,14,15],padMask=padButtons.reduce((m,b)=>m|1<<b,0),padSteer={12:3,13:1,14:2,15:0},padHeld={};
let padSync=false,padRepeat=0,padOwner=0,padNext=0;
// left stick works like the D-pad. it has to go back a bit before it lets go,
// and a new direction must be clear, so a shaky diagonal stays one press
const sticks={};
function stickButton(i,g){
 const x=g.axes?.[0]||0,y=g.axes?.[1]||0,w=Math.abs(x),h=Math.abs(y),old=sticks[i]||0;
 if(Math.max(w,h)<(old?.4:.55))return sticks[i]=0;
 const now=w>h?x>0?15:14:y>0?13:12;
 if(old&&now!==old&&Math.max(w,h)<Math.min(w,h)*1.4)return old;
 return sticks[i]=now
}
function padPoll(ms){
 requestAnimationFrame(padPoll);
 let list=[];try{list=navigator.getGamepads?.()||[]}catch{}
 for(let i=0;i<Math.max(4,list.length);i++){
  const g=list[i],known=i in padHeld;
  if(!g||!g.connected){if(known){delete padHeld[i];delete sticks[i];if(pushed?.id[0]==i)pushed=null;padGone()}continue}
  let now=0;g.buttons.forEach((b,j)=>{if(b.pressed)now|=1<<j});
  const tilt=stickButton(i,g),byStick=tilt&&!(now>>tilt&1);if(tilt)now|=1<<tilt;
  let hit=now&~(padHeld[i]||0);padHeld[i]=now;if(now){idleFrom=performance.now();padUsed=i}
  // first press only wakes the controller
  if(!known||padSync){if(!known){padFound();if(now&&!visitorOpen())anyPress()}if(now)padWake();padRepeat=0;continue}
  for(const b in padSteer)if(!(now>>b&1))drop(i+':'+b);
  if(hit&&!visitorOpen()&&anyPress()){setMode('gamepad');padWake();padRepeat=0;continue}
  hit&=padMask;
  if(hit){
   setMode('gamepad');padWake();padRepeat=0;
   for(const b of padButtons)if(hit>>b&1){
    if(b>9&&!inPlay()){padRepeat=b;padOwner=i;padNext=ms+400}
    // pushing the stick back to forward must not cancel a waiting turn
    if(byStick&&b===12&&tilt===12&&inPlay()&&round.p.moving)continue;
    padPress(b,i+':'+b)
   }
  }else if(padRepeat&&padOwner===i){
   if(inPlay()||!(now>>padRepeat&1))padRepeat=0;
   else if(ms>=padNext){padNext=ms+120;padPress(padRepeat)}
  }
 }
 padSync=false;keepWish();idleCheck()
}
function padPress(b,id){
 if(adminOpen()){if(b===1)closeAdmin();return}
 const d=padSteer[b];
 if(visitorOpen()){const a=d??{0:'press',1:'back',9:'start'}[b];if(a!=null)visitorKey(a);return}
 if(inPlay()){
  if(d!=null)push(id,d);
  else if(b===0)actions.ability();
  else if(b===2)cycleMap();
  else if(b===9)pause();
  return
 }
 if(d!=null)navMove(d);
 else if(b===4||b===5){if($('.tabs'))stepTab(b===4?-1:1)}
 else if(b===0)navPress();
 else if(b===1)navBack();
 else if(b===3){if(dialog.open&&$('.feat'))navBack();else if(state==='PAUSED'||state==='MENU'&&!dialog.open){features();fx('ui')}}
 else if(b===9){if(state==='PAUSED')resume();else if(round?.shown&&!waiting())state==='WON'?begin():again()}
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
function letGo(){padSync=true;padRepeat=0;pushed=null;downKeys.clear();oldKeys.clear();touch=null}
window.addEventListener('blur',letGo);window.addEventListener('focus',letGo);
