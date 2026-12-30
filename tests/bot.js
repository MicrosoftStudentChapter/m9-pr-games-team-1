// A skilled player for balance checks: plans routes, keeps a way out, uses the shield and the ability.
// It sees the guardians late, like a person, and behind its back only as far as the radar goes, and now and then it only looks at the crystal.
// Set to win round 1 of version 1 about half the time. Still an estimate, not a real player.
const {load,random}=require('./load.js');
const STEP=1/90,LAG=.2,SLIP=.35; // seconds behind, slips per second
const RADAR=5.5;
function game(tag){
 const {run,reseed}=load({tag});
 const g=run('({tick,dirs,graph,field,distance,heroes,difficulty,activate,steer,begin(t,n){level=n;round=fresh(t);state="READY_COUNTDOWN";return round},get state(){return state}})');
 g.reseed=reseed;g.old=!!tag;return g
}
function play(g,type,level,seed,{slip=SLIP,lag=LAG,watch}={}){
 g.reseed(seed);const chance=random(seed^0x5bd1e995),r=g.begin(type,level),seen=[];
 let wait=0,blind=0,guess=[1,1,1],regard=0;
 while(true){
  const state=g.state;
  if(state==='WON'||state==='LOST')return {win:state==='WON',taken:r.taken,time:r.time,caught:state==='LOST'&&r.time<60};
  if(state==='PLAYING'){
   const [dx,dy]=g.dirs[r.p.d];
   // in front means within 45 degrees of straight ahead
   seen.push(r.foes.map(({x,y,n,next,progress})=>{
    const ax=x-r.p.x,ay=y-r.p.y,far=Math.hypot(ax,ay);
    return {x,y,n,next,progress,known:far<RADAR||ax*dx+ay*dy>far*.7}
   }));if(seen.length>Math.round(lag/STEP))seen.shift();
   if(blind>0)blind-=STEP;else if(chance()<slip*STEP)blind=.4+.8*chance();
   // misjudges how far off each guardian is, by up to 40 percent
   if((regard-=STEP)<=0){regard=1;guess=guess.map(()=>.6+.8*chance())}
   // one key press in ten is missed
   if((wait-=STEP)<=0){wait=.08+.08*chance();if(chance()>.1)think(g,r,seen[0],blind>0,guess)}
  }
  g.tick(STEP);watch?.(r,g.state)
 }
}
function think(g,r,view,blind,guess){
 const {graph,field,distance,heroes,difficulty,activate}=g,p=r.p;
 view=view.map((e,i)=>({...e,guess:guess[i]})).filter(e=>e.known);
 const foes=view.map(e=>({guess:e.guess,cost:field(e.next??e.n),lead:e.next==null?0:1-e.progress}));
 const speed=heroes[p.type][3]*(p.type===2&&p.active?1.62:1),pace=difficulty(r.time,r.level).speed;
 const near=Math.min(...view.map(e=>distance(e,p)));
 const bold=blind||p.type===3&&p.active>.5||p.safe>.5;
 const worth=new Map([...r.gems,...r.flights.map(f=>f.n)].map(n=>[n,100]));
 if(r.shield!=null)worth.set(r.shield,g.old||near<6?92:40);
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
   let value=(prize?prize-s.len*2:0)+Math.min(spare,3)*(prize?1:4)-(p.next!=null&&d!==p.d?1.5:0)-(risky?200:0);
   // no way on from there means boxed in
   if(prize&&!bold){let free=0;for(const [v,q] of spread(at,s.dir,s.len,s.len+9))if(room(v,q.len)>margin)free++;if(free<9)value-=(9-free)*14}
   if(value>best){best=value;goal={seen,at}}
  }
 }
 if(p.type===3&&near<1.5||p.type===2&&(near<3||worth.has(goal.at)&&goal.seen.get(goal.at).len>5))activate(p);
 const route=[];for(let n=goal.at;n!=null;n=goal.seen.get(n).from)route.unshift(goal.seen.get(n).dir);
 (g.old?pressOld:press)(g,p,route)
}
function press({steer,graph},p,[now,then]){
 if(now!==p.d||p.next==null)return steer(p,now);
 // just past an opening the key would still take it
 if(then!=null&&then!==now){if(p.progress>.36||graph[p.n][then]==null)steer(p,then)}
 else if(p.wish!=null)steer(p,p.d)
}
// version 1 keys: turn left or right, turn around, run
function pressOld({steer},p,[now,then]){
 const side=(from,to)=>to===(from+1)%4?0:2;
 p.turn=null;
 if(now===(p.d+2)%4)steer(p,1);
 else if(p.next==null&&now!==p.d)return steer(p,side(p.d,now));
 else steer(p,3);
 if(then!=null&&then!==now)steer(p,side(now,then))
}
module.exports={game,play};
