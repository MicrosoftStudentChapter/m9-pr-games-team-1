const test=require('node:test'),assert=require('node:assert/strict'),{load}=require('./load.js'),{game,play}=require('./bot.js');
const STEP=1/90;
// A round in play, with the guardians parked far away unless a test moves them.
function playing(seed=1,type=1){
 const {run}=load({seed});
 run(`round=fresh(${type});state='PLAYING';for(const e of round.foes){e.x=e.y=-50}advanceEnemy=()=>{}`);
 return {run,r:run('round')}
}
const touch=(r,e=r.foes[0])=>{e.x=r.p.x;e.y=r.p.y};
const away=r=>r.foes.forEach(e=>{e.x=e.y=-50});
const ticks=(run,seconds)=>{const tick=run('tick');for(let i=0;i<Math.round(seconds/STEP);i++)tick(STEP)};

test('the maze is always one connected piece with no dead ends',()=>{
 const {run}=load();
 for(let i=0;i<200;i++){
  const starts=run('carve()'),size=run('paths.size'),graph=run('graph');
  assert.equal(Object.keys(run('field')(starts[0])).length,size);
  for(const n in graph)assert.ok(graph[n].filter(v=>v!=null).length>=2)
 }
});
test('guardians start far from the runner and from each other',()=>{
 const {run}=load();
 for(let i=0;i<200;i++){
  const r=run('fresh(1)'),far=run('field')(r.p.n);
  assert.equal(r.foes.length,3);assert.equal(new Set(r.foes.map(e=>e.n)).size,3);
  for(const e of r.foes)assert.ok(far[e.n]>=11)
 }
});
test('crystals land away from the runner, the guardians, the shield and earlier crystals',()=>{
 const {run}=load(),distance=run('distance'),actor=run('actor');
 for(let i=0;i<150;i++){
  const r=run('round=fresh(1)'),far=run('field')(r.p.n);
  for(let k=0;k<9;k++){
   const before=r.used.size;run('launch(round)');assert.equal(r.used.size,before+1);
   const n=[...r.used].at(-1);
   assert.ok(far[n]>=7);assert.notEqual(n,r.shield);
   for(const e of r.foes)assert.ok(distance(e,actor(n,0))>2.5,'crystal beside a guardian');
   r.flights=[]
  }
  run('launch(round)');assert.equal(r.used.size,9)
 }
});
test('at most two crystals are out at once',()=>{
 const {run,r}=playing();for(let i=0;i<5;i++)run('launch(round)');assert.equal(r.flights.length,2)
});
test('one shield arrives with the first crystal and stays put',()=>{
 const {run}=load(),distance=run('distance'),actor=run('actor');
 for(let i=0;i<150;i++){
  const r=run('round=fresh(1)'),far=run('field')(r.p.n);
  assert.equal(r.shield,null);assert.equal(r.p.shield,false);assert.equal(r.p.safe,0);
  run('launch(round)');const spot=r.shield;
  assert.ok(far[spot]>=7&&!r.used.has(spot));
  for(const e of r.foes)assert.ok(distance(e,actor(spot,0))>2.5);
  run('launch(round)');assert.equal(r.shield,spot)
 }
});
test('the shield takes one hit, gives time to escape and never returns',()=>{
 const {run,r}=playing();run('launch(round)');
 const [x,y]=run('point(round.shield)');Object.assign(r.p,{x,y,n:r.shield});
 ticks(run,STEP);assert.equal(r.shield,null);assert.equal(r.p.shield,true);
 touch(r);ticks(run,STEP);
 assert.equal(run('state'),'PLAYING');assert.equal(r.p.shield,false);assert.equal(r.p.safe,1.5);
 ticks(run,1.4);assert.equal(run('state'),'PLAYING');
 away(r);ticks(run,.2);assert.equal(r.p.safe,0);
 run('launch(round)');assert.equal(r.shield,null);
 touch(r);ticks(run,STEP);assert.equal(run('state'),'LOST')
});
test('protection does not end on top of a guardian, but it does end',()=>{
 const {run,r}=playing();r.p.shield=true;touch(r);
 ticks(run,2);assert.equal(run('state'),'PLAYING');
 ticks(run,1);assert.equal(run('state'),'LOST')
});
test('phasing does not use up the shield',()=>{
 const {run,r}=playing(1,3);r.p.shield=true;run('activate(round.p)');touch(r);
 ticks(run,1);assert.equal(r.p.shield,true);
 away(r);ticks(run,1);assert.equal(r.p.shield,true)
});
test('a shield does not stop the clock',()=>{
 const {run,r}=playing();r.p.shield=true;r.time=59.99;ticks(run,.1);assert.equal(run('state'),'LOST')
});
test('touching a guardian ends the round, also head on at full speed',()=>{
 for(let seed=1;seed<=60;seed++){
  const {run}=load({seed});run(`round=fresh(2);state='PLAYING'`);
  const r=run('round'),p=r.p,graph=run('graph');run('activate(round.p)');
  // Put a guardian two tiles ahead, coming the other way.
  const d=p.d,a=graph[p.n][d],b=graph[a][d];if(b==null)continue;
  r.foes.length=1;const e=r.foes[0];[e.x,e.y]=run('point')(b);e.n=b;e.d=(d+2)%4;e.next=a;e.progress=0;e.moving=true;e.type=4;p.go=true;
  ticks(run,.5);assert.equal(run('state'),'LOST','passed through, seed '+seed)
 }
});
test('turning around mid tile never jumps',()=>{
 const {run,r}=playing(3),steer=run('steer'),p=r.p;p.go=true;
 let x=p.x,y=p.y;
 for(let i=0;i<900;i++){
  if(i%7===0)steer(p,1);if(i%31===0)steer(p,i%2*2);
  assert.ok(Math.hypot(p.x-x,p.y-y)<1e-9);
  ticks(run,STEP);assert.ok(Math.hypot(p.x-x,p.y-y)<=.12);assert.ok(run('paths').has(p.n));x=p.x;y=p.y
 }
});
test('nine crystals win and raise the level once; quick pickups build a combo',()=>{
 const {run,r}=playing();run('launch(round)');
 for(let k=1;k<=9;k++){
  ticks(run,.8);r.time=k;const n=[...r.gems][0],[x,y]=run('point')(n);Object.assign(r.p,{x,y,n,next:null,progress:0,go:false});
  ticks(run,STEP);assert.equal(r.taken,k);assert.equal(r.combo,k)
 }
 assert.equal(run('state'),'WON');assert.equal(run('level'),2);assert.equal(r.level,1);
 run('finish(true);finish(false)');assert.equal(run('state'),'WON');assert.equal(run('level'),2);
 ticks(run,2);assert.equal(run('calls').join(),'result');assert.equal(r.taken,9);
 assert.equal(r.shake,0,'camera still shaking on the result screen');assert.equal(r.p.flash,0);
 assert.equal(run('fresh(1).level'),2)
});
test('sixty seconds lose the round and keep the level',()=>{
 const {run,r}=playing();run('level=4');ticks(run,59.9);assert.equal(run('state'),'PLAYING');
 ticks(run,.2);assert.equal(run('state'),'LOST');assert.equal(r.time,60);assert.equal(run('level'),4)
});
test('difficulty rises with time and rounds, then stops',()=>{
 const {run}=load(),at=run('difficulty'),panicAt=run('panicAt');
 for(let n=1;n<=8;n++){
  for(let t=0;t<=60;t++){
   const now=at(t,n);assert.ok([0,1,2,3].includes(now.level));
   if(t){const was=at(t-1,n);assert.ok(now.speed>was.speed&&now.range>was.range&&now.level>=was.level)}
   if(n>1){const easier=at(t,n-1);assert.ok(now.speed>easier.speed&&now.range>easier.range&&now.level>=easier.level)}
  }
  assert.equal(at(panicAt(n),n).level,3);assert.equal(at(panicAt(n)-.01,n).level,2)
 }
 assert.deepEqual({...at(60,8)},{...at(60,50)});
 // Round 3 is the original curve.
 for(const t of [0,15,30,60]){const d=at(t,3);assert.ok(Math.abs(d.speed-(3.15+t*.027)*.82)<1e-9);assert.ok(Math.abs(d.range-(5+t*.115))<1e-9);assert.equal(d.level,Math.min(3,Math.floor(t/15)))}
 // Even at the cap every runner can outrun a guardian.
 for(const type of run('roster'))assert.ok(run('heroes')[type][3]>at(60,50).speed);
 // The HUD asks without a round number.
 run('round=fresh(1);round.level=8');assert.equal(at(31).level,3)
});
test('the roster is Cyber, Glitch and Shadow, without Classic',()=>{
 const {run}=load();assert.deepEqual([...run('roster')].map(i=>run('heroes')[i][0]),['Cyber','Glitch','Shadow'])
});
test('a long stutter does not play on unseen',()=>{
 const {run,r}=playing();run('frame(0);frame(1500)');assert.ok(r.time<=.26)
});
test('a guardian on its target tile turns towards the runner',()=>{
 const {run,r}=playing(),aim=run('aim'),point=run('point'),graph=run('graph');
 for(const n of run('[...paths]'))graph[n].forEach((v,d)=>{
  if(v==null)return;
  const p={...r.p,n,next:v,d,moving:true},e={...r.foes[0],n:v,next:null,moving:false,type:4};
  [p.x,p.y]=point(n);[e.x,e.y]=point(v);
  assert.equal(graph[v][aim(e,p,{level:0,range:9},[e])],n)
 })
});
test('the bot plays full rounds without breaking a rule',()=>{
 const g=game();
 for(const type of [1,2,3])for(let i=0;i<8;i++){
  const out=play(g,type,1+i,i);assert.ok(out.time<=60&&out.taken<=9);assert.equal(out.win,out.taken===9)
 }
});
