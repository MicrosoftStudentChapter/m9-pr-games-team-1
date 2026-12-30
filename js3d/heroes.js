// the three animal astronauts: 1 Cyber = cat, 2 Glitch = dog, 3 Shadow = panda
// They face +z and are about 1.2 tall, feet at y 0. geo, ball, bake, voxels, mesh and lit are in render3d.js.
const animals={
 1:{fur:'#ff9838',dark:'#b8480f',pale:'#ffe8cc',suit:'#eefaff',shade:'#7f9fb4',limb:'#eefaff',glow:'#19d8ff',nose:'#ff7f9d'},
 2:{fur:'#8f4a20',dark:'#6e3414',pale:'#fff0da',suit:'#fff2f8',shade:'#a98aa0',limb:'#fff2f8',glow:'#ff3d98',nose:'#221418'},
 3:{fur:'#f6f5fb',dark:'#1b1824',pale:'#ffffff',suit:'#f1eefb',shade:'#332a4c',limb:'#211d2e',glow:'#a673ff',nose:'#1b1824'}
};
function heroParts(type){
 const a=animals[type],B=geo,u=.05,e=.08,f=.26,cells=(list,x,y,z)=>[voxels(list,u),1,1,1,x,y,z,null];
 // head, 9 x 7 x 8 cells. z>0 is the face, z<0 is what the camera sees
 const head=blob(type===3?4.5:4,3,3.5,(x,y,z)=>{
  const w=Math.abs(x);
  if(type===1)return [z>1&&y<0&&w<3?a.pale:z<1&&y>-2&&(w===0||w===2)||y>1&&w<3&&w!==1||w>3&&y===0?a.dark:a.fur,f];
  if(type===2)return [w<1&&y>-3||y<-1||z>2&&w<2?a.pale:a.fur,f];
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
 const ink='#100c1c';
 for(const s of [-1,1]){
  if(type===1)body.push([B,.075,.1,.03,s*.1,.82,.185,'#7dff9a',.7],[B,.03,.1,.02,s*.1,.82,.2,ink],[B,.02,.03,.02,s*.1+.02,.855,.205,'#ffffff',1],
   [B,.14,.012,.012,s*.2,.745,.18,'#ffffff',.6,0,0,s*.15],[B,.14,.012,.012,s*.2,.715,.18,'#ffffff',.6,0,0,-s*.12]);
  if(type===2)body.push([B,.075,.095,.03,s*.11,.835,.185,ink],[B,.03,.035,.02,s*.11+.015,.86,.2,'#ffffff',1]);
  if(type===3)body.push([B,.13,.15,.03,s*.105,.8,.18,a.dark,.05,0,0,s*.45],[B,.055,.065,.02,s*.095,.815,.2,'#ffffff',.7],[B,.035,.045,.02,s*.09,.81,.21,ink]);
 }
 if(type===1)body.push([B,.05,.035,.03,0,.765,.2,a.nose,.6],[B,.09,.015,.02,0,.725,.195,a.dark]);
 if(type===2)body.push([B,.2,.13,.12,0,.725,.21,a.pale,f],[B,.09,.06,.05,0,.77,.27,a.nose],[B,.07,.08,.03,0,.655,.25,'#ff6f8f',.5]);
 if(type===3)body.push([B,.15,.09,.05,0,.715,.185,'#ffffff',.25],[B,.07,.04,.03,0,.74,.21,a.nose],[B,.44,.13,.32,0,.485,0,a.dark,.05]); // black shoulders
 const out={body:bake(body)};
 // legs and arms, their origin is the hip and the shoulder
 out.leg=bake([[B,.15,.16,.17,0,-.11,0,a.limb,e],[B,.17,.09,.23,0,-.195,.02,type===3?a.dark:a.shade,e],[B,.17,.03,.23,0,-.14,.02,a.glow,.55]]);
 out.arm=bake([[B,.11,.24,.15,0,-.1,0,a.limb,e],[B,.13,.05,.17,0,-.14,0,a.glow,.5],[B,.13,.1,.17,0,-.24,.01,type===3?a.dark:a.fur,type===3?.05:.2]]);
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
  // black, with a thin edge that shows in front of dark walls
  return bake([[voxels(blob(2,2,1,(x,y)=>x*x+y*y>3?['#4b4365',.45]:['#1d1a27',.2]),u),1,1,1,0,0,0,null],[B,.11,.1,.02,0,-.01,.075,'#4a4260',.2]])
 });
 // tail in pieces, each one hangs on the one before
 const seg=(...c)=>bake(c.map(([w,h,y,color])=>[B,w,h,w,0,y,0,color,.32]));
 out.tail=type===1?[seg([.09,.1,.04,a.fur],[.095,.05,.115,a.dark],[.09,.07,.17,a.fur]),seg([.095,.05,.02,a.dark],[.09,.08,.08,a.fur],[.095,.05,.145,a.dark],[.09,.05,.19,a.fur]),seg([.09,.07,.03,a.fur],[.095,.05,.09,a.dark],[.09,.08,.15,a.fur],[.085,.09,.23,a.dark])]
  :type===2?[seg([.12,.2,.08,a.fur]),seg([.13,.1,.04,a.fur],[.13,.12,.14,a.pale],[.09,.05,.22,a.pale])]
  :[bake([[voxels(blob(1.4,1.4,1.4,()=>['#ffffff',.25]),.055),1,1,1,0,0,-.03,null]])];
 return out
}
const heroGeometry={};
function heroBuild(type,material,glassMaterial){
 const G=heroGeometry[type]||=heroParts(type),g=new THREE.Group(),body=new THREE.Group();g.add(body);
 mesh(body,G.body,material);
 const at=(parent,geometry,x,y,z)=>{const m=mesh(parent,geometry,material);m.position.set(x,y,z);return m};
 const legs=[-.11,.11].map(x=>at(body,G.leg,x,.24,0)),arms=[-.27,.27].map(x=>at(body,G.arm,x,.5,0));
 const ears=[-1,1].map((s,i)=>at(body,G.ears[i],...(type===1?[s*.135,.935,-.02]:type===2?[s*.215,.95,-.01]:[s*.2,1.0,-.02])));
 const tail=at(body,G.tail[0],0,type===3?.29:.25,type===3?-.19:-.2),tails=[tail];
 G.tail.slice(1).forEach((p,i)=>tails.push(at(tails[i],p,0,type===1?.2:.17,0)));
 const glass=mesh(body,ball,glassMaterial,false);glass.scale.set(.7,.62,.66);glass.position.y=.79;
 return {type,g,body,tail,tails,ears,legs,arms,material,glass,gait:0,step:0,spin:0,lean:0}
}
// same shape as the old runner() in render3d.js
function heroModel(type){
 return heroBuild(type,lit({vertexColors:true}),new THREE.MeshPhongMaterial({color:'#9fc8ff',specular:'#ffffff',shininess:90,transparent:true,opacity:.14,depthWrite:false}))
}
// Ears and tail. Call it each frame after the body has moved. r is the round (not needed for a picture), t is seconds.
// All speeds are even numbers, so the pictures on the cards can loop.
function heroMotion(q,r,t,dt){
 const run=q.gait,side=Math.max(-.7,Math.min(.7,q.spin*.05)),s=q.step,still=1-run,[le,ri]=q.ears;
 if(q.type===1){
  // a wave runs down the long tail, it swings out in turns
  const w=k=>Math.sin(t*2-k)*.34*still+Math.sin(s*.5-k)*.42*run;
  q.tails.forEach((m,i)=>m.rotation.set([-.95-.25*run,.55-.1*run,.45][i],0,w(i*.9)-side*.5));
  const flick=Math.max(0,Math.sin(t*2)-.93)*4*Math.sin(t*30);
  le.rotation.set(-.12-.22*run,0,.12+flick+side*.2);ri.rotation.set(-.12-.22*run,0,-.12+side*.2)
 }else if(q.type===2){
  // always happy
  const w=Math.sin(t*14)*(.45+.2*run);
  q.tails.forEach((m,i)=>m.rotation.set(i?.45:-.65-.15*run,0,(i?.6:1)*w-side*.4));
  const flap=run*(.42+.3*Math.sin(s*2))+still*(.1+.05*Math.sin(t*4));
  le.rotation.set(-.25*run,0,-flap+Math.min(0,side)*.6);ri.rotation.set(-.25*run,0,flap+Math.max(0,side)*.6)
 }else{
  q.tail.rotation.set(0,0,Math.sin(t*6)*.25*still+Math.sin(s)*.3*run);
  const k=.06*Math.sin(t*4)*still+.12*Math.sin(s*2)*run;le.rotation.set(-.1*run,0,.05+k);ri.rotation.set(-.1*run,0,-.05-k)
 }
}

// Pictures for the runner cards. Each animal gets a small looping film, drawn once and then only copied.
const filmSize=100,filmFrames=44,filmTime=Math.PI,films={};
let filmSet;
function filmStage(){
 const paint=(fragmentShader,more)=>new THREE.ShaderMaterial({vertexColors:true,vertexShader:`attribute float emit;varying vec3 n,c;varying float glow;
void main(){n=normalize(mat3(modelMatrix)*normal);
#ifdef USE_COLOR
c=color;
#endif
glow=emit;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:'varying vec3 n,c;varying float glow;\n'+fragmentShader,...more});
 const set={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(24,1,.5,12),target:new THREE.WebGLRenderTarget(filmSize,filmSize),bytes:new Uint8Array(filmSize*filmSize*4),
  // a key light, a cool rim light and hard steps, like pixel art
  solid:paint(`void main(){vec3 m=normalize(n);float k=max(dot(m,normalize(vec3(-.5,.8,.9))),0.),rim=max(dot(m,normalize(vec3(.8,.3,-.5))),0.);
k=floor(k*6.)/6.;vec3 v=c*(.34+.85*k+glow*.75)+vec3(.25,.35,.7)*rim*.5;gl_FragColor=vec4(pow(min(v,1.),vec3(.4545)),1.);}`),
  glass:paint('void main(){vec3 m=normalize(n);float k=pow(1.-max(m.z,0.),3.),s=step(.93,dot(m,normalize(vec3(-.55,.6,.6))));gl_FragColor=vec4(vec3(.8,.93,1.),k*.5+s*.6);}',{vertexColors:false,transparent:true,depthWrite:false})};
 set.camera.position.set(0,.95,3.2);set.camera.lookAt(0,.61,0);return set
}
function filmFrame(type,i){
 const s=filmSet||=filmStage(),f=films[type]||=(()=>{
  const c=document.createElement('canvas');c.width=filmSize*filmFrames;c.height=filmSize;
  return {pen:c.getContext('2d'),sheet:c,done:[],q:heroBuild(type,s.solid,s.glass)}
 })();
 if(f.done[i])return f.sheet;
 const t=i/filmFrames*filmTime,q=f.q;
 q.g.rotation.y=.2+Math.sin(t*2)*.5;q.body.position.y=Math.abs(Math.sin(t*4))*.035;q.body.rotation.z=Math.sin(t*4)*.03;
 q.arms.forEach((l,k)=>l.rotation.set(Math.sin(t*4+k*3)*.15,0,(k?1:-1)*.16));
 if(type===1)q.arms[0].rotation.set(0,0,-2.5+Math.sin(t*8)*.25); // the cat waves
 heroMotion(q,null,t,0);
 const before=renderer.getRenderTarget(),clear=renderer.getClearAlpha();
 s.scene.add(q.g);renderer.setRenderTarget(s.target);renderer.setClearAlpha(0);renderer.clear();renderer.render(s.scene,s.camera);
 renderer.readRenderTargetPixels(s.target,0,0,filmSize,filmSize,s.bytes);
 renderer.setRenderTarget(before);renderer.setClearAlpha(clear);s.scene.remove(q.g);
 const pic=f.pen.createImageData(filmSize,filmSize),n=filmSize;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=((n-1-y)*n+x)*4,b=(y*n+x)*4,k=s.bytes[a+3];if(!k)continue;
  for(let j=0;j<3;j++)pic.data[b+j]=s.bytes[a+j]*255/k;pic.data[b+3]=k
 }
 f.pen.putImageData(pic,i*n,0);f.done[i]=true;return f.sheet
}
// draws one animal on a clear canvas of any size
function heroPortrait(c,type,t){
 if(!animals[type])type=1;
 const i=Math.floor((t/filmTime%1+1)%1*filmFrames)%filmFrames,sheet=filmFrame(type,i),g=c.getContext('2d'),s=Math.min(c.width,c.height);
 g.clearRect(0,0,c.width,c.height);g.imageSmoothingEnabled=false;
 g.drawImage(sheet,i*filmSize,0,filmSize,filmSize,(c.width-s)/2,(c.height-s)/2,s,s)
}
