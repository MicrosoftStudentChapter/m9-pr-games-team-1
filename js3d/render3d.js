// Third-person 3D renderer. Game rules stay in js/; this file only draws them.
const $=s=>document.querySelector(s),canvas=$('#scene');
// Keep the 3D leaderboard and first-run help separate from the 2D game.
{
 const read2d=read,save2d=save,own=k=>['scores','templeSeen'].includes(k)?k+'3d':k;
 read=(k,f)=>read2d(own(k),f);save=(k,v)=>save2d(own(k),v);scores=read('scores',[]);
}
// A plain message that covers the page when 3D cannot run.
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
const camera=new THREE.PerspectiveCamera(80,1,.1,120);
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
const spillData=new Uint8Array(W*H*4),spill=new THREE.DataTexture(spillData,W,H);
const shared={
 spill:{value:spill},foes:{value:[0,1,2].map(()=>new THREE.Vector3())},aura:{value:0},
 clock:{value:0},high:{value:1},thick:{value:0},mist:{value:new THREE.Vector2(10,36)}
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
 for(const n of paths)if(cost[n]<reachTiles)spillData[n*4+channel]=255*Math.pow(1-cost[n]/reachTiles,1.15)
}
function castAura(r,t){
 const on=r&&setting('aura');shared.aura.value=on?1:0;
 if(!on)return;
 for(let i=0;i<spillData.length;i+=4)spillData[i]=spillData[i+1]=spillData[i+2]=0;
 r.foes.forEach((e,i)=>{
  flood(e,i);
  // A torch flicker, kept small so it does not distract.
  shared.foes.value[i].set(e.x,.92+.08*Math.sin(t*9+i*2)*Math.sin(t*5.3+i),e.y)
 });
 spill.needsUpdate=true
}

// All solid things share this shader patch: guardian light, wall shading and rolling fog.
// kind: 'tile' for the maze, 'sky' for things outside the station, '' for the rest.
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
uniform sampler2D spill;uniform vec3 foes[3];uniform float aura,clock,high,thick;uniform vec2 mist;`;
const pieceLight=`
float open=1.;vec3 reach=vec3(0.);
#ifdef TILE
vec2 q=vW.xz+vN.xz*.5;
#else
vec2 q=vW.xz;
#endif
{vec2 b=floor(q),f=q-b;float sum=0.;
for(int i=0;i<4;i++){
 vec2 o=vec2(float(i&1),float(i>>1)),k=mix(1.-f,f,o);ivec2 c=ivec2(b+o);
 if(c.x<0||c.y<0||c.x>${W-1}||c.y>${H-1})continue;
 vec4 s=texelFetch(spill,c,0);float g=k.x*k.y*s.a;reach+=s.rgb*g;sum+=g;
}
reach/=max(sum,.001);open=sum;}
float heat=0.,core=0.;
if(aura>0.)for(int i=0;i<3;i++){
 float r=i==0?reach.x:i==1?reach.y:reach.z;if(r<.004)continue;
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
// Dark corners where floors and walls meet.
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
float f=smoothstep(mist.x,mist.y,vFogDepth+puff*thick*1.5);
f=max(f,thick*.3*(.55+.45*puff)*smoothstep(1.3,0.,vW.y)*smoothstep(1.5,5.,vFogDepth));
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,f);
// Red light glows through the fog.
gl_FragColor.rgb+=vec3(.75,.03,.03)*min(heat,1.2)*f*.6;
#endif`;
function lit(options={},kind=''){
 const m=new THREE.MeshLambertMaterial(options);
 if(kind)m.defines={[kind.toUpperCase()]:''};
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,shared);
  s.vertexShader=s.vertexShader.replace('#include <common>',vertexTop).replace('#include <fog_vertex>',vertexEnd);
  // Each tile picks one of four panels from the texture.
  if(kind==='tile'&&options.map)s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
vec2 cell=floor(fract(sin(vec2(dot(instanceMatrix[3].xz,vec2(12.9,78.2)),dot(instanceMatrix[3].xz,vec2(39.3,11.1))))*437.5)*2.);
vMapUv=(uv*.98+.01+cell)*.5;
#ifdef USE_EMISSIVEMAP
vEmissiveMapUv=vMapUv;
#endif`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',pieceTop).replace('#include <opaque_fragment>',pieceLight).replace('#include <fog_fragment>',pieceFog)
 };
 m.customProgramCacheKey=()=>kind+!!options.map;
 return m
}
// Additive light: halos, beams and rings. It fades only partly in fog.
function light(Type,options){
 const m=new Type({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,...options});
 m.onBeforeCompile=s=>{
  s.uniforms.mist=shared.mist;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vFar;').replace('#include <fog_vertex>','vFar=-mvPosition.z;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFar;uniform vec2 mist;')
   .replace('#include <opaque_fragment>','diffuseColor.a*=1.-.5*smoothstep(mist.x,mist.y,vFar);\n#include <opaque_fragment>')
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

// Voxel models. Parts are baked into one mesh with a colour and a glow value per corner.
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

// Panel textures: four 32 pixel variants on one canvas, painted again for each theme.
const sheet=()=>{
 const c=document.createElement('canvas');c.width=c.height=64;const t=new THREE.CanvasTexture(c);
 t.magFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t
};
const wallMap=sheet(),wallGlow=sheet(),capMap=sheet(),floorMap=sheet(),floorGlow=sheet();
const wallMat=lit({map:wallMap,emissiveMap:wallGlow,emissive:'#ffffff'},'tile'),capMat=lit({map:capMap},'tile'),floorMat=lit({map:floorMap,emissiveMap:floorGlow,emissive:'#ffffff'},'tile');
const trimMat=lit({color:'#000000',emissive:'#ffffff'});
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
// A raised plate with lit and shaded edges and four rivets.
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

// The maze meshes are made once and filled again for every round, so nothing piles up.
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
  // Light strips follow every edge that faces a corridor.
  dirs.forEach(([dx,dy])=>{
   if(x+dx<0||y+dy<0||x+dx>=W||y+dy>=H||!paths.has(id(x+dx,y+dy)))return;
   put(trimMesh,x+dx*.5,top+.01,y+dy*.5,dx?.035:1,.035,dy?.035:1);
   if((x*5+y*11+dx)%9===0)put(trimMesh,x+dx*.52,.62,y+dy*.52,dx?.06:.12,.26,dy?.06:.12)
  })
 }
 for(const m of [floorMesh,wallMesh,capMesh,trimMesh])m.instanceMatrix.needsUpdate=true;
 spill.needsUpdate=true
}
// Launch pads: the gold one fires at the start, the teal one throws crystals.
const pads=[[0,'#ffcc45'],[24,'#4dffe3']].map(([x,c])=>mesh(maze,bake([
 [geo,.8,.3,.8,x,1.6,16,'#3a3d4e'],[geo,.6,.3,.6,x,1.85,16,'#565b70'],[geo,.84,.06,.84,x,1.72,16,c,.8],[geo,.32,.32,.32,x,2.1,16,c,1.6],
 [geo,.1,.5,.1,x-.3,2.05,16-.3,'#8b90a8'],[geo,.1,.5,.1,x+.3,2.05,16-.3,'#8b90a8']
])));

// The cat in a space suit and bubble helmet.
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
  [ball,.1,.18,.18,s*.33,.77,0,type===3?trim:nose,.4],
  [B,.11,.24,.15,s*.27,.4,0,suit,e],[B,.13,.07,.17,s*.27,.36,0,trim,.4],[B,.12,.09,.16,s*.27,.25,.01,shade,e]);
 mesh(body,bake(parts),material);
 const legGeo=bake([[B,.15,.16,.17,0,.13,0,suit,e],[B,.17,.09,.23,0,.045,.02,shade,e],[B,.17,.03,.23,0,.1,.02,trim,.5]]);
 const legs=[-.11,.11].map(x=>{const m=mesh(body,legGeo,material);m.position.x=x;return m});
 const tail=mesh(body,bake([[B,.08,.08,.24,0,.02,-.12,fur,.35],[B,.08,.2,.08,0,.1,-.24,fur,.35],[B,.09,.07,.09,0,.22,-.24,'#ffffff',.3]]),material);tail.position.set(0,.24,-.28);
 const glass=mesh(body,ball,new THREE.MeshPhongMaterial({color:'#9fc8ff',specular:'#ffffff',shininess:90,transparent:true,opacity:.2,depthWrite:false}),false);
 glass.scale.set(.68,.64,.64);glass.position.y=.81;
 return {g,body,tail,legs,material,glass}
}
// 4: Meteor Core, 5: Alien Bug, 6: Alien Octo. Each one carries a red torch.
function guardian(i){
 const g=new THREE.Group(),body=new THREE.Group(),color=['#ff8a3d','#5b7bff','#e45cf0'][i],u=.078,parts=[];g.add(body);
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
 }else{
  grow(blob(4.4,4.4,4.2,(x,y,z)=>y>1?['#3b3fb8',.5]:[(x+z+8)%4?'#d955e6':'#b93fd0',.42]),.62);
  box(.34,.34,.05,0,.6,.35,'#ffffff',.8);box(.15,.22,.05,.02,.59,.385,'#140a30',0);box(.06,.06,.02,.05,.66,.415,'#ffffff',1.6);
  for(const x of [-.27,-.09,.09,.27])for(const z of [-.18,.14]){box(.1,.3,.1,x,.2,z,'#b93fd0',.4,0,0,x*1.2);box(.12,.08,.12,x*1.3,.05,z*1.2,color,.6)}
 }
 // Torch: a dark handle with a red flame.
 box(.07,.42,.07,.52,.5,.2,'#2b2233',.1);box(.13,.07,.13,.52,.72,.2,'#6b5a70',.2);box(.15,.16,.15,.52,.83,.2,'#ff1a0a',2.4);box(.08,.14,.08,.52,.95,.2,'#ff7a4a',2.6);
 const geometry=bake(parts);for(const p of parts)if(p[0]!==geo)p[0].dispose();
 mesh(body,geometry);
 const ring=mesh(g,new THREE.RingGeometry(.44,.54,20),light(THREE.MeshBasicMaterial,{color,opacity:.8,side:THREE.DoubleSide}),false);
 ring.rotation.x=-Math.PI/2;ring.position.y=.035;
 const halo=new THREE.Sprite(light(THREE.SpriteMaterial,{map:softDot,color:'#ff1408',opacity:.6}));halo.position.y=.6;halo.scale.setScalar(2.9);g.add(halo);
 return {g,body,ring,halo}
}
// The nine crystals: the pixel art of the 2D game, cut from voxels.
function gemModel([,shape,l,m,d]){
 const art=shapes[shape],colors={o:['#26102a',.1],w:['#ffffff',.9],l:[l,.7],m:[m,.65],d:[d,.6]},cells=[];
 art.forEach((row,j)=>[...row].forEach((s,i)=>{
  if(!colors[s])return;
  for(const z of s==='o'?[0]:[-1,0,1])cells.push([i-(row.length-1)/2,(art.length-1)/2-j,z,...colors[s]])
 }));
 return voxels(cells,.052)
}
const gemModels=crystals.map(gemModel);
const flatRing=new THREE.RingGeometry(.3,.38,24);
// A floating thing with a halo, a beam above it and a ring on the floor.
function pickup(geometry,beamWidth,beamHeight){
 const g=new THREE.Group(),m=mesh(g,geometry);scene.add(g);g.visible=false;
 const glare=new THREE.Sprite(light(THREE.SpriteMaterial,{map:softDot,opacity:.55}));glare.scale.setScalar(1.7);
 // The beam shows over the walls.
 const beam=new THREE.Sprite(light(THREE.SpriteMaterial,{map:softBeam,opacity:.6}));beam.center.set(.5,0);beam.scale.set(beamWidth,beamHeight,1);
 const base=mesh(g,flatRing,light(THREE.MeshBasicMaterial,{opacity:.8,side:THREE.DoubleSide}),false);base.rotation.x=-Math.PI/2;
 g.add(glare,beam);return {g,m,glare,beam,base,mats:[glare.material,beam.material,base.material]}
}
const gems=Array.from({length:4},()=>pickup(gemModels[0],.75,5));

// The one shield of the round: an icy emblem inside a bubble.
const shieldArt=['wwwwwwwww','wbbbibbbw','wbbbibbbw','wbiiiiibw','wbbbibbbw','wbbbibbbw','.wbbibbw.','..wbbbw..','...wbw...','....w....'];
const shieldGeo=voxels(shieldArt.flatMap((row,j)=>[...row].flatMap((s,i)=>s==='.'?[]:
 (s==='b'?[0]:[-1,0,1]).map(z=>[i-4,4.5-j,z,{w:'#f2fbff',b:'#4aa8ff',i:'#ffffff'}[s],{w:.8,b:.55,i:1.1}[s]]))),.066);
const bubble=opacity=>new THREE.ShaderMaterial({
 transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{power:{value:opacity},clock:shared.clock,mist:shared.mist},
 vertexShader:'varying vec3 n,e,p;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=-m.xyz;p=position;gl_Position=projectionMatrix*m;}',
 fragmentShader:`varying vec3 n,e,p;uniform float power,clock;uniform vec2 mist;
void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(e))),2.2);vec3 c=fract(p*7.);
float grid=step(.88,max(c.x,max(c.y,c.z))),wave=smoothstep(.12,0.,abs(fract(p.y*.9-clock*.5)-.5));
gl_FragColor=vec4(vec3(.62,.87,1.),power*(rim*1.1+.05+grid*.1+wave*.12)*(1.-.4*smoothstep(mist.x,mist.y,length(e))));}`});
const shieldItem=pickup(shieldGeo,1.7,6.5);
for(const m of shieldItem.mats)m.color.set('#bfe8ff');
const shieldShell=mesh(shieldItem.g,ball,bubble(.8),false);shieldShell.scale.setScalar(1.05);
const ward=mesh(scene,ball,bubble(.7),false);ward.visible=false;
let held=false,wardBreak=0;
function drawShield(r,t,dt){
 const p=r.p,on=r.shield!=null,s=shieldItem;s.g.visible=on;
 if(on){
  const [x,y]=point(r.shield),up=.75+Math.sin(t*2.2)*.08;
  s.g.position.set(x,up,y);s.m.rotation.y=Math.sin(t*1.4)*.9+yaw+Math.PI;s.base.position.y=.05-up;s.base.scale.setScalar(1.25+.12*Math.sin(t*3));s.beam.position.y=.3
 }
 if(held&&!p.shield&&p.safe>0){wardBreak=1;if(!(r.blast?.life>.3))shatter(r,p.x,p.y,'#c9efff')}
 held=!!p.shield;if(state!=='PAUSED')wardBreak=Math.max(0,wardBreak-dt*2.6);
 ward.visible=held||wardBreak>0;
 if(ward.visible){
  ward.position.set(p.x,.62,p.y);ward.scale.setScalar(held?1.36+.03*Math.sin(t*4):1.36+(1-wardBreak)*1.3);
  ward.material.uniforms.power.value=held?.7:wardBreak*2
 }
}

const actors=new THREE.Group();scene.add(actors);
const heroModels={},foes=[0,1,2].map(i=>{const f=guardian(i);actors.add(f.g);return f});
let hero,shown;
function newActors(r){
 for(const k in heroModels)heroModels[k].g.visible=false;
 hero=heroModels[r.p.type]??=runner(r.p.type);actors.add(hero.g);hero.g.visible=true;
 hero.g.rotation.y=face(r.p.d);held=false;wardBreak=0
}
// Soft shadows under everything that stands on the floor.
const shade=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:softDot,color:'#000000',transparent:true,opacity:.75,depthWrite:false,fog:false}),4);
shade.frustumCulled=false;shade.renderOrder=-1;scene.add(shade);
// Sparks and shards: one draw call each.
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

// Size, field of view and quality. A paused game is drawn once more when any of them changes.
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
// Crystal shatter: shards fly out in depth, with a flash and a ring.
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
const ease=(from,to,k)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*k;
let yaw=0,last=0;
const eye=new THREE.Vector3(),look=new THREE.Vector3(),proj=new THREE.Vector3();

function placeGem(slot,x,height,z,k,t){
 slot.g.visible=true;slot.g.position.set(x,height,z);slot.m.geometry=gemModels[k];
 // Swing instead of a full spin, so the pixel art always faces the player.
 slot.m.rotation.y=yaw+Math.PI+Math.sin(t*1.8+x)*.75;
 slot.base.position.y=.045-height;slot.m.scale.setScalar(1.3);slot.beam.position.y=.3; // the beam starts above the crystal
 for(const m of slot.mats)m.color.set(crystals[k][3])
}
function drawRound(r,t,dt){
 const p=r.p,moving=state==='PLAYING'&&p.moving;
 hero.g.position.set(p.x,0,p.y);hero.g.rotation.y=ease(hero.g.rotation.y,face(p.d),1-Math.exp(-dt*18));
 hero.body.position.y=moving?Math.abs(Math.sin(t*14))*.07:0;hero.body.rotation.x=moving?.1:0;
 hero.legs.forEach((l,i)=>{const s=moving?Math.sin(t*14+i*Math.PI):0;l.position.z=s*.12;l.position.y=Math.max(0,-s)*.04});
 hero.tail.rotation.y=Math.sin(t*(moving?12:3))*.35;
 // Shadow's phase makes the runner see-through; a broken shield makes the runner blink.
 const phased=p.type===3&&p.active>0,m=hero.material;
 if(m.transparent!==phased){m.transparent=phased;m.needsUpdate=true}
 m.opacity=phased?.4:1;
 hero.g.visible=!(p.safe>0&&state==='PLAYING'&&Math.sin(r.time*32)<-.1);
 hero.g.scale.setScalar(state==='LOST'?Math.max(.01,1-r.end*1.6):1+p.flash*.8);
 shade.count=0;put(shade,p.x,.02,p.y,1.05,1,1.05);
 const aura=setting('aura');
 r.foes.forEach((e,i)=>{
  const f=foes[i],pulse=Math.sin(t*9+i*2)*Math.sin(t*5.3+i);
  f.g.position.set(e.x,0,e.y);f.body.position.y=Math.sin(t*6+i)*.05+.03;
  f.body.rotation.y=ease(f.body.rotation.y,face(e.d),1-Math.exp(-dt*14));f.ring.visible=!!e.chase;
  f.halo.visible=aura;f.halo.material.opacity=.55+.08*pulse;put(shade,e.x,.02,e.y,1,1,1)
 });
 shade.instanceMatrix.needsUpdate=true;
 for(const s of gems)s.g.visible=false;
 let n=0;
 for(const g of r.gems){const [x,y]=point(g),s=gems[n++];placeGem(s,x,.7+Math.sin(t*3+x)*.09,y,[...r.used].indexOf(g),t);s.beam.visible=s.base.visible=true}
 for(const f of r.flights){
  const [x,y]=point(f.n),v=Math.min(1,f.age/.72),s=gems[n++];
  placeGem(s,24+(x-24)*v,2.1+(.65-2.1)*v+Math.sin(Math.PI*v)*3,16+(y-16)*v,[...r.used].indexOf(f.n),t);s.beam.visible=s.base.visible=false
 }
 drawShield(r,t,dt)
}
function chase(r,dt){
 const p=r.p;yaw=ease(yaw,face(p.d),1-Math.exp(-dt*9));
 const fx_=Math.sin(yaw),fz=Math.cos(yaw);
 eye.set(p.x-fx_*2.5,3.45,p.y-fz*2.5);look.set(p.x+fx_*2.3,.75,p.y+fz*2.3);
 if(r.ready>0){
  const k=Math.pow(Math.min(1,r.ready/2.4),2);
  eye.lerp(proj.set(12,17,23),k);look.lerp(proj.set(12,0,8),k)
 }
 camera.position.copy(eye);
 if(setting('shake')&&state!=='PAUSED'){
  const shake=r.shake*.3;
  camera.position.x+=Math.sin(r.time*47+r.end*90)*shake;camera.position.y+=Math.cos(r.time*61+r.end*70)*shake
 }
 camera.lookAt(look);
}
// Each crystal thickens the fog. The ninth one clears it.
let thick=0;
function fogUp(r,playing,dt,snap){
 const want=!r||!playing||!setting('fog')||r.taken>=9?0:r.taken/8;
 thick=snap?want:thick+(want-thick)*(1-Math.exp(-dt*(want<thick?3.5:1.4)));
 // From far away (menu and countdown) the whole station must stay visible.
 const back=playing&&r?Math.min(1,r.ready/2.4)*40:40;
 const near=10-7.4*thick+back,far=1/((1-thick)/38+thick/12)+back;
 shared.mist.value.set(near,far);shared.thick.value=thick;
 scene.fog.near=near;scene.fog.far=far;scene.fog.color.copy(fogClear).lerp(fogDense,thick);scene.background.copy(scene.fog.color)
}
function menuArt(t){
 if(state==='MENU'){
  const c=$('.mascot')?.getContext('2d');if(!c)return;c.clearRect(0,0,300,160);sprite(c,0,169,82,120,t,0,true)
 }else document.querySelectorAll('.card canvas').forEach((c,i)=>{
  i=roster[i];
  const k=c.getContext('2d');k.clearRect(0,0,200,200);sprite(k,i,109,95,148,t)
 })
}

const alarm=document.createElement('div');
alarm.style.cssText='position:fixed;inset:0;pointer-events:none;opacity:0;box-shadow:inset 0 0 14vmin 3vmin #ff1744';
document.body.append(alarm);
function alarmGlow(t){
 const d=state==='PLAYING'&&round?round.danger||0:0;
 alarm.style.opacity=d*(.6+.4*Math.sin(t*(6+10*d)))
}
const stepGap=Math.PI/14; // one thud per stride of the 3D legs
function render(t){
 alarmGlow(t);
 const dt=Math.min(.1,Math.max(0,t-last));last=t;
 const playing=document.body.classList.contains('playing'),r=round;let snap=false;
 if(!r&&!paths.size)carve();
 document.body.dataset.runner=themeIndex();
 if(r&&shown!==r){shown=r;buildMaze();newActors(r);yaw=face(r.p.d);snap=true}
 else if(!built||painted!==themeIndex())buildMaze();
 const paused=state==='PAUSED',clock=paused?r.time:t;
 actors.visible=shade.visible=!!r;
 if(!r){shown=null;for(const s of gems)s.g.visible=false;shieldItem.g.visible=ward.visible=halo.visible=false;bits.count=shards.count=0;flash.intensity=0}
 if(!playing){
  menuArt(t);
  const a=Math.sin(t*.1)*.5;camera.position.set(12+Math.sin(a)*21,8.5,8+Math.cos(a)*19);camera.lookAt(12,3.2,8);
  yaw=a+Math.PI
 }else{
  drawMap(r,t);satchel(r);hud(r);
  const count=state==='READY_COUNTDOWN',from=typeof panicAt==='function'?panicAt(r.level):45,panic=r.time>=from&&r.time<from+2;
  const banner=$('#banner');banner.textContent=count?Math.ceil(r.ready):panic?'PANIC MODE':'';banner.style.color=panic?'#ff4186':'#fff';
  // The clock stops when a round ends, so count the time after it too.
  $('#pop').textContent=r.time+r.end-r.last<.8?'+'+r.combo*100+(r.combo>1?' ×'+r.combo:''):''
 }
 // A paused picture stays on screen; draw it again only after a resize or a setting change.
 if(paused&&!dirty)return;
 if(r){
  if(playing){chase(r,dt);lamp.position.set(r.p.x,2,r.p.y)}
  drawRound(r,clock,dt);drawShatter(r)
 }
 lamp.intensity=playing?3:0;shared.clock.value=clock;
 castAura(r,clock);fogUp(r,playing,dt,snap||paused);
 trimMat.emissiveIntensity=.75+.08*Math.sin(clock*2);
 // A pad right in front of the camera would hide the runner.
 pads.forEach((m,i)=>m.visible=Math.hypot(camera.position.x-i*24,camera.position.z-16)>3.4);
 camera.updateMatrixWorld();
 for(const s of scenery)s.frame?.(clock,paused?0:dt,r,thick);
 renderer.render(scene,camera);dirty=false
}
