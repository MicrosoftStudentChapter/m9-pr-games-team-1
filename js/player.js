// who runs: name, animal, colour and the ability that is offered first. The ability is chosen on its own page.
const heroes=[
 ['Classic','Cat','#ffda37',1],
 ['Cyber','Cat','#39f8ff',1],
 ['Glitch','Dog','#ff529b',2],
 ['Shadow','Panda','#b088ff',3],
 ['Blaze','Lion','#ffb02e',1],
 ['Volt','Wolf','#a4ff3d',2]
];
// playable runners (index in heroes)
const roster=[1,2,3,4,5];
// abilities: name, what it does, speed in tiles per second, colour. p.type is the index
const powers=[
 ['None','Normal speed',5.6,'#ffda37'],
 ['Swift','Always faster, nothing to press',6.5,'#4cf4ff'],
 ['Boost','A burst of speed for 2 seconds, ready again after 9',5.9,'#ff8a3d'],
 ['Phase','Run right through guardians for 2 seconds, ready again after 12',5.9,'#b98bff']
];
const abilities=[1,2,3];
const corner=.36; // second motion only: how early or late a turn may be, in tiles
// 0 right, 1 down, 2 left, 3 up in the maze. One turn is remembered until the next opening.
// Safe to repeat every frame.
function steer(p,d){
 if(d===p.wish)return;
 p.wish=p.moving&&d===p.d?null:d;
 if(p.stopped&&graph[p.n][d]==null)p.bump=1; // that way is a wall too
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
// turned stops a press right after a turn from turning again on the same tile
function took(p,d,n){
 if(d!==p.d){p.turned=n;p.side=[null,0,null,2][(d-p.d+4)%4];p.sinceTurn=0}
 p.d=d;p.wish=null;p.stopped=false
}
function tryCorner(p){
 const d=p.wish;
 if(p.next===null||d==null||d%2===p.d%2)return;
 if(p.progress<=corner&&p.turned!==p.n&&graph[p.n][d]!=null)turnAt(p,p.n,d);
 else if(1-p.progress<=corner&&graph[p.next][d]!=null)turnAt(p,p.next,d)
}
// first motion turns exactly on the tile centre, second motion cuts the corner
function runPlayer(p,dt){
 for(const k of ['active','cool','flash'])p[k]=Math.max(0,p[k]-dt);
 p.bump=Math.max(0,p.bump-dt*4);p.sinceTurn+=dt;
 let step=dt*powers[p.type][2]*(p.type===2&&p.active?1.62:1);
 const less=v=>Math.sign(v)*Math.max(0,Math.abs(v)-step);
 p.ox=less(p.ox||0);p.oy=less(p.oy||0);
 if(setting('motion')==='second')tryCorner(p);
 while(step>0){
  if(p.next===null){
   const w=p.wish;
   if(w!=null&&graph[p.n][w]!=null){p.moving=true;took(p,w,p.n)}
   else if(w!=null&&w%2!==p.d%2&&graph[p.n][p.d]!=null)p.moving=true; // no opening here yet, run on to it
   if(!p.moving)break;
   // a wall: stop, bounce and wait for the player
   if(graph[p.n][p.d]==null){p.moving=false;p.stopped=true;p.bump=1;fx('bump');break}
   p.next=graph[p.n][p.d]
  }
  const part=Math.min(1-p.progress,step);
  p.progress+=part;step-=part;
  if(p.progress>=1-1e-9){p.n=p.next;p.next=null;p.progress=0;p.turned=null}
 }
 const [x,y]=point(p.n);
 p.x=x+dirs[p.d][0]*p.progress+p.ox;p.y=y+dirs[p.d][1]*p.progress+p.oy
}
