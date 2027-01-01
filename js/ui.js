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
function menu(){
 if(round)cut();
 if(state==='DEMO')stopDemo();
 clearVisitor();state='MENU';round=null;level=1;guest={};
 page('<canvas class="mascot" width="300" height="160"></canvas><canvas class="logo" aria-label="Pixel Panic" width="400" height="192"></canvas><div class="edition">&#9670; &nbsp;SPACE RUNNERS&nbsp; &#9670;</div><div class="tag">9 CRYSTALS. 60 SECONDS. ZERO MERCY.</div><div class="big">'+primary('PLAY','play')+'<button class="primary alt" data-do="info">INFO</button></div>'+featureRow(mazeChoice)+'<div class="more">'+link('Features','features')+link('Vibe','vibes')+link('Scores','best')+link('Waiting screen','waiting')+link('Admin','admin')+'</div>',false,'home');
 logo($('.logo'));showFeatures()
}
function info(){
 state='INFO';
 const {name,date,place,about,link:url}=eventInfo,when=[date,place].filter(Boolean).map(esc).join(' · ');
 const event=(name?'<h2>'+esc(name)+'</h2>':'')+(when?'<p><strong>'+when+'</strong></p>':'')+(about?'<p>'+esc(about)+'</p>':'')+(url?'<p class="url">'+esc(url)+'</p>':'');
 page('<div class="cols"><div><h2>THE GAME</h2>'+rules+'</div><div><h2>HOW TO PLAY</h2>'+hint('help')+'</div></div>'+(event?'<div class="event">'+event+'</div>':'')+primary('BACK','menu'),false,'info');
 screenEl.firstChild.className='info';$('#best').hidden=true
}
const steps=n=>'<ol class="steps">'+['CHARACTER','ABILITY','PLAY'].filter((v,i)=>i!==1||setting('pickPower')).map((v,i)=>'<li'+(i===n?' class="on"':'')+'>'+v+'</li>').join('')+'</ol>';
const card=(kind,i,color,picture,name,text)=>'<button data-do="'+kind+'" data-i="'+i+'" class="card '+(kind==='pick'?'who':kind)+'" style="--c:'+color+'">'+picture+name+'<small>'+text+'</small></button>';
// first page: who runs
function select(){
 state='CHARACTER_SELECTION';
 page(steps(0)+'<h1>CHOOSE YOUR CHARACTER</h1><div class="grid five">'+roster.map(i=>card('pick',i,heroes[i][2],'<canvas width="320" height="320"></canvas>',heroes[i][0],'<b>'+heroes[i][1]+'</b>'+(setting('pickPower')?'':' '+powers[heroes[i][3]][0]))).join('')+'</div>'+primary(setting('pickPower')?'CONTINUE':'START','next')+link('← Back','menu'),false,'runner');pick(choice);navFocus()
}
// second page: what the runner can do
const powerArt=['','<path d="M4 6L11 12L4 18M12 6L19 12L12 18"/>','<path d="M13 2L5 13H11L9 22L19 10H12Z"/>','<path d="M5 21V10Q5 3 12 3Q19 3 19 10V21L15.5 18L12 21L8.5 18Z"/><path d="M9.5 10V12M14.5 10V12"/>'];
function abilityPage(){
 state='ABILITY_SELECTION';
 page(steps(1)+'<h1>CHOOSE YOUR ABILITY</h1><div class="grid abilities">'+abilities.map(i=>card('power',i,powers[i][3],'<svg viewBox="0 0 24 24">'+powerArt[i]+'</svg>',powers[i][0],powers[i][1])).join('')+'</div>'+hint('keys')+primary('START','next')+link('← Back','runners'),false,'runner');pickPower(power);navFocus()
}
const mark=(kind,i)=>document.querySelectorAll('.card[data-do='+kind+']').forEach(c=>{const on=Number(c.dataset.i)===i;c.classList.toggle('selected',on);c.setAttribute('aria-pressed',on)});
function pick(i){
 // every runner offers its own ability first
 if(i!==choice)power=heroes[i][3];
 choice=i;mark('pick',i)
}
function pickPower(i){power=i;mark('power',i)}
function nextPage(){
 if(state==='CHARACTER_SELECTION'&&setting('pickPower'))return abilityPage();
 if(!setting('pickPower'))power=heroes[choice][3];
 begin()
}
function begin(){
 cut();pushed=null;rollStage();
 // same round again is one more try, a win or the menu starts from 1
 const tries=round?.level===level?round.tries+1:1;
 round=fresh(power,undefined,choice);round.tries=tries;state='READY_COUNTDOWN';page('',true);fx('count');tellTwins(round)
}
// what is new about the crystals on a bigger map, said once
function tellTwins(r){
 if(r.size==='normal'||r.tries>1||!setting('twins'))return;
 const two=early(r);
 if(two&&r.level===1)toast('TWIN CRYSTALS: TAKE EITHER ONE');
 else if(!two&&(r.level===1||r.level===hardness(r).twins+1))toast('ONE CRYSTAL NOW'+(setting('fog')&&setting('laterFog')?', THICKER FOG':''))
}
// after a lost game: a new player starts at round 1, the same one tries again
function again(){askVisitor(()=>{level=1;round=null;guest={};select()},begin)}
function popup(title,content,kind=''){
 dialog.className=kind;dialog.innerHTML='<h2>'+title+'</h2>'+content;if(!dialog.open)dialog.showModal();navFocus();dialog.scrollTop=0
}
const rules='<p>Collect <strong>9 crystals</strong> in 60 seconds. One is out at a time, and each one thickens the fog.</p><p>The runner stops at walls, every corner needs a press. The guardians hunt you. <strong>One shield</strong> per round lasts 10 seconds and blocks one hit.</p><p>Quick crystals and slipping right past a guardian raise your <strong>multiplier</strong> up to ×5. Every corner has one coin for 10 extra points, and a few <strong>big coins</strong> pay 20. A crystal pays at least 100.</p><p>On a <strong>bigger map</strong> the first rounds have each crystal in two places. Take either one. Later there is only one, in thicker fog. Map size and difficulty are in Features.</p><p>Choose one of five animals and one ability: <strong>Swift</strong> is always fast, <strong>Boost</strong> is a burst of speed, <strong>Phase</strong> runs right through guardians.</p>';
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
 pause();popup('SOUND',soundRows.map(featureRow).join('')+primary('DONE','close')+hint('features'));showFeatures()
}
function board(){
 popup('TOP FIVE',scores.length?'<ol class="board">'+boardRows()+'</ol>':'<p>Play a round to set a score.</p>');
 dialog.insertAdjacentHTML('beforeend',link('Close','close')+hint('menu'));navFocus()
}
function result(){
 cut();idleFrom=performance.now();
 if(typeof noteGame==='function')noteGame({score:round.score,crystals:round.taken,round:round.level,won:state==='WON'});
 const who=topFive(round)&&(firstName(visitor?.name)||'GUEST'),rank=who?addScore(who,visitor||guest):0;
 const win=state==='WON',late=!win&&round.time>=60;
 page('<h1 style="color:'+(win?'var(--ice)':'var(--pink)')+'">'+(win?'ROUND '+round.level+' CLEARED':late?'OUT OF TIME!':'THE PANIC GOT YOU!')+'</h1><b>'+pad(round.score)+'</b><p>'+(win?'ON':'ROUND '+round.level+' ·')+' TRY '+round.tries+(round.hard==='normal'?'':' · '+hardness(round).name)+'</p>'+(rank?'<p class="rank">'+esc(who)+' IS NUMBER '+rank+' IN THE TOP FIVE</p>':'')+'<p>CRYSTALS　'+round.taken+' / 9</p>'+pickedUp(round)+primary(win?'NEXT ROUND':'TRY AGAIN',win?'begin':'again')+link('Main menu','menu'),false,'result');
 screenEl.firstChild.className='result';
 // short wait so nobody skips this by mistake
 menuGuard=performance.now()+300;padRepeat=0;oldKeys=new Set(downKeys);
}
// coins and lit floor of this round, if they are switched on
const pickedUp=r=>{const list=[];if(setting('coins'))list.push('COINS　'+r.coinsGot+' / '+r.coinsAll+' · '+r.coinScore+' POINTS');if(setting('floorGlow'))list.push('FLOOR LIT　'+Math.round(r.lit.size/paths.size*100)+'%');return list.length?'<p class="extras">'+list.map(t=>'<span>'+t+'</span>').join(' ')+'</p>':''};
// a short board still needs a decent run
const topFive=r=>r.taken>2&&r.score>(scores[4]?.score??0);
// Asha Rao becomes ASHA. digits are dropped, nobody's number goes on the board
const firstName=name=>[...(name||'').replace(/\d/g,'').trim().toUpperCase().split(/\s+/)[0]].slice(0,14).join('');
// one line per visitor, their best one. returns the place on the board or 0
let mine,guest={}; // guest: somebody who skipped the name
function addScore(name,who){
 if(mine?.who===who&&scores.includes(mine.entry)){
  if(mine.entry.score>=round.score)return 0;
  scores=scores.filter(s=>s!==mine.entry)
 }
 const entry={name,score:round.score};
 // so the admin can take this person off the board. never shown
 if(who.phone)entry.phone=who.phone;
 mine={who,entry};
 scores.push(entry);scores.sort((a,b)=>b.score-a.score);scores.length=Math.min(5,scores.length);
 save('scores',scores);$('#record').textContent=pad(scores[0].score);return scores.indexOf(entry)+1
}
// the admin cleared something, here or in another tab
function boardChanged(){
 scores=read('scores',[]);$('#record').textContent=pad(scores[0]?.score||0);
 if(state==='DEMO'&&$('.board'))$('.board').innerHTML=boardRows()||noScores
}
window.addEventListener('storage',e=>{if(e.key===boardKey)boardChanged()});
function label(q,s){let el=$(q);if(el.textContent!==s)el.textContent=s}
function hud(r){
 let lv=difficulty(r.time).level;
 label('#clock','◷ '+Math.ceil(60-r.time)+'s');label('#count','◆ '+(r.taken)+'/9');label('#points',pad(r.score));
 label('#level','ROUND '+r.level+' · '+(state==='READY_COUNTDOWN'?'TRY '+r.tries+' · '+mapNames[r.map]:['WARMUP','HUNT','AMBUSH','PANIC MODE'][lv]));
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
let nearShown,coinShown;
// what the last coin paid, next to the score. crystals and near misses have their own
function gained(r){
 if(r.coinAt===coinShown)return;
 coinShown=r.coinAt;if(!coinShown||!setting('coinText'))return;
 label('#gain','+'+coinShown[2]);
 $('#gain').animate(calm.matches?[{opacity:1},{opacity:1,offset:.7},{opacity:0}]:[{opacity:0,transform:'translateY(8px) scale(.7)'},{opacity:1,transform:'scale(1.15)',offset:.15},{opacity:1,transform:'none',offset:.65},{opacity:0,transform:'translateY(-8px)'}],800)
}
function extras(r){
 gained(r);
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
const actions={power:pickPower,next:nextPage,runners:()=>select(),tab:(_,b)=>openTab(b.dataset.tab),arenas:()=>stagePage('arena'),vibes:()=>stagePage('vibe'),shuffle(){shuffleStage();showFeatures();toast(skyNow().name+' · '+arenaNow().name)},admin:()=>openAdmin(),waiting:attract,play:()=>askVisitor(select),info,menu,pick,begin,again,skies:()=>stagePage('sky'),skyuse:useSky,skyback:stageBack,drop:(_,b)=>openDrop(b),style:(_,b)=>useChoice(b.dataset.for,b.dataset.i),
 // a second press lands on APPLY
 sky(_,b){markSky(b);if(!document.body.classList.contains('pointer'))dialog.querySelector('.primary').focus({preventScroll:true})},
 features:()=>features(),help,pause,resume,close:closeBox,sound:audioSettings,best:board,
 // click a choice, or the row for the next one
 set(_,row,hit){const c=hit.closest('[data-v]'),k=row.dataset.k;if(c)setFeature(k,choicesOf(k)[c.dataset.v][0]);else changeFeature(k,1)},
 defaults:featureDefaults,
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
// links that end with #admin open the admin at once
function adminLink(){if(location.hash==='#admin'&&!inPlay()){if(state!=='MENU')menu();openAdmin()}}
window.addEventListener('hashchange',adminLink);
attract();adminLink();audioIcon();
// controller first, so a press counts in the same frame
requestAnimationFrame(padPoll);requestAnimationFrame(frame);


