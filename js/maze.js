const dirs=[[1,0],[0,1],[-1,0],[0,-1]], W=41,H=29; // room for the biggest map, tiles are numbered with it
const mapSizes={normal:[25,17],big:[33,23],huge:[41,29]};
let cols=25,rows=17; // size of the map in play, set by carve
const id=(x,y)=>y*W+x, point=n=>[n%W,Math.floor(n/W)];
const paths=new Set();
const graph={};
// Everything about a round is drawn with rand, so a daily maze can use its own numbers.
let rand=()=>Math.random();
function using(source,make){
 const was=rand;rand=source;
 try{return make()}finally{rand=was}
}
// small number generator, the same seed gives the same row of numbers
const numbers=seed=>()=>{
 seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);
 t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296
};
// local date and round number
function dailySeed(n,day=new Date()){
 const date=day.getFullYear()*10000+(day.getMonth()+1)*100+day.getDate();
 return Math.imul(date,1000003)^Math.imul(n,7919)
}
const sample=list=>list[Math.floor(rand()*list.length)];
function shuffle(list){
 for(let i=list.length-1;i>0;i--){
  const j=Math.floor(rand()*(i+1));[list[i],list[j]]=[list[j],list[i]]
 }
 return list
}
function axis(gaps){
 const a=[1];for(const gap of shuffle(gaps))a.push(a.at(-1)+gap);return a
}
// ---- maps. Every maker digs corridors into paths: one tile wide, never two side by side.
const dig=(x0,y0,x1,y1)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)paths.add(id(x,y))};
const frame4=(x0,y0,x1,y1)=>{dig(x0,y0,x1,y0);dig(x0,y1,x1,y1);dig(x0,y0,x0,y1);dig(x1,y0,x1,y1)};
// amounts that grow with the map
const grown=n=>Math.round(n*cols*rows/425);
const between=(a,b)=>a+Math.floor(rand()*(b-a+1));
// Cuts the field between four corridors into smaller ones. spin is the chance for a pinwheel:
// four corridors that run round a block in the middle.
function split(x0,y0,x1,y1,spin=0){
 const w=x1-x0,h=y1-y0;
 if(w>5&&h>5&&rand()<spin){
  const a=between(x0+2,x1-4),b=between(a+2,Math.min(x1-2,a+5)),c=between(y0+2,y1-4),d=between(c+2,Math.min(y1-2,c+5));
  dig(a,y0,a,d);dig(a,c,x1,c);dig(b,c,b,y1);dig(x0,d,b,d);
  for(const box of [[x0,y0,a,d],[a,y0,x1,c],[b,c,x1,y1],[x0,d,b,y1],[a,c,b,d]])split(...box,spin*.5);
  return
 }
 if(w<4&&h<4||w<7&&h<6&&rand()<.7)return; // small enough for one block
 if(h<4||w>=4&&rand()*(w+h)<w){const x=between(x0+2,x1-2);dig(x,y0,x,y1);split(x0,y0,x,y1,spin);split(x,y0,x1,y1,spin)}
 else{const y=between(y0+2,y1-2);dig(x0,y,x1,y);split(x0,y0,x1,y,spin);split(x0,y,x1,y1,spin)}
}
const around=(n,d)=>{const [x,y]=point(n),u=x+dirs[d][0],v=y+dirs[d][1];return u<0||v<0||u>=W||v>=H||!paths.has(id(u,v))?null:id(u,v)};
const exits=n=>[0,1,2,3].map(d=>around(n,d)).filter(v=>v!=null);
// one piece and no dead ends
function sound(){
 const seen=new Set([paths.values().next().value]);
 for(const n of seen){const out=exits(n);if(out.length<2)return false;for(const v of out)seen.add(v)}
 return seen.size===paths.size
}
// Fills up to num corridors between two junctions, so the blocks get odd shapes. twin is the other half of a symmetric map.
function fill(num,twin=n=>n){
 const ways=[];
 for(const n of paths)if(exits(n).length>2)for(const v of exits(n)){
  const way=[];let at=v,from=n;
  while(exits(at).length===2){way.push(at);const on=exits(at).find(q=>q!==from);from=at;at=on}
  if(way.length&&way.length<12&&at!==n)ways.push(way)
 }
 // the outer ways first, or the rim would be the same closed ring every time
 const rim=n=>n%W===1||n%W===cols-2||n<2*W||n>=(rows-2)*W;let outer=between(grown(2),grown(4));
 shuffle(ways);for(const way of [...ways.filter(way=>rim(way[0])&&outer-->0),...ways]){
  if(!num||paths.size<grown(125))return;
  const all=new Set([...way,...way.map(twin)].filter(n=>paths.has(n)));
  if(all.size<way.length)continue;
  for(const n of all)paths.delete(n);
  if(sound())num--;else for(const n of all)paths.add(n)
 }
}
const half=(spin,twin)=>{const mid=(cols-1)/2;frame4(1,1,mid,rows-2);split(1,1,mid,rows-2,spin);for(const n of [...paths])paths.add(twin(n));fill(between(grown(3),grown(5)),twin)};
const maps={
 // straight streets, some of them closed: retains loops and tests connectivity
 grid(){
  const more=(cols-25)/8,xs=axis([2,2,2,3,3,3,3,4,...Array(more).fill([2,3,3]).flat()]),ys=axis([2,2,2,2,3,3,...Array(more).fill([3,3]).flat()]);
  const edges=[],links=new Map();
  for(const y of ys)for(const x of xs){
   const n=id(x,y);links.set(n,new Set());
   for(const other of [id(xs[xs.indexOf(x)-1],y),id(x,ys[ys.indexOf(y)-1])]){
    if(!links.has(other))continue;
    edges.push([n,other]);links.get(n).add(other);links.get(other).add(n)
   }
  }
  let cut=0;
  for(const [a,b] of shuffle(edges)){
   if(links.get(a).size<3||links.get(b).size<3)continue;
   links.get(a).delete(b);links.get(b).delete(a);
   const seen=new Set([a]);
   for(const n of seen)for(const v of links.get(n))seen.add(v);
   if(seen.size<links.size){links.get(a).add(b);links.get(b).add(a)}
   else if(++cut===grown(21))break
  }
  for(const [a,b] of edges)if(links.get(a).has(b))for(let n=b;n<=a;n+=a-b<W?1:W)paths.add(n)
 },
 // blocks of every size, hardly two streets in line
 city(){frame4(1,1,cols-2,rows-2);split(1,1,cols-2,rows-2);fill(between(grown(6),grown(11)))},
 spin(){frame4(1,1,cols-2,rows-2);split(1,1,cols-2,rows-2,1);fill(between(grown(5),grown(10)))},
 // rings round a small middle, joined by short ways
 rings(){
  let [x0,y0,x1,y1]=[1,1,cols-2,rows-2];frame4(x0,y0,x1,y1);
  while(y1-y0>7){
   const [l,t,r,b]=[2,2,2,2].map(n=>n+(rand()<.4)),[a,c,e,d]=[x0+l,y0+t,x1-r,y1-b];
   if(d-c<2)break;
   frame4(a,c,e,d);
   for(const [far,near] of [[y0,c],[d,y1]]){const x=between(a,a+5);for(const q of [x,between(Math.max(x+2,e-5),e)])dig(q,far,q,near)}
   for(const [far,near] of [[x0,a],[e,x1]]){const y=between(c,d);dig(far,y,near,y)}
   [x0,y0,x1,y1]=[a,c,e,d]
  }
  split(x0,y0,x1,y1);fill(between(grown(3),grown(6)))
 },
 mirror(){half(.4,n=>{const [x,y]=point(n);return id(cols-1-x,y)})},
 twist(){half(.4,n=>{const [x,y]=point(n);return id(cols-1-x,rows-1-y)})}
};
const mapNames={grid:'GRID',city:'CITY',spin:'PINWHEEL',rings:'RINGS',mirror:'MIRROR',twist:'TWIST'};
let lastMap;
// a mix never brings the same kind twice in a row, but the map of the day must not depend on what was played before
function pickMap(style,daily){
 if(maps[style])return lastMap=style;
 return lastMap=sample(Object.keys(maps).filter(k=>daily||k!==lastMap))
}
// Digs a new map and returns its junctions, good places to start.
function carve(name=sample(Object.keys(maps)),size='normal'){
 [cols,rows]=mapSizes[size]||mapSizes.normal;
 paths.clear();maps[name]();
 for(const n in graph)delete graph[n];
 for(const n of paths)graph[n]=dirs.map((_,d)=>around(n,d));
 return [...paths].filter(n=>graph[n].filter(v=>v!=null).length>2)
}
// every tile where the way bends or branches
const bends=()=>[...paths].filter(n=>{const [e,s,w,north]=graph[n];return (e??w)!=null&&(s??north)!=null});
// a few of these tiles, as far from each other as they can be. the first is next to a map corner
function spreadOut(tiles,many){
 const gap=(a,b)=>Math.hypot(a%W-b%W,(a/W|0)-(b/W|0)),left=[...tiles].sort((a,b)=>gap(a,0)-gap(b,0)||a-b),picked=left.splice(0,1);
 while(picked.length<many&&left.length){
  let best=0,most=-1;
  left.forEach((n,i)=>{const d=Math.min(...picked.map(m=>gap(n,m)));if(d>most){most=d;best=i}});
  picked.push(...left.splice(best,1))
 }
 return picked
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function actor(n,type){const [x,y]=point(n);return {x,y,n,type,next:null,d:0,moving:false,progress:0}}
function travel(a,step,choose){
 while(step>0){
  if(a.next===null){
   const d=choose(a);
   if(d==null||graph[a.n][d]==null){a.moving=false;return}
   a.d=d;a.next=graph[a.n][d];a.moving=true;
  }
  const part=Math.min(1-a.progress,step);
  a.progress+=part;step-=part;
  if(a.progress>=1){a.n=a.next;a.next=null;a.progress=0}
  const [x,y]=point(a.n);
  a.x=x+dirs[a.d][0]*a.progress;a.y=y+dirs[a.d][1]*a.progress;
 }
}
