// Everything around the station. The player picks a sky, each one is an entry in looks below with its own fixed colours.
// All of it stands still in the world. Only the painted dome and the stars go along with the camera,
// because they are endlessly far away, and they never turn with it.
const skies=backgrounds; // names are in js/stage.js
// applySky(id) switches at once, skyPreview(canvas,id) draws a small still picture
// skyFog is the colour of the air, js3d/render3d.js mixes it with the one of the arena
let applySky,skyPreview,skyFog;
{
const fogEnd='gl_FragColor.rgb=mix(gl_FragColor.rgb,fogTint,hide);\n#include <colorspace_fragment>\n';
// flow is the time for everything that moves out here. It stands still in a pause and is slow with reduced motion
const fogTint={value:new THREE.Color()},hide={value:0},flow={value:0},still=matchMedia('(prefers-reduced-motion:reduce)');
const newest={value:null};
// Everything out here is built around a map of 25 by 17 tiles. For a bigger one it moves along with the middle,
// and grown is how far: also what the map has more on every side
const grown={value:new THREE.Vector2()};
const rest={value:new THREE.Vector4(0,0,0,1)}; // what a twinkling square fades to, and how much
const shader=(uniforms,vertexShader,fragmentShader,more={})=>new THREE.ShaderMaterial({uniforms:{fogTint,hide,flow,rest,grown,...uniforms},vertexShader,
 fragmentShader:'uniform vec3 fogTint;uniform float hide,flow;uniform vec2 grown;\n'+fragmentShader,...more});
const local='varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const colour=v=>({value:new THREE.Color(v)});
const heading=(az,el)=>new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));

// Only used for painting once, never in a frame: smooth noise, layers of it, ridges, single stars.
const noiseCode=`
vec3 rnd(vec3 c){c=fract(c*vec3(.1031,.1030,.0973));c+=dot(c,c.yxz+33.33);return fract((c.xxy+c.yxx)*c.zyx);}
vec3 rnd(ivec3 c){return rnd(vec3(c));}
#ifdef TILE
float wrapAt=1.; // ground tiles repeat after so many cells
#define CELL(c) vec3(mod(c.xy,wrapAt),c.z)
#else
#define CELL(c) c
#endif
float knot(vec3 c,vec3 f){return dot(rnd(CELL(c))*2.-1.,f);}
float noise(vec3 v){vec3 g=floor(v),f=v-g,u=f*f*f*(f*(f*6.-15.)+10.);const vec2 o=vec2(1.,0.);
 return mix(mix(mix(knot(g,f),knot(g+o.xyy,f-o.xyy),u.x),mix(knot(g+o.yxy,f-o.yxy),knot(g+o.xxy,f-o.xxy),u.x),u.y),
  mix(mix(knot(g+o.yyx,f-o.yyx),knot(g+o.xyx,f-o.xyx),u.x),mix(knot(g+o.yxx,f-o.yxx),knot(g+1.,f-1.),u.x),u.y),u.z);}
const mat3 spin=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
#ifdef PIXEL
#define FEWER n=max(n-2,2); // nothing finer than a square, that would only be noise
#else
#define FEWER
#endif
float cloud(vec3 v,int n){FEWER float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*noise(v);v=spin*v*2.03+3.7;a*=.5;}return .5+s*.85;}
float ridge(vec3 v,int n){FEWER float s=0.,a=.5,w=1.;for(int i=0;i<n;i++){float k=1.-min(abs(noise(v))*2.2,1.);k*=k*w;s+=a*k;w=clamp(k*1.6,0.,1.);v=spin*v*2.03+3.7;a*=.5;}return s;}
#ifdef PIXEL
vec2 cell;
float specks(vec3 d,float n,float keep){vec3 r=rnd(vec3(cell,n));return step(r.x,min(keep*n*n/40000.,.3))*(.35+.65*r.z);} // lit squares
float dots(vec3 d,float n,float keep){return 0.;} // stars come later, see finish()
#else
float specks(vec3 d,float n,float keep){vec3 c=floor(d*n),r=rnd(c);if(r.x>keep)return 0.;
 vec3 o=normalize(c+.3+.4*rnd(c+77.))-d;return exp(-dot(o,o)*n*n*(24.+r.y*50.))*(.35+.65*r.z);}
#define dots specks
#endif
vec3 rgb(int h){vec3 c=vec3(h>>16&255,h>>8&255,h&255)/255.;return c*c;}
`;

// ---- the dome: painted once per sky into a cube ----
// Every look brings its own piece of code. It starts with d (direction), az and el (heading and height), s (direction of the sun)
// and sets c (colour) and star (how well stars show there, 0 in front of land).
const paintCode=()=>`varying vec3 p;varying vec2 q;uniform vec3 s;uniform float px;`+noiseCode+squareCode+`
vec3 dir(float az,float el){return vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));}
float away(float a,float b){return mod(a-b+3.14159,6.28318)-3.14159;}
#ifdef PIXEL
#define inside(v) step(0.,v)
#define THIN .3
#else
float inside(float v){return clamp(v/px+.5,0.,1.);} // sharp but smooth edge
#define THIN 1.
#endif
// gas with threads and dark lanes: rgb is the light, a how thick it is
vec4 gas(vec3 d,float seed,vec3 one,vec3 two){
 vec3 q=d+(vec3(cloud(d*1.7+seed,4),cloud(d*1.7+seed+17.,4),cloud(d*1.7+seed+31.,4))-.5)*1.3;
 float body=smoothstep(.4,.86,cloud(q*1.25+seed,6)),thread=ridge(q*1.9+seed+5.,6),lane=smoothstep(.5,.78,cloud(q*2.6+seed+40.,5));
 vec3 c=mix(one,two,smoothstep(.36,.64,cloud(q*.9+seed+9.,3)));
 return vec4(c*body*(.3+thread*1.25)*(1.-.72*lane),body);
}
// spiral galaxy around the direction az,el
vec3 spiral(vec3 d,float az,float el,float size,float turn,float squash,vec3 inner,vec3 outer){
 vec3 f=dir(az,el),r=vec3(cos(az),0.,sin(az)),u=cross(r,f);float k=dot(d,f);if(k<.2)return vec3(0.);
 vec2 q=vec2(dot(d,r),dot(d,u))/k/size;q=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*q;float flat_=length(q);q.y*=squash;
 float l=length(q),a=atan(q.y,q.x)-log(l+.03)*2.5;vec2 o=vec2(cos(a),sin(a));if(l>2.2)return vec3(0.);
 float grit=cloud(vec3(q*7.,3.+az),6),arm=pow(.5+.5*cos(2.*a+(grit-.5)*2.),2.2),lane=smoothstep(.45,.75,cloud(vec3(o*2.,l*5.+az),5));
 vec3 c=mix(inner,outer,smoothstep(.08,.6,l))*exp(-l*3.1)*(.1+1.7*arm*grit)*(1.-.6*lane*smoothstep(.05,.2,l));
 c+=vec3(1.,.86,.72)*(exp(-l*15.)*.95+exp(-flat_*26.)*.5);
 return c*smoothstep(2.2,1.2,l);
}
// far mountains up to the height top, lit from the side of the sun, fading into the haze at their foot
void mountains(inout vec3 c,inout float star,vec3 d,float az,float el,float top,float seed,float size,vec3 dark,vec3 bright,vec4 snow,vec3 haze,float far){
 float k=inside(top-el);if(k<=0.)return;
 float turn=sin(atan(s.x,-s.z)-az);vec3 q=d*size+seed,o=(vec3(cos(az),0.,sin(az))*(turn>0.?1.:-1.)+vec3(0.,.7,0.))*size*.0035;
 float a=ridge(q,7),b=ridge(q+o,7),l=clamp(.42+(a-b)*3.4,0.,1.);
 vec3 v=mix(dark,bright,l);
 v=mix(v,snow.rgb*(.42+.75*l),smoothstep(.35,.62,el/max(top,.02)*.6+a*.55+(l-.5)*.3)*snow.a);
 v=mix(v,haze,clamp(far+(1.-far)*exp(-max(el,0.)*32.)*.75,0.,1.));
 c=mix(c,v,k);star*=1.-k;
}
float crest(float az,float seed,float f,int n){return cloud(vec3(sin(az),cos(az),0.)*f+seed,n);}
// the calm skies are cut out of paper: soft hills (0 to 1, whole waves around), one flat layer with a lit rim, even trees, a town
float wave(float az,float k,float n){return .5+.27*sin(az*n+k)+.15*sin(az*(n*2.+1.)+k*2.3)+.08*sin(az*(n*3.+2.)+k*4.1);}
void layer(inout vec3 c,inout float star,float el,float top,vec3 body,vec3 lit,float rim){float k=inside(top-el);c=mix(c,mix(lit,body,inside(top-el-rim)),k);star*=1.-k;}
#define TREES(top,n,r,dark,lit) {float w_=6.28319/n,x_=(fract(az/w_)-.5)*w_,a_=az-x_,y_=top(a_)+r*.8;float k_=max(inside(r-length(vec2(x_,(el-y_)*.9))),inside(r*.2-abs(x_))*inside(y_-el));c=mix(c,mix(dark,lit,inside(r*.62-length(vec2(x_+r*.28*side_,el-y_-r*.25)))),k_);star*=1.-k_;}
// houses side by side, n around. lamps: how many windows are lit
void houses(inout vec3 c,inout float star,float az,float el,float n,float low,float high,float k,vec3 body,vec3 lit,vec3 lamp,float lamps){
 float x=(az/6.28319+.5)*n,i=floor(x),f=x-i,w=6.28319/n;vec3 r=rnd(vec3(i,k,1.));float top=low+(high-low)*floor(r.x*5.+.5)/5.,in_=min(f,1.-f)*w;
 if(r.y>.72)top+=step(.3,f)*step(f,.7)*.012;
 float on=inside(top-el);c=mix(c,mix(body,lit,inside(.0065-f*w)),on);star*=1.-on;if(lamps<=0.||on<.5)return;
 float m=floor(w/.02),u=f*m;vec2 q=vec2(fract(u)-.5,fract((top-el)/.024)-.5);float free=step(.016,top-el)*step(.5,el/.012);
 c=mix(c,lamp,inside(.0052-abs(q.x)*w/m)*inside(.0055-abs(q.y)*.024)*free*step(rnd(vec3(i*31.+floor(u),floor((top-el)/.024),k)).x,lamps));}
`;
const startCode=`void main(){
#ifdef PIXEL
cell=floor(gl_FragCoord.xy);float n_=squares(cell.y);if(cell.x>=n_){gl_FragColor=vec4(0.);return;}
float az=((cell.x+.5)/n_-.5)*6.28319,el=((cell.y+.5)/N-.25)*6.28319,star=1.;vec3 d=dir(az,el),c=vec3(0.);
#else
vec3 d=normalize(p),c=vec3(0.);float az=atan(d.x,-d.z),el=asin(clamp(d.y,-1.,1.)),star=1.;
#endif
`
,paintEnd=`
#ifdef GROUND
if(el<0.){c=groundAt(d);star=glint>0.?.016+.008*glint:0.;}
#endif
c=sqrt(clamp(c,0.,1.));
#ifndef PIXEL
c+=(rnd(ivec3(gl_FragCoord.xy,d.x*50.+d.y*170.+d.z*290.))-.5)/255.; // no colour steps
#endif
gl_FragColor=vec4(c,clamp(star,0.,1.));}`;
const painters={},px={value:.001},painter=new THREE.Mesh(new THREE.SphereGeometry(5,24,16));
const darkroom=new THREE.Scene();darkroom.add(painter);
// The dome is there at once in a small cube. Then the big one is painted piece by piece, one per frame, so nothing stutters.
const cube=n=>new THREE.WebGLCubeRenderTarget(n,{depthBuffer:false}),pieces=4;
const small=cube(768),big=cube(1536),cams=new THREE.CubeCamera(.1,20,big);cams.coordinateSystem=renderer.coordinateSystem;cams.updateCoordinateSystem();cams.updateMatrixWorld();
let todo=0;
function brush(s,target){
 const l=looks[s.id];
 painter.material=painters[s.id]||=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{s:{value:heading(...l.sun)},px},vertexShader:local,fragmentShader:paintCode()+startCode+l.dome+paintEnd});
 px.value=1.9/target.width
}
function side(target,i){const was=renderer.getRenderTarget();renderer.setRenderTarget(target,i);renderer.render(darkroom,cams.children[i]);renderer.setRenderTarget(was)}
function paintDome(s){brush(s,small);for(let i=0;i<6;i++)side(small,i);newest.value=small.texture}
function paintMore(s){
 if(pixel||!todo)return;
 const n=6*pieces*pieces-todo--,k=n%(pieces*pieces),w=big.width/pieces;brush(s,big);
 big.scissorTest=true;big.scissor.set(k%pieces*w,(k/pieces|0)*w,w,w);side(big,n/(pieces*pieces)|0);
 if(!todo)newest.value=big.texture;
 queueMicrotask(()=>{dirty=true}) // goes on in a pause too
}
// paint a flat picture once, for the skin of a planet or the ground
const flatCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),flatMesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),flatRoom=new THREE.Scene();flatRoom.add(flatMesh);
const fine=renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType;
// Prints are kept, so coming back to a sky costs nothing.
const shelf=new Map();
const print=(name,...a)=>{if(!shelf.has(name))shelf.set(name,develop(...a));return shelf.get(name).texture};
function develop(w,h,material,more){
 const t=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,wrapS:THREE.RepeatWrapping,anisotropy:4,...more}),was=renderer.getRenderTarget();
 flatMesh.material=material;renderer.setRenderTarget(t);renderer.render(flatRoom,flatCam);renderer.setRenderTarget(was);material.dispose();return t
}
const flat='varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
const heaven=new THREE.Group();scene.add(heaven);
const smoothDome=shader({newest},local,`varying vec3 p;uniform samplerCube newest;
void main(){vec3 c=textureCube(newest,p).rgb;
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*437.58)-.5)/300.; // hides colour steps
gl_FragColor=vec4(c*c,1.);${fogEnd}}`,{side:THREE.BackSide,depthWrite:false}),dome=new THREE.Mesh(new THREE.SphereGeometry(90,24,16),smoothDome);
dome.renderOrder=1;heaven.add(dome);

// Four layers of stars behind everything else. Near ones move a little when the camera slides, each one twinkles on its own.
const starPos=[],starCol=[],starKind=[],tint=new THREE.Color(),shift={value:new THREE.Vector3()},grain={value:1},amount={value:1};
for(let i=0;i<3200;i++){
 const a=Math.random()*6.28,y=Math.random()*1.9-1,q=Math.sqrt(1-y*y),layer=i%40===0?3:i%12?i%3?0:1:2,v=[.5,.75,1,1.2][layer]*(.55+Math.random()*.45);
 starPos.push(205*Math.cos(a)*q,205*y,205*Math.sin(a)*q);starKind.push([.12,.4,1,1.4][layer]*2.4,[1.6,2.4,3.4,9][layer],Math.random()*6.28);
 tint.set(['#ffffff','#cfe0ff','#ffe6bf','#ffc9b0','#b4c8ff'][i%3+(i%7?0:2)]).multiplyScalar(v);starCol.push(tint.r,tint.g,tint.b)
}
const starGeo=new THREE.BufferGeometry();
for(const [k,list] of [['position',starPos],['tone',starCol],['kind',starKind]])starGeo.setAttribute(k,new THREE.Float32BufferAttribute(list,3));
const stars=new THREE.Points(starGeo,shader({shift,grain,amount,newest},`attribute vec3 tone,kind;uniform vec3 shift;uniform samplerCube newest;uniform float grain,flow,amount;varying vec3 c;varying float big,seen;
void main(){vec3 v=position-shift*kind.x;
// the dome knows where land, planets and bright air are
float free=textureLod(newest,v,0.).a;
c=tone*(.78+.22*sin(flow*(.5+kind.z*.25)+kind.z*9.));seen=free;big=kind.y>5.?1.:0.;
gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);gl_PointSize=kind.y*grain;
if(free<.04||fract(kind.z*7.3)>amount)gl_Position=vec4(2.,2.,2.,1.);}`,`varying vec3 c;varying float big,seen;
void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float r=length(q),a=big>.5?exp(-r*r*14.)+exp(-min(q.x,q.y)*22.)*max(0.,1.-r)*.55:smoothstep(1.,.35,r); // the biggest ones sparkle
gl_FragColor=vec4(c,a*seen*(1.-min(hide*1.2,1.)));
#include <colorspace_fragment>
}`,{transparent:true,depthWrite:false}));
stars.frustumCulled=false;stars.renderOrder=2;heaven.add(stars);
// slow meteors, one every few seconds
const trail=drawTexture(128,16,g=>{
 for(let x=0;x<124;x++)for(let y=0;y<16;y++){const k=x/124,w=.6+k*2.2,v=k*k*Math.exp(-(((y-7.5)/w)**2));g.fillStyle='rgba(255,255,255,'+v+')';g.fillRect(x,y,1,1)}
});
const stepTrail=drawTexture(20,8,g=>{for(let x=0;x<20;x++){const k=x/19;g.fillStyle='rgba(255,255,255,'+(x>18?1:Math.ceil(k*4)/5)+')';if(k>.3||x%2)g.fillRect(x,x*.35|0,1,1);if(x>17)g.fillRect(x,(x*.35|0)+1,1,1)}});
stepTrail.magFilter=stepTrail.minFilter=THREE.NearestFilter;stepTrail.generateMipmaps=false;
const meteors=[0,1,2].map(i=>{
 const m=new THREE.Mesh(new THREE.PlaneGeometry(26,2.2),new THREE.MeshBasicMaterial({map:trail,color:['#cfe8ff','#ffdcae','#d9c8ff'][i],transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));
 m.renderOrder=2;heaven.add(m);return m
});
const chance=n=>{const v=Math.sin(n*127.1)*437.58;return v-Math.floor(v)};
function fly(t,thick,lift){
 meteors.forEach((m,i)=>{
  const turn=t/(11+i*4)+i*.37,n=Math.floor(turn)+i*50,k=(turn%1)/.55;m.visible=k<1;if(k>=1)return;
  // anywhere around the station, new path each time
  const a=chance(n)*6.283+(k-.5)*.45,e=lift+chance(n+.5)*.25-k*.13;
  m.position.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)).multiplyScalar(200);
  m.rotation.set(e,-a,pixel?0:-.28,'YXZ');m.scale.set(1,pixel?4.8:1,1);m.material.map=pixel?stepTrail:trail;m.material.opacity=Math.sin(Math.PI*k)*.8*(1-thick*.7)
 })
}

// ---- pixel look (setting pixelSky) ----
// Heaven is cut into even squares: rows of the same height, and fewer squares per row towards the top and the bottom.
// So a square has about the same size everywhere and belongs to the sky, not to the screen. N is the number all the way round.
let pixel=!!setting('pixelSky');
const fullN=960,tiny=352,grid={value:null},N={value:fullN},bodyCell=()=>6.28319/N.value,eye=new THREE.Vector3(12,4,8);
const squareCode=`
uniform float N;
float squares(float row){float c=cos((row+.5)/N*6.28319-1.5708);return floor(N*(c>.8?1.:c>.6?.7:c>.42?.5:c>.3?.35:c>.17?.22:c>.08?.11:.04));}
`;
const crispCode=squareCode+`uniform sampler2D grid;uniform vec4 rest;
float crisp(float f,float w){return clamp((f-.5)/max(w,.001)+.5,0.,1.);} // sharp squares, only their border is one screen pixel soft
vec4 square(float x,float n,float row){vec4 v=texelFetch(grid,ivec2(int(mod(x,n)),int(row)),0);
 if(v.a>.45){float k=(v.a-.5)*2.,s=sin(flow*(.6+k*2.)+k*40.);v.rgb=mix(rest.rgb,v.rgb,mix(1.,s>.2?1.:s>-.6?.8:.6,rest.a));}return v;} // stars twinkle in steps
vec4 look(vec3 d){d=normalize(d);float w=max(length(dFdx(d)),length(dFdy(d)))*N/6.28319;
 float y=(asin(clamp(d.y,-1.,1.))/3.14159+.5)*N*.5-.5,a=atan(d.x,-d.z)/6.28319+.5,r=floor(y),r1=clamp(r,0.,N*.5-1.),r2=min(r1+1.,N*.5-1.),n1=squares(r1),n2=squares(r2),x1=a*n1-.5,x2=a*n2-.5,f1=crisp(fract(x1),w),f2=crisp(fract(x2),w);
 return mix(mix(square(floor(x1),n1,r1),square(floor(x1)+1.,n1,r1),f1),mix(square(floor(x2),n2,r2),square(floor(x2)+1.,n2,r2),f2),crisp(y-r,w));}
`;
// The nearest colour a small palette can give: one of its colours, or in a narrow band between them two in a regular pattern
const limitCode=`uniform vec3 pal[28];uniform int count;
float pattern(vec2 c){ivec2 i=ivec2(mod(c,4.));int x=i.x^i.y;return (float((x&1)*8+(i.y&1)*4+(x>>1&1)*2+(i.y>>1&1))+.5)/16.;}
vec3 limit(vec3 c,vec2 cell){float best=1e9,b=pattern(cell);vec3 o=c;
 for(int i=0;i<count;i++)for(int j=i;j<count;j++){vec3 v=pal[j]-pal[i];float l=dot(v,v),t=l>0.?floor(clamp(dot(c-pal[i],v)/l*2.-.5,0.,1.)*4.+.5)/4.:0.;vec3 e=pal[i]+v*t-c;
  float s=dot(e*e,vec3(.9,1.3,.8))+l*.3*min(t,1.-t);if(s<best){best=s;o=t>b?pal[j]:pal[i];}}
 return o;}
`;
const paletteFor=list=>({pal:{value:Array.from({length:28},(_,i)=>{const h=parseInt((list[i]||list[0]).slice(1),16);return new THREE.Vector3((h>>16)/255,(h>>8&255)/255,(h&255)/255)})},count:{value:Math.min(28,list.length)}});
const sheetOf=(w,h,o)=>new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,...o});
const rough=sheetOf(fullN,fullN/2),done=sheetOf(fullN,fullN/2);
function flatPaint(target,material,w,h,low=0,high=h){
 const was=renderer.getRenderTarget();target.viewport.set(0,0,w,h);target.scissorTest=true;target.scissor.set(0,low,w,high-low);flatMesh.material=material;
 renderer.setRenderTarget(target);renderer.render(flatRoom,flatCam);renderer.setRenderTarget(was)
}
const pixelPaint={},finishers={};
// the ground is painted as seen from the middle of the station, see land()
function paintGrid(s,g){
 px.value=bodyCell();
 const l=looks[s.id],u=g.userData.ground;
 flatPaint(rough,pixelPaint[s.id]||=new THREE.ShaderMaterial({defines:{PIXEL:1,...u&&{GROUND:1,...u.defines}},uniforms:{s:{value:heading(...l.sun)},px,N,flow,grown,...u?.uniforms},vertexShader:flat,
  fragmentShader:'uniform float flow;uniform vec2 grown;\n'+paintCode()+(u?groundCode:'')+startCode+l.dome+paintEnd}),N.value,N.value/2);
 finishGrid(s,g);grid.value=done.texture
}
// palette, pattern, stars, and the northern lights where there are some
function finishGrid(s,g,low,high){
 const l=looks[s.id];
 flatPaint(done,finishers[s.id]||=new THREE.ShaderMaterial({defines:l.aurora?{AURORA:1}:{},uniforms:{rough:{value:rough.texture},N,amount,flow,map:{value:l.aurora?curtain():null},...paletteFor(l.palette)},vertexShader:flat,
  fragmentShader:'uniform sampler2D rough;uniform float amount,flow;\n'+squareCode+noiseCode+limitCode+(l.aurora?auroraCode:'')+`
float star(vec2 c,float n){c.x=mod(c.x,n);vec3 r=rnd(vec3(c,3.));return r.x<.0011?1.+r.y:0.;}
void main(){vec2 cell=floor(gl_FragCoord.xy);float n=squares(cell.y);if(cell.x>=n){gl_FragColor=vec4(0.);return;}
 vec4 v=texelFetch(rough,ivec2(cell),0);vec3 c=v.rgb;
#ifdef AURORA
 float el=((cell.y+.5)/N-.25)*6.28319;if(el>0.&&v.a>.03){c=c*c+1.5*curtains((cell.x+.5)/n-.5,el)*mix(1.,.3,step(v.a,.1));c=sqrt(clamp(c,0.,1.));}
#endif
 c=limit(c,cell);float a=v.a<.03?0.:.25,free=v.a*amount;vec3 r=rnd(vec3(cell,1.));
 // small stars are one square, the bright ones a plus
 if(v.a>.03){float big=star(cell,n),arm=max(max(star(cell+vec2(1.,0.),n),star(cell-vec2(1.,0.),n)),max(star(cell+vec2(0.,1.),n),star(cell-vec2(0.,1.),n)));
  if(r.x<.0055*free){float k=r.y<.2?1.:r.y<.55?.6:.3;c=mix(c,mix(vec3(.8,.88,1.),vec3(1.,.93,.8),step(.6,r.z)),k);a=.5+.5*r.z;}
  if(arm>0.&&free>.5){c=mix(c,vec3(.8,.88,1.),.75);a=.25;}
  if(big>0.&&free>.5){c=vec3(1.,.98,.94);a=.5+.5*r.y;}}
 if(v.a>.01&&v.a<.03)a=.5+.5*fract(v.a*255.*.37+floor(cell.x/9.)*.31+cell.y*.17); // light on water
 gl_FragColor=vec4(c,a);}`}),N.value,N.value/2,low,high)
}
const pixelDome=shader({grid,N},local,`varying vec3 p;${crispCode}void main(){vec3 c=look(p).rgb;gl_FragColor=vec4(c*c,1.);${fogEnd}}`,{side:THREE.BackSide,depthWrite:false});

// Planets and the black hole become sprites: the real model is drawn three times larger, then cut down to squares of the
// same size as in the sky, with a small palette. The board stands where the planet is, so its squares never crawl.
const stage3=new THREE.Scene(),huge=new THREE.WebGLRenderTarget(640,400,{type:fine,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}),lookout=new THREE.PerspectiveCamera(20,1,1,230);
const cutCode=()=>new THREE.ShaderMaterial({uniforms:{huge:{value:huge.texture},size:{value:new THREE.Vector2()},air:{value:new THREE.Vector3()},glow:{value:new THREE.Vector3()},soft_:{value:0},...paletteFor(['#000000'])},vertexShader:flat,blending:THREE.NoBlending,
fragmentShader:'uniform sampler2D huge;uniform vec2 size;uniform vec3 air,glow;uniform float soft_;\n'+limitCode+`
void main(){vec2 cell=floor(gl_FragCoord.xy);vec4 v=vec4(0.);for(int i=0;i<9;i++)v+=texelFetch(huge,ivec2(cell)*3+ivec2(i%3,i/3),0)/9.;
 float b=pattern(cell);
 if(v.a>mix(.5,.12+b*.75,soft_)){gl_FragColor=vec4(limit(sqrt(clamp(v.rgb/v.a,0.,1.)),cell),1.);return;}
 // two rings of air on the bright side
 vec2 q=(cell+.5-size*.5)/max(glow.z,1.);float r=length(q),k=glow.z>0.&&r>.8?smoothstep(-.5,.6,dot(q/r,glow.xy)):0.;
 float a=r<1.+2.2/glow.z&&k>.45?.6:r<1.+4.6/glow.z&&k>b*.8+.3?.3:0.;gl_FragColor=vec4(air*a,a);}`});
const boardMat=(picture,size,hills)=>shader({grid,N,sprite:{value:picture},size:{value:size},hills:{value:hills}},'varying vec2 q;varying vec3 e;void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.);e=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
`varying vec2 q;varying vec3 e;uniform sampler2D sprite;uniform vec2 size;uniform bool hills;${crispCode}
void main(){vec2 t=q*size-.5,w=vec2(length(vec2(dFdx(t.x),dFdy(t.x))),length(vec2(dFdx(t.y),dFdy(t.y)))),i=floor(t),f=t-i;
vec4 v=texture2D(sprite,(i+.5+vec2(crisp(f.x,w.x),crisp(f.y,w.y)))/size);
if(hills)v*=step(.12,look(e).a);if(v.a<.02)discard;
vec3 c=v.rgb/v.a;gl_FragColor=vec4(c*c,v.a);${fogEnd}}`,{transparent:true});
// o: the model at its place. wide, high: half of the part of the world to show. far: distance of its squares from the station
function asSprite(g,o,wide,high,palette,{air,radius,sunSide,soft=0}={}){
 const at=o.position,far=at.distanceTo(eye),cell=far*bodyCell(),ring=air?6:0,w=Math.ceil(wide/cell+ring)*2,h=Math.ceil(high/cell+ring)*2,m=cutCode(),t=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false});
 Object.assign(m.uniforms,paletteFor(palette));m.uniforms.size.value.set(w,h);m.uniforms.soft_.value=soft;
 const board=new THREE.Mesh(new THREE.PlaneGeometry(w*cell,h*cell),boardMat(t.texture,m.uniforms.size.value,!!g.userData.hills));
 board.position.copy(at);board.lookAt(eye);board.renderOrder=3;g.add(board);board.updateMatrixWorld();
 if(air){const c=new THREE.Color(air).convertLinearToSRGB(),x=new THREE.Vector3(),y=new THREE.Vector3();board.matrixWorld.extractBasis(x,y,new THREE.Vector3());m.uniforms.air.value.set(c.r,c.g,c.b);m.uniforms.glow.value.set(sunSide.dot(x),sunSide.dot(y),radius/cell)}
 g.userData.sprites.push({o,t,m,w,h,fov:2*Math.atan(h*cell/2/far)*57.29578,at})
}
function drawSprite(a){
 const was=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),dim=hide.value;hide.value=0;renderer.setClearAlpha(0);
 stage3.add(a.o);lookout.position.copy(eye);lookout.fov=a.fov;lookout.aspect=a.w/a.h;lookout.updateProjectionMatrix();lookout.up.set(0,1,0);lookout.lookAt(a.at);
 huge.viewport.set(0,0,a.w*3,a.h*3);huge.scissorTest=true;huge.scissor.copy(huge.viewport);renderer.setRenderTarget(huge);renderer.render(stage3,lookout);stage3.remove(a.o);
 flatMesh.material=a.m;renderer.setRenderTarget(a.t);renderer.render(flatRoom,flatCam);renderer.setRenderTarget(was);renderer.setClearAlpha(alpha);hide.value=dim
}
// the colours of a planet in four or five steps of light, the dark ones a little bluer
const inShades=(colors,stepTrail=[.13,.34,.62,.88,1.1])=>['#05060c',...colors.flatMap(v=>stepTrail.map((k,i)=>'#'+new THREE.Color(v).convertLinearToSRGB().multiplyScalar(k).lerp(new THREE.Color(.04,.05,.12),i?0:.4).getHex(THREE.LinearSRGBColorSpace).toString(16).padStart(6,'0')))].slice(0,28);
// what moves in the pixel look moves in steps: the gas of the black hole and the northern lights often, planets slowly
let tenth=0,turn=0;
function pixelSteps(){
 const n=Math.floor(flow.value*10);if(n===tenth)return;tenth=n;const u=now.g.userData,list=u.sprites,quick=list.find(a=>a.quick);
 if(looks[now.s.id].aurora&&n%2)finishGrid(now.s,now.g,N.value/4,N.value*.42);
 else if(quick&&n%2)drawSprite(quick);
 else if(n%6===0&&list.length)drawSprite(list[turn++%list.length])
}
// asteroids: one sheet with three rocks turned sixteen times, as directions of their surface. The light and the squares come later
const rockTile=48,rockTurns=16;let rockSheet=null;
function rockPrints(){
 if(rockSheet)return rockSheet.texture;
 rockSheet=new THREE.WebGLRenderTarget(rockTile*rockTurns,rockTile*3,{});const room=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1.5,1.5,1.5,-1.5,-3,3),m=new THREE.MeshNormalMaterial({flatShading:true}),was=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
 renderer.setClearAlpha(0);rockSheet.scissorTest=true;
 rockGeos.forEach((r,k)=>{const o=new THREE.Mesh(r,m);room.add(o);for(let i=0;i<rockTurns;i++){o.rotation.set(.5+k,i/rockTurns*6.283,k);rockSheet.viewport.set(i*rockTile,k*rockTile,rockTile,rockTile);rockSheet.scissor.copy(rockSheet.viewport);renderer.setRenderTarget(rockSheet);renderer.render(room,cam)}room.remove(o)});
 renderer.setRenderTarget(was);renderer.setClearAlpha(alpha);m.dispose();return rockSheet.texture
}
const pixelRock=sunSide=>shader({s:{value:sunSide},sheet:{value:rockPrints()},N},`attribute vec4 spot_;attribute vec2 kind_;varying vec2 q,kind;varying vec3 side,front;varying float across,far;uniform float N;uniform vec2 grown;
void main(){vec3 to=vec3(12.,4.,8.)-spot_.xyz;far=length(to);front=normalize(vec3(to.x,0.,to.z));side=cross(vec3(0.,1.,0.),front);q=uv;kind=kind_;
across=max(floor(3.*spot_.w/(far*6.28319/N)/2.+.5)*2.,4.);vec3 w=spot_.xyz+(side*position.x+vec3(0.,1.,0.)*position.y)*across*far*6.28319/N;w.xz+=grown;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
`varying vec2 q,kind;varying vec3 side,front;varying float across,far;uniform sampler2D sheet;uniform vec3 s;
vec4 rock(vec2 c){vec2 u=(c+.5)/across;if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)return vec4(0.);vec4 v=texelFetch(sheet,ivec2((u+kind)*48.),0);if(v.a<.5)return vec4(0.);
 vec3 m=v.xyz*2.-1.;float l=dot(normalize(side*m.x+vec3(0.,1.,0.)*m.y+front*m.z),s)+(mod(c.x+c.y,2.)-.5)*.16,k=step(.5,fract(kind.y*.5+kind.x*.31));
 vec3 t=l>.72?vec3(.80,.64,.47):l>.4?vec3(.62,.47,.35):l>.08?vec3(.43,.32,.25):l>-.3?vec3(.24,.18,.17):vec3(.15,.11,.12);
 return vec4(mix(t,vec3(.34,.24,.17),floor(smoothstep(45.,150.,far)*4.)/4.*.7),1.);}
void main(){vec2 t=q*across-.5,i=floor(t),f=t-i,w=fwidth(t);f=clamp((f-.5)/max(w,.001)+.5,0.,1.);
vec4 v=mix(mix(rock(i),rock(i+vec2(1.,0.)),f.x),mix(rock(i+vec2(0.,1.)),rock(i+1.),f.x),f.y);if(v.a<.03)discard;vec3 c=v.rgb/v.a;gl_FragColor=vec4(c*c,v.a);${fogEnd}}`,{transparent:true});


// ---- parts the skies are built from. Each builder adds to the group g of its sky ----
const unit=new THREE.SphereGeometry(1,64,40),ringGeo=new THREE.RingGeometry(8,15,128,4),lasting=new Set([unit,ringGeo,geo,ball]);
// Skins of planets are printed once. rgb is the colour, alpha the height, or the glow for lava.
// kinds: 0 gas giant (colours: light band, dark band, thin lines, storms), 1 rock with craters (low, middle, high, dust),
// 2 oceans (sea, coast, land, clouds), 3 lava (rock, rock, cracks)
const skinCode=(kind,colors,seed)=>new THREE.ShaderMaterial({uniforms:Object.fromEntries([['a',0],['b',1],['c',2],['e',3]].map(([k,i])=>[k,colour(colors[i]||'#ffffff')]).concat([['seed',{value:seed}]])),vertexShader:flat,
fragmentShader:'varying vec2 q;uniform vec3 a,b,c,e;uniform float seed;'+noiseCode+`
float pits(vec3 v,float n){v*=n;ivec3 i=ivec3(floor(v));float h=0.;
 for(int k=0;k<27;k++){ivec3 o=i+ivec3(k%3,k/3%3,k/9)-1;vec3 r=rnd(o+int(n));vec3 m=normalize(vec3(o)+.2+.6*rnd(o+99))*n;float size=.12+.38*r.x*r.x,l=length(v-m)/size;
  if(r.y>.62||l>2.)continue;h+=size*(l<1.?(l*l-1.)*.9+.25*l*l:.25*exp(-(l-1.)*4.));}
 return h;}
void main(){float x=q.x*6.283185,y=q.y*3.141593;vec3 p=vec3(-cos(x)*sin(y),-cos(y),sin(x)*sin(y)),v;float h=.5;
#if KIND==0
 vec3 w=vec3(cloud(p*vec3(2.,7.,2.)+seed,5),0.,cloud(p*vec3(3.,12.,3.)+seed+9.,5))-.5;float lat=p.y+w.x*.05+w.z*.025;
 float band=cloud(vec3(1.,lat*7.,seed),2),thin=cloud(vec3(4.,lat*24.,seed),3),swirl=cloud(vec3(p.x*3.+w.x*2.,lat*22.,p.z*3.+w.z*2.)+seed,5);
 v=mix(b,a,smoothstep(.36,.66,band));v=mix(v,c,smoothstep(.52,.78,thin)*.6);v*=.86+.28*swirl;
 for(int i=0;i<3;i++){vec3 o=rnd(ivec3(i,int(seed),5));float at=(o.y-.5)*.9,z=o.x*6.28;vec3 m=vec3(cos(z)*sqrt(1.-at*at),at,sin(z)*sqrt(1.-at*at)),r=(p-m)*vec3(1.,2.1,1.);
  float l=length(r)/(.1+.12*o.z);v=mix(v,mix(e,b,smoothstep(.3,1.,l+swirl*.4-.2)),smoothstep(1.15,.75,l)*.8);}
 v*=1.-.35*smoothstep(.6,1.,abs(p.y));
#elif KIND==1
 float n=cloud(p*1.7+seed,7),m=cloud(p*4.+seed+20.,6);float pit=pits(p,7.);h=n*.5+pits(p,3.)*.8+pit*.5+pits(p,16.)*.3+ridge(p*3.+seed,5)*.12;
 v=mix(a,b,smoothstep(.34,.52,n));v=mix(v,c,smoothstep(.5,.72,m)*.75);v=mix(v,e,smoothstep(.0,.12,pit)*.35);v*=.8+.4*cloud(p*13.+seed,4);
#elif KIND==2
 vec3 w=vec3(cloud(p*2.+seed,4),cloud(p*2.+seed+5.,4),cloud(p*2.+seed+11.,4))-.5;float n=cloud(p*1.6+w*.7+seed,8),t=cloud(p*3.+seed+30.,6),land=smoothstep(.518,.53,n);
 v=mix(a*(.55+1.1*smoothstep(.36,.53,n)),mix(b,c,smoothstep(.42,.6,t+(n-.55))),land);v*=1.-.25*land*ridge(p*6.+seed,5);
 v=mix(v,e,smoothstep(.83,.88,abs(p.y)+(t-.5)*.25));
 float puffs=cloud(p*vec3(2.6,4.2,2.6)+w*2.6+seed+50.,8);puffs=smoothstep(.5,.72,puffs);v=mix(v,e,puffs*.94);h=.3+land*.05*n+puffs*.12;
#else
 float n=cloud(p*3.+seed,7),k=ridge(p*2.1+seed+cloud(p*3.,4),6);v=mix(a,b,n);h=pow(smoothstep(.42,.95,k),2.);
#endif
gl_FragColor=vec4(v,h);}`,defines:{KIND:kind}});
// sunSide points to the sun. air: light around the edge. relief: how much the height shows. ring: size of the ring that throws its shadow, 0 without
const planetMat=(skin,sunSide,{hills=false,air='#000000',relief=0,lava=null,ring=0,ringMap=null}={})=>shader({newest,hills:{value:hills},skin:{value:skin},sunSide:{value:sunSide},air:colour(air),relief:{value:relief},lava:colour(lava||'#000000'),ring:{value:ring},ringMap:{value:ringMap}},
`varying vec3 n,e,p,east,axis;varying vec2 q;void main(){q=uv;mat3 m=mat3(modelMatrix);n=normalize(m*normal);axis=normalize(m[1]);p=normalize(m[0])*position.x+axis*position.y+normalize(m[2])*position.z;
east=m*vec3(position.z,0.,-position.x);vec4 w=modelMatrix*vec4(position,1.);e=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
`varying vec3 n,e,p,east,axis;varying vec2 q;uniform sampler2D skin,ringMap;uniform samplerCube newest;uniform bool hills;uniform vec3 sunSide,air,lava;uniform float relief,ring;
void main(){vec4 v=texture2D(skin,q);vec3 m=normalize(n);
if(relief>0.){vec3 u=normalize(east+1e-5),o=cross(m,u);vec2 k=vec2(texture2D(skin,q+vec2(.0016,0.)).a,texture2D(skin,q+vec2(0.,.0032)).a)-v.a;m=normalize(m+(u*k.x+o*k.y)*relief);}
float l=dot(m,sunSide),day=smoothstep(-.06,.75,l),edge=1.-max(dot(normalize(n),normalize(e)),0.),wide=dot(normalize(n),sunSide);
if(ring>0.){float t=-dot(p,axis)/dot(sunSide,axis);if(t>0.){float r=length(p+sunSide*t);day*=1.-.82*texture2D(ringMap,vec2((r*6.6-8.)/7.,.5)).a*step(r*6.6,15.)*step(8.,r*6.6);}}
vec3 c=v.rgb*(day*1.15+.012);
c*=mix(vec3(1.),vec3(1.12,.8,.62),smoothstep(.45,.0,wide)*.7); // warm light along the edge of the night
c+=lava*v.a*(1.6-day*.6)*(.85+.15*sin(flow*.7+q.x*40.));
c+=air*(pow(edge,3.)*1.1+.06)*smoothstep(-.25,.6,wide);
if(hills){vec4 h=textureCube(newest,-e);c=mix(h.rgb*h.rgb,c,smoothstep(0.,.05,h.a));} // behind the painted hills
gl_FragColor=vec4(c,1.);${fogEnd}}`);
// thin shell of air around a planet, seen past its edge
const airMat=(color,sunSide,size,hills)=>shader({newest,hills:{value:!!hills},air:colour(color),sunSide:{value:sunSide},size:{value:size}},'varying vec3 w,o;varying float big;void main(){vec4 v=modelMatrix*vec4(position,1.);w=v.xyz;o=modelMatrix[3].xyz;big=length(modelMatrix[0]);gl_Position=projectionMatrix*viewMatrix*v;}',
`varying vec3 w,o;varying float big;uniform samplerCube newest;uniform bool hills;uniform vec3 air,sunSide;uniform float size;
void main(){vec3 r=normalize(w-cameraPosition),c=cameraPosition-o;vec3 b=c-r*dot(c,r);float l=length(b)/big*size,k=clamp((l-1.)/(size-1.),0.,1.);
float a=exp(-k*5.)*(1.-k)*smoothstep(-.55,.7,dot(normalize(b),sunSide)+.12);if(hills)a*=smoothstep(0.,.05,textureCube(newest,r).a);
gl_FragColor=vec4(air*a*.75*(1.-hide),1.);
#include <colorspace_fragment>
}`,{transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending});
// lit from the side, seen from the station
function sunFor(g,x,z){
 if(!g.userData.each)return g.userData.sun;
 const v=new THREE.Vector3(12-x,0,8-z).normalize();return new THREE.Vector3(v.x*.62-v.z*.8,.42,v.z*.62+v.x*.8).normalize()
}
// o: {kind,colors,seed,air,relief,lava,detail}
function skinOf(o){
 const n=o.detail||512;return print(JSON.stringify([o.kind,o.colors,o.seed,n]),n,n/2,skinCode(o.kind,o.colors,o.seed||1),{type:o.relief?fine:THREE.UnsignedByteType})
}
function airShell(g,at,size,air,sunSide){
 const m=new THREE.Mesh(unit,airMat(air,sunSide,1.28,g.userData.hills));m.position.copy(at);m.scale.setScalar(size*1.28);m.renderOrder=3;g.add(m)
}
function planet(g,x,y,z,size,o){
 const s=sunFor(g,x,z),m=new THREE.Mesh(unit,planetMat(skinOf(o),s,{hills:g.userData.hills&&!pixel,...o}));m.position.set(x,y,z);m.scale.setScalar(size);m.rotation.set(o.tip||0,o.turn||0,.2);m.renderOrder=3;
 if(pixel){asSprite(g,m,size*1.03,size*1.03,inShades([...o.colors.slice(0,o.lava?2:4),...o.lava?[o.lava,'#ffb04a']:[]]),{air:o.air,radius:size,sunSide:s});return m}
 g.add(m);
 if(o.air)airShell(g,m.position,size,o.air,s);return m
}
// ring of Saturn as a strip from the inside to the outside, with its gaps and hundreds of fine grooves
const ringStrip=(()=>{
 const n=1024,data=new Uint8Array(n*4),rand=seedRandom(21),part=(v,a,b,s=.006)=>smooth((v-a)/s)*smooth((b-v)/s);
 let slow=0,fast=0;
 for(let i=0;i<n;i++){
  const v=i/n;slow+=(rand()-.5-slow*.04)*.5;fast=rand()-.5;const grain=slow*.1+fast*.16;
  const c=part(v,.02,.2,.04)*(.16+v*.6),b=part(v,.2,.6)*(.86+grain*.5),a=part(v,.665,.98)*(.62+grain*.45)*(1-.9*part(v,.88,.892,.003));
  const k=Math.max(0,Math.min(1,c+b+a)),t=.62+.3*k+grain*.55-(v>.66?.1:0);
  data.set([t*255,t*(v<.2?.82:.9)*255,t*(v<.2?.66:.74)*255,k*255].map(q=>Math.max(0,Math.min(255,q))),i*4)
 }
 const t=new THREE.DataTexture(data,n,1);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t
})();
const ringMat=(sunSide,color)=>shader({strip:{value:ringStrip},sunSide:{value:sunSide},color:colour(color)},
'varying vec3 p,w;varying float big;void main(){p=position;big=length(modelMatrix[0].xyz);w=mat3(modelMatrix)*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',`varying vec3 p,w;varying float big;uniform sampler2D strip;uniform vec3 sunSide,color;
void main(){float r=(length(p.xy)-8.)/7.;vec4 v=texture2D(strip,vec2(r,.5));
// shadow of the planet, soft at its edge
float l=dot(w,sunSide);if(l<0.)v.rgb*=.05+.95*smoothstep(.97,1.05,length(w-sunSide*l)/big/6.6);
gl_FragColor=vec4(v.rgb*v.rgb*color*1.25,v.a*.96);${fogEnd}}`,{transparent:true,depthWrite:false,side:THREE.DoubleSide});
const saturnSkin={kind:0,colors:['#f2dcae','#c9a06a','#a87a4e','#f8ecd0'],seed:3,detail:1024};
function ringed(g,x,y,z,size,o,tip=.36,roll=-.32){
 const s=sunFor(g,x,z),all=new THREE.Group(),tilt=new THREE.Group(),ring=new THREE.Mesh(ringGeo,ringMat(s,o.ringColor||'#ffffff'));
 const globe=new THREE.Mesh(unit,planetMat(skinOf(o),s,{air:o.air||'#6b4c22',ring:1,ringMap:ringStrip}));globe.scale.setScalar(6.6);
 ring.rotation.x=-Math.PI/2;tilt.add(globe,ring);tilt.rotation.set(tip,0,roll);globe.renderOrder=3;ring.renderOrder=4;
 all.add(tilt);all.position.set(x,y,z);all.scale.setScalar(size);all.lookAt(12,3.4,8);
 if(pixel)asSprite(g,all,size*15.5,size*9.5,inShades(o.colors));else g.add(all);return globe
}
const relay=[[geo,1.6,1.6,2.4,0,0,0,'#c9cde0',.2],[geo,1.2,1.2,.5,0,0,1.4,'#8b90a8',.2],[geo,.5,.5,.5,0,0,1.8,'#ff9f3d',.9],[geo,.2,1.6,.2,0,1.5,0,'#8b90a8',.2],[geo,1.8,.2,1.8,0,2.3,0,'#eef0fa',.3],[geo,.3,.3,.3,0,2.7,0,'#ff5a4a',1.6]];
for(const s of [-1,1])relay.push([geo,1,.2,.2,s*1.2,0,0,'#8b90a8',.2],[geo,3.6,.1,1.8,s*3.4,0,0,'#2360bd',.25],[geo,3.6,.12,.1,s*3.4,0,0,'#a9c8ff',.5],[geo,.1,.12,1.8,s*3.4,0,0,'#a9c8ff',.5]);
const relayGeo=bake(relay);lasting.add(relayGeo);
function satellites(g){
 const material=lit({vertexColors:true},'sky');
 for(const [x,y,z,a] of [[52,7,-8,.7],[-30,7,25,-.8]]){const m=mesh(g,relayGeo,material,false);m.position.set(x,y,z);m.rotation.set(.35,a,.2)}
}

// Ground far below the station, which stands on legs. types: 0 dunes, 1 craters, 2 ice, 3 neon grid.
// The surface is printed once as a tile that repeats: slopes in red and green, brightness in blue, cracks and stones in alpha.
const groundY=-7;
const tileCode=type=>new THREE.ShaderMaterial({defines:{TILE:1,TYPE:type},vertexShader:flat,fragmentShader:'varying vec2 q;'+noiseCode+`
float mark;
float layer(vec2 v,int per,int n,float seed){float s=0.,a=.5;for(int i=0;i<n;i++){wrapAt=float(per);s+=a*noise(vec3(v*float(per),seed+float(i)*7.3));per*=2;a*=.5;}return .5+s*.85;}
float bowls(vec2 v,int n,float keep){v*=float(n);vec2 i=floor(v);float h=0.;for(int k=0;k<9;k++){vec2 o=i+vec2(k%3,k/3)-1.;ivec3 c=ivec3((ivec2(o)+n)%n,n);vec3 r=rnd(c),m=rnd(c+50);
 if(r.y>keep)continue;float size=.14+.34*r.x*r.x,l=length(v-o-.2-.6*m.xy)/size;l+=(layer(q,24,2,3.)-.5)*.25;if(l<2.2)h+=size/float(n)*(l<1.?(l*l*l-1.)*.62+.3*l*l:.3*exp(-(l-1.)*3.4));}return h;}
float height(vec2 v){mark=0.;
#if TYPE==0
 float w=layer(v,3,4,1.),a=v.x*3.+v.y*8.+w*2.6+layer(v,9,3,5.)*.25,f=fract(a),dune=f<.72?f/.72:(1.-f)/.28;dune=dune*dune*(3.-2.*dune);
 float fine=sin((v.x*24.+v.y*66.+layer(v,8,3,9.)*5.)*6.2832);mark=smoothstep(-.0004,-.0016,bowls(v,46,.14));
 return dune*.016*(.5+w)+fine*.00042*(1.-.5*dune)+layer(v,6,6,3.)*.018;
#elif TYPE==1
 return bowls(v,3,.75)*1.1+bowls(v+.31,7,.7)+bowls(v+.67,17,.4)*.9+bowls(v+.13,41,.35)*.8+layer(v,5,8,2.)*.02;
#else
 float w=layer(v,5,4,6.)-.5;vec2 u=v+w*.05;wrapAt=5.;float k=abs(noise(vec3(u*5.,4.)));wrapAt=13.;float m=abs(noise(vec3(u*13.,8.)));
 float crack=max(smoothstep(.022,.004,k),smoothstep(.02,.003,m)*.6*smoothstep(.45,.6,layer(v,4,3,12.)));mark=crack;
 return layer(v,4,7,3.)*.024+layer(v+w*.1,16,4,8.)*.006-crack*.0025;
#endif
}
void main(){float e=1./1024.,h=height(q),k=mark,x=height(q+vec2(e,0.))-h,y=height(q+vec2(0.,e))-h;vec2 n=vec2(x,y)/e;
gl_FragColor=vec4(clamp(n*.5+.5,0.,1.),clamp(layer(q,4,8,15.)+h*4.,0.,1.),k);}`});
const farOut=(()=>{ // a disc up to the horizon
 const g=new THREE.RingGeometry(0,1,96,3),a=g.attributes.position;
 for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),l=Math.hypot(x,y),r=[0,60,150,6000][Math.round(l*3)]/(l||1);a.setXYZ(i,x*r,0,-y*r)}
 return g
})();lasting.add(farOut);
const groundCode=`uniform sampler2D map;uniform vec3 a,b,edge,crack,shine;
#ifdef PIXEL
float foot;vec2 wide_;
#define TEX(t,v,size) textureLod(t,v,log2(max(foot*1024./size,1.)))
#else
#define TEX(t,v,size) texture2D(t,v)
#endif
float glint=0.; // marks light on the water that twinkles
#if TYPE>3
float pick(float a,float b){return fract(sin(a*12.9898+b*78.233)*43758.5453);}
#ifdef PIXEL
#define CUT(v,w) step(0.,v)
#else
#define CUT(v,w) clamp((v)/(w)+.5,0.,1.)
#endif
vec3 scene(vec3 w,float far){
#ifdef PIXEL
 float sz=foot;
#else
 float sz=length(fwidth(w.xz))*.8;
#endif
 vec2 at=w.xz-vec2(12.,8.);vec3 c;float az=atan(at.x,-at.y),turn=az/6.28319+.5,rings=log2(far+4.);
#if TYPE==4
 // mown stripes, and round trees in even rows
 vec2 v=vec2(at.x*.94+at.y*.34,at.y*.94-at.x*.34);c=mix(a,b,CUT(sin(v.x*.262+sin(v.y*.045)),sz*.262)*step(far,52.));
 vec2 cell=floor(v/13.),q=v-(cell+.5)*13.,u=vec2(at.x*.94+at.y*.34,at.y*.94-at.x*.34)/far;float there=step(13.,far)*step(far,64.);
 q=vec2(dot(q,vec2(-u.y,u.x)),dot(q,u)*11./sqrt(far*far+121.)); // as seen from the station, so they stand upright
 sz*=.5;c=mix(c,mix(a,b,.5)*vec3(.72,.84,.82),CUT(1.-length((q-vec2(.5,-.9))/vec2(2.1,.7)),sz)*there);
 c=mix(c,crack,CUT(1.9-length(q),sz)*there);c=mix(c,shine,CUT(1.-length(q+vec2(.5,-.5)),sz)*there);
#elif TYPE==5
 // calm water, lighter near by, with short lines of light in even rows
 c=mix(b,a,clamp(floor(smoothstep(14.,130.,far)*4.+.5)/4.,0.,1.));
 float row=rings*5.5,i=floor(row),x=turn*64.+mod(i,2.)*.5+.13*sin(i*2.4),j=floor(x),f=abs(fract(x)-.5),on=step(.45,pick(i,mod(j,64.)));
 float glow=max(0.,1.-abs(mod(az-atan(s.x,-s.z)+3.14159,6.28319)-3.14159)*5.);
 float line=CUT(.27-f,sz/far*9.)*CUT(.17-abs(fract(row)-.5),sz/far*7.);c=mix(c,shine,line*on);
 float path=CUT(glow*.5-.06-abs(fract(x*.5+pick(i,3.)*.3)-.5)*.35-.1*mod(i,2.),.1)*step(.001,glow)*step(s.y,.3);
 c=mix(c,crack,path*CUT(.3-abs(fract(row)-.5),sz/far*7.));if(line*on>.5||path>.5)glint=.4+.6*pick(i,j);
#elif TYPE==6
 // rows of round cloud tops, like scales
 float row=rings*3.1,i=floor(row),f=row-i,n=40.,k=sz/far*4.5;
 vec2 x=fract(vec2(turn*n+mod(i,2.)*.5,turn*n+mod(i+1.,2.)*.5))*2.-1.,h=.62*sqrt(1.-x*x);
 float deep=f<h.y?h.y-f:1.+h.x-f;deep=min(deep,1.6);c=mix(b,a,CUT(.62-deep,k));c=mix(c,shine,CUT(.2-deep,k));c=mix(c,crack,CUT(deep-1.12,k));c=mix(a,c,step(far,95.));
#else
 // a town at night: roofs, even streets, a lamp at every corner
 vec2 v=vec2(at.x*.94+at.y*.34,at.y*.94-at.x*.34),cell=floor(v/10.),q=abs(v-(cell+.5)*10.),l=abs(mod(v+5.,10.)-5.);float side=max(q.x,q.y),there=step(far,130.);
 c=mix(a,b,mod(cell.x+cell.y,2.));c=mix(c,crack,CUT(side-3.9,sz)*there);
 c=mix(c,shine,CUT(.4*max(1.,far/22.)-max(l.x,l.y*min(1.,1.)),sz)*there);
#endif
 // soft shadow of the platform
#if TYPE!=6
 vec2 o=max(abs(at)-vec2(10.,6.)-grown,0.);c*=mix(vec3(1.),vec3(.74,.8,.9),CUT(2.5-length(o),sz));
#endif
 return c;}
#endif
vec3 ground(vec3 w,vec3 e){vec2 at=w.xz-vec2(12.,8.);float far=length(at);vec3 c;
#if TYPE>3
 c=scene(w,far);
#elif TYPE==3
 vec2 g=abs(fract(w.xz/4.+.5)-.5)*4.;
#ifdef PIXEL
 vec2 k=wide_,lines=step(g,max(k*.5,vec2(.05)))*min(vec2(1.),.9/k),wide=vec2(0.);float pulse=.8;
#else
 vec2 k=fwidth(w.xz),lines=smoothstep(k*1.2+.07,k*.3+.03,g)*min(vec2(1.),.35/k),wide=exp(-g*3.2)*min(vec2(1.),.8/k);
 float pulse=.5+.5*pow(.5+.5*sin(far*.12-flow*1.1),6.);
#endif
 c=a+b*(max(lines.x,lines.y)*pulse+max(wide.x,wide.y)*.09);
 // the sun shines on the floor
 float sheen=pow(max(dot(normalize(-e.xz),normalize(s.xz)),0.),40.);c+=shine*sheen*(.12+.5*smoothstep(20.,150.,far))*(.8+.2*sin(far*.9-flow));
#else
 vec4 v=TEX(map,w.xz/46.,46.),u=TEX(map,mat2(.8,.6,-.6,.8)*w.xz/171.+.3,171.);
 vec2 k=((v.rg-.5)+(u.rg-.5))*ROUGH;vec3 n=normalize(vec3(-k.x,1.,-k.y));
 float l=max(dot(n,normalize(vec3(s.x,max(s.y,.32),s.z))),0.);c=mix(a,b,clamp(v.b*.8+u.b*.8-.3,0.,1.));c*=.24+1.5*l;c=mix(c,crack*(.4+l),v.a*.85);
 c+=shine*(pow(max(dot(reflect(-e,n),s),0.),24.)*.5+pow(1.-max(e.y,0.),4.)*.22);
 // shadow of the station
 vec2 o=max(abs(w.xz-vec2(13.,9.))-vec2(12.,8.)-grown,0.);c*=.45+.55*smoothstep(0.,5.,length(o));
#endif
return mix(edge,c,exp(-pow(far/FAR,1.3)));}
#ifdef PIXEL
vec3 groundAt(vec3 d){float t=11./max(-d.y,.0005),side=t*6.28319/N,deep=side/max(-d.y,.0005);vec2 f=normalize(d.xz);foot=sqrt(side*deep)*.8;wide_=side*abs(f.yx)+deep*abs(f);
 return ground(vec3(12.,4.,8.)+d*t,-d);}
#endif
`;
const groundDefines=type=>({TYPE:type,FAR:type===1?'260.':type>3?(type===4?'70.':'120.'):'150.',ROUGH:['.95','.85','1.4','0.'][type]||'0.'});
const groundMat=(type,uniforms,defines)=>shader(uniforms,
'varying vec3 w;uniform vec2 grown;void main(){vec4 v=modelMatrix*vec4(position,1.);w=v.xyz-vec3(grown.x,0.,grown.y);gl_Position=projectionMatrix*viewMatrix*v;gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);}',
`varying vec3 w;uniform vec3 s;`+groundCode+`void main(){gl_FragColor=vec4(ground(w,normalize(cameraPosition-vec3(grown.x,0.,grown.y)-w)),1.);${fogEnd}}`,{defines});
// in the pixel look the squares lie on the ground as they appear from the middle of the station
const pixelGround=()=>shader({grid,N},'varying vec3 w;uniform vec2 grown;void main(){vec4 v=modelMatrix*vec4(position,1.);w=v.xyz-vec3(12.+grown.x,4.,8.+grown.y);gl_Position=projectionMatrix*viewMatrix*v;gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);}',
`varying vec3 w;${crispCode}void main(){vec3 d=normalize(w);d.y=min(d.y,-.0034);vec3 c=look(d).rgb;gl_FragColor=vec4(c*c,1.);${fogEnd}}`);
// one set of legs for each size of the map, kept
const legSets={};
function legsNow(){
 const a=25+grown.value.x*2,b=17+grown.value.y*2,key=a+'x'+b,legs=[];if(legSets[key])return legSets[key];
 for(const x of [1,a-2])for(const z of [1,b-2])legs.push([geo,1,6,1,x,-4.2,z,'#4a4e66',.08],[geo,1.3,.3,1.3,x,-3.2,z,'#8b90a8',.1],[geo,2.6,.5,2.6,x,groundY+.2,z,'#8b90a8',.1],[geo,.3,.3,.3,x,-1.9,z+(z>8?.6:-.6),'#ffcc45',1.4]);
 lasting.add(legSets[key]=bake(legs));return legSets[key]
}
function land(g,type,a,b,edge,crack='#000000',shine='#000000'){
 const map=type<3?print('ground'+type,1024,1024,tileCode(type),{wrapT:THREE.RepeatWrapping,anisotropy:8}):null;
 const uniforms={map:{value:map},s:{value:g.userData.sun},a:colour(a),b:colour(b),edge:colour(edge),crack:colour(crack),shine:colour(shine)},defines=groundDefines(type);
 g.userData.ground={uniforms,defines};
 const m=new THREE.Mesh(farOut,pixel?pixelGround():groundMat(type,uniforms,defines));m.position.set(12,groundY,8);m.renderOrder=1;m.frustumCulled=false;g.add(m);
 g.userData.legs=mesh(g,legsNow(),lit({vertexColors:true},'sky'),false);g.userData.legs.position.set(-grown.value.x,0,-grown.value.y)
}

// Black hole. The way light bends around it is worked out once: for every point of the picture the place where its ray
// goes through the disc, first (red, green) and second time (blue, alpha). A frame only looks up the turning gas there.
const holeWide=15,holeHigh=9;
const bendCode=()=>new THREE.ShaderMaterial({vertexShader:flat,fragmentShader:`varying vec2 q;
void main(){float t=.17;vec3 r=vec3(1.,0.,0.),u=vec3(0.,cos(t),-sin(t)),f=vec3(0.,-sin(t),-cos(t));
vec2 at=(q*2.-1.)*vec2(${holeWide}.,${holeHigh}.);vec3 p=r*at.x+u*at.y-f*26.,v=f,h=cross(p,v);float hh=dot(h,h);vec4 hit=vec4(0.);int n=0;bool gone=false;
for(int i=0;i<900;i++){float l=length(p),k=clamp(l*.035,.012,.5);vec3 o=p;v+=-1.5*hh*p/(l*l*l*l*l)*k;p+=v*k;
 if(l<1.02)break;
 if(o.y*p.y<0.&&n<2){vec2 m=mix(o,p,o.y/(o.y-p.y)).xz;if(n==0)hit.xy=m;else hit.zw=m;n++;}
 if(l>30.&&dot(p,v)>0.){gone=true;break;}}
if(gone){vec2 away=normalize(p.xz+1e-4)*40.;if(n==0)hit=vec4(away,away);if(n==1)hit.zw=away;}
gl_FragColor=hit;}`});
const holeMat=(bend,gasMap)=>shader({bend:{value:bend},gasMap:{value:gasMap}},'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',`varying vec2 q;uniform sampler2D bend,gasMap;
vec4 disc(vec2 m){float r=length(m),jump=dot(fwidth(m),vec2(1.));if(r<2.2||r>13.5||jump>5.)return vec4(0.);
 float a=atan(m.y,m.x)/6.283185,w=.5/pow(r*.34,1.5),k1=fract(flow*.02),k2=fract(k1+.5),m1=abs(k1*2.-1.); // two layers that take turns, so the gas never winds up
 float x=(r-2.4)/11.;vec4 g1=textureLod(gasMap,vec2(a-(k1-.5)*w*9.,x),0.),g2=textureLod(gasMap,vec2(a+.37-(k2-.5)*w*9.,x),0.);float g=mix(g1.r,g2.r,m1);
 float body=smoothstep(2.4,3.2,r)*exp(-(r-3.)*.2)*smoothstep(13.5,8.,r),hot=body*(.25+1.25*g);
 hot*=1.+.75*(-m.x/r)*smoothstep(12.,3.,r); // the side that comes towards us is brighter
 vec3 c=mix(vec3(.5,.05,.012),vec3(1.,.3,.05),smoothstep(.05,.4,hot));c=mix(c,vec3(1.,.72,.36),smoothstep(.35,.85,hot));c=mix(c,vec3(1.,.95,.86),smoothstep(.8,1.5,hot));
 return vec4(c*min(hot*1.5,1.25),clamp(hot*2.3,0.,.97));}
void main(){vec4 b=texture2D(bend,q);vec2 at=(q*2.-1.)*vec2(${holeWide}.,${holeHigh}.);float l=length(at);
vec4 one=disc(b.xy),two=disc(b.zw);float dark=max(smoothstep(2.62,2.55,l),0.);
vec3 c=two.rgb*(1.-one.a)+one.rgb;float a=1.-(1.-one.a)*(1.-two.a)*(1.-dark);
float rim=exp(-abs(l-2.66)*26.)*(1.-one.a)*(1.1-.35*at.x/2.6);c+=vec3(1.,.78,.5)*rim*.75;a=max(a,rim*.8);
c+=vec3(1.,.36,.1)*.16*exp(-max(l-2.6,0.)*.42)*step(2.6,l)*(1.-one.a); // glow
float soft_=smoothstep(1.,.8,abs(q.x*2.-1.))*smoothstep(1.,.75,abs(q.y*2.-1.));
gl_FragColor=vec4(mix(c,fogTint*a,hide)*soft_,a*soft_);
#include <colorspace_fragment>
}`,{transparent:true,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
const swirlCode=()=>new THREE.ShaderMaterial({vertexShader:flat,fragmentShader:'varying vec2 q;'+noiseCode+`void main(){float a=q.x*6.283185,s=0.,k=.5;vec2 o=vec2(cos(a),sin(a));
float w=cloud(vec3(o*1.5,q.y*4.),4);s=ridge(vec3(o*1.8,q.y*13.+w*2.),6)*.7+cloud(vec3(o*3.,q.y*34.+w*3.),6)*.6;gl_FragColor=vec4(vec3(smoothstep(.2,1.,s)),1.);}`});
function blackHole(g,x,y,z,size){
 const t=print('bend',1000,600,bendCode(),{type:fine,generateMipmaps:false,minFilter:THREE.LinearFilter,wrapS:THREE.ClampToEdgeWrapping}),w=print('swirl',1024,512,swirlCode());
 const m=new THREE.Mesh(new THREE.PlaneGeometry(holeWide*2,holeHigh*2),holeMat(t,w));m.position.set(x,y,z);m.scale.setScalar(size);m.lookAt(12,3.4,8);m.rotateZ(.16);m.renderOrder=3;
 if(pixel){asSprite(g,m,holeWide*size*.92,holeHigh*size*.8,['#000000','#2a0a10','#5c1712','#962a12','#cf4a16','#f27a26','#ffab4a','#ffd488','#fff4d8'],{soft:1});g.userData.sprites.at(-1).quick=true}else g.add(m)
}
// northern lights all around. A strip of printed noise that repeats, moved in layers
const curtainCode=()=>new THREE.ShaderMaterial({defines:{TILE:1},vertexShader:flat,fragmentShader:'varying vec2 q;'+noiseCode+`
float loop(vec2 v,int per,int n,float seed){float s=0.,a=.5;for(int i=0;i<n;i++){wrapAt=float(per);s+=a*noise(vec3(v*float(per),seed+float(i)*7.3));per*=2;a*=.5;}return .5+s*.85;}
void main(){gl_FragColor=vec4(loop(q,4,3,1.),loop(q,64,3,5.),loop(q,3,2,9.),1.);}`});
const auroraCode=`uniform sampler2D map;
vec3 curtains(float az,float el){vec3 c=vec3(0.);
for(int i=0;i<3;i++){float j=float(i);
 float wave=textureLod(map,vec2(az+j*.31,flow*.0016+j*.37),0.).r-.5,foot=.075+j*.075+wave*.3+.03*(textureLod(map,vec2(az*3.+j*.2,flow*.004+j*.1),0.).r-.5),v=el-foot;
 if(v<-.03)continue;
 float rays=textureLod(map,vec2(az+wave*.12+flow*.0006*(j-1.),flow*.006+j*.23),0.).g,gate=smoothstep(.36,.66,textureLod(map,vec2(az+j*.43,flow*.0022+j*.31),0.).b);
 rays=smoothstep(.25,.8,rays);float tall=3.6+5.*(1.-rays);
 vec3 hue=mix(vec3(.05,.9,.42),vec3(.06,.5,.75),smoothstep(.02,.16,v));hue=mix(hue,vec3(.42,.1,.8),smoothstep(.12,.36,v));
 c+=hue*smoothstep(-.012,.03,v)*exp(-max(v,0.)*tall)*(.22+.95*rays)*gate*(.48-.11*j);}
return c*smoothstep(.95,.55,el);} // gone overhead
`;
const auroraMat=map=>shader({map:{value:map},newest},'varying vec3 w;void main(){vec4 v=modelMatrix*vec4(position,1.);w=v.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*v;}','varying vec3 w;uniform samplerCube newest;'+auroraCode+`
void main(){vec3 d=normalize(w),c=curtains(atan(d.x,-d.z)/6.283185,asin(d.y))*textureCube(newest,d).a; // behind the mountains
gl_FragColor=vec4(c*(1.-hide),1.);
#include <colorspace_fragment>
}`,{transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending});
const curtain=()=>print('curtain',1024,128,curtainCode(),{wrapT:THREE.RepeatWrapping,generateMipmaps:false,minFilter:THREE.LinearFilter});
function aurora(g){
 if(pixel)return; // painted into the squares, see finishGrid()
 const m=new THREE.Mesh(new THREE.CylinderGeometry(150,150,215,48,1,true).translate(0,107,0),auroraMat(curtain()));m.position.set(12,0,8);m.renderOrder=3;g.add(m)
}
// snow or dust in the air around the station
const moteGeo=new THREE.BufferGeometry();lasting.add(moteGeo);
moteGeo.setAttribute('position',new THREE.Float32BufferAttribute(Array.from({length:1050},()=>Math.random()),3));
const moteMat=(color,wind,size)=>shader({blocky:{value:pixel?1:0},grain,color:colour(color),wind:{value:new THREE.Vector3(...wind)},size:{value:size}},`uniform float flow,grain,size;uniform vec3 wind;varying float k;
void main(){vec3 v=fract(position+wind*flow)*vec3(70.,18.,58.)+vec3(-23.,-5.,-21.);v.x+=sin(flow*.4+position.z*40.)*.4;vec4 m=modelViewMatrix*vec4(v,1.);gl_Position=projectionMatrix*m;
k=smoothstep(3.,7.,-m.z)*smoothstep(45.,20.,-m.z);gl_PointSize=clamp(size*18./max(-m.z,1.),1.,6.)*grain;}`,'uniform vec3 color;uniform float blocky;varying float k;void main(){gl_FragColor=vec4(color,k*.55*(1.-hide)*max(blocky,smoothstep(1.,.3,length(gl_PointCoord-.5)*2.)));\n#include <colorspace_fragment>\n}',{transparent:true,depthWrite:false});
function motes(g,...a){const m=new THREE.Points(moteGeo,moteMat(...a));m.frustumCulled=false;m.renderOrder=5;g.add(m)}
// asteroids: balls with pieces cut off, lit by the sun of their sky
const rockGeos=[3,8,14].map(seed=>{
 const rand=seedRandom(seed),g=new THREE.IcosahedronGeometry(1,5),a=g.attributes.position,v=new THREE.Vector3(),stretch=new THREE.Vector3(1.25,.8+rand()*.2,.9+rand()*.2),rnd3=()=>new THREE.Vector3(rand()-.5,rand()-.5,rand()-.5).normalize();
 const cuts=Array.from({length:16},()=>[rnd3(),.66+rand()*.26]),holes=Array.from({length:9},()=>[rnd3(),.16+rand()*.3]);
 for(let i=0;i<a.count;i++){
  v.fromBufferAttribute(a,i).normalize();let r=1;
  for(const [n,k] of cuts){const q=n.dot(v);if(q>k)r=Math.min(r,k/q)}
  for(const [n,k] of holes){const l=n.distanceTo(v)/k;if(l<1.4)r+=k*(l<1?(l*l-1)*.42+.07:.07*(1.4-l)/.4)}
  r+=.018*Math.sin(v.x*11+v.y*7)*Math.sin(v.z*13-v.x*5);v.multiplyScalar(r).multiply(stretch);a.setXYZ(i,v.x,v.y,v.z)
 }
 g.deleteAttribute('uv');g.computeVertexNormals();lasting.add(g);return g
});
const rockMat=sunSide=>shader({s:{value:sunSide}},`varying vec3 n,e;varying float k,far;void main(){vec4 v=vec4(position,1.);vec3 m=normal;k=0.;
#ifdef USE_INSTANCING
k=fract(length(instanceMatrix[0].xyz)*7.3);v=instanceMatrix*v;m=mat3(instanceMatrix)*m;
#endif
n=normalize(m);vec4 w=modelMatrix*v;e=cameraPosition-w.xyz;far=length(e);gl_Position=projectionMatrix*viewMatrix*w;}`,`varying vec3 n,e;varying float k,far;uniform vec3 s;
void main(){vec3 m=normalize(n);float l=max(dot(m,s),0.),rim=pow(1.-max(dot(m,normalize(e)),0.),3.)*smoothstep(-.5,.5,dot(m,s));
vec3 c=mix(vec3(.2,.125,.085),vec3(.21,.17,.15),k)*(1.5*l*vec3(1.15,1.,.82)+vec3(.05,.045,.06))+vec3(.9,.5,.2)*rim*.35;
c=mix(c,vec3(.115,.058,.028),smoothstep(35.,150.,far)*.75);gl_FragColor=vec4(c,1.);${fogEnd}}`);
function pixelRocks(g,list){
 const m=new THREE.InstancedBufferGeometry(),spots=new THREE.InstancedBufferAttribute(new Float32Array(list.length*4),4),kinds=new THREE.InstancedBufferAttribute(new Float32Array(list.length*2),2),board=new THREE.PlaneGeometry(1,1);
 m.index=board.index;m.setAttribute('position',board.attributes.position);m.setAttribute('uv',board.attributes.uv);m.setAttribute('spot_',spots);m.setAttribute('kind_',kinds);m.instanceCount=list.length;
 const o=new THREE.Mesh(m,pixelRock(g.userData.sun));o.frustumCulled=false;o.renderOrder=4;g.add(o);list.sort((a,b)=>b.far-a.far);
 return t=>{
  list.forEach((r,i)=>{const a=r.a+t*r.v,far=r.far+(r.near?grown.value.x:0);spots.setXYZW(i,12+Math.cos(a)*far,r.y,8+Math.sin(a)*far,r.size);kinds.setXY(i,((Math.floor(r.spin*9+t*r.turn*2.5)%rockTurns)+rockTurns)%rockTurns,i%3)});
  spots.needsUpdate=kinds.needsUpdate=true
 }
}
function rocks(g){
 const each=44,rand=seedRandom(5),o=new THREE.Object3D(),material=pixel?null:rockMat(g.userData.sun),kinds=pixel?[]:rockGeos.map(r=>{const m=new THREE.InstancedMesh(r,material,each);m.frustumCulled=false;m.renderOrder=3;g.add(m);return m});
 const list=Array.from({length:each*3},(_,i)=>{const near=i%5<2,far=near?30+rand()*24:56+rand()*95;return {a:rand()*6.283,far,near,y:(rand()-.42)*far*(near?.3:.2),size:(.35+rand()*rand()*1.9)*(.55+far/55),v:(.6+rand())*.1/Math.sqrt(far),spin:rand()*6,turn:(rand()-.5)*.16}});
 if(pixel)return pixelRocks(g,list);
 return t=>{
  // all of them drift the same way round, the near ones faster
  list.forEach((r,i)=>{const a=r.a+t*r.v,far=r.far+(r.near?grown.value.x:0);o.position.set(12+Math.cos(a)*far,r.y,8+Math.sin(a)*far);o.rotation.set(r.spin+t*r.turn,t*r.turn*.7+r.spin,r.spin*2);o.scale.setScalar(r.size);o.updateMatrix();kinds[i%3].setMatrixAt(i/3|0,o.matrix)});
  for(const m of kinds)m.instanceMatrix.needsUpdate=true
 }
}
const PALETTES={'saturn': ['#030e23', '#0a1f34', '#24202c', '#0c2f4a', '#392f3a', '#28314d', '#123f61', '#1d3e73', '#4e3d45', '#175570', '#3f3f60', '#1a4697'],
 'earth': ['#060916', '#0e1530', '#1c2648', '#2b2c4a', '#23432e', '#38603a', '#174158', '#3a2836', '#5c3e44', '#8a5e50', '#c08a68', '#6e5c3b', '#a87a48', '#eab060', '#2e628f', '#4d8dce', '#5d6c84', '#8a97b0', '#d0d4f2', '#ffffff'],
 'mars': ['#35191e', '#492424', '#632d1e', '#753826', '#5c3c3d', '#85422a', '#685054', '#964e31', '#855a53', '#7d7177', '#9599a5', '#fffef8'],
 'hole': ['#0f0b1f', '#2a0f1f', '#151233', '#491920', '#321640', '#1b1f4f', '#612428', '#511f3e', '#3c1b57', '#262a69', '#722742', '#8b4336'],
 'ice': ['#050e26', '#0a1f40', '#0c3154', '#154266', '#145570', '#29617c', '#396e87', '#497f96', '#578da5', '#5f97ae', '#79a5bb', '#0f4a55', '#14756e', '#1fa88a', '#3fd6a4', '#2f3a8c', '#5a3fae'],
 'belt': ['#111016', '#2b1f1d', '#1b233a', '#452f1f', '#614023', '#524339', '#7e5228', '#6a5544', '#966636', '#b17d4a', '#d79b5e', '#fffbed'],
 'galaxy': ['#190d35', '#0a2640', '#201652', '#3b0f47', '#183059', '#332067', '#11456e', '#5a1462', '#491f7a', '#701a7f', '#4b3a8c', '#b086aa'],
 'retro': ['#0e0423', '#250938', '#4c182f', '#3e0c58', '#6f1864', '#5f2f80', '#932372', '#bd1e87', '#587cb3', '#d952b1', '#ffba4c', '#87b6f1'],
 'moon': ['#0d0e1a', '#1d1e31', '#212540', '#2c2d54', '#3b3b44', '#363768', '#4e4e58', '#5f606a', '#70707b', '#7e7e8b', '#8a8a96', '#ffffff']};

// ---- what floats in the calm skies: clouds far out, and balloons, birds, lanterns or petals around the maze ----
// One sheet of small drawings for each sky. A drawing is a rule (x,y) => colour, so it can be made of big pixels or smooth.
const sheetW=192,sheetH=160,sheets={};
const cloudShapes=[[2,2,92,32],[98,2,62,24],[98,30,40,16],[142,30,26,11]];
// a puffy cloud: a row of balls on a flat foot. [light, body, shade]
const puffy=(w,h,[light,body,shade],long)=>{
 const n=long?5:4,balls=Array.from({length:n},(_,i)=>{const k=(i+.5)/n,r=(long?.3:.5)*h*(.55+.45*Math.sin(Math.PI*(k*.9+.08)))*(i%2?1:.86);return long?[w*(.14+.72*k),h*(.45+.16*(i%2)),w*.2,h*.2]:[w*(.17+.66*k),h-1-r,r*w/h*.42,r]});
 const in_=(x,y)=>y<h-1&&(balls.some(([a,b,p,q])=>((x-a)/p)**2+((y-b)/q)**2<1)||!long&&y>h*.68&&Math.hypot(Math.max(Math.abs(x-w/2)-w*.34,0),(y-h*.84))<h*.16);
 return (x,y)=>!in_(x,y)?0:!in_(x-h*.05,y-h*.13)?light:!in_(x+h*.04,y+h*.2)||y>h*.84?shade:body
};
const rope='#8a6a58',guestsArt={
 balloon:([a,b,c])=>(x,y)=>{const v=y<15?(15-y)/13:(y-15)/19,w=v<1?13*Math.sqrt(1-v*v):0,u=(x-16)/Math.max(w,.1);
  if(y<32&&Math.abs(u)<1){const band=Math.floor((Math.asin(u)/Math.PI+.5)*5);return y>13&&y<17?c:band%2?(u>.55?c:b):u>.72?c:a}
  return y<37&&y>=30&&(Math.abs(x-13.5)<.6||Math.abs(x-18.5)<.6)?rope:y>=36&&y<41&&Math.abs(x-16)<3.6?(y<37.2?'#c89a70':'#a87850'):0},
 party:([a,b,c])=>(x,y)=>{const u=(x-16)/7.5,v=(y-13)/9.5,r=u*u+v*v;return r<1?((u+.4)**2+(v+.42)**2<.07?b:(u-.25)**2+(v+.25)**2>1.02?c:a):Math.abs(x-16)<1.6-(y-22)*.2&&y>=22&&y<24?c:y>=24&&y<40&&Math.abs(x-16-Math.sin(y*.45)*1.1)<.55?b:0},
 up:([a,b])=>(x,y)=>{const u=Math.abs(x-16);return u<11&&Math.abs(y-(20-7*Math.sin(Math.min(u/9,1.25)*1.57)))<1.5-u*.05?(u>7?b:a):(u/2.4)**2+((y-20.5)/1.9)**2<1?a:0},
 down:([a,b])=>(x,y)=>{const u=Math.abs(x-16);return u<11&&Math.abs(y-(19+(u/11)**2*3.5-Math.sin(u/11*3.14)*2))<1.5-u*.05?(u>7?b:a):(u/2.4)**2+((y-20.5)/1.9)**2<1?a:0},
 lantern:([a,b,c])=>(x,y)=>{const u=Math.abs(x-16),v=(y-16)/9,w=7.2*Math.sqrt(Math.max(1-v*v*.5,0));return Math.abs(v)<1&&u<w?(Math.abs(v)>.86?c:u<3.4&&Math.abs(v)<.62?b:Math.floor(y)%4===0?'#f09a4a':a):y>=25&&y<30&&u<.6?c:y>=29&&y<33&&u<1.3?a:0},
 petal:([a,b])=>(x,y)=>{const u=(x-16)*.8+(y-16)*.6,v=(y-16)*.8-(x-16)*.6;return (u/3.2)**2+(v/1.7)**2<1?(v<0?b:a):0},
 boat:([a,b,c])=>(x,y)=>y>=30&&y<34&&Math.abs(x-16)<9-(y-30)*.9?(y<31?b:c):Math.abs(x-16)<.6&&y>7&&y<30?rope:x>17&&y>8&&y<28&&x-17<(y-8)*.48?a:x<15&&y>13&&y<28&&15-x<(y-13)*.42?b:0
};
function drawings(id){
 const l=looks[id],key=id+pixel;if(sheets[key])return sheets[key];
 const k=pixel?1:4,c=document.createElement('canvas'),g=c.getContext('2d');c.width=sheetW*k;c.height=sheetH*k;
 const put=(f,ox,oy,w,h)=>{for(let y=0;y<h*k;y++)for(let x=0;x<w*k;x++){const v=f((x+.5)/k,(y+.5)/k);if(v){g.fillStyle=v;g.fillRect(ox*k+x,oy*k+y,1,1)}}};
 cloudShapes.forEach(([x,y,w,h])=>put(puffy(w,h,l.cloud,l.long),x,y,w,h));
 l.guests.forEach(([name,colors],i)=>put(guestsArt[name](colors),i%6*32,56+(i/6|0)*48,32,48));
 const t=sheets[key]=new THREE.CanvasTexture(c);t.premultiplyAlpha=true;t.generateMipmaps=!pixel;t.minFilter=pixel?THREE.LinearFilter:THREE.LinearMipmapLinearFilter;return t
}
// spot_: heading, height (clouds: angle, else metres), distance, pale. tile_: place in the sheet. move_: turn, phase, swing, 1 = flaps, 2 = falls, 3 = rises
const floatMat=(id,clouds)=>shader({grid,newest,N,board:{value:drawings(id)},haze:colour(looks[id].fog),hard:{value:pixel?1:0},clouds:{value:clouds?1:0}},`attribute vec4 spot_,tile_,move_;uniform float flow,N,clouds;uniform vec2 grown;varying vec2 q;varying vec3 e;varying vec4 tile;varying float pale;
void main(){float a=spot_.x+flow*move_.x,r=spot_.z+(1.-clouds)*grown.x,t=flow+move_.y*40.;vec3 f=vec3(sin(a),0.,-cos(a)),side=vec3(cos(a),0.,sin(a)),up=vec3(0.,1.,0.),m=vec3(12.+grown.x,4.,8.+grown.y);
if(clouds>.5){f=vec3(sin(a)*cos(spot_.y),sin(spot_.y),-cos(a)*cos(spot_.y));up=cross(side,f);m+=f*r;}
else{float y=spot_.y+sin(t*.5)*move_.z;if(move_.w>1.5)y=14.-mod((move_.w<2.5?t:-t)*.45+spot_.y,20.);m+=f*r+vec3(0.,y,0.)+side*sin(t*.35)*move_.z*1.5;}
tile=tile_;if(move_.w==1.&&fract(t*.55)>.62&&fract(t*2.2)>.5)tile.x+=32.;
float size=r*6.28319/max(N,900.);size*=clouds>.5?1.:smoothstep(7.,13.,distance(m,cameraPosition));
q=uv;pale=spot_.w;vec3 v=m+(side*position.x*tile.z+up*position.y*tile.w)*size;e=v-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
`varying vec2 q;varying vec3 e;varying vec4 tile;varying float pale;uniform sampler2D board;uniform samplerCube newest;uniform vec3 haze;uniform float hard,clouds;${crispCode}
void main(){vec2 t=vec2(q.x,1.-q.y)*tile.zw;if(hard>.5){t-=.5;vec2 w=fwidth(t),i=floor(t),f=t-i;t=i+.5+vec2(crisp(f.x,w.x),crisp(f.y,w.y));}
t+=tile.xy;vec4 v=texture2D(board,vec2(t.x/${sheetW}.,1.-t.y/${sheetH}.));
if(clouds>.5)v*=hard>.5?step(.12,look(e).a):smoothstep(.02,.1,textureCube(newest,e).a); // behind the hills
if(v.a<.02)discard;vec3 c=v.rgb/v.a;gl_FragColor=vec4(mix(c*c,haze,pale),v.a);${fogEnd}}`,{transparent:true,depthWrite:false});
function floats(g,id,list,clouds){
 const m=new THREE.InstancedBufferGeometry(),b=new THREE.PlaneGeometry(1,1);m.index=b.index;m.setAttribute('position',b.attributes.position);m.setAttribute('uv',b.attributes.uv);
 for(const [i,k] of ['spot_','tile_','move_'].entries())m.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(v=>v[i])),4));
 m.instanceCount=list.length;const o=new THREE.Mesh(m,floatMat(id,clouds));o.frustumCulled=false;o.renderOrder=clouds?3:4;g.add(o);return o
}
// rows of clouds all around at even distances: [how many, height, shapes, pale, speed]
const cloudRows=(g,id,rows)=>floats(g,id,rows.flatMap(([n,el,shapes,pale,speed],j)=>Array.from({length:n},(_,i)=>{const k=shapes[i%shapes.length];return [[(i+j*.37)/n*6.28319,el+(i%2-.5)*.035,120-j*3,pale],cloudShapes[k],[speed,0,0,0]]})),true);
// guests: [which drawing, how many, height, distance, turn, swing, way of moving]
function company(g,id,rows){
 g.userData.guests=floats(g,id,rows.flatMap(([k,n,y,r,turn,swing,way=0],j)=>Array.from({length:n},(_,i)=>{const d=k+(way===1?0:i%(rows[j][7]||1));return [[(i+j*.4)/n*6.28319,y+(i%3-1)*(way>1?6.7:1.3),r+i%2*5,0],[d%6*32,56+(d/6|0)*48,32,48],[turn,i/n+j*.3,swing,way]]})),false)
}
// the ground below, painted by rule: 4 grass with rows of trees, 5 water, 6 a sea of clouds, 7 a town at night
function plain(g,type,a,b,edge,crack,shine){
 const uniforms={map:{value:null},s:{value:g.userData.sun},a:colour(a),b:colour(b),edge:colour(edge),crack:colour(crack),shine:colour(shine)},defines=groundDefines(type);
 g.userData.ground={uniforms,defines};const m=new THREE.Mesh(farOut,pixel?pixelGround():groundMat(type,uniforms,defines));m.position.set(12,-7,8);m.renderOrder=2;m.frustumCulled=false;g.add(m)
}

// ---- the skies ----
// fog: its own colour of the air, mixed with the one of the arena. light: [from above, from below, sun]. sun: [heading, height].
// stars: how many. view: [heading, tilt] of the small picture. lift: how high meteors fly, 0 for none.
// hills: land is painted on the dome, planets stand behind it.
// each: the sun is out of sight, so every planet gets the light that suits it.
// dome: how it is painted, see paintCode. build(g) adds the parts and may return move(t), called every frame.
const looks={
 saturn:{palette:PALETTES.saturn,fog:'#071a30',light:['#dce8ff','#33506e','#fff0d6'],sun:[-1.35,.42],each:true,view:[-.3,.05],dome:`
 c=mix(rgb(0x0b2338),rgb(0x040a1c),smoothstep(-.2,.9,abs(d.y)));
 float band=exp(-pow((d.y-.1+d.x*.34-d.z*.12)*2.6,2.));vec4 g=gas(d,2.,rgb(0x1c8f9e),rgb(0x2b56b8)),w=gas(d.zxy,14.,rgb(0xc07a3c),rgb(0x8a4a7a));
 c+=g.rgb*(.16+.62*band)+w.rgb*.42*smoothstep(.2,1.,dot(d,dir(-.75,.1)))+rgb(0x2c5c7c)*band*.16;
 c+=vec3(.75,.88,1.)*(dots(d,260.,.02+.09*band)*.4+dots(d,120.,.012*band)*.7);star=1.-.5*g.a*band;`,
 build(g){
  // Saturn in the north, a bit to the left of straight ahead, and a smaller world on each other side
  ringed(g,-21,6,-100,2.5,saturnSkin);satellites(g);
  const moon=planet(g,112,7,46,8.5,{kind:1,colors:['#57546c','#8a86a0','#b9b4c8','#d8d4e4'],seed:4,relief:9,air:'#2a3450'}),blue=planet(g,-30,6,104,11,{kind:2,colors:['#0f4a94','#3d8f8a','#7a9a6a','#e4f2ff'],seed:7,relief:4,detail:1024,air:'#3f9aff'});
  const red=planet(g,-88,10,-32,6.5,{kind:1,colors:['#6e2a24','#a8482f','#d08050','#e8b088'],seed:9,relief:8,air:'#c8552a'});
  return t=>{moon.rotation.y=t*.008;blue.rotation.y=t*.012;red.rotation.y=t*.01}
 }},
 earth:{palette:PALETTES.earth,fog:'#081a38',stars:.7,light:['#dcebff','#3a5a90','#fff4e0'],sun:[1.05,.05],view:[.55,-.02],dome:`
 vec3 ax=normalize(vec3(.02,1.,.07)),C=-ax/cos(.15);float b=dot(d,C),q=b*b-dot(C,C)+1.,h=asin(dot(d,ax))+.15;
 float side=smoothstep(-.75,.9,dot(normalize(d.xz),normalize(s.xz))),toward=max(dot(d,s),0.);vec3 air=mix(rgb(0x0c2a66),rgb(0x4aa2f4),side);
 c=rgb(0x02040c);vec4 g=gas(d,5.,rgb(0x2b3f8a),rgb(0x57408a));float band=exp(-pow((d.y-.42-d.x*.5+d.z*.2)*3.2,2.));c+=(g.rgb*.5+rgb(0x2a3468)*.12)*band+vec3(.8,.88,1.)*dots(d,260.,.015+.09*band)*.45;
 if(q>0.&&b>0.){
  vec3 n=d*(b-sqrt(q))-C,w=vec3(cloud(n*9.,4),cloud(n*9.+7.,4),cloud(n*9.+15.,4))-.5;float day=smoothstep(-.035,.11,dot(n,s));
  float m=cloud(n*7.+w*.35+9.,10),land=smoothstep(.488,.495,m),dry=cloud(n*16.+30.,6),rough=ridge(n*38.,6);
  vec3 sea=mix(rgb(0x07285e),rgb(0x1f7aa8),smoothstep(.41,.495,m)),soil=mix(mix(rgb(0x2c5a34),rgb(0x6e7a40),smoothstep(.4,.55,dry)),rgb(0xa8875a),smoothstep(.52,.68,dry))*(.7+.55*rough);
  float puffs=cloud(n*vec3(24.,24.,34.)+w*7.+60.,9),lit=puffs-cloud((n+s*.0016)*vec3(24.,24.,34.)+w*7.+60.,6),cover=smoothstep(.5,.68,puffs);
  vec3 up=mix(mix(sea,soil,land),vec3(.8,.86,.92)*(.8+lit*2.),cover*.93);
  up+=rgb(0xffd8a0)*(1.-land)*(1.-cover)*pow(max(dot(reflect(d,n),s),0.),30.)*.7;
  float town=smoothstep(.5,.72,cloud(n*52.+90.,4))*land*(1.-cover*.85);
  vec3 dark=rgb(0x040b1e)+rgb(0x12203e)*cover*.6+rgb(0xffb45e)*town*(specks(n,900.,.5)+specks(n,1900.,.75)*.8+.06)*1.3;
  up=mix(dark,up*mix(vec3(1.,.66,.45),vec3(.82),smoothstep(.1,.6,day)),day);c=mix(up,air*(.3+.55*side),exp(h*15.)*.9);star=0.;
 }else{
  c+=air*(exp(-h*24.)*.55+exp(-h*90.)*.6)*(.22+.78*side)+rgb(0x2fae7a)*exp(-pow((h-.05)*60.,2.))*(1.-side)*.16;
  c+=rgb(0xff8a3c)*exp(-h*34.)*pow(toward,14.)*.8;star=smoothstep(.0,.16,h);
 }

#ifdef PIXEL
#define HALO rgb(0xffa878)*.75
#else
#define HALO rgb(0xffe0b0)
#endif
 float r=length(d-s);c+=HALO*(exp(-r*9.)*.4+exp(-r*30.)*.6)+vec3(1.,.97,.9)*inside(.036-r)*step(0.,h);star*=smoothstep(.08,.4,r);`,
 build(g){
  satellites(g);const moon=planet(g,-70,24,-62,6,{kind:1,colors:['#5c5b64','#8e8d96','#bcbac0','#dedce0'],seed:2,relief:9});return t=>{moon.rotation.y=t*.005}
 }},
 mars:{palette:PALETTES.mars,hills:true,fog:'#3a1a14',light:['#ffdcc4','#6a3a30','#ffd9b0'],sun:[-.85,.2],stars:.35,lift:0,view:[-.6,.06],dome:`
 float r=length(d-s),up=max(el,0.),veil=cloud(vec3(d.xz/(up+.16)*vec2(.5,.8)+cloud(d*2.,3)*.8,2.),6);
 c=mix(rgb(0x925236),rgb(0x5e2c22),smoothstep(0.,.3,up));c=mix(c,rgb(0x23101c),smoothstep(.2,1.05,up));
 c*=.72+.56*veil;c=mix(c,rgb(0x8fb4c8),exp(-r*4.6)*.55);c+=rgb(0xbfe0f0)*exp(-r*15.)*.6;c=mix(c,vec3(1.,.99,.95),inside(.034-r));star=max(smoothstep(.35,.95,up),.06);
 for(int i=0;i<3;i++){float j=float(i),n=crest(az,1.+j*5.,2.2+j*1.7,7),e=crest(az,20.+j,30.,4)-.5;
  float top=-.012+(smoothstep(.45,.475,n+e*.03)*.045+smoothstep(.53,.55,n+e*.03)*.05+smoothstep(.6,.615,n)*.03+max(n-.3,0.)*.05+e*.006)*(1.-j*.27),k=inside(top-el);if(k<=0.)continue;
  float turn=sign(sin(atan(s.x,-s.z)-az)),gul=ridge(vec3(sin(az)*34.,cos(az)*34.,el*9.+j),6),gu2=ridge(vec3(sin(az+turn*.002)*34.,cos(az+turn*.002)*34.,el*9.+j+.02),6);
  float bed=cloud(vec3(az*2.,el*230.*THIN,j*4.),4),l=clamp(.46+(gul-gu2)*3.2+(bed-.5)*.75,0.,1.);
  vec3 v=mix(mix(rgb(0x4a1f1a),rgb(0x36130f),j*.5),mix(rgb(0x9c5836),rgb(0x90482b),j*.5),l);
  c=mix(c,mix(v,rgb(0x7c4029),clamp(.5-j*.2+exp(-max(el,0.)*46.)*.5,0.,1.)),k);star*=1.-k;}
 if(el<-.012){c=rgb(0x7c4029);star=0.;}`,
 build(g){
  land(g,0,'#4c2218','#8e4c30','#7c4029','#331712','#4a2210');motes(g,'#e0a070',[.035,-.004,.012],2.6);
  const a=planet(g,70,40,-52,3.4,{kind:1,colors:['#54443f','#7c665c','#a08a7c','#b8a494'],seed:5,relief:10});a.scale.set(3.9,3,3.2);planet(g,-20,46,100,2,{kind:1,colors:['#54443f','#7c665c','#a08a7c','#b8a494'],seed:6,relief:10});return t=>{a.rotation.y=t*.02}
 }},
 hole:{palette:PALETTES.hole,fog:'#140a14',light:['#ffe2cc','#3a3058','#ffcf9a'],sun:[-.3,.12],each:true,view:[-.3,.03],dome:`
 // light from behind the hole is bent around it
 vec3 f=dir(-.29,.032);float r=length(d-f);vec3 v=d;if(r<1.)v=normalize(f+(d-f)*(1.-.021/(r*r+.004)*smoothstep(1.,.3,r)));
 vec4 g=gas(v,8.,rgb(0x274a9c),rgb(0x6a2f94)),w=gas(v*vec3(1.,1.5,1.),21.,rgb(0xb8482a),rgb(0x7a2446));
 float near=exp(-r*1.7);c=mix(rgb(0x070613),rgb(0x0c0816),near);c+=g.rgb*.62*(1.-near)+w.rgb*near*.85+rgb(0xa03c18)*exp(-r*5.5)*.3;
 // a stream of gas pulled in from the east
 float path=el-.045-.1*sin(az*2.-.2)*smoothstep(-.2,.9,az),grit=ridge(vec3(az*3.,path*22.,2.),6),wide=mix(30.,15.,smoothstep(0.,1.6,az));
 c+=mix(rgb(0xff8a44),rgb(0xa83a4a),smoothstep(.2,1.6,az))*exp(-pow(path*wide,2.))*smoothstep(2.,.5,az)*smoothstep(-.25,.15,az)*(.08+grit)*.5;
 c+=vec3(1.,.9,.82)*(dots(v,260.,.035)*.45+dots(v,110.,.012)*.7);star=smoothstep(.16,.34,r)*(1.-.4*g.a);`,
 build(g){
  blackHole(g,-20,7.5,-96,2.75);
  const cracked=planet(g,108,8,30,8,{kind:3,colors:['#1c1720','#3c2c34','#000000'],seed:4,lava:'#ff5a1c',air:'#a83a16',relief:-3}),blue=planet(g,-14,8,104,9,{kind:0,colors:['#6a86c8','#34508e','#9ab4e4','#c4d8ff'],seed:11,air:'#4a78e0'});
  planet(g,-92,9,14,4.5,{kind:1,colors:['#3c3052','#5e4c7a','#8a78a4','#a898c0'],seed:8,relief:9});return t=>{cracked.rotation.y=t*.01;blue.rotation.y=t*.012}
 }},
 ice:{palette:PALETTES.ice,aurora:true,hills:true,fog:'#0d3142',light:['#d8f4ff','#5f8fb0','#dff2ff'],sun:[2.2,.5],each:true,stars:.9,lift:.24,view:[-.15,.16],dome:`
 float up=max(el,0.);c=mix(rgb(0x1c5e72),rgb(0x0a2746),smoothstep(0.,.26,up));c=mix(c,rgb(0x040a1e),smoothstep(.14,.85,up));
 vec4 g=gas(d,6.,rgb(0x1f6a8a),rgb(0x3a4a9a));float band=exp(-pow((d.y-.62+d.x*.3)*2.8,2.));c+=g.rgb*band*.4;c+=vec3(.85,.94,1.)*dots(d,260.,.02+.07*band)*.45*smoothstep(.05,.3,up);
 vec3 o=dir(2.6,.15);float r=length(d-o);c+=rgb(0x5a9ac0)*(exp(-r*5.)*.2+exp(-r*13.)*.22);star=max(smoothstep(.02,.2,up)*(1.-exp(-r*9.)),.06);
 float n=crest(az,3.,2.4,8),m=crest(az,9.,4.2,8);
 mountains(c,star,d,az,el,-.008+max(n-.3,0.)*.42,3.,5.,rgb(0x12344e),rgb(0x3c7898),vec4(rgb(0x86b4ca),.75),rgb(0x1f5c74),.42);
 mountains(c,star,d,az,el,-.01+max(m-.32,0.)*.27,8.,8.,rgb(0x0e2a42),rgb(0x3a7494),vec4(rgb(0xa4c8da),1.),rgb(0x2f667e),.12);
 if(el<-.01){c=rgb(0x2f667e);star=0.;}`,
 build(g){
  land(g,2,'#33667f','#7aa6ba','#2f667e','#154258','#2a8a80');motes(g,'#ffffff',[.008,-.028,.005],2.6);aurora(g);
  planet(g,62,20,104,14,{kind:1,colors:['#7896a8','#a8c4d2','#cfe2ea','#eef8fc'],seed:12,relief:8,detail:1024,air:'#5a9ac0'})
 }},
 belt:{palette:PALETTES.belt,fog:'#1d130e',light:['#fff0dc','#5a4438','#ffd8a0'],sun:[1.25,.12],view:[1,.04],stars:.8,dome:`
 float r=length(d-s),plane=el-.05*sin(az+.6),warm=.25+.75*smoothstep(-.7,1.,dot(d,s)),dusty=exp(-pow(plane*5.2,2.));
 float w=cloud(d*2.+4.,4)-.5,lane=cloud(vec3(d.x*3.,plane*26.+w*3.,d.z*3.),7),thread=ridge(vec3(d.x*2.4,plane*11.+w*2.,d.z*2.4)+8.,6);
 vec4 g=gas(d,11.,rgb(0x24507e),rgb(0x4a3a6e));c=rgb(0x07070d)+g.rgb*.5*(1.-dusty)*(1.2-warm);
 c+=mix(rgb(0x5e463c),rgb(0xd08a48),warm*warm)*dusty*(.05+.5*smoothstep(.35,.75,lane)+.28*thread)*(.22+.78*warm);
 c+=mix(rgb(0x9a8a80),rgb(0xffcf98),warm)*(specks(d,80.,.07*dusty)*.5+specks(d,190.,.16*dusty)*.5)*(.3+.7*warm);
 c+=vec3(.85,.9,1.)*dots(d,260.,.02)*.4*(1.-dusty);
 c+=rgb(0xffb868)*(exp(-r*2.4)*.16+exp(-r*8.)*.34+exp(-r*26.)*.5);c=mix(c,vec3(1.,.97,.88),inside(.05-r));star=(1.-.75*dusty)*smoothstep(.06,.4,r);`,
 build(g){
  const giant=planet(g,-60,9,-88,14,{kind:0,colors:['#a88468','#6a4c40','#cfae8c','#e8d0b0'],seed:8,air:'#a86c3c'});planet(g,-40,10,96,6.5,{kind:1,colors:['#46566a','#71859a','#a4b6c2','#c8d6de'],seed:6,relief:9,air:'#2c3c50'});
  const move=rocks(g);return t=>{move(t);giant.rotation.y=t*.006}
 }},
 galaxy:{palette:PALETTES.galaxy,fog:'#170838',light:['#ecdcff','#5a2f8a','#ffd8f4'],sun:[-1.1,.4],each:true,view:[-.32,.08],dome:`
 c=mix(rgb(0x180a3c),rgb(0x060316),smoothstep(0.,.9,abs(el)));
 vec4 a=gas(d,3.,rgb(0xd82a96),rgb(0x6a32d8)),b=gas(d.yzx,27.,rgb(0x12a4c8),rgb(0x2a4ad0));float calm_=exp(-pow(length(d-dir(-.32,.09))*2.4,2.));
 c+=(a.rgb*.68*(1.-.5*b.a)+b.rgb*.52)*(1.-.75*calm_);c+=vec3(1.,.86,1.)*(dots(d,260.,.025+.05*a.a)*.5+dots(d,110.,.008+.014*b.a)*.8);
 c+=spiral(d,-.32,.09,.5,.3,2.5,rgb(0xff9ade),rgb(0x3f9aff))*1.15;c+=spiral(d,2.55,.11,.24,-.6,2.1,rgb(0xffd08a),rgb(0xe84a8a))*.95+spiral(d,1.1,.24,.15,.9,1.5,rgb(0xa8ffe4),rgb(0x3a7aff))*.85;
 star=1.-.4*max(a.a,b.a);`,
 build(g){
  const pink=planet(g,104,8,44,8,{kind:0,colors:['#e07ac8','#7a2aa0','#ffb0e8','#ffe0f8'],seed:6,air:'#e04ac0'}),cyan=planet(g,-90,10,36,6,{kind:2,colors:['#0b4a80','#1a9ab0','#6ad8d0','#d8fff8'],seed:13,relief:4,air:'#2ac8ff'});
  return t=>{pink.rotation.y=t*.012;cyan.rotation.y=t*.01}
 }},
 retro:{palette:PALETTES.retro,hills:true,fog:'#240a44',light:['#ffd8f0','#5a2a9a','#ffb890'],sun:[-.25,.1],stars:.9,lift:.26,view:[-.25,.08],dome:`
 float up=max(el,0.),glow=pow(.5+.5*cos(az+.25),1.5);
 c=mix(mix(rgb(0x9a2064),rgb(0xf0683c),glow),rgb(0x84206e),smoothstep(0.,.13,up));c=mix(c,rgb(0x361064),smoothstep(.07,.34,up));c=mix(c,rgb(0x0a0522),smoothstep(.25,.95,up));c*=.55+.35*glow;
 float streak=cloud(vec3(d.x*1.6,el*26.,d.z*1.6),6);c+=mix(rgb(0xff5a9a),rgb(0xffa060),glow)*smoothstep(.52,.74,streak)*exp(-pow((el-.17)*8.,2.))*.26;
 c+=vec3(.95,.85,1.)*dots(d,260.,.022)*.5*smoothstep(.2,.6,up);star=max(smoothstep(.12,.42,up),.06);
 vec2 q=vec2(away(az,-.25),el-.1);float r=length(q),bar=fract(q.y*25.+.1),gap=.12+.5*smoothstep(.05,-.13,q.y);
 c+=rgb(0xff4a8a)*(exp(-r*4.2)*.32+exp(-max(r-.19,0.)*22.)*.2);
 float ball_=inside(.19-r)*(q.y>.06?1.:clamp((.5-gap*.5-abs(bar-.5))/(px*25.)+.5,0.,1.));
 c=mix(c,mix(rgb(0xf0307e),rgb(0xffcf4a),smoothstep(-.13,.16,q.y)),ball_);star*=1.-inside(.2-r);
 for(int i=0;i<2;i++){float j=float(i),seed=4.+j*7.,f=3.4+j*2.6,top=.004+max(crest(az,seed,f,3)-.3,0.)*(.28-j*.14),k=inside(top-el);
  float x=az*(j<.5?28.:44.),line=min(abs(fract(x)-.5)/28.,1.),t=clamp(el/top,0.,1.),face=crest(az+.012,seed,f,4)-crest(az-.012,seed,f,4);
  vec3 v=mix(rgb(0x120632),rgb(0x34126a),clamp(.42-face*7.,0.,1.));v+=rgb(0xd838c8)*exp(-max(el,0.)*(30.+j*30.))*.32;
  v+=mix(rgb(0xff3dbc),rgb(0x38d8ff),t)*(exp(-abs(fract(x)-.5)*30.*THIN)*.1+exp(-abs(fract(t*5.-.02)-.5)*24.*THIN)*.055);
  c=mix(c,v,k);c+=mix(rgb(0x38d8ff),rgb(0xff5ad0),j)*(exp(-abs(top-el)*900.*THIN)*.75+exp(-abs(top-el)*110.)*.14);star*=1.-k;}
 if(el<.0){c=mix(c,rgb(0x4a1868),smoothstep(0.,-.006,el));star=0.;}`,
 build(g){land(g,3,'#0c041f','#e02ea6','#4a1868','#000000','#ff6a5a');
  planet(g,54,13,90,7,{kind:0,colors:['#3fc8d8','#5a2aa0','#8af0f0','#e8ffff'],seed:4,air:'#38b8e8',tip:.3})}},
 moon:{palette:PALETTES.moon,hills:true,fog:'#12131c',light:['#f2f4ff','#50526a','#fffaf0'],sun:[1.7,.24],view:[-.3,.09],lift:.22,stars:.75,dome:`
 float r=length(d-s),band=exp(-pow((d.y-.36+d.x*.35-d.z*.2)*3.,2.));vec4 g=gas(d,16.,rgb(0x44579c),rgb(0x6e5488));
 c=rgb(0x030409)+(g.rgb*.55+rgb(0x36406e)*.12)*band+vec3(.9,.94,1.)*(dots(d,260.,.02+.11*band)*.48+dots(d,120.,.008)*.7);star=max(smoothstep(.06,.35,r),.06);
 c+=vec3(1.,.95,.86)*(exp(-r*6.)*.14+exp(-r*24.)*.6);c=mix(c,vec3(1.),inside(.036-r));
 for(int i=0;i<2;i++){float j=float(i),seed=2.+j*8.,f=2.3+j*2.4,top=-.008+max(crest(az,seed,f,6)-.3,0.)*(.3-j*.13),k=inside(top-el);if(k<=0.)continue;
  float turn=sin(atan(s.x,-s.z)-az)>0.?1.:-1.;vec3 q=d*vec3(1.,1.6,1.)*(7.+j*5.)+seed,o=(vec3(cos(az),0.,sin(az))*turn+vec3(0.,.5,0.))*.05;
  float a=cloud(q,8)*.8+ridge(q*.6,4)*.5,b=cloud(q+o,8)*.8+ridge((q+o)*.6,4)*.5,l=clamp(.36+(a-b)*6.5+(crest(az-turn*.02,seed,f,4)-crest(az+turn*.02,seed,f,4))*4.,0.,1.);
  c=mix(c,mix(mix(rgb(0x1c1d27),rgb(0x8c8d98),l),rgb(0x5a5b66),clamp(.22-j*.16+.5*exp(-max(el,0.)*60.),0.,1.)),k);star*=1.-k;}
 if(el<-.008){c=rgb(0x5a5b66);star=0.;}`,
 build(g){
  land(g,1,'#484954','#92929c','#5a5b66');const earth=planet(g,-30,15,-86,13,{kind:2,colors:['#114a9c','#4c8a48','#a08a58','#f0f6fc'],seed:3,relief:4,detail:1024,air:'#4a9aff'});
  ringed(g,-94,12,22,.6,{kind:0,colors:['#f0c878','#c08a4a','#a87038','#f8e4b8'],seed:5},.4,.35);planet(g,-8,20,104,3.4,{kind:0,colors:['#e0a868','#a8602c','#f0c890','#d85a3a'],seed:2});return t=>{earth.rotation.y=t*.012}
 }},
 day:{cloud:['#ffffff','#f2fbff','#cfeaf8'],palette:['#58b4ec','#74c4f2','#94d4f6','#b4e3f8','#d2f0fa','#bfe3ee','#a9d8dc','#9ad2bc','#a4dac0','#a8e0a0','#98d894','#6cbc8c','#8cd09c','#7cc49a','#b4e0cc','#b2e2c6','#c4e6ec','#ffffff','#cdeaf2'],fog:'#bfe6f4',light:['#f2faff','#a9c8a8','#fff6dc'],sun:[.9,.7],view:[.1,.06],deck:['#fff8e6','#7cc4ea','#68b4e0','#5aa4d4','#4e96c8','#4488ba'],
 guests:[['balloon',['#ffd45e','#ffffff','#ff9f6a']],['balloon',['#ff9f8a','#fff4dc','#ffffff']],['balloon',['#7fd6c2','#ffffff','#ffd45e']],['up',['#ffffff','#c4dcea']],['down',['#ffffff','#c4dcea']]],dome:`
 float h=max(el,0.);c=mix(rgb(0xd2f0fa),rgb(0xb4e3f8),smoothstep(.01,.05,h));c=mix(c,rgb(0x94d4f6),smoothstep(.07,.13,h));c=mix(c,rgb(0x74c4f2),smoothstep(.2,.45,h));c=mix(c,rgb(0x58b4ec),smoothstep(.65,1.1,h));
 houses(c,star,az,el,150.,.03,.085,3.,rgb(0xbfe3ee),rgb(0xcdeaf2),vec3(0.),0.);
 layer(c,star,el,.02+.05*wave(az,1.,3.),rgb(0xb4e3f0),rgb(0xcdeaf2),.006);
 layer(c,star,el,.012+.034*wave(az,4.,4.),rgb(0xa9d8dc),rgb(0xbfe3ee),.005);
 layer(c,star,el,.004+.02*wave(az,2.,5.),rgb(0xa4dac0),rgb(0xb4e0cc),.005);`,
 build(g){plain(g,4,'#a8e0a0','#98d894','#bfe3ee','#6cbc8c','#8cd09c');cloudRows(g,'day',[[12,.12,[2,3],.45,.0025],[9,.235,[1,2],.15,.004],[7,.46,[0,1],0,.006],[5,.8,[0],0,.007]]);
  company(g,'day',[[0,6,2.6,27,.006,.5,0,3],[3,5,4.2,23,.022,.5,1]])}},
 cotton:{cloud:['#ffffff','#fff0f6','#f6cfe2'],palette:['#a9dfe0','#bfe8e2','#d6f0e6','#f0eef0','#fbe0ec','#f9cfe2','#f4bcd6','#e9aacc','#ffffff','#fff0f6','#d9b4e0','#c9a6dc'],fog:'#f7d6e6',light:['#fff6fb','#d8b4d8','#fff2e4'],sun:[-.6,.6],view:[.2,.05],deck:['#ffffff','#f7b8d0','#efa6c6','#e298c0','#d28cba','#c082b2'],
 guests:[['party',['#ff9fbe','#ffffff','#ee82ab']],['party',['#8fdcc8','#ffffff','#6fc8b4']],['party',['#ffe08a','#ffffff','#f4c868']],['party',['#c6a8ee','#ffffff','#ae8ee0']],['balloon',['#ffb4cc','#ffffff','#9fe0d0']]],dome:`
 float h=max(el,0.);c=mix(rgb(0xfbe0ec),rgb(0xf0eef0),smoothstep(.08,.16,h));c=mix(c,rgb(0xd6f0e6),smoothstep(.22,.34,h));c=mix(c,rgb(0xbfe8e2),smoothstep(.42,.62,h));c=mix(c,rgb(0xa9dfe0),smoothstep(.75,1.15,h));
 for(int i=0;i<3;i++){float j=float(i),n=34.-j*6.,x=fract(az/6.28319*n+j*.5)*2.-1.,top=.085-j*.032+.03*wave(az,j*2.,3.)+(3.14159/n)*.62*sqrt(1.-x*x);
  vec3 body=j<1.?rgb(0xf9cfe2):j<2.?rgb(0xfbe0ec):rgb(0xfff0f6);layer(c,star,el,top,body,j<1.?rgb(0xfbe0ec):rgb(0xffffff),.013);}`,
 build(g){plain(g,6,'#fff0f6','#fbe0ec','#fff0f6','#f4bcd6','#ffffff');cloudRows(g,'cotton',[[10,.2,[2,3],.3,.0025],[7,.36,[1,0],0,.004],[5,.72,[0],0,.006]]);company(g,'cotton',[[0,8,2.4,25,.007,.6,0,4],[4,3,3.6,31,.005,.4]])}},
 lagoon:{cloud:['#ffffff','#f4fdfc','#cdeef0'],palette:['#58c4dc','#78d2e2','#9ce0e8','#c0eef0','#e0f8f2','#40b8c8','#58c8d0','#7cdad8','#a4e8e0','#ffffff','#f6e2b4','#ecd098','#5cb88c','#7ccc98','#a8d8d4','#8ccac8','#30a4b8'],fog:'#bcecee',light:['#eefcff','#7cc4c0','#fff6de'],sun:[-.5,.8],rest:'#7cdad8',view:[.15,.02],deck:['#fff6dc','#f4dcae','#e8c894','#54bcc4','#44a8b6','#3896a8'],
 guests:[['up',['#ffffff','#b8dce4']],['down',['#ffffff','#b8dce4']],['boat',['#ffffff','#ffe2a8','#f0906c']],['boat',['#ffb49c','#ffffff','#4c9cb0']]],dome:`
 float h=max(el,0.);c=mix(rgb(0xe0f8f2),rgb(0xc0eef0),smoothstep(.03,.1,h));c=mix(c,rgb(0x9ce0e8),smoothstep(.14,.28,h));c=mix(c,rgb(0x78d2e2),smoothstep(.34,.6,h));c=mix(c,rgb(0x58c4dc),smoothstep(.7,1.1,h));
 layer(c,star,el,.075*wave(az,2.,3.)-.022,rgb(0xa8d8d4),rgb(0xc0eef0),.005);
 // islands at even distances: sand, a green top and round trees
 float w=6.28319/7.,i=floor(az/w),x=(fract(az/w)-.5)*w+.1*sin(i*2.4),b=.2+.05*sin(i*4.);float top=.062*sqrt(max(1.-x*x/b/b,0.));
 if(abs(x)<b){layer(c,star,el,top*.95,rgb(0x5cb88c),rgb(0x7ccc98),.008);
  for(int k=0;k<5;k++){float q=(float(k)-2.)*b*.27,t=.062*sqrt(1.-q*q/b/b)+.01;vec2 v=vec2(x-q,el-t);float on=inside(.026-length(v));c=mix(c,mix(rgb(0x5cb88c),rgb(0x7ccc98),inside(.016-length(v+vec2(.007,-.007)))),on);star*=1.-on;}
  layer(c,star,el,.0125,rgb(0xf6e2b4),rgb(0xf6e2b4),0.);}`,
 build(g){plain(g,5,'#40b8c8','#7cdad8','#58c8d0','#ffffff','#e0f8f2');cloudRows(g,'lagoon',[[10,.15,[2,3],.4,.0025],[7,.28,[1,2],.1,.004],[6,.6,[0],0,.006]]);company(g,'lagoon',[[0,6,4,23,.02,.5,1],[2,6,-9,40,.004,.25,0,2]])}},
 dusk:{long:true,cloud:['#ffe0a8','#f8b088','#d8848c'],palette:['#6a4a86','#8a5a92','#b06e96','#d8848c','#f09a80','#f8b488','#fcd09a','#ffe4ae','#fff6d0','#a0688e','#7e5484','#62447a','#ffc27e','#4e3a6c'],fog:'#eda38c',light:['#ffd8c0','#8a5a86','#ffc890'],sun:[-.16,.1],rest:'#f8b488',view:[-.1,.08],deck:['#ffe2b0','#e08a6a','#c8746c','#aa6074','#8a5078','#6c4474'],
 guests:[['up',['#5a3f70','#7a5484']],['down',['#5a3f70','#7a5484']],['lantern',['#ffcf7a','#fff2c0','#a8585c']]],dome:`
 float h=max(el,0.),r=length(d-s),q=h-.14*exp(-r*r*3.);c=mix(rgb(0xfcd09a),rgb(0xf8b488),smoothstep(.02,.08,q));c=mix(c,rgb(0xf09a80),smoothstep(.12,.2,q));c=mix(c,rgb(0xd8848c),smoothstep(.26,.38,q));c=mix(c,rgb(0xb06e96),smoothstep(.46,.62,q));c=mix(c,rgb(0x8a5a92),smoothstep(.72,.95,q));c=mix(c,rgb(0x6a4a86),smoothstep(1.,1.3,q));
 c=mix(c,rgb(0xffe4ae),inside(.215-r));c=mix(c,rgb(0xfff6d0),inside(.165-r));
 layer(c,star,el,.01+.075*wave(az,3.,3.)*(.3+.7*smoothstep(.05,.6,r)),rgb(0xb06e96),rgb(0xd8848c),.005);
 layer(c,star,el,-.012+.055*wave(az,1.,4.)*(.2+.8*smoothstep(.1,.6,r)),rgb(0x8a5a92),rgb(0xa0688e),.005);`,
 build(g){plain(g,5,'#a0688e','#8a5a92','#d8848c','#ffe4ae','#d8848c');cloudRows(g,'dusk',[[9,.125,[1,2],.25,.002],[8,.25,[0,1],0,.0035],[7,.45,[0],.1,.005],[5,.75,[0],.2,.006]]);company(g,'dusk',[[0,7,4,24,.018,.5,1],[2,6,2.6,27,.005,.5]])}},
 meadow:{cloud:['#ffffff','#fbfdf0','#dcecd8'],palette:['#8fcfd8','#a8dcdc','#c4e8dc','#dff2dc','#f4f8dc','#c0dfc4','#a4d2ac','#88c494','#6cb47c','#549c6a','#7cc47c','#98d488','#86c87c','#ffffff','#408458','#66b070','#8acc82','#82c87c','#72bc7c'],fog:'#cfe8cc',light:['#f6fff0','#9cbc88','#fff2cc'],sun:[.7,.55],view:[.1,.08],deck:['#fffbe8','#a8d494','#92c484','#7eb478','#6ca46e','#5c9466'],
 guests:[['petal',['#ffc4d4','#fff0f4']],['petal',['#ffffff','#ffe9c0']],['up',['#ffffff','#bcd8c4']],['down',['#ffffff','#bcd8c4']]],dome:`
 float h=max(el,0.),side_=-1.;c=mix(rgb(0xf4f8dc),rgb(0xdff2dc),smoothstep(.05,.12,h));c=mix(c,rgb(0xc4e8dc),smoothstep(.17,.3,h));c=mix(c,rgb(0xa8dcdc),smoothstep(.4,.65,h));c=mix(c,rgb(0x8fcfd8),smoothstep(.8,1.2,h));
#define H1(a) (.05+.075*wave(a,1.,3.))
#define H2(a) (.028+.06*wave(a,4.,4.))
#define H3(a) (.008+.042*wave(a,2.5,5.))
 layer(c,star,el,H1(az)+.03,rgb(0xc0dfc4),rgb(0xdff2dc),.006);
 TREES(H1,64.,.015,rgb(0x88c494),rgb(0xa4d2ac)) layer(c,star,el,H1(az),rgb(0xa4d2ac),rgb(0xc0dfc4),.006);
 TREES(H2,44.,.021,rgb(0x6cb47c),rgb(0x88c494)) layer(c,star,el,H2(az),rgb(0x88c494),rgb(0xa4d2ac),.006);
 TREES(H3,30.,.028,rgb(0x549c6a),rgb(0x6cb47c)) layer(c,star,el,H3(az),rgb(0x7cc47c),rgb(0x98d488),.006);`,
 build(g){plain(g,4,'#98d488','#86c87c','#7cc47c','#549c6a','#66b070');cloudRows(g,'meadow',[[9,.22,[2,3],.3,.0025],[7,.36,[1,2],0,.004],[5,.7,[0],0,.006]]);company(g,'meadow',[[0,16,0,21,.008,.5,2,2],[2,4,4,24,.02,.5,1]])}},
 night:{long:true,stars:.8,cloud:['#6a6cb4','#54589c','#464a88'],palette:['#1c1f48','#23275a','#2c3170','#383d86','#484c9c','#5c5cb0','#7870c0','#fff6dc','#f0e0c0','#171a3c','#20234e','#2a2e62','#ffd084','#ffb868','#343a74','#3e4484'],fog:'#3c4080',light:['#b8bcf0','#4a4480','#ffe2b8'],sun:[-.25,.205],view:[-.1,.07],deck:['#ffd898','#5a62a8','#4c5496','#404784','#363c72','#2c3160'],
 guests:[['lantern',['#ffc070','#fff0b8','#b06a50']],['lantern',['#ffa878','#ffe4b0','#a05a5c']]],dome:`
 float h=max(el,0.),r=length(d-s);c=mix(rgb(0x7870c0),rgb(0x5c5cb0),smoothstep(.04,.1,h));c=mix(c,rgb(0x484c9c),smoothstep(.15,.24,h));c=mix(c,rgb(0x383d86),smoothstep(.3,.42,h));c=mix(c,rgb(0x2c3170),smoothstep(.52,.7,h));c=mix(c,rgb(0x23275a),smoothstep(.85,1.1,h));
 c=mix(c,rgb(0x484c9c),inside(.24-r)*step(.3,h)*.0);star=max(smoothstep(.14,.3,r)*smoothstep(.1,.3,h),.05);if(r<.135){star=.05;c=rgb(0xfff6dc);vec2 m=vec2(d.x-s.x,d.y-s.y);
  c=mix(c,rgb(0xf0e0c0),max(max(inside(.03-length(m-vec2(.045,.03))),inside(.02-length(m-vec2(-.04,-.045)))),max(inside(.016-length(m-vec2(-.05,.045))),inside(.014-length(m-vec2(.03,-.06))))));}
 houses(c,star,az,el,84.,.05,.14,3.,rgb(0x484c9c),rgb(0x5c5cb0),rgb(0x7870c0),.0);
 houses(c,star,az,el,60.,.025,.115,8.,rgb(0x343a74),rgb(0x3e4484),rgb(0xffb868),.16);
 houses(c,star,az,el,46.,.0,.07,5.,rgb(0x2a2e62),rgb(0x343a74),rgb(0xffd084),.3);`,
 build(g){plain(g,7,'#23275a','#2a2e62','#2a2e62','#20234e','#ffd084');cloudRows(g,'night',[[7,.15,[2,1],.1,.002],[6,.38,[0,1],0,.0035]]);company(g,'night',[[0,10,0,26,.005,.5,3,2],[0,5,2.4,24,.006,.4,0,2]])}},
 mist:{long:true,cloud:['#ffffff','#f6f7f9','#e6e9ee'],palette:['#d2d9e2','#dce2e9','#e6eaef','#f0f2f5','#f9f9fa','#ffffff','#c6ced9','#b6c0cd','#a6b2c2','#f4dfb4','#eccf94','#98a5b7','#e9ecf1','#d6dce4'],fog:'#e2e6ec',light:['#ffffff','#b8bcc8','#fff2dc'],sun:[-.3,.3],view:[-.15,.1],deck:['#ffffff','#e8cf9c','#d4d9e0','#c2c9d3','#b0b9c6','#9fa9b8'],
 guests:[['up',['#ffffff','#a6b2c2']],['down',['#ffffff','#a6b2c2']],['petal',['#eccf94','#f8e6c0']]],dome:`
 float h=max(el,0.),r=length(d-s);c=mix(rgb(0xf9f9fa),rgb(0xf0f2f5),smoothstep(.1,.2,h));c=mix(c,rgb(0xe6eaef),smoothstep(.3,.45,h));c=mix(c,rgb(0xdce2e9),smoothstep(.6,.8,h));c=mix(c,rgb(0xd2d9e2),smoothstep(1.,1.25,h));
 c=mix(c,rgb(0xf4dfb4),inside(.1-r));
 // every range fades into the mist at its foot
 for(int i=0;i<4;i++){float j=float(i),top=.15-j*.042+(.11-j*.014)*(wave(az,j*2.+1.,3.+j)-.5)*1.4+.02*abs(fract(az/6.28319*(26.-j*3.))-.5),k=inside(top-el);
  vec3 body=j<1.?rgb(0xdce2e9):j<2.?rgb(0xc6ced9):j<3.?rgb(0xb6c0cd):rgb(0xa6b2c2);body=mix(rgb(0xf0f2f5),body,smoothstep(.1,.035,top-el)*smoothstep(-.01,.045,el));c=mix(c,body,k);star*=1.-k;}`,
 build(g){plain(g,6,'#f0f2f5','#e6eaef','#f0f2f5','#d2d9e2','#ffffff');cloudRows(g,'mist',[[7,.21,[1,2],0,.002],[6,.4,[0,1],0,.0035]]);company(g,'mist',[[0,6,4,24,.016,.5,1],[2,8,0,22,.006,.5,2]])}}

};
// the seven calm skies: no stars falling, clouds and guests instead, a clean platform
for(const id in looks)if(looks[id].cloud)Object.assign(looks[id],{lift:0,hills:true,stars:looks[id].stars||0});
const pickSky=id=>skies.find(s=>s.id===id&&looks[id])||skies[0];
function make(s){
 const g=new THREE.Group();g.userData={sprites:[],sun:heading(...looks[s.id].sun),each:looks[s.id].each,hills:!!looks[s.id].hills};
 const move=looks[s.id].build(g)||null;g.userData.sprites.forEach(drawSprite);return {s,g,move}
}
// give back everything the graphics card holds for a sky
function freeSky(o){
 o.g.removeFromParent();for(const a of o.g.userData.sprites){a.t.dispose();a.m.dispose();a.o.traverse(m=>{m.material?.dispose();if(m.geometry&&!lasting.has(m.geometry))m.geometry.dispose()})}
 o.g.traverse(m=>{
  if(m.isLight)return;m.material?.dispose();if(m.isInstancedMesh)m.dispose();
  if(m.geometry&&!lasting.has(m.geometry))m.geometry.dispose()
 })
}
// stars, fog and light of a sky
function dress(s){
 const l=looks[s.id];amount.value=l.stars??1;skyFog=l.fog;
 rest.value.set(0,0,0,1);if(l.rest){const c=new THREE.Color(l.rest).convertLinearToSRGB();rest.value.set(c.r,c.g,c.b,1.6)}
 hull.visible=!l.deck;deck.visible=!!l.deck;if(l.deck)l.deck.forEach((c,i)=>deck.setColorAt(i,tint.set(c)));deck.instanceColor.needsUpdate=true;
 sky.color.set(l.light[0]);sky.groundColor.set(l.light[1]);sun.color.set(l.light[2])
}
let now=null;
function unveil(){
 dress(now.s);dirty=true;dome.material=pixel?pixelDome:smoothDome;stars.visible=!pixel;
 if(pixel){paintGrid(now.s,now.g);return}
 paintDome(now.s);const n=setting('quality')==='low'?768:1536;if(big.width!==n)big.setSize(n,n);todo=6*pieces*pieces
}
applySky=id=>{
 const s=pickSky(id);if(now?.s===s)return;
 if(now)freeSky(now);
 now=make(s);now.g.position.set(grown.value.x,0,grown.value.y);scene.add(now.g);now.move?.(flow.value);unveil();fogReady=false // the fog changes at once too
};
onSetting((k,v)=>{
 if(k==='quality'&&!pixel)unveil();
 if(k!=='pixelSky')return;
 const s=now.s;freeSky(now);now=null;pixel=!!v;for(const id in pics)delete pics[id];
 if(pixel){big.dispose();small.dispose();todo=0}
 ready();applySky(s.id)
});

// One part of every kind stays, so its shader is ready and switching never waits for the graphics card
const kept={};
function ready(){
 if(kept[pixel])return;
 const g=kept[pixel]=new THREE.Group(),up=new THREE.Vector3(0,1,0),show=(to,...l)=>{for(const m of l)to.add(new THREE.Mesh(geo,m))};
 const models=[planetMat(null,up),ringMat(up,'#fff'),holeMat()],plain=lit({vertexColors:true},'sky'),mote=moteMat('#fff',[0,0,0],1);
 if(pixel){
  // the models of the sprites are drawn into a picture, that is another kind of shader
  const was=renderer.getRenderTarget(),room=new THREE.Group();show(room,...models,cutCode());stage3.add(room);renderer.setRenderTarget(huge);renderer.compile(stage3,lookout);renderer.setRenderTarget(was);stage3.remove(room);g.userData.room=room;
  show(g,boardMat(null,null,false),pixelGround(),pixelRock(up),plain)
 }else{
  const some=()=>({map:{value:null},s:{value:up},a:colour('#fff'),b:colour('#fff'),edge:colour('#fff'),crack:colour('#fff'),shine:colour('#fff')});
  show(g,...models,airMat('#fff',up,1),auroraMat(null),plain,...[0,1,2,3].map(k=>groundMat(k,some(),groundDefines(k))));g.add(new THREE.InstancedMesh(geo,rockMat(up),1))
 }
 g.add(new THREE.Points(moteGeo,mote));g.visible=false;scene.add(g);renderer.compile(scene,camera)
}

// Small pictures for the menu. They are taken with the real sky in a corner of the canvas,
// the game's own picture is drawn over it before anyone sees it.
const pics={},lens=new THREE.PerspectiveCamera(52,16/9,.1,230);let redraw=false;
function photo(s){
 const w=Math.min(pixel?384:480,canvas.width),h=Math.min(pixel?216:270,canvas.height),pic=document.createElement('canvas');pic.width=w;pic.height=h;
 if(pixel)N.value=looks[s.id].cloud?528:tiny; // larger squares in a small picture
 const size_=grown.value.clone();grown.value.set(0,0); // always as around the normal map
 const mine=make(s);
 const seen=scene.children.map(c=>[c,c.visible]),was=[hide.value,newest.value],size=renderer.getSize(new THREE.Vector2()),r=renderer.getPixelRatio();
 const [turn,tip]=looks[s.id].view,fogWas=scene.fog.color.clone(),shiftWas=shift.value.clone();
 for(const c of scene.children)c.visible=c.isLight||c===heaven;
 scene.add(mine.g);mine.move?.(0);
 dress(s);dome.material=pixel?pixelDome:smoothDome;stars.visible=!pixel;pixel?paintGrid(s,mine.g):paintDome(s);
 hull.visible=deck.visible=false;hide.value=0;scene.fog.color.set(looks[s.id].fog);fogTint.value.copy(scene.fog.color);grain.value=1;shift.value.set(0,0,0);
 lens.aspect=w/h;lens.updateProjectionMatrix();lens.position.set(12,5,8);lens.rotation.set(tip,-turn,0,'YXZ');lens.updateMatrixWorld();heaven.position.copy(lens.position);
 for(const m of meteors)m.visible=false;
 renderer.shadowMap.autoUpdate=false;renderer.setViewport(0,0,w/r,h/r);renderer.setScissor(0,0,w/r,h/r);renderer.setScissorTest(true);
 renderer.render(scene,lens);pic.getContext('2d').drawImage(canvas,0,canvas.height-h,w,h,0,0,w,h);
 renderer.setScissorTest(false);renderer.setViewport(0,0,size.x,size.y);renderer.shadowMap.autoUpdate=true;
 freeSky(mine);N.value=fullN;grown.value.copy(size_);
 for(const [c,v] of seen)c.visible=v;
 [hide.value,newest.value]=was;if(now)unveil();scene.fog.color.copy(fogWas);fogTint.value.copy(fogWas);shift.value.copy(shiftWas);
 heaven.position.copy(camera.position);grain.value=r;dirty=true;
 if(now&&!redraw){redraw=true;queueMicrotask(()=>{redraw=false;renderer.render(scene,camera)})}
 return pic
}
skyPreview=(c,id)=>{
 const s=pickSky(id),pic=pics[s.id]||=photo(s),k=Math.max(c.width/pic.width,c.height/pic.height),w=pic.width*k,h=pic.height*k,g=c.getContext('2d');
 g.imageSmoothingQuality='high';g.drawImage(pic,(c.width-w)/2,(c.height-h)/2,w,h)
};
// everything painted is lost when the graphics card is reset
canvas.addEventListener('webglcontextrestored',()=>{const s=now.s;freeSky(now);shelf.clear();rockSheet=null;for(const id in looks){delete pixelPaint[id];delete finishers[id]}now=null;applySky(s.id)});

// station under the maze, wings and masts
function hullFor(c,r){
const mx=(c-1)/2,mz=(r-1)/2,hullParts=[[geo,c+.6,.7,r+.6,mx,-.56,mz,'#2c2f48',.1],[geo,c-3,.8,r-3,mx,-1.2,mz,'#1f2136',.1]];
for(const x of [-1,c])for(const z of [3,r-5]){
 const s=x<0?-1:1;hullParts.push([geo,2,.14,.2,x+s*.4,-.4,z,'#8b90a8',.1]);
 for(let i=0;i<3;i++)hullParts.push([geo,1.7,.07,3.4,x+s*(2+i*1.9),-.4,z,i%2?'#1c4c9c':'#2360bd',.05],[geo,.06,.09,3.4,x+s*(2+i*1.9),-.39,z,'#a9c8ff',.4])
}
// masts, far enough out that the camera never hits one
for(const [x,z] of [[-1.5,-3.4],[c+.5,-3.4],[mx,-3.4],[-1.5,r+2.6],[c+.5,r+2.6]])hullParts.push([geo,.14,.14,3.4,x,-.4,z<0?z+1.6:z-1.6,'#8b90a8',.1]),hullParts.push([geo,.16,3,.16,x,1,z,'#8b90a8',.1],[geo,.7,.08,.08,x,2.2,z,'#8b90a8',.1],[geo,.22,.22,.22,x,2.6,z,'#fff2c3',1.6]);
return bake(hullParts)
}
const hulls={2517:hullFor(25,17)},hull=mesh(scene,hulls[2517],lit({vertexColors:true}),false);
// the calm skies have a clean platform instead: a light edge and a body that gets smaller step by step
const deckSteps=[[25.6,.42,17.6,-.42],[25.2,.5,17.2,-.88],[24.2,.5,16.2,-1.38],[22.2,.5,14.2,-1.88],[19.2,.5,11.2,-2.38],[15.2,.5,7.2,-2.88]],deck=new THREE.InstancedMesh(geo,lit({}),deckSteps.length);
function fitDeck(){
 const {x,y:z}=grown.value;deckSteps.forEach(([w,h,d,y],i)=>{const m=new THREE.Matrix4().makeScale(w+x*2,h,d+z*2);m.setPosition(12+x,y,8+z);deck.setMatrixAt(i,m)});deck.instanceMatrix.needsUpdate=true
}
fitDeck();deckSteps.forEach((_,i)=>deck.setColorAt(i,tint.set('#fff')));deck.frustumCulled=false;scene.add(deck);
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
  who.position.set(12+grown.value.x+Math.cos(a)*(18.5+grown.value.x)*out,[3.2,1.2,4.3,3.6][i%4]+Math.sin(t*.3+i*2)*.7,8+grown.value.y+Math.sin(a)*(13.5+grown.value.y)*out);
  who.rotation.set(t*.16+i,t*.21+i*2,Math.sin(t*.15+i)*1.1);
  // shrink if too close to the camera
  who.scale.setScalar((1.2+i%3*.2)*smooth((who.position.distanceTo(camera.position)-6)/6)+.001);
  who.updateMatrix();men.setMatrixAt(i,who.matrix)
 }
 men.instanceMatrix.needsUpdate=true
}
// another size of map: a hull, legs and a platform that fit, and the sky around the new middle
let fitted=2517;
function fitStation(){
 const g=now.g.userData,legs=g.legs;fitted=mazeSize();grown.value.set((cols-25)/2,(rows-17)/2);
 hull.geometry=hulls[fitted]||=hullFor(cols,rows);fitDeck();
 now.g.position.set(grown.value.x,0,grown.value.y);if(legs){legs.geometry=legsNow();legs.position.set(-grown.value.x,0,-grown.value.y)}
 if(pixel&&g.ground)paintGrid(now.s,now.g) // the shadow of the station on the ground
}
scenery.push({
 frame(t,dt,r,thick){
  if(fitted!==mazeSize())fitStation();
  flow.value+=dt*(still.matches?.15:1);const at=flow.value,lift=looks[now.s.id].lift??.1;
  heaven.position.copy(camera.position);fogTint.value.copy(scene.fog.color);hide.value=thick*.6;
  shift.value.set(camera.position.x-12-grown.value.x,camera.position.y-10,camera.position.z-14-grown.value.y);grain.value=renderer.getPixelRatio();
  if(!lift||still.matches)for(const m of meteors)m.visible=false;else fly(at,thick,lift);
  now.move?.(at);pixel?pixelSteps():paintMore(now.s);const guests=now.g.userData.guests;men.visible=!!setting('astronauts')&&!guests;if(men.visible)drift(at);if(guests)guests.visible=!!setting('astronauts')
 }
});
// Taking the pictures now also draws every kind of sky once, so the first switch in a round does not stutter.
// One hidden part of every kind keeps its shader ready.
for(const s of skies)pics[s.id]=photo(s);
ready();
small.setSize(384,384); // enough for the first moment of a switch
applySky(skyId())
}
