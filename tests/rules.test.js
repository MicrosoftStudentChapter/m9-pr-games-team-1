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
test('2 to 20 guardians start far from the runner and from each other',()=>{
 const {run}=load();assert.equal(run('fresh(1).foes.length'),3);
 for(let i=0;i<399;i++){
  const n=2+i%19;run(`settings.mapSize='${['normal','big','huge'][i/19%3|0]}'`);run('settings.guards='+n);
  const r=run('fresh(1)'),far=run('field')(r.p.n);
  assert.equal(r.foes.length,n);assert.equal(new Set(r.foes.map(e=>e.n)).size,n);
  for(const e of r.foes)assert.ok(far[e.n]>=13)
 }
});
test('a wrong number of guardians in the browser storage does no harm',()=>{
 const {run}=load();for(const [v,n] of [['99',20],['0',3],['"x"',3],['null',3],['1',2]]){run('settings.guards='+v);assert.equal(run('fresh(1).foes.length'),n,v)}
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
test('never more than one crystal exists, the next one leaves when it is taken',()=>{
 const {run,r}=playing();for(let i=0;i<5;i++)run('launch(round)');assert.equal(r.flights.length,1);
 const g=game();
 for(let i=0;i<24;i++){
  let most=0,gap=0;
  play(g,1+i%3,1+i%8,300+i,{watch(r,state){
   const out=r.gems.size+r.flights.length;most=Math.max(most,out);
   if(state==='PLAYING'&&out!==1)gap++;
   assert.equal(r.used.size,r.taken+out)
  }});
  assert.equal(most,1);assert.equal(gap,0)
 }
});
test('nine crystals fit easily in sixty seconds for the slowest runner',()=>{
 const {run}=load(),slow=Math.min(...run('abilities').map(i=>run('powers')[i][2]));
 for(let i=0;i<150;i++){
  const r=run('round=fresh(1)');let tiles=0;
  for(let k=0;k<9;k++){run('launch(round)');const n=r.flights.pop().n;tiles+=run('field')(r.p.n)[n];r.p.n=n}
  assert.ok(tiles/slow+9*.72<40,'too far: '+tiles)
 }
});
test('one shield arrives with the first crystal and stays put',()=>{
 const {run}=load(),distance=run('distance'),actor=run('actor');
 for(let i=0;i<150;i++){
  const r=run('round=fresh(1)'),far=run('field')(r.p.n);
  assert.equal(r.shield,null);assert.equal(r.p.shield,false);assert.equal(r.p.safe,0);
  run('launch(round)');const spot=r.shield;
  assert.ok(far[spot]>=7&&!r.used.has(spot));
  for(const e of r.foes)assert.ok(distance(e,actor(spot,0))>2.5);
  r.flights=[];run('launch(round)');assert.equal(r.shield,spot)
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
// Picks up the shield of a round in play.
function shielded(type=1){
 const {run,r}=playing(1,type);run('launch(round)');
 const [x,y]=run('point(round.shield)');Object.assign(r.p,{x,y,n:r.shield});ticks(run,STEP);
 assert.equal(r.p.shield,true);assert.equal(r.p.shieldLeft,10);r.flights=[];r.gems.clear();return {run,r}
}
test('the shield fades after ten seconds without extra protection',()=>{
 const {run,r}=shielded(),heard=[];run('fx=(k)=>calls.push(k)');
 ticks(run,9.9);assert.equal(r.p.shield,true);assert.ok(Math.abs(r.p.shieldLeft-.1)<1e-6);
 ticks(run,.1);assert.equal(r.p.shield,false);assert.equal(r.p.shieldLeft,0);assert.equal(r.p.safe,0);
 const calls=[...run('calls')];assert.equal(calls.filter(k=>k==='shieldend').length,1);assert.equal(calls.filter(k=>k==='shieldtick').length,3);
 run('launch(round)');assert.equal(r.shield,null);
 touch(r);ticks(run,STEP);assert.equal(run('state'),'LOST')
});
test('the shield blocks at 9.9 seconds and not at 10.1',()=>{
 let {run,r}=shielded();ticks(run,9.9);touch(r);ticks(run,STEP);
 assert.equal(run('state'),'PLAYING');assert.equal(r.p.shield,false);assert.equal(r.p.shieldLeft,0);assert.equal(r.p.safe,1.5);
 ({run,r}=shielded());ticks(run,10.1);touch(r);ticks(run,STEP);assert.equal(run('state'),'LOST')
});
test('pausing does not use up the shield, phasing neither',()=>{
 const {run,r}=shielded(3);ticks(run,2);const left=r.p.shieldLeft;
 run(`state='PAUSED'`);ticks(run,20);assert.equal(r.p.shieldLeft,left);assert.equal(r.p.shield,true);
 run(`state='PLAYING';activate(round.p)`);touch(r);ticks(run,1);assert.equal(r.p.shield,true);assert.ok(Math.abs(r.p.shieldLeft-left+1)<1e-6)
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
  r.foes.length=1;const e=r.foes[0];[e.x,e.y]=run('point')(b);e.n=b;e.d=(d+2)%4;e.next=a;e.progress=0;e.moving=true;e.plan=d+2&3;p.moving=true;
  ticks(run,.5);assert.equal(run('state'),'LOST','passed through, seed '+seed)
 }
});
test('any keys at any time: no jumps, no wall clipping',()=>{
 for(let seed=1;seed<=12;seed++){
  const {run,r}=playing(seed,1+seed%3),steer=run('steer'),p=r.p,paths=run('paths'),id=run('id'),top=run('powers')[p.type][2]*1.62*STEP*1.5;
  let x=p.x,y=p.y,k=seed;
  for(let i=0;i<4000;i++){
   k=(k*1103515245+12345)%2147483648;
   if(k%1000<90)steer(p,(k>>12)%4);if(k%1000<4)run('activate(round.p)');
   assert.ok(p.x===x&&p.y===y,'a key moved the runner');
   ticks(run,STEP);
   assert.ok(Math.hypot(p.x-x,p.y-y)<=top);x=p.x;y=p.y;
   assert.ok(paths.has(id(Math.round(x),Math.round(y))),'in a wall');
   // off the middle line only near an opening
   assert.ok(Math.min(Math.abs(x-Math.round(x)),Math.abs(y-Math.round(y)))<=.361)
  }
 }
});
// A junction where the runner arrives with heading d and can turn to side.
function junction(run,ok=()=>true){
 const graph=run('graph');
 for(const c of run('[...paths]'))for(let d=0;d<4;d++)for(const side of [(d+1)%4,(d+3)%4]){
  const from=graph[c][(d+2)%4],on=graph[c][d],to=graph[c][side];
  if(from!=null&&on!=null&&to!=null&&graph[from][side]==null&&graph[on][side]==null&&ok(from,c,on))return {c,d,side,from,on,to}
 }
}
function place(run,p,n,next,d,progress){
 const [x,y]=run('point')(n),[dx,dy]=run('dirs')[d];
 Object.assign(p,{n,next,d,progress,wish:null,ox:0,oy:0,moving:true,x:x+dx*progress,y:y+dy*progress})
}
test('up, down, left and right mean the same whatever the heading',()=>{
 const {run,r}=playing(2),steer=run('steer'),p=r.p,graph=run('graph'),dirs=run('dirs');
 for(const n of run('[...paths]'))for(let d=0;d<4;d++){
  if(graph[n][d]==null)continue;
  place(run,p,n,null,(d+1)%4,0);p.moving=false;steer(p,d);const {x,y}=p;ticks(run,STEP*3);
  assert.ok((p.x-x)*dirs[d][0]+(p.y-y)*dirs[d][1]>.1)
 }
});
const second=run=>run("settings.motion='second'");
test('second motion: a turn pressed early waits for the opening and cuts the corner',()=>{
 const {run,r}=playing(4),{c,d,side,from,to}=junction(run),p=r.p,[cx,cy]=run('point')(c);
 second(run);
 const time=early=>{
  place(run,p,from,c,d,.05);if(early)run('steer')(p,side);let near=9,t=0;
  while(!(p.d===side&&p.next===to&&p.progress>.6)){if(!early&&p.progress>.95)run('steer')(p,side);ticks(run,STEP);t++;near=Math.min(near,Math.hypot(p.x-cx,p.y-cy));assert.ok(t<200)}
  return {near,t}
 };
 const smooth=time(true),tight=time(false);
 assert.ok(smooth.near>.15&&smooth.near<.4);assert.ok(smooth.t<tight.t)
});
test('second motion: a turn pressed a little late still works, much too late does not',()=>{
 const {run,r}=playing(4),{c,d,side,on,to}=junction(run),p=r.p;
 second(run);place(run,p,c,on,d,.25);run('steer')(p,side);ticks(run,STEP);assert.equal(p.d,side);assert.equal(p.next,to);
 ticks(run,.08);assert.equal(p.ox,0);assert.equal(p.oy,0);
 place(run,p,c,on,d,.5);run('steer')(p,side);ticks(run,STEP);assert.equal(p.d,d);assert.equal(p.wish,side)
});
test('turning back is instant and the runner stops at a wall',()=>{
 const {run,r}=playing(5),{c,d,from}=junction(run),p=r.p;
 place(run,p,from,c,d,.4);const {x,y}=p,[dx,dy]=run('dirs')[d];
 run('steer')(p,(d+2)%4);ticks(run,STEP);assert.ok((p.x-x)*dx+(p.y-y)*dy<-.05);
 ticks(run,6);assert.equal(p.moving,false);assert.equal(p.stopped,true);assert.equal(run('graph')[p.n][p.d],null);
 assert.deepEqual([p.x,p.y],[...run('point')(p.n)])
});
// A hand made maze. The runner stands at start and faces d.
function maze(rows,start,d,motion='first'){
 const {run}=load();run(`settings.motion='${motion}'`);run(`round=fresh(1);state='PLAYING';advanceEnemy=()=>{};for(const e of round.foes)e.x=e.y=-50`);
 run(`paths.clear();for(const n in graph)delete graph[n];
 ${JSON.stringify(rows)}.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='.')paths.add(id(x,y))}));
 for(const n of paths)graph[n]=dirs.map(([dx,dy])=>n+dx+dy*W).map(v=>paths.has(v)?v:null)`);
 const p=run('round.p'),n=run('id')(...start);Object.assign(p,{n,x:start[0],y:start[1],d});
 // like input.js: ask once, then repeat the answer while held
 const press=key=>{const d=run('worldDir')(p,key);run('steer')(p,d);return d};
 return {run,p,press,at:()=>[Math.round(p.x),Math.round(p.y)],
  go(seconds,hold){for(let i=0;i<Math.round(seconds/STEP);i++){if(hold!=null)run('steer')(p,hold);run('round.time=1');ticks(run,STEP)}},
  // run until the next tile centre is this near
  until(ok){for(let i=0;!ok(p);i++){assert.ok(i<900);run('round.time=1');ticks(run,STEP)}}}
}
const grid=Array.from({length:17},(_,y)=>(y%2?'. ':'..').repeat(8)+'.');
const headings=[0,1,2,3],turned=(d,by)=>(d+by)%4;
test('keys follow the runner for all four headings',()=>{
 for(const d of headings){
  for(const [key,by] of [[0,1],[1,2],[2,3],[3,0]]){
   const m=maze(grid,[8,8],d);m.press(3);m.go(.1);assert.equal(m.p.d,d);
   assert.equal(m.press(key),turned(d,by));m.go(.4);assert.equal(m.p.d,turned(d,by),'heading '+d+' key '+key)
  }
 }
});
const motions=['first','second'];
// runs the grid with some keys and lists the headings after the first one
function headingsOf(m,d,seconds){
 const seen=[];let last=d;
 for(let i=0;i<seconds/STEP;i++){m.go(STEP);if(m.p.d!==last)seen.push(last=m.p.d)}
 return seen
}
const cross=p=>p.next!==null&&p.next%2===0&&Math.floor(p.next/41)%2===0;
test('a double tap at one opening is one turn, wherever the taps land',()=>{
 for(const motion of motions)for(const d of headings)for(const key of [0,2])for(let early=.95;early>.02;early-=.1)for(const gap of [1,4,9,13,17]){
  const m=maze(grid,[8,8],d,motion);m.press(3);m.go(.1);m.until(p=>cross(p)&&1-p.progress<=early);
  m.press(key);const seen=[];let last=d;
  for(let i=0;i<70;i++){if(i===gap)m.press(key);m.go(STEP);if(m.p.d!==last)seen.push(last=m.p.d)}
  assert.deepEqual(seen,[turned(d,key?3:1)],`${motion} heading ${d} early ${early.toFixed(2)} gap ${gap}`)
 }
});
test('a second left on purpose still works, also for the nearest lane',()=>{
 for(const motion of motions)for(const d of headings)for(const wait of [.21,.27]){
  const m=maze(grid,[8,8],d,motion);m.press(3);m.go(.1);m.press(2);m.until(p=>p.d!==d);
  m.go(wait);m.press(2);assert.deepEqual(headingsOf(m,m.p.d,.4),[turned(d,2)],motion+' '+wait)
 }
});
test('left then right soon after makes an S, right before the turn replaces it',()=>{
 for(const motion of motions)for(const d of headings){
  let m=maze(grid,[8,8],d,motion);m.press(3);m.go(.1);m.press(2);m.until(p=>p.d!==d);m.go(.03);m.press(0);
  assert.deepEqual(headingsOf(m,m.p.d,.5),[d]);
  m=maze(grid,[8,8],d,motion);m.press(3);m.go(.1);m.press(2);m.press(0);assert.deepEqual(headingsOf(m,d,.5),[turned(d,1)])
 }
});
test('first motion turns exactly on tile centres, a press after the centre waits for the next opening',()=>{
 for(const d of headings){
  const m=maze(grid,[8,8],d);m.press(3);m.go(.1);m.press(2);
  for(let i=0;i<200;i++){m.go(STEP);const p=m.p;assert.ok(Math.min(Math.abs(p.x-Math.round(p.x)),Math.abs(p.y-Math.round(p.y)))<1e-9);assert.equal(p.ox,0);if(i%60===30)m.press(i%4?0:2)}
  const l=maze(grid,[8,8],d);l.press(3);l.until(p=>p.next!==null&&p.progress>.1);l.press(2);l.go(.2);assert.equal(l.p.d,d);l.go(.15);assert.equal(l.p.d,turned(d,3))
 }
});
test('changing the motion works at once, also in the middle of a corner',()=>{
 const m=maze(grid,[8,8],0,'second');m.press(3);m.go(.1);m.press(2);m.until(p=>p.d===3);assert.ok(Math.abs(m.p.ox)>.1);
 m.run("settings.motion='first'");let {x,y}=m.p;
 for(let i=0;i<20;i++){m.go(STEP);assert.ok(Math.hypot(m.p.x-x,m.p.y-y)<.11);({x,y}=m.p)}assert.equal(m.p.ox,0);
 m.go(.1);m.press(0);m.until(p=>p.d===0);assert.equal(m.p.oy,0)
});
test('repeating left long before the opening still makes one turn, and right replaces it',()=>{
 const rows=['.........','.       .','.........'];
 let m=maze(rows,[1,2],0);m.press(3);m.go(.1);for(let i=0;i<4;i++){m.press(2);m.go(.1)}
 m.until(p=>p.d===3);assert.deepEqual(m.at(),[8,2]);m.go(.1);assert.equal(m.p.d,3);
 m=maze(grid,[0,2],0);m.press(3);m.go(.05);m.press(2);m.press(0);m.go(.35);assert.equal(m.p.d,1)
});
test('down turns round at once, up drops the queued turn',()=>{
 for(const d of headings){
  const m=maze(grid,[8,8],d);m.press(3);m.go(.1);m.press(2);const back=m.press(1);assert.equal(m.p.d,back,'heading '+d);assert.equal(back,turned(d,2));
  m.go(.15,back);assert.equal(m.p.d,back);
  const u=maze(grid,[8,8],d);u.press(3);u.go(.1);u.press(2);u.go(.02);u.press(3);u.go(.25);assert.equal(u.p.d,d);assert.equal(u.p.moving,true)
 }
});
test('steer takes any direction at any time without worldDir, repeated or not',()=>{
 for(const d of headings)for(const to of headings)for(const mixed of [false,true])for(const often of [false,true]){
  const m=maze(grid,[8,8],d);m.run('steer')(m.p,d);m.go(.1);if(mixed)m.run('worldDir')(m.p,2);
  m.run('steer')(m.p,to);if(to===turned(d,2))assert.equal(m.p.d,to);
  m.go(.6,often?to:null);assert.equal(m.p.d,to);assert.equal(m.p.moving,true)
 }
 // repeating a key gives the same path as pressing it once
 const path=often=>{
  const m=maze(grid,[8,8],0),log=[];let k=9,d=0;
  for(let i=0;i<4000;i++){if(i%40===0){k=(k*1103515245+12345)%2147483648;d=(k>>12)%4;m.run('steer')(m.p,d)}m.go(STEP,often&&i%40<20?d:null);log.push(m.p.x.toFixed(6)+','+m.p.y.toFixed(6))}
  return log
 };
 assert.deepEqual(path(true).slice(0,60),path(false).slice(0,60))
});
// The holding rules of js/input.js: the newest key again every frame until its turn is taken.
function keyboard(m){
 const held=[],expire=()=>held.forEach(h=>{if(h.from!==m.p.d||h.d===m.p.d)h.done=true}),steer=d=>m.run('steer')(m.p,d);
 const again=()=>{expire();const h=held.at(-1);if(h&&!h.done)steer(h.d)};
 return {
  down(key){const h={key,done:true};held.push(h);expire();h.d=m.run('worldDir')(m.p,key);h.from=m.p.d;h.done=false;steer(h.d);expire()},
  up(key){held.splice(held.findIndex(h=>h.key===key),1);again()},
  go(seconds){for(let i=0;i<Math.round(seconds/STEP);i++){again();m.go(STEP)}}
 }
}
test('held keys turn once, never circle or flip, and an older held key does not undo a turn',()=>{
 for(const d of headings)for(const key of [0,2]){
  const L=turned(d,key?3:1),back=turned(d,2);
  const seen=script=>{const m=maze(grid,[8,8],d),k=keyboard(m);m.run('steer')(m.p,d);m.go(.1);const out=[d];
   for(const [what,arg] of script){if(what==='go')for(let i=0;i<Math.round(arg/STEP);i++){k.go(STEP);if(out.at(-1)!==m.p.d)out.push(m.p.d)}else k[what](arg)}return out};
  assert.deepEqual(seen([['down',key],['go',1]]),[d,L]);
  assert.deepEqual(seen([['down',3],['go',.02],['down',key],['go',.02],['up',key],['go',.8]]),[d,L],'up held');
  assert.deepEqual(seen([['go',.08],['down',key],['go',.04],['down',2-key],['up',2-key],['go',.8]]),[d,L],'first key still held');
  assert.deepEqual(seen([['go',.08],['down',key],['go',.03],['up',key],['down',key],['go',.8]]),[d,L],'tap, then hold');
  assert.deepEqual(seen([['down',1],['go',.8]]),[d,back])
 }
});
test('no automatic bends: at a wall the runner stops, bounces and waits for the player',()=>{
 for(const motion of motions){
  for(const rows of [['.....','    .','    .'],['.....','    .','    .']]){
   const m=maze(rows,[1,0],0,motion);m.press(3);m.until(p=>p.stopped);
   assert.equal(m.p.moving,false);assert.equal(m.p.bump,1);assert.deepEqual([m.p.x,m.p.y],[4,0]);
   m.go(.12);assert.ok(m.p.bump>0&&m.p.bump<1);m.go(.2);assert.equal(m.p.bump,0);m.go(1);assert.deepEqual([m.p.x,m.p.y,m.p.d],[4,0,0]);
   m.press(2);assert.equal(m.p.bump,1,'no bounce at the closed side');m.go(.1);assert.equal(m.p.moving,false);
   m.press(0);m.go(STEP);assert.equal(m.p.d,1);assert.equal(m.p.moving,true);assert.ok(m.p.y>0)
  }
  // a queued turn is taken at the corner without stopping, the wrong one is not
  const q=maze(['.....','    .','    .'],[1,0],0,motion);q.press(3);q.go(.2);q.press(0);q.until(p=>p.d===1);assert.equal(q.p.stopped,false);assert.equal(q.p.bump,0);
  const w=maze(['.....','    .','    .'],[1,0],0,motion);w.press(3);w.go(.2);w.press(2);w.go(1);assert.equal(w.p.stopped,true);assert.equal(w.p.d,0);
  // down leads back out
  w.press(1);w.go(.2);assert.equal(w.p.d,2);assert.equal(w.p.moving,true);assert.equal(w.p.stopped,false)
 }
});
test('keys during the countdown: the last one counts and the runner sets off',()=>{
 for(const key of [0,2]){
  const m=maze(grid,[8,8],0);m.run(`state='READY_COUNTDOWN'`);m.press(1);m.press(key);m.press(key);
  assert.equal(m.p.d,0);assert.equal(m.p.moving,false);m.run(`state='PLAYING'`);m.go(.1);assert.equal(m.p.d,key?3:1)
 }
 // no opening beside the start: run on and take the first one
 const m=maze(['.........','    .    ','    .    '],[1,0],0);m.press(0);m.go(.2);assert.equal(m.p.moving,true);m.go(.5);assert.equal(m.p.d,1)
});
test('every round starts facing an open corridor',()=>{
 const {run}=load();for(let i=0;i<200;i++){const p=run('fresh(1).p');assert.notEqual(run('graph')[p.n][p.d],null)}
});
test('any keys through worldDir: no jumps, always heading where the runner goes',()=>{
 for(let seed=1;seed<=12;seed++){
  const {run,r}=playing(seed),p=r.p;let k=seed,x=p.x,y=p.y,d;
  for(let i=0;i<4000;i++){
   k=(k*1103515245+12345)%2147483648;r.time=1;
   if(k%1000<90){d=run('worldDir')(p,(k>>12)%4);assert.ok(d>=0&&d<4)}if(d!=null&&k%3)run('steer')(p,d);
   assert.ok(p.x===x&&p.y===y);ticks(run,STEP);
   assert.ok(Math.hypot(p.x-x,p.y-y)<=6.5*STEP*1.5);x=p.x;y=p.y;assert.ok(run('paths').has(run('id')(Math.round(x),Math.round(y))))
  }
 }
});
test('nothing carries over into a new round',()=>{
 const {run}=load({seed:3});
 run(`round=fresh(3);state='PLAYING';steer(round.p,1)`);const old=run('round');old.p.shield=true;old.p.shieldLeft=5;old.mult=4;old.multLeft=1;old.p.wish=2;run('activate(round.p)');ticks(run,14);
 run('state="PLAYING";finish(false)');
 const r=run(`round=fresh(3)`),p=r.p;
 assert.notEqual(r.p,old.p);
 assert.deepEqual([p.wish,p.next,p.ox,p.oy,p.cool,p.active,p.safe,p.shield,p.moving,p.progress,p.shieldLeft,p.turned,p.side,p.stopped,p.bump],[null,null,0,0,0,0,0,false,false,0,0,null,null,false,0]);
 assert.deepEqual([r.mult,r.multLeft,r.trail.length,r.replay,r.caught,r.beat],[1,0,0,null,false,0]);
 assert.deepEqual([r.time,r.taken,r.gems.size,r.flights.length,r.used.size,r.shield,r.combo],[0,0,0,0,0,null,0]);
 assert.ok(run('graph')[p.n][p.d]!=null);
 for(const e of r.foes)assert.ok(e.mode==='scatter'&&e.chase===false&&!e.flip&&e.plan===null&&!e.moving)
});
test('nine crystals win and raise the level once; quick pickups build a combo',()=>{
 const {run,r}=playing();run('launch(round)');
 for(let k=1;k<=9;k++){
  ticks(run,.8);r.time=k;const n=[...r.gems][0],[x,y]=run('point')(n);Object.assign(r.p,{x,y,n,next:null,progress:0,moving:false});
  ticks(run,STEP);assert.equal(r.taken,k);assert.equal(r.mult,Math.min(k,5))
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
   if(t){const was=at(t-1,n);assert.ok(now.speed>was.speed&&now.level>=was.level)}
   if(n>1){const easier=at(t,n-1);assert.ok(now.speed>easier.speed&&now.level>=easier.level)}
  }
  assert.equal(at(panicAt(n),n).level,3);assert.equal(at(panicAt(n)-.01,n).level,2)
 }
 assert.deepEqual({...at(60,8)},{...at(60,50)});
 // Even at the cap every runner can outrun a guardian.
 for(const type of run('abilities'))assert.ok(run('powers')[type][2]>at(60,50).speed);
 // The HUD asks without a round number.
 run('round=fresh(1);round.level=8');assert.equal(at(35).level,3)
});
test('five characters, three abilities, and any of them together',()=>{
 const {run}=load(),heroes=run('heroes'),names=[...run('roster')].map(i=>heroes[i][0]);
 assert.deepEqual(names,['Cyber','Glitch','Shadow','Blaze','Volt']);assert.equal(new Set([...run('roster')].map(i=>heroes[i][1])).size,5);
 assert.deepEqual([...run('abilities')].map(i=>run('powers')[i][0]),['Swift','Boost','Phase']);
 for(const i of run('roster'))assert.ok(run('abilities').includes(heroes[i][3]));
 for(const hero of run('roster'))for(const type of run('abilities')){const p=run(`fresh(${type},undefined,${hero}).p`);assert.equal(p.type,type);assert.equal(p.hero,hero)}
});
test('a long stutter does not play on unseen',()=>{
 const {run,r}=playing();run('frame(0);frame(1500)');assert.ok(r.time<=.26)
});
// Full guardian rules with a runner that turns at random and cannot be caught.
function hunt(seed,level,each){
 const {run}=load({seed});run(`settings.guards=5;level=${level};round=fresh(1);state='PLAYING';collision=()=>{};takeShield=()=>{};collect=()=>{}`);
 const r=run('round'),tick=run('tick');let k=seed;
 while(run('state')==='PLAYING'){
  k=(k*1103515245+12345)%2147483648;if(k%1000<25)run('steer')(r.p,(k>>12)%4);
  const was=r.foes.map(e=>({...e}));tick(STEP);if(run('state')==='PLAYING')each(r,was,run)
 }
}
test('scatter and chase take turns, panic mode only chases',()=>{
 const {run}=load(),at=run('modeAt'),panicAt=run('panicAt');
 for(let n=1;n<=8;n++){
  const waves=[];for(let t=0;t<60;t+=.01)if(waves.at(-1)!==at(t,n))waves.push(at(t,n));
  assert.deepEqual(waves,['scatter','chase','scatter','chase','scatter','chase']);
  for(let t=panicAt(n);t<60;t++)assert.equal(at(t,n),'chase')
 }
});
test('guardians turn back only when the mode changes, move smoothly and stay on the paths',()=>{
 for(let seed=1;seed<=10;seed++){
  const left=[0,0,0,0,0],flips=[0,0,0,0,0];let mode='scatter';
  hunt(seed,seed%8+1,(r,was,run)=>{
   if(r.foes[0].mode!==mode){mode=r.foes[0].mode;left.fill(1)}
   r.foes.forEach((e,i)=>{
    assert.equal(e.chase,e.mode==='chase');
    if(was[i].moving&&e.d===(was[i].d+2)%4){assert.equal(left[i]--,1,'dithering');flips[i]++}
    assert.ok(Math.hypot(e.x-was[i].x,e.y-was[i].y)<=run('difficulty')(r.time).speed*STEP+1e-9,'jumped');
    assert.ok(Math.min(Math.abs(e.x-Math.round(e.x)),Math.abs(e.y-Math.round(e.y)))<1e-9);
    assert.ok(run('paths').has(run('id')(Math.round(e.x),Math.round(e.y))))
   })
  });
  assert.deepEqual(flips,[5,5,5,5,5])
 }
});
test('guardians know their way one tile ahead',()=>{
 hunt(3,1,(r,was)=>r.foes.forEach((e,i)=>{if(e.n!==was[i].n&&was[i].plan!=null&&!was[i].flip&&e.mode===was[i].mode)assert.equal(e.d,was[i].plan)}))
});
test('guardians do not run stacked for long',()=>{
 for(let seed=1;seed<=20;seed++){
  const time={};let most=0;
  hunt(seed,1,r=>{for(const [a,b] of [[0,1],[0,2],[0,3],[0,4],[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]]){
   const k=a+''+b,near=Math.hypot(r.foes[a].x-r.foes[b].x,r.foes[a].y-r.foes[b].y)<.7;
   time[k]=near?(time[k]||0)+STEP:0;most=Math.max(most,time[k])
  }});
  assert.ok(most<4,'stacked '+most.toFixed(1)+' s, seed '+seed)
 }
});
test('three characters: chaser, ambusher and flanker aim at different tiles',()=>{
 const {run,r}=playing(1),target=run('targetOf'),p=r.p,[a,b,c]=r.foes;
 for(const e of r.foes){e.mode='chase';[e.x,e.y]=[1,1]}
 const {c:n,d,on}=junction(run,(f,n,on)=>{const [x,y]=run('point')(n);return x>8&&x<16&&y>4&&y<12});place(run,p,n,on,d,0);
 assert.equal(target(a,r),on);assert.equal(target(b,r),run('ahead')(p,4));assert.notEqual(target(b,r),on);
 const mid=run('point')(run('ahead')(p,2)),[x,y]=run('point')(target(c,r));
 assert.ok(x>=mid[0]&&y>=mid[1],'flanker takes the side away from the chaser');
 for(const e of r.foes)e.mode='scatter';
 assert.equal(new Set(r.foes.map(e=>target(e,r))).size,r.foes.length);
 for(const e of r.foes)assert.ok(run('paths').has(target(e,r)))
});
test('the fourth guards the crystal, the fifth backs off when it is close, except in panic mode',()=>{
 const {run,r}=playing(1),target=run('targetOf'),p=r.p,at=p.next??p.n;
 const gem=[...run('paths')].find(n=>n!==at);r.gems.clear();r.gems.add(gem);
 const e=(type,far)=>({type,mode:'chase',x:p.x+far,y:p.y});
 assert.equal(target(e(7,8),r),gem);assert.equal(target(e(7,3),r),at);r.gems.clear();assert.equal(target(e(7,8),r),at);
 r.time=5;assert.equal(target(e(8,8),r),at);assert.equal(target(e(8,3),r),run('homeOf(4)'));
 r.time=59;assert.equal(target(e(8,3),r),at);
 for(let i=0;i<50;i++){run('carve()');for(let t=0;t<10;t++)assert.ok(run('paths').has(run('homeOf('+t+')')))}
});
test('a runner who waits is safe for the first moments',()=>{
 for(let seed=1;seed<=100;seed++){const {run}=load({seed});run(`level=8;round=fresh(1);state='PLAYING'`);ticks(run,2.2);assert.equal(run('state'),'PLAYING')}
});
test('the bot plays full rounds without breaking a rule',()=>{
 const g=game();
 for(const type of [1,2,3])for(let i=0;i<8;i++){
  const out=play(g,type,1+i,i);assert.ok(out.time<=60&&out.taken<=9);assert.equal(out.win,out.taken===9)
 }
});
test('each quick crystal raises the multiplier by one up to 5, four quiet seconds end it',()=>{
 const {run,r}=playing(),paid=[];
 for(let i=0;i<7;i++)paid.push(run('earn')(r,100));
 assert.deepEqual(paid,[100,200,300,400,500,500,500]);assert.equal(r.score,2500);assert.equal(r.multLeft,1);
 ticks(run,2);assert.ok(Math.abs(r.multLeft-.5)<1e-6);assert.equal(r.mult,5);
 ticks(run,2.1);assert.equal(r.multLeft,0);assert.equal(r.mult,1);assert.equal(run('earn')(r,100),100)
});
// The runner goes d from a crossing, one guardian is put near it each tick.
function pass(route,setup=''){
 const {run,r}=playing(1,3);run(setup);const felt=[];run('buzz=k=>calls.push(k)');
 const p=r.p,e=r.foes[0];for(const [x,y,ex,ey,d=0] of route){Object.assign(p,{x,y,d});Object.assign(e,{x:ex,y:ey});run('passes(round)')}
 return {r,run,felt:[...run('calls')]}
}
test('slipping past a guardian is a near miss, once per pass',()=>{
 const past=[[5,5,7,5],[5.8,5,7,5],[6.2,5,7,4],[7.5,5,7,3.9],[9,5,7,4]];
 let {r,felt}=pass(past);
 assert.equal(r.nearAt,r.time);assert.equal(r.nearPoints,50);assert.equal(r.score,50);assert.equal(r.multLeft,1);assert.deepEqual(felt,['near']);
 assert.equal(pass([...past,...past]).r.score,50,'same guardian again at once');
 // chased from behind, or going up to it and back again
 assert.equal(pass([[5,5,3,5],[6,5,4.8,5],[7,5,5.8,5],[9,5,6,5]]).r.score,0);
 assert.equal(pass([[5,5,7,5],[5.8,5,7,5],[5.7,5,6.9,5,2],[4.9,5,6.8,5,2]]).r.score,0);
 assert.equal(pass(past,'round.p.safe=1').r.score,0);assert.equal(pass(past,'round.p.active=1').r.score,0)
});
test('the bot gets some near misses in real rounds, not dozens',()=>{
 const g=game();let n=0;
 for(let i=0;i<30;i++){let last=-10;play(g,1+i%3,1,i,{watch(r){if(r.nearAt!==last){last=r.nearAt;n++}}})}
 assert.ok(n>5&&n<90,n+' in 30 rounds')
});
test('a catch is replayed for two seconds before the results, other endings are not',()=>{
 const {run,r}=playing();ticks(run,4);assert.equal(r.trail.length,76);
 touch(r);ticks(run,STEP);assert.equal(run('state'),'LOST');assert.equal(r.caught,true);
 const t=r.trail.map(s=>s.t);assert.ok(t.every((v,i)=>!i||v>t[i-1]));assert.equal(t.at(-1),r.time);assert.ok(t.at(-1)-t[0]>2.4&&t.at(-1)-t[0]<2.7);
 const end=r.trail.at(-1);assert.deepEqual([end.p.x,end.p.y,end.p.d],[r.p.x,r.p.y,r.p.d]);assert.equal(end.foes.length,r.foes.length);assert.equal(end.foes[0].x,r.foes[0].x);
 assert.equal(new Set(r.trail).size,76);
 ticks(run,.3);assert.equal(r.replay,null);ticks(run,.2);let was=r.replay;assert.ok(was>=0&&was<.2);
 ticks(run,1);assert.ok(Math.abs(r.replay-was-1)<.02);assert.equal(run('calls').length,0);assert.equal(run('state'),'LOST');
 ticks(run,1);assert.equal(r.replay,null);assert.equal(r.shown,true);assert.deepEqual([...run('calls')],['result']);ticks(run,3);assert.equal(run('calls').length,1);
 for(const how of ['round.time=59.99','finish(true)']){
  const {run,r}=playing();run(how);ticks(run,.95);assert.equal(r.replay,null);assert.equal(r.shown,true);assert.equal(run('skipReplay()'),false)
 }
});
test('a press skips the replay, but not in the first moment, and does it once',()=>{
 const {run,r}=playing();assert.equal(run('skipReplay()'),false);
 ticks(run,1);touch(r);ticks(run,STEP);assert.equal(run('skipReplay()'),true);assert.ok(!r.shown);
 ticks(run,1.2);assert.equal(run('skipReplay()'),true);assert.equal(r.shown,true);assert.equal(r.replay,null);
 assert.deepEqual([...run('calls')],['result']);assert.equal(run('skipReplay()'),false);ticks(run,3);assert.equal(run('calls').length,1)
});
test('heartbeats come faster when a guardian is closer, and are felt',()=>{
 const beats=dist=>{
  const {run,r}=playing();run('buzz=k=>calls.push(k)');let n=0,was=0;const e=r.foes[0];
  for(let i=0;i<5/STEP;i++){e.x=r.p.x+dist;e.y=r.p.y;run('tick')(STEP);if(r.beat>was)n++;was=r.beat}
  assert.equal(run('calls').filter(k=>k==='heart').length,n);return n
 };
 const far=beats(6),mid=beats(3.5),close=beats(1);assert.equal(far,0);assert.ok(mid>3&&close>mid*1.5)
});
test('vibration: crystal, shield, hit, caught and win, and nothing without buzz()',()=>{
 const {run,r}=playing();run('buzz=k=>calls.push(k);warned=0;launch(round)');
 let [x,y]=run('point(round.shield)');Object.assign(r.p,{x,y,n:r.shield});ticks(run,STEP);touch(r);ticks(run,STEP);away(r);
 ticks(run,1.6);const n=[...r.gems][0]??r.flights[0].n;[x,y]=run('point')(n);Object.assign(r.p,{x,y,n,next:null,progress:0,moving:false});ticks(run,STEP);
 touch(r);ticks(run,STEP);assert.deepEqual([...run('calls')].filter(k=>k!=='heart'),['shield','hit','crystal','caught'])
});
test('daily maze: the same all day for everybody, another one tomorrow and next round',()=>{
 const look=(day,level,before='',seed=1)=>{
  const {run}=load({seed});run(`settings.maze='daily';level=${level};${before}`);const random=run('Math.random');
  const r=run(`round=fresh(1,new Date(${day}))`);run('launch(round)');assert.equal(run('Math.random'),random);
  return JSON.stringify([[...run('paths')],r.p.n,r.p.d,r.foes.map(e=>e.n),r.shield,[...r.used]])
 };
 const today=look('2027,0,15,9',1);
 assert.equal(look('2027,0,15,23,59',1,'',77),today);
 assert.equal(look('2027,0,15,12',1,`for(let i=0;i<5;i++){round=fresh(3,new Date(2027,0,15));launch(round)}settings.maze='random';fresh(2);settings.maze='daily'`,5),today);
 assert.equal(look('2027,0,15',1,`state='DEMO';fresh(1);state='MENU'`,9),today);
 assert.notEqual(look('2027,0,16',1),today);assert.notEqual(look('2027,0,15',2),today);
 const days=new Set();for(let d=1;d<=60;d++)days.add(look('2027,0,'+d,1+d%3));assert.equal(days.size,60)
});
test('random maze: another one every time, and Math.random is never replaced',()=>{
 const {run}=load(),seen=new Set(),random=run('Math.random');
 for(let i=0;i<30;i++){run('fresh(1)');seen.add(run('[...paths].join()'))}
 assert.equal(seen.size,30);assert.equal(run('Math.random'),random);
 assert.throws(()=>run(`using(()=>.5,()=>{throw Error('x')})`));assert.notEqual(run('rand()'),.5)
});
test('the demo plays by itself, starts again, and touches nothing',()=>{
 for(const maze of ['daily','random']){
  const {run}=load({seed:4});run(`settings.maze='${maze}';level=3;buzz=k=>calls.push('buzz '+k);save=()=>calls.push('save');startDemo()`);
  assert.equal(run('state'),'DEMO');const tick=run('tick'),rounds=new Set();let crystals=0,still=0,most=0;
  for(let i=0;i<150/STEP;i++){
   tick(STEP);const r=run('round');if(!rounds.has(r)){rounds.add(r);most=0}
   if(r.taken>most){crystals++;most=r.taken}if(!r.p.moving&&!r.over)still++;
   assert.equal(run('state'),'DEMO')
  }
  assert.ok(rounds.size>=2);assert.ok(crystals>15,'only '+crystals);assert.ok(still*STEP<8,'stood still '+still*STEP);
  assert.equal(run('level'),3);assert.equal(run('scores').length,0);assert.deepEqual([...run('calls')],[]);
  run('stopDemo()');assert.equal(run('round'),null);assert.notEqual(run('state'),'DEMO');tick(STEP)
 }
});

test('one coin on every corner and crossing, none in straight corridors or under the start',()=>{
 for(let seed=1;seed<40;seed++){
  const {run}=load({seed}),r=run('fresh(1)'),graph=run('graph');
  for(const n of run('paths')){
   const [e,s,w,north]=graph[n],turns=(e!=null||w!=null)&&(s!=null||north!=null);
   assert.equal(r.coins.has(n),turns&&n!==r.p.n)
  }
  assert.equal(r.coinsAll,r.coins.size)
 }
});
test('a coin is taken once, pays 10 points and leaves crystals and multiplier alone',()=>{
 const {run}=load();run(`round=fresh(1);state='PLAYING';advanceEnemy=()=>{};for(const e of round.foes)e.x=e.y=-50`);
 const r=run('round'),small=()=>[...r.coins].find(n=>!r.bigCoins.has(n)),n=small(),all=r.coinsAll;
 run(`round.p=Object.assign(actor(${n},1),{hero:1,wish:null,turned:null,sinceTurn:9,ox:0,oy:0,flash:0,shieldLeft:0,safe:0})`);
 run('takeCoins(round)');assert.equal(r.score,10);assert.equal(r.coinsGot,1);assert.equal(r.coins.size,all-1);
 run('takeCoins(round)');assert.equal(r.score,10);assert.equal(r.mult,1);assert.equal(r.taken,0);
 const m=small();run(`settings.coins=false;[round.p.x,round.p.y]=point(${m});takeCoins(round)`);
 assert.equal(r.score,10);assert.ok(r.coins.has(m))
});
test('a few big coins, far apart, pay 20 points, or 10 when they are switched off',()=>{
 for(const [size,many] of [['normal',4],['big',6],['huge',8]])for(let seed=1;seed<12;seed++){
  const {run}=load({seed});run(`settings.mapSize='${size}'`);const r=run('fresh(1)'),big=[...r.bigCoins];
  assert.equal(big.length,many);for(const n of big)assert.ok(r.coins.has(n));
  const W=run('W'),gap=(a,b)=>Math.hypot(a%W-b%W,(a/W|0)-(b/W|0));
  for(const a of big)for(const b of big)if(a!==b)assert.ok(gap(a,b)>=7,`${size} ${seed}: ${gap(a,b)}`)
 }
 const {run}=load();run(`round=fresh(1);state='PLAYING'`);const r=run('round'),[a,b]=r.bigCoins;
 const take=n=>run(`[round.p.x,round.p.y]=point(${n});takeCoins(round)`);
 take(a);assert.equal(r.score,20);assert.equal(r.coinScore,20);assert.equal(r.coinsGot,1);assert.equal(r.mult,1);
 run('settings.bigCoins=false');take(b);assert.equal(r.score,30)
});
test('the floor remembers every tile the runner was on, and only those',()=>{
 const {run}=load();run(`round=fresh(1);state='PLAYING';advanceEnemy=()=>{};for(const e of round.foes)e.x=e.y=-50`);
 const r=run('round'),been=new Set([r.p.n]);
 for(let i=0;i<900;i++){if(i%40===0)run(`steer(round.p,${i/40%4})`);run('tick(1/90)');been.add(run('id(Math.round(round.p.x),Math.round(round.p.y))'))}
 assert.ok(r.lit.size>4);for(const n of r.lit.keys())assert.ok(been.has(n)&&run('paths').has(n));
 assert.equal(run('fresh(1).lit.size'),1)
});

test('six kinds of maps: one piece, no dead ends, never two tiles wide, a new one every time',()=>{
 const {run}=load({seed:3});
 for(const kind of run('Object.keys(maps)')){
  const seen=new Set();
  for(let i=0;i<150;i++){
   const size=['normal','big','huge'][i%3],[w,h]=run('mapSizes')[size],W=run('W');
   const starts=run(`carve('${kind}','${size}')`),paths=run('paths');
   assert.ok(starts.length>7,kind);assert.ok(run('sound()'),kind);assert.ok(paths.size>=110*w*h/425,kind+size+paths.size);
   for(const n of paths){
    const x=n%W,y=(n-x)/W;
    assert.ok(x>0&&x<w-1&&y>0&&y<h-1,kind);
    assert.ok(!(paths.has(n+1)&&paths.has(n+W)&&paths.has(n+W+1)),kind)
   }
   seen.add([...paths].sort().join())
  }
  assert.equal(seen.size,150)
 }
});
test('mirror maps are symmetric, twist maps after half a turn',()=>{
 const {run}=load();
 for(let i=0;i<60;i++)for(const size of ['normal','big','huge'])for(const [kind,twin] of [['mirror','id(cols-1-n%W,n/W|0)'],['twist','id(cols-1-n%W,rows-1-(n/W|0))']]){
  run(`carve('${kind}','${size}')`);assert.ok(run(`[...paths].every(n=>paths.has(${twin}))`),kind+size)
 }
});
test('kind of map: a mix changes every try, a chosen kind stays',()=>{
 const {run}=load();let last;const seen=new Set();
 for(let i=0;i<80;i++){const {map}=run('fresh(1)');assert.notEqual(map,last);last=map;seen.add(map)}
 assert.equal(seen.size,6);
 for(const kind of run('Object.keys(maps)')){run(`settings.mapStyle='${kind}'`);for(let i=0;i<3;i++)assert.equal(run('fresh(1).map'),kind)}
 run("settings.mapStyle='nonsense'");assert.ok(run('maps')[run('fresh(1).map')])
});

// ---- bigger maps and difficulty
const sized=(size,level,more='',seed=1)=>{
 const {run}=load({seed});run(`settings.mapSize='${size}';level=${level};${more}`);
 run(`round=fresh(1);state='PLAYING';for(const e of round.foes){e.x=e.y=-50}advanceEnemy=()=>{}`);return {run,r:run('round')}
};
test('the default map has one crystal in every round and no extra fog',()=>{
 for(const level of [1,4,5,9]){const {run,r}=sized('normal',level);run('launch(round)');assert.equal(r.flights.length,1);assert.equal(r.twin,null);assert.equal(run('moreFog(round)'),0);assert.deepEqual([run('cols'),run('rows')],[25,17])}
});
test('bigger maps: two places up to round 4, one crystal and more fog from round 5',()=>{
 for(const size of ['big','huge'])for(let level=1;level<9;level++){
  const {run,r}=sized(size,level,'',level);run('launch(round)');
  assert.equal(r.flights.length,level<5?2:1);assert.equal(run('moreFog(round)'),level<5?0:.2);assert.equal(r.size,size)
 }
});
test('difficulty and the switches change how long there are two crystals',()=>{
 const count=(level,more)=>{const {run,r}=sized('big',level,more);run('launch(round)');return r.flights.length};
 for(const [hard,last] of [['easy',6],['normal',4],['hard',2],['insane',0]]){
  if(last)assert.equal(count(last,`settings.difficulty='${hard}'`),2);assert.equal(count(last+1,`settings.difficulty='${hard}'`),1)
 }
 assert.equal(count(1,'settings.twins=false'),1);
 const {run}=sized('big',6,'settings.laterFog=false');assert.equal(run('moreFog(round)'),0)
});
test('taking either place takes both, counts once and launches the next pair',()=>{
 for(const which of [0,1])for(let seed=1;seed<=30;seed++){
  const {run,r}=sized('big',1,'',seed);run('launch(round)');ticks(run,.8);
  for(let k=1;k<=9;k++){
   const both=[...r.gems];assert.equal(both.length,2);assert.notEqual(both[0],both[1]);assert.ok(!both.includes(r.shield));
   assert.equal(run('kindOf')(r,both[0]),k-1);assert.equal(run('kindOf')(r,both[1]),k-1);
   const [x,y]=run('point')(both[which]);Object.assign(r.p,{x,y,n:both[which],next:null,progress:0,moving:false});
   ticks(run,STEP);assert.equal(r.taken,k);assert.equal(r.gems.size,0);assert.deepEqual([...r.twinAt].slice(0,2),[...run('point')(both[1-which])]);
   if(k<9){assert.equal(r.flights.length,2);ticks(run,.8)}
  }
  assert.equal(run('state'),'WON')
 }
});
test('the two places are well apart and can be reached',()=>{
 let close=0,all=0;
 for(let seed=1;seed<=60;seed++){const {run,r}=sized('huge',1,'',seed);for(let k=0;k<9;k++){r.flights=[];run('launch(round)');const [a,b]=r.flights;assert.ok(run('paths').has(b.n));all++;if(run('field')(a.n)[b.n]<10)close++}}
 assert.ok(close/all<.02,close+' of '+all)
});
test('guardians get faster with the difficulty but never as fast as the slowest runner',()=>{
 const {run}=load(),slow=Math.min(...run('abilities').map(i=>run('powers')[i][2]));let last=0;
 for(const hard of ['easy','normal','hard','insane']){run(`settings.mapSize='huge';settings.difficulty='${hard}';round=fresh(1)`);const v=run('difficulty(60,8).speed');assert.ok(v>last&&v<=slow-.2+1e-9);last=v}
 run(`settings.difficulty='nonsense';settings.mapSize='nonsense';round=fresh(1)`);assert.equal(run('round.hard+round.size'),'normalnormal')
});
test('the demo of the stall screen always plays on the default map',()=>{
 const {run}=load();run(`settings.mapSize='huge';settings.difficulty='insane';startDemo()`);assert.equal(run('round.size+round.hard+cols'),'normalnormal25')
});
test('a bot can play bigger maps to the end',()=>{
 for(const mapSize of ['big','huge']){const g=game(undefined,{mapSize});for(let i=0;i<8;i++){const out=play(g,1+i%3,1+i%6,i);assert.ok(out.taken<=9&&out.time<=60);assert.equal(out.win,out.taken===9)}}
});

test('more guardians on bigger maps and higher difficulties: 2 to 5 on the default map, 7 to 10 on the biggest',()=>{
 const {run}=load(),count=(size,hard)=>run(`settings.mapSize='${size}';settings.difficulty='${hard}';fresh(1).foes.length`),hards=['easy','normal','hard','insane'];
 const table=['normal','big','huge'].map(size=>hards.map(hard=>count(size,hard)));
 assert.deepEqual(table,[[2,3,4,5],[5,6,7,8],[7,8,9,10]])
});
test('twenty looks: no two alike in a round, a new mix every try, the switch keeps the first ones',()=>{
 const {run}=load();run("settings.mapSize='huge';settings.difficulty='insane'");
 assert.equal(run('guardianLooks.length'),20);assert.equal(new Set(run('guardianLooks.map(l=>l[1])')).size,20);
 const seen=new Set(),mixes=new Set();
 for(let i=0;i<60;i++){const looks=[...run('fresh(1).foes.map(e=>e.look)')];assert.equal(new Set(looks).size,10);for(const l of looks){assert.ok(l>=0&&l<20);seen.add(l)}mixes.add(looks.join())}
 assert.equal(seen.size,20);assert.ok(mixes.size>58);
 run('settings.guardMix=false');assert.deepEqual([...run('fresh(1).foes.map(e=>e.look)')],[0,1,2,3,4,5,6,7,8,9])
});
test('all twenty at once: everyone is different and can walk, on every map size',()=>{
 for(const size of ['normal','big','huge']){
  const {run}=load({seed:5});run(`settings.guards=20;settings.mapSize='${size}';round=fresh(1);state='PLAYING';collision=()=>{}`);
  assert.equal(new Set(run('round.foes.map(e=>e.look)')).size,20);
  const from=[...run('round.foes.map(e=>e.n)')];for(let i=0;i<300;i++)run('for(const e of round.foes)advanceEnemy(e,round,1/60);round.time+=1/60');
  assert.ok([...run('round.foes.map(e=>e.n)')].filter((n,i)=>n!==from[i]).length>15,size)
 }
});
test('the mix does not change the map of the day',()=>{
 const look=mix=>{const {run}=load({seed:mix?3:9});run(`settings.maze='daily';settings.guardMix=${mix};round=fresh(1,new Date(2027,0,30));launch(round)`);return run('JSON.stringify([[...paths],round.p.n,round.foes.map(e=>e.n),[...round.used],round.shield])')};
 assert.equal(look(true),look(false))
});
