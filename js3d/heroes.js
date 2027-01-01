// the five animal astronauts: 1 Cyber = cat, 2 Glitch = dog, 3 Shadow = panda, 4 Blaze = lion, 5 Volt = wolf
// They face +z and are about 1.2 tall, feet at y 0. geo, ball, bake, voxels, mesh and lit are in render3d.js.
// Here: the simple block models, the skeleton, how they move and the films on the cards. The detailed models are in js3d/hero-models.js.
const animals={
 1:{fur:'#ff9838',dark:'#b8480f',pale:'#ffe8cc',suit:'#eefaff',shade:'#7f9fb4',limb:'#eefaff',glow:'#19d8ff',nose:'#ff7f9d'},
 2:{fur:'#8f4a20',dark:'#6e3414',pale:'#fff0da',suit:'#fff2f8',shade:'#a98aa0',limb:'#fff2f8',glow:'#ff3d98',nose:'#221418'},
 3:{fur:'#f6f5fb',dark:'#1b1824',pale:'#ffffff',suit:'#f1eefb',shade:'#332a4c',limb:'#211d2e',glow:'#a673ff',nose:'#1b1824'},
 4:{fur:'#eaa83a',dark:'#6d2f14',pale:'#fff0cf',suit:'#fff8ea',shade:'#a08a68',limb:'#fff8ea',glow:'#ffae1f',nose:'#7a3424'},
 5:{fur:'#7f93b8',dark:'#3a4666',pale:'#f2f6ff',suit:'#f4fff0',shade:'#7d9a80',limb:'#f4fff0',glow:'#8dff2e',nose:'#171522'}
};
function heroParts(type){
 const a=animals[type],B=geo,u=.05,e=.08,f=.26,cells=(list,x,y,z)=>[voxels(list,u),1,1,1,x,y,z,null];
 // head, 9 x 7 x 8 cells. z>0 is the face, z<0 is what the camera sees
 const head=blob(type===3?4.5:4,3,3.5,(x,y,z)=>{
  const w=Math.abs(x);
  if(type===1)return [z>1&&y<0&&w<3?a.pale:z<1&&y>-2&&(w===0||w===2)||y>1&&w<3&&w!==1||w>3&&y===0?a.dark:a.fur,f];
  if(type===2)return [w<1&&y>-3||y<-1||z>2&&w<2?a.pale:a.fur,f];
  if(type===4)return [y<0&&z>1&&w<3?a.pale:a.fur,.3];
  if(type===5)return [y<0&&(w>2||z>1)?a.pale:z<2&&w<3&&y>0||z<-2&&w<2?a.dark:a.fur,.22];
  return [y<-2?'#dcd8ea':a.fur,.2]
 });
 const body=[
  // suit, belt, collar
  [B,.42,.32,.3,0,.38,0,a.suit,e],[B,.44,.06,.32,0,.27,0,a.glow,.55],[B,.42,.07,.36,0,.565,0,a.glow,.5],
  [B,.2,.12,.03,0,.42,.16,a.shade,e],[B,.05,.05,.02,-.05,.43,.18,a.glow,1.2],[B,.05,.05,.02,.05,.43,.18,'#ffffff',1],
  // backpack with two tanks and lights
  [B,.3,.26,.13,0,.43,-.21,a.shade,e],[B,.1,.27,.09,-.1,.42,-.3,a.suit,e],[B,.1,.27,.09,.1,.42,-.3,a.suit,e],
  [B,.11,.05,.1,-.1,.49,-.3,a.glow,1],[B,.11,.05,.1,.1,.49,-.3,a.glow,1],[B,.07,.05,.07,-.1,.27,-.3,'#3a3d4e',.1],[B,.07,.05,.07,.1,.27,-.3,'#3a3d4e',.1],
  cells(head,0,.79,0)
 ];
 // the mane, all round the head
 if(type===4)body.push(cells(blob(6,5.6,2,(x,y,z)=>[z>1?'#9a4a1c':(x*3+y*5+20)%4?'#6d2f14':'#4a2010',.25]),0,.79,-.08));
 const ink='#100c1c';
 for(const s of [-1,1]){
  if(type===1)body.push([B,.075,.1,.03,s*.1,.82,.185,'#7dff9a',.7],[B,.03,.1,.02,s*.1,.82,.2,ink],[B,.02,.03,.02,s*.1+.02,.855,.205,'#ffffff',1],
   [B,.14,.012,.012,s*.2,.745,.18,'#ffffff',.6,0,0,s*.15],[B,.14,.012,.012,s*.2,.715,.18,'#ffffff',.6,0,0,-s*.12]);
  if(type===2)body.push([B,.075,.095,.03,s*.11,.835,.185,ink],[B,.03,.035,.02,s*.11+.015,.86,.2,'#ffffff',1]);
  if(type===3)body.push([B,.13,.15,.03,s*.105,.8,.18,a.dark,.05,0,0,s*.45],[B,.055,.065,.02,s*.095,.815,.2,'#ffffff',.7],[B,.035,.045,.02,s*.09,.81,.21,ink]);
 }
 for(const s of [-1,1]){
  if(type===4)body.push([B,.085,.09,.03,s*.1,.82,.185,'#ffc23a',.6],[B,.05,.07,.02,s*.1,.82,.2,ink],[B,.022,.025,.02,s*.1-.012,.845,.205,'#ffffff',1]);
  if(type===5)body.push([B,.085,.07,.03,s*.11,.815,.18,'#ffc23a',.7,0,0,s*.2],[B,.03,.07,.02,s*.1,.815,.196,ink],[B,.02,.02,.02,s*.1-.01,.84,.2,'#ffffff',1])
 }
 if(type>3)body.push([B,.15,.09,.12,0,.725,.21,a.pale,.3],[B,.08,.05,.05,0,.76,.265,a.nose]);
 if(type===1)body.push([B,.05,.035,.03,0,.765,.2,a.nose,.6],[B,.09,.015,.02,0,.725,.195,a.dark]);
 if(type===2)body.push([B,.2,.13,.12,0,.725,.21,a.pale,f],[B,.09,.06,.05,0,.77,.27,a.nose],[B,.07,.08,.03,0,.655,.25,'#ff6f8f',.5]);
 if(type===3)body.push([B,.15,.09,.05,0,.715,.185,'#ffffff',.25],[B,.07,.04,.03,0,.74,.21,a.nose],[B,.44,.13,.32,0,.485,0,a.dark,.05]); // black shoulders
 const out={body:bake(body)};
 // legs and arms, their origin is the hip and the shoulder
 const leg=bake([[B,.15,.16,.17,0,-.11,0,a.limb,e],[B,.17,.09,.23,0,-.195,.02,type===3?a.dark:a.shade,e],[B,.17,.03,.23,0,-.14,.02,a.glow,.55]]);
 const arm=bake([[B,.11,.24,.15,0,-.1,0,a.limb,e],[B,.13,.05,.17,0,-.14,0,a.glow,.5],[B,.13,.1,.17,0,-.24,.01,type===3?a.dark:a.fur,type===3?.05:.2]]);
 out.leg=[leg,leg];out.arm=[arm,arm];
 // ears, their origin is where they join the head
 out.ears=[-1,1].map(s=>{
  const list=[];
  if(type===1){ // pointed, dark tip, pink inside
   [2,1.5,1,.5,0].forEach((w,y)=>{for(let x=-w;x<=w;x++)for(const z of [0,1])list.push([x+s*y*.2,y,z,y>2?a.dark:z&&Math.abs(x)<w-.5?a.nose:a.fur,.3])});
   return bake([[voxels(list,u*.92),1,1,1,0,0,0,null]])
  }
  if(type===2){ // long and floppy, wider at the end
   [2,3,3,3,3,3,2].forEach((w,y)=>{for(let z=-w/2;z<=w/2;z++)for(const x of [0,1])list.push([s*x,-y,z,a.dark,.22])});
   return bake([[voxels(list,u),1,1,1,0,0,0,null]])
  }
  if(type===4)return bake([[voxels(blob(1.4,1.4,.6,()=>[a.fur,.3]),u),1,1,1,0,.03,0,null],[B,.06,.06,.02,0,.03,.03,'#f2c48a',.2]]);
  if(type===5){ // big and pointed, dark from behind
   const list=[];[2,2,1.5,1,.5].forEach((w,y)=>{for(let x=-w;x<=w;x++)for(const z of [0,1])list.push([x+s*y*.2,y,z,y>3||!z?a.dark:Math.abs(x)<w-.5?a.pale:a.fur,.25])});
   return bake([[voxels(list,u*.95),1,1,1,0,0,0,null]])
  }
  // black, with a thin edge that shows in front of dark walls
  return bake([[voxels(blob(2,2,1,(x,y)=>x*x+y*y>3?['#4b4365',.45]:['#1d1a27',.2]),u),1,1,1,0,0,0,null],[B,.11,.1,.02,0,-.01,.075,'#4a4260',.2]])
 });
 // tail in pieces, each one hangs on the one before
 const seg=(...c)=>bake(c.map(([w,h,y,color])=>[B,w,h,w,0,y,0,color,.32]));
 out.tail=type===1?[seg([.09,.1,.04,a.fur],[.095,.05,.115,a.dark],[.09,.07,.17,a.fur]),seg([.095,.05,.02,a.dark],[.09,.08,.08,a.fur],[.095,.05,.145,a.dark],[.09,.05,.19,a.fur]),seg([.09,.07,.03,a.fur],[.095,.05,.09,a.dark],[.09,.08,.15,a.fur],[.085,.09,.23,a.dark])]
  :type===2?[seg([.12,.2,.08,a.fur]),seg([.13,.1,.04,a.fur],[.13,.12,.14,a.pale],[.09,.05,.22,a.pale])]
  :type===4?[seg([.075,.2,.08,a.fur]),seg([.07,.2,.08,a.fur]),seg([.07,.08,.02,a.fur],[.15,.16,.12,a.dark],[.08,.06,.22,a.dark])]
  :type===5?[seg([.11,.08,.02,a.fur],[.14,.14,.12,a.fur]),seg([.2,.22,.09,a.fur]),seg([.2,.12,.04,a.fur],[.19,.13,.16,a.dark],[.1,.07,.25,a.dark])]
  :[bake([[voxels(blob(1.4,1.4,1.4,()=>['#ffffff',.25]),.055),1,1,1,0,0,-.03,null]])];
 return out
}
const heroGeometry={};
// all parts of one runner, made once
const heroShapes=(type,look)=>heroGeometry[type+look]||=look?heroGear(type,look==='cute'):heroParts(type);
// '' = the simple models, 'fine' = detailed, 'cute' = detailed with a big round head
const heroLook=()=>!setting('heroDetail')||typeof heroGear!=='function'?'':setting('heroCute')?'cute':'fine';
let heroWhite;
// puts the parts of one look on the same skeleton
function heroDress(q,look){
 const G=heroShapes(q.type,look),type=q.type;q.look=look;q.skin.geometry=G.body;
 for(const [list,parts] of [[q.legs,G.leg],[q.arms,G.arm],[q.ears,G.ears],[q.tails,G.tail]])list.forEach((m,i)=>m.geometry=parts[i]);
 // the pixels of the detailed parts are in a picture, the simple ones only use its first pixel, which is white
 const map=G.map||(heroWhite||=(()=>{const t=new THREE.DataTexture(new Uint8Array([255,255,255,0]),1,1);t.needsUpdate=true;return t})());
 if(q.material.uniforms){if(q.material.uniforms.map)q.material.uniforms.map.value=map}else q.material.map=map;
 q.glass.geometry=G.glass||ball;q.glass.scale.set(...look?[1,1,1]:[type===2?.76:type===4?.8:.7,.63,.67]);q.glass.position.y=G.glassY||.79;
 const [x,y,z]=G.earAt||[0,[.135,.935,-.02],[.215,.95,-.01],[.2,1,-.02],[.19,.99,.03],[.135,.935,-.02]][type];
 q.ears.forEach((m,i)=>m.position.set(i?x:-x,y,z));q.tail.position.set(0,...G.tailAt||(type===3?[.27,-.17]:[.25,-.16]));
 q.lids.visible=false;if(G.lids)q.lids.geometry=G.lids
}
function heroBuild(type,material,glassMaterial,look){
 const G=heroShapes(type,look),g=new THREE.Group(),body=new THREE.Group();g.add(body);
 const skin=mesh(body,G.body,material);
 const at=(parent,geometry,x,y,z)=>{const m=mesh(parent,geometry,material);m.position.set(x,y,z);return m};
 const legs=[-.11,.11].map(x=>at(body,G.leg[0],x,.24,0)),arms=[-.27,.27].map(x=>at(body,G.arm[0],x,.5,0));
 const ears=G.ears.map(p=>at(body,p,0,0,0)),lids=at(body,G.body,0,0,0),tail=at(body,G.tail[0],0,0,0),tails=[tail]; // lids = the closed eyes of the cute ones
 G.tail.slice(1).forEach((p,i)=>tails.push(at(tails[i],p,0,type===1||type===4?.2:type===5?[.17,.21][i]:.17,0)));
 const glass=mesh(body,ball,glassMaterial,false);glass.renderOrder=2;
 const q={type,g,body,skin,tail,tails,ears,legs,arms,lids,material,glass,gait:0,step:0,spin:0,lean:0};
 heroDress(q,look);return q
}
// Paint for a runner: lit() with flat pixels from the picture (alpha is glow), and a bright edge in the runner's colour.
// The outline is part of the same mesh: faces with 'grow' are blown up by half a pixel and moved back, so they are only seen round the whole runner.
const heroShine=`outgoingLight+=diffuseColor.rgb*(vEmit+pixelGlow);
{float most=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); // keep the colours rich in bright light
outgoingLight=max(mix(vec3(dot(outgoingLight,vec3(.3,.6,.1))),outgoingLight,1.1),0.)/(1.+.34*most);
if(vRim>.5)outgoingLight=edgeColor;}`;
const heroRim=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 grow;varying float vRim;uniform float edge;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRim=dot(grow,grow)*edge;transformed+=grow*edge*.011;')
 .replace('#include <project_vertex>','#include <project_vertex>\nif(vRim>.5)gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.+.45/length(mvPosition.xyz)),1.);')};
function heroPaint(edge,options){
 const m=lit({vertexColors:true,...options}),first=m.onBeforeCompile;
 m.onBeforeCompile=s=>{
  first(s);Object.assign(s.uniforms,edge);heroRim(s);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float edge;uniform vec3 edgeColor;varying float vRim;')
   .replace('#include <map_fragment>','vec4 pixel=texture2D(map,vMapUv);diffuseColor.rgb*=pixel.rgb;float pixelGlow=pixel.a*2.;')
   .replace('outgoingLight+=diffuseColor.rgb*vEmit;',heroShine)
 };
 m.customProgramCacheKey=()=>'hero';return m
}
// helmet: big glass pixels, clear in the middle, seen at the rim, with a few bright ones
const heroPane=`float side=1.-max(dot(q,v),0.),pane=.015+.05*step(.74,side)+.14*step(.87,side)+.3*step(.985,dot(q,normalize(vec3(-.62,.62,.48))));`;
function heroGlass(edge){
 const m=new THREE.MeshBasicMaterial({color:'#cfe8ff',transparent:true,depthWrite:false,fog:false});
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,edge);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 soft;varying vec3 vSoft,vAt;').replace('#include <fog_vertex>','vSoft=mat3(viewMatrix)*mat3(modelMatrix)*(dot(soft,soft)>.01?soft:normal);vAt=mvPosition.xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float edge;uniform vec3 edgeColor;varying vec3 vSoft,vAt;')
   .replace('#include <opaque_fragment>',`vec3 q=normalize(vSoft),v=normalize(-vAt);${heroPane}\noutgoingLight=mix(outgoingLight,edgeColor,.5*edge*step(.72,side));diffuseColor.a=pane*(.8+.4*edge);\n#include <opaque_fragment>`)
 };
 m.customProgramCacheKey=()=>'heroGlass';return m
}
// the runner in the maze
function heroModel(type){
 const own=new THREE.Color(heroes[type][2]),edge={edge:{value:1},edgeColor:{value:own.clone().lerp(new THREE.Color('#ffffff'),.25)}};
 const q=heroBuild(type,heroPaint(edge),heroGlass(edge),heroLook());
 // a soft pool of light on the floor, longer to the front: from the camera it lies behind the whole runner
 const pool=q.pool=mesh(q.g,new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),light(THREE.MeshBasicMaterial,{map:softDot,color:own.clone().lerp(new THREE.Color('#ffffff'),.25)}),false);
 pool.position.set(0,.03,.3);pool.scale.set(2.1,1,2.9);pool.renderOrder=1;
 q.edge=edge.edge;q.live=true;
 if(type===roster[0])mesh(q.g,geo,heroPaint(edge,{transparent:true}),false).visible=false; // keeps the see-through shader ready
 return q
}
// Ears and tail. Call it each frame after the body has moved. r is the round (not needed for a picture), t is seconds.
// All speeds are even numbers, so the pictures on the cards can loop.
function heroMotion(q,r,t,dt){
 if(q.live){ // settings work at once, also while paused
  const look=heroLook(),on=setting('heroLight');
  if(q.look!==look)heroDress(q,look);
  q.edge.value=on?1:0;q.pool.visible=on;q.pool.material.opacity=q.material.transparent?.45:.8;q.pool.position.y=.03-q.g.position.y
 }
 const run=q.gait,s=q.step,still=1-run,[le,ri]=q.ears,cute=q.look==='cute',turn=Math.max(-.7,Math.min(.7,q.spin*.05));
 const live=q.live&&r,spring=live&&setting('bounce'),lag=q.lag||=[0,0,0,0];
 if(spring)heroSpring(q,turn,Math.min(dt,.033));
 const side=spring?lag[0]:turn,drag=i=>spring?lag[i+1]:turn; // how far ears and each piece of the tail hang behind
 if(q.type===1){
  // a wave runs down the long tail, it swings out in turns
  const w=k=>Math.sin(t*2-k)*.34*still+Math.sin(s*.5-k)*.42*run;
  q.tails.forEach((m,i)=>m.rotation.set([-.95-.25*run,.55-.1*run,.45][i],0,w(i*.9)-drag(i)*.5));
  const flick=Math.max(0,Math.sin(t*2)-.93)*4*Math.sin(t*30);
  le.rotation.set(-.12-.22*run,0,.12+flick+side*.2);ri.rotation.set(-.12-.22*run,0,-.12+side*.2)
 }else if(q.type===2){
  // always happy
  const w=Math.sin(t*14)*(.45+.2*run);
  q.tails.forEach((m,i)=>m.rotation.set(i?.45:-.65-.15*run,0,(i?.6:1)*w-drag(i)*.4));
  const flap=run*(.42+.3*Math.sin(s*2))+still*(.1+.05*Math.sin(t*4));
  le.rotation.set(-.25*run,0,-flap+Math.min(0,side)*.6);ri.rotation.set(-.25*run,0,flap+Math.max(0,side)*.6)
 }else if(q.type===4){
  // calm and proud: a thin tail with a heavy tuft
  const w=k=>Math.sin(t*2-k)*.3*still+Math.sin(s*.5-k)*.36*run;
  q.tails.forEach((m,i)=>m.rotation.set([-1.15-.2*run,.5-.3*run,.55-.2*run][i],0,w(i*1.1)-drag(i)*.5));
  const flick=Math.max(0,Math.sin(t*2+1)-.93)*4*Math.sin(t*28);
  le.rotation.set(0,0,.18+flick);ri.rotation.set(0,0,-.18)
 }else if(q.type===5){
  // a heavy tail: up when it stands, long and low behind it while running, so the camera sees all of it
  const w=k=>Math.sin(t*2-k)*.26*still+Math.sin(s*.5-k)*.2*run;
  q.tails.forEach((m,i)=>m.rotation.set([-1.3-.25*run,.8-.88*run,.3-.12*run][i],0,w(i*.8)-drag(i)*.5));
  const flick=Math.max(0,Math.sin(t*2+2)-.93)*4*Math.sin(t*30);
  le.rotation.set(-.1-.25*run,0,.1+side*.2);ri.rotation.set(-.1-.25*run,0,-.1-flick+side*.2)
 }else{
  q.tail.rotation.set(0,0,Math.sin(t*6)*.25*still+Math.sin(s)*.3*run);
  const k=.06*Math.sin(t*4)*still+.12*Math.sin(s*2)*run;le.rotation.set(-.1*run,0,.05+k);ri.rotation.set(-.1*run,0,-.05-k)
 } const up=live?spring?q.hop:0:q.hop||0; // going up: ears and tail hang down a little, then swing up
 if(up){for(const e of q.ears)e.rotation.x-=up*.5;q.tails.forEach((m,i)=>m.rotation.x-=up*(.16-.05*i))}
 if(!cute)return;
 // blinks now and then, and has happy closed eyes after a win. Breathes softly while standing
 q.lids.visible=t%Math.PI>2.96||!!live&&state==='WON';
 if(live){const k=Math.sin(t*2)*.014*still;q.body.scale.x*=1-k*.6;q.body.scale.z*=1-k*.6;q.body.scale.y*=1+k}
}
// Springy running: a soft up and down with a little squash and stretch, and what hangs on the runner follows later.
function heroSpring(q,turn,dt){
 const run=q.gait,c=Math.cos(q.step),lift=c*c,b=q.body,lag=q.lag;
 // the spring runs after the gait: starting stretches the runner, stopping presses it down for a moment
 q.push??=run;q.pushed??=0;q.pushed+=((run-q.push)*210-q.pushed*15)*dt;q.push+=q.pushed*dt;
 q.fast=(q.fast||0)+((turn-lag[0])*170-(q.fast||0)*13)*dt;lag[0]+=q.fast*dt;
 for(let i=1;i<4;i++)lag[i]+=(lag[i-1]*1.15-lag[i])*(1-Math.exp(-dt*(22-i*3)));
 const k=((lift-.5)*.085+Math.max(-.5,Math.min(.5,run-q.push))*.16)*(run>.01||Math.abs(run-q.push)>.004?1:0)*(.3+.7*run);
 b.position.y+=(lift*.115-Math.abs(c)*.09)*run;b.scale.y*=1+k;b.scale.x*=1-k*.55;b.scale.z*=1-k*.55;
 q.hop=-Math.sin(q.step*2)*.34*run
}

// Pictures for the runner cards. Each animal gets a small looping film, drawn once and then only copied.
const filmFrames=40,filmTime=Math.PI,films={},filmSizes=[[100,100],[240,320]],filmWide=8; // small for the simple models, as big as a card for the detailed ones
let filmSet;
function filmStage(){
 const paint=(fragmentShader,more)=>new THREE.ShaderMaterial({vertexColors:true,vertexShader:`attribute float emit;attribute vec3 soft;varying vec3 n,c,at,whole;varying vec2 spot;varying float glow;
void main(){at=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);whole=mat3(modelMatrix)*soft;spot=uv;
#ifdef USE_COLOR
c=color;
#endif
glow=emit;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:'varying vec3 n,c,at,whole;varying vec2 spot;varying float glow;\n'+fragmentShader,...more});
 const set={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(24,1,.5,12),targets:filmSizes.map(([w,h])=>new THREE.WebGLRenderTarget(w,h,{samples:h>100?4:0})),bytes:filmSizes.map(([w,h])=>new Uint8Array(w*h*4)),
  // a key light, a cool rim light and hard steps, like pixel art
  solid:paint(`void main(){vec3 m=normalize(n);float k=max(dot(m,normalize(vec3(-.5,.8,.9))),0.),rim=max(dot(m,normalize(vec3(.8,.3,-.5))),0.);
k=floor(k*6.)/6.;vec3 v=c*(.34+.85*k+glow*.75)+vec3(.25,.35,.7)*rim*.5;gl_FragColor=vec4(pow(min(v,1.),vec3(.4545)),1.);}`),
  // the detailed ones: every pixel of the picture has one flat colour
  pixels:type=>{const m=paint(`uniform sampler2D map;uniform vec3 edgeColor;void main(){vec4 p=texture2D(map,spot);vec3 m=normalize(n);float k=max(dot(m,normalize(vec3(-.45,.7,.85))),0.);
k=floor(k*8.+.5)/8.;vec3 q=p.rgb*(vec3(.34,.33,.42)+vec3(.8,.78,.72)*k+p.a*1.1)+edgeColor*.12*max(m.x,0.);
gl_FragColor=vec4(pow(min(q,1.),vec3(.4545)),1.);}`);m.uniforms.map={value:null};m.uniforms.edgeColor={value:new THREE.Color(heroes[type][2])};return m},
  pane:paint(`void main(){vec3 q=normalize(whole),v=normalize(cameraPosition-at);${heroPane}gl_FragColor=vec4(vec3(.8,.93,1.),pane*1.2);}`,{vertexColors:false,transparent:true,depthWrite:false}),
  glass:paint('void main(){vec3 m=normalize(n);float k=pow(1.-max(m.z,0.),3.),s=step(.93,dot(m,normalize(vec3(-.55,.6,.6))));gl_FragColor=vec4(vec3(.8,.93,1.),k*.5+s*.6);}',{vertexColors:false,transparent:true,depthWrite:false})};
 set.camera.position.set(0,.95,3.2);set.camera.lookAt(0,.61,0);return set
}
function filmFrame(type,i,look){
 const s=filmSet||=filmStage(),k=look?1:0,[w,h]=filmSizes[k],f=films[type+look]||=(()=>{
  const c=document.createElement('canvas');c.width=w*filmWide;c.height=h*Math.ceil(filmFrames/filmWide);
  return {pen:c.getContext('2d'),sheet:c,done:[],q:heroBuild(type,look?s.pixels(type):s.solid,look?s.pane:s.glass,look)}
 })();
 if(f.done[i])return f;
 const t=i/filmFrames*filmTime,q=f.q,cute=look==='cute';
 q.g.rotation.y=.2+Math.sin(t*2)*.5;q.body.position.y=Math.abs(Math.sin(t*4))*.035;q.body.rotation.z=Math.sin(t*4)*.03;
 q.arms.forEach((l,k)=>l.rotation.set(Math.sin(t*4+k*3)*.15,0,(k?1:-1)*.16));
 if(cute){ // a happy little hop, soft on the ground
  const a=t*4%(Math.PI*2),up=Math.max(0,Math.sin(a)),land=a>Math.PI?Math.sin(Math.min(1,(a-Math.PI)/1.9)*Math.PI):0,k=.035*up-.06*land;
  q.body.position.y=up*.075;q.body.scale.set(1-k*.6,1+k,1-k*.6);q.hop=Math.cos(a)*(a<Math.PI?.3:-.12);q.body.rotation.z=Math.sin(t*2)*.035;
  q.arms.forEach((l,k)=>l.rotation.set(0,0,(k?1:-1)*(.22+.55*up)))
 }
 if(type===1)q.arms[0].rotation.set(0,0,(cute?-2.4:-2.5)+Math.sin(t*8)*.25); // the cat waves
 if(type===4)q.arms[1].rotation.set(-.35,0,.62+Math.sin(t*2)*.05); // the lion poses
 heroMotion(q,null,t,0);
 if(type>3){q.tail.rotation.z-=1.15;q.tails[1].rotation.z+=.3;q.tails[2].rotation.z+=.35} // tails to the side, so the card shows them
 if(type===1){q.tail.rotation.z-=.8;q.tails[1].rotation.z+=.3}
 const target=s.targets[k],bytes=s.bytes[k],before=renderer.getRenderTarget(),clear=renderer.getClearAlpha();
 s.camera.aspect=w/h;s.camera.fov=cute?25.5:24;s.camera.updateProjectionMatrix();s.scene.add(q.g);renderer.setRenderTarget(target);renderer.setClearAlpha(0);renderer.clear();renderer.render(s.scene,s.camera);
 renderer.readRenderTargetPixels(target,0,0,w,h,bytes);
 renderer.setRenderTarget(before);renderer.setClearAlpha(clear);s.scene.remove(q.g);
 const pic=f.pen.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const a=((h-1-y)*w+x)*4,b=(y*w+x)*4,k=bytes[a+3];if(!k)continue;
  for(let j=0;j<3;j++)pic.data[b+j]=bytes[a+j]*255/k;pic.data[b+3]=k
 }
 f.pen.putImageData(pic,i%filmWide*w,Math.floor(i/filmWide)*h);f.done[i]=true;return f
}
// draws one animal on a clear canvas of any size
function heroPortrait(c,type,t){
 if(!animals[type])type=1;
 const look=heroLook(),i=Math.floor((t/filmTime%1+1)%1*filmFrames)%filmFrames,f=filmFrame(type,i,look),[w,h]=filmSizes[look?1:0],g=c.getContext('2d'),k=Math.min(c.width,c.height)/h;
 g.clearRect(0,0,c.width,c.height);g.imageSmoothingEnabled=k<1;
 g.drawImage(f.sheet,i%filmWide*w,Math.floor(i/filmWide)*h,w,h,Math.round((c.width-w*k)/2),0,w*k,h*k)
}
