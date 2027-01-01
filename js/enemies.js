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
const sizeSpeed={big:1.06,huge:1.08},speedMost=5.7; // two crystals make a bigger map easy, so they run faster there. Always slower than every runner
const hardness=r=>difficulties[r?.hard]||difficulties.normal;
// on bigger maps the first rounds have every crystal in two places
const early=r=>r.size!=='normal'&&r.level<=hardness(r).twins;
const moreFog=r=>hardness(r).fog+(r.size!=='normal'&&!early(r)&&setting('laterFog')?.2:0);
function difficulty(t,n=round?.level??level){
 return {level:Math.min(3,Math.floor(t/phaseLength(n))),speed:Math.min(speedMost,(speedStart+levelSteps(n)*speedRound+t*speedRise)*hardness(round).speed*(sizeSpeed[round?.size]||1))}
}
// Each phase opens with a scatter, then they chase. Panic mode is all chase.
function modeAt(t,n){
 const phase=Math.floor(t/phaseLength(n));
 return phase<3&&t-phase*phaseLength(n)<[4.5,3.5,2.5][phase]-levelSteps(n)*.15?'scatter':'chase'
}
// one corner each: chaser, ambusher, flanker, crystal guard. the prowler stays in the middle
// the second five wait in the middle of the sides and of the map, the last ten in between
const homes=[()=>[cols-2,1],()=>[1,1],()=>[cols-2,rows-2],()=>[1,rows-2],()=>[(cols-1)/2,(rows-1)/2],
 ()=>[cols-2,(rows-1)/2],()=>[(cols-1)/2,1],()=>[(cols-1)/2,rows-2],()=>[1,(rows-1)/2],()=>[(cols-1)/4,(rows-1)/2],
 ...[[3,2],[1,0],[3,4],[3,0],[1,4],[1,1],[3,3],[3,1],[1,3],[2,1]].map(([x,y])=>()=>[(cols-1)*x/4,(rows-1)*y/4])];
const mostGuards=homes.length;
const homeOf=slot=>{const [x,y]=homes[slot](),n=id(x,y);return slot===4||slot>8?nearestPath(x,y):paths.has(n)?n:nearestPath(...point(n))};
// more guardians on a bigger map and on a higher difficulty: easy, normal, hard, insane
const guardTable={normal:[2,3,4,5],big:[5,6,7,8],huge:[7,8,9,10]};
// the runner of the demo looks better with three at most
function guardCount(size='normal',hard='normal'){
 if(state==='DEMO')return 3;
 const own=Math.round(setting('guards'));
 return own?Math.max(2,Math.min(mostGuards,own)):guardTable[size][Object.keys(difficulties).indexOf(hard)]
}
// 20 looks, drawn in js3d/ghosts.js and js3d/more-ghosts.js. The look has nothing to do with how one plays
const guardianLooks=[['METEOR','#ff8a3d'],['BUG','#5b7bff'],['OCTO','#e45cf0'],['SLIME','#6bea62'],['SAUCER','#ffe14d'],
 ['SHROOM','#ff5f5f'],['ROBO','#4fcfc8'],['JELLY','#b596ff'],['CRAB','#ff6b3a'],['SNAIL','#ef5f95'],['BAT','#8a5cf0'],['BOO','#f2f4ff'],['CACTUS','#2fae6a'],['PUMPKIN','#ff9a1f'],['DRAKO','#2fd0b0'],
 ['BEE','#ffc928'],['PENGUIN','#4a6ab0'],['FROG','#a4e03a'],['CUBE','#a8a0b8'],['STAR','#fff07a']];
// always from Math.random, so the maps of the day stay the same
function dressUp(foes){
 const looks=guardianLooks.map((_,i)=>i),mix=setting('guardMix')?using(()=>Math.random(),()=>shuffle(looks)):looks;
 foes.forEach((e,i)=>e.look=mix[i]);return foes
}
function spawn(start,count=guardCount()){
 const distances=field(start),far=[...paths].filter(n=>distances[n]>=13);
 const foes=[];
 for(let i=0;i<count;i++){
  // nearer to its own corner than to the runner, so the first scatter leads away
  const home=field(homeOf(i)),calm=far.filter(n=>home[n]<distances[n]-6),pool=calm.length>8?calm:far;
  const apart=list=>list.filter(n=>foes.every(e=>distance(e,actor(n,0))>5)),free=list=>list.filter(n=>!foes.some(e=>e.n===n));
  const n=sample([apart(pool),apart(far),free(pool),free(far)].find(list=>list.length));
  // five ways to play, the sixth starts again with the first
  foes.push({...actor(n,i%5+4),slot:i,mode:'scatter',chase:false,plan:null,flip:false})
 }
 return dressUp(foes)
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
 if(e.mode==='scatter')return homeOf(e.slot??e.type-4);
 if(e.type===5&&distance(e,p)>2)return ahead(p,4);
 if(e.type===6&&distance(e,p)>2){
  // other side of the runner from the chaser
  const chaser=r.foes.find(f=>f.type===4)||e,[x,y]=point(ahead(p,2));
  return nearestPath(2*x-chaser.x,2*y-chaser.y)
 }
 // stands guard at the crystal until the runner comes near
 if(e.type===7&&distance(e,p)>5&&r.gems.size)return [...r.gems][0];
 // comes close, then loses its nerve. not in panic mode
 if(e.type===8&&distance(e,p)<4&&difficulty(r.time,r.level).level<3)return homeOf(e.slot??4);
 return p.next??p.n
}
// who goes first when two are in each other's way
const goesFirst=(f,e)=>(f.slot??f.type)<(e.slot??e.type);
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
  const crowded=r.foes.some(f=>goesFirst(f,e)&&distance(e,f)<4&&(f.n===v||f.next===v||f.next===n&&f.plan===i));
  const value=(costs[v]??99)+(crowded?6:0);
  if(value<best){best=value;dir=i}
 }
 return dir
}
function advanceEnemy(e,r,dt){
 const mode=modeAt(r.time,r.level);
 if(e.mode!==mode){e.mode=mode;e.chase=mode==='chase';e.flip=e.moving}
 // drop back when running on top of another one
 const close=r.foes.some(f=>goesFirst(f,e)&&f.d===e.d&&distance(e,f)<1.5);
 travel(e,dt*difficulty(r.time,r.level).speed*[1,.96,.93,.86,.88][e.type-4]*(close?.75:1),a=>{
  let d=a.plan;
  // turn back only when the mode changed
  if(a.flip){a.flip=false;d=(a.d+2)%4}
  if(d==null||graph[a.n][d]==null)d=aim(a,r,a.n,a.moving?a.d:null);
  a.plan=aim(a,r,graph[a.n][d],d); // one tile ahead
  return d
 })
}
