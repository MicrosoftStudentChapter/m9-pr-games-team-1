// Design elements on the map: where they stand, how they are drawn, and their light and particles.
// The models are in js3d/decor-models.js. Nothing here changes the maze or the rules.
// fixed number 0..1 for a tile, so the same maze always gets the same elements
const decorHash=(n,k)=>{
 let t=Math.imul(n+1,374761393)^Math.imul(k+7,668265263);t=Math.imul(t^t>>>13,1274126177);t^=t>>>16;t=Math.imul(t^t>>>15,2246822519);return((t^t>>>13)>>>0)/4294967296
};
// => [{kind,variant,x,y,z,turn,size,at}]. turn points the front (+z) of the model at the corridor
function decorPlaces(paths,W,H){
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
 for(const p of spread(straight.sort((p,q)=>p.order-q.order),6,5.5)){
  add('gate',0,p.n,0,p.a?Math.PI/2:0);bare.add(p.n);
  used.add((p.y+p.a)*W+p.x+p.b);used.add((p.y-p.a)*W+p.x-p.b)
 }
 // pillars on the corners of the blocks and along the outer wall
 const corner=p=>free(p)&&!ring(p.x,p.y)&&p.near.some(a=>p.near.some(b=>a[0]&&b[1]));
 for(const p of [...spread(mixed(2),11,4.2,corner),...spread(mixed(3),12,5,p=>free(p)&&ring(p.x,p.y))]){
  used.add(p.n);add('pillar',0,p.n,top(p.x,p.y),(h(p.n,4)*4|0)*Math.PI/2,0,ring(p.x,p.y)?1:.75)
 }
 for(const p of spread(mixed(5),24,3,p=>free(p)&&p.near.length)){
  const [a,b]=p.near[h(p.n,6)*p.near.length|0];
  used.add(p.n);add('lantern',0,p.n,top(p.x,p.y),Math.atan2(a,b))
 }
 for(const p of spread(mixed(7),20,3,free)){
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
// ---- drawing ----
const decorKeys={gate:'decorGates',pillar:'decorPillars',rock:'decorRocks',lantern:'decorLanterns',banner:'decorBanners',crystal:'decorCrystals',plant:'decorPlants',depth:'decorDepth'};
const decorStyle=()=>{const k=['classic','cyber','glitch','shadow'].indexOf(setting('decorStyle'));return k<0?themeIndex():k};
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
const most=620,sheetGeo=new THREE.PlaneGeometry(1,1),look=new THREE.InstancedBufferAttribute(new Float32Array(most*3),3);
sheetGeo.setAttribute('look',look);
const air={tint:{value:new THREE.Color()},beat:{value:0},style:{value:0},mist:shared.mist,focus:shared.focus};
const airMesh=new THREE.InstancedMesh(sheetGeo,new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:air,
 vertexShader:`attribute vec3 look;varying vec2 q;varying float power,box,pale;uniform float beat,style;uniform vec2 mist,focus;
float dice(float n){return fract(sin(n*91.7)*437.58);}
void main(){
q=position.xy*2.;float s=look.y,size=length(instanceMatrix[0].xyz);power=look.z;box=0.;pale=0.;
vec3 at=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;vec2 wide=position.xy*size;
if(look.x>1.5){
 float c=beat+s*60.;pale=.35*dice(s+3.);
 if(style<.5){ // fireflies wander and blink
  at+=vec3(sin(c*.5)*.55+sin(c*.23)*.3,sin(c*.7)*.22+.25,cos(c*.41)*.55);power*=.25+.75*pow(.5+.5*sin(c*1.7),2.);
 }else if(style<1.5){ // data sparks rise
  float k=fract(c*(.16+.16*dice(s)));at.y+=k*1.7-.2;box=1.;wide*=vec2(.55,2.4);power*=sin(3.1416*k);
 }else if(style<2.5){ // pixels jump
  float k=c*(.9+dice(s)),n=floor(k);at+=vec3(dice(n+s)-.5,dice(n+s+.3)*.9,dice(n+s+.6)-.5)*vec3(1.1,1.,1.1);box=1.;wide*=.6+dice(n+s+.8);power*=step(.25,dice(n+s+.1))*smoothstep(1.,.7,fract(k));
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
 fragmentShader:`varying vec2 q;varying float power,box,pale;uniform vec3 tint;
void main(){float d=max(0.,1.-length(q)),a=box>.5?1.:d*d*(.6+.8*d);gl_FragColor=vec4(mix(tint,vec3(1.),pale),a*power);
#include <colorspace_fragment>
}`}),most);
airMesh.count=0;airMesh.visible=false;airMesh.frustumCulled=false;airMesh.renderOrder=1;group.add(airMesh);
const glows=['#ffab3d','#35e4ff','#ff4fb8','#9a62ff'];
function addLight(type,x,y,z,size,power,seed){
 const i=airMesh.count;if(i>=most)return;
 look.setXYZ(i,type,seed,power);put(airMesh,x,y,z,size,size,size)
}
function shapesOf(style){
 return models[style]||=Object.fromEntries(Object.keys(meshes).map(k=>[k,decorModels[k.slice(0,-1)](style,+k.slice(-1))]))
}
decorate=()=>{
 for(const k in meshes){meshes[k].count=0;meshes[k].visible=false}
 airMesh.count=0;airMesh.visible=false;
 group.visible=!!setting('decor')&&paths.size>0&&typeof decorModels!=='undefined';
 if(!group.visible)return;
 const style=decorStyle(),shape=shapesOf(style),low=setting('quality')==='low',effects=setting('decorEffects');
 for(const p of decorPlaces(paths,W,H)){
  // low quality keeps the gates and about a third of the rest
  if(!setting(decorKeys[p.kind])||low&&p.kind!=='gate'&&decorHash(p.at,p.kind.length+30)>.33)continue;
  const m=meshes[p.kind+p.variant];
  spot.position.set(p.x,p.y,p.z);spot.rotation.set(0,p.turn,0);spot.scale.setScalar(p.size);spot.updateMatrix();m.setMatrixAt(m.count++,spot.matrix);
  if(!effects)continue;
  const a=Math.sin(p.turn),b=Math.cos(p.turn),s=decorHash(p.at,20);
  if(p.kind==='lantern'){addLight(0,p.x+a*.34,p.y+.5,p.z+b*.34,1.5,.5,s);addLight(1,p.x+a*.85,.03,p.z+b*.85,2.4,.5,s)}
  if(p.kind==='crystal')addLight(0,p.x,p.y+.22,p.z,1.3,.32,s);
  if(p.kind==='gate')addLight(1,p.x,.03,p.z,2.2,.4,s)
 }
 for(const k in meshes){const m=meshes[k];m.geometry=shape[k];m.visible=m.count>0;m.instanceMatrix.needsUpdate=true}
 if(effects){
  air.tint.value.set(glows[style]);air.style.value=style;
  // particles start on the walls, not in the corridors
  const n=low?60:style===3?170:240,big=[.13,.05,.085,.42][style];let left=n;
  for(let k=0;left>0&&k<n*4;k++){
   const at=decorHash(k,21)*W*H|0;if(paths.has(at))continue;left--;
   addLight(2,at%W+decorHash(k,22)-.5,1.15+decorHash(k,23)*.5,(at/W|0)+decorHash(k,24)-.5,big*(.7+.6*decorHash(k,25)),.85,decorHash(k,26))
  }
  airMesh.visible=airMesh.count>0;airMesh.instanceMatrix.needsUpdate=true;look.needsUpdate=true
 }
};
scenery.push({frame(t,dt){if(airMesh.visible)air.beat.value+=dt*(calmly.matches?.2:1)}});
onSetting(k=>{if(k.startsWith('decor')||k==='quality'){if(built)decorate();dirty=true}});
}
