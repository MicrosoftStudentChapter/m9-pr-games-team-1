// A skilled player for balance checks: plans routes, keeps a way out, uses the shield and the ability.
// It sees the guardians late, like a person, and behind its back only as far as the radar goes, and now and then it only looks at the crystal.
// Set to win round 1 of version 1 about half the time. Still an estimate, not a real player.
const {load,random,planner}=require('./load.js'),{planRoute,turnAhead}=planner();
const STEP=1/90,LAG=.2,SLIP=.38; // seconds behind, slips per second
const RADAR=5.5;
function game(tag,settings={}){
 const {run,reseed}=load({tag});
 if(!tag)for(const [k,v] of Object.entries(settings))run(`settings.${k}=${JSON.stringify(v)}`);
 const g=run('({tick,dirs,graph,field,distance,heroes,powers:typeof powers==="undefined"?null:powers,difficulty,activate,steer,begin(t,n,day){level=n;round=fresh(t,day);state="READY_COUNTDOWN";return round},get state(){return state}})');
 g.reseed=reseed;g.old=!!tag;return g
}
function play(g,type,level,seed,{slip=SLIP,lag=LAG,watch}={}){
 g.reseed(seed);const chance=random(seed^0x5bd1e995),r=g.begin(type,level,new Date(2027,0,1+seed)),seen=[];
 let wait=0,blind=0,guess=Array(10).fill(1),regard=0;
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
 const seen=view.map((e,i)=>({...e,guess:guess[i]})).filter(e=>e.known),p=r.p;
 const {route,ability}=planRoute(g,r,seen,{blind,old:g.old}),turn=turnAhead(g.graph,p,route);
 if(ability)g.activate(p);
 (g.old?pressOld:press)(g,p,route[0],turn)
}
function press({steer,graph},p,now,turn){
 if(now!==p.d||p.next==null)return steer(p,now);
 // just past an opening the second motion would still take it
 if(turn!=null){if(p.progress>.36||graph[p.n][turn]==null)steer(p,turn)}
 else if(p.wish!=null)steer(p,p.d)
}
// version 1 keys: turn left or right, turn around, run
function pressOld({steer},p,now,turn){
 const side=(from,to)=>to===(from+1)%4?0:2;
 p.turn=null;
 if(now===(p.d+2)%4)steer(p,1);
 else if(p.next==null&&now!==p.d)return steer(p,side(p.d,now));
 else steer(p,3);
 if(turn!=null)steer(p,side(now,turn))
}
module.exports={game,play};
