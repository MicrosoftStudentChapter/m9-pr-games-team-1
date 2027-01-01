// a bit harder every round, stops at 8
const levelSteps=n=>Math.min(n,8)-1,phaseLength=n=>15-levelSteps(n)*.5;
const panicAt=n=>3*phaseLength(n); // panic mode start (seconds)
const speedStart=3.8,speedRound=.05,speedRise=.01;
// speed: of the guardians. fog: added to the fog. twins: rounds with two crystals to choose from on bigger maps
const difficulties={
 easy:{name:'EASY',speed:.92,fog:-.12,twins:6},
 normal:{name:'NORMAL',speed:1,fog:0,twins:4},
 hard:{name:'HARD',speed:1.07,fog:.12,twins:2},
 insane:{name:'INSANE',speed:1.15,fog:.25,twins:0}
};
const hardness=r=>difficulties[r?.hard]||difficulties.normal;
// on bigger maps the first rounds have every crystal in two places
const early=r=>r.size!=='normal'&&r.level<=hardness(r).twins;
const moreFog=r=>hardness(r).fog+(r.size!=='normal'&&!early(r)&&setting('laterFog')?.2:0);
function difficulty(t,n=round?.level??level){
 return {level:Math.min(3,Math.floor(t/phaseLength(n))),speed:(speedStart+levelSteps(n)*speedRound+t*speedRise)*hardness(round).speed}
}
// Each phase opens with a scatter, then they chase. Panic mode is all chase.
function modeAt(t,n){
 const phase=Math.floor(t/phaseLength(n));
 return phase<3&&t-phase*phaseLength(n)<[4.5,3.5,2.5][phase]-levelSteps(n)*.15?'scatter':'chase'
}
// one corner each: chaser, ambusher, flanker, crystal guard. the prowler stays in the middle
const corners={4:()=>id(cols-2,1),5:()=>id(1,1),6:()=>id(cols-2,rows-2),7:()=>id(1,rows-2)};
const homeOf=type=>{const n=corners[type]?.();return n==null?nearestPath((cols-1)/2,(rows-1)/2):paths.has(n)?n:nearestPath(...point(n))};
// the runner of the demo looks better with three at most
const guardCount=()=>Math.max(2,Math.min(state==='DEMO'?3:5,Math.round(setting('guards'))||4));
function spawn(start,count=guardCount()){
 const distances=field(start),far=[...paths].filter(n=>distances[n]>=13);
 const foes=[];
 for(let i=0;i<count;i++){
  // nearer to its own corner than to the runner, so the first scatter leads away
  const home=field(homeOf(i+4)),calm=far.filter(n=>home[n]<distances[n]-6),pool=calm.length>8?calm:far;
  const spaced=pool.filter(n=>foes.every(e=>distance(e,actor(n,0))>5));
  const n=sample(spaced.length?spaced:pool.filter(n=>!foes.some(e=>e.n===n)));
  foes.push({...actor(n,i+4),mode:'scatter',chase:false,plan:null,flip:false})
 }
 return foes
}
// Breadth-first distances from the goal give a shortest path on this unweighted grid.
// shut is a tile the path may not use.
function field(goal,shut){
 const queue=[goal],cost={[goal]:0};
 for(const n of queue)for(const v of graph[n])if(v!=null&&v!==shut&&cost[v]==null){
  cost[v]=cost[n]+1;queue.push(v);
 }
 return cost;
}
// the tile some steps in front of the runner, round bends too
function ahead(p,steps){
 let n=p.next??p.n,d=p.d;
 for(let i=0;i<steps;i++){
  if(graph[n][d]==null)d=[1,3].map(v=>(d+v)%4).find(h=>graph[n][h]!=null);
  n=graph[n][d]
 }
 return n
}
function nearestPath(x,y){
 let best=Infinity,at;
 for(const n of paths){const [a,b]=point(n),v=Math.hypot(a-x,b-y);if(v<best){best=v;at=n}}
 return at
}
function targetOf(e,r){
 const p=r.p;
 if(e.mode==='scatter')return homeOf(e.type);
 if(e.type===5&&distance(e,p)>2)return ahead(p,4);
 if(e.type===6&&distance(e,p)>2){
  // other side of the runner from the chaser
  const chaser=r.foes.find(f=>f.type===4)||e,[x,y]=point(ahead(p,2));
  return nearestPath(2*x-chaser.x,2*y-chaser.y)
 }
 // stands guard at the crystal until the runner comes near
 if(e.type===7&&distance(e,p)>5&&r.gems.size)return [...r.gems][0];
 // comes close, then loses its nerve. not in panic mode
 if(e.type===8&&distance(e,p)<4&&difficulty(r.time,r.level).level<3)return homeOf(8);
 return p.next??p.n
}
// Way out of tile n when arriving with heading d. Never back the way it came.
function aim(e,r,n,d){
 const p=r.p;let target=targetOf(e,r);
 if(n===target&&e.mode==='chase')target=n===p.next?p.n:p.next??p.n;
 const costs=field(target,n===target?undefined:n);
 let best=Infinity,dir;
 for(const i of [3,2,1,0]){ // same order as the arcade: up, left, down, right
  const v=graph[n][i];
  if(v==null||d!=null&&i===(d+2)%4)continue;
  // leave the way another guardian took to that one
  const crowded=r.foes.some(f=>f.type<e.type&&distance(e,f)<4&&(f.n===v||f.next===v||f.next===n&&f.plan===i));
  const value=(costs[v]??99)+(crowded?6:0);
  if(value<best){best=value;dir=i}
 }
 return dir
}
function advanceEnemy(e,r,dt){
 const mode=modeAt(r.time,r.level);
 if(e.mode!==mode){e.mode=mode;e.chase=mode==='chase';e.flip=e.moving}
 // drop back when running on top of another one
 const close=r.foes.some(f=>f.type<e.type&&f.d===e.d&&distance(e,f)<1.5);
 travel(e,dt*difficulty(r.time,r.level).speed*[1,.96,.93,.86,.88][e.type-4]*(close?.75:1),a=>{
  let d=a.plan;
  // turn back only when the mode changed
  if(a.flip){a.flip=false;d=(a.d+2)%4}
  if(d==null||graph[a.n][d]==null)d=aim(a,r,a.n,a.moving?a.d:null);
  a.plan=aim(a,r,graph[a.n][d],d); // one tile ahead
  return d
 })
}
