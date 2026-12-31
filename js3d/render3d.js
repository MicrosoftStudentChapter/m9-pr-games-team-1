// 3D drawing only, game rules are in js/
const $=s=>document.querySelector(s),canvas=$('#scene');
// own keys for scores and first-time help
{
 const read2d=read,save2d=save,own=k=>['scores','templeSeen'].includes(k)?k+'3d':k;
 read=(k,f)=>read2d(own(k),f);save=(k,v)=>save2d(own(k),v);scores=read('scores',[]);
}
// shown if WebGL doesn't work
const notice=document.createElement('div');
notice.setAttribute('role','alert');notice.hidden=true;
notice.style.cssText='position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;padding:8vw;text-align:center;font:bold 20px/1.6 Consolas,monospace;color:#f4f0ff;background:#070a24;white-space:pre-line';
document.body.append(notice);
function warnScreen(text){notice.textContent=text;notice.hidden=!text}
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}
catch(e){
 warnScreen('3D GRAPHICS COULD NOT START\n\nThis game needs WebGL. Turn on hardware acceleration in the browser settings, or try another browser, then reload the page.');
 throw e
}
canvas.addEventListener('webglcontextlost',()=>warnScreen('GRAPHICS PAUSED\n\nThe graphics card was reset. If this message stays, reload the page.'));
canvas.addEventListener('webglcontextrestored',()=>{warnScreen('');dirty=true});
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color('#0b2f30');scene.fog=new THREE.Fog('#0b2f30',10,36);
const camera=new THREE.PerspectiveCamera(80,1,.1,220);
const sky=new THREE.HemisphereLight('#dfe6ff','#4a3f66',1.5);scene.add(sky);
const sun=new THREE.DirectionalLight('#fff0d6',2.6);sun.position.set(4,17,1);sun.target.position.set(12,0,8);scene.add(sun,sun.target);
Object.assign(sun.shadow.camera,{left:-17,right:17,top:14,bottom:-14,near:1,far:34});
sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;
const lamp=new THREE.PointLight('#ffb347',3,7);scene.add(lamp);
const flash=new THREE.PointLight('#ffffff',0,7);scene.add(flash);
// js3d/world.js adds {paint(theme),frame(t,dt,round,thick)} objects here.
const scenery=[];

// Red light of the guardians. Every open tile stores how much light of guardian 1, 2 and 3
// reaches it along the corridors (red, green, blue) and alpha marks open tiles.
// Guardians 4 and 5 are in a second maze below the first.
const spillData=new Uint8Array(W*H*8),spill=new THREE.DataTexture(spillData,W,H*2);
const shared={
 spill:{value:spill},foes:{value:[0,1,2,3,4].map(()=>new THREE.Vector3())},aura:{value:0},
 clock:{value:0},high:{value:1},thick:{value:0},mist:{value:new THREE.Vector2(10,36)},focus:{value:new THREE.Vector2(12,8)},peek:{value:0}
};
const reachTiles=7.5,cost=new Float32Array(W*H),queue=new Int16Array(W*H*2);
function flood(e,channel){
 cost.fill(99);let head=0,tail=0;
 const seed=(n,c)=>{if(n!=null&&c<cost[n]){cost[n]=c;queue[tail++]=n}},p=e.next==null?0:e.progress;
 if(p<=.5){seed(e.n,p);if(p)seed(e.next,1-p)}else{seed(e.next,1-p);seed(e.n,p)}
 while(head<tail){
  const n=queue[head++],c=cost[n]+1;
  if(c<reachTiles)for(const v of graph[n])if(v!=null&&c<cost[v]&&tail<queue.length){cost[v]=c;queue[tail++]=v}
 }
 for(const n of paths)if(cost[n]<reachTiles)spillData[(channel<3?n:n+W*H)*4+channel%3]=255*Math.pow(1-cost[n]/reachTiles,1.15)
}
function castAura(r,t){
 const on=r&&setting('aura');shared.aura.value=on?1:0;
 if(!on)return;
 for(let i=0;i<spillData.length;i+=4)spillData[i]=spillData[i+1]=spillData[i+2]=0;
 r.foes.forEach((e,i)=>{
  flood(e,i);
  // torch flicker
  shared.foes.value[i].set(e.x,.92+.08*Math.sin(t*9+i*2)*Math.sin(t*5.3+i),e.y)
 });
 spill.needsUpdate=true
}

// shared shader patch: red light, wall shading, fog
// kind: 'tile' for the maze, 'sky' for things outside the station, 'clear' for pickups (little fog), 'cut' for the wall strips, '' for the rest.
const vertexTop=`#include <common>
varying vec3 vW,vN;varying float vEmit;attribute float emit;`;
const vertexEnd=`#include <fog_vertex>
{vec4 a=vec4(transformed,1.);vec3 b=objectNormal;
#ifdef USE_INSTANCING
a=instanceMatrix*a;b=mat3(instanceMatrix)*b;
#endif
vW=(modelMatrix*a).xyz;vN=normalize(mat3(modelMatrix)*b);vEmit=emit;}`;
const pieceTop=`#include <common>
varying vec3 vW,vN;varying float vEmit;
uniform sampler2D spill;uniform vec3 foes[5];uniform float aura,clock,high,thick;uniform vec2 mist,focus;uniform float peek;`;
// walls between the camera and the runner dissolve, so the runner is never hidden
const pieceCut=`
#if defined(TILE)||defined(CUT)
if(peek>0.&&vW.y>.05){vec3 to=vec3(focus.x,.55,focus.y)-cameraPosition;float len=length(to);to/=len;
vec3 q=vW-cameraPosition;float along=dot(q,to);vec2 side=normalize(vec2(-to.z,to.x));
vec3 off=q-to*along;float a=dot(off.xz,side),b=length(off-vec3(side.x,0.,side.y)*a);
float hole=smoothstep(1.,.7,a*a/.23+b*b/.6)*smoothstep(len-.1,len-.45,along)*peek;
if(hole>fract(dot(floor(gl_FragCoord.xy/2.),vec2(.754877,.569840))))discard;}
#endif`;
const pieceLight=`
float open=1.;vec3 reach=vec3(0.);vec2 more=vec2(0.);
#ifdef TILE
vec2 q=vW.xz+vN.xz*.5;
#else
vec2 q=vW.xz;
#endif
{vec2 b=floor(q),f=q-b;float sum=0.;
for(int i=0;i<4;i++){
 vec2 o=vec2(float(i&1),float(i>>1)),k=mix(1.-f,f,o);ivec2 c=ivec2(b+o);
 if(c.x<0||c.y<0||c.x>${W-1}||c.y>${H-1})continue;
 vec4 s=texelFetch(spill,c,0);float g=k.x*k.y*s.a;reach+=s.rgb*g;more+=texelFetch(spill,c+ivec2(0,${H}),0).rg*g;sum+=g;
}
reach/=max(sum,.001);more/=max(sum,.001);open=sum;}
float heat=0.,core=0.;
if(aura>0.)for(int i=0;i<5;i++){
 float r=i==0?reach.x:i==1?reach.y:i==2?reach.z:i==3?more.x:more.y;if(r<.004)continue;
 vec3 l=vec3(foes[i].x,.6,foes[i].z)-vW;float d=length(l.xz),side=.3+.9*max(dot(vN,normalize(l)),0.);
 float pool=1.7*exp(-d*d*1.5),wide=1.15*exp(-d*.24);
#ifdef TILE
 if(vN.y>.5)side=vW.y>.5?.13:1.;
#else
 side*=smoothstep(.5,1.,d);pool=0.;
#endif
 heat+=r*(pool+wide)*side*foes[i].y;core+=r*pool*side;
}
vec3 torch=vec3(1.,.012,.02)*heat+vec3(.7,.03,.02)*core;
#ifdef TILE
// dark corners
if(vN.y>.5&&vW.y<.3)outgoingLight*=mix(.42,1.,smoothstep(.45,.95,open));
else if(vN.y<.5)outgoingLight*=mix(.45,1.,smoothstep(0.,.75,vW.y));
else outgoingLight*=.5; // wall tops stay calm so the corridors stand out
#endif
outgoingLight+=diffuseColor.rgb*vEmit;
outgoingLight+=torch*(.22+1.6*dot(diffuseColor.rgb,vec3(.34)));
#include <opaque_fragment>`;
const pieceFog=`
#ifdef SKY
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.1+thick*.6);
#else
float puff=high>.5?sin(vW.x*1.3+clock*.5+sin(vW.z*.9-clock*.3)*1.7)*sin(vW.z*1.1-clock*.4+sin(vW.x*.7)*1.3):0.;
// fog closes in around the runner, not around the camera
float away=distance(vW.xz,focus),f=smoothstep(mist.x,mist.y,away+puff*thick*.8)*.93;
f=max(f,thick*.3*(.55+.45*puff)*smoothstep(1.3,0.,vW.y)*smoothstep(1.5,4.,away));
#ifdef CLEAR
f*=.35;
#endif
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,f);
// red shows through fog
gl_FragColor.rgb+=vec3(.75,.03,.03)*min(heat,1.2)*f*.6;
#endif`;
function lit(options={},kind=''){
 const m=new THREE.MeshLambertMaterial(options);
 if(kind)m.defines={[kind.toUpperCase()]:''};
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,shared);
  s.vertexShader=s.vertexShader.replace('#include <common>',vertexTop).replace('#include <fog_vertex>',vertexEnd);
  // one of 4 panels
  if(kind==='tile'&&options.map)s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
vec2 cell=floor(fract(sin(vec2(dot(instanceMatrix[3].xz,vec2(12.9,78.2)),dot(instanceMatrix[3].xz,vec2(39.3,11.1))))*437.5)*2.);
vMapUv=(uv*.98+.01+cell)*.5;
#ifdef USE_EMISSIVEMAP
vEmissiveMapUv=vMapUv;
#endif`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',pieceTop).replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>'+pieceCut).replace('#include <opaque_fragment>',pieceLight).replace('#include <fog_fragment>',pieceFog)
 };
 m.customProgramCacheKey=()=>kind+!!options.map;
 return m
}
// glow: halos, beams, rings
function light(Type,options){
 const m=new Type({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,...options});
 m.onBeforeCompile=s=>{
  s.uniforms.mist=shared.mist;s.uniforms.focus=shared.focus;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vFar;uniform vec2 focus;').replace('#include <fog_vertex>','vFar=distance(modelMatrix[3].xz,focus);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFar;uniform vec2 mist;')
   .replace('#include <opaque_fragment>','diffuseColor.a*=1.-.3*smoothstep(mist.x,mist.y,vFar);\n#include <opaque_fragment>')
 };
 m.customProgramCacheKey=()=>'light';
 return m
}
function drawTexture(w,h,f){
 const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t
}
const softDot=drawTexture(64,64,g=>{
 const a=g.createRadialGradient(32,32,0,32,32,32);
 for(const [k,v] of [[0,1],[.2,.62],[.45,.24],[.75,.05],[1,0]])a.addColorStop(k,'rgba(255,255,255,'+v+')');
 g.fillStyle=a;g.fillRect(0,0,64,64)
});
const softBeam=drawTexture(32,64,g=>{
 for(let y=0;y<64;y++)for(let x=0;x<32;x++){
  const d=Math.abs(x-15.5)/15.5,v=(Math.exp(-d*d*60)+.32*Math.exp(-d*d*7)*(1-d))*Math.pow(y/63,.9);
  g.fillStyle='rgba(255,255,255,'+v+')';g.fillRect(x,y,1,1)
 }
});

// voxel models, all parts in one mesh
const geo=new THREE.BoxGeometry(1,1,1),ball=new THREE.SphereGeometry(.5,16,12);
function model(pos,nor,col,emit){
 const g=new THREE.BufferGeometry(),add=(k,a,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));
 add('position',pos,3);add('normal',nor,3);add('color',col,3);add('emit',emit,1);return g
}
// Part: [shape,w,h,d,x,y,z,colour,glow,rx,ry,rz]. Shape is geo, ball or a finished model.
function bake(parts){
 const pos=[],nor=[],col=[],emit=[],o=new THREE.Object3D(),v=new THREE.Vector3(),n3=new THREE.Matrix3(),tint=new THREE.Color();
 for(const [shape,w,h,d,x,y,z,color,shine=0,rx=0,ry=0,rz=0] of parts){
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);o.updateMatrix();n3.getNormalMatrix(o.matrix);
  const a=shape.attributes,ix=shape.index,count=ix?ix.count:a.position.count;if(color)tint.set(color);
  for(let i=0;i<count;i++){
   const k=ix?ix.getX(i):i;
   v.fromBufferAttribute(a.position,k).applyMatrix4(o.matrix);pos.push(v.x,v.y,v.z);
   v.fromBufferAttribute(a.normal,k).applyMatrix3(n3).normalize();nor.push(v.x,v.y,v.z);
   if(color){col.push(tint.r,tint.g,tint.b);emit.push(shine)}
   else{col.push(a.color.getX(k),a.color.getY(k),a.color.getZ(k));emit.push(a.emit.getX(k))}
  }
 }
 return model(pos,nor,col,emit)
}
// Cells: [x,y,z,colour,glow]. Hidden faces are left out.
const sides=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
function voxels(cells,u){
 const full=new Set(cells.map(c=>c[0]+','+c[1]+','+c[2])),pos=[],nor=[],col=[],emit=[],tint=new THREE.Color();
 for(const [x,y,z,color,shine=0] of cells){
  tint.set(color);
  for(const [a,b,c] of sides){
   if(full.has((x+a)+','+(y+b)+','+(z+c)))continue;
   const n=[a,b,c],q=[b,c,a].map(Math.abs),o=[c,a,b].map(Math.abs),back=a+b+c>0,s=back?o:q,e=back?q:o; // s x e must point along n
   for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
    pos.push(...[x,y,z].map((p,k)=>(p+(n[k]+s[k]*i+e[k]*j)/2)*u));nor.push(a,b,c);col.push(tint.r,tint.g,tint.b);emit.push(shine)
   }
  }
 }
 return model(pos,nor,col,emit)
}
function blob(rx,ry,rz,color){
 const cells=[];
 for(let x=-rx|0;x<=rx;x++)for(let y=-ry|0;y<=ry;y++)for(let z=-rz|0;z<=rz;z++){
  if((x/(rx+.3))**2+(y/(ry+.3))**2+(z/(rz+.3))**2<=1)cells.push([x,y,z,...color(x,y,z)])
 }
 return cells
}
const solid=lit({vertexColors:true});
function mesh(parent,geometry,material=solid,shadow=true){
 const m=new THREE.Mesh(geometry,material);m.castShadow=shadow;parent.add(m);return m
}

// 4 wall panels, 32px each
const sheet=()=>{
 const c=document.createElement('canvas');c.width=c.height=64;const t=new THREE.CanvasTexture(c);
 t.magFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t
};
const wallMap=sheet(),wallGlow=sheet(),capMap=sheet(),floorMap=sheet(),floorGlow=sheet();
const wallMat=lit({map:wallMap,emissiveMap:wallGlow,emissive:'#ffffff'},'tile'),capMat=lit({map:capMap},'tile'),floorMat=lit({map:floorMap,emissiveMap:floorGlow,emissive:'#ffffff'},'tile');
const trimMat=lit({color:'#000000',emissive:'#ffffff'},'cut');
function panels(map,glowMap,base,flecks,draw){
 const g=map.image.getContext('2d'),l=glowMap?.image.getContext('2d');
 g.fillStyle=base;g.fillRect(0,0,64,64);if(l){l.fillStyle='#000';l.fillRect(0,0,64,64)}
 for(let i=0;i<260;i++){g.fillStyle=sample(flecks);g.fillRect(Math.random()*63|0,Math.random()*63|0,1+Math.random()*2|0,1)}
 for(let k=0;k<4;k++){
  const ox=k%2*32,oy=(k>>1)*32;
  draw(k,(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(ox+x,oy+y,w,h)},(x,y,w,h,c)=>{l.fillStyle=c;l.fillRect(ox+x,oy+y,w,h)})
 }
 map.needsUpdate=true;if(glowMap)glowMap.needsUpdate=true
}
const hi='#ffffff38',lo='#00000078',seam='#000000aa';
// plate with rivets
function plate(b,x,y,w,h,rivets=true){
 b(x,y,w,1,hi);b(x,y,1,h,hi);b(x,y+h-1,w,1,lo);b(x+w-1,y,1,h,lo);
 if(rivets)for(const i of [x+2,x+w-3])for(const j of [y+2,y+h-3]){b(i,j,1,1,'#ffffff66');b(i,j+1,1,1,lo)}
}
let painted=-1;
function paint(){
 const k=themeIndex();if(k===painted)return;painted=k;
 const th=themes[k],flecks=['#00000022','#ffffff12','#00000014'];
 panels(wallMap,wallGlow,th.wall,flecks,(v,b,l)=>{
  b(0,0,32,1,seam);b(0,0,1,32,seam);b(0,27,32,5,'#00000055');b(0,27,32,1,seam);
  if(v===0){plate(b,1,1,31,26);b(5,6,22,1,lo);b(5,7,22,1,hi)}
  if(v===1){plate(b,1,1,31,26);for(let j=8;j<21;j+=4){b(7,j,18,2,'#000000a0');b(7,j+2,18,1,hi)}}
  if(v===2){plate(b,1,1,15,26,false);plate(b,16,1,16,26,false);b(6,9,20,4,seam);b(7,10,18,2,th.top);l(7,10,18,2,'#fff');l(6,9,20,4,'#444');l(7,10,18,2,'#fff')}
  if(v===3){plate(b,1,1,31,12,false);plate(b,1,13,31,14);for(const y of [4,8]){b(1,y,31,2,'#ffffff24');b(1,y+2,31,1,lo)}b(13,17,6,6,seam);b(14,18,4,4,th.top);l(14,18,4,4,'#999')}
 });
 panels(capMap,null,th.wall,flecks,(v,b)=>{
  b(0,0,32,32,'#ffffff0c');b(0,0,32,1,seam);b(0,0,1,32,seam);plate(b,1,1,31,31,false);
  if(v===0){plate(b,6,6,20,20)}
  if(v===1){plate(b,4,4,24,11,false);plate(b,4,17,24,11,false)}
  if(v===2){b(8,8,16,16,'#0000006a');for(let j=10;j<23;j+=3)b(9,j,14,1,hi)}
  if(v===3){plate(b,5,5,22,22);b(13,13,6,6,th.top+'70')}
 });
 panels(floorMap,floorGlow,'#'+mixer.set(th.floor).lerp(new THREE.Color('#ffffff'),.08).getHexString(),['#ffffff0e','#00000020'],(v,b,l)=>{
  b(0,0,32,1,seam);b(0,0,1,32,seam);
  if(v===0||v===3)plate(b,1,1,31,31);
  if(v===1)for(const x of [1,17])for(const y of [1,17])plate(b,x,y,15,15,false);
  if(v===2){plate(b,1,1,31,31,false);b(6,6,20,20,'#00000040');for(let j=8;j<25;j+=4)for(let i=8;i<25;i+=4)b(i,j,2,2,'#ffffff30')}
  if(v===3){b(14,14,4,4,seam);b(15,15,2,2,th.top);l(15,15,2,2,'#aaa')}
 });
 for(const m of [wallMat,floorMat,trimMat])m.emissive.set(th.top);
 trimMat.emissiveIntensity=.75;wallMat.emissiveIntensity=1.1;
 lamp.color.set(th.top);fogClear.set(th.bg);fogDense.set(th.bg).lerp(mixer.set(th.neb),.15);
 scenery.forEach(s=>s.paint?.(th))
}
const fogClear=new THREE.Color(),fogDense=new THREE.Color(),mixer=new THREE.Color();

// reuse the maze meshes every round (fixes the memory leak)
const maze=new THREE.Group();scene.add(maze);
function tiles(material,count,cast){
 const m=new THREE.InstancedMesh(geo,material,count);m.count=0;m.frustumCulled=false;m.receiveShadow=true;m.castShadow=cast;maze.add(m);return m
}
const floorMesh=tiles(floorMat,W*H,false),wallMesh=tiles(wallMat,W*H,true),capMesh=tiles(capMat,W*H,true),trimMesh=tiles(trimMat,W*H*3,false);
trimMesh.receiveShadow=false;
const spot=new THREE.Object3D();
function put(m,x,y,z,w,h,d){
 spot.position.set(x,y,z);spot.scale.set(w,h,d);spot.rotation.set(0,0,0);spot.updateMatrix();m.setMatrixAt(m.count++,spot.matrix)
}
let built=false;
function buildMaze(){
 built=true;paint();
 for(const m of [floorMesh,wallMesh,capMesh,trimMesh])m.count=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const n=id(x,y),free=paths.has(n);
  for(let i=0;i<3;i++)spillData[n*4+i]=0;spillData[n*4+3]=free?255:0;
  if(free){put(floorMesh,x,-.1,y,1,.2,1);continue}
  const top=!x||!y||x===W-1||y===H-1?1.4:1;
  put(wallMesh,x,top/2,y,1,top,1);put(capMesh,x,top+.05,y,1,.1,1);
  // light strips along corridors
  dirs.forEach(([dx,dy])=>{
   if(x+dx<0||y+dy<0||x+dx>=W||y+dy>=H||!paths.has(id(x+dx,y+dy)))return;
   put(trimMesh,x+dx*.5,top+.01,y+dy*.5,dx?.035:1,.035,dy?.035:1);
   if((x*5+y*11+dx)%9===0)put(trimMesh,x+dx*.52,.62,y+dy*.52,dx?.06:.12,.26,dy?.06:.12)
  })
 }
 for(const m of [floorMesh,wallMesh,capMesh,trimMesh])m.instanceMatrix.needsUpdate=true;
 if(typeof decorate==='function')decorate();
 spill.needsUpdate=true
}
// launch pads: gold = start, teal = crystals
const pads=[[0,'#ffcc45'],[24,'#4dffe3']].map(([x,c])=>{
 const m=mesh(maze,bake([
  [geo,.8,.3,.8,0,.1,0,'#3a3d4e'],[geo,.6,.3,.6,0,.35,0,'#565b70'],[geo,.84,.06,.84,0,.22,0,c,.8],[geo,.32,.32,.32,0,.6,0,c,1.6],
  [geo,.1,.5,.1,-.3,.55,-.3,'#8b90a8'],[geo,.1,.5,.1,.3,.55,-.3,'#8b90a8']
 ]));m.position.set(x,1.5,16);return m
});

// the cat in a space suit, used when js3d/heroes.js is missing
function runner(type){
 const g=new THREE.Group(),body=new THREE.Group();g.add(body);
 const fur=heroes[type][2],[suit,trim,shade]=suits[type],dark='#100c2a',nose='#ff8fc7',eyes=type===3?'#ffffff':dark,B=geo,e=.06;
 const material=lit({vertexColors:true});
 const parts=[
  [B,.42,.32,.3,0,.38,0,suit,e],[B,.44,.07,.32,0,.27,0,trim,.5],[B,.2,.12,.03,0,.42,.16,shade,e],
  [B,.05,.05,.02,-.05,.43,.18,trim,1.2],[B,.05,.05,.02,.05,.43,.18,nose,1],
  [B,.32,.34,.17,0,.42,-.23,shade,e],[B,.34,.06,.19,0,.5,-.23,trim,.6],[B,.09,.16,.05,-.08,.38,-.33,suit,e],[B,.09,.16,.05,.08,.38,-.33,suit,e],
  [B,.44,.08,.38,0,.56,0,trim,.45],
  [B,.36,.28,.28,0,.75,0,fur,.35],[B,.2,.1,.04,0,.69,.15,'#ffffff',.25],[B,.06,.04,.03,0,.73,.17,nose,.6],
  [B,.03,.18,.03,.2,1.12,-.16,shade,e],[B,.07,.07,.07,.2,1.22,-.16,trim,1.6]
 ];
 for(const s of [-1,1])parts.push(
  [B,.1,.13,.08,s*.12,.94,0,fur,.35],[B,.05,.07,.02,s*.12,.93,.045,nose,.4],[B,.07,.09,.02,s*.09,.79,.145,eyes,type===3?1.4:0],[B,.025,.03,.02,s*.09+.015,.81,.155,'#ffffff',1],
  [ball,.1,.18,.18,s*.33,.77,0,type===3?trim:nose,.4]);
 mesh(body,bake(parts),material);
 const legGeo=bake([[B,.15,.16,.17,0,-.11,0,suit,e],[B,.17,.09,.23,0,-.195,.02,shade,e],[B,.17,.03,.23,0,-.14,.02,trim,.5]]);
 const legs=[-.11,.11].map(x=>{const m=mesh(body,legGeo,material);m.position.set(x,.24,0);return m});
 const armGeo=bake([[B,.11,.24,.15,0,-.1,0,suit,e],[B,.13,.07,.17,0,-.14,0,trim,.4],[B,.12,.09,.16,0,-.25,.01,shade,e]]);
 const arms=[-.27,.27].map(x=>{const m=mesh(body,armGeo,material);m.position.set(x,.5,0);return m});
 const tail=mesh(body,bake([[B,.08,.08,.24,0,.02,-.12,fur,.35],[B,.08,.2,.08,0,.1,-.24,fur,.35],[B,.09,.07,.09,0,.22,-.24,'#ffffff',.3]]),material);tail.position.set(0,.24,-.28);
 const glass=mesh(body,ball,new THREE.MeshPhongMaterial({color:'#9fc8ff',specular:'#ffffff',shininess:90,transparent:true,opacity:.2,depthWrite:false}),false);
 glass.scale.set(.68,.64,.64);glass.position.y=.81;
 return {g,body,tail,legs,arms,material,glass}
}
// guardians: 4 meteor, 5 bug, 6 octo, 7 slime, 8 saucer
function guardian(i){
 const g=new THREE.Group(),body=new THREE.Group(),color=['#ff8a3d','#5b7bff','#e45cf0','#6bea62','#ffe14d'][i],u=.078,parts=[];g.add(body);
 const box=(w,h,d,x,y,z,c,s=.35,rx=0,ry=0,rz=0)=>parts.push([geo,w,h,d,x,y,z,c,s,rx,ry,rz]);
 const grow=(cells,y,z=0)=>parts.push([voxels(cells,u),1,1,1,0,y,z,null]);
 if(i===0){
  grow(blob(4.7,4.7,4.7,(x,y,z)=>{
   const crack=Math.abs(Math.sin(x*1.1+y*.8)+Math.sin(z*1.2-y*.9))<.22;
   return crack?['#ff7a26',1.5]:[(x*7+y*13+z*5)%4?'#5b3563':'#7d4f86',.3]
  }),.52);
  for(const [x,y,z,s] of [[-.5,.86,0,.14],[.52,.28,-.12,.12],[.36,.98,-.2,.11],[-.42,.2,-.26,.1]])box(s,s,s,x,y,z,'#8a4f8f',.4,.4,.5);
  for(const s of [-1,1]){box(.17,.11,.05,s*.15,.6,.38,'#ffd23f',2);box(.2,.05,.07,s*.15,.7,.39,'#24102e',0,0,0,s*.3)}
  box(.3,.06,.04,0,.4,.39,'#24102e',0);box(.05,.06,.05,-.07,.41,.4,'#ffd23f',1.4);box(.05,.06,.05,.07,.41,.4,'#ffd23f',1.4)
 }else if(i===1){
  grow(blob(4.8,3.1,4.2,(x,y,z)=>[!x&&y>0?'#24104a':(z+9)%3?'#6a3fe0':'#4f7dff',.42]),.56,-.05);
  grow(blob(3,2.1,2.1,()=>['#24104a',.25]),.42,.3);
  for(const s of [-1,1]){
   box(.15,.13,.06,s*.13,.47,.48,'#ffd23f',2);box(.04,.24,.04,s*.12,.72,.42,'#7a46d8',.4,.5,0,-s*.3);box(.08,.08,.08,s*.17,.84,.48,'#5b7bff',1.6);
   box(.05,.12,.05,s*.07,.27,.46,'#cfe0ff',.6);
   for(const z of [-.24,0,.22])box(.08,.34,.08,s*.4,.18,z,'#7a46d8',.4,0,0,s*.45)
  }
 }else if(i===3){
  grow(blob(4.8,3.7,4.6,(x,y,z)=>[y>1?'#a4ff86':(x*5+y*3+z*7+99)%4?'#3fc45a':'#2c9a4b',.42]),.44);
  for(const s of [-1,1]){box(.13,.17,.05,s*.14,.52,.37,'#ffffff',1);box(.06,.09,.05,s*.13,.5,.395,'#0c2414',0);box(.13,.1,.13,s*.33,.1,.16,'#2c9a4b',.4)}
  box(.26,.07,.05,0,.34,.385,'#0c2414',0);box(.05,.05,.05,-.07,.355,.4,'#ffffff',1);box(.05,.05,.05,.07,.355,.4,'#ffffff',1);
  box(.04,.2,.04,0,.83,0,'#3fc45a',.4);box(.1,.1,.1,0,.96,0,'#d8ff5a',1.8)
 }else if(i===4){
  grow(blob(3,3.2,3,(x,y,z)=>[y>1?'#d9f7ff':'#86cfe8',.6]),.66);
  grow(blob(5.8,1.2,5.8,(x,y,z)=>[y>0?'#ffd23f':y<0?'#8a5a14':'#d99a22',.4]),.5);
  for(let k=0;k<8;k++){const a=k*Math.PI/4+.39;box(.08,.06,.08,Math.cos(a)*.47,.5,Math.sin(a)*.47,k%2?'#ff5a4d':'#ffffff',1.8)}
  for(const s of [-1,1])box(.08,.12,.05,s*.1,.74,.27,'#1a1030',0);
  box(.2,.16,.2,0,.3,0,'#8a5a14',.3);box(.12,.08,.12,0,.2,0,'#8ff4ff',2)
 }else{
  grow(blob(4.4,4.4,4.2,(x,y,z)=>y>1?['#3b3fb8',.5]:[(x+z+8)%4?'#d955e6':'#b93fd0',.42]),.62);
  box(.34,.34,.05,0,.6,.35,'#ffffff',.8);box(.15,.22,.05,.02,.59,.385,'#140a30',0);box(.06,.06,.02,.05,.66,.415,'#ffffff',1.6);
  for(const x of [-.27,-.09,.09,.27])for(const z of [-.18,.14]){box(.1,.3,.1,x,.2,z,'#b93fd0',.4,0,0,x*1.2);box(.12,.08,.12,x*1.3,.05,z*1.2,color,.6)}
 }
 // red torch
 box(.07,.42,.07,.52,.5,.2,'#2b2233',.1);box(.13,.07,.13,.52,.72,.2,'#6b5a70',.2);box(.15,.16,.15,.52,.83,.2,'#ff1a0a',2.4);box(.08,.14,.08,.52,.95,.2,'#ff7a4a',2.6);
 const geometry=bake(parts);for(const p of parts)if(p[0]!==geo)p[0].dispose();
 mesh(body,geometry);
 const ring=mesh(g,new THREE.RingGeometry(.44,.54,20),light(THREE.MeshBasicMaterial,{color,opacity:.8,side:THREE.DoubleSide}),false);
 ring.rotation.x=-Math.PI/2;ring.position.y=.035;
 const halo=new THREE.Sprite(light(THREE.SpriteMaterial,{map:softDot,color:'#ff1408',opacity:.6}));halo.position.y=.6;halo.scale.setScalar(2.9);g.add(halo);
 return {g,body,ring,halo,spin:0}
}
// crystals from the pixel art
function gemModel([,shape,l,m,d]){
 const art=shapes[shape],colors={o:[d,.15],w:['#ffffff',.9],l:[l,.7],m:[m,.65],d:[d,.6]},cells=[];
 art.forEach((row,j)=>[...row].forEach((s,i)=>{
  if(!colors[s])return;
  for(const z of s==='o'?[0]:[-1,0,1])cells.push([i-(row.length-1)/2,(art.length-1)/2-j,z,...colors[s]])
 }));
 return voxels(cells,.052)
}
const gemModels=crystals.map(gemModel);
const flatRing=new THREE.RingGeometry(.3,.38,24);
// pickup with halo, beam and ring
const pickMat=lit({vertexColors:true},'clear');
function pickup(geometry,beamWidth,beamHeight){
 const g=new THREE.Group(),m=mesh(g,geometry,pickMat);scene.add(g);g.visible=false;
 const glare=new THREE.Sprite(light(THREE.SpriteMaterial,{map:softDot,opacity:.55}));glare.scale.setScalar(1.7);
 // beam is taller than the walls
 const beam=new THREE.Sprite(light(THREE.SpriteMaterial,{map:softBeam,opacity:.6}));beam.center.set(.5,0);beam.scale.set(beamWidth,beamHeight,1);
 const base=mesh(g,flatRing,light(THREE.MeshBasicMaterial,{opacity:.8,side:THREE.DoubleSide}),false);base.rotation.x=-Math.PI/2;
 g.add(glare,beam);return {g,m,glare,beam,base,mats:[glare.material,beam.material,base.material]}
}
// only one crystal is out at a time. its beam is tall, so it shows from far away
const prize=pickup(gemModels[0],1.1,7.5);

// shield pickup
const shieldArt=['wwwwwwwww','wbbbibbbw','wbbbibbbw','wbiiiiibw','wbbbibbbw','wbbbibbbw','.wbbibbw.','..wbbbw..','...wbw...','....w....'];
const shieldGeo=voxels(shieldArt.flatMap((row,j)=>[...row].flatMap((s,i)=>s==='.'?[]:
 (s==='b'?[0]:[-1,0,1]).map(z=>[i-4,4.5-j,z,{w:'#f2fbff',b:'#4aa8ff',i:'#ffffff'}[s],{w:.8,b:.55,i:1.1}[s]]))),.066);
const bubble=opacity=>new THREE.ShaderMaterial({
 transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{power:{value:opacity},gone:{value:0},clock:shared.clock,mist:shared.mist,focus:shared.focus},
 vertexShader:'varying vec3 n,e,p;varying float far;uniform vec2 focus;void main(){far=distance(modelMatrix[3].xz,focus);vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=-m.xyz;p=position;gl_Position=projectionMatrix*m;}',
 fragmentShader:`varying vec3 n,e,p;varying float far;uniform float power,clock,gone;uniform vec2 mist;
void main(){
// gone 0..1 lets the bubble fall apart into small squares, from the bottom up
if(gone>0.){vec3 k=floor(p*13.);float h=fract(sin(dot(k,vec3(12.9,78.2,37.7)))*437.58);if(h*.65+(p.y+.5)*.35<gone)discard;}
float rim=pow(1.-abs(dot(normalize(n),normalize(e))),2.2);vec3 c=fract(p*7.);
float grid=step(.88,max(c.x,max(c.y,c.z))),wave=smoothstep(.12,0.,abs(fract(p.y*.9-clock*.5)-.5));
gl_FragColor=vec4(vec3(.62,.87,1.),power*(rim*1.1+.05+grid*.1+wave*.12)*(1.-.4*smoothstep(mist.x,mist.y,far)));}`});
const shieldItem=pickup(shieldGeo,1.3,3.2);
for(const m of shieldItem.mats)m.color.set('#bfe8ff');
const shieldShell=mesh(shieldItem.g,ball,bubble(.8),false);shieldShell.scale.setScalar(1.05);
const ward=mesh(scene,ball,bubble(.7),false);ward.visible=false;
const shieldTime=10; // seconds
let held=false,wardBreak=0,wardFade=0;
function drawShield(r,t,dt){
 const p=r.p,on=r.shield!=null,s=shieldItem;s.g.visible=on;
 if(on){
  const [x,y]=point(r.shield),up=.75+Math.sin(t*2.2)*.08;
  s.g.position.set(x,up,y);s.m.rotation.set(-.2,yaw+Math.PI+Math.sin(t*1.4)*.7,0,'YXZ');s.base.position.y=.05-up;s.base.scale.setScalar(1.25+.12*Math.sin(t*3));s.beam.position.y=.3
 }
 // a hit breaks it with a bang, the end of its time dissolves it
 if(held&&!p.shield){if(p.safe>0){wardBreak=1;if(!(r.blast?.life>.3))shatter(r,p.x,p.y,'#c9efff')}else wardFade=1}
 held=!!p.shield;wardBreak=Math.max(0,wardBreak-dt*2.6);wardFade=held?0:Math.max(0,wardFade-dt*1.3);
 const u=ward.material.uniforms;ward.visible=held||wardBreak>0||wardFade>0;u.gone.value=0;
 if(!ward.visible)return;
 ward.position.set(p.x,.62,p.y);
 if(held){
  const left=Math.max(0,Math.min(shieldTime,p.shieldLeft??shieldTime)),age=shieldTime-left,end=Math.max(0,3-left);
  // thinner with time, then pulses faster and faster in the last 3 seconds
  const beat=.5+.5*Math.cos(6.283*(1.1*end+.5*end*end)),fresh=Math.exp(-age*4);
  u.power.value=(.42+.48*left/shieldTime+.6*fresh)*(1+Math.min(1,end*2)*(1.45*beat-.75));
  ward.scale.setScalar(1.36+.03*Math.sin(t*4)+.35*fresh*(p.shieldLeft==null?0:1)+(end?.05*beat:0))
 }else if(wardBreak>0){u.power.value=wardBreak*2;ward.scale.setScalar(1.36+(1-wardBreak)*1.3)}
 else{const k=1-wardFade;u.power.value=.6*(1-k*.6);u.gone.value=Math.max(.001,k);ward.position.y+=k*.22;ward.scale.setScalar(1.36-.08*k)}
}

const actors=new THREE.Group();scene.add(actors);
const heroModels={},foes=[0,1,2,3,4].map(i=>{const f=guardian(i);actors.add(f.g);return f});
let hero,shown;
// build all runners at the start, so no round begins with a hiccup
for(const k of roster){const m=heroModels[k]={gait:0,step:0,spin:0,lean:0,bump:0,...(typeof heroModel==='function'?heroModel(k):runner(k))};m.g.visible=false;actors.add(m.g)}
const ghost=mesh(scene,geo,lit({vertexColors:true,transparent:true}),false);ghost.visible=false; // keeps the see-through shader ready
function newActors(r){
 for(const k in heroModels)heroModels[k].g.visible=false;
 hero=heroModels[r.p.type];hero.g.visible=true;
 hero.g.rotation.y=face(r.p.d);hero.spin=hero.gait=hero.lean=hero.bump=0;held=false;wardBreak=wardFade=gone=0;nearSeen=r.nearAt;filmOff();for(const q of dashes)q.life=0;
 foes.forEach((f,i)=>{f.g.visible=i<r.foes.length});
 r.foes.forEach((e,i)=>{const f=foes[i];f.g.position.set(e.x,0,e.y);f.body.rotation.y=face(e.d);f.spin=0});
 for(const q of puffs)q.life=0
}
// blob shadows
const shade=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:softDot,color:'#000000',transparent:true,opacity:.75,depthWrite:false,fog:false}),6);
shade.frustumCulled=false;shade.renderOrder=-1;scene.add(shade);
// sparks and shards
function swarm(geometry,count){
 const m=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({fog:false}),count);
 m.setColorAt(0,mixer);m.count=0;m.frustumCulled=false;scene.add(m);return m
}
const bits=swarm(geo,160),shards=swarm(new THREE.TetrahedronGeometry(.14),48);
const halo=new THREE.Mesh(new THREE.RingGeometry(.86,1,40),light(THREE.MeshBasicMaterial,{side:THREE.DoubleSide}));
halo.rotation.x=-Math.PI/2;halo.visible=false;scene.add(halo);
function drawSwarm(m,list,size,color){
 const n=m.count=Math.min(list.length,m.instanceMatrix.count);
 for(let i=0;i<n;i++){
  const p=list[i],spin=p.spin||0;
  spot.position.set(p.x,p.z,p.y);spot.rotation.set(spin,spin*.7,0);spot.scale.setScalar(size*Math.min(1,p.life*3));spot.updateMatrix();m.setMatrixAt(i,spot.matrix);
  m.setColorAt(i,mixer.set(color&&!(i%4)?'#ffffff':color||p.color))
 }
 if(n){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
}
function drawShatter(r){
 const b=r.blast,on=b&&b.life>0;
 drawSwarm(shards,r.shards||none,1,b?.color||'#ffffff');drawSwarm(bits,r.particles,.08);
 halo.visible=!!on;flash.intensity=on?b.life*30:0;
 if(on){
  halo.position.set(b.x,.08,b.y);halo.scale.setScalar(.3+(.4-b.life)*4);halo.material.opacity=Math.min(1,b.life*2.2);halo.material.color.set(b.color);
  flash.position.set(b.x,1,b.y);flash.color.set(b.color)
 }
}
const none=[];
// small dust puffs behind the runner
const puffs=Array.from({length:32},()=>({x:0,y:0,z:0,vx:0,vy:0,life:0,size:0}));
const dust=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({color:'#dfe6ff',transparent:true,opacity:.5,depthWrite:false,fog:false}),puffs.length);
dust.count=0;dust.frustumCulled=false;scene.add(dust);
let nextPuff=0,puffGap=0;
function puff(p,num,wide){
 const [dx,dy]=dirs[p.d];
 for(let i=0;i<num;i++){
  const q=puffs[nextPuff++%puffs.length],a=(Math.random()-.5)*wide,b=(Math.random()-.5)*wide;
  q.x=p.x-dx*.22+a*.2;q.y=p.y-dy*.22+b*.2;q.z=.06;q.vx=-dx*.7+a;q.vy=-dy*.7+b;q.life=1;q.size=.13+Math.random()*.1
 }
}
function drawDust(dt){
 dust.count=0;
 for(const q of puffs){
  if(q.life<=0)continue;
  q.life-=dt*2.4;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=dt*.45;
  const s=q.size*Math.sin(Math.PI*Math.max(.02,q.life))*1.3;put(dust,q.x,q.z,q.y,s,s,s)
 }
 dust.instanceMatrix.needsUpdate=true
}

// size, fov, quality. redraws once if paused
let w,h,dirty=true;
const views={normal:68,wide:80,ultra:92},tallViews={normal:82,wide:92,ultra:100};
function resize(){
 w=innerWidth;h=innerHeight;const high=setting('quality')!=='low';
 renderer.setPixelRatio(high?Math.min(devicePixelRatio,2):Math.min(devicePixelRatio,1)*.75);
 renderer.setSize(w,h,false);
 canvas.style.width=w+'px';canvas.style.height=h+'px';
 camera.aspect=w/h;camera.fov=(w<h?tallViews:views)[setting('fov')]||(w<h?92:80);camera.updateProjectionMatrix();
 shared.high.value=high?1:0;
 if(sun.castShadow!==high){sun.castShadow=high;if(!high){sun.shadow.map?.dispose();sun.shadow.map=null}}
 dirty=true
}
resize();window.addEventListener('resize',resize);
onSetting(k=>{if(k==='fov'||k==='quality')resize();dirty=true});

function burst(r,x,y,color,num=18){
 for(let i=0;i<num;i++){
  const a=Math.random()*6.28,f=Math.random()*3;
  r.particles.push({x,y,z:.6,vx:f*Math.cos(a),vy:f*Math.sin(a),vz:1+Math.random()*3,color,life:.38+Math.random()*.4})
 }
}
// crystal break effect
function shatter(r,x,y,color){
 r.shards=Array.from({length:24},()=>{
  const a=Math.random()*6.28,f=1+Math.random()*3;
  return {x,y,z:.65,vx:f*Math.cos(a),vy:f*Math.sin(a),vz:1+Math.random()*3.5,spin:Math.random()*6,life:.55+Math.random()*.35}
 });
 r.blast={x,y,color,life:.4}
}
function updateParticles(r,dt){
 if(r.blast)r.blast.life-=dt;
 r.shards=(r.shards||[]).filter(p=>(p.life-=dt)>0);
 for(const p of r.shards){p.x+=dt*p.vx;p.y+=dt*p.vy;p.z=Math.max(.05,p.z+dt*p.vz);p.vz-=dt*8;p.spin+=dt*11}
 r.particles=r.particles.filter(p=>(p.life-=dt)>0);
 for(const p of r.particles){p.x+=dt*p.vx;p.y+=dt*p.vy;p.z=Math.max(.05,p.z+dt*p.vz);p.vz-=dt*7}
}
const face=d=>Math.atan2(dirs[d][0],dirs[d][1]);
let yaw=Math.PI,last=0; // yaw is the camera heading, Math.PI looks north (-z)
const smooth=k=>(k=Math.max(0,Math.min(1,k)),k*k*k*(k*(k*6-15)+10));
// Turns quickly without a jerk. o keeps the turning speed in o.spin.
function turnTo(o,from,to,speed,dt){
 const c=-Math.atan2(Math.sin(to-from),Math.cos(to-from)),e=Math.exp(-speed*dt),j=(o.spin+speed*c)*dt;
 o.spin=(o.spin-speed*j)*e;return from-c+(c+j)*e
}

function placeGem(slot,x,height,z,k,t){
 slot.g.visible=true;slot.g.position.set(x,height,z);slot.m.geometry=gemModels[k];
 // faces the camera and swings a little
 slot.m.rotation.set(-.2,yaw+Math.PI+Math.sin(t*1.8+x)*.75,0,'YXZ');
 slot.base.position.y=.045-height;slot.m.scale.setScalar(1.3);slot.beam.position.y=.3; // the beam starts above the crystal
 for(const m of slot.mats)m.color.set(crystals[k][3]);
 // far away the light gets wider, brighter and whiter, so it can be found from anywhere
 const f=Math.min(1,Math.hypot(x-shared.focus.value.x,z-shared.focus.value.y)/14),beat=.5+.5*Math.sin(t*4);
 slot.beam.material.color.lerp(mixer.set('#ffffff'),.25+.3*f);slot.beam.material.opacity=.6+.4*f;slot.beam.scale.x=1+f*(.9+.4*beat);
 slot.glare.material.opacity=.55+.4*f;slot.glare.scale.setScalar(1.9+f*(1.2+.5*beat))
}
// 'DEMO' is a round that plays itself
const inRun=()=>state==='PLAYING'||state==='DEMO';
const quick=()=>setting('motion')!=='second'; // version 1 movement and camera
let gone=0; // 0..1, the runner shrinks away after a loss
function drawRound(r,t,dt){
 const p=r.p,moving=(inRun()||replaying(r))&&p.moving,q=hero;
 q.gait+=((moving?1:0)-q.gait)*(1-Math.exp(-dt*16));if(moving)q.step+=dt*14;
 const g=q.gait,s=Math.sin(q.step),turned=Math.abs(Math.sin((face(p.d)-q.g.rotation.y)/2));
 q.g.position.set(p.x,state==='WON'?Math.abs(Math.sin(r.end*8))*.35*Math.min(1,r.end*4):0,p.y);
 if(quick()){
  const step=wrap(face(p.d)-q.g.rotation.y)*(1-Math.exp(-dt*18));q.g.rotation.y+=step;q.spin=dt?step/dt:0
 }else q.g.rotation.y=turnTo(q,q.g.rotation.y,face(p.d),26,dt);
 // lean into the turn, pitch forward while running
 q.lean+=(Math.max(-.32,Math.min(.32,-q.spin*.03))*g-q.lean)*(1-Math.exp(-dt*18));
 q.body.rotation.set(.17*g,s*.09*g,q.lean+Math.sin(t*2)*.02*(1-g));
 q.body.position.y=Math.abs(Math.cos(q.step))*.09*g+Math.sin(t*3)*.012*(1-g);
 // bounce off a wall: squashed against it and a little back
 const hit=Math.sin(Math.PI*Math.min(1,p.bump||0));
 q.body.position.z=-.17*hit;q.body.scale.set(1+.14*hit,1-.1*hit,1-.24*hit);q.body.rotation.x-=.16*hit;
 if(p.bump>q.bump+.3)puff(p,4,1.4);q.bump=p.bump||0;
 q.legs.forEach((l,i)=>{const k=i?-s:s;l.rotation.x=-k*.95*g;l.position.y=.24+Math.max(0,k)*.05*g});
 q.arms.forEach((l,i)=>{const k=i?-s:s;l.rotation.x=k*1.05*g;l.rotation.z=(i?1:-1)*(.1+.16*g)});
 if(q.tail)q.tail.rotation.set(.35*g,Math.sin(t*3)*.35*(1-g)+Math.sin(q.step*.5)*.6*g-q.lean,0);
 if(typeof heroMotion==='function')heroMotion(q,r,t,dt);
 if(state!=='LOST')gone=0;else if(!waitReplay(r))gone=Math.min(1,gone+dt*1.6);
 // dust while running, more in a hard turn or a boost
 if(moving){puffGap-=dt*(turned>.5?2.5:1)*(p.type===2&&p.active>0?2:1);if(puffGap<=0){puffGap=.085;puff(p,turned>.5?3:1,.7)}}
 drawDust(dt);
 // phase = see-through, broken shield = blink
 const phased=p.type===3&&p.active>0,m=hero.material;
 if(m.transparent!==phased){m.transparent=phased;m.needsUpdate=true}
 m.opacity=phased?.58:1;
 hero.g.visible=!(p.safe>0&&inRun()&&Math.sin(r.time*32)<-.1);
 hero.g.scale.setScalar(state==='LOST'?1-smooth(gone)*.99:1+p.flash*.6);
 const drop=1.05-q.body.position.y*1.8;shade.count=0;put(shade,p.x,.02,p.y+.04,drop,1,drop);
 const aura=setting('aura');
 r.foes.forEach((e,i)=>{
  const f=foes[i],o=f.g.position,b=f.body,pulse=Math.sin(t*9+i*2)*Math.sin(t*5.3+i),k=quick()?1:1-Math.exp(-dt*28);
  // small lag rounds off the corners
  o.x+=(e.x-o.x)*k;o.z+=(e.y-o.z)*k;
  b.rotation.y=turnTo(f,b.rotation.y,face(e.d),i===1?20:13,dt);
  const lean=Math.max(-.3,Math.min(.3,-f.spin*.04));
  if(i===0){ // meteor: heavy, rocks from side to side
   b.position.y=.04+Math.abs(Math.sin(t*4))*.07;b.rotation.x=.1+Math.sin(t*8)*.05;b.rotation.z=lean+Math.sin(t*4)*.13
  }else if(i===1){ // bug: low and twitchy
   b.position.y=.03+Math.abs(Math.sin(t*15))*.035;b.rotation.x=.08;b.rotation.z=lean+Math.sin(t*15)*.05;b.position.x=Math.sin(t*7.5)*.03
  }else if(i===3){ // slime: hops and squashes
   const j=Math.abs(Math.sin(t*6));b.position.y=j*.13;b.scale.set(1.1-j*.14,.86+j*.2,1.1-j*.14);b.rotation.x=.08;b.rotation.z=lean
  }else if(i===4){ // saucer: hovers and wobbles
   b.position.y=.12+Math.sin(t*3)*.05;b.rotation.x=.12+Math.sin(t*4.1)*.08;b.rotation.z=lean*1.6+Math.cos(t*4.1)*.08
  }else{ // octo: floats and pulses like a jellyfish
   const j=Math.sin(t*5);b.position.y=.12+j*.08;b.scale.set(1-j*.06,1+j*.09,1-j*.06);b.rotation.x=.12;b.rotation.z=lean
  }
  f.ring.visible=!!e.chase;f.ring.rotation.z=t*1.5;
  f.halo.visible=aura;f.halo.material.opacity=.55+.08*pulse;put(shade,o.x,.02,o.z,1.05,1,1.05)
 });
 shade.instanceMatrix.needsUpdate=true;
 prize.g.visible=false;
 for(const g of r.gems){const [x,y]=point(g);placeGem(prize,x,.7+Math.sin(t*3+x)*.09,y,[...r.used].indexOf(g),t);prize.beam.visible=prize.base.visible=true}
 for(const f of r.flights){
  const [x,y]=point(f.n),v=Math.min(1,f.age/.72);
  placeGem(prize,24+(x-24)*v,2.1+(.65-2.1)*v+Math.sin(Math.PI*v)*3,16+(y-16)*v,[...r.used].indexOf(f.n),t);prize.beam.visible=true;prize.base.visible=false
 }
 drawShield(r,t,dt);drawNear(r,dt)
}
// near miss: streaks rush past the runner on the guardian's side
const streaks=swarm(geo,14),dashes=Array.from({length:14},()=>({x:0,y:0,z:0,dx:0,dy:0,life:0}));
let nearSeen;
function drawNear(r,dt){
 if(r.nearAt!==nearSeen){
  nearSeen=r.nearAt;
  if(nearSeen!=null){
   const p=r.p,[dx,dy]=dirs[p.d],e=r.foes.reduce((a,b)=>distance(p,b)<distance(p,a)?b:a),side=(e.x-p.x)*-dy+(e.y-p.y)*dx<0?-1:1;
   dashes.forEach((q,i)=>{
    const out=side*(.32+Math.random()*.25),on=.9+Math.random()*.7;
    q.x=p.x+dx*on-dy*out;q.y=p.y+dy*on+dx*out;q.z=.15+Math.random()*.9;q.dx=-dx*(5+Math.random()*4);q.dy=-dy*(5+Math.random()*4);q.life=1+i*.03
   })
  }
 }
 streaks.count=0;
 for(const q of dashes){
  if(q.life<=0)continue;
  q.life-=dt*2.8;q.x+=q.dx*dt;q.y+=q.dy*dt;
  const k=Math.max(0,Math.min(1,q.life*1.6)),long=.62*k,thin=.035*k;
  streaks.setColorAt(streaks.count,mixer.set(streaks.count%3?'#ffe08a':'#ffffff'));
  put(streaks,q.x,q.z,q.y,q.dx?long:thin,thin,q.dy?long:thin)
 }
 if(streaks.count){streaks.instanceMatrix.needsUpdate=true;streaks.instanceColor.needsUpdate=true}
}

// Replay of a catch: the last second again in slow motion, seen from above.
const hasReplay=r=>typeof r.replay==='number',replaying=r=>hasReplay(r)&&r.replay<2;
// a catch keeps the runner on screen until its replay is over
const waitReplay=r=>r.trail?.length&&r.caught&&!r.shown&&!(r.replay>=1.75);
const film={r:null,view:null,foe:0,x:0,y:0,away:9,from:0,to:0};
const tracks=swarm(geo,220),trackDot={x:0,y:0,d:0};
const catchMark=new THREE.Group();scene.add(catchMark);catchMark.visible=false;catchMark.position.y=.07;
{
 const red=light(THREE.MeshBasicMaterial,{color:'#ff3b4e',side:THREE.DoubleSide});
 const ring=new THREE.Mesh(new THREE.RingGeometry(.62,.76,4,1),red);ring.rotation.set(-Math.PI/2,0,Math.PI/4);catchMark.add(ring);
 for(const a of [-1,1]){const bar=new THREE.Mesh(geo,red);bar.scale.set(.8,.02,.14);bar.rotation.y=a*Math.PI/4;catchMark.add(bar)}
}
function filmOff(){film.r=film.view=null;tracks.count=0;catchMark.visible=false}
function filmOn(r){
 const T=r.trail,end=T[T.length-1],p=end.p,far=e=>Math.hypot(e.x-p.x,e.y-p.y);
 film.r=r;film.to=end.t;film.from=Math.max(T[0].t,end.t-1);
 film.foe=end.foes.reduce((b,e,i)=>far(e)<far(end.foes[b])?i:b,0);
 // fit both paths in the picture
 let x0=p.x,x1=p.x,y0=p.y,y1=p.y;
 for(const s of T)for(const q of [s.p,s.foes[film.foe]]){x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)}
 film.x=p.x*.4+(x0+x1)*.3;film.y=p.y*.4+(y0+y1)*.3;film.away=Math.max(6.5,Math.min(14,4.5+Math.hypot(x1-x0,y1-y0)*.95));
 film.view=Object.assign(Object.create(r),{p:Object.create(r.p),foes:r.foes.map(e=>Object.create(e))});
 Object.assign(film.view.p,{flash:0,safe:0,bump:0,active:0});
 catchMark.position.x=p.x;catchMark.position.z=p.y
}
// puts q where of(sample) was at time t
function along(T,t,of,q){
 let i=0;while(i<T.length-2&&T[i+1].t<t)i++;
 const j=T[i+1]||T[i],a=of(T[i]),b=of(j),k=j.t>T[i].t?Math.max(0,Math.min(1,(t-T[i].t)/(j.t-T[i].t))):1;
 q.x=a.x+(b.x-a.x)*k;q.y=a.y+(b.y-a.y)*k;q.d=(k<.5?a:b).d;return q
}
function drawTracks(T,t,color){
 tracks.count=0;
 [[s=>s.foes[film.foe],'#ffd23d'],[s=>s.p,color]].forEach(([of,c],who)=>{
  let x=1e9,y=1e9;
  for(let at=T[0].t;at<=t+1e-6&&tracks.count<(who?220:110);at+=1/60){
   along(T,at,of,trackDot);if(Math.hypot(trackDot.x-x,trackDot.y-y)<.26)continue;
   x=trackDot.x;y=trackDot.y;tracks.setColorAt(tracks.count,mixer.set(c));put(tracks,x+(who?.09:-.09),.05,y+(who?.09:-.09),.15,.04,.15)
  }
 });
 if(tracks.count){tracks.instanceMatrix.needsUpdate=true;tracks.instanceColor.needsUpdate=true}
}
function replayView(r){
 if(!hasReplay(r)||!r.trail?.length){if(film.r)filmOff();return r}
 if(film.r!==r)filmOn(r);
 const v=film.view,k=Math.max(0,Math.min(1,(r.replay-.1)/1.55)),t=film.from+(film.to-film.from)*(1-Math.pow(1-k,1.35));
 along(r.trail,t,s=>s.p,v.p);v.p.moving=k>0&&k<1;
 v.foes.forEach((e,i)=>{along(r.trail,t,s=>s.foes[i],e);const n=id(Math.round(e.x),Math.round(e.y));e.n=paths.has(n)?n:r.foes[i].n;e.next=null});
 drawTracks(r.trail,t,heroes[r.p.type][2]);
 // the mark jumps up at the moment of the catch
 const late=r.replay-1.6;catchMark.visible=true;catchMark.scale.setScalar(.8+.08*Math.sin(r.replay*9)+(late>0?.8*Math.exp(-late*8):0));
 return v
}
// The camera hangs behind the runner and swings round with a damped spring, so a turn starts and stops softly.
// goal only changes when the runner's direction does. Cutting a corner does not move it.
const swing={at:Math.PI,spin:0,goal:Math.PI,soft:Math.PI,d:-1};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function follow(p,dt,snap){
 const s=swing;
 if(snap){s.d=p.d;s.at=s.goal=s.soft=Math.PI+wrap(face(p.d)-Math.PI);s.spin=0;return}
 if(quick()){
  // version 1: turns at once and settles. d=-1 lets the other camera take over from here
  const step=wrap(face(p.d)-s.at)*(1-Math.exp(-dt*9));
  s.at+=step;s.spin=dt?step/dt:0;s.soft=s.goal=s.at;s.d=-1;return
 }
 // shortest way round, but keep going if it is already swinging that way
 if(p.d!==s.d){s.d=p.d;const lead=s.at+s.spin*.12;s.goal=lead+wrap(face(p.d)-lead)}
 // small steps give the same swing at any frame rate. a long way round has a top speed
 for(let left=dt;left>1e-6;){
  const h=Math.min(left,1/240);left-=h;s.soft+=(s.goal-s.soft)*26*h;
  s.spin+=(-144*Math.max(-1.1,Math.min(1.1,s.at-s.soft))-24*s.spin)*h;s.at+=s.spin*h
 }
}
// A shot: the point looked at, how far ahead of it, distance, tilt and heading.
const shotKeys=['x','y','z','ahead','away','tilt','turn'],newShot=o=>({x:12,y:0,z:8,ahead:0,away:20,tilt:.5,turn:Math.PI,...o});
const shotMenu=newShot({y:3.2,tilt:.26}),shotWide=newShot({away:22.7,tilt:.848}),shotFrom=newShot(),shotNow=newShot();
// same place as in version 1: 2.5 behind the runner, 3.45 up, looking 2.3 ahead at height .75
const shotPlay=newShot({y:.75,ahead:2.3,away:Math.hypot(4.8,2.7),tilt:Math.atan2(2.7,4.8)});
function blendShots(a,b,k){for(const i of shotKeys)shotNow[i]=a[i]+(b[i]-a[i])*k}
const shotAbove=newShot({tilt:1.27,ahead:1.6});
let shot,shotTime=9,quake=0,dropIn=false;
function aimCamera(r,playing,t,dt){
 const now=playing?r:null,n=shotNow;
 if(now!==shot){
  // start from the current picture, and wait until cut() in js/ui.js has faded
  shotTime=shot===undefined?9:-.25;shot=now;Object.assign(shotFrom,n);shotFrom.turn=Math.PI+wrap(n.turn-Math.PI);
  dropIn=playing&&!(r.ready>0); // no countdown, a demo round
  if(playing)follow(r.p,0,true)
 }
 shotTime+=dt;
 const tall=w<h?1.5:1;
 if(playing){
  follow(r.p,dt);shotPlay.x=r.p.x;shotPlay.z=r.p.y;shotPlay.turn=swing.at;shotWide.away=22.7*tall;
  const near=dropIn?smooth((shotTime+.25)/1.6):smooth((2.2-r.ready)/2.1);
  if(dropIn)blendShots(shotFrom,shotPlay,near);
  else if(near<1){blendShots(shotFrom,shotWide,smooth(shotTime/1.15));blendShots(n,shotPlay,near)}else Object.assign(n,shotPlay);
  shared.peek.value=near;
  if(hasReplay(r)&&film.r===r){
   // glide up over the catch
   const k=smooth(r.replay/.6);shotAbove.x=film.x;shotAbove.z=film.y;shotAbove.away=film.away*tall;shotAbove.turn=n.turn+.06*r.replay;
   blendShots(n,shotAbove,k);shared.peek.value=near*(1-k)
  }
 }else{
  // Saturn stays beside the logo
  const a=Math.sin(t*.1)*.5;shotMenu.turn=Math.PI+(w<h?a:a*.5-.32);shotMenu.away=20.7*tall;blendShots(shotFrom,shotMenu,smooth(shotTime/2.2));
  shared.peek.value=Math.max(0,shared.peek.value-dt*3)
 }
 yaw=n.turn;
 const sx=Math.sin(yaw),sz=Math.cos(yaw),flat=n.away*Math.cos(n.tilt);
 camera.position.set(n.x+sx*(n.ahead-flat),n.y+n.away*Math.sin(n.tilt),n.z+sz*(n.ahead-flat));
 camera.rotation.set(-n.tilt,yaw+Math.PI,0,'YXZ');
 // the shake eases in and only moves the camera, it never turns it
 quake+=((playing&&setting('shake')?r.shake:0)-quake)*(1-Math.exp(-dt*14));
 if(quake>.002){camera.position.x+=Math.sin(t*31)*quake*.22;camera.position.y+=Math.cos(t*37)*quake*.16}
}
// there from the start, full at 5 crystals, gone at 9. later rounds start thicker
const fogAt=(taken,n)=>taken>=9?0:Math.min(1,.3+levelSteps(n)*.04+taken*.14);
let thick=0;
function fogUp(r,playing,dt,snap){
 const want=!r||!playing||!setting('fog')?0:fogAt(r.taken,r.level)*(replaying(r)?.4:1);
 thick=snap?want:thick+(want-thick)*(1-Math.exp(-dt*(want<thick?3.5:1.4)));
 // clear circle around the runner, in tiles
 const near=11-8.2*thick,far=1/((1-thick)/60+thick/8.5);
 shared.mist.value.set(near,far);shared.thick.value=thick;
 // colours drift to the new theme
 const k=fogReady?1-Math.exp(-dt*3):1;fogReady=true;
 // a background can bring its own fog colour
 const own=typeof skyFog==='undefined'?null:skyFog;
 clearNow.lerp(own?mixer.set(own):fogClear,k);denseNow.lerp(own?mixer.set(own):fogDense,k);
 scene.fog.color.copy(clearNow).lerp(denseNow,thick);scene.background.copy(scene.fog.color)
}
const clearNow=new THREE.Color(),denseNow=new THREE.Color();let fogReady=false;
function menuArt(t){
 if(state==='MENU'){
  const c=$('.mascot');if(c)heroPortrait(c,choice,t)
 }else document.querySelectorAll('.card canvas').forEach((c,i)=>{
  i=roster[i];
  if(typeof heroPortrait==='function')return heroPortrait(c,i,t);
  const k=c.getContext('2d');k.clearRect(0,0,200,200);sprite(k,i,109,95,148,t)
 })
}

const alarm=document.createElement('div');
alarm.style.cssText='position:fixed;inset:0;pointer-events:none;opacity:0;box-shadow:inset 0 0 14vmin 3vmin #ff1744';
document.body.append(alarm);
function alarmGlow(t){
 // with r.beat the menus draw their own pulse
 const d=state==='PLAYING'&&round&&round.beat==null?round.danger||0:0;
 alarm.style.opacity=d*(.6+.4*Math.sin(t*(6+10*d)))
}
let rise=1,glow=0,warm=false;
const stepGap=Math.PI/14; // match the leg speed
function render(t){
 alarmGlow(t);
 const dt=Math.min(.1,Math.max(0,t-last));last=t;
 const inGame=document.body.classList.contains('playing'),playing=inGame||state==='DEMO',r=round;
 if(!r&&!paths.size)carve();
 document.body.dataset.runner=themeIndex();
 if(r&&shown!==r){shown=r;newActors(r);buildMaze();rise=0}
 else if(!built||painted!==themeIndex())buildMaze();
 // the walls of a new maze rise out of the floor, under the fade of cut() in js/ui.js
 if(state!=='PAUSED')rise=Math.min(1,rise+dt*1.4);
 maze.scale.y=Math.max(.02,smooth(rise));
 const paused=state==='PAUSED',clock=paused?r.time:t;
 actors.visible=shade.visible=!!r;
 if(!r){shown=null;prize.g.visible=false;shieldItem.g.visible=ward.visible=halo.visible=false;bits.count=shards.count=dust.count=streaks.count=0;filmOff();flash.intensity=0}
 const v=r?replayView(r):r; // what to draw: the round, or its last second again
 if(!inGame){
  if(state!=='DEMO')menuArt(t)
 }else{
  drawMap(v,t);satchel(r);hud(r);
  const count=state==='READY_COUNTDOWN',from=typeof panicAt==='function'?panicAt(r.level):45,panic=r.time>=from&&r.time<from+2;
  const banner=$('#banner');banner.textContent=count?Math.ceil(r.ready):panic?'PANIC MODE':'';banner.style.color=panic?'#ff4186':'#fff';
  // r.time stops at the end, add r.end
  $('#pop').textContent=film.r&&replaying(r)?'REPLAY':r.time+r.end-r.last<.8?'+'+r.combo*100+(r.combo>1?' ×'+r.combo:''):''
 }
 // paused: only redraw after resize or a setting change
 if(paused&&!dirty)return;
 aimCamera(r,playing,t,paused?0:dt);
 if(r){
  lamp.position.set(v.p.x,2,v.p.y);shared.focus.value.set(v.p.x,v.p.y);
  drawRound(v,clock,paused?0:dt);drawShatter(r)
 }
 glow+=((playing?3:0)-glow)*(1-Math.exp(-dt*4));lamp.intensity=glow;shared.clock.value=clock;
 castAura(v,clock);fogUp(r,playing,dt,paused);
 trimMat.emissiveIntensity=.75+.08*Math.sin(clock*2);
 // a launch pad shrinks when the camera gets close to it
 for(const m of pads)m.scale.setScalar(Math.max(.001,smooth((Math.hypot(camera.position.x-m.position.x,camera.position.z-m.position.z)-2.2)/1.6)));
 camera.updateMatrixWorld();
 for(const s of scenery)s.frame?.(clock,paused?0:dt,r,thick);
 if(!warm){warm=true;renderer.compile(scene,camera)} // no shader hiccups later
 renderer.render(scene,camera);dirty=false
}
