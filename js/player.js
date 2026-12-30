const heroes=[
 ['Classic','Balanced movement','#ffda37',5.6],
 ['Cyber','Faster movement','#39f8ff',6.5],
 ['Glitch','Burst of speed','#ff529b',5.9],
 ['Shadow','Phase past guardians','#b088ff',5.7]
];
// playable runners (index in heroes)
const roster=[1,2,3];
const corner=.36; // how early or late a turn may be, in tiles
// 0 right, 1 down, 2 left, 3 up in the maze. remembered until the next opening.
// Presses go through worldDir() first, then only the first call counts and held keys may repeat it.
function steer(p,d){
 if(p.ask!==undefined){if(d!==p.ask)return;p.ask=null}
 if(p.chain){p.chain=false;p.then=d;return}
 p.then=null;p.wish=p.moving&&d===p.d?null:d;
 if(p.next!==null&&d===(p.d+2)%4){
  [p.n,p.next]=[p.next,p.n];p.progress=1-p.progress;p.d=d;p.wish=null
 }
}
function activate(p){
 if(p.type<2||p.cool>0)return;
 p.active=p.type===2?2.3:1.8;p.cool=p.type===2?9:12;fx('power');
}
// Turn at tile n from where the runner stands. What is left over sideways
// goes into ox,oy and shrinks as it runs, so the corner is cut diagonally.
function turnAt(p,n,d){
 const [x,y]=point(n),[dx,dy]=dirs[d],rx=p.x-x,ry=p.y-y,back=graph[n][(d+2)%4];
 let along=rx*dx+ry*dy;
 if(along<0&&back==null)along=0;
 if(along<-1e-9){p.n=back;p.next=n;p.progress=1+along}
 else{p.n=n;p.next=graph[n][d];p.progress=Math.max(0,along)}
 p.ox=rx-along*dx;p.oy=ry-along*dy;p.moving=true;took(p,d,n)
}
// the turn after this one moves up. turned stops a press right after a turn from turning again on the same tile
function took(p,d,n){
 if(d!==p.d)p.turned=n;
 p.d=d;p.wish=p.then??null;p.then=null
}
// Only one side open at the end of a corridor: that side. At a fork the runner has to choose.
function bend(n,d){
 if(graph[n][d]!=null)return null;
 const open=[1,3].map(v=>(d+v)%4).filter(v=>graph[n][v]!=null);
 return open.length===1?open[0]:null
}
// a queued left stays a left after a bend
const keepSide=(wish,from,to)=>wish==null?null:(wish+to-from+4)%4;
function tryCorner(p){
 if(p.next===null)return;
 const d=p.wish,side=d!=null&&d%2!==p.d%2,early=1-p.progress<=corner;
 if(side&&p.progress<=corner&&p.turned!==p.n&&graph[p.n][d]!=null)return turnAt(p,p.n,d);
 if(!early)return;
 if(side&&graph[p.next][d]!=null)return turnAt(p,p.next,d);
 const b=bend(p.next,p.d);
 if(b!=null){const wish=keepSide(d,p.d,b);turnAt(p,p.next,b);p.wish=wish}
}
function runPlayer(p,dt){
 for(const k of ['active','cool','flash'])p[k]=Math.max(0,p[k]-dt);
 let step=dt*heroes[p.type][3]*(p.type===2&&p.active?1.62:1);
 const less=v=>Math.sign(v)*Math.max(0,Math.abs(v)-step);
 p.ox=less(p.ox||0);p.oy=less(p.oy||0);
 tryCorner(p);
 while(step>0){
  if(p.next===null){
   const w=p.wish;
   if(w!=null&&graph[p.n][w]!=null){p.moving=true;took(p,w,p.n)}
   else{
    if(w!=null&&w%2!==p.d%2&&graph[p.n][p.d]!=null)p.moving=true; // no opening here yet, run on to it
    const b=bend(p.n,p.d);if(p.moving&&b!=null){p.wish=keepSide(w,p.d,b);p.d=b;p.turned=p.n}
   }
   if(!p.moving||graph[p.n][p.d]==null){p.moving=false;break}
   p.next=graph[p.n][p.d]
  }
  const part=Math.min(1-p.progress,step);
  p.progress+=part;step-=part;
  if(p.progress>=1-1e-9){p.n=p.next;p.next=null;p.progress=0;p.turned=null}
 }
 const [x,y]=point(p.n);
 p.x=x+dirs[p.d][0]*p.progress+p.ox;p.y=y+dirs[p.d][1]*p.progress+p.oy
}
