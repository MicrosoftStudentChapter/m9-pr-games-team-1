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
  for(const e of r.foes)assert.ok(far[e.n]>=13)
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
 const {run}=load(),slow=Math.min(...run('roster').map(i=>run('heroes')[i][3]));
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
  const {run,r}=playing(seed,1+seed%3),steer=run('steer'),p=r.p,paths=run('paths'),id=run('id'),top=run('heroes')[p.type][3]*1.62*STEP*1.5;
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
test('a turn pressed early waits for the opening and cuts the corner',()=>{
 const {run,r}=playing(4),{c,d,side,from,to}=junction(run),p=r.p,[cx,cy]=run('point')(c);
 const time=early=>{
  place(run,p,from,c,d,.05);if(early)run('steer')(p,side);let near=9,t=0;
  while(!(p.d===side&&p.next===to&&p.progress>.6)){if(!early&&p.progress>.95)run('steer')(p,side);ticks(run,STEP);t++;near=Math.min(near,Math.hypot(p.x-cx,p.y-cy));assert.ok(t<200)}
  return {near,t}
 };
 const smooth=time(true),tight=time(false);
 assert.ok(smooth.near>.15&&smooth.near<.4);assert.ok(smooth.t<tight.t)
});
test('a turn pressed a little late still works, much too late does not',()=>{
 const {run,r}=playing(4),{c,d,side,on,to}=junction(run),p=r.p;
 place(run,p,c,on,d,.25);run('steer')(p,side);ticks(run,STEP);assert.equal(p.d,side);assert.equal(p.next,to);
 ticks(run,.08);assert.equal(p.ox,0);assert.equal(p.oy,0);
 place(run,p,c,on,d,.5);run('steer')(p,side);ticks(run,STEP);assert.equal(p.d,d);assert.equal(p.wish,side)
});
test('turning back is instant and the runner stops at a wall',()=>{
 const {run,r}=playing(5),{c,d,from}=junction(run),p=r.p;
 place(run,p,from,c,d,.4);const {x,y}=p,[dx,dy]=run('dirs')[d];
 run('steer')(p,(d+2)%4);ticks(run,STEP);assert.ok((p.x-x)*dx+(p.y-y)*dy<-.05);
 ticks(run,6);assert.equal(p.moving,false);assert.equal(run('graph')[p.n][p.d],null);
 assert.deepEqual([p.x,p.y],[...run('point')(p.n)])
});
// A hand made maze. The runner stands at start and faces d.
function maze(rows,start,d,seed=1){
 const {run}=load({seed});run(`round=fresh(1);state='PLAYING';advanceEnemy=()=>{};for(const e of round.foes)e.x=e.y=-50`);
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
test('two quick lefts go round the block, left then right makes an S',()=>{
 for(const d of headings)for(const early of [.9,.6,.4,.2])for(const gap of [1,4,9]){
  const run2=(k1,k2)=>{
   const m=maze(grid,[8,8],d);m.press(3);m.go(.1);m.until(p=>p.next!==null&&1-p.progress<=early&&m.run('point')(p.next).every(v=>v%2===0));
   m.press(k1);m.go(gap*STEP);m.press(k2);const seen=[m.p.d];
   for(let i=0;i<50;i++){m.go(STEP);if(seen.at(-1)!==m.p.d)seen.push(m.p.d)}
   return seen.filter((v,i)=>i||v!==d).slice(0,2).join()
  };
  const say=`heading ${d} early ${early} gap ${gap}`,L=turned(d,3),R=turned(d,1),back=turned(d,2);
  assert.equal(run2(2,2),[L,back].join(),'left left, '+say);
  assert.equal(run2(0,0),[R,back].join(),'right right, '+say);
  assert.equal(run2(2,0),[L,d].join(),'left right, '+say);
  assert.equal(run2(0,2),[R,d].join(),'right left, '+say)
 }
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
  assert.deepEqual(seen([['go',.08],['down',key],['go',.04],['down',2-key],['up',2-key],['go',.8]]),[d,L,d],'first key still held');
  assert.deepEqual(seen([['go',.08],['down',key],['go',.03],['up',key],['down',key],['go',.8]]),[d,L,back],'tap, then hold');
  assert.deepEqual(seen([['down',1],['go',.8]]),[d,back])
 }
 const m=maze(['.....','.   .','.....'],[1,2],0),k=keyboard(m);k.down(2);let last=m.p.d,flips=0;
 for(let i=0;i<400;i++){k.go(STEP);if(m.p.d===(last+2)%4)flips++;last=m.p.d}
 assert.equal(flips,0);assert.equal(m.p.moving,true)
});
test('a plain bend is followed smoothly, a fork stops the runner',()=>{
 const m=maze(['.....','.   .','.....'],[1,2],0);m.press(3);let {x,y}=m.p;
 for(let i=0;i<500;i++){m.go(STEP);assert.equal(m.p.moving,true);const s=Math.hypot(m.p.x-x,m.p.y-y);assert.ok(s>.05&&s<.11,'jump or stop '+s);({x,y}=m.p)}
 // facing the fork, left and right are the two ways out
 for(const [key,d] of [[2,3],[0,1],[1,2]]){
  const f=maze(['    .','    .','.....','    .','    .'],[1,2],0);f.press(3);f.go(1.2);
  assert.equal(f.p.moving,false);assert.deepEqual([f.p.x,f.p.y],[4,2]);
  assert.equal(f.press(3),0);f.go(.1);assert.equal(f.p.moving,false);
  f.press(key);f.go(.1);assert.equal(f.p.d,d);assert.equal(f.p.moving,true)
 }
 // a queued left is still a left after the bend
 const q=maze(['.....','    .',' ....','    .','    .'],[1,0],0);q.press(3);q.go(.3);q.press(2);q.until(p=>p.d===1);assert.equal(q.p.wish,0)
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
 run(`round=fresh(3);state='PLAYING';steer(round.p,1)`);const old=run('round');old.p.shield=true;old.p.shieldLeft=5;old.p.then=1;old.p.wish=2;run('activate(round.p)');ticks(run,14);
 run('state="PLAYING";finish(false)');
 const r=run(`round=fresh(3)`),p=r.p;
 assert.notEqual(r.p,old.p);
 assert.deepEqual([p.wish,p.next,p.ox,p.oy,p.cool,p.active,p.safe,p.shield,p.moving,p.progress,p.shieldLeft,p.then,p.turned,p.after],[null,null,0,0,0,0,0,false,false,0,0,null,null,null]);
 assert.deepEqual([r.time,r.taken,r.gems.size,r.flights.length,r.used.size,r.shield,r.combo],[0,0,0,0,0,null,0]);
 assert.ok(run('graph')[p.n][p.d]!=null);
 for(const e of r.foes)assert.ok(e.mode==='scatter'&&e.chase===false&&!e.flip&&e.plan===null&&!e.moving)
});
test('nine crystals win and raise the level once; quick pickups build a combo',()=>{
 const {run,r}=playing();run('launch(round)');
 for(let k=1;k<=9;k++){
  ticks(run,.8);r.time=k;const n=[...r.gems][0],[x,y]=run('point')(n);Object.assign(r.p,{x,y,n,next:null,progress:0,moving:false});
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
   if(t){const was=at(t-1,n);assert.ok(now.speed>was.speed&&now.level>=was.level)}
   if(n>1){const easier=at(t,n-1);assert.ok(now.speed>easier.speed&&now.level>=easier.level)}
  }
  assert.equal(at(panicAt(n),n).level,3);assert.equal(at(panicAt(n)-.01,n).level,2)
 }
 assert.deepEqual({...at(60,8)},{...at(60,50)});
 // Even at the cap every runner can outrun a guardian.
 for(const type of run('roster'))assert.ok(run('heroes')[type][3]>at(60,50).speed);
 // The HUD asks without a round number.
 run('round=fresh(1);round.level=8');assert.equal(at(35).level,3)
});
test('the roster is Cyber, Glitch and Shadow, without Classic',()=>{
 const {run}=load();assert.deepEqual([...run('roster')].map(i=>run('heroes')[i][0]),['Cyber','Glitch','Shadow'])
});
test('a long stutter does not play on unseen',()=>{
 const {run,r}=playing();run('frame(0);frame(1500)');assert.ok(r.time<=.26)
});
// Full guardian rules with a runner that turns at random and cannot be caught.
function hunt(seed,level,each){
 const {run}=load({seed});run(`level=${level};round=fresh(1);state='PLAYING';collision=()=>{};takeShield=()=>{};collect=()=>{}`);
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
  const left=[0,0,0],flips=[0,0,0];let mode='scatter';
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
  assert.deepEqual(flips,[5,5,5])
 }
});
test('guardians know their way one tile ahead',()=>{
 hunt(3,1,(r,was)=>r.foes.forEach((e,i)=>{if(e.n!==was[i].n&&was[i].plan!=null&&!was[i].flip&&e.mode===was[i].mode)assert.equal(e.d,was[i].plan)}))
});
test('guardians do not run stacked for long',()=>{
 for(let seed=1;seed<=20;seed++){
  const time={};let most=0;
  hunt(seed,1,r=>{for(const [a,b] of [[0,1],[0,2],[1,2]]){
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
 assert.equal(new Set(r.foes.map(e=>target(e,r))).size,3);
 for(const e of r.foes)assert.ok(run('paths').has(target(e,r)))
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
