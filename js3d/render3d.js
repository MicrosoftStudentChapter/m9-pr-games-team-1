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
const sun=new THREE.DirectionalLight('#fff0d6',2.6);scene.add(sun,sun.target);
// The maps come in three sizes, cols x rows in js/maze.js. The sun and its shadows cover a map of c by r tiles
function fitSun(c,r){
 const x=(c-25)/2,y=(r-17)/2,wide=17+x*.7+y*.8,tall=14+x*.68+y*.6;
 sun.position.set(4+x,17,1+y);sun.target.position.set(12+x,0,8+y);
 Object.assign(sun.shadow.camera,{left:-wide,right:wide,top:tall,bottom:-tall,near:1,far:34+(x+y)*.4});sun.shadow.camera.updateProjectionMatrix()
}
fitSun(cols,rows);
sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;
const lamp=new THREE.PointLight('#ffb347',3,7);scene.add(lamp);
const flash=new THREE.PointLight('#ffffff',0,7);scene.add(flash);
// js3d/world.js adds {paint(theme),frame(t,dt,round,thick)} objects here.
const scenery=[];

// Red light of the guardians. Every open tile stores how much light of guardian 1, 2 and 3
// reaches it along the corridors (red, green, blue) and alpha marks open tiles.
// Guardians 4 to 7 are in a second maze below the first, 8 to 11 in a third one and so on. Only as many are read as there are guardians for.
const mostFoes=mostGuards,spillMore=Math.ceil((mostFoes-3)/4),spillData=new Uint8Array(W*H*4*(1+spillMore)),spill=new THREE.DataTexture(spillData,W,H*(1+spillMore));
// where the light of guardian i on tile n is kept
const spillAt=(n,i)=>i<3?n*4+i:(n+W*H*(1+(i-3>>2)))*4+(i-3&3);
const shared={
 spill:{value:spill},foes:{value:Array.from({length:mostFoes},()=>new THREE.Vector3())},foeCount:{value:0},aura:{value:0},
 lampOn:{value:.8},day:{value:0},shade:{value:new THREE.Color()},clock:{value:0},high:{value:1},thick:{value:0},mist:{value:new THREE.Vector2(10,36)},focus:{value:new THREE.Vector2(12,8)},peek:{value:0},
 // the waves of light of js3d/satisfy.js: x, y, radius, strength. waveOn: 0 none, 1 light only, 2 the walls rise a little too
 wave:{value:[new THREE.Vector4(),new THREE.Vector4()]},waveTint:{value:[new THREE.Color(),new THREE.Color()]},waveOn:{value:0},
 // the lit floor of js3d/floor.js. litMap: time of the first and the last visit per tile, -1 = never. litOn: 1 on, 2 calm
 litMap:{value:new THREE.DataTexture(new Float32Array(W*H*4).fill(-1),W,H,THREE.RGBAFormat,THREE.FloatType)},litTone:{value:new THREE.Color()},litWave:{value:new THREE.Vector4()},litNow:{value:0},litOn:{value:0}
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
 // every tile the light got to is in the queue
 for(let i=0;i<tail;i++){const n=queue[i];if(cost[n]<reachTiles)spillData[spillAt(n,channel)]=255*Math.pow(1-cost[n]/reachTiles,1.15)}
}
function castAura(r,t){
 const on=r&&setting('aura');shared.aura.value=on?1:0;
 if(!on)return;
 for(let i=0;i<W*H*4;i+=4)spillData[i]=spillData[i+1]=spillData[i+2]=0;
 spillData.fill(0,W*H*4);shared.foeCount.value=Math.min(mostFoes,r.foes.length);
 r.foes.forEach((e,i)=>{
  if(i>=mostFoes)return;
  flood(e,i);
  // torch flicker
  shared.foes.value[i].set(e.x,.92+.08*Math.sin(t*9+i*2)*Math.sin(t*5.3+i),e.y)
 });
 spill.needsUpdate=true
}

// shared shader patch: red light, wall shading, fog
// kind: 'tile' for the maze, 'sky' for things outside the station, 'clear' for pickups (little fog), 'cut' for the wall strips, '' for the rest.
const vertexTop=`#include <common>
uniform vec4 wave[2];uniform float waveOn;
varying vec3 vW,vN;varying float vEmit;attribute float emit;
#ifdef TILE
attribute vec3 ink,strip;attribute float cell;varying vec3 vInk,vStrip;
#endif`;
const vertexLift=`#include <begin_vertex>
#if defined(USE_INSTANCING)&&(defined(TILE)||defined(STRIP))
if(waveOn>1.){vec4 m=instanceMatrix*vec4(transformed,1.);if(m.y>.5)for(int i=0;i<2;i++){float d=(distance(instanceMatrix[3].xz,wave[i].xy)-wave[i].z)*1.1;transformed.y+=.11*wave[i].w*exp(-d*d)/length(instanceMatrix[1].xyz);}}
#endif`;
const vertexEnd=`#include <fog_vertex>
{vec4 a=vec4(transformed,1.);vec3 b=objectNormal;
#ifdef USE_INSTANCING
a=instanceMatrix*a;b=mat3(instanceMatrix)*b;
#endif
vW=(modelMatrix*a).xyz;vN=normalize(mat3(modelMatrix)*b);vEmit=emit;}`;
const pieceTop=`#include <common>
varying vec3 vW,vN;varying float vEmit;
uniform sampler2D spill;uniform vec3 foes[${mostFoes}];uniform int foeCount;uniform vec3 shade;uniform float aura,clock,high,thick,lampOn,day;uniform vec2 mist,focus;uniform float peek;uniform vec4 wave[2];uniform vec3 waveTint[2];uniform float waveOn;
#ifdef TILE
uniform sampler2D mask;varying vec3 vInk,vStrip;
uniform highp sampler2D litMap;uniform vec3 litTone;uniform vec4 litWave;uniform float litNow,litOn;
vec2 litAt(ivec2 c){return c.x<0||c.y<0||c.x>${W-1}||c.y>${H-1}?vec2(-1.):texelFetch(litMap,c,0).rg;}
// how much a neighbour belongs to the lit way
float litJoin(ivec2 c){float a=litAt(c).r;return a<0.?0.:smoothstep(0.,.3,litNow-a);}
#endif`;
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
float open=1.;vec3 reach=vec3(0.);vec4 more[${spillMore}];int rest=foeCount/4; // (foeCount-3) in fours, rounded up
for(int j=0;j<${spillMore};j++)more[j]=vec4(0.);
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
 for(int j=0;j<rest;j++)more[j]+=texelFetch(spill,c+ivec2(0,${H}*(j+1)),0)*g;
}
reach/=max(sum,.001);for(int j=0;j<rest;j++)more[j]/=max(sum,.001);open=sum;}
float heat=0.,core=0.;
if(aura>0.)for(int i=0;i<foeCount;i++){
 float r=i<3?reach[i]:more[(i-3)/4][(i-3)%4];if(r<.004)continue;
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
if(vN.y>.5&&vW.y<.3)outgoingLight*=mix(mix(vec3(.42),mix(shade,vec3(1.),.5),day),vec3(1.),smoothstep(.45,.95,open));
else if(vN.y<.5)outgoingLight*=mix(mix(vec3(.45),mix(shade,vec3(1.),.2),day),vec3(1.),smoothstep(0.,.75,vW.y));
else outgoingLight=mix(vec3(dot(outgoingLight,vec3(.3,.5,.2))),outgoingLight,mix(.85,1.15,day))*mix(.42,.72,day); // wall tops stay calm so the corridors stand out
// the floor keeps the colour of the runner where it has been, in 1/16 tile pixels
if(litOn>0.&&vN.y>.5&&vW.y<.3){
 ivec2 c=ivec2(floor(vW.xz+.5));vec2 at=litAt(c);
 if(at.r>=0.){
  vec2 e=(floor((vW.xz+.5-vec2(c))*16.)+.5)/16.-.5,a=abs(e);ivec2 s=ivec2(sign(e));
  float age=litNow-at.r,near=max(a.x,a.y);
  float on=litOn>1.?smoothstep(0.,.5,age):1.-smoothstep(-.1,.02,mix(near,length(e),.6)-.2-age*4.5);
  float fresh=litOn>1.?0.:max(1.-smoothstep(.15,1.2,age),.45*(1.-smoothstep(0.,1.,litNow-at.g))*smoothstep(0.,.12,litNow-at.g));
  float jx=litJoin(c+ivec2(s.x,0)),jy=litJoin(c+ivec2(0,s.y)),jd=litJoin(c+s);
  // line towards walls and dark tiles, closed at the inner corners
  vec2 rim=step(vec2(.4375),a),soft=step(vec2(.375),a);
  float line=max(max(rim.x*(1.-jx),rim.y*(1.-jy)),rim.x*rim.y*(1.-jd)),glowing=max(max(soft.x*(1.-jx),soft.y*(1.-jy)),soft.x*soft.y*(1.-jd));
  line=(line*.7+glowing*.3)*smoothstep(.2,.8,age);
  float d=distance(vec2(c)+e,litWave.xy)-litWave.z,win=litWave.w*(.45*smoothstep(.5,-1.5,d)+.55*exp(-d*d*.35));
  on*=1.-.8*min(heat*1.6,1.); // red light always wins
  float power=1.+2.3*fresh+1.2*win+1.5*line,lum=dot(outgoingLight,vec3(.3,.55,.15));
  vec3 dark=outgoingLight*mix(vec3(1.),litTone,.55)+litTone*(.06+.6*lum)*power;
  vec3 bright=mix(outgoingLight*mix(vec3(1.),litTone,min(.5+.12*power,.95)),litTone*(.25+.75*lum),min(.1+.13*power,.7));
  outgoingLight=mix(outgoingLight,mix(dark,bright,day),on);
 }
}
// a bright arena: more light, and red light takes the other colours away instead of fading on the light floor
outgoingLight*=mix(vec3(1.),vec3(1.,.15,.15),min(heat,1.)*day);
#endif
#ifdef STRIP
outgoingLight=diffuseColor.rgb*mix(vec3(1.),diffuseColor.rgb,.5)*mix(.3+lampOn,.7+.4*lampOn,day); // without the light it is still a thin line
#endif
outgoingLight+=diffuseColor.rgb*vEmit;
#if defined(TILE)||defined(CUT)
// a wave of light runs by: clear front, soft tail
if(waveOn>0.)for(int i=0;i<2;i++)if(wave[i].w>0.){float d=distance((floor(vW.xz*12.)+.5)/12.,wave[i].xy)-wave[i].z;outgoingLight=mix(outgoingLight,waveTint[i]*1.15+.5*step(abs(d),.16),wave[i].w*exp(-d*d*(d>0.?30.:.7)));}
#endif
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
gl_FragColor.rgb+=vec3(.75,.03,.03)*min(heat,1.2)*f*.6*(1.-day);
gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.9,.16,.14),min(heat,1.)*f*.7*day);
#endif`;
function lit(options={},kind=''){
 const m=new THREE.MeshLambertMaterial(options);
 if(kind)m.defines={[kind.toUpperCase()]:''};
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,shared);
  s.vertexShader=s.vertexShader.replace('#include <common>',vertexTop).replace('#include <begin_vertex>',vertexLift).replace('#include <fog_vertex>',vertexEnd);
  if(kind==='tile'){
   // cell is the drawing on the sheet. mask: red = second colour, green = colour of the light, blue = shines
   s.uniforms.mask={value:tileMask};
   s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
vMapUv=(uv*.99+.005+vec2(mod(cell,4.),7.-floor(cell/4.)))*vec2(.25,.125);vInk=ink;vStrip=strip;`);
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`vec4 mark=texture2D(mask,vMapUv);
diffuseColor.rgb*=1.6*mix(vColor,vInk,mark.r);diffuseColor.rgb=mix(diffuseColor.rgb,vStrip*.4,mark.g);`)
    .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=vStrip*mark.b*lampOn*1.3;')
  }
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

// The maze is drawn from one sheet of 23 drawings, 64 pixels each, in grey. The colours come with every tile, see layMaze.
// 0-5 walls: plate, vent, light bar, pipes, slanted stripe, inset. 6-9 wall tops: plate, two plates, grate, hatch.
// 10-15 floors: plate, four plates, grate, crossing, lane left-right, lane up-down.
// 16-22 the quiet ones of the calm arenas: wall, wall with a lamp, top, floor, lane left-right, lane up-down, crossing.
const sheet=color=>{
 const c=document.createElement('canvas');c.width=256;c.height=512;const t=new THREE.CanvasTexture(c);
 t.magFilter=THREE.NearestFilter;t.anisotropy=renderer.capabilities.getMaxAnisotropy();if(color)t.colorSpace=THREE.SRGBColorSpace;return t
};
const tileMap=sheet(true),tileMask=sheet(false);
{
 const g=tileMap.image.getContext('2d'),l=tileMask.image.getContext('2d'),hi='#ffffff66',lo='#0000006a',seam='#000000b0';
 g.fillStyle='#cfcfcf';g.fillRect(0,0,256,512);l.fillStyle='#000';l.fillRect(0,0,256,512);
 const draw=(k,f)=>{
  const ox=k%4*64,oy=(k>>2)*64,on=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(ox+x,oy+y,w,h)};
  const b=(...a)=>on(g,...a),m=(...a)=>on(l,...a);
  // fine grain, always the same
  if(k<16)for(let i=0;i<34;i++){const v=n=>{const q=Math.sin(k*91.7+i*12.9+n*78.2)*437.58;return q-Math.floor(q)};b(v(1)*60|0,v(2)*62|0,2+v(3)*4|0,1,v(4)<.5?'#ffffff1c':'#00000018')}
  // bevelled plate: light from the top left, soft shade inside, screws in the corners
  const plate=(x,y,w,h,screws)=>{
   b(x,y,w,2,hi);b(x,y,2,h,hi);b(x,y+h-2,w,2,lo);b(x+w-2,y,2,h,lo);b(x+2,y+h-4,w-4,2,'#00000022');b(x+2,y+2,w-4,1,'#ffffff30');
   if(screws)for(const i of [x+5,x+w-8])for(const j of [y+5,y+h-8]){b(i-1,j-1,5,5,'#00000040');b(i,j,3,3,'#ffffffa0');b(i+1,j+1,2,2,'#00000060')}
  };
  const hole=(x,y,w,h,dark='#00000090')=>{b(x,y,w,h,dark);b(x,y,w,2,seam);b(x,y+h-1,w,1,hi)};
  f({b,m,plate,hole})
 };
 const wall=(k,f)=>draw(k,q=>{
  const {b,m}=q;q.b(0,0,64,2,seam);f(q);b(0,0,1,64,seam);b(63,0,1,64,'#00000050');
  b(0,54,64,10,'#00000070');b(0,54,64,2,seam);b(0,56,64,1,hi);for(let x=6;x<64;x+=13)b(x,59,7,2,'#00000060') // foot
 });
 wall(0,({b,m,plate})=>{plate(1,2,62,52,true);m(3,34,58,8,'#f00');b(3,33,58,1,seam);b(3,42,58,1,hi);b(14,12,36,2,lo);b(14,14,36,1,hi);b(14,19,22,2,lo);b(14,21,22,1,hi)});
 wall(1,({b,m,plate,hole})=>{plate(1,2,62,52,true);m(9,11,46,34,'#f00');hole(12,14,40,28);for(let y=17;y<41;y+=6){b(13,y,38,3,'#a8a8a8');b(13,y,38,1,'#ffffff');b(13,y+3,38,1,seam)}});
 wall(2,({b,m,plate})=>{plate(1,2,30,52);plate(32,2,31,52);b(8,18,48,16,'#1c1c1c');b(8,34,48,1,hi);m(12,22,40,8,'#0f0');m(12,22,40,8,'#0ff');m(13,23,38,2,'#0ff');b(30,22,4,8,'#1c1c1c');m(30,22,4,8,'#000');m(6,42,52,3,'#f00')});
 wall(3,({b,m,plate})=>{plate(1,2,62,52);for(const y of [9,20]){b(1,y,62,7,'#e8e8e8');b(1,y,62,2,'#ffffff');b(1,y+5,62,2,lo);b(1,y+7,62,2,seam);m(1,y,62,7,'#f00')}for(const x of [12,46]){b(x,6,6,25,'#8c8c8c');b(x,6,1,25,hi);b(x+5,6,1,25,lo);m(x,6,6,25,'#000')}b(24,36,16,12,'#1c1c1c');m(27,39,10,6,'#0f8')});
 wall(4,({b,m,plate})=>{plate(1,2,62,52);b(5,14,54,24,seam);for(let y=0;y<20;y++)for(let x=-24;x<54;x+=20){const a=Math.max(7,7+x+y),z=Math.min(57,17+x+y);b(7,16+y,0,1,seam);if(z>a)m(a,16+y,z-a,1,'#f00')}b(7,16,50,20,'#d8d8d8');b(7,16,50,1,'#ffffff');b(7,34,50,2,lo);b(10,44,18,2,lo);b(36,44,18,2,lo)});
 wall(5,({b,m,plate,hole})=>{plate(1,2,62,52,true);b(12,9,40,38,seam);b(14,11,36,34,'#d4d4d4');m(14,11,36,34,'#f00');b(14,11,36,2,hi);b(14,11,2,34,hi);b(14,43,36,2,lo);b(48,11,2,34,lo);b(20,18,24,3,lo);b(20,24,24,3,lo);b(20,34,8,5,'#1c1c1c');m(21,35,6,3,'#0fa')});
 const cap=(k,f)=>draw(k,q=>{q.b(0,0,64,1,seam);q.b(0,0,1,64,seam);f(q)});
 cap(6,({b,m,plate})=>{plate(1,1,63,63);m(10,10,44,44,'#700');b(10,10,44,1,lo);b(10,10,1,44,lo);b(10,54,45,1,hi);b(54,10,1,45,hi)});
 cap(7,({b,m,plate})=>{plate(1,1,63,31);plate(1,32,63,32);m(7,7,50,3,'#a00');m(7,54,50,3,'#a00');for(const y of [14,42]){b(24,y,16,8,'#00000038');b(24,y,16,1,lo);b(24,y+8,16,1,hi)}});
 cap(8,({b,plate,hole})=>{plate(1,1,63,63,true);hole(14,14,36,36,'#000000a0');for(let y=18;y<48;y+=6){b(15,y,34,2,'#b8b8b8');b(15,y+2,34,1,seam)}});
 cap(9,({b,m,plate})=>{plate(1,1,63,63,true);m(14,14,36,36,'#f00');b(14,14,36,2,seam);b(14,14,2,36,seam);b(14,49,36,1,hi);b(49,14,1,36,hi);b(20,20,24,24,'#a0a0a0');b(20,20,24,1,hi);b(27,27,10,10,'#1c1c1c');m(29,29,6,6,'#0f5')});
 const floor=(k,f)=>draw(k,q=>{q.b(0,0,64,1,seam);q.b(0,0,1,64,seam);f(q)});
 const soft=(b,x,y,w,h)=>{b(x,y,w,1,'#ffffff50');b(x,y,1,h,'#ffffff50');b(x,y+h-1,w,1,lo);b(x+w-1,y,1,h,lo)};
 floor(10,({b})=>{soft(b,1,1,63,63);for(const i of [6,56])for(const j of [6,56]){b(i,j,3,3,'#00000050');b(i,j,2,2,'#ffffff70')}b(24,31,16,2,'#00000038')});
 floor(11,({b,m})=>{for(const x of [1,33])for(const y of [1,33])soft(b,x,y,31,31);m(1,1,31,31,'#800');m(33,33,31,31,'#800')});
 floor(12,({b})=>{soft(b,1,1,63,63);b(12,12,40,40,'#00000058');for(let y=15;y<50;y+=7)for(let x=15;x<50;x+=7){b(x,y,4,4,'#ffffff38');b(x,y+4,4,1,seam)}});
 floor(13,({b,m})=>{soft(b,1,1,63,63);for(let y=-20;y<=20;y++){const w=20-Math.abs(y);m(32-w,32+y,w*2+1,1,'#f00');b(32-w,32+y,2,1,hi);b(30+w,32+y,2,1,lo)}b(28,28,8,8,'#303030');m(30,30,4,4,'#0f8')});
 for(const k of [14,15])floor(k,({b,m})=>{const q=k===14?(x,y,w,h,c,f=b)=>f(x,y,w,h,c):(x,y,w,h,c,f=b)=>f(y,x,h,w,c);soft(b,1,1,63,63);for(const y of [9,51]){q(1,y,63,4,'#f00',m);q(1,y-1,63,1,'#00000050')}for(const x of [14,42])q(x,31,8,2,'#ffffff30')});
 // calm: big pixels of 4, three soft tones, no screws and no grain
 for(const k of [16,17])draw(k,({b,m})=>{
  b(0,0,64,8,'#ffffff70');for(let x=0;x<64;x+=8)b(x,8,4,4,'#ffffff70');
  b(0,48,64,16,'#00000016');for(let x=4;x<64;x+=8)b(x,44,4,4,'#00000016');b(0,60,64,4,'#00000020');b(0,8,2,52,'#00000014');
  if(k===17){b(24,24,16,12,'#00000026');b(28,20,8,20,'#00000026');m(28,24,8,12,'#0fc')}
 });
 draw(18,({b})=>{b(0,0,64,64,'#ffffff20');b(0,0,64,1,'#00000012');b(0,0,1,64,'#00000012');for(const x of [8,52])for(const y of [8,52])b(x,y,4,4,'#0000000e')});
 const ground=b=>{b(0,0,64,1,'#00000014');b(0,0,1,64,'#00000014')};
 draw(19,({b})=>ground(b));
 for(const k of [20,21])draw(k,({b,m})=>{const q=(x,y,w,h,c)=>{const a=k===20?[x,y,w,h]:[y,x,h,w];b(...a,c);m(...a,'#f00')};ground(b);for(const y of [4,56])q(0,y,64,4,'#ffffffb0');q(20,30,24,4,'#ffffff90')});
 draw(22,({b,m})=>{ground(b);m(20,20,24,24,'#f00');m(28,28,8,8,'#000');b(24,20,16,24,'#ffffff80');b(20,24,24,4,'#ffffff80');b(20,28,4,12,'#ffffff80');b(40,24,4,16,'#ffffff80');b(28,28,8,8,'#00000014')});
}
const wallMat=lit({map:tileMap},'tile'),capMat=lit({map:tileMap},'tile'),floorMat=lit({map:tileMap},'tile');
const trimMat=lit({},'cut');trimMat.defines.STRIP='';
let painted;
// a bright arena has more light from the sky, softer sun and coloured shadows. day goes from 0 (space) to 1
function daylight(th){
 const k=th.day||0;shared.day.value=k;shared.shade.value.set(th.shade||'#6b6b6b');
 sky.intensity=1.5+.6*k;sun.intensity=2.6-.4*k
}
const arenaFog=new THREE.Color();
function paint(){
 const th=arenaNow();if(th===painted)return;painted=th;
 lamp.color.set(th.top).lerp(mixer.set('#fff4e4'),.72);arenaFog.set(th.bg);daylight(th);
 fogClear.set(th.bg);fogDense.set(th.bg).lerp(mixer.set(th.neb),.15);
 scenery.forEach(s=>s.paint?.(th))
}
onSetting(k=>{if(k==='arenaColors')painted=null});
const fogClear=new THREE.Color(),fogDense=new THREE.Color(),mixer=new THREE.Color();

// reuse the maze meshes every round (fixes the memory leak)
const maze=new THREE.Group();scene.add(maze);
function tiles(material,count,cast,parent=maze){
 const shape=material===trimMat?geo:geo.clone(),m=new THREE.InstancedMesh(shape,material,count);m.count=0;m.frustumCulled=false;m.receiveShadow=true;m.castShadow=cast;parent.add(m);
 m.setColorAt(0,mixer);
 if(shape!==geo)for(const [k,n] of [['ink',3],['strip',3],['cell',1]])shape.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(count*n),n));
 return m
}
const mazeSet=(parent,n=W*H)=>[tiles(floorMat,n,false,parent),tiles(wallMat,n,true,parent),tiles(capMat,n,true,parent),tiles(trimMat,n*3,false,parent)];
const [floorMesh,wallMesh,capMesh,trimMesh]=mazeSet(maze);
const spot=new THREE.Object3D();
function put(m,x,y,z,w,h,d){
 spot.position.set(x,y,z);spot.scale.set(w,h,d);spot.rotation.set(0,0,0);spot.updateMatrix();m.setMatrixAt(m.count++,spot.matrix)
}
// always the same number for the same place, so every visit to a maze looks the same
const placeHash=(n,k)=>{const v=Math.sin(n*127.1+k*311.7)*43758.5453;return v-Math.floor(v)};
// Blocks of wall that belong together. The rim is cut into pieces of eight. Returns the block of every tile and picks one of num colours for each,
// not the one of a block across the corridor.
function wallBlocks(free,num,C,R){
 const of=new Int16Array(C*R).fill(-1),blocks=[],rim=[];
 for(let x=0;x<C;x++)rim.push(x);for(let y=1;y<R;y++)rim.push(y*C+C-1);
 for(let x=C-2;x>=0;x--)rim.push((R-1)*C+x);for(let y=R-2;y>0;y--)rim.push(y*C);
 rim.forEach((n,i)=>{of[n]=i>>3;(blocks[i>>3]||=[]).push(n)});
 for(let n=0;n<C*R;n++)if(of[n]<0&&!free(n)){
  const list=[n],b=blocks.push(list)-1;of[n]=b;
  for(const a of list)for(const v of [a+1,a-1,a+C,a-C])if(of[v]<0&&!free(v)){of[v]=b;list.push(v)}
 }
 const used=Array(num).fill(0),color=[];
 blocks.forEach((list,b)=>{
  const near=new Set();
  for(const n of list)for(const [a,c] of dirs)for(const far of [1,2]){
   const x=n%C+a*far,y=(n/C|0)+c*far,o=x<0||y<0||x>=C||y>=R?-1:of[y*C+x];
   if(o>=0&&o!==b&&color[o]!=null)near.add(color[o])
  }
  let best=0,low=1e9;
  for(let i=0;i<num;i++){const v=used[i]+(near.has(i)?40:0)+placeHash(list[0],i)*9;if(v<low){low=v;best=i}}
  color[b]=best;used[best]+=list.length
 });
 return n=>[of[n],color[of[n]]]
}
const shades=list=>list.map(c=>new THREE.Color(c)),darkOf=c=>c.clone().multiplyScalar(.6);
// Puts all tiles of a maze of C by R tiles into a set of meshes. open(n) says if a tile is open, has(n) if there is one at all.
// In here the tiles are counted row by row, so a place looks the same whatever else the grid could hold
function layMaze(set,open,th,many,has=()=>true,C=cols,R=rows){
 const free=n=>open(id(n%C,Math.floor(n/C)));
 const [floors,walls,caps,trims]=set;for(const m of set)m.count=0;
 const wall=shades(many?th.walls:[th.wall]),cap=shades(many?th.caps:[th.calm?th.caps[0]:th.wall]),floor=shades(many?th.floors:[th.floor]),top=shades(many?th.tops:[th.top]);
 const wallInk=many?wall.map((c,i)=>wall[(i+1)%wall.length]):wall.map(darkOf),capInk=many?wall:cap.map(darkOf),floorInk=floor.map(c=>c.clone().lerp(mixer.set('#ffffff'),th.calm?.3:.055));
 // calm: every street of blocks has one colour, always in turn, and the rim is all in the first
 const street=[];if(th.calm)for(let y=0,k=0;y<R;y++){let road=false;for(let x=1;x<C;x++)road||=free(y*C+x)&&free(y*C+x-1);street[y]=road?k++:k}
 const block=th.calm?n=>{const x=n%C,y=n/C|0;return [0,!x||!y||x===C-1||y===R-1?0:street[y]%wall.length]}:wallBlocks(free,wall.length,C,R);
 const tint=(m,color,ink,strip,cell)=>{
  const i=m.count,a=m.geometry.attributes;m.setColorAt(i,color);ink.toArray(a.ink.array,i*3);strip.toArray(a.strip.array,i*3);a.cell.array[i]=cell
 };
 const wide=Math.round(C/8),areas=wide*Math.round(R/8);
 for(let y=0;y<R;y++)for(let x=0;x<C;x++){
  const n=y*C+x;if(!has(id(x,y)))continue;
  if(free(n)){
   // floor: areas of about eight by eight, each one with its own shade
   let area=0,near=1e9;
   for(let k=0;k<areas;k++){const d=Math.hypot(x-(k%wide*8+4+placeHash(k,1)*2-1),y-((k/wide|0)*8+4+placeHash(k,2)*2-1));if(d<near){near=d;area=k}}
   const c=(area%wide+(area/wide|0)*2)%floor.length,across=free(n+1)||free(n-1),along=free(n+C)||free(n-C),ways=free(n+1)+free(n-1)+free(n+C)+free(n-C),h=placeHash(n,3);
   tint(floors,floor[c],floorInk[c],top[c%top.length],th.calm?ways>2?22:across&&along?19:across?20:21:ways>2?13:across&&along?11:h<.14?10:h<.24?12:across?14:15);
   put(floors,x,-.1,y,1,.2,1);continue
  }
  const [b,c]=block(n),high=!x||!y||x===C-1||y===R-1?1.4:1,h=placeHash(n,4),main=placeHash(b,5);
  // one drawing for the whole block, now and then a light or a vent
  tint(walls,wall[c],wallInk[c],top[c%top.length],th.calm?Math.abs(x-(C>>1))%4||y%2?16:17:h<.2?2:h<.34?1:[0,3,4,5][main*4|0]);put(walls,x,high/2,y,1,high,1);
  tint(caps,cap[c],capInk[c],top[c%top.length],th.calm?18:h>.9?8:h>.78?9:main<.5?6:7);put(caps,x,high+.05,y,1,.1,1);
  // light strips along corridors
  dirs.forEach(([dx,dy])=>{
   if(x+dx<0||y+dy<0||x+dx>=C||y+dy>=R||!free(n+dx+dy*C))return;
   trims.setColorAt(trims.count,top[c%top.length]);put(trims,x+dx*.5,high+.01,y+dy*.5,dx?.035:1,.035,dy?.035:1);
   if(!th.calm&&(x*5+y*11+dx)%9===0){trims.setColorAt(trims.count,top[c%top.length]);put(trims,x+dx*.52,.62,y+dy*.52,dx?.06:.12,.26,dy?.06:.12)}
  })
 }
 for(const m of set){
  m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
  for(const k of ['ink','strip','cell'])if(m.geometry.attributes[k])m.geometry.attributes[k].needsUpdate=true
 }
}
trimMesh.receiveShadow=false;
let built=0; // size of the maze that stands there
const mazeSize=()=>cols*100+rows,mapScale=()=>Math.max(cols/25,rows/17);
function buildMaze(){
 if(built!==mazeSize()){
  built=mazeSize();fitSun(cols,rows);pads.forEach((m,i)=>m.position.set(i*(cols-1),1.5,rows-1));
  if(!round)shared.focus.value.set((cols-1)/2,(rows-1)/2)
 }
 paint();
 layMaze([floorMesh,wallMesh,capMesh,trimMesh],n=>paths.has(n),painted,setting('arenaColors'));
 for(let n=0;n<W*H;n++){for(let i=0;i<3;i++)spillData[n*4+i]=0;spillData[n*4+3]=paths.has(n)?255:0}
 spillData.fill(0,W*H*4);
 if(typeof decorate==='function')decorate();
 spill.needsUpdate=true
}
// A small real picture of an arena for the menu: one corner of a maze, drawn with the game's own tiles and lights.
// It goes into its own target, so the picture of the running game is never touched.
let arenaPreview;
{
 const pics={},w=768,h=432,group=new THREE.Group();group.visible=false;scene.add(group);
 // . floor, # wall. The picture shows the middle of it
 const map=['###.####.###','###.####.###','............','##.###.###.#','##.###.###.#','............','###.##.##.##','###.##.##.##','............'],ox=6,oy=3,open=new Set(),there=new Set();
 map.forEach((row,j)=>[...row].forEach((s,i)=>{there.add(id(ox+i,oy+j));if(s==='.')open.add(id(ox+i,oy+j))}));
 const lens=new THREE.PerspectiveCamera(46,w/h,.1,80);lens.position.set(ox+8.3,4.1,oy+9.6);lens.lookAt(ox+5.9,.1,oy+4.4);lens.updateMatrixWorld();
 const once=Uint8Array.from({length:256},(_,i)=>255*(i<11?i/3294.6:((i/255+.055)/1.055)**2.4)+.5);
 let set,target,light;
 const photo=th=>{
  if(!set){
   set=mazeSet(group,425);set[3].receiveShadow=false;
   const data=new Uint8Array(W*H*12);for(const n of open)data[n*4+3]=255;
   light=new THREE.DataTexture(data,W,H*3);light.needsUpdate=true;
   target=new THREE.WebGLRenderTarget(w,h,{colorSpace:THREE.SRGBColorSpace});target.isXRRenderTarget=true // same colours as on the screen
  }
  layMaze(set,n=>open.has(n),th,true,n=>there.has(n),25,17);
  const seen=scene.children.map(c=>[c,c.visible]),fog=scene.fog.color.clone(),back=scene.background,power=[lamp.intensity,flash.intensity,sky.intensity,sun.intensity],tone=lamp.color.clone(),stand=lamp.position.clone(),high=sun.position.clone(),dark=shared.shade.value.clone(),was=Object.keys(shared).map(k=>[k,shared[k].value]);
  const lights=[sky.color.getHex(),sky.groundColor.getHex(),sun.color.getHex()];
  try{
   for(const c of scene.children)c.visible=!!c.isLight||c===group;
   Object.assign(shared.spill,{value:light});shared.mist.value=new THREE.Vector2(60,90);
   shared.aura.value=shared.waveOn.value=shared.litOn.value=shared.peek.value=shared.thick.value=shared.high.value=0;shared.lampOn.value=.9;
   sky.color.set('#dfe6ff');sky.groundColor.set('#4a3f66');sun.color.set('#fff0d6');fitSun(25,17);sun.position.set(7,14,17);lamp.position.set(ox+6,2,oy+5);lamp.color.set(th.top);daylight(th);lamp.intensity=9-8*shared.day.value;flash.intensity=0;
   scene.fog.color.set(th.bg).lerp(mixer.set(th.neb),.16);if(th.day)scene.fog.color.copy(mixer.set(th.bg));scene.background=scene.fog.color;
   renderer.setRenderTarget(target);renderer.render(scene,lens);
   const data=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,data);
   const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),out=g.createImageData(w,h);
   // rows come bottom first, and the card has brightened them a second time
   for(let y=0;y<h;y++)for(let x=0;x<w*4;x++)out.data[y*w*4+x]=x%4===3?255:once[data[(h-1-y)*w*4+x]];
   g.putImageData(out,0,0);
   const small=document.createElement('canvas');small.width=w/2;small.height=h/2;const q=small.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(c,0,0,w/2,h/2);return small
  }finally{
   renderer.setRenderTarget(null);
   for(const [c,v] of seen)c.visible=v;for(const [k,v] of was)shared[k].value=v;
   [lamp.intensity,flash.intensity,sky.intensity,sun.intensity]=power;shared.shade.value.copy(dark);lamp.color.copy(tone);lamp.position.copy(stand);fitSun(cols,rows);sun.position.copy(high);sky.color.setHex(lights[0]);sky.groundColor.setHex(lights[1]);sun.color.setHex(lights[2]);
   scene.fog.color.copy(fog);scene.background=back
  }
 };
 arenaPreview=(c,name)=>{
  const th=arenas.find(a=>a.id===name)||arenas[0],pic=pics[th.id]||=photo(th),k=Math.max(c.width/pic.width,c.height/pic.height),g=c.getContext('2d');
  g.imageSmoothingQuality='high';g.drawImage(pic,(c.width-pic.width*k)/2,(c.height-pic.height*k)/2,pic.width*k,pic.height*k)
 }
}
// launch pads: gold = start, teal = crystals; light stone on the calm arenas
const padModel=(c,base,top,post,k)=>bake([
 [geo,.8,.3,.8,0,.1,0,base],[geo,.6,.3,.6,0,.35,0,top],[geo,.84,.06,.84,0,.22,0,c,.8*k],[geo,.32,.32,.32,0,.6,0,c,1.6*k],
 [geo,.1,.5,.1,-.3,.55,-.3,post],[geo,.1,.5,.1,.3,.55,-.3,post]
]);
const pads=[[0,'#ffcc45','#f2b84a'],[24,'#4dffe3','#5cc9bd']].map(([x,c,soft])=>{
 const dark=padModel(c,'#3a3d4e','#565b70','#8b90a8',1),light=padModel(soft,'#d9d3c6','#f1ece0','#fff8ea',.35),m=mesh(maze,dark);
 m.position.set(x,1.5,16);m.userData.look=()=>{m.geometry=arenaNow().calm?light:dark};return m
});

// guardians: 4 meteor, 5 bug, 6 octo, 7 slime, 8 saucer
function guardian(i){
 const g=new THREE.Group(),body=new THREE.Group(),color=['#ff8a3d','#5b7bff','#e45cf0','#6bea62','#ffe14d'][i]||guardianLooks[i][1],u=.078,parts=[];g.add(body);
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
 }else if(i>4)plainGhost(i,box,grow,blob);
 else{
  grow(blob(4.4,4.4,4.2,(x,y,z)=>y>1?['#3b3fb8',.5]:[(x+z+8)%4?'#d955e6':'#b93fd0',.42]),.62);
  box(.34,.34,.05,0,.6,.35,'#ffffff',.8);box(.15,.22,.05,.02,.59,.385,'#140a30',0);box(.06,.06,.02,.05,.66,.415,'#ffffff',1.6);
  for(const x of [-.27,-.09,.09,.27])for(const z of [-.18,.14]){box(.1,.3,.1,x,.2,z,'#b93fd0',.4,0,0,x*1.2);box(.12,.08,.12,x*1.3,.05,z*1.2,color,.6)}
 }
 // red torch
 box(.07,.42,.07,.52,.5,.2,'#2b2233',.1);box(.13,.07,.13,.52,.72,.2,'#6b5a70',.2);box(.15,.16,.15,.52,.83,.2,'#ff1a0a',2.4);box(.08,.14,.08,.52,.95,.2,'#ff7a4a',2.6);
 const geometry=bake(parts);for(const p of parts)if(p[0]!==geo)p[0].dispose();
 const plain=mesh(body,geometry),fine=typeof ghostModel==='function'?ghostModel(i):null;if(fine)body.add(fine.g);
 const ring=mesh(g,new THREE.RingGeometry(.44,.54,20),light(THREE.MeshBasicMaterial,{color,opacity:.8,side:THREE.DoubleSide}),false);
 ring.rotation.x=-Math.PI/2;ring.position.y=.035;
 const halo=new THREE.Sprite(light(THREE.SpriteMaterial,{map:softDot,color:'#ff1408',opacity:.6}));halo.position.y=.6;halo.scale.setScalar(2.9);g.add(halo);
 return {g,body,ring,halo,plain,fine,spin:0}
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
// Only one crystal is out at a time, its beam is tall, so it shows from far away.
// On a big map it can lie in two places, so there are two of them
const prizes=[0,1].map(()=>pickup(gemModels[0],1.1,7.5)),prizeOf=(r,n)=>prizes[r.twin&&r.twin.n===n?1:0];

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
const heroModels={};
// One model per look. They are made when they are needed first, one in a frame, and kept.
const foeModels=[],lookOf=e=>e.look??e.type-4,foeOf=e=>foeModels[lookOf(e)];
let foesDue=[];
function makeFoe(look){const f=foeModels[look]=guardian(look);f.g.visible=false;actors.add(f.g);return f}
function placeFoe(f,e){f.g.visible=true;f.g.position.set(e.x,0,e.y);f.body.rotation.y=face(e.d);f.spin=0}
function makeFoes(r){
 const e=foesDue.shift();if(e)return placeFoe(foeOf(e)||makeFoe(lookOf(e)),e);
 // nothing to do on the menu: get the others ready
 if(r||last<restUntil)return;
 const look=guardianLooks.findIndex((_,i)=>!foeModels[i]);if(look>=0){makeFoe(look);restUntil=last+.25}
}
let restUntil=3;
let hero,shown;
// build all runners at the start, so no round begins with a hiccup
for(const k of roster){const m=heroModels[k]={gait:0,step:0,spin:0,lean:0,bump:0,...heroModel(k)};m.g.visible=false;actors.add(m.g)}
const ghost=mesh(scene,geo,lit({vertexColors:true,transparent:true}),false);ghost.visible=false; // keeps the see-through shader ready
function newActors(r){
 for(const k in heroModels)heroModels[k].g.visible=false;
 hero=heroModels[r.p.hero];hero.g.visible=true;
 hero.g.rotation.y=face(r.p.d);hero.spin=hero.gait=hero.lean=hero.bump=0;held=false;wardBreak=wardFade=gone=0;nearSeen=r.nearAt;filmOff();for(const q of dashes)q.life=0;
 for(const f of foeModels)if(f)f.g.visible=false;
 foesDue=r.foes.filter(e=>{const f=foeOf(e);if(f)placeFoe(f,e);return !f});
 for(const q of puffs)q.life=0
}
// blob shadows
const shade=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:softDot,color:'#000000',transparent:true,opacity:.75,depthWrite:false,fog:false}),mostFoes+1);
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
 if(setting('ribbon'))return; // js3d/satisfy.js draws a ribbon instead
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
let w,h,dirty=true,fovBase=80;
const views={normal:68,wide:80,ultra:92},tallViews={normal:82,wide:92,ultra:100};
function resize(){
 w=innerWidth;h=innerHeight;const high=setting('quality')!=='low';
 renderer.setPixelRatio(high?Math.min(devicePixelRatio,2):Math.min(devicePixelRatio,1)*.75);
 renderer.setSize(w,h,false);
 canvas.style.width=w+'px';canvas.style.height=h+'px';
 camera.aspect=w/h;camera.fov=fovBase=(w<h?tallViews:views)[setting('fov')]||(w<h?92:80);camera.updateProjectionMatrix();
 shared.high.value=high?1:0;
 if(sun.castShadow!==high){sun.castShadow=high;if(!high){sun.shadow.map?.dispose();sun.shadow.map=null}}
 dirty=true
}
resize();window.addEventListener('resize',resize);
onSetting(k=>{if(k==='fov'||k==='quality')resize();dirty=true});

function burst(r,x,y,color,num=18){
 if(typeof softBurst==='function'&&softBurst(r,x,y,color,num))return;
 for(let i=0;i<num;i++){
  const a=Math.random()*6.28,f=Math.random()*3;
  r.particles.push({x,y,z:.6,vx:f*Math.cos(a),vy:f*Math.sin(a),vz:1+Math.random()*3,color,life:.38+Math.random()*.4})
 }
}
// crystal break effect
function shatter(r,x,y,color){
 if(typeof popGem==='function'&&popGem(r,x,y,color))return;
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
const gliding=()=>quick()&&setting('softCamera')&&typeof glide==='function'; // js3d/satisfy.js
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
  const look=lookOf(e),f=foeModels[look];if(!f)return;
  const o=f.g.position,b=f.body,pulse=Math.sin(t*9+i*2)*Math.sin(t*5.3+i),k=quick()?1:1-Math.exp(-dt*28);
  // small lag rounds off the corners
  o.x+=(e.x-o.x)*k;o.z+=(e.y-o.z)*k;
  b.rotation.y=turnTo(f,b.rotation.y,face(e.d),look===1?20:13,dt);
  const lean=Math.max(-.3,Math.min(.3,-f.spin*.04));
  if(look===0){ // meteor: heavy, rocks from side to side
   b.position.y=.04+Math.abs(Math.sin(t*4))*.07;b.rotation.x=.1+Math.sin(t*8)*.05;b.rotation.z=lean+Math.sin(t*4)*.13
  }else if(look===1){ // bug: low and twitchy
   b.position.y=.03+Math.abs(Math.sin(t*15))*.035;b.rotation.x=.08;b.rotation.z=lean+Math.sin(t*15)*.05;b.position.x=Math.sin(t*7.5)*.03
  }else if(look===3){ // slime: hops and squashes
   const j=Math.abs(Math.sin(t*6));b.position.y=j*.13;b.scale.set(1.1-j*.14,.86+j*.2,1.1-j*.14);b.rotation.x=.08;b.rotation.z=lean
  }else if(look===4){ // saucer: hovers and wobbles
   b.position.y=.12+Math.sin(t*3)*.05;b.rotation.x=.12+Math.sin(t*4.1)*.08;b.rotation.z=lean*1.6+Math.cos(t*4.1)*.08
  }else if(look===2){ // octo: floats and pulses like a jellyfish
   const j=Math.sin(t*5);b.position.y=.12+j*.08;b.scale.set(1-j*.06,1+j*.09,1-j*.06);b.rotation.x=.12;b.rotation.z=lean
  }else{ // all the others walk with a light bounce
   b.position.y=.03+Math.abs(Math.sin(t*5+look))*.06;b.rotation.x=.08;b.rotation.z=lean+Math.sin(t*5+look)*.06
  }
  if(typeof ghostMotion==='function')ghostMotion(f,look,e,t,dt);
  f.ring.visible=!!e.chase;f.ring.rotation.z=t*1.5;
  f.halo.visible=aura;f.halo.material.opacity=.55+.08*pulse;put(shade,o.x,.02,o.z,1.05,1,1.05)
 });
 shade.instanceMatrix.needsUpdate=true;
 for(const s of prizes)s.g.visible=false;
 for(const g of r.gems){const [x,y]=point(g),s=prizeOf(r,g);placeGem(s,x,.7+Math.sin(t*3+x)*.09,y,kindOf(r,g),t);s.beam.visible=s.base.visible=true}
 for(const f of r.flights){
  const [x,y]=point(f.n),s=prizeOf(r,f.n),v=Math.min(1,f.age/.72),a=cols-1,b=rows-1; // from the launch pad
  placeGem(s,a+(x-a)*v,2.1+(.65-2.1)*v+Math.sin(Math.PI*v)*3,b+(y-b)*v,kindOf(r,f.n),t);s.beam.visible=true;s.base.visible=false
 }
 // one of two is taken: the other one pops as well
 if(r.twinAt!==twinSeen){
  twinSeen=r.twinAt;
  if(twinSeen&&r.time-twinSeen[2]<.5)burst(round,twinSeen[0],twinSeen[1],crystals[twinSeen[3]][3],20)
 }
 drawShield(r,t,dt);drawNear(r,dt)
}
// near miss: streaks rush past the runner on the guardian's side
const streaks=swarm(geo,14),dashes=Array.from({length:14},()=>({x:0,y:0,z:0,dx:0,dy:0,life:0}));
let nearSeen,twinSeen;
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
 drawTracks(r.trail,t,heroes[r.p.hero][2]);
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
 if(snap){s.d=p.d;s.at=s.goal=s.soft=Math.PI+wrap(face(p.d)-Math.PI);s.spin=0;if(gliding())glide(s,p,0,true);return}
 if(gliding())return glide(s,p,dt);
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
 // a bigger map is seen from further away
 const size=mapScale(),tall=w<h?1.5:1;shotMenu.x=shotWide.x=(cols-1)/2;shotMenu.z=shotWide.z=(rows-1)/2;
 if(playing){
  follow(r.p,dt);const ease=gliding()?1:0;shotPlay.x=r.p.x+rig.x*ease;shotPlay.z=r.p.y+rig.z*ease;shotPlay.turn=swing.at;shotWide.away=22.7*tall*size;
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
  const a=Math.sin(t*.1)*.5;shotMenu.turn=Math.PI+(w<h?a:a*.5-.32);shotMenu.away=20.7*tall*size;blendShots(shotFrom,shotMenu,smooth(shotTime/2.2));
  shared.peek.value=Math.max(0,shared.peek.value-dt*3)
 }
 yaw=n.turn;
 const sx=Math.sin(yaw),sz=Math.cos(yaw),flat=n.away*Math.cos(n.tilt);
 camera.position.set(n.x+sx*(n.ahead-flat),n.y+n.away*Math.sin(n.tilt),n.z+sz*(n.ahead-flat));
 const own=playing&&gliding()?shared.peek.value:0,lens=fovBase+own*rig.wide*3;
 camera.rotation.set(-n.tilt,yaw+Math.PI,own*rig.roll,'YXZ');
 if(Math.abs(camera.fov-lens)>.01){camera.fov=lens;camera.updateProjectionMatrix()}
 // the shake eases in and only moves the camera, it never turns it
 quake+=((playing&&setting('shake')?r.shake:0)-quake)*(1-Math.exp(-dt*14));
 if(quake>.002&&own){if(!calm.matches){camera.position.x+=Math.sin(t*19)*quake*.1;camera.position.y+=Math.cos(t*23)*quake*.08}}
 else if(quake>.002){camera.position.x+=Math.sin(t*31)*quake*.22;camera.position.y+=Math.cos(t*37)*quake*.16}
}
// there from the start, full at 5 crystals, gone at 9. later rounds start thicker
const fogAt=(taken,n,more=0)=>taken>=9?0:Math.max(0,.3+levelSteps(n)*.04+taken*.14+more);
let thick=0,deep=0; // deep: what the difficulty adds on top of the thickest fog, 0 to 1
function fogUp(r,playing,dt,snap){
 const more=r?moreFog(r):0,all=!r||!playing||!setting('fog')?0:fogAt(r.taken,r.level,more),back=r&&replaying(r);
 const want=Math.min(1,all)*(back?.4:1),over=back?0:Math.max(0,Math.min(1,Math.min(more,all-1)/.45));
 thick=snap?want:thick+(want-thick)*(1-Math.exp(-dt*(want<thick?3.5:1.4)));
 deep=snap?over:deep+(over-deep)*(1-Math.exp(-dt*(over<deep?3.5:1.4)));
 // clear circle around the runner, in tiles
 const near=11-8.2*thick,far=1/((1-thick)/60+thick/(8.5-2.5*deep)),wide=1+(mapScale()-1)*(1-shared.peek.value); // a big map seen as a whole would drown in it
 shared.mist.value.set(near*wide,far*wide);shared.thick.value=thick;
 // colours drift to the new theme
 const k=fogReady?1-Math.exp(-dt*3):1;fogReady=true;
 // a background can bring its own fog colour
 const own=typeof skyFog==='undefined'?null:skyFog;
 clearNow.lerp((own?mixer.set(own):mixer.copy(fogClear)).lerp(arenaFog,.3),k);denseNow.lerp((own?mixer.set(own):mixer.copy(fogDense)).lerp(arenaFog,.3),k);
 scene.fog.color.copy(clearNow).lerp(denseNow,thick);scene.background.copy(scene.fog.color)
}
const clearNow=new THREE.Color(),denseNow=new THREE.Color();let fogReady=false;
function menuArt(t){
 if(state==='MENU'){
  const c=$('.mascot');if(c)heroPortrait(c,choice,t)
 }else document.querySelectorAll('.card canvas').forEach((c,i)=>{
  i=roster[i];
  heroPortrait(c,i,t)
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
 document.body.dataset.runner=r?r.p.hero:choice;
 if(r&&shown!==r){shown=r;newActors(r);buildMaze();rise=0}
 else if(built!==mazeSize()||painted!==arenaNow())buildMaze();
 makeFoes(r);
 // the walls of a new maze rise out of the floor, under the fade of cut() in js/ui.js
 if(state!=='PAUSED')rise=Math.min(1,rise+dt*1.4);
 maze.scale.y=Math.max(.02,smooth(rise));
 const paused=state==='PAUSED',clock=paused?r.time:t;
 actors.visible=shade.visible=!!r;
 if(!r){shown=null;for(const s of prizes)s.g.visible=false;shieldItem.g.visible=ward.visible=halo.visible=false;bits.count=shards.count=dust.count=streaks.count=0;filmOff();flash.intensity=0}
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
  drawRound(v,clock,paused?0:dt);if(typeof satisfyFrame==='function')satisfyFrame(v,clock,paused?0:dt);coinsFrame(clock,paused?0:dt);floorFrame(clock,paused?0:dt);drawShatter(r)
 }
 glow+=((playing?3:0)-glow)*(1-Math.exp(-dt*4));lamp.intensity=glow*(1-.7*shared.day.value);shared.clock.value=clock;
 castAura(v,clock);fogUp(r,playing,dt,paused);
 shared.lampOn.value=setting('arenaGlow')?.75+.08*Math.sin(clock*2):0;
 // a launch pad shrinks when the camera gets close to it
 for(const m of pads)m.userData.look(),m.scale.setScalar(Math.max(.001,smooth((Math.hypot(camera.position.x-m.position.x,camera.position.z-m.position.z)-2.2)/1.6)));
 camera.updateMatrixWorld();
 for(const s of scenery)s.frame?.(clock,paused?0:dt,r,thick);
 if(!warm){warm=true;renderer.compile(scene,camera)} // no shader hiccups later
 renderer.render(scene,camera);dirty=false
}
if(typeof satisfyInit==='function')satisfyInit();
