// Plans the way for a runner that plays by itself: the demo here and the bot in tests/bot.js.
// g holds the game's own functions. seen are the guardians it knows of. blind ignores them.
// Returns the directions from here on and whether the ability would help now.
function planRoute(g,r,seen,{blind=false,old=false,steady=1.5}={}){
 const {graph,field,distance,heroes,powers,difficulty}=g,p=r.p;
 const foes=seen.map(e=>({guess:e.guess??1,cost:field(e.next??e.n),lead:e.next==null?0:1-e.progress}));
 const speed=(powers?powers[p.type][2]:heroes[p.type][3])*(p.type===2&&p.active?1.62:1),pace=difficulty(r.time,r.level).speed;
 const near=Math.min(...seen.map(e=>distance(e,p)));
 const bold=blind||p.type===3&&p.active>.5||p.safe>.5;
 const worth=new Map([...r.gems,...r.flights.map(f=>f.n)].map(n=>[n,100]));
 if(r.shield!=null)worth.set(r.shield,old||near<6?92:40);
 // with a shield on it takes more risks, until the time is nearly up. margin is in seconds
 const margin=p.shieldLeft>1.5?-.3:.25;
 // seconds until a guardian could be there, counted from the runner's arrival
 const room=(at,len)=>Math.min(...foes.map(f=>(f.cost[at]+f.lead)*f.guess))/pace-len/speed;
 const spread=(from,dir,len,limit)=>{
  const seen=new Map([[from,{len,dir,from:null}]]);
  for(const [at,s] of seen){
   if(s.len>=limit||at!==from&&!bold&&room(at,s.len)<margin)continue;
   graph[at].forEach((v,i)=>{if(v!=null&&!seen.has(v)&&!(at===from&&i===(dir+2)%4))seen.set(v,{len:s.len+1,dir:i,from:at})})
  }
  return seen
 };
 const starts=p.next==null?graph[p.n].flatMap((v,d)=>v==null?[]:[[v,d,1]]):[[p.next,p.d,1-p.progress],[p.n,(p.d+2)%4,p.progress]];
 let best=-Infinity,goal;
 for(const [n,d,len] of starts){
  const seen=spread(n,d,len,34);
  for(const [at,s] of seen){
   const spare=room(at,s.len),risky=!bold&&spare<margin;
   if(risky&&at!==n)continue;
   const prize=worth.get(at);
   let value=(prize?prize-s.len*2:0)+Math.min(spare,3)*(prize?1:4)-(p.next!=null&&d!==p.d?steady:0)-(risky?200:0);
   // no way on from there means boxed in
   if(prize&&!bold){let free=0;for(const [v,q] of spread(at,s.dir,s.len,s.len+9))if(room(v,q.len)>margin)free++;if(free<9)value-=(9-free)*14}
   if(value>best){best=value;goal={seen,at}}
  }
 }
 const ability=p.type===3&&near<1.5||p.type===2&&(near<3||worth.has(goal.at)&&goal.seen.get(goal.at).len>5);
 const route=[];for(let n=goal.at;n!=null;n=goal.seen.get(n).from)route.unshift(goal.seen.get(n).dir);
 return {route,ability}
}
// The next turn on the route, if no earlier opening on that side would take it first.
function turnAhead(graph,p,route){
 const i=route.findIndex(d=>d!==route[0]);
 if(i<0||i>4||p.next===null)return null;
 let n=p.next;
 for(let k=1;k<i;k++){if(graph[n][route[i]]!=null)return null;n=graph[n][route[0]]}
 return route[i]
}
const demoGame={graph,field,distance,heroes,powers,difficulty};
let demoWait=0,demoTaken=0;
function newDemo(){
 if(typeof rollStage==='function')rollStage();
 const h=sample(roster);round=fresh(heroes[h][3],undefined,h);round.level=1;round.ready=0;round.tries=1;demoWait=demoTaken=0;launch(round)
}
// A round that plays itself behind the stall screen. Saves nothing and makes no sound.
function startDemo(){state='DEMO';newDemo()}
function stopDemo(){if(state==='DEMO'){state='MENU';round=null}}
function demoTick(r,dt){
 if(r.over){
  r.end+=dt;r.shake=Math.max(0,r.shake-dt);r.beat=Math.max(0,r.beat-dt*3.5);
  if(r.end>1.2){if(typeof cut==='function')cut();newDemo()}
  return
 }
 if((demoWait-=dt)<=0||r.taken!==demoTaken){
  demoWait=.1;demoTaken=r.taken;
  const p=r.p,{route,ability}=planRoute(demoGame,r,r.foes,{steady:25});
  if(ability)activate(p);
  // the way ends at a wall: go on round the corner, not into it
  if(route[0]===p.d&&p.next!==null){
   let end=p.next;for(const d of route.slice(1))end=graph[end][d];
   const last=route.at(-1);
   if(graph[end][last]==null)route.push([1,3].map(v=>(last+v)%4).find(d=>graph[end][d]!=null))
  }
  const turn=turnAhead(graph,p,route);
  if(route[0]!==p.d||p.next===null)steer(p,route[0]);
  else if(turn!=null)steer(p,turn);
  else if(p.wish!=null)steer(p,p.d)
 }
 play(r,dt)
}
