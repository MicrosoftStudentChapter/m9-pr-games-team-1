// controller vibration, see js/input.js
const feel=kind=>{if(state!=='DEMO'&&typeof buzz==='function')buzz(kind)};
const live=()=>state==='PLAYING'||state==='DEMO';
// which of the nine crystals lies or lands on tile n
const kindOf=(r,n)=>[...r.used].indexOf(n===r.twin?.n?r.twin.of:n);
// One crystal at a time, landed or still flying. Taking it launches the next.
function launch(r){
 if(r.used.size>=9||r.gems.size||r.flights.length)return;
 const costs=field(r.p.n);
 const pool=[...paths].filter(n=>!r.used.has(n)&&n!==r.shield&&costs[n]>=7);
 const clear=pool.filter(n=>r.foes.every(e=>distance(e,actor(n,0))>2.5));
 const fair=clear.filter(n=>costs[n]>=8&&costs[n]<=15);
 const n=using(r.rand,()=>sample(fair.length?fair:clear.length?clear:pool));
 r.used.add(n);r.flights.push({n,age:0});fx('lob');burst(r,cols-1,rows-1,'#44ffec',8);
 r.twin=null;if(early(r)&&setting('twins'))launchTwin(r,n,fair.length?fair:clear.length?clear:pool);
 if(r.used.size===1)placeShield(r,costs,field(n),clear.filter(v=>v!==r.twin?.n))
}
// the same crystal a second time, somewhere else. Taking either one takes both
function launchTwin(r,of,pool){
 const far=field(of),other=pool.filter(n=>n!==of);if(!other.length)return;
 const apart=other.filter(n=>far[n]>=10),most=Math.max(...other.map(n=>far[n]));
 const n=using(r.rand,()=>sample(apart.length?apart:other.filter(n=>far[n]===most)));
 r.twin={n,of};r.flights.push({n,age:0})
}
// one shield per round, comes with the first crystal
function placeShield(r,costs,gem,clear){
 const pool=clear.filter(n=>gem[n]>=4),fair=pool.filter(n=>costs[n]<=16);
 r.shield=using(r.rand,()=>sample(fair.length?fair:pool));burst(r,...point(r.shield),'#8fd8ff',8)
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
 burst(r,...point(r.shield),'#8fd8ff');r.shield=null;r.p.shield=true;r.p.shieldLeft=shieldSeconds;r.p.flash=.24;fx('shield');feel('shield')
}
function advanceFlights(r,dt){
 let landed=false;
 for(const f of r.flights){
  f.age+=dt;
  if(f.age>=.72){r.gems.add(f.n);burst(r,...point(f.n),'#70ffeb',8);landed=true}
 }
 if(landed)fx('land');
 r.flights=r.flights.filter(f=>f.age<.72)
}
// Crystals and near misses pay their points times the multiplier. Each one within four
// seconds of the last raises it by one, up to 5. After that it is back to 1.
const multSeconds=4;
function earn(r,points){
 r.mult=r.multLeft>0?Math.min(5,r.mult+1):1;r.multLeft=1;
 points*=r.mult;r.score+=points;return points
}
function cooldown(r,dt){
 if(!r.multLeft)return;
 r.multLeft-=dt/multSeconds;if(r.multLeft<1e-9){r.multLeft=0;r.mult=1}
}
function near(r,points){
 r.nearAt=r.time;r.nearPoints=earn(r,points);fx('near');feel('near')
}
// Slipping past: a guardian from the front or the side comes within 1.35 tiles, then the runner
// is on the other side of it or round a corner. Going back the way it came does not count.
function passes(r){
 const p=r.p,safe=p.safe>0||p.type===3&&p.active>0;
 for(const e of r.foes){
  const dist=distance(p,e),from=e.close;
  if(from){
   if(safe)from.safe=true;
   if(dist<=1.8)continue;
   e.close=null;
   if(!from.safe&&from.front&&Math.hypot(p.x-from.x,p.y-from.y)>1.2&&r.time-(e.passed??-9)>2){e.passed=r.time;near(r,50)}
  }else if(dist<1.35){
   const [dx,dy]=dirs[p.d];
   e.close={x:p.x,y:p.y,safe,front:(e.x-p.x)*dx+(e.y-p.y)*dy>-.5}
  }
 }
}
function collect(r){
 for(const n of r.gems){
  const [x,y]=point(n);
  if(Math.hypot(r.p.x-x,r.p.y-y)>.55)continue;
  const kind=kindOf(r,n),other=[...r.gems].find(v=>v!==n);
  if(other!=null)r.twinAt=[...point(other),r.time,kind];
  r.pickup=[x,y];r.gems.clear();r.taken++;launch(r);r.last=r.time;
  earn(r,100);r.combo=r.mult;feel('crystal');r.p.flash=.24;r.shake=.1;
  shatter(r,x,y,crystals[kind][3]);fx('gem',r.combo);
  if(r.taken===9){r.score+=Math.ceil(60-r.time)*10;finish(true)}
  return
 }
}
// Coins are extra points: no multiplier, and a round is won without them.
const coinPoints=10,bigCoinPoints=20;
const bigCoin=(r,n)=>r.bigCoins.has(n)&&setting('bigCoins'); // switched off they are like the others
function takeCoins(r){
 if(!setting('coins'))return;
 const n=id(Math.round(r.p.x),Math.round(r.p.y));
 if(!r.coins.has(n)||distance(r.p,actor(n,0))>.45)return;
 const big=bigCoin(r,n),points=big?bigCoinPoints:coinPoints;
 r.coins.delete(n);r.coinsGot++;r.coinScore+=points;r.score+=points;r.coinAt=[n,r.time,points];fx('coin',big?2:1)
}
// the tiles the runner has been on, with the time of the last visit
function lightFloor(r){
 const n=id(Math.round(r.p.x),Math.round(r.p.y));if(paths.has(n))r.lit.set(n,r.time)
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
  if(!p.shield){r.caught=true;return finish(false)}
  p.shield=false;p.shieldLeft=0;p.safe=1.5;p.late=1;p.flash=.24;r.shake=.25;burst(r,p.x,p.y,'#8fd8ff',24);fx('shieldbreak');feel('hit');return
 }
 // 0 at 4.5 tiles, 1 at contact: sets the pulse speed and the red glow.
 r.danger=Math.max(0,Math.min(1,(4.5-dist)/3.8));
 if(r.danger&&r.warn<=0){fx('warn',r.danger,r.foes.find(e=>distance(r.p,e)===dist));feel('heart');r.beat=1;r.warn=1-.7*r.danger}
}
// where everybody was in the last 2.5 seconds, for the replay
const trailStep=1/30,trailLength=76;
function remember(r,now=false){
 const last=r.trail.at(-1);
 if(!now&&last&&r.time-last.t<trailStep-1e-9)return;
 const spot=r.trail.length<trailLength?{p:{},foes:r.foes.map(()=>({}))}:r.trail.shift();
 const put=(to,a)=>{to.x=a.x;to.y=a.y;to.d=a.d};
 spot.t=r.time;put(spot.p,r.p);r.foes.forEach((e,i)=>put(spot.foes[i],e));r.trail.push(spot)
}
function play(r,dt){
 r.dt=dt;
 const panic=panicAt(r.level);if(r.time<panic&&r.time+dt>=panic)fx('panic');
 r.time+=dt;
 if(r.time>=60-1e-9){r.time=60;finish(false);return}
 r.shake=Math.max(0,r.shake-dt);r.beat=Math.max(0,r.beat-dt*3.5);cooldown(r,dt);
 advanceFlights(r,dt);runPlayer(r.p,dt);wearShield(r.p,dt);lightFloor(r);
 if(r.p.moving){r.stride=(r.stride||0)-dt;if(r.stride<=0){fx('step');r.stride+=stepGap}}else r.stride=0;
 for(const e of r.foes)advanceEnemy(e,r,dt);
 collision(r);if(live()&&!r.over){passes(r);takeCoins(r);takeShield(r);collect(r)}
 remember(r,r.caught)
}
const hitPause=.4,replaySeconds=2;
function ended(r,dt){
 r.end+=dt;r.shake=Math.max(0,r.shake-dt);r.beat=Math.max(0,r.beat-dt*3.5);r.p.flash=Math.max(0,r.p.flash-dt);
 if(r.shown)return;
 if(!r.caught){if(r.end>.86)showResult(r);return}
 // caught: hold still for a moment, then the replay, then the results
 if(r.end<hitPause)return;
 r.replay=Math.min(replaySeconds,r.replay===null?0:r.replay+dt);
 if(r.replay>=replaySeconds)showResult(r)
}
function showResult(r){r.shown=true;r.replay=null;result()}
// True while the press belongs to the replay. The first half second only swallows presses,
// because people are still steering when they get caught.
function skipReplay(){
 const r=round;if(state!=='LOST'||!r.caught||r.shown)return false;
 if(r.end>hitPause+.5)showResult(r);
 return true
}
function tick(dt){
 const r=round;
 if(state==='READY_COUNTDOWN'){
  let prev=Math.ceil(r.ready);r.ready=Math.max(0,r.ready-dt);
  if(r.ready<2.8&&!r.fired){r.fired=true;fx('boom');burst(r,0,rows-1,'#ffba40')}
  advanceFlights(r,dt);
  if(r.ready<=1.87&&!r.used.size){burst(r,r.p.x,r.p.y,'#ffda56');launch(r)}
  if(r.ready<=0){state='PLAYING';fx('go')}
  else if(prev!==Math.ceil(r.ready))fx('count');
 }else if(state==='PLAYING')play(r,dt);
 else if(state==='DEMO')demoTick(r,dt);
 else if(state==='WON'||state==='LOST')ended(r,dt);
 if(r&&state!=='PAUSED')updateParticles(r,dt);
}
function finish(win){
 if(state==='DEMO'){round.over=true;round.shake=.3;return} // js/autoplay.js starts the next one
 if(state!=='PLAYING')return;
 state=win?'WON':'LOST';round.shake=.3;if(win)level++;
 burst(round,round.p.x,round.p.y,win?'#54fffb':'#ff487b',44);fx(win?'win':'lose');
 if(win||round.caught)feel(win?'win':'caught')
}
let previous;
function frame(ms){
 let delta=previous===undefined?0:(ms-previous)/1000;previous=ms;
 if(delta>2){pause();delta=0}
 delta=Math.min(delta,.25); // don't play on after a lag spike
 while(delta>0){let step=Math.min(delta,1/90);tick(step);delta-=step}
 render(ms/1000);musicTick();requestAnimationFrame(frame);
}


