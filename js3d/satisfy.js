// Soft answers to everything: the wave of light, neat pops, the ribbon behind the runner and the gliding camera.
// Only pictures. Loaded before js3d/render3d.js, so everything of it is used inside functions only.
// satisfyInit() runs once at its end, satisfyFrame() every frame. All buffers are made once and used again.
let satisfyInit,satisfyFrame,popGem,softBurst,glide;
const rig={x:0,z:0,vx:0,vz:0,px:0,pz:0,roll:0,wide:0}; // what the gliding camera adds to the plain one
{
 const own=setting,still=()=>calm.matches,low=()=>own('quality')==='low';
 const out=k=>1-(1-k)**3,clamp=k=>Math.max(0,Math.min(1,k));
 // one step of a critically damped spring from value o[k] to 0, speed in o[v]
 const settle=(o,k,v,w,dt)=>{const e=Math.exp(-w*dt),j=(o[v]+w*o[k])*dt;o[v]=(o[v]-w*j)*e;o[k]=(o[k]+j)*e};
 // pale crystals get a deeper light on a bright day, or nobody would see it
 const deep=(c,k)=>c.set(crystals[k][3]).lerp(crystalDark.set(crystals[k][4]),.45*(arenaNow().day||0));
 let crystalDark,dayBeam,seen; // the round that everything belongs to
 // ---- wave of light, drawn by lit() in render3d.js
 const waves=[0,1].map(()=>({x:0,y:0,age:9}));let nextWave=0;
 function wave(x,y,color){
  if(!own('popWave'))return;
  const i=low()?0:nextWave++%2;Object.assign(waves[i],{x,y,age:0});shared.waveTint.value[i].set(color)
 }
 function drawWaves(dt){
  const on=own('popWave'),slow=still();let any=0;
  waves.forEach((q,i)=>{
   q.age+=dt;const k=q.age/(slow?1.1:.95),live=on&&k<1;if(live)any=1;
   // calm version: a glow that opens a little and fades, nothing runs across the picture
   shared.wave.value[i].set(q.x,q.y,slow?1+k:.3+8.7*(1-(1-clamp(k))**1.9),live?clamp(q.age*12)*(1-k)**1.15*(slow?.6:.68+.32*(arenaNow().day||0)):0)
  });
  shared.waveOn.value=any?slow||low()?1:2:0
 }
 // ---- flat rings and soft light circles on the floor, in one draw call
 let rings,bits,paper,popped,ribbon,cover;
 const blend=o=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,...o});
 const pulses=Array.from({length:4},()=>({x:0,y:0,age:9,size:1,color:new THREE.Color()}));let nextPulse=0;
 function pulse(x,y,color,size=1){const q=pulses[nextPulse++%4];q.x=x;q.y=y;q.age=0;q.size=size;q.color.set(color)}
 function ring(x,y,size,color,r,width,fill,alpha){
  const i=rings.count;rings.geometry.attributes.look.setXYZW(i,r,width,fill,alpha);rings.setColorAt(i,color);put(rings,x,.05,y,size,1,size)
 }
 // ---- sparkles: kind 'ring' opens like a flower, 'bag' flies on to the crystal bag, 'star' rises, 'paper' is confetti
 const pool=Array.from({length:150},()=>({kind:'',age:9,life:0,i:0,n:1,x:0,y:0,z:0,size:1,color:new THREE.Color()}));let nextBit=0;
 function bit(kind,i,n,x,y,z,life,size,color){
  const q=pool[nextBit++%pool.length];q.kind=kind;q.i=i;q.n=n;q.x=x;q.y=y;q.z=z;q.age=0;q.life=life;q.size=size;q.color.set(color)
 }
 function clear(){for(const q of pool)q.age=9;for(const q of pulses)q.age=9;for(const q of waves)q.age=9;pop.age=9;trail.num=0;trail.long=0}
 const renew=r=>{if(seen!==r){seen=r;clear()}};
 const pop={age:9,x:0,y:0};
 const bag={x:0,y:0,due:9};
 function aimBag(){
  const b=document.querySelector('#bag')?.getBoundingClientRect();
  // the stall demo has no bag: up and away
  if(b?.width){bag.x=(b.left+b.width/2)/innerWidth*2-1;bag.y=1-(b.top+b.height/2)/innerHeight*2;bag.due=0}
  else{bag.x=0;bag.y=1.15;bag.due=9}
 }
 function explode(r,x,y,geometry,tones,more){
  pop.x=x;pop.y=y;pop.age=0;popped.geometry=geometry;pulse(x,y,tones[0],1);aimBag();
  const n=(low()?6:10)+more;
  for(let i=0;i<n;i++)bit('bag',i,n,x,y,.95,.98,i%3===1?.8:1,tones[i%tones.length]);
  for(let i=0;i<=more;i++)bit('star',i,more+1,x,y,1.5,1,1,i%2?'#ffffff':'#ffd95a')
 }
 // called by shatter(): true = it is drawn here
 popGem=(r,x,y,color)=>{
  renew(r);const k=crystals.findIndex(c=>c[3]===color);
  if(k>=0)wave(x,y,deep(mixer,k));
  if(!own('popBits'))return false;
  if(k>=0)explode(r,x,y,gemModels[k],[color,'#ffffff',crystals[k][2]],Math.max(0,Math.min(5,r.combo)-1));
  else{pulse(x,y,color,1.1);for(let i=0;i<16;i++)bit('ring',i,16,x,y,.6,.8,1.1,i%2?'#ffffff':'#8fd8ff')}
  return true
 };
 // called by burst(): the same places, but in order
 softBurst=(r,x,y,color,num)=>{
  renew(r);const shield=color==='#8fd8ff'&&num===18;
  if(shield)wave(x,y,color);
  if(!own('popBits'))return false;
  if(shield)explode(r,x,y,shieldGeo,['#8fd8ff','#ffffff','#4aa8ff'],0);
  else if(num>=40&&state==='WON'){
   const tones=[...arenaNow().tops,...arenaNow().caps,heroes[r.p.hero][2],'#ffffff'],n=low()?30:still()?24:72;
   pulse(x,y,arenaNow().top);wave(x,y,heroes[r.p.hero][2]);
   for(let i=0;i<n;i++)bit('paper',i,n,x,y,.7,2.6,1.15,tones[i%tones.length])
  }else if(num>=40){pulse(x,y,heroes[r.p.hero][2],1.1);for(let i=0;i<14;i++)bit('ring',i,14,x,y,.55,1.1,1,i%2?'#ffffff':heroes[r.p.hero][2])}
  else{const n=num>=18?12:8;pulse(x,y,color,num>=18?1:.7);for(let i=0;i<n;i++)bit('ring',i,n,x,y,num>=18?.5:.3,.6,.85,i%2?'#ffffff':color)}
  return true
 };
 let right,up,goal,at,turn;
 function drawBits(dt){
  const calmly=still(),me=(film.r?film.view:seen).p;let flying=false;
  camera.updateMatrixWorld();right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1);
  bits.count=paper.count=0;
  for(const q of pool){
   if(q.age>=q.life)continue;
   q.age+=dt;const t=q.age;if(t>=q.life)continue;
   const a=(q.i+.5)/q.n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);let size=q.size,roll=0,thin=1,flat=false;
   if(q.kind==='bag'||q.kind==='star'){q.x=me.x;q.y=me.y} // pops stay with the runner, it is too fast for anything else
   if(q.kind==='ring'){
    const k=t/q.life,f=.25+.75*out(k),rad=(q.n>12?1.15:.8)*(calmly?.6:f);at.set(q.x+c*rad,q.z+.35*Math.sin(Math.PI*Math.min(1,k*1.1))*(calmly?0:1),q.y+s*rad);size*=Math.min(1,t*14)*(1-k*k)
   }else if(q.kind==='bag'){
    // a clean circle that faces the camera, then a curve up to the bag, one after the other
    const open=out(clamp(t/.3)),rad=.2+.68*open;at.set(q.x,q.z,q.y).addScaledVector(right,c*rad).addScaledVector(up,s*rad);size*=Math.min(1,t*16);
    if(calmly)size*=1-clamp((t-.3)/.5);
    else{
     const k=clamp((t-.22-.16*q.i/q.n)/.6),e=k*k*(1.6-.6*k);
     if(k>0){
      if(!flying){flying=true;goal.set(bag.x,bag.y,.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(2.6).add(camera.position)}
      turn.copy(at).addScaledVector(right,c*.9).addScaledVector(up,.5+s*.35);
      at.multiplyScalar((1-e)*(1-e)).addScaledVector(turn,2*e*(1-e)).addScaledVector(goal,e*e);size*=(1-e*.72)*(k>=1?0:1);
      if(k>=1&&!bag.due){bag.due=1;document.querySelector('#bag')?.animate?.([{scale:1},{scale:1.16,offset:.35},{scale:1}],{duration:320,easing:'ease-out'})}
     }
    }
   }else if(q.kind==='star'){
    const k=t/q.life,wait=clamp((t-q.i*.05)*9);at.set(q.x,q.z+.1+(calmly?.35:.75*out(k)),q.y).addScaledVector(right,(q.i-(q.n-1)/2)*.3);
    size*=1.1*wait*(1+.35*Math.sin(Math.PI*wait))*(1-clamp((k-.65)/.35))
   }else{
    // confetti: even fan (golden angle), up with a soft push, then it sails down
    const g=q.i*2.39996,far=.5+1.7*Math.sqrt((q.i+.5)/q.n),push=1-Math.exp(-3.4*t),sway=Math.sin(t*2.6+q.i)*.12*t;
    if(calmly)at.set(q.x+Math.cos(g)*far*.6,1.6-.25*t,q.y+Math.sin(g)*far*.6);
    else{at.set(q.x+Math.cos(g)*far*push+sway,.7+(1.5+(q.i*7%10)*.11)*push-.34*t*t,q.y+Math.sin(g)*far*push+sway);thin=.25+.75*Math.abs(Math.cos(t*4+q.i));roll=q.i+t*.8}flat=true
    size*=Math.min(1,t*12)*(1-clamp((t-q.life+.6)/.6))
   }
   if(size<.01)continue;
   spot.position.copy(at);spot.quaternion.copy(camera.quaternion);if(roll)spot.rotateZ(roll);spot.scale.set(size*thin,size,size);spot.updateMatrix();
   const m=flat?paper:bits;m.setColorAt(m.count,q.color);m.setMatrixAt(m.count++,spot.matrix)
  }
  spot.rotation.set(0,0,0);
  for(const m of [bits,paper])if(m.count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
  // the collected thing itself: grows quickly and is gone
  pop.age+=dt;const k=pop.age/(calmly?.3:.24);popped.visible=k<1;
  if(k<1){popped.position.set(me.x,.85+.95*out(k),me.y);popped.rotation.set(-.2,yaw+Math.PI,0,'YXZ');popped.scale.setScalar((popped.geometry===shieldGeo?.72:1)*(calmly?1.3*(1-k)+.001:k<.6?1.3+.2*out(k/.6):1.5*(1-((k-.6)/.4)**2)+.001))}
 }
 // ---- ribbon: the way of the last tiles, corners rounded by averaging
 const gap=.07,most=96,trail={x:new Float32Array(most+2),y:new Float32Array(most+2),num:0,long:0,power:0};
 const px=new Float32Array(most),py=new Float32Array(most);
 function drawRibbon(r,dt){
  const p=r.p,T=trail;
  if(film.r||state==='LOST'){T.num=0;T.long=0;ribbon.visible=false;return}
  if(!T.num||Math.hypot(p.x-T.x[0],p.y-T.y[0])>1.5){T.num=1;T.x[0]=p.x;T.y[0]=p.y;T.long=0}
  // points in even steps, newest first
  for(let d;(d=Math.hypot(p.x-T.x[0],p.y-T.y[0]))>=gap;){
   T.x.copyWithin(1,0,most);T.y.copyWithin(1,0,most);T.x[0]+=(p.x-T.x[0])*gap/d;T.y[0]+=(p.y-T.y[0])*gap/d;T.num=Math.min(most+1,T.num+1)
  }
  const boost=p.type===2&&p.active>0,run=inRun()&&p.moving,mult=Math.min(5,r.mult||1)-1,slow=still();
  const want=!run&&state!=='PAUSED'?0:slow?1.3:2.1+mult*.4+(boost?2:0);
  T.long+=(want-T.long)*(1-Math.exp(-dt*(want<T.long?5:3.5)));T.power+=((boost?1:mult*.16)-T.power)*(1-Math.exp(-dt*5));
  const f=Math.hypot(p.x-T.x[0],p.y-T.y[0])/gap,n=Math.min(most,T.num-1,Math.ceil(T.long/gap)+8);
  ribbon.visible=own('ribbon')&&T.long>.12&&n>3;if(!ribbon.visible)return;
  for(let i=0;i<n;i++){ // places at 0, 1, 2 ... steps behind the runner
   if(!i){px[0]=p.x;py[0]=p.y;continue}
   px[i]=T.x[i-1]+(T.x[i]-T.x[i-1])*(1-f);py[i]=T.y[i-1]+(T.y[i]-T.y[i-1])*(1-f)
  }
  const pos=ribbon.geometry.attributes.position,a=pos.array;let ox=0,oy=0,lx,ly;
  const mean=(list,i)=>{const w=Math.min(7,i,n-1-i);let s=0;for(let j=i-w;j<=i+w;j++)s+=list[j];return s/(2*w+1)};
  let x=mean(px,0),y=mean(py,0);
  for(let i=0;i<n;i++){
   const u=i<n-1?mean(px,i+1):x,v=i<n-1?mean(py,i+1):y,dx=u-(lx??x),dy=v-(ly??y),d=Math.hypot(dx,dy);
   if(d>1e-4){ox=-dy/d;oy=dx/d}
   const j=i*6;a[j]=x+ox*.25;a[j+1]=.045;a[j+2]=y+oy*.25;a[j+3]=x-ox*.25;a[j+4]=.045;a[j+5]=y-oy*.25;
   lx=x;ly=y;x=u;y=v
  }
  pos.needsUpdate=true;ribbon.geometry.setDrawRange(0,(n-1)*6);
  const u=ribbon.material.uniforms;u.far.value=T.long;u.power.value=T.power;u.tint.value.set(heroes[p.hero][2])
 }
 // ---- crystal and shield that wait: slow float, even turn, a soft circle of light that breathes
 function drawWaiting(r,t){
  rings.count=0;
  const soft=own('popBits'),slow=still(),dark=cover.value<.6;
  // added light cannot be seen on a bright day, so the beams are painted there: a solid core with a darker edge.
  // This does not hang on a setting, the next crystal has to be found at once
  const plain=!dark;
  for(const s of [prize,shieldItem])s.beam.material.map=plain?dayBeam:softBeam;
  for(const s of [prize,shieldItem])for(const m of [s.beam.material,s.glare.material])m.blending=plain?THREE.NormalBlending:THREE.AdditiveBlending;
  for(const m of shieldItem.mats)m.color.set(plain?'#8fd8ff':'#bfe8ff');
  if(plain)for(const n of [...r.gems,...r.flights.map(f=>f.n)]){
   // thin and light close by, wide and solid far away
   const far=clamp((Math.hypot(prize.g.position.x-r.p.x,prize.g.position.z-r.p.y)-1.5)/6);
   deep(prize.beam.material.color,[...r.used].indexOf(n));prize.beam.material.opacity=.45+.55*far;prize.beam.scale.x=.6+.7*far
  }
  if(!soft)return;
  // the turn stays a little longer on the face than on the thin side
  const spin=a=>a-.36*Math.sin(2*a),beat=slow?.5:.5+.5*Math.sin(t*2.1);
  const wait=(s,x,y,color,a)=>{
   const high=.76+(slow?0:.07*Math.sin(t*1.7));s.g.position.y=high;s.m.rotation.set(-.12,slow?yaw+Math.PI:spin(a),0,'YXZ');s.base.visible=false;s.beam.position.y=.3;
   ring(x,y,2.2,color,.56+.1*beat,.075,.75,.62+.3*beat)
  };
  for(const g of r.gems){const [x,y]=point(g);wait(prize,x,y,deep(mixer,[...r.used].indexOf(g)),t*1.25)}
  if(r.shield!=null)wait(shieldItem,...point(r.shield),mixer.set('#8fd8ff'),t*1.05)
 }
 let white;
 function drawPulses(dt){
  for(const q of pulses){
   if(q.age>=.6)continue;q.age+=dt;const k=q.age/.6;if(k>=1||!own('popBits'))continue;
   ring(q.x,q.y,1.9*q.size,q.color,still()?.4:.15+.75*out(k),.09*(1-k*.5),0,(1-k)**1.2)
  }
  if(rings.count){rings.instanceMatrix.needsUpdate=rings.instanceColor.needsUpdate=rings.geometry.attributes.look.needsUpdate=true}
 }
 // ---- gliding camera. s is swing in render3d.js, it keeps the heading
 const ways=[1,0,-1,0];
 glide=(s,p,dt,snap)=>{
  if(snap){Object.assign(rig,{x:0,z:0,vx:0,vz:0,px:0,pz:0,roll:0,wide:0,tilt:0});return}
  if(!dt)return;
  const calmly=still(),run=inRun()&&p.moving,speed=run?powers[p.type][2]*(p.type===2&&p.active?1.62:1):0;
  // the turn that comes next: a glance into the new corridor, and off it goes a blink before the corner
  let want=face(p.d);
  if(run&&p.wish!=null&&p.next!==null&&p.wish%2!==p.d%2&&graph[p.next][p.wish]!=null){
   const left=(1-p.progress)/speed;if(left<.045)want=face(p.wish);else if(!calmly&&left<.3)want+=wrap(face(p.wish)-want)*.06*(1-left/.3)
  }
  // shortest way round, but keep going if it is already swinging that way
  const lead=s.at+s.spin*.05,o={e:s.at-lead-wrap(want-lead),v:s.spin};s.goal=s.soft=s.at-o.e;
  settle(o,'e','v',21,dt);s.at=s.goal+o.e;s.spin=o.v;s.d=-1;
  // the place trails softly when the speed changes and has no lag at an even speed
  const vx=dirs[p.d][0]*speed,vz=dirs[p.d][1]*speed;
  rig.vx-=vx-rig.px;rig.vz-=vz-rig.pz;rig.px=vx;rig.pz=vz;settle(rig,'x','vx',11,dt);settle(rig,'z','vz',11,dt);
  rig.roll+=((calmly?0:Math.max(-.035,Math.min(.035,s.spin*.0045)))-rig.roll)*(1-Math.exp(-dt*9));
  rig.wide+=((calmly||!run?0:clamp((speed-5)/4.6))-rig.wide)*(1-Math.exp(-dt*3))
 };
 // ---- set up and run
 satisfyInit=()=>{
  [right,up,goal,at,turn]=[0,1,2,3,4].map(()=>new THREE.Vector3());white=new THREE.Color('#ffffff');crystalDark=new THREE.Color();
  // 16 pixels wide: light middle, colour, darker edge, soft glow. Strong below, clear at the top
  dayBeam=drawTexture(16,64,g=>{for(let y=0;y<64;y++)for(let x=0;x<16;x++){
   const d=Math.abs(x-7.5),[c,a]=d<2?[255,1]:d<3?[120,.9]:[235,.34*(1-(d-3)/5)];g.fillStyle=`rgba(${c},${c},${c},${a*Math.min(1,(y+1)/44)})`;g.fillRect(x,y,1,1)}});
  dayBeam.magFilter=THREE.NearestFilter;cover={value:1};
  const paint='vec3 c=linearToOutputTexel(vec4(tone,1.)).rgb;gl_FragColor=vec4(c*a,a*cover);';
  const quad=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);quad.setAttribute('look',new THREE.InstancedBufferAttribute(new Float32Array(32),4));
  rings=new THREE.InstancedMesh(quad,blend({uniforms:{cover},
   vertexShader:'attribute vec4 look;varying vec4 l;varying vec2 p;varying vec3 tone;varying float cells;void main(){l=look;p=position.xz*2.;tone=instanceColor;cells=length(instanceMatrix[0].xyz)*9.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
   // l: radius, width, light inside, strength. Drawn in squares of 1/18 tile
   fragmentShader:`uniform float cover;varying vec4 l;varying vec2 p;varying vec3 tone;varying float cells;void main(){
float d=length((floor(p*cells)+.5)/cells),a=max(step(abs(d-l.x),l.y),l.z*floor(clamp(1.-d/max(l.x,.01),0.,1.)*4.+.8)/4.*.6)*l.w;if(a<.01)discard;${paint}}`}),8);
  rings.setColorAt(0,mixer.set('#fff'));
  // a little star: nine pixels and four tips. Confetti is square
  const star=[[2,0],[-2,0],[0,2],[0,-2]];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)star.push([i,j]);
  const shape=new THREE.MeshBasicMaterial({fog:false,toneMapped:false});
  bits=new THREE.InstancedMesh(voxels(star.map(([x,y])=>[x,y,0,'#fff']),.045),shape,pool.length);paper=new THREE.InstancedMesh(new THREE.BoxGeometry(.1,.1,.02),shape,pool.length);
  bits.setColorAt(0,mixer);paper.setColorAt(0,mixer);
  const line=new THREE.BufferGeometry(),side=new Float32Array(most*4),index=[];
  for(let i=0;i<most;i++){side.set([i*gap,1,i*gap,-1],i*4);if(i<most-1)index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
  line.setAttribute('position',new THREE.BufferAttribute(new Float32Array(most*6),3).setUsage(THREE.DynamicDrawUsage));line.setAttribute('way',new THREE.BufferAttribute(side,2));line.setIndex(index);
  ribbon=new THREE.Mesh(line,blend({side:THREE.DoubleSide,uniforms:{cover,far:{value:1},power:{value:0},tint:{value:new THREE.Color()}},
   vertexShader:'attribute vec2 way;varying vec2 w;void main(){w=way;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   // steps of 1/16 tile along, 1/32 across. Strong at the runner, thin and clear at the end
   fragmentShader:`uniform float cover,far,power;uniform vec3 tint;varying vec2 w;void main(){
float s=(floor(w.x*16.)+.5)/16.,k=s/far,u=(floor(abs(w.y)*8.)+.5)/8.,wide=sqrt(max(0.,1.-k))*(.62+.3*power)*smoothstep(0.,.3,s);
if(k>1.||u>wide)discard;
float mid=step(u,wide*.45),a=(.5+.4*mid+.12*power)*floor((1.-k)*6.+1.)/6.;vec3 tone=mix(tint,vec3(1.),mid*(.35+.3*power));a=min(a,1.);${paint}}`}));
  popped=mesh(scene,gemModels[0],pickMat,false);popped.visible=ribbon.visible=false;
  for(const m of [rings,bits,paper,ribbon]){if(m.isInstancedMesh)m.count=0;m.frustumCulled=false;scene.add(m)}
  ribbon.renderOrder=1;rings.renderOrder=1
 };
 satisfyFrame=(v,t,dt)=>{
  if(!rings)return;
  renew(round);cover.value=.2+.72*(arenaNow().day||0);
  if(!own('popBits')){for(const q of pool)q.age=9;pop.age=9}
  drawWaves(dt);drawWaiting(v,t);drawPulses(dt);drawBits(dt);drawRibbon(v,dt)
 }
}
