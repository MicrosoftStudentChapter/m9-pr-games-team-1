const screenEl=$('#screen'),dialog=$('dialog'),pad=n=>String(n).padStart(6,'0');
const primary=(label,action)=>'<button class="primary" data-do="'+action+'"><i class="tri"></i>'+label+'</button>';
const second=(label,action)=>'<button class="second" data-do="'+action+'">'+label+'</button>';
const link=(label,action)=>'<button class="link" data-do="'+action+'">'+label+'</button>';
// names are typed by visitors, never put them in the page as html
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt()+';');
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
 document.querySelectorAll('.ghost').forEach(g=>g.remove());
 if(!old||calm.matches)return;
 const ghost=document.createElement('div');ghost.className='ghost';ghost.inert=true;
 ghost.append(old);document.body.append(ghost);fadeOut(ghost,160).onfinish=()=>ghost.remove()
}
function page(html,game=false,tip=''){
 leave(screenEl.querySelector('section'));
 dialog.close();document.body.classList.toggle('playing',game);document.body.classList.toggle('stall',state==='DEMO');
 $('#pause').hidden=$('#hud').hidden=$('footer').hidden=!game;
 $('#best').hidden=game;$('#record').textContent=pad(scores[0]?.score||0);
 screenEl.innerHTML=html?'<section>'+html+'</section>'+(tip?hint(tip):''):'';navFocus()
}
const boardRows=()=>scores.map(({name,score},i)=>'<li><b>'+(i+1)+'</b><span>'+esc(name)+'</span><i>'+pad(score)+'</i></li>').join('');
const noScores='<li>NO SCORES YET. BE THE FIRST!</li>';
// what people walking by see: the game playing itself and the top five
function attract(){
 if(previous!==undefined)cut();
 clearVisitor();level=1;startDemo();
 page('<canvas class="logo" aria-label="Pixel Panic" width="400" height="192"></canvas>'+(eventInfo.name?'<div class="event">'+esc(eventInfo.name)+'</div>':'')+'<h2>TOP FIVE</h2><ol class="board">'+(boardRows()||noScores)+'</ol>',false,'stall');
 logo($('.logo'))
}
// opened through admin.html on the stall laptop. the list itself is behind the PIN
const adminPage=keeperPage&&location.hash==='#admin';
function menu(){
 if(round)cut();
 if(state==='DEMO')stopDemo();
 clearVisitor();state='MENU';round=null;level=1;letters=[0,0,0];
 page('<canvas class="mascot" width="300" height="160"></canvas><canvas class="logo" aria-label="Pixel Panic" width="400" height="192"></canvas><div class="edition">&#9670; &nbsp;SPACE RUNNERS&nbsp; &#9670;</div><div class="tag">9 CRYSTALS. 60 SECONDS. ZERO MERCY.</div><div class="big">'+primary('PLAY','play')+'<button class="primary alt" data-do="info">INFO</button></div>'+featureRow(mazeChoice)+'<div class="more">'+link('Features','features')+link('Scores','best')+(adminPage?link('Download Excel','sheet'):'')+'</div>',false,'home');
 logo($('.logo'));showFeatures()
}
function info(){
 state='INFO';
 const {name,date,place,about,link:url}=eventInfo,when=[date,place].filter(Boolean).map(esc).join(' · ');
 const event=(name?'<h2>'+esc(name)+'</h2>':'')+(when?'<p><strong>'+when+'</strong></p>':'')+(about?'<p>'+esc(about)+'</p>':'')+(url?'<p class="url">'+esc(url)+'</p>':'');
 page('<div class="cols"><div><h2>THE GAME</h2>'+rules+'</div><div><h2>HOW TO PLAY</h2>'+hint('help')+'</div></div>'+(event?'<div class="event">'+event+'</div>':'')+primary('BACK','menu'),false,'info');
 screenEl.firstChild.className='info';$('#best').hidden=true
}
const animalNames=['','Cat','Dog','Panda'];
function select(){
 state='CHARACTER_SELECTION';
 const size=typeof heroPortrait==='function'?320:200;
 page('<h1>CHOOSE YOUR RUNNER</h1><div class="grid">'+roster.map(i=>[i,...heroes[i]]).map(([i,name,info,color])=>'<button data-do="pick" data-i="'+i+'" class="card" style="--c:'+color+'"><canvas width="'+size+'" height="'+size+'"></canvas>'+name+'<small><b>'+animalNames[i]+'</b> '+info+'</small></button>').join('')+'</div>'+hint('keys')+primary('START','begin')+link('← Back','menu'),false,'runner');pick(choice);navFocus()
}
function pick(i){
 choice=i;document.querySelectorAll('.card').forEach(c=>{const on=Number(c.dataset.i)===i;c.classList.toggle('selected',on);c.setAttribute('aria-pressed',on)})
}
function begin(){
 cut();pushed=null;
 // same round again is one more try, a win or the menu starts from 1
 const tries=round?.level===level?round.tries+1:1;
 round=fresh(choice);round.tries=tries;state='READY_COUNTDOWN';page('',true);fx('count')
}
function popup(title,content,kind=''){
 dialog.className=kind;dialog.innerHTML='<h2>'+title+'</h2>'+content;if(!dialog.open)dialog.showModal();navFocus();dialog.scrollTop=0
}
const rules='<p>Collect <strong>9 crystals</strong> in 60 seconds. One is out at a time, and each one thickens the fog.</p><p>The runner stops at walls, every corner needs a press. Three guardians hunt you. <strong>One shield</strong> per round lasts 10 seconds and blocks one hit.</p><p>Quick crystals and slipping right past a guardian raise your <strong>multiplier</strong> up to ×5.</p><p>Your astronaut: the <strong>cat</strong> is always fast, the <strong>dog</strong> can boost, the <strong>panda</strong> can phase past guardians.</p>';
function help(){popup('HOW TO PLAY',rules+hint('help')+primary('GOT IT','close'),'guide')}
let before;
function pause(){
 if(!['PLAYING','READY_COUNTDOWN'].includes(state))return;
 before=state;state='PAUSED';pausedMenu()
}
function pausedMenu(){
 popup('PAUSED',primary('RESUME','resume')+second('Restart','begin')+second('Features','features')+second('How to play','help')+second('Main menu','menu')+hint('menu'))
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
 popup('TOP FIVE',scores.length?'<ol class="board">'+boardRows()+'</ol>':'<p>Play a round to set a score.</p>');
 dialog.insertAdjacentHTML('beforeend',link('Close','close')+hint('menu'));navFocus()
}
function result(){
 cut();idleFrom=performance.now();
 if(typeof noteGame==='function')noteGame({score:round.score,crystals:round.taken,round:round.level,won:state==='WON'});
 const who=topFive(round)&&shortName(visitor?.name),rank=who?addScore(who,visitor):0;
 const win=state==='WON',late=!win&&round.time>=60;
 page('<h1 style="color:'+(win?'var(--ice)':'var(--pink)')+'">'+(win?'ROUND '+round.level+' CLEARED':late?'OUT OF TIME!':'THE PANIC GOT YOU!')+'</h1><b>'+pad(round.score)+'</b><p>'+(win?'ON':'ROUND '+round.level+' ·')+' TRY '+round.tries+'</p>'+(rank?'<p class="rank">'+esc(who)+' IS NUMBER '+rank+' IN THE TOP FIVE</p>':'')+'<p>CRYSTALS　'+round.taken+' / 9</p>'+primary(win?'NEXT ROUND':'TRY AGAIN','begin')+link('Main menu','menu'),false,'result');
 screenEl.firstChild.className='result';
 // short wait so nobody skips this by mistake
 menuGuard=performance.now()+300;padRepeat=0;oldKeys=new Set(downKeys);
 if(!who&&topFive(round))askInitials()
}
const letterSet='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
let letters=[0,0,0],slot=0;
// a short board still needs a decent run
const topFive=r=>r.taken>2&&r.score>(scores[4]?.score??0);
// Asha Rao becomes ASHA R. digits are dropped, nobody's number goes on the board
function shortName(name){
 const [first='',...rest]=(name||'').replace(/\d/g,'').trim().toUpperCase().split(/\s+/).map(w=>[...w]);
 if(!first.length)return '';
 const last=rest.length?' '+rest.at(-1)[0]:'';
 return first.slice(0,12-last.length).join('')+last
}
// one line per visitor, their best one. returns the place on the board or 0
let mine;
function addScore(name,who){
 if(who&&mine?.who===who&&scores.includes(mine.entry)){
  if(mine.entry.score>=round.score)return 0;
  scores=scores.filter(s=>s!==mine.entry)
 }
 const entry={name,score:round.score};
 // so the organiser page can take this person off the board. never shown
 if(who){entry.phone=who.phone;mine={who,entry}}
 scores.push(entry);scores.sort((a,b)=>b.score-a.score);scores.length=Math.min(5,scores.length);
 save('scores',scores);$('#record').textContent=pad(scores[0].score);return scores.indexOf(entry)+1
}
// the organiser page cleared something
window.addEventListener('storage',e=>{
 if(e.key!==boardKey)return;
 scores=read('scores',[]);$('#record').textContent=pad(scores[0]?.score||0);
 if(state==='DEMO'&&$('.board'))$('.board').innerHTML=boardRows()||noScores
});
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
 addScore(letters.map(i=>letterSet[i]).join(''));closeBox()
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
 el.parentNode.classList.toggle('low',held&&left<=3);
 extras(r)
}
let nearShown;
function extras(r){
 // multiplier with its time left
 const mult=r.mult||1;label('#mult b',mult>1?'×'+mult:'');$('#mult').hidden=mult<2;
 if(mult>1)$('#mult i').style.transform='scaleX('+Math.max(0,Math.min(1,r.multLeft??1)).toFixed(3)+')';
 if(r.nearAt!==nearShown){
  nearShown=r.nearAt;
  if(r.time-r.nearAt<.5){
   label('#near','NEAR MISS +'+r.nearPoints);
   $('#near').animate(calm.matches?[{opacity:1},{opacity:1,offset:.7},{opacity:0}]:[{opacity:0,transform:'translateY(14px) scale(.8)'},{opacity:1,transform:'none',offset:.15},{opacity:1,transform:'none',offset:.7},{opacity:0,transform:'translateY(-14px)'}],900)
  }
 }
 // heartbeat at the edges. calm version: a steady glow, no pulse
 $('#beat').style.opacity=state!=='PLAYING'?0:calm.matches?(r.danger||0)*.6:Math.min(1,(r.beat||0)+(r.danger||0)*.3);
 document.body.classList.toggle('replay',inReplay())
}
const actions={sheet:()=>{location.href='organiser.html#download'},play:()=>canSave()?askVisitor(select):select(),info,menu,pick,begin,skies:skyPage,skyuse:useSky,skyback:()=>features(true),
 // a second press lands on APPLY
 sky(_,b){markSky(b);if(!document.body.classList.contains('pointer'))dialog.querySelector('.primary').focus({preventScroll:true})},
 features:()=>features(),help,pause,resume,close:closeBox,sound:audioSettings,best:board,submit,
 // click a choice, or the row for the next one
 set(_,row,hit){const c=hit.closest('[data-v]'),k=row.dataset.k;if(c)setFeature(k,choicesOf(k)[c.dataset.v][0]);else changeFeature(k,1)},
 defaults:featureDefaults,
 letter(i){slot=i>>1;moveLetter(i&1?1:3)},
 ability(){if(state==='PLAYING')activate(round.p)}};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled||!b.isConnected||visitorOpen())return;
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
  touch.key=key;push('touch',key);pushed=null
 }
 touch.x=e.clientX;touch.y=e.clientY
};
screenEl.onlostpointercapture=e=>{if(touch?.id===e.pointerId)touch=null};
window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
matchMedia('(hover:none) and (pointer:coarse)').matches?setMode('touch',true):setMode('keyboard');
adminPage?menu():attract();audioIcon();
// controller first, so a press counts in the same frame
requestAnimationFrame(padPoll);requestAnimationFrame(frame);


