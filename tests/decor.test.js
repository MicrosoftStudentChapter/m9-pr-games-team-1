const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{load}=require('./load.js');
// Only the placing part of js3d/decor.js, so three.js is not needed. Random numbers are not allowed in it.
const source=fs.readFileSync(path.join(__dirname,'../js3d/decor.js'),'utf8'),end=source.indexOf('// ---- drawing');
const banned=()=>{throw Error('random number used')},math=Object.create(Math,{random:{value:banned}});
const [decorPlaces,tidyPlaces]=Function('Math','rand','sample',source.slice(0,end)+';return [decorPlaces,tidyPlaces]')(math,banned,banned);
const W=25,H=17;
// biggest allowed size of every model on the ground: x0, x1, z0, z1
const area={pillar:[-.35,.35,-.35,.35],rock:[-.45,.45,-.45,.45],lantern:[-.2,.2,-.2,.55],banner:[-.3,.3,0,.07],crystal:[-.3,.3,-.3,.3],plant:[-.5,.5,-.45,.08],depth:[-.5,.5,0,.08]};
const mazes=(f,num=220,kind='')=>{
 const {run}=load({seed:5});
 for(let i=0;i<num;i++){run(`carve(${kind})`);f(new Set(run('[...paths].map(n=>{const [x,y]=point(n);return y*cols+x})')),i)}
};
// how far the element reaches into any path tile
function reach(p,paths){
 const [x0,x1,z0,z1]=area[p.kind],s=Math.sin(p.turn),c=Math.cos(p.turn);let most=0;
 for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
  const u=(x0+(x1-x0)*i/8)*p.size,v=(z0+(z1-z0)*j/8)*p.size,x=p.x+u*c+v*s,z=p.z-u*s+v*c,a=Math.round(x),b=Math.round(z);
  if(paths.has(b*W+a))most=Math.max(most,Math.min(.5-Math.abs(x-a),.5-Math.abs(z-b)))
 }
 return most
}
for(const [name,places] of [['scattered',decorPlaces],['tidy',tidyPlaces]])test(name+': no element but a gate stands on a path or reaches into it',()=>{
 mazes(paths=>{
  for(const p of places(paths,W,H)){
   if(p.kind==='gate')continue;
   assert.ok(area[p.kind],p.kind);assert.ok(!paths.has(p.at),p.kind+' on a path');
   const r=reach(p,paths);assert.ok(r<=.1001,p.kind+' reaches '+r)
  }
 })
});
test('at most 6 gates, only in straight corridors with walls on both sides',()=>{
 let all=0;
 mazes(paths=>{
  const gates=decorPlaces(paths,W,H).filter(p=>p.kind==='gate');all+=gates.length;
  assert.ok(gates.length>=2&&gates.length<=6,gates.length+' gates');
  for(const g of gates){
   assert.ok(paths.has(g.at));assert.equal(g.z*W+g.x,g.at);
   const along=Math.round(Math.abs(Math.sin(g.turn))),on=along?1:W,side=along?W:1;
   for(const k of [-1,1]){assert.ok(paths.has(g.at+k*on));assert.ok(!paths.has(g.at+k*side))}
   for(const o of gates)if(o!==g)assert.ok(Math.hypot(o.x-g.x,o.z-g.z)>=4)
  }
 });
 assert.ok(all/220>4)
});
test('the same maze gives the same places, another maze others',()=>{
 let last;
 mazes(paths=>{
  const a=JSON.stringify(decorPlaces(paths,W,H));
  assert.equal(JSON.stringify(decorPlaces(new Set([...paths].reverse()),W,H)),a);assert.notEqual(a,last);last=a
 },20)
});
test('one thing per wall top and per wall face, and the launch pads stay free',()=>{
 mazes(paths=>{
  const tops=new Set(),faces=new Set(),kinds={};
  for(const p of decorPlaces(paths,W,H)){
   kinds[p.kind]=(kinds[p.kind]||0)+1;if(p.kind==='gate')continue;
   assert.ok(p.at!==(H-1)*W&&p.at!==H*W-1||['depth','banner'].includes(p.kind));
   if(['pillar','rock','lantern','crystal','plant'].includes(p.kind)){assert.ok(!tops.has(p.at));tops.add(p.at)}
   if(['banner','plant','depth'].includes(p.kind)){const f=p.at+':'+p.turn;assert.ok(!faces.has(f));faces.add(f)}
  }
  for(const k of ['gate',...Object.keys(area)])assert.ok(kinds[k]>0,k+' is missing')
 })
});

// ---- the calm order (decorTidy) ----
test('tidy off: the places are the ones of version 5',()=>{
 const all=require('node:crypto').createHash('sha256');
 mazes(paths=>all.update(JSON.stringify(decorPlaces(paths,W,H))),30,"'grid'");
 assert.equal(all.digest('hex').slice(0,16),'fab4f916002744c2')
});
test('tidy: on the grid, quarter turns, one size for each kind and place',()=>{
 mazes(paths=>{
  const sizes={};
  for(const p of tidyPlaces(paths,W,H)){
   const quarter=p.turn/(Math.PI/2),out=['banner','plant','depth'].includes(p.kind)?.5:0,x=p.at%W,z=p.at/W|0;
   assert.ok(Math.abs(quarter-Math.round(quarter))<1e-9);
   assert.ok(Math.abs(p.x-x-Math.sin(p.turn)*out)<1e-9&&Math.abs(p.z-z-Math.cos(p.turn)*out)<1e-9);
   // faces look into a corridor
   if(out)assert.ok(paths.has(p.at+Math.round(Math.sin(p.turn))+Math.round(Math.cos(p.turn))*W));
   (sizes[p.kind]||=new Set()).add(p.size)
  }
  for(const k in sizes)assert.ok(sizes[k].size<=(k==='pillar'?2:1),k)
 })
});
test('tidy: outer wall and lanterns are mirrored pairs, lanterns six tiles apart',()=>{
 mazes(paths=>{
  const all=tidyPlaces(paths,W,H),has=(k,x,y)=>all.some(p=>p.kind===k&&p.at===y*W+x);
  for(const p of all){
   const x=p.at%W,y=p.at/W|0,ring=!x||!y||x===W-1||y===H-1;if(!ring)continue;
   if(['crystal','rock'].includes(p.kind))assert.ok(has(p.kind,W-1-x,y)&&has(p.kind,x,H-1-y));
   else if(p.kind==='pillar')assert.ok(y===0&&(x===0||x===W-1)&&has('pillar',W-1-x,y));
   else if(p.kind==='lantern'||p.kind==='banner'){
    const flat=!y||y===H-1;assert.ok(flat?has(p.kind,W-1-x,y):has(p.kind,x,H-1-y));
    if(p.kind==='lantern')assert.ok(flat?x%6===0:y%6===5)
   }
  }
  const inner=all.filter(p=>p.kind==='lantern'&&p.x>0&&p.x<W-1&&p.z>0&&p.z<H-1);assert.equal(inner.length%2,0);
  for(const p of inner)assert.ok(inner.some(q=>q!==p&&Math.abs(q.x-p.x)+Math.abs(q.z-p.z)===2));
  // rocks and crystals only in the corners
  for(const p of all)if(['crystal','rock'].includes(p.kind))assert.ok(Math.min(p.x,W-1-p.x)+Math.min(p.z,H-1-p.z)<=2)
 })
});
test('tidy: gates in the middle of a straight corridor, pillars beside them in fours',()=>{
 mazes(paths=>{
  const all=tidyPlaces(paths,W,H),gates=all.filter(p=>p.kind==='gate');assert.ok(gates.length>=1&&gates.length<=4);
  let avenues=0;
  for(const g of gates){
   const along=Math.round(Math.abs(Math.sin(g.turn))),on=along?1:W,side=along?W:1,plain=n=>paths.has(n)&&!paths.has(n+side)&&!paths.has(n-side);
   const reach=k=>{let n=g.at,i=0;while(plain(n+k*on)){n+=k*on;i++}return i};
   assert.ok(plain(g.at));assert.equal(reach(1),reach(-1));
   const four=[-1,1].flatMap(i=>[-1,1].map(j=>g.at+i*on+j*side)).filter(n=>all.some(p=>p.kind==='pillar'&&p.at===n)).length;
   assert.ok(four===0||four===4);avenues+=four;
   for(const o of gates)if(o!==g)assert.ok(Math.hypot(o.x-g.x,o.z-g.z)>=6)
  }
  assert.equal(all.filter(p=>p.kind==='pillar').length,avenues+2)
 })
});
test('tidy: about half as many pieces, most wall tops empty, one thing per top and face, the same every time',()=>{
 let calm=0,old=0;
 mazes(paths=>{
  const all=tidyPlaces(paths,W,H),low=all.filter(p=>!p.extra).length,count={},tops=new Set(),faces=new Set();
  calm+=all.length;old+=decorPlaces(paths,W,H).length;assert.ok(all.length<=235&&low<=75);
  for(const p of all){
   count[p.kind]=(count[p.kind]||0)+1;if(p.kind==='gate')continue;
   if(!['banner','depth'].includes(p.kind)){assert.ok(!tops.has(p.at)&&p.at!==(H-1)*W&&p.at!==H*W-1);tops.add(p.at)}
   if(['banner','plant','depth'].includes(p.kind)){const f=p.at+':'+p.turn;assert.ok(!faces.has(f));faces.add(f)}
  }
  for(const k of ['gate',...Object.keys(area)])assert.ok(count[k]>0,k+' is missing');
  assert.ok(tops.size<(W*H-paths.size)*.3);
  assert.equal(JSON.stringify(tidyPlaces(new Set([...paths].reverse()),W,H)),JSON.stringify(all))
 });
 assert.ok(calm<old*.55)
});
