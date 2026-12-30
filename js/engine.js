// One crystal at a time, landed or still flying. Taking it launches the next.
function launch(r){
 if(r.used.size>=9||r.gems.size||r.flights.length)return;
 const costs=field(r.p.n);
 const pool=[...paths].filter(n=>!r.used.has(n)&&n!==r.shield&&costs[n]>=7);
 const clear=pool.filter(n=>r.foes.every(e=>distance(e,actor(n,0))>2.5));
 const fair=clear.filter(n=>costs[n]>=8&&costs[n]<=15);
 const n=sample(fair.length?fair:clear.length?clear:pool);
 r.used.add(n);r.flights.push({n,age:0});fx('lob');burst(r,24,16,'#44ffec',8);
 if(r.used.size===1)placeShield(r,costs,field(n),clear)
}
// one shield per round, comes with the first crystal
function placeShield(r,costs,gem,clear){
 const pool=clear.filter(n=>gem[n]>=4),fair=pool.filter(n=>costs[n]<=16);
 r.shield=sample(fair.length?fair:pool);burst(r,...point(r.shield),'#8fd8ff',8)
}
const shieldSeconds=10; // seconds it lasts once picked up
function wearShield(p,dt){
 if(!p.shieldLeft)return;
 const left=p.shieldLeft-dt;
 if(left<1e-9){p.shieldLeft=0;p.shield=false;fx('shieldend')}
 else{if(left<3&&Math.ceil(left)<Math.ceil(p.shieldLeft))fx('shieldtick');p.shieldLeft=left}
}
function takeShield(r){
 if(r.shield===null||distance(r.p,actor(r.shield,0))>.55)return;
 burst(r,...point(r.shield),'#8fd8ff');r.shield=null;r.p.shield=true;r.p.shieldLeft=shieldSeconds;r.p.flash=.24;fx('shield')
}
function advanceFlights(r,dt){
 for(const f of r.flights){
  f.age+=dt;
  if(f.age>=.72){r.gems.add(f.n);burst(r,...point(f.n),'#70ffeb',8);fx('land')}
 }
 r.flights=r.flights.filter(f=>f.age<.72)
}
function collect(r){
 for(const n of r.gems){
  const [x,y]=point(n);
  if(Math.hypot(r.p.x-x,r.p.y-y)>.55)continue;
  r.pickup=[x,y];r.gems.delete(n);r.taken++;launch(r);r.combo=r.time-r.last<4?r.combo+1:1;r.last=r.time;
  r.score+=100*r.combo;r.p.flash=.24;r.shake=.1;
  shatter(r,x,y,crystals[[...r.used].indexOf(n)][3]);fx('gem',r.combo);
  if(r.taken===9){r.score+=Math.ceil(60-r.time)*10;finish(true)}
 }
}
function collision(r){
 const dist=Math.min(...r.foes.map(e=>distance(r.p,e)));
 r.near=dist<2.8;r.warn-=r.dt;r.danger=0;
 const p=r.p;
 if(p.safe){
  p.safe=Math.max(0,p.safe-r.dt);
  // still touching? give one more second
  if(!p.safe&&dist<.68&&p.late>0){p.late-=r.dt;p.safe=1e-6}
 }
 if(p.type===3&&p.active||p.safe)return;
 if(dist<.68){
  if(!p.shield)return finish(false);
  p.shield=false;p.shieldLeft=0;p.safe=1.5;p.late=1;p.flash=.24;r.shake=.25;burst(r,p.x,p.y,'#8fd8ff',24);fx('shieldbreak');return
 }
 // 0 at 4.5 tiles, 1 at contact: sets the pulse speed and the red glow.
 r.danger=Math.max(0,Math.min(1,(4.5-dist)/3.8));
 if(r.danger&&r.warn<=0){fx('warn',r.danger,r.foes.find(e=>distance(r.p,e)===dist));r.warn=1-.7*r.danger}
}
function tick(dt){
 const r=round;
 if(state==='READY_COUNTDOWN'){
  let prev=Math.ceil(r.ready);r.ready=Math.max(0,r.ready-dt);
  if(r.ready<2.8&&!r.fired){r.fired=true;fx('boom');burst(r,0,16,'#ffba40')}
  advanceFlights(r,dt);
  if(r.ready<=1.87&&!r.used.size){burst(r,r.p.x,r.p.y,'#ffda56');launch(r)}
  if(r.ready<=0){state='PLAYING';fx('go')}
  else if(prev!==Math.ceil(r.ready))fx('count');
 }else if(state==='PLAYING'){
  r.dt=dt;
  const panic=panicAt(r.level);if(r.time<panic&&r.time+dt>=panic)fx('panic');
  r.time+=dt;
  if(r.time>=60-1e-9){r.time=60;finish(false);return}
  r.shake=Math.max(0,r.shake-dt);
  advanceFlights(r,dt);runPlayer(r.p,dt);wearShield(r.p,dt);
  if(r.p.moving){r.stride=(r.stride||0)-dt;if(r.stride<=0){fx('step');r.stride+=stepGap}}else r.stride=0;
  for(const e of r.foes)advanceEnemy(e,r,dt);
  collision(r);if(state==='PLAYING'){takeShield(r);collect(r)}
 }else if(state==='WON'||state==='LOST'){
  r.end+=dt;r.shake=Math.max(0,r.shake-dt);r.p.flash=Math.max(0,r.p.flash-dt);if(!r.shown&&r.end>.86){r.shown=true;result()}
 }
 if(r&&state!=='PAUSED')updateParticles(r,dt);
}
function finish(win){
 if(state!=='PLAYING')return;
 state=win?'WON':'LOST';round.shake=.3;if(win)level++;
 burst(round,round.p.x,round.p.y,win?'#54fffb':'#ff487b',44);fx(win?'win':'lose');
}
let previous;
function frame(ms){
 let delta=previous===undefined?0:(ms-previous)/1000;previous=ms;
 if(delta>2){pause();delta=0}
 delta=Math.min(delta,.25); // don't play on after a lag spike
 while(delta>0){let step=Math.min(delta,1/90);tick(step);delta-=step}
 render(ms/1000);musicTick();requestAnimationFrame(frame);
}


