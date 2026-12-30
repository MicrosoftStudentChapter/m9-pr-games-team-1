// Scenery outside the maze: sky, stars, Saturn, the station hull and drifting astronauts.
{
const saturnPalette=['#f6dfae','#d9a866','#b9824a'];
const skyFog='gl_FragColor.rgb=mix(gl_FragColor.rgb,fogTint,hide);';
const fogTint={value:new THREE.Color()},hide={value:0};
const shader=(uniforms,vertexShader,fragmentShader,more={})=>new THREE.ShaderMaterial({uniforms:{fogTint,hide,...uniforms},vertexShader,
 fragmentShader:'uniform vec3 fogTint;uniform float hide;\n'+fragmentShader,...more});
const local='varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

// Sky dome: the theme colours with soft pixel clouds. It moves with the camera.
const heaven=new THREE.Group();scene.add(heaven);
const low={value:new THREE.Color()},mid={value:new THREE.Color()},neb={value:new THREE.Color()};
const dome=new THREE.Mesh(new THREE.SphereGeometry(90,32,20),shader({low,mid,neb,high:shared.high},local,`varying vec3 p;uniform vec3 low,mid,neb;uniform float high;
float hash(vec3 c){return fract(sin(dot(c,vec3(12.9,78.2,37.7)))*437.58);}
float soft(vec3 c){vec3 i=floor(c),f=fract(c);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 d=normalize(p);float up=smoothstep(-.12,.5,d.y);
vec3 c=mix(mid,low,up);
if(high>.5){vec3 q=floor(d*110.)/110.;float n=soft(q*4.)*.6+soft(q*9.)*.4;c+=neb*smoothstep(.5,.85,n)*.55;}
gl_FragColor=vec4(mix(fogTint,c,smoothstep(-.22,.02,d.y)),1.);${skyFog}
#include <colorspace_fragment>
}`,{side:THREE.BackSide,depthWrite:false}));
dome.renderOrder=1;heaven.add(dome);
const starPos=[],starCol=[],tint=new THREE.Color();
for(let i=0;i<1100;i++){
 const a=Math.random()*6.28,e=Math.random()*1.35-.15,v=.45+Math.random()*.55;
 starPos.push(85*Math.cos(a)*Math.cos(e),85*Math.sin(e),85*Math.sin(a)*Math.cos(e));
 tint.set(['#ffffff','#cfe0ff','#ffe6bf'][i%3]).multiplyScalar(v);starCol.push(tint.r,tint.g,tint.b)
}
const starGeo=new THREE.BufferGeometry();
starGeo.setAttribute('position',new THREE.Float32BufferAttribute(starPos,3));starGeo.setAttribute('color',new THREE.Float32BufferAttribute(starCol,3));
const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({size:2.4,sizeAttenuation:false,vertexColors:true,fog:false,transparent:true,depthWrite:false,toneMapped:false}));
stars.renderOrder=2;heaven.add(stars);

// Saturn: banded globe, ring with a gap, and the shadows they cast on each other.
const saturn=new THREE.Group(),tilt=new THREE.Group();saturn.add(tilt);scene.add(saturn);
const [c0,c1,c2]=saturnPalette.map(c=>({value:new THREE.Color(c)})),sunSide={value:new THREE.Vector3(-.62,.5,.6).normalize()};
const globe=new THREE.Mesh(new THREE.SphereGeometry(6.6,48,32),shader({c0,c1,c2,sunSide},'varying vec3 p,n;void main(){p=position/6.6;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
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
// The globe's shadow falls on the far right part of the ring.
vec2 s=normalize(vec2(.75,.55));float along=dot(p.xy,s),off=abs(dot(p.xy,vec2(-s.y,s.x)));if(along>0.&&off<6.4)c*=.16;
gl_FragColor=vec4(c,a);${skyFog}
#include <colorspace_fragment>
}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide}));
ring.rotation.x=-Math.PI/2;tilt.add(globe,ring);tilt.rotation.set(.36,0,-.32);globe.renderOrder=ring.renderOrder=3;
const ahead=new THREE.Vector3();
function placeSaturn(){
 // Saturn swings with the camera but never leaves the view, whichever way the runner goes.
 camera.getWorldDirection(ahead);
 const heading=Math.atan2(ahead.x,ahead.z),half=camera.fov/2*Math.PI/180,wide=Math.atan(Math.tan(half)*camera.aspect);
 const playing=document.body.classList.contains('playing'),reach=Math.min(.62,wide*.55);
 const a=heading+(playing?-reach*Math.sin(heading-Math.PI/4):-reach*1.05),up=Math.asin(ahead.y)+half-(playing?.17:.24);
 const far=70;saturn.position.set(Math.sin(a)*Math.cos(up),Math.sin(up),Math.cos(a)*Math.cos(up)).multiplyScalar(far).add(camera.position);
 saturn.lookAt(camera.position)
}

// Station hull under the maze, with solar wings and masts outside the walls.
const hull=[[geo,25.6,.7,17.6,12,-.56,8,'#2c2f48',.1],[geo,22,.8,14,12,-1.2,8,'#1f2136',.1]];
for(const x of [-1,25])for(const z of [3,12]){
 const s=x<0?-1:1;hull.push([geo,2,.14,.2,x+s*.4,-.4,z,'#8b90a8',.1]);
 for(let i=0;i<3;i++)hull.push([geo,1.7,.07,3.4,x+s*(2+i*1.9),-.4,z,i%2?'#1c4c9c':'#2360bd',.05],[geo,.06,.09,3.4,x+s*(2+i*1.9),-.39,z,'#a9c8ff',.4])
}
for(const [x,z] of [[-.2,-.9],[24.4,-.9],[12,-1]])hull.push([geo,.16,3,.16,x,1,z,'#8b90a8',.1],[geo,.7,.08,.08,x,2.2,z,'#8b90a8',.1],[geo,.22,.22,.22,x,2.6,z,'#fff2c3',1.6]);
mesh(scene,bake(hull),lit({vertexColors:true}),false);

// Voxel astronauts: one shared model, one draw call.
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
  const a=i/crowd*6.283+t*(.022+i%3*.006),out=1+i%3*.16;
  who.position.set(12+Math.cos(a)*17*out,2.7+i%4*.65+Math.sin(t*.35+i*2)*.7,8+Math.sin(a)*13*out);
  who.rotation.set(t*.19+i,t*.26+i*2,Math.sin(t*.17+i)*1.2);
  // Astronauts shrink away before they get in front of the camera.
  who.scale.setScalar((1.1+i%3*.2)*Math.min(1,Math.max(.001,(who.position.distanceTo(camera.position)-7)/5)));
  who.updateMatrix();men.setMatrixAt(i,who.matrix)
 }
 men.instanceMatrix.needsUpdate=true
}
scenery.push({
 paint(th){low.value.set(th.sky[0]);mid.value.set(th.sky[2]).lerp(low.value,.35);neb.value.set(th.neb).multiplyScalar(.5)},
 frame(t,dt,r,thick){
  heaven.position.copy(camera.position);fogTint.value.copy(scene.fog.color);
  hide.value=thick*.62;stars.material.opacity=1-thick*.75;
  placeSaturn();men.visible=!!setting('astronauts');if(men.visible)drift(t)
 }
});
}
