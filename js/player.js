const heroes=[
 ['Classic','Balanced movement','#ffda37',5.6],
 ['Cyber','Faster movement','#39f8ff',6.5],
 ['Glitch','Burst of speed','#ff529b',5.9],
 ['Shadow','Phase past guardians','#b088ff',5.6]
];
// playable runners (index in heroes)
const roster=[1,2,3];
const corner=.36; // how early or late a turn may be, in tiles
// 0 right, 1 down, 2 left, 3 up. remembered until the next opening
function steer(p,d){
 p.wish=d;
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
 p.ox=rx-along*dx;p.oy=ry-along*dy;p.d=d;p.wish=null;p.moving=true
}
function tryCorner(p){
 const d=p.wish;
 if(d==null||p.next===null||d%2===p.d%2)return;
 if(p.progress<=corner&&graph[p.n][d]!=null)turnAt(p,p.n,d);
 else if(1-p.progress<=corner&&graph[p.next][d]!=null)turnAt(p,p.next,d)
}
function runPlayer(p,dt){
 for(const k of ['active','cool','flash'])p[k]=Math.max(0,p[k]-dt);
 let step=dt*heroes[p.type][3]*(p.type===2&&p.active?1.62:1);
 const less=v=>Math.sign(v)*Math.max(0,Math.abs(v)-step);
 p.ox=less(p.ox||0);p.oy=less(p.oy||0);
 tryCorner(p);
 while(step>0){
  if(p.next===null){
   if(p.wish!=null&&graph[p.n][p.wish]!=null){p.d=p.wish;p.wish=null;p.moving=true}
   if(!p.moving||graph[p.n][p.d]==null){p.moving=false;break}
   p.next=graph[p.n][p.d]
  }
  const part=Math.min(1-p.progress,step);
  p.progress+=part;step-=part;
  if(p.progress>=1-1e-9){p.n=p.next;p.next=null;p.progress=0}
 }
 const [x,y]=point(p.n);
 p.x=x+dirs[p.d][0]*p.progress+p.ox;p.y=y+dirs[p.d][1]*p.progress+p.oy
}
