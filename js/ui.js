const screenEl=$('#screen'),dialog=$('dialog'),pad=n=>String(n).padStart(6,'0');
const primary=(label,action)=>'<button class="primary" data-do="'+action+'"><i class="tri"></i>'+label+'</button>';
const second=(label,action)=>'<button class="second" data-do="'+action+'">'+label+'</button>';
const link=(label,action)=>'<button class="link" data-do="'+action+'">'+label+'</button>';
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const fadeOut=(el,ms)=>el.animate([{opacity:1},{opacity:0}],{duration:ms,easing:'ease-out',fill:'forwards'});
// keep the last frame on top and fade it, hides the camera jump
function cut(){
 if(calm.matches)return;
 const c=$('#cut');c.width=innerWidth;c.height=innerHeight;
 renderer.render(scene,camera);c.getContext('2d').drawImage(canvas,0,0,c.width,c.height);fadeOut(c,320)
}
// the old page fades while the new one is already usable
function leave(old){
 if(!old||calm.matches)return;
 const ghost=document.createElement('div');ghost.className='ghost';ghost.inert=true;
 ghost.append(old);document.body.append(ghost);fadeOut(ghost,160).onfinish=()=>ghost.remove()
}
function page(html,game=false,tip=''){
 leave(screenEl.querySelector('section'));
 dialog.close();document.body.classList.toggle('playing',game);
 $('#pause').hidden=$('#hud').hidden=$('footer').hidden=!game;
 $('#best').hidden=game;$('#record').textContent=pad(scores[0]?.score||0);
 screenEl.innerHTML=html?'<section>'+html+'</section>'+(tip?hint(tip):''):'';navFocus()
}
function menu(){
 if(round)cut();
 state='MENU';round=null;level=1;letters=[0,0,0];
 page('<canvas class="mascot" width="300" height="160"></canvas><canvas class="logo" aria-label="Pixel Panic" width="400" height="192"></canvas><div class="edition">&#9670; &nbsp;SPACE RUNNERS&nbsp; &#9670;</div><div class="tag">9 CRYSTALS. 60 SECONDS. ZERO MERCY.</div>'+primary('PLAY','select')+'<div class="more">'+second('FEATURES','features')+second('HOW TO PLAY','help')+'</div>',false,'home');
 logo($('.logo'))
}
function select(){
 state='CHARACTER_SELECTION';
 page('<h1>CHOOSE YOUR RUNNER</h1><div class="grid">'+roster.map(i=>[i,...heroes[i]]).map(([i,name,info,color])=>'<button data-do="pick" data-i="'+i+'" class="card" style="--c:'+color+'"><canvas width="200" height="200"></canvas>'+name+'<small>'+info+'</small></button>').join('')+'</div>'+primary('START','start')+link('← Back','menu'),false,'runner');pick(choice);navFocus()
}
function pick(i){
 choice=i;document.querySelectorAll('.card').forEach(c=>{const on=Number(c.dataset.i)===i;c.classList.toggle('selected',on);c.setAttribute('aria-pressed',on)})
}
function start(){
 if(!read('howSeen',false))return help(true);
 begin()
}
function begin(){
 cut();save('howSeen',true);heldDirs.forEach(h=>h.done=true);
 // same round again is one more try, a win or the menu starts from 1
 const tries=round?.level===level?round.tries+1:1;
 round=fresh(choice);round.tries=tries;state='READY_COUNTDOWN';page('',true);fx('count')
}
function popup(title,content,kind=''){
 dialog.className=kind;dialog.innerHTML='<h2>'+title+'</h2>'+content;if(!dialog.open)dialog.showModal();navFocus();dialog.scrollTop=0
}
function help(first=false){
 popup('HOW TO PLAY','<p>Collect <strong>9 crystals</strong> in 60 seconds and dodge the guardians. Only one crystal is out at a time, grab it to launch the next. Every crystal thickens the fog.</p><p><strong>One shield</strong> appears each round. It lasts 10 seconds after you pick it up and blocks one hit.</p>'+hint('help')+primary(first?'READY':'GOT IT',first?'begin':'close'),'guide')
}
let before;
function pause(){
 if(!['PLAYING','READY_COUNTDOWN'].includes(state))return;
 before=state;state='PAUSED';pausedMenu()
}
function pausedMenu(){
 popup('PAUSED',primary('RESUME','resume')+second('Restart','begin')+second('Features','features')+second('Main menu','menu')+hint('menu'))
}
function resume(){if(state!=='PAUSED')return;dialog.close();state=before;previous=undefined}
function closeBox(){if(state==='PAUSED')pausedMenu();else{dialog.close();navFocus()}}
function audioIcon(){
 $('#sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z '+(music||sfx?'M15 8Q19 12 15 16M18 5Q25 12 18 19':'M16 9L22 15M16 15L22 9')+'"/></svg>'
}
function audioSettings(){
 pause();popup('SOUND',featureGroups.Sound.map(featureRow).join('')+primary('DONE','close')+hint('features'));showFeatures()
}
function board(){
 popup('LOCAL TOP 5',scores.map(({name,score},i)=>'<strong>0'+(i+1)+'　'+name+'　'+pad(score)+'</strong>').join('')||'<p>Play a round to set a score.</p>');
 dialog.insertAdjacentHTML('beforeend',link('Close','close')+hint('menu'));navFocus()
}
function result(){
 cut();const win=state==='WON',late=!win&&round.time>=60;
 page('<h1 style="color:'+(win?'var(--ice)':'var(--pink)')+'">'+(win?'ROUND '+round.level+' CLEARED':late?'OUT OF TIME!':'THE PANIC GOT YOU!')+'</h1><b>'+pad(round.score)+'</b><p>'+(win?'ON':'ROUND '+round.level+' ·')+' TRY '+round.tries+'</p><p>CRYSTALS　'+round.taken+' / 9</p>'+primary(win?'NEXT ROUND':'TRY AGAIN','begin')+link('Main menu','menu'),false,'result');
 screenEl.firstChild.className='result';
 // short wait so nobody skips this by mistake
 menuGuard=performance.now()+300;padRepeat=0;heldDirs.forEach(h=>h.old=true);
 if(topFive(round))askInitials()
}
const letterSet='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
let letters=[0,0,0],slot=0;
// a short board still needs a decent run
const topFive=r=>r.taken>2&&r.score>(scores[4]?.score??0);
const asking=()=>dialog.open&&!!$('#initials');
function askInitials(){
 slot=0;
 popup(round.score>(scores[0]?.score||0)?'NEW BEST!':'TOP FIVE!','<p>ENTER YOUR INITIALS</p><div id="initials" tabindex="0" role="group" aria-label="Initials">'+letters.map((_,i)=>'<div><button tabindex="-1" data-do="letter" data-i="'+i*2+'" aria-label="Next letter">▲</button><b></b><button tabindex="-1" data-do="letter" data-i="'+(i*2+1)+'" aria-label="Previous letter">▼</button></div>').join('')+'</div>'+primary('SAVE','submit')+link('Skip','close')+hint('letters'));showLetters()
}
function showLetters(){document.querySelectorAll('#initials b').forEach((b,i)=>{b.textContent=letterSet[letters[i]];b.parentNode.classList.toggle('on',i===slot)})}
function moveLetter(d){
 if(d===0||d===2)slot=Math.max(0,Math.min(2,slot+(d?-1:1)));
 else letters[slot]=(letters[slot]+(d===3?1:letterSet.length-1))%letterSet.length;
 showLetters()
}
function typeLetter(c){letters[slot]=letterSet.indexOf(c);slot=Math.min(2,slot+1);showLetters()}
function submit(){
 if(!asking())return;
 scores.push({name:letters.map(i=>letterSet[i]).join(''),score:round.score});scores.sort((a,b)=>b.score-a.score);scores.length=Math.min(5,scores.length);
 save('scores',scores);$('#record').textContent=pad(scores[0].score);closeBox()
}
function label(q,s){let el=$(q);if(el.textContent!==s)el.textContent=s}
function hud(r){
 let lv=difficulty(r.time).level;
 label('#clock','◷ '+Math.ceil(60-r.time)+'s');label('#count','◆ '+(r.taken)+'/9');label('#points',pad(r.score));
 label('#level','ROUND '+r.level+' · '+(state==='READY_COUNTDOWN'?'TRY '+r.tries:['WARMUP','HUNT','AMBUSH','PANIC MODE'][lv]));
 $('#clock').style.color=$('#level').style.color=lv===3?'#ff497d':'';
 const type=r.p.type,key=inputMode==='gamepad'?'Ⓐ':inputMode==='touch'?'TAP':'[SPACE]';
 label('#ability',type<2?'ALWAYS FAST':(type===2?'BOOST ':'PHASE ')+(r.p.active?'ACTIVE':r.p.cool?Math.ceil(r.p.cool)+'s':key));
 $('#ability').disabled=type<2;
 // shield icon: on map, held or used
 const here=r.shield!=null,held=!!r.p.shield;if(here||held)r.shieldSeen=true;
 const look=held?'held':here?'map':r.shieldSeen?'used':'',el=$('#shield');
 if(el.dataset.is!==look){el.dataset.is=look;el.setAttribute('aria-label',{held:'Shield ready',map:'Shield on the map',used:'Shield used'}[look]||'')}
 // drains from the top, the last 3 seconds blink
 const left=held?r.p.shieldLeft??10:0,drain=String(Math.round((1-left/10)*50)/50);
 label('#shieldtime',held?String(Math.ceil(left)):'');
 if(el.dataset.drain!==drain){el.dataset.drain=drain;document.querySelectorAll('#drain stop').forEach(s=>s.setAttribute('offset',drain))}
 el.parentNode.classList.toggle('low',held&&left<=3)
}
const actions={select,menu,pick,start,begin,features,help:()=>help(),pause,resume,close:closeBox,sound:audioSettings,best:board,submit,
 // click a choice, or the row for the next one
 set(_,row,hit){const c=hit.closest('[data-v]'),k=row.dataset.k;if(c)setFeature(k,choicesOf(k)[c.dataset.v][0]);else changeFeature(k,1)},
 defaults:featureDefaults,
 letter(i){slot=i>>1;moveLetter(i&1?1:3)},
 ability(){if(state==='PLAYING')activate(round.p)}};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 unlock();const action=b.dataset.do||b.id;actions[action]?.(Number(b.dataset.i),b,e.target);
 if(action!=='ability')fx('ui');if(inPlay())b.blur()
});
dialog.oncancel=e=>{e.preventDefault();navBack()};
// bring the pause menu back if the browser closes it
dialog.onclose=()=>{if(state==='PAUSED'&&!dialog.open)pausedMenu()};
let touch;
screenEl.onpointerdown=e=>{if(!document.body.classList.contains("playing"))return;if(touch)return;touch={id:e.pointerId,x:e.clientX,y:e.clientY};screenEl.setPointerCapture(e.pointerId)};
screenEl.onpointermove=e=>{
 if(touch?.id!==e.pointerId||!['PLAYING','READY_COUNTDOWN'].includes(state))return;
 let x=e.clientX-touch.x,y=e.clientY-touch.y;if(Math.hypot(x,y)<18)return;
 const w=Math.abs(x),h=Math.abs(y),key=w>h?x>0?0:2:y>0?1:3;
 // one turn per direction. a new one must be clear, not a shaky diagonal
 if(key!==touch.key){
  if(touch.key!=null&&Math.max(w,h)<Math.min(w,h)*1.5)return;
  touch.key=key;steer(round.p,worldDir(round.p,key))
 }
 touch.x=e.clientX;touch.y=e.clientY
};
screenEl.onlostpointercapture=e=>{if(touch?.id===e.pointerId)touch=null};
window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
matchMedia('(hover:none) and (pointer:coarse)').matches?setMode('touch',true):setMode('keyboard');
menu();audioIcon();
// controller first, so a press counts in the same frame
requestAnimationFrame(padPoll);requestAnimationFrame(frame);


