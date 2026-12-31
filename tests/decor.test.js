const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{load}=require('./load.js');
// Only the placing part of js3d/decor.js, so three.js is not needed. Random numbers are not allowed in it.
const source=fs.readFileSync(path.join(__dirname,'../js3d/decor.js'),'utf8'),end=source.indexOf('// ---- drawing');
const banned=()=>{throw Error('random number used')},math=Object.create(Math,{random:{value:banned}});
const decorPlaces=Function('Math','rand','sample',source.slice(0,end)+';return decorPlaces')(math,banned,banned);
const W=25,H=17;
// biggest allowed size of every model on the ground: x0, x1, z0, z1
const area={pillar:[-.35,.35,-.35,.35],rock:[-.45,.45,-.45,.45],lantern:[-.2,.2,-.2,.55],banner:[-.3,.3,0,.07],crystal:[-.3,.3,-.3,.3],plant:[-.5,.5,-.45,.08],depth:[-.5,.5,0,.08]};
const mazes=(f,num=220)=>{
 const {run}=load({seed:5});
 for(let i=0;i<num;i++){run('carve()');f(new Set(run('[...paths]')),i)}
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
test('no element but a gate stands on a path or reaches into it',()=>{
 mazes(paths=>{
  for(const p of decorPlaces(paths,W,H)){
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
