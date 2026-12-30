// A simple player for balance checks. It uses only the real controls: run, turn, turn around, ability.
// Its results are relative: good for comparing rounds and runners, not for predicting real players.
const {load,random}=require('./load.js');
const STEP=1/90,REACT=.2;
function game(){
 const {run,reseed}=load();
 const g=run('({tick,graph,field,distance,heroes,difficulty,activate,steer,begin(t,n){level=n;round=fresh(t);state="READY_COUNTDOWN";return round},get state(){return state}})');
 g.reseed=reseed;return g
}
// Plays one round. slip is how often a decision ignores the guardians, like a distracted player.
function play(g,type,level,seed,slip=.12){
 g.reseed(seed);const chance=random(seed^0x5bd1e995),r=g.begin(type,level);
 let wait=0;
 while(true){
  const state=g.state;
  if(state==='WON'||state==='LOST')return {win:state==='WON',taken:r.taken,time:r.time,caught:state==='LOST'&&r.time<60};
  if(state==='PLAYING'&&(wait-=STEP)<=0){wait=REACT*(.7+.6*chance());think(g,r,chance()<slip)}
  g.tick(STEP)
 }
}
function think({graph,field,distance,heroes,difficulty,activate,steer},r,careless){
 const p=r.p,foes=r.foes.map(e=>({cost:field(e.next??e.n),lead:e.next==null?0:1-e.progress}));
 const speed=heroes[p.type][3]*(p.type===2&&p.active?1.62:1),pace=difficulty(r.time,r.level).speed;
 const near=Math.min(...r.foes.map(e=>distance(e,p)));
 const bold=careless||p.type===3&&p.active>.5||p.safe>.5;
 const worth=new Map([...r.gems,...r.flights.map(f=>f.n)].map(n=>[n,100]));
 if(r.shield!=null)worth.set(r.shield,92);
 // Look along every route, ahead or by turning around, and skip tiles a guardian reaches first.
 const starts=p.next==null?graph[p.n].flatMap((v,d)=>v==null?[]:[[v,d,1]]):[[p.next,p.d,1-p.progress],[p.n,(p.d+2)%4,p.progress]];
 let best=-Infinity,goal;
 for(const [n,d,len] of starts){
  const seen=new Map([[n,{len,dir:d,from:null}]]),queue=[n];
  for(const at of queue){
   const s=seen.get(at),t=s.len/speed,room=Math.min(...foes.map(f=>f.cost[at]+f.lead))/pace-t,risky=!bold&&room<.25;
   if(risky&&at!==n)continue;
   const value=(worth.has(at)?worth.get(at)-s.len*2:0)+Math.min(room,3)*(worth.has(at)?1:4)-(p.next!=null&&d!==p.d?1.5:0)-(risky?200:0);
   if(value>best){best=value;goal={seen,at}}
   if(s.len<34)graph[at].forEach((v,i)=>{if(v!=null&&!seen.has(v)&&!(at===n&&i===(d+2)%4)){seen.set(v,{len:s.len+1,dir:i,from:at});queue.push(v)}})
  }
 }
 if(p.type===3&&near<1.5||p.type===2&&(near<3||worth.has(goal.at)&&goal.seen.get(goal.at).len>5))activate(p);
 const route=[];for(let n=goal.at;n!=null;n=goal.seen.get(n).from)route.unshift(goal.seen.get(n).dir);
 const side=(from,to)=>to===(from+1)%4?0:2;
 p.turn=null;
 if(route[0]===(p.d+2)%4)steer(p,1);
 else if(p.next==null&&route[0]!==p.d)return steer(p,side(p.d,route[0]));
 else steer(p,3);
 // A queued turn takes the first opening, so press it one tile ahead.
 if(route[1]!=null&&route[1]!==route[0])steer(p,side(route[0],route[1]))
}
module.exports={game,play};
