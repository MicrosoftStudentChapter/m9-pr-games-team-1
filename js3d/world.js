// Everything around the station. The player picks a sky, each one is an entry in skies below.
// All of it stands still in the world. Only the painted dome and the stars go along with the camera,
// because they are endlessly far away, and they never turn with it.
const skies=[
 {id:'original',name:'ORIGINAL'},{id:'v1',name:'VERSION 1'},{id:'beta',name:'V2 BETA'},{id:'saturn',name:'SATURN'},
 {id:'earth',name:'EARTH ORBIT'},{id:'mars',name:'RED MARS'},{id:'hole',name:'BLACK HOLE'},{id:'ice',name:'ICE PLANET'},
 {id:'belt',name:'ASTEROID BELT'},{id:'galaxy',name:'NEON GALAXY'},{id:'retro',name:'RETRO SUNSET'},{id:'moon',name:'MOON BASE'}
];
// applySky(id) switches at once, skyPreview(canvas,id) draws a small still picture
let applySky,skyPreview;
{
const fogEnd='gl_FragColor.rgb=mix(gl_FragColor.rgb,fogTint,hide);\n#include <colorspace_fragment>\n';
const fogTint={value:new THREE.Color()},hide={value:0},clock=shared.clock;
const shader=(uniforms,vertexShader,fragmentShader,more={})=>new THREE.ShaderMaterial({uniforms:{fogTint,hide,clock,...uniforms},vertexShader,
 fragmentShader:'uniform vec3 fogTint;uniform float hide,clock;\n'+fragmentShader,...more});
const local='varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const noiseCode=`
float hash(vec3 c){return fract(sin(dot(c,vec3(12.9,78.2,37.7)))*437.58);}
float soft(vec3 c){vec3 i=floor(c),f=fract(c);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float cloud(vec3 v){return soft(v)*.55+soft(v*2.1+4.)*.3+soft(v*4.3+9.)*.15;}
vec3 rgb(int h){vec3 c=vec3(h>>16&255,h>>8&255,h&255)/255.;return c*c;}
`;

const hillCode=`// a line of hills. terrace cuts them into steps, snow lies on the tops
float hillHeight(float az,float seed,float freq,float terrace){
 float m=cloud(vec3(sin(az)*freq,cos(az)*freq,seed));return terrace>0.?mix(m,floor(m*terrace)/terrace,.85):m;
}
float hillTop(float az,float seed,float freq,float foot,float high,float terrace){return foot+high*max(hillHeight(az,seed,freq,terrace)-.3,0.)*1.6;}
`;

// The dome is painted once into a cube picture, so even a rich sky costs almost nothing per frame.
// kind is the number of the sky, in the order of the list above.
const low={value:new THREE.Color()},mid={value:new THREE.Color()},neb={value:new THREE.Color()},base={value:new THREE.Color()},kind={value:0};
const painter=new THREE.Mesh(new THREE.SphereGeometry(5,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{low,mid,neb,base,kind},vertexShader:local,
fragmentShader:'varying vec3 p;uniform vec3 low,mid,neb,base;uniform int kind;'+noiseCode+`
const float N=111.4085; // 700 square pixels all the way round
vec3 dir(float az,float el){return vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));}
float away(float a,float b){return mod(a-b+3.14159,6.28318)-3.14159;}
`+hillCode+`void hills(inout vec3 c,float az,float el,float seed,float freq,float foot,float high,float terrace,float snow,vec3 dark,vec3 bright){
 float top=hillTop(az,seed,freq,foot,high,terrace);if(el>top)return;
 float slope=hillHeight(az,seed,freq,0.)-hillHeight(az+.02,seed,freq,0.),spot=hash(vec3(floor(az*N),floor(el*N),seed));
 float k=clamp(.45+slope*9.+(spot-.5)*.25,0.,1.);c=mix(dark,bright,floor(k*4.)/4.);
 if(terrace>0.)c*=.82+.18*step(.5,fract(el*38.));
 if(snow>0.)c=mix(c,bright*1.35,step(top-(.25+.5*hash(vec3(floor(az*N*.5),seed,1.)))*high*.3,el)*snow);
}
// spiral galaxy around the direction az,el
vec3 spiral(vec3 d,float az,float el,float size,float turn,float squash,vec3 inner,vec3 outer){
 vec3 f=dir(az,el),r=vec3(cos(az),0.,sin(az)),u=cross(r,f);float k=dot(d,f);if(k<.1)return vec3(0.);
 vec2 q=vec2(dot(d,r),dot(d,u))/k/size;q=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*q;q.y*=squash;
 float s=length(q),a=atan(q.y,q.x),arm=pow(.5+.5*cos(2.*a-log(s+.02)*4.6),1.6),dust=cloud(vec3(q*5.,3.));
 return mix(inner,outer,smoothstep(.05,.75,s))*exp(-s*3.)*(.12+1.5*arm*(.45+dust))+vec3(1.,.86,.8)*exp(-s*13.)*1.1;
}
void main(){vec3 d=normalize(p),c=base;
if(kind==1){ // version 1
 c=mix(mid,low,smoothstep(-.12,.5,d.y));vec3 q=floor(d*110.)/110.;
 float n=soft(q*4.)*.6+soft(q*9.)*.4;c+=neb*smoothstep(.5,.85,n)*.55;c=mix(base,c,smoothstep(-.22,.02,d.y));
}else if(kind==2){ // version 2 beta
 c=mix(mid,low,smoothstep(-.1,.75,abs(d.y+.2)));vec3 q=floor(d*130.)/130.;
 float n=soft(q*4.)*.6+soft(q*9.)*.4,m=soft(q*3.+7.)*.65+soft(q*13.)*.35,band=exp(-pow((q.y+.1+q.x*.28)*4.5,2.));
 c+=neb*smoothstep(.46,.85,n)*.46+neb*vec3(1.5,.6,1.1)*smoothstep(.55,.9,m)*.4+(neb*.5+.05)*band*(.35+n*.6);
}else if(kind==3){ // version 2
 c=mix(mid,low,smoothstep(-.12,.45,abs(d.y)));vec3 q=floor(d*130.)/130.;
 float n=soft(q*4.)*.6+soft(q*9.)*.4,m=soft(q*3.+7.)*.65+soft(q*13.)*.35,band=exp(-pow((q.y-.04+q.x*.16-q.z*.1)*4.5,2.));
 // every side of the sky has its own tint
 vec3 hue=mix(vec3(.75,1.05,1.3),vec3(1.5,.65,1.1),smoothstep(-.8,.8,q.x+q.z*.5));
 c+=neb*smoothstep(.46,.85,n)*.46+neb*hue*smoothstep(.5,.88,m)*.45+(neb*.35+.02)*band*(.3+n*.6);
}else if(kind>3){
 float az=(floor(atan(d.x,-d.z)*N)+.5)/N,el=(floor(asin(clamp(d.y,-1.,1.))*N)+.5)/N;d=dir(az,el);
 float up=max(el,0.),n=cloud(d*3.),m=cloud(d*5.+20.),grain=hash(vec3(floor(az*N),floor(el*N),7.));
 if(kind==4){ // over the earth, day in the east and night in the west
  float h=dot(d,normalize(vec3(0.,1.,.05)))+.06,v=max(-h,0.),day=smoothstep(-.55,.75,dot(normalize(d.xz),vec2(.87,-.5)));
  vec3 air=mix(rgb(0x123a78),rgb(0x58b4ff),day);
  if(h<0.){
   vec2 g=d.xz/(v+.07);float land=cloud(vec3(g*.6,1.)),puffs=cloud(vec3(g*1.1,5.)),wet=step(land,.52);
   vec3 sea=mix(rgb(0x0b3a86),rgb(0x2f86d8),exp(-v*7.)),soil=mix(rgb(0x3f8a4a),rgb(0xb49a5e),step(.6,land));
   vec3 lit=mix(mix(soil,sea,wet),vec3(.92),smoothstep(.5,.62,puffs)*.9);
   vec3 night=rgb(0x07122c)+rgb(0x101c3a)*smoothstep(.5,.62,puffs)+rgb(0xffb45a)*step(.985-.16*smoothstep(.5,.75,soft(vec3(g*2.6,9.))),grain)*(1.-wet)*step(.535,land)*1.1;
   c=mix(night,lit*.8,day);c=mix(c,air,exp(-v*26.)*.8);
  }else{
   c=rgb(0x03050f)+rgb(0x2b2f66)*exp(-pow((d.y-.35-d.x*.5)*3.5,2.))*n*.5;
   c+=air*(exp(-h*13.)*.55+exp(-h*55.)*.5)*(.35+.65*day)+rgb(0x3fd08a)*exp(-pow((h-.045)*55.,2.))*(1.-day)*.35;
   float s=max(dot(d,dir(1.05,.06)),0.);c+=rgb(0xffd9a0)*(pow(s,60.)*.5+pow(s,900.)*3.);
  }
 }else if(kind==5){ // mars at dusk, the sun has a blue glow there
  c=mix(rgb(0xb8714c),rgb(0x6a3630),smoothstep(0.,.32,up));c=mix(c,rgb(0x2c1620),smoothstep(.25,1.1,up));
  c*=.72+.5*cloud(vec3(d.x*2.5,el*17.,d.z*2.5));
  float s=max(dot(d,dir(-.85,.2)),0.);c=mix(c,rgb(0x9cc4dc),pow(s,45.)*.6+pow(s,8.)*.12);c=mix(c,vec3(1.,.98,.92),step(.9988,s));
  hills(c,az,el,1.,2.5,.012,.2,7.,0.,rgb(0x7a4436),rgb(0xa2614a));
  hills(c,az,el,6.,4.,.004,.13,6.,0.,rgb(0x54281f),rgb(0x94503a));
  hills(c,az,el,11.,9.,-.012,.06,0.,0.,rgb(0x3f1c18),rgb(0x7c3d2b));
  if(el<-.004)c=rgb(0x6e3626);
 }else if(kind==6){ // black hole in the north, cold gas on the other sides
  vec3 f=dir(-.3,.05),r=vec3(cos(-.3),0.,sin(-.3)),u=cross(r,f);float far=acos(clamp(dot(d,f),-1.,1.));
  c=rgb(0x05040d)+rgb(0x2a58a8)*smoothstep(.48,.75,m)*smoothstep(.7,2.,far)*.6+rgb(0x6a2f9a)*smoothstep(.47,.75,n)*smoothstep(.5,1.6,far)*.55;
  vec2 q=vec2(dot(d,r),dot(d,u)*2.4+dot(d,r)*.25);float s=length(q),a=atan(q.y,q.x)+log(s+.05)*2.4;
  float swirl=cloud(vec3(cos(a)*2.,sin(a)*2.,s*6.));
  c+=step(0.,dot(d,f))*mix(rgb(0xffa040),rgb(0x9a2a3a),smoothstep(.1,.9,s))*smoothstep(.36,.75,swirl)*exp(-s*2.3)*1.1;
  // a stream of gas pulled in from the east
  float path=el-.1-.09*sin(az*2.2-.4);c+=rgb(0xff8a4a)*exp(-pow(path*26.,2.))*smoothstep(1.9,.3,az)*step(-.3,az)*(.25+n)*.6;
 }else if(kind==7){ // ice planet at night, the northern lights are their own mesh
  c=mix(rgb(0x1d6676),rgb(0x0b2c4c),smoothstep(0.,.25,up));c=mix(c,rgb(0x050c22),smoothstep(.15,.9,up));
  vec3 o=dir(2.55,.24);float s=dot(d,o);vec3 side=(d-o*s)/.1225;
  c+=rgb(0x7fb6d8)*pow(max(s,0.),40.)*.25;
  c=mix(c,rgb(0xd6ecf6)*(.35+.65*step(-.25,dot(side,vec3(.7,.6,.2))))*(.75+.3*step(.45,cloud(side*3.+4.))),step(.9925,s));
  hills(c,az,el,3.,3.,.01,.26,0.,.9,rgb(0x1b4a66),rgb(0x4f8fae));
  hills(c,az,el,8.,6.,0.,.15,0.,.8,rgb(0x24587a),rgb(0x86bfd6));
  hills(c,az,el,13.,13.,-.012,.05,0.,0.,rgb(0x346c8a),rgb(0x86bace));
  if(el<-.004)c=rgb(0x4d87a2);
 }else if(kind==8){ // asteroid belt, dust in one plane
  float plane=el-.05*sin(az+.6),dusty=exp(-pow(plane*5.5,2.)),lane=cloud(vec3(d.x*4.,plane*30.,d.z*4.));
  float s=max(dot(d,dir(1.25,.12)),0.),warm=.35+.65*smoothstep(-.6,1.,cos(az-1.25));
  c=rgb(0x0b0a12)+rgb(0x1e3a5c)*smoothstep(.45,.75,n)*(1.-warm)*.9;
  c+=mix(rgb(0x7a5a48),rgb(0xd89a58),warm)*dusty*(.08+lane*.55)*warm;
  // far rocks are single pixels
  c+=mix(rgb(0x8a7a70),rgb(0xffd6a0),warm)*step(.99-dusty*.03,grain)*dusty*.55;
  c+=rgb(0xffc878)*(pow(s,14.)*.28+pow(s,160.)*.6)+vec3(1.,.95,.8)*step(.9972,s);
 }else if(kind==9){ // neon galaxy
  c=mix(rgb(0x1c0a48),rgb(0x070318),smoothstep(0.,.8,abs(el)));
  float pink=smoothstep(.47,.72,cloud(d*3.1+11.)),cyan=smoothstep(.48,.72,cloud(d*2.6+31.))*(1.-pink*.85);
  c+=rgb(0x18c8e8)*cyan*.42*(.35+m)+rgb(0xf02aa8)*pink*.45*(.35+n)+rgb(0x6a3cff)*smoothstep(.45,.8,m)*.35*(1.-.7*max(pink,cyan));
  c+=rgb(0xffffff)*step(.994,grain)*(cyan+pink)*.6;
  c+=spiral(d,-.32,.13,.62,.32,2.7,rgb(0xff8ae0),rgb(0x2ab8ff))*1.05;
  c+=spiral(d,2.5,.15,.3,-.6,2.2,rgb(0xffe08a),rgb(0xff4a8a))*.9+spiral(d,1.35,.2,.2,.9,1.6,rgb(0x9affe0),rgb(0x3a7aff))*.8;
  c=c*.95/(1.+c*.35);
 }else if(kind==10){ // retro sunset
  float glow=.5+.5*cos(az+.25);
  c=mix(mix(rgb(0xb02468),rgb(0xff7440),glow),rgb(0x8a1c78),smoothstep(0.,.13,up));c=mix(c,rgb(0x3a1070),smoothstep(.08,.34,up));c=mix(c,rgb(0x0c0628),smoothstep(.25,.95,up));
  c*=.62+.3*glow;
  vec2 q=vec2(away(az,-.25),el-.115);float r=length(q);
  c+=rgb(0xff5a8a)*exp(-r*5.)*.4;
  if(r<.185&&(q.y>.05||fract(q.y*26.)>.18+.55*smoothstep(.05,-.15,q.y)))c=mix(rgb(0xff3d8a),rgb(0xffd84a),smoothstep(-.13,.15,q.y));
  q=vec2(away(az,2.6),el-.15);r=length(q);if(r<.075)c=mix(rgb(0x38d8e8),rgb(0x6a2ab0),step(.5,fract(q.y*22.+q.x*4.)))*(.4+.6*step(-.02,q.x+q.y));
  hills(c,az,el,4.,4.,.006,.17,0.,0.,rgb(0x1c0a48),rgb(0x3a1670));
  // neon line on the ridge
  float top=hillTop(az,4.,4.,.006,.17,0.);if(el<=top&&el+1.01/N>top)c=rgb(0x38e8ff)*.9;
  if(el<-.004)c=rgb(0x2a0c50);
 }else{ // moon base, the earth is up
  c=rgb(0x04050c)+rgb(0x3a3f78)*exp(-pow((d.y-.3+d.x*.35-d.z*.2)*3.6,2.))*(.1+n*.6);
  vec3 o=dir(-.38,.185);float s=dot(d,o);vec3 side=(d-o*s)/.135;
  c+=rgb(0x3f8aff)*pow(max(s,0.),70.)*.35;
  if(s>0.&&dot(side,side)<1.){vec3 g=side*1.7-o*sqrt(1.-dot(side,side))*1.7;float land=cloud(g*1.6+2.),puffs=cloud(g*vec3(2.,4.,2.)+8.);
   c=mix(land>.52?rgb(0x4f9a50):rgb(0x1f62c0),vec3(.95),smoothstep(.52,.6,puffs));c*=.12+.95*smoothstep(-.35,.5,dot(side,vec3(.75,.5,0.)));}
  s=max(dot(d,dir(1.7,.22)),0.);c+=vec3(1.,.97,.9)*(step(.9985,s)*2.+pow(s,120.)*.5);
  hills(c,az,el,2.,2.6,.01,.16,0.,0.,rgb(0x3c3d4c),rgb(0x8a8b98));
  hills(c,az,el,9.,6.,-.004,.09,0.,0.,rgb(0x2b2c3a),rgb(0x74747f));
  if(el<-.004)c=rgb(0x62626e);
 }
}
gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),1.);}`}));
const darkroom=new THREE.Scene();darkroom.add(painter);
const cube=n=>new THREE.WebGLCubeRenderTarget(n,{depthBuffer:false});
const cubes=[cube(1024),cube(1024)],smallCube=cube(384),cameras=new Map();
let front=0,fade=1;
function paintDome(target){
 let c=cameras.get(target);if(!c)cameras.set(target,c=new THREE.CubeCamera(.1,20,target));c.update(renderer,darkroom)
}
const heaven=new THREE.Group();scene.add(heaven);
const old={value:cubes[1].texture},newest={value:cubes[0].texture},blendIn={value:1};
const dome=new THREE.Mesh(new THREE.SphereGeometry(90,24,16),shader({old,newest,blendIn},local,`varying vec3 p;uniform samplerCube old,newest;uniform float blendIn;
void main(){vec3 c=textureCube(newest,p).rgb;if(blendIn<1.)c=mix(textureCube(old,p).rgb,c,blendIn);
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*437.58)-.5)/300.; // hides colour steps
gl_FragColor=vec4(c*c,1.);${fogEnd}}`,{side:THREE.BackSide,depthWrite:false}));
dome.renderOrder=1;heaven.add(dome);

// Four layers of stars behind everything else. Near ones move a little when the camera slides, each one twinkles on its own.
const starPos=[],starCol=[],starKind=[],tint=new THREE.Color(),shift={value:new THREE.Vector3()},grain={value:1},cut_={value:-1},disc={value:new THREE.Vector4()},amount={value:1};
for(let i=0;i<3200;i++){
 const a=Math.random()*6.28,y=Math.random()*1.9-1,q=Math.sqrt(1-y*y),layer=i%40===0?3:i%12?i%3?0:1:2,v=[.5,.75,1,1.2][layer]*(.55+Math.random()*.45);
 starPos.push(205*Math.cos(a)*q,205*y,205*Math.sin(a)*q);starKind.push([.12,.4,1,1.4][layer]*2.4,[1.6,2.4,3.6,5.2][layer],Math.random()*6.28);
 tint.set(['#ffffff','#cfe0ff','#ffe6bf','#ffc9b0','#b4c8ff'][i%3+(i%7?0:2)]).multiplyScalar(v);starCol.push(tint.r,tint.g,tint.b)
}
const starGeo=new THREE.BufferGeometry();
for(const [k,list] of [['position',starPos],['tone',starCol],['kind',starKind]])starGeo.setAttribute(k,new THREE.Float32BufferAttribute(list,3));
const stars=new THREE.Points(starGeo,shader({shift,grain,cut:cut_,amount,disc},`attribute vec3 tone,kind;uniform vec3 shift;uniform vec4 disc;uniform float grain,clock,cut,amount;varying vec3 c;varying float big;
void main(){c=tone*(.78+.22*sin(clock*(.5+kind.z*.25)+kind.z*9.));big=kind.y>5.?1.:0.;
gl_Position=projectionMatrix*modelViewMatrix*vec4(position-shift*kind.x,1.);gl_PointSize=(kind.y+big*3.)*grain;
// no stars in front of hills or a painted sun, and fewer in a bright sky
if(position.y/205.<cut||dot(position/205.,disc.xyz)>disc.w||fract(kind.z*7.3)>amount)gl_Position=vec4(2.,2.,2.,1.);}`,`varying vec3 c;varying float big;
void main(){vec2 q=abs(gl_PointCoord-.5);if(big>.5&&min(q.x,q.y)>.13)discard; // the biggest ones are little crosses
gl_FragColor=vec4(c,1.-hide*1.2);
#include <colorspace_fragment>
}`,{transparent:true,depthWrite:false}));
stars.frustumCulled=false;stars.renderOrder=2;heaven.add(stars);
// slow meteors, one every few seconds
const trail=drawTexture(64,8,g=>{
 const a=g.createLinearGradient(0,0,64,0);a.addColorStop(0,'#ffffff00');a.addColorStop(.8,'#ffffff70');a.addColorStop(1,'#ffffff');g.fillStyle=a;g.fillRect(0,3,60,2);g.fillStyle='#fff';g.fillRect(58,2,5,4)
});
const meteors=[0,1,2].map(i=>{
 const m=new THREE.Mesh(new THREE.PlaneGeometry(23,2.8),new THREE.MeshBasicMaterial({map:trail,color:['#cfe8ff','#ffdcae','#d9c8ff'][i],transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));
 m.renderOrder=2;heaven.add(m);return m
});
const chance=n=>{const v=Math.sin(n*127.1)*437.58;return v-Math.floor(v)};
function fly(t,thick){
 meteors.forEach((m,i)=>{
  const turn=t/(11+i*4)+i*.37,n=Math.floor(turn)+i*50,k=(turn%1)/.55;m.visible=k<1;if(k>=1)return;
  // anywhere around the station, new path each time
  const a=chance(n)*6.283+(k-.5)*.45,e=.1+chance(n+.5)*.25-k*.13;
  m.position.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)).multiplyScalar(200);
  m.rotation.set(e,-a,-.28,'YXZ');m.material.opacity=Math.sin(Math.PI*k)*.8*(1-thick*.7)
 })
}


// ---- parts the skies are built from. Each builder adds to the group g of its sky ----
const unit=new THREE.SphereGeometry(1,48,32),ringGeo=new THREE.RingGeometry(8.2,15,96),lasting=new Set([unit,ringGeo,geo,ball]);
const colour=v=>({value:new THREE.Color(v)});
// modes: 0 bands, 1 craters, 2 clouds, 3 plain, 4 glowing cracks. air is the light around the edge
const planetMat=(colors,mode,sunSide,air='#000000')=>{
 const [a,b,c]=colors.map(colour);
 return shader({a,b,c,sunSide:{value:sunSide},mode:{value:mode},air:colour(air)},'varying vec3 p,n,e;void main(){p=position;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);e=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
'varying vec3 p,n,e;uniform vec3 a,b,c,sunSide,air;uniform int mode;'+noiseCode+`
void main(){float l=dot(normalize(n),sunSide);vec3 v=a;
if(mode==0){float y=floor(p.y*17.)/17.,k=.5+.5*sin(y*15.+sin(y*7.)*2.);v=mix(a,b,k);v=mix(v,c,step(.86,fract(y*5.3))*.8+smoothstep(.7,1.,abs(y))*.5);
 v*=1.-.5*smoothstep(.05,.1,p.y)*(1.-smoothstep(.2,.26,p.y));} // shadow of the ring
else if(mode<3){vec3 q=floor(p*15.)/15.;float k=soft(q*vec3(2.6,mode==1?2.6:6.,2.6)+3.)*.65+soft(q*7.)*.35;v=k<.46?a:k<.6?b:c;if(mode==1)v*=.82+.3*step(.35,soft(q*4.5+9.));}
else if(mode==4){vec3 q=floor(p*24.)/24.;v=mix(a,b,step(.5,soft(q*5.)));}
float k=mode==3?clamp(l*.8+.25,0.,1.):floor(clamp(l*.75+.35,0.,1.)*7.)/7.;v*=.1+1.12*k;
if(mode==4){vec3 q=floor(p*24.)/24.;v+=c*smoothstep(.07,0.,abs(soft(q*3.+2.)-.5))*1.2;}
v+=air*pow(1.-max(dot(normalize(n),normalize(e)),0.),2.5)*(.25+k);
gl_FragColor=vec4(v,1.);${fogEnd}}`)
};
// lit from the upper left, seen from the station
function sunFor(x,z){const v=new THREE.Vector3(12-x,0,8-z).normalize();return new THREE.Vector3(v.x*.6-v.z*.6,.5,v.z*.6+v.x*.6).normalize()}
function shine(g,x,y,z,size,color,opacity){
 const m=new THREE.Sprite(light(THREE.SpriteMaterial,{map:softDot,color,opacity}));m.position.set(x,y,z);m.scale.setScalar(size);m.renderOrder=2;g.add(m)
}
function planet(g,x,y,z,size,colors,mode,air){
 const m=new THREE.Mesh(unit,planetMat(colors,mode,sunFor(x,z),air));m.position.set(x,y,z);m.scale.setScalar(size);m.renderOrder=3;g.add(m);
 if(air)shine(g,x,y,z,size*3.3,air,.4);return m
}
const ringMat=(c0,c1)=>shader({c0:colour(c0),c1:colour(c1)},local,`varying vec3 p;uniform vec3 c0,c1;
void main(){float r=(length(p.xy)-8.2)/6.8,q=floor(r*26.)/26.;
float a=.55+.4*sin(q*37.)*sin(q*11.+1.);a*=smoothstep(0.,.08,r)*(1.-smoothstep(.94,1.,r));if(q>.6&&q<.68)a*=.08;
vec3 c=mix(c0,c1,.5+.5*sin(q*23.))*1.05;
// planet shadow on the ring
vec2 s=normalize(vec2(.75,.55));float along=dot(p.xy,s),off=abs(dot(p.xy,vec2(-s.y,s.x)));if(along>0.&&off<6.4)c*=.16;
gl_FragColor=vec4(c,a);${fogEnd}}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide});
const saturnPalette=['#f6dfae','#d9a866','#b9824a'];
function ringed(g,x,y,z,size,colors,tip=.36,roll=-.32){
 const all=new THREE.Group(),tilt=new THREE.Group(),ring=new THREE.Mesh(ringGeo,ringMat(colors[0],colors[1]));
 const globe=new THREE.Mesh(unit,planetMat(colors,0,new THREE.Vector3(-.62,.5,.6).normalize()));globe.scale.setScalar(6.6);
 ring.rotation.x=-Math.PI/2;tilt.add(globe,ring);tilt.rotation.set(tip,0,roll);globe.renderOrder=ring.renderOrder=3;
 all.add(tilt);all.position.set(x,y,z);all.scale.setScalar(size);all.lookAt(12,3.4,8);g.add(all)
}
const relay=[[geo,1.6,1.6,2.4,0,0,0,'#c9cde0',.2],[geo,1.2,1.2,.5,0,0,1.4,'#8b90a8',.2],[geo,.5,.5,.5,0,0,1.8,'#ff9f3d',.9],[geo,.2,1.6,.2,0,1.5,0,'#8b90a8',.2],[geo,1.8,.2,1.8,0,2.3,0,'#eef0fa',.3],[geo,.3,.3,.3,0,2.7,0,'#ff5a4a',1.6]];
for(const s of [-1,1])relay.push([geo,1,.2,.2,s*1.2,0,0,'#8b90a8',.2],[geo,3.6,.1,1.8,s*3.4,0,0,'#2360bd',.25],[geo,3.6,.12,.1,s*3.4,0,0,'#a9c8ff',.5],[geo,.1,.12,1.8,s*3.4,0,0,'#a9c8ff',.5]);
const relayGeo=bake(relay);lasting.add(relayGeo);
function satellites(g){
 const material=lit({vertexColors:true},'sky');
 for(const [x,y,z,a] of [[52,7,-8,.7],[-30,7,25,-.8]]){const m=mesh(g,relayGeo,material,false);m.position.set(x,y,z);m.rotation.set(.35,a,.2)}
}
// ground far below the station, which stands on legs. types: 0 dunes, 1 craters, 2 ice, 3 neon grid
const groundY=-7;
const groundMat=(type,a,b,edge)=>shader({a:colour(a),b:colour(b),edge:colour(edge),type:{value:type}},'varying vec3 w;void main(){vec4 v=modelMatrix*vec4(position,1.);w=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}',
'varying vec3 w;uniform vec3 a,b,edge;uniform int type;'+noiseCode+`
float crater(vec2 q,float size){vec2 i=floor(q/size),f=fract(q/size)-.5;float h=hash(vec3(i,size));f+=(vec2(hash(vec3(i,2.)),hash(vec3(i,3.)))-.5)*.4;
float r=.1+.2*h,d=length(f)/r;if(d>1.25||h<.3)return 0.;return d<.85?-.28+dot(f,vec2(-.7,.4))/r*.45:.3-dot(f,vec2(-.7,.4))/r*.3;}
void main(){float far=length(w.xz-vec2(12.,8.)),cell=far<45.?.5:far<90.?1.:2.;
vec2 q=floor(w.xz/cell+.01)*cell;float near=smoothstep(175.,50.,far),n=cloud(vec3(q*.09,1.)),speck=hash(vec3(q,4.));vec3 c;
if(type==0){float wave=sin(q.x*.35+q.y*.2+soft(vec3(q*.08,3.))*9.);c=mix(a,b,clamp(.45+wave*.3+(n-.5)*.9,0.,1.));c*=.93+.14*speck;if(speck>.985)c*=.5;}
else if(type==1){float k=crater(q,9.)+crater(q+40.,21.)+crater(q+9.,4.)*.7;c=mix(a,b,clamp(.45+k+(n-.5)*.6,0.,1.));c*=.93+.14*speck;}
else if(type==2){float k=abs(soft(vec3(q*.13,5.))-.5);c=mix(a,b,clamp(n*1.6-.3+speck*.12,0.,1.));c=mix(c,a*.55,smoothstep(.035,.015,k));}
else{vec2 g=abs(fract(w.xz/4.+.5)-.5)*4.,k=fwidth(w.xz),lines=smoothstep(k*1.2+.09,k*.3+.04,g)*min(vec2(1.),.35/k);
 float pulse=.55+.45*pow(.5+.5*sin(far*.16-clock*1.4),6.);c=mix(a,b,max(lines.x,lines.y)*pulse);near=smoothstep(185.,90.,far);}
c=mix(edge,c,near);
// shadow of the station
vec2 o=max(abs(w.xz-vec2(13.,9.))-vec2(12.5,8.5),0.);if(type<3)c*=.5+.5*smoothstep(0.,3.,length(floor(o*2.)/2.));
gl_FragColor=vec4(c,1.);${fogEnd}}`);
const legs=[];
for(const x of [1,23])for(const z of [1,15])legs.push([geo,1,6,1,x,-4.2,z,'#4a4e66',.08],[geo,1.3,.3,1.3,x,-3.2,z,'#8b90a8',.1],[geo,2.6,.5,2.6,x,groundY+.2,z,'#8b90a8',.1],[geo,.3,.3,.3,x,-1.9,z+(z>8?.6:-.6),'#ffcc45',1.4]);
function land(g,type,a,b,edge){
 const m=new THREE.Mesh(new THREE.CircleGeometry(200,64).rotateX(-Math.PI/2),groundMat(type,a,b,edge));m.position.set(12,groundY,8);m.renderOrder=1;g.add(m);
 mesh(g,bake(legs),lit({vertexColors:true},'sky'),false)
}
// black hole with its disc. The far side of the disc is bent up over the hole by its gravity
const holeMat=()=>shader({},local,'varying vec3 p;'+noiseCode+`
vec3 heat(float k){return mix(mix(rgb(0x7a1420),rgb(0xff6a1e),smoothstep(0.,.45,k)),rgb(0xfff0c8),smoothstep(.4,1.,k));}
void main(){vec2 q=(floor(p.xy*9.)+.5)/9.;q=mat2(.985,-.17,.17,.985)*q;float r=length(q),a=atan(q.y,q.x),glow=0.,cover=step(r,1.);
// halo of bent light
float s=(r-1.08)/(q.y>0.?.95:.5);glow+=step(0.,s)*exp(-s*2.6)*(.5+.6*soft(vec3(cos(a-clock*.5)*3.,sin(a-clock*.5)*3.,r*7.)))*(q.y>0.?1.:.6);
glow+=smoothstep(.07,0.,abs(r-1.06))*.9;
// disc in front
vec2 f=vec2(q.x,(q.y+.1)*6.5);float d=length(f);
if(q.y<.02||r>1.){float k=smoothstep(1.25,1.5,d)*exp(-(d-1.4)*.55)*smoothstep(5.2,3.6,d),t=atan(f.y,f.x);
 k*=.6+.8*soft(vec3(d*5.,cos(t-clock*(1.6/d))*2.5,sin(t-clock*(1.6/d))*2.5));glow=max(glow,k*1.15);cover=max(cover,min(1.,k*1.3));}
glow*=1.-.35*q.x/3.; // the side that comes towards us is brighter
glow=clamp(glow,0.,1.);gl_FragColor=vec4(heat(glow)*smoothstep(0.,.25,glow),max(step(r,1.),smoothstep(.03,.5,max(glow,cover*.4))));${fogEnd}}`,{transparent:true,depthWrite:false});
// northern lights all around, on a big open cylinder
const auroraMat=()=>shader({},local,'varying vec3 p;'+noiseCode+hillCode+`
void main(){float el=floor(atan(p.y,length(p.xz))*111.4)/111.4,az=(floor(atan(p.x,-p.z)*111.4085)+.5)/111.4085;vec2 o=vec2(sin(az),cos(az));vec3 c=vec3(0.);
if(el<max(hillTop(az,3.,3.,.01,.26,0.),hillTop(az,8.,6.,0.,.15,0.)))discard; // behind the mountains, same numbers as in the painter
for(int i=0;i<2;i++){float j=float(i),foot=.1+j*.1+.05*sin(az*(3.+j)+clock*.06+j*2.)+.05*soft(vec3(o*3.,clock*.05+j*5.)),v=el-foot;
 if(v<0.)continue;
 float rays=soft(vec3(o*26.,clock*.25+j*9.)),gate=smoothstep(.32,.62,soft(vec3(o*1.7,clock*.03+j*3.+1.)));
 c+=mix(rgb(0x3affa0),rgb(0x7a4aff),smoothstep(.02,.28,v))*smoothstep(0.,.02,v)*exp(-v*(6.5-3.*rays))*(.25+.95*rays)*gate*(.62-.18*j);}
gl_FragColor=vec4(c*(1.-hide),1.);
#include <colorspace_fragment>
}`,{transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending});
// snow or dust in the air around the station
const moteGeo=new THREE.BufferGeometry();lasting.add(moteGeo);
moteGeo.setAttribute('position',new THREE.Float32BufferAttribute(Array.from({length:1050},()=>Math.random()),3));
const moteMat=(color,wind,size)=>shader({grain,color:colour(color),wind:{value:new THREE.Vector3(...wind)},size:{value:size}},`uniform float clock,grain,size;uniform vec3 wind;varying float k;
void main(){vec3 v=fract(position+wind*clock)*vec3(70.,18.,58.)+vec3(-23.,-5.,-21.);vec4 m=modelViewMatrix*vec4(v,1.);gl_Position=projectionMatrix*m;
k=smoothstep(3.,7.,-m.z)*smoothstep(45.,20.,-m.z);gl_PointSize=clamp(size*18./max(-m.z,1.),1.,5.)*grain;}`,'uniform vec3 color;varying float k;void main(){gl_FragColor=vec4(color,k*.5*(1.-hide));\n#include <colorspace_fragment>\n}',{transparent:true,depthWrite:false});
function motes(g,...a){const m=new THREE.Points(moteGeo,moteMat(...a));m.frustumCulled=false;m.renderOrder=4;g.add(m)}
// asteroids
const rockGeo=(()=>{
 const rand=seedRandom(11),list=blob(3.2,2.4,2.7,(x,y,z)=>[(x*7+y*13+z*5&3)===0?'#6b5a50':(x+y*3+z)%5===0?'#a08a78':'#857164',.05]).filter(([x,y,z])=>x*x/9+y*y/5+z*z/7<.8||rand()<.45);
 return voxels(list,.32)
})();
lasting.add(rockGeo);
function rocks(g){
 const count=110,m=new THREE.InstancedMesh(rockGeo,lit({vertexColors:true},'sky'),count),rand=seedRandom(5),o=new THREE.Object3D();
 m.frustumCulled=false;g.add(m);
 const list=Array.from({length:count},(_,i)=>{const far=i<40?28+rand()*22:50+rand()*75;return {a:rand()*6.283,far,y:(rand()-.42)*far*.32,size:(.35+rand()*rand()*1.5)*(.7+far/60),v:(.6+rand())*.12/Math.sqrt(far),spin:rand()*6}});
 return t=>{
  // all of them drift the same way round, the near ones faster
  list.forEach((r,i)=>{const a=r.a+t*r.v;o.position.set(12+Math.cos(a)*r.far,r.y,8+Math.sin(a)*r.far);o.rotation.set(r.spin+t*.07,t*.05*(i%3-1)+r.spin,r.spin*2);o.scale.setScalar(r.size);o.updateMatrix();m.setMatrixAt(i,o.matrix)});
  m.instanceMatrix.needsUpdate=true
 }
}

// ---- the skies ----
// themed: takes the colours of the runner. fog: [colour, how much of it goes into the runner's fog].
// light: [from above, from below, sun]. stars: [how many, lowest height]. disc: [heading, height, size] of a sun or moon on the dome. view: [heading, tilt] of the small picture.
// build(g) may return move(t), called every frame, or {paint(theme)}, called for a new runner.
const looks={
 original:{themed:true,stars:[.42,-1],meteors:false,view:[.62,.1],build(g,th){
  const [a,b]=th.planet,ring=new THREE.Mesh(ringGeo,ringMat('#fff2c3','#ffe9a0')),all=new THREE.Group();
  const main=planet(g,34,6,-22,5,[a,a,a],3);ring.rotation.x=-1.2;ring.scale.setScalar(.62);ring.renderOrder=3;all.position.copy(main.position);all.add(ring);g.add(all);
  const more=[[-38,8,-14,3.2],[-10,9,52,4],[50,8,44,2.6]].map(([x,y,z,s])=>planet(g,x,y,z,s,[b,b,b],3));
  return {paint(th){main.material.uniforms.a.value.set(th.planet[0]);for(const m of more)m.material.uniforms.a.value.set(th.planet[1])}}
 }},
 v1:{themed:true,stars:[.5,-.15],meteors:false,view:[-.65,.12],build(g){ringed(g,-42,10.5,-62,1.5,saturnPalette)}},
 beta:{themed:true,view:[.3,.12],build(g){ringed(g,44,11,-88,1.9,saturnPalette)}},
 saturn:{themed:true,view:[-.3,.05],build(g){
  // Saturn in the north, a bit to the left of straight ahead, and a smaller world on each other side
  ringed(g,-20,8,-100,2.3,saturnPalette);satellites(g);
  const moon=planet(g,112,8,46,8.5,['#6d6a86','#938fae','#c4c0d8'],1),blue=planet(g,-30,7,104,11,['#1d4f9e','#2f86c9','#d8f1ff'],2,'#3f9aff');
  planet(g,-88,9,-32,7,['#7a2b2f','#b5493a','#e98a4e'],1,'#ff7a4a');return t=>{moon.rotation.y=t*.008;blue.rotation.y=t*.012}
 }},
 earth:{stars:[1,.005],disc:[1.05,.06,.06],fog:['#06142e',.45],light:['#dcebff','#3a5a90','#fff4e0'],view:[.55,-.02],build(g){
  satellites(g);const moon=planet(g,-70,22,-62,6,['#77767f','#a3a2ab','#d2d0d6'],1);return t=>{moon.rotation.y=t*.005}
 }},
 mars:{fog:['#3a1a14',.6],light:['#ffdcc4','#6a3a30','#ffd9b0'],stars:[.25,.28],meteors:false,view:[-.6,.06],build(g){
  land(g,0,'#6a3222','#b0603c','#944f3b');motes(g,'#e0a070',[.035,-.004,.012],2.4);
  const a=planet(g,70,36,-52,3.4,['#6a5650','#8d766c','#b09a8e'],1);planet(g,-20,44,100,2.2,['#6a5650','#8d766c','#b09a8e'],1);return t=>{a.rotation.y=t*.02}
 }},
 hole:{fog:['#120810',.5],light:['#ffe2cc','#3a3058','#ffcf9a'],view:[-.3,.03],build(g){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(10.4,5),holeMat());m.position.set(-20,10,-96);m.scale.setScalar(9);m.lookAt(12,3.4,8);m.renderOrder=3;g.add(m);
  shine(g,-21,10,-99,95,'#ff7a30',.35);
  const cracked=planet(g,108,10,30,8,['#231c2c','#3a2c3c','#ff6a2a'],4,'#ff6a2a');planet(g,-14,11,104,9,['#2c3f78','#4a6ab0','#a8c8ff'],2,'#5a8aff');planet(g,-92,8,14,4.5,['#4a3a62','#6a5688','#9a86b8'],1);
  return t=>{cracked.rotation.y=t*.01}
 }},
 ice:{fog:['#0d3142',.5],light:['#d8f4ff','#5f8fb0','#dff2ff'],disc:[2.55,.24,.13],stars:[.9,.2],view:[-.15,.16],build(g){
  land(g,2,'#41789a','#98c6da','#4d87a2');motes(g,'#ffffff',[.008,-.028,.005],2);
  const m=new THREE.Mesh(new THREE.CylinderGeometry(180,180,150,64,1,true).translate(0,75,0),auroraMat());m.position.set(12,0,8);m.renderOrder=3;g.add(m)
 }},
 belt:{fog:['#1d130e',.5],light:['#fff0dc','#5a4438','#ffd8a0'],disc:[1.25,.12,.09],stars:[.8,-1],view:[1,.04],build(g){
  const giant=planet(g,-60,14,-88,15,['#4c3a44','#6d5658','#a08070'],1,'#a07a5a');planet(g,-40,10,96,6.5,['#5a6a80','#8296ac','#c4d2dc'],1);
  const move=rocks(g);return t=>{move(t);giant.rotation.y=t*.006}
 }},
 galaxy:{fog:['#170838',.4],light:['#ecdcff','#5a2f8a','#ffd8f4'],view:[-.32,.08],build(g){
  planet(g,104,10,44,8,['#5a1fa8','#c22fb0','#ff9ae0'],0,'#ff4ac8');planet(g,-90,12,36,6,['#0d5a8a','#18a8c8','#a8fff0'],2,'#2ae0ff')
 }},
 retro:{fog:['#260a48',.5],light:['#ffd8f0','#5a2a9a','#ffb890'],disc:[-.25,.115,.19],stars:[.8,.22],view:[-.25,.08],build(g){land(g,3,'#12052e','#ff3dbc','#4a1c78')}},
 moon:{fog:['#12131c',.45],light:['#f2f4ff','#50526a','#fffaf0'],disc:[-.38,.185,.14],stars:[1,.13],view:[-.3,.09],build(g){
  land(g,1,'#4c4d5a','#a2a2ac','#62626e');ringed(g,96,15,18,.5,['#ffca57','#e09a3a','#c9772d'],.4,.35);planet(g,-8,18,104,3.4,['#c9772d','#ffca57','#e8a848'],0)
 }}
};
const lookOf=s=>looks[s.id],pickSky=id=>skies.find(s=>s.id===id)||skies.find(s=>s.id==='saturn'),themeNow=()=>themes[themeIndex()];
function make(s){
 const g=new THREE.Group(),out=lookOf(s).build(g,themeNow());
 return {s,g,move:typeof out==='function'?out:null,paint:out?.paint}
}
// give back everything the graphics card holds for a sky
function freeSky(o){
 o.g.removeFromParent();
 o.g.traverse(m=>{
  m.material?.dispose();if(m.isInstancedMesh)m.dispose();
  if(m.geometry&&!m.isSprite&&!lasting.has(m.geometry))m.geometry.dispose()
 })
}
// colours, stars, fog and light of a sky
const plainLight=[sky.color.getHex(),sky.groundColor.getHex(),sun.color.getHex()],mixIn=new THREE.Color();
function dress(s,th){
 const l=lookOf(s),[c,k]=l.fog||['#000000',0],from=l.light||plainLight;
 low.value.set(th.sky[0]);mid.value.set(th.sky[2]).lerp(low.value,.35);neb.value.set(th.neb).multiplyScalar(.5);base.value.set(th.bg);kind.value=skies.indexOf(s);
 [amount.value,cut_.value]=l.stars||[1,-1];
 const [az,el,wide]=l.disc||[0,0,0];disc.value.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el),wide?Math.cos(wide):2);
 fogClear.set(th.bg).lerp(mixIn.set(c),k);fogDense.set(th.bg).lerp(mixIn.set(th.neb),.15).lerp(mixIn.set(c),k*.8);
 sky.color.set(from[0]);sky.groundColor.set(from[1]);sun.color.set(from[2])
}
let now=null,paintedFor='';
const keyOf=s=>s.id+(lookOf(s).themed?themeIndex():'');
function develop(softly){
 dress(now.s,themeNow());now.paint?.(themeNow());
 const key=keyOf(now.s);if(key===paintedFor)return;paintedFor=key;
 // a new runner fades the sky over, a new sky is there at once
 front^=1;fade=softly?0:1;paintDome(cubes[front]);
 newest.value=cubes[front].texture;old.value=cubes[front^1].texture;blendIn.value=fade
}
applySky=id=>{
 const s=pickSky(id);if(now?.s===s)return;
 if(now)freeSky(now);
 now=make(s);scene.add(now.g);now.move?.(clock.value);develop(false);
 clearNow.copy(fogClear);denseNow.copy(fogDense);dirty=true
};

// Small pictures for the menu. They are taken with the real sky in a corner of the canvas,
// the game's own picture is drawn over it before anyone sees it.
const pics={},lens=new THREE.PerspectiveCamera(52,16/9,.1,230);let redraw=false;
function photo(s){
 const w=Math.min(480,canvas.width),h=Math.min(270,canvas.height),pic=document.createElement('canvas');pic.width=w;pic.height=h;
 const seen=scene.children.map(c=>[c,c.visible]),mine=now.s===s?now:make(s),was=[hide.value,blendIn.value,newest.value],size=renderer.getSize(new THREE.Vector2()),r=renderer.getPixelRatio();
 const [turn,tip]=lookOf(s).view,fogWas=scene.fog.color.clone();
 for(const c of scene.children)c.visible=c.isLight||c===heaven;
 if(mine!==now){scene.add(mine.g);mine.move?.(0)}mine.g.visible=true;
 dress(s,themeNow());mine.paint?.(themeNow());paintDome(smallCube);
 newest.value=smallCube.texture;blendIn.value=1;hide.value=0;scene.fog.color.copy(fogClear);grain.value=1;shift.value.set(0,0,0);
 lens.aspect=w/h;lens.updateProjectionMatrix();lens.position.set(12,5,8);lens.rotation.set(tip,-turn,0,'YXZ');lens.updateMatrixWorld();heaven.position.copy(lens.position);
 for(const m of meteors)m.visible=false;
 renderer.shadowMap.autoUpdate=false;renderer.setViewport(0,0,w/r,h/r);renderer.setScissor(0,0,w/r,h/r);renderer.setScissorTest(true);
 renderer.render(scene,lens);pic.getContext('2d').drawImage(canvas,0,canvas.height-h,w,h,0,0,w,h);
 renderer.setScissorTest(false);renderer.setViewport(0,0,size.x,size.y);renderer.shadowMap.autoUpdate=true;
 if(mine!==now)freeSky(mine);
 for(const [c,v] of seen)c.visible=v;
 dress(now.s,themeNow());[hide.value,blendIn.value,newest.value]=was;scene.fog.color.copy(fogWas);
 heaven.position.copy(camera.position);grain.value=r;dirty=true;
 if(!redraw){redraw=true;queueMicrotask(()=>{redraw=false;renderer.render(scene,camera)})}
 return pic
}
skyPreview=(c,id)=>{
 const s=pickSky(id),pic=pics[keyOf(s)]||=photo(s),k=Math.max(c.width/pic.width,c.height/pic.height),w=pic.width*k,h=pic.height*k;
 c.getContext('2d').drawImage(pic,(c.width-w)/2,(c.height-h)/2,w,h)
};
// the painted dome is lost when the graphics card is reset
canvas.addEventListener('webglcontextrestored',()=>{paintedFor='';develop(false)});

// station under the maze, wings and masts
const hull=[[geo,25.6,.7,17.6,12,-.56,8,'#2c2f48',.1],[geo,22,.8,14,12,-1.2,8,'#1f2136',.1]];
for(const x of [-1,25])for(const z of [3,12]){
 const s=x<0?-1:1;hull.push([geo,2,.14,.2,x+s*.4,-.4,z,'#8b90a8',.1]);
 for(let i=0;i<3;i++)hull.push([geo,1.7,.07,3.4,x+s*(2+i*1.9),-.4,z,i%2?'#1c4c9c':'#2360bd',.05],[geo,.06,.09,3.4,x+s*(2+i*1.9),-.39,z,'#a9c8ff',.4])
}
// masts, far enough out that the camera never hits one
for(const [x,z] of [[-1.5,-3.4],[25.5,-3.4],[12,-3.4],[-1.5,19.6],[25.5,19.6]])hull.push([geo,.14,.14,3.4,x,-.4,z<0?z+1.6:z-1.6,'#8b90a8',.1]),hull.push([geo,.16,3,.16,x,1,z,'#8b90a8',.1],[geo,.7,.08,.08,x,2.2,z,'#8b90a8',.1],[geo,.22,.22,.22,x,2.6,z,'#fff2c3',1.6]);
mesh(scene,bake(hull),lit({vertexColors:true}),false);
// astronauts
const S='#eef0fa',D='#8f96b5',O='#ff9f3d',man=[
 [geo,.5,.55,.34,0,0,0,S,.25],[geo,.44,.5,.24,0,.04,-.29,D,.2],[geo,.3,.16,.05,0,.04,.19,D,.2],[geo,.08,.06,.03,-.06,.05,.22,'#ff5a4a',1],[geo,.08,.06,.03,.06,.05,.22,'#5affc0',1],
 [geo,.52,.46,.46,0,.5,0,S,.25],[geo,.4,.28,.06,0,.5,.23,'#2a4a86',.5],[geo,.12,.07,.02,-.09,.57,.265,'#cfeaff',1],[geo,.54,.06,.36,0,-.2,0,O,.5],
 [geo,.17,.5,.19,-.38,.12,.1,S,.25,-.5,0,-.7],[geo,.17,.5,.19,.4,.2,.06,S,.25,.3,0,2.3],[geo,.18,.1,.2,-.53,-.03,.2,O,.4],[geo,.18,.1,.2,.56,.38,0,O,.4],
 [geo,.2,.5,.22,-.15,-.48,.05,S,.25,-.35],[geo,.2,.5,.22,.15,-.46,-.05,S,.25,.4],[geo,.22,.14,.3,-.15,-.72,.18,D,.2],[geo,.22,.14,.3,.15,-.7,-.12,D,.2]];
const crowd=8,men=new THREE.InstancedMesh(bake(man),lit({vertexColors:true},'sky'),crowd);
men.frustumCulled=false;scene.add(men);
const who=new THREE.Object3D();
function drift(t){
 for(let i=0;i<crowd;i++){
  const a=i/crowd*6.283+t*(.02+i%3*.005),out=1+i%3*.13;
  // slow rings around the station
  who.position.set(12+Math.cos(a)*18.5*out,[3.2,1.2,4.3,3.6][i%4]+Math.sin(t*.3+i*2)*.7,8+Math.sin(a)*13.5*out);
  who.rotation.set(t*.16+i,t*.21+i*2,Math.sin(t*.15+i)*1.1);
  // shrink if too close to the camera
  who.scale.setScalar((1.2+i%3*.2)*smooth((who.position.distanceTo(camera.position)-6)/6)+.001);
  who.updateMatrix();men.setMatrixAt(i,who.matrix)
 }
 men.instanceMatrix.needsUpdate=true
}
scenery.push({
 paint(){develop(true)},
 frame(t,dt,r,thick){
  if(fade<1)blendIn.value=fade=Math.min(1,fade+(dt||1)*2.5);
  heaven.position.copy(camera.position);fogTint.value.copy(scene.fog.color);hide.value=thick*.6;
  shift.value.set(camera.position.x-12,camera.position.y-10,camera.position.z-14);grain.value=renderer.getPixelRatio();
  if(lookOf(now.s).meteors===false)for(const m of meteors)m.visible=false;else fly(t,thick);
  now.move?.(t);men.visible=!!setting('astronauts');if(men.visible)drift(t)
 }
});
onSetting((k,v)=>{if(k==='sky')applySky(v)});
// one hidden part of every kind keeps its shader ready, so switching never waits for the graphics card
{
 const keep=new THREE.Group();keep.visible=false;scene.add(keep);
 for(const m of [planetMat(['#fff','#fff','#fff'],0,new THREE.Vector3(0,1,0)),ringMat('#fff','#fff'),groundMat(0,'#fff','#fff','#fff'),holeMat(),auroraMat(),lit({vertexColors:true},'sky')])keep.add(new THREE.Mesh(geo,m));
 keep.add(new THREE.Points(moteGeo,moteMat('#fff',[0,0,0],1)))
}
applySky(setting('sky'));
renderer.compile(scene,camera); // no shader hiccups later
// taking the pictures now also draws every kind of sky once, so the first switch in a round does not stutter
for(const s of skies)pics[keyOf(s)]=photo(s)
}
