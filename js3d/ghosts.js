// Detailed guardians in fine pixels: 0 meteor, 1 bug, 2 octo, 3 slime, 4 saucer, 5 to 19 in js3d/more-ghosts.js. Drawn by guardian() and drawRound() in render3d.js.
// Each one is a single mesh plus one for its bright edge. Limbs move in the vertex shader.
const {ghostModel,ghostMotion}=(()=>{
 const {sin,cos,abs,max,min,floor,ceil,hypot,atan2,PI}=Math,T=PI*2,u=.039;
 const hash=(x,y=0,z=0)=>{const s=sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-floor(s)};
 const noise=(x,y,z)=>{
  const X=floor(x),Y=floor(y),Z=floor(z),e=v=>v*v*(3-2*v),a=e(x-X),b=e(y-Y),c=e(z-Z),m=(p,q,k)=>p+(q-p)*k,h=(i,j,k)=>hash(X+i,Y+j,Z+k);
  return m(m(m(h(0,0,0),h(1,0,0),a),m(h(0,1,0),h(1,1,0),a),b),m(m(h(0,0,1),h(1,0,1),a),m(h(0,1,1),h(1,1,1),a),b),c)
 };
 const inks=new Map(),ink=c=>{let q=inks.get(c);if(!q){const k=new THREE.Color(c);inks.set(c,q=[k.r,k.g,k.b])}return q};
 // how a part moves: [kind, phase 0..1, its joint]
 const STILL=0,LEG=1,BEND=2,WAVE=3,FOOT=4,ORBIT=5,LAMP=6,EYE=7,LID=8,FIRE=9,BLINK=10,PUFF=11,BROW=12;

 // ---- cells to faces. Equal neighbours become one face. The edge mesh ignores colours, so it is small.
 function builder(){
  const skin={p:[],n:[],c:[],e:[],b:[],i:[]},rim={p:[],n:[],b:[],i:[]},pane={p:[],n:[],c:[],e:[],b:[],i:[]};
  
  // f(x,y,z) gives nothing, a colour or [colour,glow]. o: p place, ao shade beside steps, grain, glow, move, edge and face = which mesh
  function vox(u,[x0,x1,y0,y1,z0,z1],f,{p=[0,0,0],ao=.25,grain=.05,glow=.2,move=[STILL,0],edge=true,face=true,glass=false,flip=1}={}){
   if(flip<0){const g=f;f=(x,y,z)=>g(-x,y,z);[x0,x1]=[-x1,-x0]} // the same part for the other side
   const N=[x1-x0+3,y1-y0+3,z1-z0+3],S=[1,N[0],N[0]*N[1]],map=new Int16Array(N[0]*N[1]*N[2]),looks=[null],names=new Map(),lo=[x0-1,y0-1,z0-1];
   for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const q=f(x,y,z);if(!q)continue;
    const c=typeof q==='string'?q:q[0],e=typeof q==='string'?glow:q[1],g=grain?floor(hash(x>>1,y>>1,z>>1)*3)-1:0,key=c+e+'/'+g;
    let k=names.get(key);if(!k){names.set(key,k=looks.length);const w=1+g*grain;looks.push([...ink(c).map(v=>v*w),e])}
    map[(x-lo[0])+(y-lo[1])*S[1]+(z-lo[2])*S[2]]=k
   }
   const [kind,phase,at=p]=move,bone=[...at,kind+.02+phase*.9];
   for(let a=0;a<3;a++)for(const d of [1,-1]){
    const s=(a+1)%3,t=(a+2)%3,A=N[s],B=N[t],see=new Int32Array(A*B),any=new Uint8Array(A*B),done=new Uint8Array(A*B),n=[0,0,0];n[a]=d;
    const quad=m=>{const k=m.p.length/3-4;d>0?m.i.push(k,k+1,k+2,k,k+2,k+3):m.i.push(k,k+2,k+1,k,k+3,k+2)};
    for(let l=1;l<N[a]-1;l++){
     let some=false;see.fill(0);any.fill(0);done.fill(0);
     for(let j=1;j<B-1;j++)for(let i=1;i<A-1;i++){
      const o=l*S[a]+i*S[s]+j*S[t],k=map[o];if(!k)continue;const q=o+d*S[a];if(map[q]){any[i+j*A]=2;continue}
      some=true;any[i+j*A]=1;let w=0;
      if(ao)w=min(2,(map[q+S[s]]?1:0)+(map[q-S[s]]?1:0)+(map[q+S[t]]?1:0)+(map[q-S[t]]?1:0)); // darker beside a step
      see[i+j*A]=k<<2|w
     }
     if(!some)continue;
     const put=(m,i,j,w,h)=>{for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){const v=[0,0,0];v[a]=l+(d>0?1:0);v[s]=i+x*w;v[t]=j+y*h;m.p.push(...v.map((q,r)=>(q+lo[r]-.5)*u+p[r]));m.b.push(...bone)}};
     for(let j=1;j<B-1;j++)for(let i=1;i<A-1;i++){
      const k=see[i+j*A];
      if(k&&face){
       let w=1,h=1;
       // a face may run on under covered cells, nobody sees that part
       const ok=o=>see[o]===k||any[o]===2;
       for(let x=1;ok(i+x+j*A);x++)if(see[i+x+j*A]===k)w=x+1;
       grow:for(let y=h;;y++){let hit=false;for(let x=0;x<w;x++){const o=i+x+(j+y)*A;if(!ok(o))break grow;hit||=see[o]===k}if(hit)h=y+1}
       for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=i+x+(j+y)*A;if(see[o]===k)see[o]=0}
       const to=glass?pane:skin,[r,g,b,e]=looks[k>>2],z=1-ao*(k&3)/2;put(to,i,j,w,h);
       for(let v=0;v<4;v++){to.n.push(...n);to.c.push(r*z,g*z,b*z);to.e.push(e)}
       quad(to)
      }
      if(edge&&any[i+j*A]===1&&!done[i+j*A]){
       // may run on under covered cells (2), nobody sees that
       let I=i,w=1,h=1;while(any[I-1+j*A]){I--;w++}while(any[I+w+j*A])w++;
       grow:for(;;){for(let x=0;x<w;x++)if(!any[I+x+(j+h)*A])break grow;h++}
       for(let y=0;y<h;y++)for(let x=0;x<w;x++)done[I+x+(j+y)*A]=1;
       put(rim,I,j,w,h);
       // corners go outwards in all three directions, so the grown faces still meet
       for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const v=[0,0,0];v[a]=d;v[s]=x;v[t]=y;rim.n.push(...v)}
       quad(rim)
      }
     }
    }
   }
  }
  // cells along a curve: r(t) thickness, f(t,x,y,z) colour
  function line(u,pts,r,f,o){
   const c=new THREE.CatmullRomCurve3(pts.map(q=>new THREE.Vector3(...q))),Q=c.getSpacedPoints(32),box=[];
   for(const k of ['x','y','z']){const v=Q.map(q=>q[k]);box.push(floor(min(...v)/u)-2,ceil(max(...v)/u)+2)}
   vox(u,box,(x,y,z)=>{let b=9,t=0;Q.forEach((q,i)=>{const d=(q.x-x*u)**2+(q.y-y*u)**2+(q.z-z*u)**2;if(d<b){b=d;t=i/32}});return b<=(typeof r==='function'?r(t):r)**2?f(t,x,y,z):null},o)
  }
  // picture on a flat face, one letter per cell, rows from the top. Left lower cell at [x,y], from z to z2
  const art=(u,rows,cols,x,y,z,z2,o)=>vox(u,[x,x+rows[0].length-1,y,y+rows.length-1,z,z2],(i,j)=>cols[rows[y+rows.length-1-j][i-x]],{ao:0,grain:0,edge:false,...o});
  const geometry=m=>{
   const g=new THREE.BufferGeometry(),add=(k,a,n)=>a&&g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));
   add('position',m.p,3);add('normal',m.n,3);add('color',m.c,3);add('emit',m.e,1);add('bone',m.b,4);g.setIndex(m.i);return g
  };
  return {vox,line,art,skin,rim,pane,geometry}
 }

 // red torch in the right hand of all of them, close enough to the body to stay out of the walls
 const TX=.42,TZ=.29;
 function torch(b,cage){
  const v=.035,p=[TX,.5,TZ],X=TX,Z=TZ;
  b.vox(v,[-2,2,-7,6,-2,2],(x,y,z)=>{
   const r=max(abs(x),abs(z)),i=abs(x)+abs(z);
   if(y===-7)return r<=1?'#9a86a8':null;
   if(y===6)return i<=3?'#7d6b86':null;
   if(y===5||y===-3||y===1)return r<=1&&(y===5||i<=1)?'#b9a5c6':null;
   return i<=1?'#5d5270':null
  },{p,grain:0,glow:.2});
  if(cage)b.vox(v,[-2,2,0,3,-2,2],(x,y,z)=>abs(x)===2&&abs(z)===2?'#5d4d68':null,{p:[X,.745,Z],grain:0,glow:.2});
  const hot=['#ff0a06','#ff0a06','#ff0e06','#ff1c0a','#ff4a14','#ff7a24','#ffb84a'];
  b.vox(v,[-2,2,0,6,-2,2],(x,y,z)=>{
   const r=max(abs(x),abs(z)),i=abs(x)+abs(z);
   return (y<4?r<2||!cage&&i<=3&&y>0&&y<3||cage&&i<=2:y===4?i<=1:y===5?i<=1&&x>=0:!i)?[hot[y],.75]:null
  },{p:[X,.745,Z],ao:0,grain:0,move:[FIRE,0,[X,.72,Z]]})
 }

 const models=[
  // meteor: big calm plates of rock, clear lava between them
  b=>{
   const R=9.9,at=[0,.52,0],on=[0,.52,.005],seeds=[];
   for(const [x,y,z] of [[0,1,.25],[.75,.62,.5],[.95,-.05,.25],[.62,-.75,.35],[.72,.45,-.55],[.6,-.4,-.72],[0,.1,-1],[0,-.8,-.55],[0,-.75,.7],[0,.35,1]])
    for(const s of x?[-1,1]:[1]){const l=hypot(x,y,z);seeds.push([s*x/l,y/l,z/l])}
   const tones=['#7f5c98','#6f4f88','#8a66a4','#775590'],brow=a=>3+floor((a-1)/2);
   b.vox(u,[-10,10,-10,10,-10,10],(x,y,z)=>{
    const r=hypot(x,y,z);if(r>R)return null;if(r<R-3)return '#4a2852';
    let p=9,q=9,k=0;seeds.forEach((s,i)=>{const l=1-(s[0]*x+s[1]*y+s[2]*z)/r;if(l<p){q=p;p=l;k=i}else if(l<q)q=l});
    const gap=Math.acos(1-min(q,2))-Math.acos(1-p),face=z>3&&abs(x)<8&&y>-7&&y<6;
    if(gap<.17&&!face)return r>R-1.15?null:[gap<.09?'#ffd23f':'#ff8420',gap<.09?.75:.65];
    if(gap<.27&&!face)return ['#5a3d6e',.25];
    return y<-6?'#5a3d6e':y>7&&gap>.4?'#a07fbc':tones[k%4]
   },{p:at,ao:.35,grain:.03,edge:false});b.vox(u,[-10,10,-10,10,-10,10],(x,y,z)=>hypot(x,y,z)<=R?'#000':null,{p:at,face:false});
   for(const s of [-1,1]){
    const X=s>0?x=>x:x=>-x;
    b.vox(u,[-6,6,0,4,6,9],(x,y,z)=>{const a=X(x);if(a<2||a>6||y>=brow(a))return null;if(z<9)return ['#3a2045',.2];
     return a===(s>0?3:4)&&y===2?['#ffffff',1.2]:(a===3||a===4)&&y>0&&y<3?['#1c0a20',0]:y===0?['#ff8a10',.6]:['#ffd21f',.6]},{p:on,ao:0,grain:0,move:[EYE,0]});
    b.vox(u,[-7,7,3,7,6,10],(x,y,z)=>{const a=X(x);return a>0&&a<8&&(y===brow(a)||y===brow(a)+1&&a>1&&a<7)?y===brow(a)?'#38234c':'#523a68':null},{p:on,ao:0,grain:0,move:[LID,0]})
   }
   b.art(u,['KKTKKKKKTKK','KKTTKKKTTKK','.KRRRRRRRK.','..LLLLLLL..'],{K:['#1c0c26',.1],T:['#ffd21f',.6],R:['#c23a18',.6],L:'#a07fbc'},-5,-6,6,9,{p:on});
   // loose stones, two above the head and two at the floor, clear of the torch
   [[.3,1.02,.2,2.3],[-.3,.96,-.22,2],[.4,.13,-.2,2],[-.38,.17,.2,1.7]].forEach(([x,y,z,r],i)=>b.vox(.031,[-2,2,-2,2,-2,2],(a,c,d)=>hypot(a,c,d)>r?null:abs(a+c+(i&1?d:-d)*.3)<.6?['#ff9a2a',1]:c>0?'#a07fbc':'#7f5c98',{p:[x,y,z],ao:0,grain:.04,move:[ORBIT,i/4]}));
   b.line(.034,[[.3,.46,.16],[.37,.45,.24],[TX,.47,TZ]],.046,(t,x)=>x&1?'#6b5a70':'#52435c',{grain:0});torch(b,true)
  },
  // bug: striped shell, dark head, yellow eyes, fangs, six legs, feelers
  b=>{
   const inE=(x,y,z,a,b,c)=>(x/a)**2+(y/b)**2+(z/c)**2<=1,v=.026;
   b.vox(u,[-10,10,-7,7,-9,9],(x,y,z)=>{
    if(!inE(x,y,z,10,6.7,9))return null;const X=abs(x),k=(z+18)%6;
    if(y<=-3)return '#432a94';if(y===-2)return '#35207c';
    if(!X&&y>0)return '#24104a';if(k===3&&(X===4||X===5)&&y>2||k===4&&X===8&&y>0)return ['#b49aff',.45];
    return k<2?['#5590ff',.42]:k===2||k===5?'#5c34ce':'#7347ee'
   },{p:[0,.56,-.05],ao:.2,grain:.03});
   b.vox(u,[-6,6,-5,5,-5,5],(x,y,z)=>{
    if(!inE(x,y,z,6.6,4.9,4.9))return null;const X=abs(x);
    return !X&&y>1?'#6a45c4':y>2?'#50309c':X>=5?'#472a90':y<-2?'#3a1f78':'#4a2c92'
   },{p:[0,.425,.292],ao:.2,grain:.03});
   for(const s of [-1,1]){
    b.vox(v,[0,5,0,5,-2,1],(i,j,k)=>{const c=['.YYYY.','YOOOOY','YOWPOY','YOPPOY','YOPPOY','.YYYY.'][5-j][i];return c==='.'?null:k<1||c==='Y'?['#ffd21f',.55]:{O:['#ff9a1a',.7],P:['#1a0a3a',0],W:['#ffffff',1.2]}[c]},{p:[s*.13-2.5*v,.41,.487],ao:0,grain:0,move:[EYE,0]});
    b.vox(v,[-3,3,0,1,-2,2],(x,y)=>s*x<3-y?'#7a55d4':null,{p:[s*.13,.567,.493],ao:0,grain:0,move:[LID,0]});
    b.vox(v,[0,1,-4,0,-1,0],(x,y)=>y===-4&&x===(s>0?1:0)?null:y>-2?['#c3cff5',.4]:['#f4f7ff',.6],{p:[s*.07-.013,.315,.478],ao:0,grain:0});
    b.vox(v,[0,1,0,0,0,0],()=>['#ff7ac8',.4],{p:[s*.2-.013,.37,.447],edge:false,ao:0,grain:0});
    [[.17,.12],[-.02,-.01],[-.2,-.13]].forEach(([z,d],i)=>{
     const p=[s*.29,.37,z],knee=[s*.12,.07,d*.55],foot=[s*.18,-.325,d],seg=(P,A,B)=>{const l=B.map((q,k)=>q-A[k]),t=max(0,min(1,l.reduce((n,q,k)=>n+q*(P[k]-A[k]),0)/l.reduce((n,q)=>n+q*q,0)));return [hypot(...P.map((q,k)=>q-A[k]-l[k]*t)),t]};
     b.vox(.041,[-6,6,-10,4,-6,6],(x,y,z)=>{
      const P=[x*.041,y*.041,z*.041],m=seg(P,[-s*.05,-.01,0],knee),n=seg(P,knee,foot),t=m[0]<n[0]?m[1]:1+n[1];
      return min(m[0],n[0])>(t<.9?.043:.039)?null:t>1.88?'#31186c':t>1.45&&t<1.62?['#5b8bff',.7]:abs(t-1)<.16?'#a07cff':'#7a46d8'
     },{p,ao:0,grain:0,move:[LEG,(i+(s>0))%2*.5+i*.08,p]})
    });
    const p=[s*.12,.6,.37];
    b.line(.028,[[0,-.02,0],[s*.03,.1,.03],[s*.075,.22,.08]],.021,t=>t>.4&&t<.6?['#5b8bff',.6]:'#8a58ea',{p,ao:0,grain:0,move:[BEND,s>0?.3:0,p]});
    b.vox(.028,[-1,1,-1,1,-1,1],(x,y,z)=>abs(x)+abs(y)+abs(z)<3?[y>0?'#c8e6ff':'#5b9bff',1.1]:null,{p:[s*.084+p[0],.85,.454],ao:0,grain:0,move:[BEND,s>0?.3:0,p]})
   }
   b.line(.03,[[.33,.5,.12],[.38,.48,.2],[TX,.54,TZ]],.036,()=>'#7a46d8',{grain:0,ao:0});torch(b)
  },
  // octo: blue cap, one big eye, seven waving legs and one that holds the torch
  b=>{
   const at=[0,.62,0];
   b.vox(u,[-10,10,-10,10,-10,10],(x,y,z)=>{
    const w=hypot(x/9.1,y/9.1,z/8.8);if(w>1||z>7&&abs(x)<=5&&abs(y+.5)<=5.5)return null;
    const a=atan2(z,x),edge=2.2+Math.round(1.6*sin(a*5)+.6*sin(a*9+1));
    if(y>edge){const s=noise(x*.45+3,y*.45,z*.45);return s>.7?['#6d74ff',.45]:y>7?'#474cd0':'#3b3fb8'}
    if(y>edge-1.01)return '#a433bd';
    const s=noise(x*.5+20,y*.5+5,z*.5+8);return s>.72?['#f58cff',.4]:y<-6||s<.26?'#b03cc8':'#d955e6'
   },{p:at,ao:.3,grain:.03});
   b.vox(u,[-5,5,-6,5,5,8],(x,y,z)=>{
    const X=abs(x),Y=abs(y+.5);if(X===5&&Y>5)return null;
    return z<8?X>3||Y>4?'#9a30b4':null:X===5||Y>5?'#a433bd':null
   },{p:at,ao:0,grain:0});
   b.art(u,['SSSSSSSSS','.WWWWWWW.','WWIIIHHWW','WWIPPHHWW','WWIPPPIWW','WWIPPPIWW','WWCPPPCWW','WWcCCCCWW','WWCCCCCWW','.WWWWWWW.'].map(r=>r.replace(/\./g,'W')),
    {S:['#cfc4ee',.45],W:['#ffffff',.6],I:['#5648f0',.7],C:['#1fb4ff',.55],c:['#d8f6ff',1],P:['#100726',0],H:['#ffffff',1.2]},-4,-5,7,8,{p:at,move:[EYE,0]});
   b.vox(u,[-5,5,3,6,7,9],(x,y)=>y===6?abs(x)<5?'#e06af0':null:y>3?abs(x)<=5?'#b03cc8':null:abs(x)===5?'#b03cc8':null,{p:at,ao:0,grain:0,move:[LID,0]});
   for(let k=0;k<8;k++){
    const a=PI/2-(k+.5)*PI/4,p=[cos(a)*.2,.36,sin(a)*.2],q=(d,y)=>[cos(a)*d,y-.36,sin(a)*d];
    if(k===1){
     const P=[[-.4*p[0],.05,-.4*p[2]],[(p[0]*1.6+TX)/2.6-p[0],-.05,(p[2]*1.6+TZ)/2.6+.03-p[2]]];
     for(let i=0;i<=8;i++){const w=.6*PI-i/7*T;P.push([TX+cos(w)*.062-p[0],.33+.17*i/8-.36,TZ+sin(w)*.062-p[2]])}
     b.line(.042,P,t=>max(.03,.056-.08*t),t=>t>.84?['#f584fc',.4]:'#c647da',{p,grain:0,ao:0})
    }else b.line(.046,[q(-.07,.41),q(.069,.26),q(.115,.137),q(.18,.052),q(.225,.04),q(.25,.04)],t=>t>.84?.068:.066-.018*min(1,t*1.2),t=>t>.82?['#f58cff',.42]:floor(t*32)%8<2?'#a838c0':'#d055e0',{p,ao:0,grain:0,move:[WAVE,k*.375%1,p]})
   }
   torch(b)
  },
  // slime: round and green, two eyes, two teeth, feet, one antenna
  b=>{
   const at=[0,.385,0];
   b.vox(u,[-10,10,-8,8,-9,9],(x,y,z)=>{
    const r=hypot(x/9.9,y/8.7,z/8.95),X=abs(x);if(r>1||z>7&&X<=6&&y>=-1&&y<=5&&X)return null;
    if(X<=4&&y<=-2&&y>=-4&&z>6)return null;
    const a=atan2(z,x),edge=2.4+Math.round(1.7*sin(a*5+.5)+.9*sin(a*9+1)),s=noise(x*.45+30,y*.45+5,z*.45+8);
    if(y>edge)return y>5&&s>.6?['#b4ff80',.2]:s<.3?'#62d843':'#7cf04c';
    return y>edge-1.01?'#2f9c4c':s>.72?['#58d862',.25]:s<.27||y<-6?'#2c8f49':'#3fc45a'
   },{p:at,ao:.3,grain:.03});
   b.art(u,['KKTKKKTKK','KKTKKKTKK','.KRRRRRK.'],{K:['#0a1f12',0],T:['#ffffff',.8],R:['#ff6f86',.5]},-4,-4,6,7,{p:at});
   for(const s of [-1,1]){
    const p=[0,at[1]-u,0],x=s>0?1:-6;
    b.vox(u,[x,x+5,0,6,5,8],(i,y,z)=>{const e=(i===x||i===x+5)+(y===0||y===6);return z<8?e<2?'#237f3f':null:e===1?'#2f9c4c':null},{p,ao:0,grain:0});
    b.art(u,s>0?['WWWW','WPHW','GPPW','GPPW','WLLW']:['WWWW','WPHW','WPPG','WPPG','WLLW'],{W:['#ffffff',.65],G:['#1fae54',.6],P:['#0a1f12',0],L:['#7dff3a',.8],H:['#ffffff',1.2]},x+1,1,7,8,{p,move:[EYE,0]});
    b.vox(u,[x,x+5,5,7,7,9],(i,y)=>y===5||y===7&&(i===x||i===x+5)?null:y===6?'#2f9c4c':'#57d45f',{p,ao:0,grain:0,move:[LID,0]});
    const f=[s*.27,.078,.2];
    b.vox(u,[-3,3,-2,1,-3,3],(x,y,z)=>hypot(x/3.2,(y+1)/2.6,z/3.4)>1?null:z===3&&(x+4)%2?['#66dd74',.45]:y>0?'#36b052':'#2c9a4b',{p:f,ao:.2,grain:.03,move:[FOOT,s>0?.5:0,f]})
   }
   const p=[0,.695,0];
   b.vox(.031,[-2,2,0,10,-2,2],(x,y,z)=>{
    const X=abs(x)+abs(z),r=max(abs(x),abs(z));
    return y<1?X<3?'#57d45f':null:y<6?!X?'#3fc45a':null:y<10&&(r<2||X===2&&y>6&&y<9)?y===8&&x===-1&&z>0?['#ffffff',1.2]:['#c8ff2a',.6]:null
   },{p,ao:0,grain:0,move:[BEND,0,p]});
   b.line(.034,[[.27,.37,.14],[.34,.35,.2],[.39,.38,.25],[TX,.4,TZ]],.052,t=>t>.7?'#57d45f':'#3fc45a',{ao:0,grain:0});
   b.vox(.035,[-2,2,0,1,-2,2],(x,y,z)=>max(abs(x),abs(z))===2&&abs(x)+abs(z)<4?['#66dd74',.4]:null,{p:[TX,.4,TZ],ao:0,grain:0});torch(b)
  },
  // saucer: glass dome with two blue eyes, gold disc, running lamps, beam below
  b=>{
   const at=[0,.5,0];
   b.vox(u,[-13,13,-8,11,-13,13],(x,y,z)=>{
    const r=hypot(x,z),a=(atan2(z,x)/T*8+8.5)%1,seam=a<.14&&r>4;
    if(y>2){
     const Y=(y-3)/8.3,q=(r/6.7)**2+Y*Y;if(q>1)return null;
     return y===3?'#b8791f':y>8?y===9?['#b8ecff',.25]:['#eefaff',.25]:y===8?'#86d6f8':y<5?'#3f9fd4':a<.14?'#3fa6dc':'#5cc0ee'
    }
    if(y===2)return r<=8.6?r>7.8?'#ffd84a':'#ffc414':null;
    if(y===1)return r<=10.6?seam?'#d99a22':r>9.9?'#ffcc2a':'#f7b010':null;
    if(y>-2)return r>12.3?null:y?seam?'#96651a':'#c98922':seam?'#b57c1e':r>11.4?'#ffc044':'#eda62b';
    const c=[[10.3,'#94621f'],[8,'#835618'],[5.6,'#74491a'],[4.2,'#8d7a93'],[3.4,'#6b5a70'],[2.7,['#3fdcff',.7]],[1.6,['#a8f6ff',.8]]][-2-y];return r<=c[0]?c[1]:null
   },{p:at,ao:.3,grain:.03});
   for(const s of [-1,1]){
    const x=s>0?1:-5;
    b.art(.028,['.KKKKK.','KWWWWWK','KBHHBBK','KBHPPBK','KBPPPBK','KBPPPBK','KWCCCWK','.KKKKK.'],{K:['#2a2766',.2],W:['#f4faff',.5],H:['#ffffff',1.2],B:['#1f5cff',.6],P:['#070414',0],C:['#35a8ff',.6]},-3,0,4,9,{p:[s*.117,.651,.003],move:[EYE,0]});
    b.vox(u,[x,x+4,9,10,4,7],(i,y)=>y===9?'#3fa6dc':'#86d6f8',{p:at,ao:0,grain:0,move:[LID,0]})
   }
   for(let k=0;k<8;k++){
    const a=k*PI/4+.39,p=[Math.round(cos(a)*11.4)*u,.5-.5*u,Math.round(sin(a)*11.4)*u],side=abs(cos(a))>abs(sin(a)),sg=side?Math.sign(cos(a)):Math.sign(sin(a));
    b.vox(u,[-1,1,-1,1,-1,1],(x,y,z)=>{return '#4a3a5c'},{p,ao:0,grain:0});
    b.vox(u*1.3,[0,0,0,0,0,0],()=>[k&1?'#ff4a3d':'#ffffff',1],{p:[p[0]+(side?sg*u*1.1:0),p[1],p[2]+(side?0:sg*u*1.1)],ao:0,grain:0,edge:false,move:[LAMP,k/8]})
   }
   const p=[0,.5+11.5*u,0];
   b.vox(.024,[-1,1,0,7,-1,1],(x,y,z)=>{const r=abs(x)+abs(z);return y<1?r<2?'#8d7a93':null:y<5?!r?'#a99ab0':null:r===2&&y!==6?null:['#ff4a3d',1]},{p,ao:0,grain:0,move:[BEND,0,p]});
   b.line(.034,[[.36,.47,.24],[TX,.47,TZ]],.046,()=>'#6b5a70',{ao:0,grain:0});torch(b,true)
  }
 ];
 // ---- the cute ones: round bodies in two or three calm colours, big eyes, small grin, blush
 const egg=(x,y,z,a,b,c)=>(x/a)**2+(y/b)**2+(z/c)**2<=1;
 // front of an egg at [cx,cy,cz], for things that lie on it
 const front=(cy,cz,a,b,c)=>(x,y)=>cz+c*Math.sqrt(max(.04,1-(x/a)**2-((y-cy)/b)**2));
 // picture that follows a round surface, rows from the top, centre at [x,y]
 function decal(b,v,rows,cols,x,y,f,o){
  const w=rows[0].length,h=rows.length,p=[x-(w-1)/2*v,y-(h-1)/2*v,0];
  b.vox(v,[0,w-1,0,h-1,-2,ceil(.5/v)],(i,j,k)=>{
   const c=cols[rows[h-1-j][i]];if(!c)return null;
   const d=f(p[0]+i*v,p[1]+j*v)+.03-k*v;return d>=0&&d<v*3.5?c:null
  },{p,ao:0,grain:0,edge:false,...o})
 }
 const eye=['..WWWWW..','.WWWWWWW.','WWWPPPWWW','WWPHHPPWW','WWPHHPPWW','WWPPPPPWW','WWIPPhIWW','.WWIIIWW.','..WWWWW..'];
 const bigEye=['....WWWWW....','..WWWWWWWWW..','.WWWWWWWWWWW.','.WWWPPPPPWWW.','WWWPHHHPPPWWW','WWPPHHHPPPPWW','WWPPHHHPPPPWW','WWPPPPPPPPPWW','WWIPPPPPhhIWW','.WIIPPPPhhIW.','.WWIIIIIIIWW.','..WWIIIIIWW..','....WWWWW....'];
 const grin=['K.....K','KKKTTKK','.KRRRK.'],blush=['.CC.','CCCC','.CC.'];
 // eyes at x +-ex, mouth and cheeks below. When it hunts the cheeks puff up and two small brows come out.
 // ef: surface under the eyes if they stand somewhere else. eyes, mouth: false when the model brings its own
 let stern=false; // without the cute look the new ones always frown and never blush
 function face(b,f,{v=.026,ex=.125,y,down=.16,cheek=.23,iris='#3f8cff',ink='#3a2450',one=false,ef=f,eyes=true,mouth=true}){
  const cols={W:['#ffffff',.5],P:['#1c1230',0],H:['#ffffff',1],h:['#dff4ff',.7],I:[iris,.5]},s=[-1,1];
  if(eyes)for(const q of one?[0]:s)decal(b,v,one?bigEye:eye.map(r=>q<0?r.replace('PHHPP','PPHHP'):r),cols,q*ex,y,ef,{move:[BLINK,0,[q*ex,y,0]]});
  if(mouth)decal(b,v,grin,{K:[ink,.1],T:['#ffffff',.6],R:['#ff6f8c',.4]},0,y-down,f);
  for(const q of s){
   const x=q*cheek,cy=y-down*.82;if(!stern)decal(b,v,blush,{C:['#ff7f9c',.35]},x,cy,f,{move:[PUFF,0,[x,cy,f(x,cy)]]});
   const h=(one?7.7:ef!==f?4.2:5.4)*v,rows=['BBB..','.BBBB'];decal(b,v,q<0?rows:rows.map(r=>[...r].reverse().join('')),{B:[ink,.1]},q*(one?.085:ex*.92),y+h-(stern?v:0),ef===f?f:(i,j)=>ef(i,j)+.012,{move:[stern?STILL:BROW,0]})
  }
 }
 const foot=(b,x,y,z,c,k,size=[3.4,2.5,3.9])=>b.vox(u,[-4,4,-2,3,-4,4],(i,j,l)=>egg(i,j+.3,l,...size)?c:null,{p:[x,y,z],ao:0,grain:0,move:[FOOT,k,[x,y,z]]});
 const cutes=[
  // meteor: warm little comet with a flame tuft, soft glowing cracks and two small moons
  b=>{
   const R=10.2,cy=.47,f=front(cy,0,R*u,R*u,R*u),seeds=[];
   for(const [x,y,z] of [[0,1,-.1],[.95,.1,-.1],[.55,-.5,-.75],[.5,.5,-.75],[0,.1,1]])for(const s of x?[-1,1]:[1]){const l=hypot(x,y,z);seeds.push([s*x/l,y/l,z/l])}
   b.vox(u,[-10,10,-10,10,-10,10],(x,y,z)=>{
    const r=hypot(x,y,z);if(r>R)return null;if(r<R-2.5)return '#a4566a';
    let p=9,q=9;const X=x+1.1*sin(y*.8+z*.5),Y=y+1.1*sin(z*.8+abs(x)*.5),Z=z+sin(abs(x)*.9),w=hypot(X,Y,Z);for(const s of seeds){const l=Math.acos(max(-1,min(1,(s[0]*X+s[1]*Y+s[2]*Z)/w)));if(l<p){q=p;p=l}else if(l<q)q=l}
    if(q-p<.11&&z<5)return ['#ffb52e',.6];
    return y>6?'#e8785c':y>-6?'#cf5a50':'#9c4160'
   },{p:[0,cy,0],ao:.16,grain:0});
   face(b,f,{y:.5,iris:'#ff8a1f',ink:'#4a1f3a'});
   b.vox(u,[-3,3,0,6,-4,3],(x,y,z)=>hypot(x,(z+y*.35)*.9)<=[2.9,2.9,2.5,1.9,1.5,.9,.4][y]?[['#ff7a1f','#ff8a22','#ff9a28','#ffb030','#ffc63a','#ffd84a','#ffe66a'][y],.55]:null,{p:[0,cy+R*u-.03,-.02],ao:0,grain:0,move:[FIRE,0,[0,cy+R*u,-.02]]});
   [[.34,.98,-.1],[-.36,.95,.12]].forEach((p,i)=>b.vox(.026,[-2,2,-2,2,-2,2],(x,y,z)=>hypot(x,y,z)>2.3?null:y>0?'#e8785c':'#cf5a50',{p,ao:0,grain:0,move:[ORBIT,i/2]}));
   for(const s of [-1,1])foot(b,s*.17,.07,.08,'#9c4160',s>0?.5:0);
   b.line(.036,[[.3,.42,.16],[.37,.41,.25],[TX,.44,TZ]],.06,()=>'#cf5a50',{grain:0,ao:0});torch(b)
  },
  // bug: round blue ladybird with soft spots
  b=>{
   const spots=[[.62,.6,.5],[.75,.55,-.35],[.3,.75,-.62],[.95,.1,.12],[.7,.05,-.75]].map(p=>p.map(v=>v/hypot(...p)));
   b.vox(u,[-10,10,-5,9,-10,10],(x,y,z)=>{
    if(!egg(x,y,z,10.2,8.6,9.6))return null;if(y<-2)return y<-4?null:'#6a4ed0';
    if(!x)return '#2447c4';
    const d=[abs(x)/10.2,y/8.6,z/9.6],l=hypot(...d)||1;
    return spots.some(s=>(s[0]*d[0]+s[1]*d[1]+s[2]*d[2])/l>.962)?'#2447c4':y>6?'#6a9cff':'#3f78ff'
   },{p:[0,.4,-.08],ao:.16,grain:0});
   const f=front(.36,.24,.3,.265,.235);
   b.vox(u,[-8,8,-7,7,-6,6],(x,y,z)=>egg(x,y,z,7.7,6.8,6)?y<-3?'#8862ec':'#a283ff':null,{p:[0,.36,.24],ao:.16,grain:0});
   face(b,f,{y:.415,ex:.122,down:.15,cheek:.215,iris:'#5b7bff'});
   for(const s of [-1,1]){
    [.12,-.08,-.27].forEach((z,i)=>{const p=[s*.26,.24,z];b.line(u,[[0,0,0],[s*.08,-.05,0],[s*.1,-.18,0]],t=>t>.6?.062:.052,t=>t>.7?'#4f3bb0':'#8862ec',{p,ao:0,grain:0,move:[LEG,(i+(s>0))%2*.5,p]})});
    const p=[s*.1,.58,.26];
    b.line(.03,[[0,-.02,0],[s*.03,.08,.01],[s*.07,.16,.03]],.024,()=>'#6a4ed0',{p,ao:0,grain:0,move:[BEND,s>0?.3:0,p]});
    b.vox(.025,[-2,2,-2,2,-2,2],(x,y,z)=>hypot(x,y,z)<2.3?['#ffe46a',.55]:null,{p:[p[0]+s*.08,.77,.29],ao:0,grain:0,move:[BEND,s>0?.3:0,p]})
   }
   b.line(.036,[[.29,.42,.1],[.37,.4,.2],[TX,.43,TZ]],.055,()=>'#8862ec',{grain:0,ao:0});torch(b)
  },
  // octo: baby octopus, one huge friendly eye, blue cap, short curly legs
  b=>{
   const cy=.56,f=front(cy,0,10.2*u,9.6*u,9.8*u);
   b.vox(u,[-10,10,-10,10,-10,10],(x,y,z)=>{
    if(!egg(x,y,z,10.2,9.6,9.8))return null;
    const edge=6+.9*cos(atan2(z,x)*6);
    return y>edge?y>8?'#5f80ff':'#4863ee':y<-5?'#e040a8':'#ff5cbe'
   },{p:[0,cy,0],ao:.16,grain:0});
   face(b,f,{one:true,y:.605,down:.245,cheek:.215,iris:'#3fa8ff',ink:'#5a1f5a'});
   for(let k=0;k<8;k++){
    const a=PI/2-(k+.5)*PI/4,p=[cos(a)*.17,.25,sin(a)*.17],q=(d,y)=>[cos(a)*d,y-.25,sin(a)*d];
    if(k!==1)b.line(.044,[q(-.05,.27),q(.05,.17),q(.11,.07),q(.17,.055),q(.19,.09)],t=>.078-.014*t,t=>t>.72?['#ff9ade',.3]:'#ff5cbe',{p,ao:0,grain:0,move:[WAVE,k*.375%1,p]})
   }
   b.line(.04,[[.24,.3,.2],[.34,.3,.26],[TX,.36,TZ]],.066,t=>t>.8?['#ff9ade',.3]:'#ff5cbe',{grain:0,ao:0});
   b.vox(.035,[-2,2,0,1,-2,2],(x,y,z)=>max(abs(x),abs(z))===2&&abs(x)+abs(z)<4?['#ff9ade',.3]:null,{p:[TX,.37,TZ],ao:0,grain:0});torch(b)
  },
  // slime: jelly drop with a shine and a bobble
  b=>{
   const cy=.38,r=y=>y<0?10.3*Math.sqrt(max(0,1-(y/8.4)**2)):10.3*max(0,cos(PI/2*min(1,y/13)))**.8,f=(x,y)=>{const q=r((y-cy)/u);return .94*u*q*Math.sqrt(max(.04,1-(x/u/q)**2))};
   b.vox(u,[-10,10,-8,13,-10,10],(x,y,z)=>{
    const d=hypot(x,z/.94);if(d>r(y))return null;
    if(x<-3&&x>-7&&z>0&&y>5&&y<8&&d>r(y)-1.6)return ['#f2ffe0',.5];
    return y>5?'#82ec40':y>-4?'#52d43c':'#2fae4e'
   },{p:[0,cy,0],ao:.14,grain:0});
   face(b,f,{y:.43,iris:'#22b45c',ink:'#17492f'});
   for(const s of [-1,1])foot(b,s*.2,.07,.13,'#2fae4e',s>0?.5:0);
   const p=[0,.83,0];
   b.vox(.033,[-2,2,0,8,-2,2],(x,y,z)=>y<4?!x&&!z?'#2fae4e':null:hypot(x,y-6,z)<2.4?[y===7&&x===-1&&z===1?'#ffffff':'#f4ff5a',.55]:null,{p,ao:0,grain:0,move:[BEND,0,p]});
   b.line(.036,[[.3,.34,.14],[.37,.33,.23],[TX,.38,TZ]],.06,()=>'#52d43c',{ao:0,grain:0});
   b.vox(.035,[-2,2,0,1,-2,2],(x,y,z)=>max(abs(x),abs(z))===2&&abs(x)+abs(z)<4?'#82ec40':null,{p:[TX,.38,TZ],ao:0,grain:0});torch(b)
  },
  // saucer: a tiny pilot with big eyes under a glass dome
  b=>{
   const at=[0,.5,0],dome=(x,y,z)=>egg(x,y-3,z,7.7,8.6,7.7)&&y>2;
   b.vox(u,[-13,13,-8,11,-13,13],(x,y,z)=>{
    const r=hypot(x,z);
    if(y>3)return z<0&&dome(x,y,z)&&!egg(x,y-3,z,6.9,7.8,6.9)?y>8?['#eefbff',.3]:'#c4ecff':x<-2&&x>-6&&z>0&&y>7&&y<10&&dome(x,y,z)&&!dome(x-1,y+1,z+1)?['#ffffff',.6]:null;
    if(y===3)return r<=8.4?'#ffe08a':null;
    const c=[[11,'#ffcc2a'],[12.3,'#ffb60f'],[12.7,'#ffb60f'],[12.3,'#e8920f'],[10.4,'#e09424'],[7.6,'#c98a4a'],[4.4,'#a898bc'],[3.2,['#5fe2ff',.6]],[2,['#b8f8ff',.7]]][2-y];
    return c&&r<=c[0]?c[1]:null
   },{p:at,ao:.14,grain:0});
   const f=front(.755,0,5.9*u,5.5*u,5.5*u);
   b.vox(u,[-6,6,-6,6,-6,6],(x,y,z)=>egg(x,y,z,5.9,5.5,5.5)?y<-2?'#2f97e0':'#4ab2f5':null,{p:[0,.755,0],ao:0,grain:0});
   face(b,f,{v:.0205,ex:.097,y:.785,down:.125,cheek:.165,iris:'#2f6bff',ink:'#1f2a66'});
   b.vox(u,[-8,8,4,12,-1,8],(x,y,z)=>dome(x,y,z)?'#bfeaff':null,{p:at,ao:0,grain:0,edge:false,glass:true});
   for(let k=0;k<8;k++){
    const a=k*PI/4+.39,p=[cos(a)*12.3*u,.5-.5*u,sin(a)*12.3*u];
    b.vox(.033,[-1,1,-1,1,-1,1],(x,y,z)=>hypot(x,y,z)<1.5?[k&1?'#ff6a5a':'#ffffff',.7]:null,{p,ao:0,grain:0,edge:false,move:[LAMP,k/8]})
   }
   const p=[0,.95,0];
   b.vox(.028,[-2,2,0,7,-2,2],(x,y,z)=>y<1?hypot(x,z)<2.3?'#c9bcd8':null:y<3?!x&&!z?'#c9bcd8':null:hypot(x,y-5,z)<2.3?['#ff6a5a',.7]:null,{p,ao:0,grain:0,move:[BEND,0,p]});
   b.line(.036,[[.36,.47,.24],[TX,.47,TZ]],.05,()=>'#e8920f',{ao:0,grain:0});torch(b)
  }
 ];

 const more=moreGhosts({u,egg,front,face,decal,foot,torch,TX,TZ,STILL,LEG,BEND,WAVE,ORBIT,LAMP,FIRE,BLINK});

 // ---- moving limbs. pose: step, walking 0..1, anger 0..1, time
 const limbs=`attribute vec4 bone;uniform vec4 pose;
void limb(inout vec3 p,inout vec3 n){
 float k=floor(bone.w),a=(fract(bone.w)-.02)/.9*6.2832,s=sin(pose.x+a),c=cos(pose.x+a),go=pose.y,t=pose.w;vec3 j=bone.xyz,d=p-j;
 if(k<.5)return;
 if(k>9.5){ // cute faces: eyes blink, cheeks puff up, brows come out
  if(k<10.5)p.y=j.y+d.y*mix(.1,1.-.1*pose.z,smoothstep(0.,.03,abs(fract(t*.21)-.5)));
  else if(k<11.5)p=j+d*(1.+.5*pose.z);
  else p.z-=.1*(1.-pose.z);
  return;
 }
 if(k<1.5){float r=.34*s*go*sign(j.x),far=smoothstep(.02,.2,length(d.xz));p.xz=j.xz+mat2(cos(r),-sin(r),sin(r),cos(r))*d.xz;p.y+=max(0.,c)*.075*go*far;}
 else if(k<2.5){float h=max(0.,d.y);p.x+=sin(t*5.+a)*h*(.16+.14*go);p.z+=(cos(t*6.3+a)*.12-.18*go)*h;}
 else if(k<3.5){float h=max(0.,-d.y);vec2 o=normalize(j.xz);float w=sin(pose.x*.6+a-h*7.)*(.35+.65*go);p.xz+=(o*w*.3+vec2(-o.y,o.x)*cos(pose.x*.6+a-h*7.)*.2*go)*h;p.y+=max(0.,w)*h*.22;}
 else if(k<4.5){p.z+=s*.075*go;p.y+=max(0.,c)*.075*go;}
 else if(k<5.5){float r=t*1.7+a,q=t*.7;mat2 m=mat2(cos(r),-sin(r),sin(r),cos(r)),o=mat2(cos(q),-sin(q),sin(q),cos(q));d.xz=m*d.xz;p=j+d;p.xz=o*p.xz;p.y+=sin(t*2.+a)*.02;n.xz=o*(m*n.xz);}
 else if(k>8.5){float h=max(0.,d.y);p.y+=h*(.12*sin(t*13.)+.08*sin(t*21.));p.x+=sin(t*9.)*h*.14;}
 else if(k>7.5)p.y-=.036*pose.z;
}`;
 // lamps run round, eyes glow when the guardian hunts
 const glows=`{float k=floor(bone.w),a=(fract(bone.w)-.02)/.9*6.2832;
if(k>5.5&&k<6.5)vEmit*=.12+1.9*pow(.5+.5*cos(a-pose.w*(4.+4.*pose.z)),4.);
else if(k>6.5&&k<7.5||k>9.5&&k<10.5)vEmit*=1.+.6*pose.z;}`;
 const move=(s,pose)=>{
  s.uniforms.pose=pose;
  s.vertexShader=s.vertexShader.replace('#include <common>',m=>m+'\n'+limbs)
 };
 function skinned(pose){
  const m=lit({vertexColors:true}),base=m.onBeforeCompile;
  m.onBeforeCompile=s=>{
   move(s,pose);base(s);
   s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',m=>m+'\nvec3 moved=position;limb(moved,objectNormal);').replace('#include <begin_vertex>',m=>m+'\ntransformed=moved;').replace('vEmit=emit;}',m=>m+'\n'+glows)
  };
  m.customProgramCacheKey=()=>'guardian';return m
 }
 function shadowed(pose){
  const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  m.onBeforeCompile=s=>{move(s,pose);s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',m=>m+'\nvec3 none=vec3(0.);limb(transformed,none);')};
  m.customProgramCacheKey=()=>'guardian shadow';return m
 }
 // bright edge: the back faces of a slightly bigger body. It gets a little wider far away and shows through fog.
 const edged=(pose,color)=>new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{pose,tint:{value:new THREE.Color(color)},mist:shared.mist,focus:shared.focus,fogTint:{value:scene.fog.color}},
  vertexShader:limbs+`varying float away;uniform vec2 focus;
void main(){vec3 p=position,n=normal;limb(p,n);vec4 w=modelMatrix*vec4(p,1.);away=distance(w.xz,focus);
float wide=clamp(length(w.xyz-cameraPosition)*.0026,.009,.03);vec4 v=viewMatrix*modelMatrix*vec4(p+n*wide,1.);gl_Position=projectionMatrix*v;
// a bit further back, so only the outline is left
v.z-=.16;vec4 back=projectionMatrix*v;gl_Position.z=back.z/back.w*gl_Position.w;}`,
  fragmentShader:`varying float away;uniform vec2 mist;uniform vec3 tint,fogTint;
void main(){gl_FragColor=vec4(mix(tint,fogTint,.45*smoothstep(mist.x,mist.y,away)),1.);
#include <colorspace_fragment>
}`});

 // the same edge for the simple models: every corner goes out along all its faces
 function plainEdge(f){
  const {position:P,normal:N}=f.plain.geometry.attributes,sums=new Map(),keys=[],g=new THREE.BufferGeometry(),n=new Float32Array(P.count*3);
  for(let i=0;i<P.count;i++){const k=[0,1,2].map(j=>Math.round(P.getComponent(i,j)*2e3)).join();let q=sums.get(k);if(!q)sums.set(k,q=[0,0,0]);keys.push(q);for(let j=0;j<3;j++){const v=N.getComponent(i,j);if(abs(v)>abs(q[j]))q[j]=v}}
  keys.forEach((q,i)=>n.set(q,i*3));g.setAttribute('position',P);g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setAttribute('bone',new THREE.BufferAttribute(new Float32Array(P.count*4),4));
  return mesh(f.fine.g,g,f.fine.edge.material,false)
 }
 const edges=['#ff8a2a','#6a8cff','#ff6af2','#7dff5a','#ffe02e','#ff5a6e','#4ff0e4','#c0a0ff','#ff8044','#ff7ab0','#a06cff','#dfeaff','#4fe08a','#ffa02e','#2ee6d0','#ffd83a','#6a9aff','#a8f03a','#c4cae8','#fff07a'];
 const paces=[0,17,10,12,0,12,16,9,18,6,14,8,11,11,13,16,15,11,10,8];
 const calm=matchMedia('(prefers-reduced-motion: reduce)');
 function ghostModel(i){
  // looks: the cute one and the stern one, both share the materials. Each is built when it is needed for the first time
  const g=new THREE.Group(),pose={value:new THREE.Vector4(0,0,0,i*2)},first=!!setting('foeCute'),looks={};
  const fine={g,pose,glass:null,look:i,hop:i*.4,shape(cute){
   if(looks[cute])return looks[cute];
   const b=builder();stern=!cute&&i>4;(i>4?more[i-5]:(cute?cutes:models)[i])(b);stern=false;
   if(b.pane.i.length){const m=skinned(pose);m.transparent=true;m.opacity=.13;m.depthWrite=false;fine.glass=mesh(g,b.geometry(b.pane),m,false);fine.glass.renderOrder=2}
   return looks[cute]=[b.geometry(b.skin),b.geometry(b.rim)]
  }},shape=fine.shape(first);
  fine.body=mesh(g,shape[0],skinned(pose));fine.edge=mesh(g,shape[1],edged(pose,edges[i]),false);fine.body.customDepthMaterial=shadowed(pose);
  return fine
 }
 // soft bounce for the cute ones: how high, how much squash, hops per second
 const bounces=[[.07,.1,1.5],[.045,.08,2.1],[.08,.1,1.3],[.11,.17,1.5],[.07,.05,.9],[.07,.13,1.6],[.02,.03,2.2],[.1,.14,1.1],[.03,.05,2.4],[.015,.07,1.1],[.1,.07,1.8],[.08,.07,1],[.05,.06,1.6],[.08,.12,1.4],[.06,.08,1.7],[.08,.05,2.3],[.04,.05,1.9],[.15,.17,1.2],[.06,.04,1.2],[.1,.06,1.3]];
 const floats=new Set([2,4,7,10,11,15,19]); // these never touch the floor
 function bouncing(f,i,anger,walk){
  const b=f.body,[high,soft]=bounces[i],a=f.fine.hop*T,j=.5-.5*cos(a),y=1+soft*(j-.45)*(.6+.4*walk),x=1/Math.sqrt(y),lean=max(-.22,min(.22,-f.spin*.035));
  b.position.set(0,(floats.has(i)?.05:.01)+high*j*(1+.25*anger),0);b.scale.set(x,y,x);
  b.rotation.x=.05+.05*anger+.03*sin(a);b.rotation.z=lean+(.035+.02*anger)*sin(a*.5)
 }
 function ghostMotion(f,i,e,t,dt){
  const m=f.fine,on=setting('foeDetail'),cute=on&&!!setting('foeCute');if(!m)return;i=m.look;
  if(on)[m.body.geometry,m.edge.geometry]=m.shape(cute);if(m.glass)m.glass.visible=cute;
  m.body.visible=on;f.plain.visible=!on;m.edge.visible=on&&setting('foeLight');
  if(!on&&setting('foeLight'))m.simple||=plainEdge(f);
  if(m.simple)m.simple.visible=!on&&setting('foeLight');
  const v=m.pose.value,k=1-Math.exp(-dt*9),slow=calm.matches?.35:1;
  v.y+=((e.next!=null?slow:0)-v.y)*k;v.z+=((e.chase?1:0)-v.z)*k;
  v.x=(v.x+dt*paces[i]*(.25+.75*v.y))%(T*10);v.w+=dt*slow; // stands still while paused
  m.hop=(m.hop+dt*slow*bounces[i][2]*(1+.45*v.z))%2;
  if(cute||i>4)bouncing(f,i,v.z,v.y);else{if(i!==2&&i!==3)f.body.scale.setScalar(1);if(i!==1)f.body.position.x=0}
 }
 return {ghostModel,ghostMotion}
})();
