// Design elements on the map: where they stand, how they are drawn, and their light and particles.
// The models are in js3d/decor-models.js. Nothing here changes the maze or the rules.
// fixed number 0..1 for a tile, so the same maze always gets the same elements
const decorHash=(n,k)=>{
 let t=Math.imul(n+1,374761393)^Math.imul(k+7,668265263);t=Math.imul(t^t>>>13,1274126177);t^=t>>>16;t=Math.imul(t^t>>>15,2246822519);return((t^t>>>13)>>>0)/4294967296
};
// W by H is the map, paths holds y*W+x. A bigger map gets more of everything, so it looks as full.
// => [{kind,variant,x,y,z,turn,size,at}]. turn points the front (+z) of the model at the corridor
function decorPlaces(paths,W,H){
 const some=n=>Math.round(n*W*H/425);
 const list=[],used=new Set([(H-1)*W,H*W-1]),bare=new Set(); // the two launch pads stay free
 const ways=[[1,0],[0,1],[-1,0],[0,-1]],h=decorHash;
 const open=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&paths.has(y*W+x),ring=(x,y)=>!x||!y||x===W-1||y===H-1;
 const top=(x,y)=>ring(x,y)?1.5:1.1;
 const add=(kind,variant,n,y,turn=0,out=0,size=1)=>{
  list.push({kind,variant,x:n%W+Math.round(Math.sin(turn))*out,y,z:(n/W|0)+Math.round(Math.cos(turn))*out,turn,size,at:n})
 };
 const walls=[],straight=[];
 for(let n=0;n<W*H;n++){
  const x=n%W,y=n/W|0,near=ways.filter(([a,b])=>open(x+a,y+b));
  if(!paths.has(n)){walls.push({n,x,y,near});continue}
  const [a,b]=open(x+1,y)?[1,0]:[0,1];
  if(near.length!==2||!open(x+a,y+b)||!open(x-a,y-b))continue;
  // both feet stand on inner walls of the same height
  if(ring(x+b,y+a)||ring(x-b,y-a))continue;
  // long corridors first
  const long=[-2,2].filter(k=>open(x+a*k,y+b*k)).length;
  straight.push({n,x,y,a,b,order:h(n,1)-long})
 }
 const mixed=k=>[...walls].sort((p,q)=>h(p.n,k)-h(q.n,k));
 // takes up to max tiles that are at least gap apart
 const spread=(from,max,gap,ok)=>{
  const got=[];
  for(const p of from){
   if(got.length>=max)break;
   if((!ok||ok(p))&&got.every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=gap))got.push(p)
  }
  return got
 };
 const free=p=>!used.has(p.n);
 for(const p of spread(straight.sort((p,q)=>p.order-q.order),some(6),5.5)){
  add('gate',0,p.n,0,p.a?Math.PI/2:0);bare.add(p.n);
  used.add((p.y+p.a)*W+p.x+p.b);used.add((p.y-p.a)*W+p.x-p.b)
 }
 // pillars on the corners of the blocks and along the outer wall
 const corner=p=>free(p)&&!ring(p.x,p.y)&&p.near.some(a=>p.near.some(b=>a[0]&&b[1]));
 for(const p of [...spread(mixed(2),some(11),4.2,corner),...spread(mixed(3),some(12),5,p=>free(p)&&ring(p.x,p.y))]){
  used.add(p.n);add('pillar',0,p.n,top(p.x,p.y),(h(p.n,4)*4|0)*Math.PI/2,0,ring(p.x,p.y)?1:.75)
 }
 for(const p of spread(mixed(5),some(24),3,p=>free(p)&&p.near.length)){
  const [a,b]=p.near[h(p.n,6)*p.near.length|0];
  used.add(p.n);add('lantern',0,p.n,top(p.x,p.y),Math.atan2(a,b))
 }
 for(const p of spread(mixed(7),some(20),3,free)){
  used.add(p.n);add('crystal',0,p.n,top(p.x,p.y),(h(p.n,8)*4|0)*Math.PI/2,0,.8+h(p.n,9)*.2)
 }
 // rocks, more of them where no corridor is close
 for(const p of walls)if(free(p)&&h(p.n,10)<(p.near.length?.2:.6)){
  used.add(p.n);add('rock',h(p.n,11)*2|0,p.n,top(p.x,p.y),(h(p.n,12)*4|0)*Math.PI/2+(h(p.n,13)-.5)*.2,0,p.near.length?.6+h(p.n,14)*.15:.8+h(p.n,14)*.2)
 }
 // wall faces: one thing each
 for(const p of walls){
  let green=!free(p);
  p.near.forEach(([a,b])=>{
   const d=ways.findIndex(w=>w[0]===a&&w[1]===b),k=p.n*4+d,turn=Math.atan2(a,b),high=top(p.x,p.y),v=h(k,15);
   if(bare.has((p.y+b)*W+p.x+a))return; // the legs of a gate stand here
   const lit=(p.x*5+p.y*11+a)%9===0; // has a small wall light already
   if(!green&&v<.36){green=true;add('plant',h(k,16)<.35?1:0,p.n,high,turn,.5)}
   else if(!lit&&v>.8)add('banner',0,p.n,high-.12,turn,.5);
   else if(h(k,17)<.85)add('depth',h(k,18)*2|0,p.n,0,turn,.5)
  })
 }
 return list
}
// The calm order, used while decorTidy is on: an even rhythm that follows the maze, mirrored where the maze allows it.
// extra marks what low quality leaves out
function tidyPlaces(paths,W,H){
 const some=n=>Math.round(n*W*H/425);
 const list=[],used=new Set([(H-1)*W,H*W-1]),faces=new Set(),ways=[[1,0],[0,1],[-1,0],[0,-1]];
 const open=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&paths.has(y*W+x),ring=(x,y)=>!x||!y||x===W-1||y===H-1,top=(x,y)=>ring(x,y)?1.5:1.1;
 const add=(kind,variant,x,y,[a,b],o={})=>{
  const {out=0,size=1,low=0,...more}=o;
  list.push({kind,variant,x:x+a*out,y:kind==='gate'||kind==='depth'?0:top(x,y)-low,z:y+b*out,turn:Math.atan2(a,b),size,at:y*W+x,...more})
 };
 const key=(x,y,[a,b])=>x+','+y+','+a+','+b,take=(x,y)=>used.add(y*W+x),free=(x,y)=>!used.has(y*W+x);
 const lit=(x,y,a)=>(x*5+y*11+a)%9===0; // has a small wall light already
 const banner=(x,y,way,o)=>{faces.add(key(x,y,way));add('banner',0,x,y,way,{out:.5,low:.12,...o})};
 // places in a fixed order: long ones first, then from the middle of the map outwards. At least gap apart
 const order=l=>l.map(p=>({...p,mid:Math.hypot(p.x-(W-1)/2,p.y-(H-1)/2)})).sort((p,q)=>q.long-p.long||p.mid-q.mid||p.y-q.y||p.x-q.x);
 const spread=(from,max,gap,near=[])=>{
  const got=[];
  for(const p of order(from))if(got.length<max&&[...near,...got].every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=gap))got.push(p);
  return got
 };
 // rows of neighbours along [a,b] that pass the test => [[x,y],...]
 const rows=(a,b,ok)=>{
  const all=[];
  for(let j=0;j<(a?H:W);j++)for(let i=0,row=[];i<=(a?W:H);i++){
   const x=a?i:j,y=a?j:i;
   if(i<(a?W:H)&&ok(x,y))row.push([x,y]);else{if(row.length)all.push(row);row=[]}
  }
  return all
 };
 const middle=(row,more)=>{const [x,y]=row[row.length>>1];return{x,y,long:row.length,...more}};
 // straight pieces of corridor between inner walls of the same height, only those with a middle tile
 const straight=[[1,0],[0,1]].flatMap(([a,b])=>rows(a,b,(x,y)=>open(x,y)&&open(x+a,y+b)&&open(x-a,y-b)&&[-1,1].every(k=>!open(x+b*k,y+a*k)&&!ring(x+b*k,y+a*k)))
  .filter(r=>r.length%2).map(r=>middle(r,{a,b})));
 const gates=spread(straight,some(4),6),feet=[];
 gates.forEach((p,i)=>{
  const {x,y,a,b}=p;add('gate',0,x,y,[a,b]);
  for(const k of [-1,1]){take(x+b*k,y+a*k);faces.add(key(x+b*k,y+a*k,[-b*k||0,-a*k||0]))}
  // two pairs of pillars make an avenue of the longest ones
  if(p.long>2&&i<2)for(const k of [-1,1])for(const j of [-1,1]){const u=x+a*j+b*k,v=y+b*j+a*k;take(u,v);feet.push([u,v,[-b*k||0,-a*k||0],i>0])}
 });
 for(const [x,y] of [[0,0],[W-1,0]]){take(x,y);add('pillar',0,x,y,[0,1])}
 for(const [x,y,way,extra] of feet)add('pillar',0,x,y,way,{size:.75,extra});
 // the same few pieces in every corner of the outer wall
 for(const kx of [0,1])for(const ky of [0,1]){
  const put=(kind,i,j,size)=>{const x=kx?W-1-i:i,y=ky?H-1-j:j;take(x,y);add(kind,0,x,y,i?[0,ky?-1:1]:[kx?-1:1,0],{size,extra:!!ky})};
  put('crystal',1,0,.9);put('crystal',0,1,.9);put('rock',2,0,.8);put('rock',0,2,.8)
 }
 // outer wall: a lantern every six tiles, banners halfway between them. Always both mirror places or none
 for(const [way,len,at] of [[[0,1],W,i=>[i,0]],[[0,-1],W,i=>[i,H-1]],[[1,0],H,i=>[0,i]],[[-1,0],H,i=>[W-1,i]]]){
  const mid=(len-1)/2,before=new Set(used),both=(i,ok)=>[i,len-1-i].every(k=>{const [x,y]=at(k);return open(x+way[0],y+way[1])&&ok(x,y)});
  for(let i=1;i<len-1;i++){
   const [x,y]=at(i),off=Math.abs(i-mid),step=len===W?0:3; // the short sides have a banner in the middle
   if(off>mid-3)continue;
   if(off%6===step&&both(i,(u,v)=>!before.has(v*W+u))){take(x,y);add('lantern',0,x,y,way)}
   else if(off%6===3-step&&both(i,(u,v)=>!lit(u,v,way[0])))banner(x,y,way)
  }
 }
 // pairs of lanterns: on both corners of a crossing, and on both sides in the middle of a corridor
 const pairs=[];
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
  if(open(x,y)&&ways.every(([a,b])=>open(x+a,y+b))&&free(x-1,y-1)&&free(x+1,y-1))pairs.push({x,y,long:0,two:[[x-1,y-1,[0,1]],[x+1,y-1,[0,1]]]})
 }
 const crossings=spread(pairs,some(2),6,gates.map(p=>({...p})));
 const halls=spread(straight.filter(({x,y,a,b})=>free(x+b,y+a)&&free(x-b,y-a)).map(p=>({...p,two:[[p.x+p.b,p.y+p.a,[-p.b||0,-p.a||0]],[p.x-p.b,p.y-p.a,[p.b,p.a]]]})),some(2),5,[...gates,...crossings]);
 for(const p of [...crossings,...halls])for(const [x,y,way] of p.two){take(x,y);add('lantern',0,x,y,way,{extra:true})}
 // planters and banners in the middle of the faces of inner blocks
 const sides=ways.map(way=>rows(Math.abs(way[1]),Math.abs(way[0]),(x,y)=>!open(x,y)&&open(x+way[0],y+way[1])));
 const faced=(d,ok)=>sides[d].filter(r=>r.length%2).map(r=>middle(r,{d})).filter(p=>!ring(p.x,p.y)&&!faces.has(key(p.x,p.y,ways[d]))&&ok(p));
 spread([1,3].flatMap(d=>faced(d,p=>free(p.x,p.y))),some(8),4).forEach((p,i)=>{
  take(p.x,p.y);faces.add(key(p.x,p.y,ways[p.d]));add('plant',0,p.x,p.y,ways[p.d],{out:.5,extra:i>3})
 });
 for(const p of spread([0,2].flatMap(d=>faced(d,p=>!lit(p.x,p.y,ways[d][0]))),some(6),5))banner(p.x,p.y,ways[p.d],{extra:true});
 // wall depth: every second tile of the outer wall, and both ends of the longer inner faces
 sides.forEach((all,d)=>{for(const r of all)if(r.length>2||ring(...r[0]))r.forEach(([x,y],i)=>{
  const out=ring(x,y),k=out?(ways[d][0]?y:x):Math.min(i,r.length-1-i);
  if(k%2===0&&!faces.has(key(x,y,ways[d])))add('depth',out?1:0,x,y,ways[d],{out:.5,extra:!out})
 })});
 return list
}
// ---- drawing ----
const decorKeys={gate:'decorGates',pillar:'decorPillars',rock:'decorRocks',lantern:'decorLanterns',banner:'decorBanners',crystal:'decorCrystals',plant:'decorPlants',depth:'decorDepth'};
let decorate=()=>{};
{
const calmly=matchMedia('(prefers-reduced-motion:reduce)');
// Tall things dissolve in front of the runner, and also right in front of the camera.
// A gate goes when the runner has passed it, so it never hides a guardian beside the runner.
const cutaway=(name,extra)=>{
 const m=lit({vertexColors:true},'cut'),first=m.onBeforeCompile;
 m.onBeforeCompile=s=>{
  first(s);
  s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
{float gone=smoothstep(1.9,1.2,distance(vW,cameraPosition));${extra}
if(peek*gone>fract(dot(floor(gl_FragCoord.xy/2.),vec2(.754877,.569840))))discard;}`)
 };
 m.customProgramCacheKey=()=>name;return m
};
const tall=cutaway('decor',''),gateMat=cutaway('gate','if(vW.y>1.1)gone=max(gone,smoothstep(.3,1.,dot(focus-vW.xz,normalize(focus-cameraPosition.xz))));');
const group=new THREE.Group();maze.add(group);
const meshes={},models={};
for(const kind in decorKeys)for(const v of ['rock','plant','depth'].includes(kind)?[0,1]:[0]){
 const m=new THREE.InstancedMesh(geo,kind==='gate'?gateMat:kind==='banner'||kind==='depth'?solid:tall,W*H);
 m.count=0;m.visible=false;m.frustumCulled=false;m.receiveShadow=true;m.castShadow=kind!=='banner'&&kind!=='depth';
 group.add(m);meshes[kind+v]=m
}
// glows, light pools on the floor and particles are all in one mesh. look: 0 glow, 1 pool, 2 particle; seed; strength
const most=1400,sheetGeo=new THREE.PlaneGeometry(1,1),look=new THREE.InstancedBufferAttribute(new Float32Array(most*3),3);
sheetGeo.setAttribute('look',look);
const air={tint:{value:new THREE.Color()},petal:{value:new THREE.Color()},beat:{value:0},style:{value:0},mist:shared.mist,focus:shared.focus};
const airMesh=new THREE.InstancedMesh(sheetGeo,new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:air,
 vertexShader:`attribute vec3 look;varying vec2 q;varying float power,box,pale,leaf;uniform float beat,style;uniform vec2 mist,focus;
float dice(float n){return fract(sin(n*91.7)*437.58);}
void main(){
q=position.xy*2.;float s=look.y,size=length(instanceMatrix[0].xyz);power=look.z;box=0.;pale=0.;leaf=0.;
vec3 at=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;vec2 wide=position.xy*size;
if(look.x>1.5){
 float c=beat+s*60.;pale=.35*dice(s+3.);
 if(style<.5){ // fireflies wander and blink
  at+=vec3(sin(c*.5)*.55+sin(c*.23)*.3,sin(c*.7)*.22+.25,cos(c*.41)*.55);power*=.25+.75*pow(.5+.5*sin(c*1.7),2.);
 }else if(style<1.5){ // data sparks rise
  float k=fract(c*(.16+.16*dice(s)));at.y+=k*1.7-.2;box=1.;wide*=vec2(.55,2.4);power*=sin(3.1416*k);
 }else if(style<2.5){ // pixels jump
  float k=c*(.9+dice(s)),n=floor(k);at+=vec3(dice(n+s)-.5,dice(n+s+.3)*.9,dice(n+s+.6)-.5)*vec3(1.1,1.,1.1);box=1.;wide*=.6+dice(n+s+.8);power*=step(.25,dice(n+s+.1))*smoothstep(1.,.7,fract(k));
 }else if(style>3.5){ // petals sink slowly and swing
  float k=fract(c*(.035+.02*dice(s)));at+=vec3(sin(c*.45)*.5,1.5-k*1.7,cos(c*.37)*.5);box=1.;leaf=1.;wide*=vec2(.55+.45*abs(sin(c*.8)),1.);power*=smoothstep(0.,.15,k)*smoothstep(1.,.8,k);
 }else{ // smoke wisps
  float k=fract(c*.09);at+=vec3(sin(c*.6)*.2*k,k*1.1,cos(c*.5)*.2*k);wide*=(1.5+4.*k)*vec2(.8,1.2);power*=.32*sin(3.1416*k);pale=0.;
 }
}else if(look.x<.5)power*=.92+.08*sin(beat*2.2+s*40.);
float far=distance(at.xz,focus),near=distance(at,cameraPosition);
power*=(1.-.8*smoothstep(mist.x,mist.y,far))*smoothstep(1.4,2.8,near);
if(look.x>.5&&look.x<1.5)at.xz+=wide;
else{if(look.x<.5)at+=normalize(cameraPosition-at)*.3;
 at+=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*wide.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*wide.y;}
gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);}`,
 fragmentShader:`varying vec2 q;varying float power,box,pale,leaf;uniform vec3 tint,petal;
void main(){float d=max(0.,1.-length(q)),a=box>.5?1.:d*d*(.6+.8*d);gl_FragColor=vec4(mix(mix(tint,petal,leaf),vec3(1.),pale),a*power);
#include <colorspace_fragment>
}`}),most);
airMesh.count=0;airMesh.visible=false;airMesh.frustumCulled=false;airMesh.renderOrder=1;group.add(airMesh);
const glows=['#ffab3d','#35e4ff','#ff4fb8','#9a62ff','#ffd08a'];
// 4 is the calm style: these arenas take it by themselves, unless another style is chosen
const calmArenas=['park','sweets','reef','terrace','garden','rooftop','porcelain'];
const styleNow=()=>{const k=rolled.decorStyle??setting('decorStyle');return k==='calm'||!decorNames.includes(k)&&calmArenas.includes(arenaNow().id)?4:decorStyle()};
function addLight(type,x,y,z,size,power,seed){
 const i=airMesh.count;if(i>=most)return;
 look.setXYZ(i,type,seed,power);put(airMesh,x,y,z,size,size,size)
}
let calmFor,calmShapes;
function shapesOf(style){
 if(style===4){
  // only the colours of the present arena stay in memory
  const th=arenaNow();if(calmFor===th)return calmShapes;
  const old=calmShapes;calmFor=th;calmShapes=Object.fromEntries(Object.keys(meshes).map(k=>[k,decorCalm[k.slice(0,-1)](th,+k.slice(-1))]));
  if(old)for(const k in old)old[k].dispose();return calmShapes
 }
 return models[style]||=Object.fromEntries(Object.keys(meshes).map(k=>[k,decorModels[k.slice(0,-1)](style,+k.slice(-1))]))
}
decorate=()=>{
 for(const k in meshes){meshes[k].count=0;meshes[k].visible=false}
 airMesh.count=0;airMesh.visible=false;
 group.visible=!!setting('decor')&&paths.size>0&&typeof decorModels!=='undefined';
 if(!group.visible)return;
 const style=styleNow(),tidy=setting('decorTidy'),shape=shapesOf(style),low=setting('quality')==='low',effects=setting('decorEffects');
 for(const p of (tidy?tidyPlaces:decorPlaces)(new Set([...paths].map(n=>{const [x,y]=point(n);return y*cols+x})),cols,rows)){
  // low quality keeps the gates and about a third of the rest, in the calm order whole pairs
  if(!setting(decorKeys[p.kind])||low&&(tidy?p.extra:p.kind!=='gate'&&decorHash(p.at,p.kind.length+30)>.33))continue;
  const m=meshes[p.kind+p.variant];
  spot.position.set(p.x,p.y,p.z);spot.rotation.set(0,p.turn,0);spot.scale.setScalar(p.size);spot.updateMatrix();m.setMatrixAt(m.count++,spot.matrix);
  if(!effects)continue;
  const a=Math.sin(p.turn),b=Math.cos(p.turn),s=decorHash(p.at,20);
  if(p.kind==='lantern'&&style===4){addLight(0,p.x,p.y+.74,p.z,1.1,.42,s);addLight(1,p.x+a*.95,.03,p.z+b*.95,2,.26,s)}
  else if(p.kind==='lantern'){addLight(0,p.x+a*.34,p.y+.5,p.z+b*.34,1.5,.5,s);addLight(1,p.x+a*.85,.03,p.z+b*.85,2.4,.32,s)}
  if(p.kind==='crystal'&&style<4)addLight(0,p.x,p.y+.22,p.z,1.3,.32,s);
  if(p.kind==='gate'&&style<4)addLight(1,p.x,.03,p.z,2.2,.4,s)
 }
 for(const k in meshes){const m=meshes[k];m.geometry=shape[k];m.visible=m.count>0;m.instanceMatrix.needsUpdate=true}
 if(effects){
  air.tint.value.set(glows[style]);if(style===4)air.petal.value.set(arenaNow().caps[0]).lerp(new THREE.Color('#ffffff'),.35);
  airMesh.material.blending=style===4&&arenaNow().id!=='rooftop'?THREE.NormalBlending:THREE.AdditiveBlending; // light on light would be white
  air.style.value=style;
  // particles start on the walls, not in the corridors
  const n=Math.round((style===4?low?28:90:low?60:style===3?170:240)*cols*rows/425),big=[.13,.05,.085,.42,.075][style];let left=n;
  for(let k=0;left>0&&k<n*4;k++){
   const at=decorHash(k,21)*cols*rows|0,x=at%cols,y=at/cols|0;if(paths.has(id(x,y)))continue;left--;
   addLight(2,x+decorHash(k,22)-.5,1.15+decorHash(k,23)*.5,y+decorHash(k,24)-.5,big*(.7+.6*decorHash(k,25)),.85,decorHash(k,26))
  }
  airMesh.visible=airMesh.count>0;airMesh.instanceMatrix.needsUpdate=true;look.needsUpdate=true
 }
};
scenery.push({frame(t,dt){if(airMesh.visible)air.beat.value+=dt*(calmly.matches?.2:1)}});
onSetting(k=>{if(k.startsWith('decor')||k==='quality'){if(built)decorate();dirty=true}});
}
