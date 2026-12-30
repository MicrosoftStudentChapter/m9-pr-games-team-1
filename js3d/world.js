// sky, stars, saturn, station and astronauts
{
const saturnPalette=['#f6dfae','#d9a866','#b9824a'];
const skyFog='gl_FragColor.rgb=mix(gl_FragColor.rgb,fogTint,hide);';
const fogTint={value:new THREE.Color()},hide={value:0};
const shader=(uniforms,vertexShader,fragmentShader,more={})=>new THREE.ShaderMaterial({uniforms:{fogTint,hide,...uniforms},vertexShader,
 fragmentShader:'uniform vec3 fogTint;uniform float hide;\n'+fragmentShader,...more});
const local='varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

// sky
const heaven=new THREE.Group();scene.add(heaven);
const low={value:new THREE.Color()},mid={value:new THREE.Color()},neb={value:new THREE.Color()};
const dome=new THREE.Mesh(new THREE.SphereGeometry(90,32,20),shader({low,mid,neb,high:shared.high,clock:shared.clock},local,`varying vec3 p;uniform vec3 low,mid,neb;uniform float high,clock;
float hash(vec3 c){return fract(sin(dot(c,vec3(12.9,78.2,37.7)))*437.58);}
float soft(vec3 c){vec3 i=floor(c),f=fract(c);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 d=normalize(p);
vec3 c=mix(mid,low,smoothstep(-.12,.45,abs(d.y)));
if(high>.5){vec3 q=floor(d*130.)/130.,s=q+vec3(clock*.002,0.,0.);
// two clouds and a bright band across them
float n=soft(s*4.)*.6+soft(s*9.)*.4,m=soft(s*3.+7.)*.65+soft(s*13.)*.35,band=exp(-pow((q.y-.04+q.x*.16-q.z*.1)*4.5,2.));
// every side of the sky has its own tint
vec3 hue=mix(vec3(.75,1.05,1.3),vec3(1.5,.65,1.1),smoothstep(-.8,.8,q.x+q.z*.5));
c+=neb*smoothstep(.46,.85,n)*.46+neb*hue*smoothstep(.5,.88,m)*.45+(neb*.35+.02)*band*(.3+n*.6);}
else c+=neb*.12;
gl_FragColor=vec4(c,1.);${skyFog}
#include <colorspace_fragment>
}`,{side:THREE.BackSide,depthWrite:false}));
dome.renderOrder=1;heaven.add(dome);
// Three layers of stars. Near ones move more when the camera slides, and each one twinkles on its own.
const starPos=[],starCol=[],starKind=[],tint=new THREE.Color(),shift={value:new THREE.Vector3()},grain={value:1};
for(let i=0;i<2400;i++){
 const a=Math.random()*6.28,y=Math.random()*1.9-1,q=Math.sqrt(1-y*y),layer=i%12?i%3?0:1:2,v=[.5,.75,1][layer]*(.55+Math.random()*.45);
 starPos.push(82*Math.cos(a)*q,82*y,82*Math.sin(a)*q);starKind.push([.12,.4,1][layer],[1.6,2.4,3.6][layer],Math.random()*6.28);
 tint.set(['#ffffff','#cfe0ff','#ffe6bf'][i%3]).multiplyScalar(v);starCol.push(tint.r,tint.g,tint.b)
}
const starGeo=new THREE.BufferGeometry();
for(const [k,list] of [['position',starPos],['tone',starCol],['kind',starKind]])starGeo.setAttribute(k,new THREE.Float32BufferAttribute(list,3));
const stars=new THREE.Points(starGeo,shader({shift,grain,clock:shared.clock},`attribute vec3 tone,kind;uniform vec3 shift;uniform float grain,clock;varying vec3 c;
void main(){c=tone*(.78+.22*sin(clock*(.5+kind.z*.25)+kind.z*9.));
gl_Position=projectionMatrix*modelViewMatrix*vec4(position-shift*kind.x,1.);gl_PointSize=kind.y*grain;}`,`varying vec3 c;
void main(){gl_FragColor=vec4(c,1.-hide*1.2);
#include <colorspace_fragment>
}`,{transparent:true,depthWrite:false}));
stars.frustumCulled=false;stars.renderOrder=2;heaven.add(stars);
// slow meteors, one every few seconds
const trail=drawTexture(64,8,g=>{
 const a=g.createLinearGradient(0,0,64,0);a.addColorStop(0,'#ffffff00');a.addColorStop(.8,'#ffffff70');a.addColorStop(1,'#ffffff');g.fillStyle=a;g.fillRect(0,3,60,2);g.fillStyle='#fff';g.fillRect(58,2,5,4)
});
const meteors=[0,1,2].map(i=>{
 const m=new THREE.Mesh(new THREE.PlaneGeometry(9,1.1),new THREE.MeshBasicMaterial({map:trail,color:['#cfe8ff','#ffdcae','#d9c8ff'][i],transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));
 m.renderOrder=2;heaven.add(m);return m
});
const chance=n=>{const v=Math.sin(n*127.1)*437.58;return v-Math.floor(v)};
function fly(t,thick){
 meteors.forEach((m,i)=>{
  const turn=t/(11+i*4)+i*.37,n=Math.floor(turn)+i*50,k=(turn%1)/.55;m.visible=k<1;if(k>=1)return;
  // anywhere around the station, new path each time
  const a=chance(n)*6.283+(k-.5)*.45,e=.1+chance(n+.5)*.25-k*.13;
  m.position.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)).multiplyScalar(78);
  m.rotation.set(e,-a,-.28,'YXZ');m.material.opacity=Math.sin(Math.PI*k)*.8*(1-thick*.7)
 })
}

// saturn
const saturn=new THREE.Group(),tilt=new THREE.Group();saturn.add(tilt);scene.add(saturn);
const [c0,c1,c2]=saturnPalette.map(c=>({value:new THREE.Color(c)})),sunSide={value:new THREE.Vector3(-.62,.5,.6).normalize()};
const globe=new THREE.Mesh(new THREE.SphereGeometry(6.6,48,32),shader({c0,c1,c2,sunSide},'varying vec3 p,n;void main(){p=position/6.6;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
`varying vec3 p,n;uniform vec3 c0,c1,c2,sunSide;
void main(){float y=floor(p.y*17.)/17.;
float k=.5+.5*sin(y*15.+sin(y*7.)*2.);vec3 c=mix(c0,c1,k);c=mix(c,c2,step(.86,fract(y*5.3))*.8+smoothstep(.7,1.,abs(y))*.5);
float l=dot(normalize(n),sunSide);l=floor(clamp(l*.75+.35,0.,1.)*7.)/7.;
float band=smoothstep(.05,.1,p.y)*(1.-smoothstep(.2,.26,p.y));
c*=(.1+1.15*l)*(1.-.5*band);
gl_FragColor=vec4(c,1.);${skyFog}
#include <colorspace_fragment>
}`));
const ring=new THREE.Mesh(new THREE.RingGeometry(8.2,15,96),shader({c0,c1},local,`varying vec3 p;uniform vec3 c0,c1;
void main(){float r=(length(p.xy)-8.2)/6.8,q=floor(r*26.)/26.;
float a=.55+.4*sin(q*37.)*sin(q*11.+1.);a*=smoothstep(0.,.08,r)*(1.-smoothstep(.94,1.,r));if(q>.6&&q<.68)a*=.08;
vec3 c=mix(c0,c1,.5+.5*sin(q*23.))*1.05;
// planet shadow on the ring
vec2 s=normalize(vec2(.75,.55));float along=dot(p.xy,s),off=abs(dot(p.xy,vec2(-s.y,s.x)));if(along>0.&&off<6.4)c*=.16;
gl_FragColor=vec4(c,a);${skyFog}
#include <colorspace_fragment>
}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide}));
ring.rotation.x=-Math.PI/2;tilt.add(globe,ring);tilt.rotation.set(.36,0,-.32);globe.renderOrder=ring.renderOrder=3;
// One fixed place in the north sky, a bit to the left of straight ahead. It never moves, the camera just turns past it.
saturn.position.set(-20,8,-100);saturn.scale.setScalar(2.3);saturn.lookAt(12,3.4,8);

// smaller worlds for the other three sides, also fixed
function world(x,y,z,size,colors,craters){
 const [a,b,c]=colors.map(v=>({value:new THREE.Color(v)}));
 // lit from the upper left, seen from the station
 const v=new THREE.Vector3(12-x,0,8-z).normalize(),side={value:new THREE.Vector3(v.x*.6-v.z*.6,.5,v.z*.6+v.x*.6).normalize()};
 const m=new THREE.Mesh(new THREE.SphereGeometry(size,40,26),shader({a,b,c,sunSide:side},`varying vec3 p,n;void main(){p=position/${size.toFixed(1)};n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
`varying vec3 p,n;uniform vec3 a,b,c,sunSide;
float hash(vec3 v){return fract(sin(dot(v,vec3(12.9,78.2,37.7)))*437.58);}
float soft(vec3 v){vec3 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 q=floor(p*15.)/15.;float k=soft(q*vec3(2.6,${craters?'2.6':'6.'},2.6)+3.)*.65+soft(q*7.)*.35;
vec3 v=k<.46?a:k<.6?b:c;${craters?'v*=.82+.3*step(.35,soft(q*4.5+9.));':''}
float l=floor(clamp(dot(normalize(n),sunSide)*.75+.35,0.,1.)*7.)/7.;
gl_FragColor=vec4(v*(.1+1.1*l),1.);${skyFog}
#include <colorspace_fragment>
}`));
 m.position.set(x,y,z);m.renderOrder=3;scene.add(m);return m
}
const worlds=[
 world(112,8,46,8.5,['#6d6a86','#938fae','#c4c0d8'],true),     // east: a grey moon
 world(-30,7,104,11,['#1d4f9e','#2f86c9','#d8f1ff'],false),    // south: a blue planet
 world(-88,9,-32,7,['#7a2b2f','#b5493a','#e98a4e'],true)       // west: a red one
];

// station under the maze, wings and masts
const hull=[[geo,25.6,.7,17.6,12,-.56,8,'#2c2f48',.1],[geo,22,.8,14,12,-1.2,8,'#1f2136',.1]];
for(const x of [-1,25])for(const z of [3,12]){
 const s=x<0?-1:1;hull.push([geo,2,.14,.2,x+s*.4,-.4,z,'#8b90a8',.1]);
 for(let i=0;i<3;i++)hull.push([geo,1.7,.07,3.4,x+s*(2+i*1.9),-.4,z,i%2?'#1c4c9c':'#2360bd',.05],[geo,.06,.09,3.4,x+s*(2+i*1.9),-.39,z,'#a9c8ff',.4])
}
// masts, far enough out that the camera never hits one
for(const [x,z] of [[-1.5,-3.4],[25.5,-3.4],[12,-3.4],[-1.5,19.6],[25.5,19.6]])hull.push([geo,.14,.14,3.4,x,-.4,z<0?z+1.6:z-1.6,'#8b90a8',.1]),hull.push([geo,.16,3,.16,x,1,z,'#8b90a8',.1],[geo,.7,.08,.08,x,2.2,z,'#8b90a8',.1],[geo,.22,.22,.22,x,2.6,z,'#fff2c3',1.6]);
mesh(scene,bake(hull),lit({vertexColors:true}),false);
// two relay satellites, parked east and west
const relay=[[geo,1.6,1.6,2.4,0,0,0,'#c9cde0',.2],[geo,1.2,1.2,.5,0,0,1.4,'#8b90a8',.2],[geo,.5,.5,.5,0,0,1.8,'#ff9f3d',.9],[geo,.2,1.6,.2,0,1.5,0,'#8b90a8',.2],[geo,1.8,.2,1.8,0,2.3,0,'#eef0fa',.3],[geo,.3,.3,.3,0,2.7,0,'#ff5a4a',1.6]];
for(const s of [-1,1])relay.push([geo,1,.2,.2,s*1.2,0,0,'#8b90a8',.2],[geo,3.6,.1,1.8,s*3.4,0,0,'#2360bd',.25],[geo,3.6,.12,.1,s*3.4,0,0,'#a9c8ff',.5],[geo,.1,.12,1.8,s*3.4,0,0,'#a9c8ff',.5]);
const relayGeo=bake(relay),relayMat=lit({vertexColors:true},'sky');
for(const [x,y,z,a] of [[52,7,-8,.7],[-30,7,25,-.8]]){const m=mesh(scene,relayGeo,relayMat,false);m.position.set(x,y,z);m.rotation.set(.35,a,.2)}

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
const lowTo=new THREE.Color(),midTo=new THREE.Color(),nebTo=new THREE.Color();let ready=false;
scenery.push({
 paint(th){lowTo.set(th.sky[0]);midTo.set(th.sky[2]).lerp(lowTo,.35);nebTo.set(th.neb).multiplyScalar(.5)},
 frame(t,dt,r,thick){
  // the sky fades to the new theme
  const k=ready?1-Math.exp(-dt*3):1;ready=true;low.value.lerp(lowTo,k);mid.value.lerp(midTo,k);neb.value.lerp(nebTo,k);
  heaven.position.copy(camera.position);fogTint.value.copy(scene.fog.color);hide.value=thick*.6;
  shift.value.set(camera.position.x-12,camera.position.y-10,camera.position.z-14);grain.value=renderer.getPixelRatio();
  fly(t,thick);men.visible=!!setting('astronauts');if(men.visible)drift(t)
 }
});
}
renderer.compile(scene,camera); // no shader hiccups later
