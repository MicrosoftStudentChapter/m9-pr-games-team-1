// models of the design elements, placed by js3d/decor.js
// style: 0 classic ruins, 1 cyber, 2 glitch, 3 shadow
const decorModels=(()=>{
 const B=geo,P=new THREE.PlaneGeometry(1,1),PI=Math.PI,V=(x,y,z)=>new THREE.Vector3(x,y,z),up=V(0,1,0);
 // s stone dark to light, m metal, g glow, p pale glow, d deep glow
 const looks=[
  {s:['#443a57','#544765','#655673','#786882','#93818f'],m:['#38281f','#6b4a2a','#a87a40'],g:'#ffb03c',p:'#ffe6a6',d:'#d9791c'},
  {s:['#323954','#414a6a','#525c80','#667298','#8794b6'],m:['#232940','#46506f','#8492b4'],g:'#00cdf0',p:'#b9fbff',d:'#1292b8'},
  {s:['#37274a','#47325b','#59406d','#6e5083','#8a6a9c'],m:['#2b1d3b','#563c69','#8c689c'],g:'#ff479f',p:'#ffc0e0',d:'#b8247c'},
  {s:['#2b2149','#3a2c60','#4a3978','#5d4a92','#7a66b2'],m:['#221939','#4a3a74','#7f69b4'],g:'#a566ff',p:'#e6ccff',d:'#6c35c9'}
 ];
 const moss=['#3d5222','#587329','#7b9733','#a3b84a'];
 // flat shaded ring shape, profile is [radius,y] from bottom to top, colours paint the sides
 function lathe(n,profile,rough=0,seed=1,colours){
  const pos=[],nor=[],col=[],emit=[],f=.5/Math.cos(PI/n)/.5,tint=new THREE.Color();
  const wob=[...Array(n)].map((_,i)=>1-rough*Math.abs(Math.sin(seed*7.3+i*2.7))),lift=[...Array(n)].map((_,i)=>rough*.45*Math.sin(seed*3.1+i*1.9));
  const at=(i,[r,y],k)=>{i%=n;const a=(i+.5)/n*2*PI;return V(Math.sin(a)*r*f*wob[i],y+(k&&r?Math.min(0,lift[i]):0),Math.cos(a)*r*f*wob[i])};
  const tri=(a,b,c,q)=>{
   const m=b.clone().sub(a).cross(c.clone().sub(a));if(m.lengthSq()<1e-12)return;m.normalize();
   for(const v of [a,b,c]){pos.push(v.x,v.y,v.z);nor.push(m.x,m.y,m.z);if(q){tint.set(q[0]);col.push(tint.r,tint.g,tint.b);emit.push(q[1])}}
  };
  profile.slice(1).forEach((hi,j)=>{
   const lo=profile[j];
   for(let i=0;i<n;i++){const q=colours&&colours[(i+j*2)%colours.length],a=at(i,lo,j),b=at(i+1,lo,j),c=at(i+1,hi,1),d=at(i,hi,1);tri(a,b,c,q);tri(a,c,d,q)}
  });
  const end=profile[profile.length-1];
  if(end[0])for(let i=1;i<n-1;i++)tri(at(0,end,1),at(i,end,1),at(i+1,end,1),colours&&colours[0]);
  const g=new THREE.BufferGeometry(),add=(k,a,c)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,c));
  add('position',pos,3);add('normal',nor,3);if(colours){add('color',col,3);add('emit',emit,1)}
  return g
 }
 const block=lathe(4,[[0,-.5],[.5,-.5],[.5,.3],[.4,.5]]),octo=lathe(8,[[0,-.5],[.5,-.5],[.5,.5]]),dome=lathe(8,[[0,-.5],[.5,-.5],[.5,.1],[.3,.5]]),roof=lathe(6,[[0,-.5],[.5,-.5],[.5,-.3],[.12,.5]]),bowl=lathe(6,[[.1,-.5],[.5,.5]]),cup=lathe(6,[[.34,-.5],[.5,.5]]);
 const tube=lathe(5,[[.5,-.5],[.42,.5]]),hex=lathe(6,[[0,-.5],[.5,-.5],[.5,.5]]),spike=lathe(4,[[.5,-.5],[0,.5]]),drop=lathe(4,[[0,-.5],[.5,.05],[0,.5]]);
 const rocks=[1,2,3,4,5].map(k=>lathe(6,[[.47,-.5],[.5,.12],[.36,.5]],.26,k));
 const gems=looks.map(l=>lathe(6,[[.3,-.5],[.5,.12],[0,.5]],0,1,[[l.g,.75],[l.p,.95],[l.d,.6],[l.g,.9],[l.d,.75],[l.p,.7]]));
 const turned=new THREE.Quaternion(),euler=new THREE.Euler();

 function kit(style,seed,lim,thin){
  const l=looks[style],parts=[];
  const r=(a=1,b=0)=>{seed=seed*16807%2147483647;return b+(a-b)*seed/2147483647};
  const pick=a=>a[r()*a.length|0];
  const k={...l,style,parts,r,pick,
   stone:(from=0,to=4)=>l.s[from+(r()*(to-from+1)|0)],
   add:(shape,w,h,d,x,y,z,c,shine=0,rx=0,ry=0,rz=0)=>parts.push([shape,w,h,d,x,y,z,c,shine,rx,ry,rz]),
   box:(...a)=>k.add(B,...a),
   glow:(w,h,d,x,y,z,c=l.g,shine=1.1,...a)=>k.add(B,w,h,d,x,y,z,c,shine,...a),
   // shape stretched from a to b
   bar(shape,a,b,w,c,shine=0,more=0,d=w){
    a=V(...a);b=V(...b);const v=b.clone().sub(a),len=v.length();
    euler.setFromQuaternion(turned.setFromUnitVectors(up,v.divideScalar(len)));a.add(b).multiplyScalar(.5);
    k.add(shape,w,len+more,d,a.x,a.y,a.z,c,shine,euler.x,euler.y,euler.z)
   },
   // branch through points, thinner to the end
   limb(points,w,end,c,shine=0,shape=tube){
    for(let i=1;i<points.length;i++)k.bar(shape,points[i-1],points[i],w+(end-w)*(i-1)/Math.max(1,points.length-2),Array.isArray(c)?c[i%c.length]:c,shine,w*.25)
   },
   // the same thing on n sides, f draws the side that looks to +z
   around(n,f){for(let i=0;i<n;i++){
    const from=parts.length,a=i/n*2*PI,s=Math.sin(a),c=Math.cos(a);f(i);
    for(const p of parts.slice(from)){const x=p[4],z=p[6];p[4]=x*c+z*s;p[6]=z*c-x*s;p[10]+=a}
   }},
   // pixel picture on a face that looks to +z, x and y are the top middle
   pix(rows,u,x,y,z,map){
    rows.forEach((row,j)=>{for(let i=0;i<row.length;){
     const c=row[i];let n=1;while(row[i+n]===c)n++;
     if(map[c])k.add(P,u*n,u,1,x+(i+n/2-row.length/2)*u,y-(j+.5)*u,z,map[c][0],map[c][1]);i+=n
    }})
   },
   // height of the model so far
   ground(){
    const g=bake(parts),p=g.attributes.position.array;g.dispose();
    return (x,z)=>{
     let top=0;
     for(let i=0;i<p.length;i+=9){
      const ax=p[i],az=p[i+2],bx=p[i+3]-ax,bz=p[i+5]-az,cx=p[i+6]-ax,cz=p[i+8]-az,q=bx*cz-cx*bz;if(Math.abs(q)<1e-9)continue;
      const u=((x-ax)*cz-cx*(z-az))/q,v=(bx*(z-az)-(x-ax)*bz)/q;
      if(u>=0&&v>=0&&u+v<=1)top=Math.max(top,p[i+1]+u*(p[i+4]-p[i+1])+v*(p[i+7]-p[i+1]))
     }
     return top
    }
   },
   // glowing crack that lies on the model, path is [x,z] points
   vein(path,w,c=l.g,shine=1.3){
    const h=k.ground(),pts=[];
    path.slice(1).forEach(([x,z],i)=>{const [a,b]=path[i],n=Math.max(1,Math.round(Math.hypot(x-a,z-b)/.05));for(let j=i?1:0;j<=n;j++){const px=a+(x-a)*j/n,pz=b+(z-b)*j/n;pts.push([px,Math.max(.02,h(px,pz)),pz])}});
    for(let i=1;i<pts.length;i++)k.bar(B,pts[i-1],pts[i],w,c,shine,w*.6)
   },
   // moss cushions with hanging bits
   mossy(list){const h=k.ground();for(const [x,z,s] of list)for(let i=0;i<5;i++){
    const a=i*2.5+x*9,q=i?s*.42:0,px=x+Math.sin(a)*q,pz=z+Math.cos(a)*q,w=s*r(.62,.42);k.box(w,.045,w,px,h(px,pz)+(i?.004:.016),pz,moss[i?1+i%3:3],.12,0,i%2*.4)
   }},
   vine(x,y,z,len,out=.03){
    k.box(.022,len,.02,x,y-len/2,z,moss[0],.08);
    for(let j=0,t=.02;t<len;j++,t+=.078){const s=.075-.035*t/len;k.box(s,s*.85,out,x+(j%2?.03:-.03),y-t,z+.012,moss[1+(j*2+(r()*2|0))%3],.12,0,0,j%2?.5:-.5)}
   },
   fern(x,y,z,n,len,turn=0){for(let i=0;i<n;i++){
    const a=turn+i/n*2*PI,s=Math.sin(a),c=Math.cos(a),q=len*r(1.1,.8);
    k.bar(B,[x,y,z],[x+s*q*.5,y+q*.62,z+c*q*.5],.034,moss[i%2+1],.12,.01);k.bar(B,[x+s*q*.5,y+q*.62,z+c*q*.5],[x+s*q,y+q*.5,z+c*q],.026,moss[i%2+2],.15,.01)
   }},
   gem(x,y,z,w,h,rx=0,rz=0,ry=0){k.add(gems[style],w,h,w,x,y+h/2,z,null,0,rx,ry,rz)},
   done(){
    const g=bake(parts),{normal:n,color:c,emit:e}=g.attributes;
    // light from above also in dark corners: tops lighter, undersides darker
    // glowing colours darker, or the light washes them out to white
    for(let i=0;i<c.count;i++){
     const y=n.getY(i),spot=1+.09*Math.sin((i/6|0)*12.9),f=e.getX(i)>.3?.48+.4*Math.min(c.getX(i),c.getY(i),c.getZ(i)):(y>.6?1.3:y>.2?1.14:y<-.5?.6:n.getX(i)>.6?.9:1)*spot;
     c.setXYZ(i,Math.min(1,c.getX(i)*f),Math.min(1,c.getY(i)*f),Math.min(1,c.getZ(i)*f))
    }
    // straight cut at the limits: floor, wall face, tile edge
    const q=g.attributes.position;
    for(let i=0;i<q.count;i++)q.setXYZ(i,Math.max(-lim[0],Math.min(lim[0],q.getX(i)*thin)),Math.max(lim[1],Math.min(lim[2],q.getY(i))),Math.max(lim[3],Math.min(lim[4],q.getZ(i)*thin)));
    return g
   }};
  return k
 }
 // lim: biggest |x|, lowest y, highest y, lowest z, highest z
 const kind=(seed,lim,f,thin=1)=>(style,variant=0)=>{style=(style|0)&3;variant=(variant|0)&1;const k=kit(style,seed+style*101+variant*977,lim,thin);f[style](k,variant);return k.done()};
 const both=f=>{for(const s of [-1,1])f(s)};

 // ---- gate: legs in the corridor, feet on the walls, arch on top
 const arc=(a,q,y=1.7)=>[Math.cos(a)*q,y+Math.sin(a)*q];
 function legs(k,s,c0=0,c1=3){
  k.box(.1,.15,.46,s*.45,.075,0,k.stone(c0+1,c1+1));
  for(let j=0;j<5;j++)k.box(.094,.184,j%2?.32:.37,s*.453,.245+j*.19,0,k.stone(c0,c1))
 }
 function archStones(k,n,move){
  for(let i=0;i<n;i++){
   const a=(i+.5)/n*PI,key=i===n>>1,m=move?.(i)||0,h=key?.35:.3,[x,y]=arc(a,.44+h/2+m);
   k.add(block,.62*PI/n*1.02,h,key?.5:.42,x,y,0,key?k.s[4]:k.stone(1,4),0,0,0,a-PI/2)
  }
 }
 const gate=kind(11,[.95,0,2.5,-.3,.3],[
  k=>{
   both(s=>{
    legs(k,s);k.add(block,.45,.15,.58,s*.715,1.175,0,k.s[3]);
    for(let j=0;j<3;j++){k.box(.17,.118,.4,s*.6,1.31+j*.12,0,k.stone(1,3));k.box(.18,.118,.42,s*.78,1.31+j*.12,0,k.stone(1,4))}
    k.add(block,.5,.12,.54,s*.68,1.66,0,k.s[4]);k.glow(.38,.03,.44,s*.69,1.585,0,k.g,.7)
   });
   archStones(k,9);
   for(const z of [.255,-.255]){k.glow(.1,.1,.02,0,2.3,z,k.g,1.1,0,0,PI/4);k.box(.05,.05,.03,0,2.3,z,k.s[0],0,0,0,PI/4)}
   for(const a of [.45,.8,1.15,2.1,2.5]){const [x,y]=arc(a,.72),z=k.r(.1,-.1);k.box(.24,.07,.32,x,y,z,k.pick(moss.slice(1)),.1,0,0,a-PI/2);k.box(.13,.09,.18,x,y+.02,-z,moss[3],.12,0,0,a-PI/2)}
   for(const z of [.24,-.24]){k.vine(-.62,2.2,z,.62);k.vine(.78,1.98,z,.4)}
   k.vine(-.27,2.1,.05,.34);k.vine(.8,1.62,.24,.4);k.vine(-.476,1.05,.2,.5)
  },
  k=>{
   both(s=>{
    k.box(.1,.16,.44,s*.45,.08,0,k.s[3]);k.box(.075,.94,.3,s*.4625,.62,0,k.m[1]);for(const z of [.17,-.17])k.box(.09,.94,.05,s*.455,.62,z,k.s[3]);
    k.glow(.02,.66,.07,s*.42,.62,0,k.g,1.2);
    k.add(block,.45,.17,.58,s*.715,1.185,0,k.s[4]);k.box(.34,.5,.4,s*.7,1.5,0,k.s[1]);
    for(const x of [.555,.845])k.box(.07,.5,.46,s*x,1.5,0,k.s[3]);
    k.glow(.12,.34,.43,s*.7,1.49,0,k.g,1.15);k.box(.24,.04,.45,s*.7,1.34,0,k.m[0]);k.box(.24,.04,.45,s*.7,1.65,0,k.m[0]);
    k.add(block,.44,.13,.54,s*.7,1.79,0,k.s[4]);
    k.bar(B,[s*.7,1.8,0],[s*.36,2.2,0],.25,k.s[2],0,.12,.42);
    for(const o of [.105,-.105])k.bar(B,[s*(.7+o*.76),1.82+o*.65,0],[s*(.36+o*.76),2.22+o*.65,0],.06,k.s[4],0,.06,.48);
    k.bar(B,[s*.62,1.9,0],[s*.45,2.1,0],.07,k.g,1.15,0,.45);
    for(const z of [.24,-.24])for(const [x,y] of [[.72,1.98],[.55,1.79]])k.box(.04,.04,.03,s*x,y,z,k.m[2])
   });
   k.box(.74,.25,.44,0,2.29,0,k.s[2]);k.box(.78,.07,.5,0,2.42,0,k.s[4]);k.box(.6,.05,.48,0,2.185,0,k.s[3]);k.glow(.36,.09,.47,0,2.3,0,k.g,1.3);
   both(s=>{k.box(.08,.2,.5,s*.25,2.3,0,k.s[3]);k.box(.05,.04,.4,s*.12,2.47,0,k.m[2])});k.glow(.12,.03,.3,0,2.465,0,k.p,1.2)
  },
  k=>{
   both(s=>{
    legs(k,s,0,2);k.glow(.1,.035,.39,s*.45,.53,0,k.g,1.2);k.glow(.1,.05,.2,s*.45,.91,s*.12,k.d,1);
    k.add(block,.45,.15,.58,s*.715,1.175,0,k.s[3]);
    for(let j=0;j<4;j++)k.box(.36,.125,.42,s*(.69+[0,.05,-.03,.04][j]),1.31+j*.127,[0,.03,-.04,.02][j],k.stone(1,3));
    k.glow(.42,.04,.45,s*.7,1.375,0,k.g,1.2);k.glow(.2,.07,.47,s*.8,1.6,0,k.g,1);k.glow(.12,.09,.5,s*.6,1.48,0,k.d,.9)
   });
   archStones(k,9,i=>[0,.03,-.01,.05,0,.02,.06,0,.03][i]*.6);
   for(const a of [.35,1.05,1.92,2.45]){const [x,y]=arc(a,.6);k.glow(.09,.2,.47,x,y,0,a>2?k.p:k.g,1.1,0,0,a-PI/2)}
   for(const [x,y,z,c] of [[-.86,2.1,.1,.09],[.84,2.2,-.1,.1],[.68,2.38,.1,.07],[-.6,2.42,-.12,.08],[-.9,1.8,.2,.06],[.91,1.88,.18,.07],[-.2,1.98,.12,.06],[.24,1.84,-.1,.05],[.9,1.45,.24,.07],[-.9,1.5,-.2,.08],[-.76,2.33,.2,.05],[.33,2.42,.2,.07],[-.31,1.8,-.16,.045]])k.glow(c,c,c,x,y,z,k.pick([k.g,k.g,k.p,k.d]),1.2)
  },
  k=>{
   const bark=[k.s[1],k.s[2],k.s[3],k.s[2]];
   both(s=>{
    // roots along the corridor walls and over the wall tops
    for(const q of [0,1])k.limb([0,1,2,3,4,5].map(j=>[s*(.459+(j===5?.06:0)),j*.22+(j===5?.06:0),(q?-1:1)*(.15-.022*j)+.05*Math.sin(j*2+q)]),.088,.092,q?k.s[1]:k.s[3]);
    k.add(rocks[1],.34,.2,.44,s*.76,1.19,.04,k.s[2]);k.add(rocks[3],.24,.15,.26,s*.6,1.17,-.14,k.s[3],0,0,1);
    k.limb([[s*.68,1.3,.05],[s*.78,1.18,.18],[s*.88,1.12,.24]],.12,.07,k.s[3]);k.limb([[s*.68,1.3,-.05],[s*.8,1.18,-.16],[s*.9,1.12,-.22]],.12,.07,k.s[1]);
    for(const z of [.2,-.18])k.gem(s*.8,1.12,z,.07,.2,z,-s*.3)
   });
   for(let q=0;q<3;q++){const line=[];for(let i=0;i<=14;i++){
    const t=i/14,a=t*PI,w=q*2*PI/3+t*9,rr=.615+.062*Math.cos(w),leg=Math.max(0,1-Math.sin(a)*3)*.36;line.push([Math.cos(a)*rr+(Math.abs(t-.5)>.42?Math.sign(.5-t)*.03:0),1.68+Math.sin(a)*rr*1.05-leg,.1*Math.sin(w)])
   }k.limb(line,.135,.12,bark.slice(q).concat(bark.slice(0,q)))}
   for(const [a,b,z] of [[.5,.35,.08],[.95,.8,-.1],[1.3,1.42,.05],[1.95,2.1,-.06],[2.3,2.2,.1],[2.75,2.95,0],[.15,.05,-.05]]){
    const [x,y]=arc(a,.68),[x1,y1]=arc(b,.8),[x2,y2]=arc(b+(b>PI/2?.14:-.14),.86);if(y2<2.46)k.limb([[x,y,z],[x1,y1,z*1.4],[Math.max(-.93,Math.min(.93,x2)),y2,z*1.7]],.07,.035,k.s[3]);else k.limb([[x,y-.05,z],[x1,Math.min(2.44,y1),z*1.8]],.07,.04,k.s[3])}
   for(const [x,y,z] of [[-.17,1.87,.03],[.16,1.98,-.03]]){k.box(.014,2.2-y,.014,x,(2.2+y)/2,z,k.s[4]);k.add(drop,.11,.19,.11,x,y,z,k.p,1.5,0,PI/4)}
  }
 ]);

 // ---- pillar
 const pillar=kind(23,[.35,0,1,-.35,.35],[
  k=>{
   k.add(block,.66,.13,.66,0,.065,0,k.s[2]);k.add(block,.54,.08,.54,0,.165,0,k.s[4]);
   for(let j=0;j<4;j++)k.box(.4+(j%2)*.014,.128,.4+(j%2)*.014,0,.265+j*.13,0,k.stone(1,3));
   k.around(4,i=>{both(s=>k.box(.075,.52,.03,s*.175,.46,.205,k.s[3+(i+s+1&1)]));k.glow(.13,.13,.03,0,.47,.205,k.g,1,0,0,PI/4);k.box(.085,.085,.036,0,.47,.206,k.s[0],0,0,0,PI/4);k.glow(.042,.042,.045,0,.47,.206,k.p,1.5,0,0,PI/4);k.glow(.022,.11,.02,0,.625,.207,k.g,.9);k.glow(.022,.11,.02,0,.315,.207,k.g,.9)});
   k.add(block,.54,.09,.54,0,.765,0,k.s[4]);k.box(.46,.03,.46,0,.82,0,k.s[1]);k.add(dome,.6,.15,.6,0,.905,0,k.s[3]);
   k.mossy([[.2,.16,.16],[-.22,-.1,.13],[.02,.24,.12]]);k.vine(.24,.86,.265,.36,.03);k.vine(-.2,.14,.32,.13);k.box(.12,.06,.1,-.24,.16,.24,moss[2],.1,0,.4)
  },
  k=>{
   k.add(block,.66,.14,.66,0,.07,0,k.s[3]);k.box(.5,.05,.5,0,.16,0,k.m[0]);
   k.box(.42,.42,.42,0,.39,0,k.s[1]);
   k.around(4,()=>{
    both(s=>k.box(.09,.44,.09,s*.19,.4,.19,k.s[3]));k.box(.3,.05,.03,0,.215,.215,k.s[2]);k.box(.3,.05,.03,0,.565,.215,k.s[2]);
    k.glow(.13,.24,.025,0,.39,.212,k.g,1.2);k.glow(.06,.18,.03,0,.39,.214,k.p,1.3);
    k.box(.5,.05,.04,0,.955,.0,k.s[4]);k.glow(.2,.065,.03,0,.71,.25,k.g,1.3);both(s=>k.box(.035,.035,.02,s*.22,.84,.297,k.m[2]))
   });
   k.box(.48,.04,.48,0,.61,0,k.m[0]);k.box(.5,.14,.5,0,.7,0,k.s[2]);k.add(block,.6,.2,.6,0,.87,0,k.s[4]);k.glow(.14,.02,.14,0,.982,0,k.g,1.1)
  },
  k=>{
   k.add(block,.64,.14,.64,0,.07,0,k.s[2]);k.add(octo,.52,.08,.52,0,.18,0,k.s[4]);
   const off=[[0,0],[.05,.02],[-.04,.03],[.02,-.05],[0,0]];
   off.forEach(([x,z],j)=>{k.add(octo,.4,.098,.4,x,.268+j*.104,z,k.s[1+j%3]);if(j)k.add(octo,.37,.02,.37,x*.5,.216+j*.104,z*.5,j%2?k.g:k.d,1.2)});
   k.add(octo,.5,.07,.5,0,.77,0,k.s[3]);k.add(dome,.62,.17,.62,0,.89,0,k.s[4]);
   k.around(4,i=>{k.glow(.09,.12+.05*(i%3),.03,-.09,.68-.025*(i%3),.235,k.g,1.1);k.glow(.05,.08+.05*(i%2),.03,.05,.69,.236,k.p,1);k.glow(.05,.17,.03,.13,.65,.225,k.d,1)});
   for(const [x,y,z,w,h] of [[.24,.4,.1,.2,.05],[-.24,.5,.05,.18,.05],[.23,.6,-.1,.16,.04],[-.22,.31,-.12,.2,.05],[.3,.26,.24,.07,.07],[-.3,.66,.18,.06,.06],[.31,.72,0,.07,.07],[-.3,.2,.28,.05,.05],[.05,.42,.3,.08,.05]])k.glow(w,h,h*1.4,x,y,z,k.pick([k.g,k.g,k.p]),1.1);
   k.glow(.3,.012,.025,.03,.977,0,k.g,1.1,0,.6);k.glow(.025,.012,.2,-.06,.977,.05,k.g,1.1,0,.2)
  },
  k=>{
   k.add(hex,.58,.09,.6,0,.045,0,k.s[1]);k.add(hex,.5,.07,.52,0,.125,0,k.s[3]);k.add(hex,.34,.5,.35,0,.41,0,k.s[0]);
   k.around(6,i=>{
    k.box(.05,.5,.05,.098,.41,.17,k.s[3]);k.bar(B,[-.1,.62,.19],[0,.72,.2],.035,k.s[4],0,.02);k.bar(B,[.1,.62,.19],[0,.72,.2],.035,k.s[3],0,.02);
    k.add(drop,.075,.36,.04,0,.42,.178,i%2?k.p:k.g,1.35)
   });
   k.add(cup,.5,.12,.52,0,.72,0,k.s[2]);k.add(roof,.56,.22,.58,0,.88,0,k.s[3])
  }
 ],.86);

 // ---- rocks and small props
 const rock=kind(37,[.45,0,.55,-.45,.45],[
  (k,v)=>{
   if(!v){
    k.add(rocks[0],.5,.5,.46,-.1,.25,-.12,k.s[2]);k.add(rocks[1],.4,.33,.4,.22,.165,.02,k.s[1],0,0,1);k.add(rocks[2],.38,.24,.34,-.14,.12,.22,k.s[3],0,0,.4);k.add(rocks[3],.24,.16,.22,.17,.08,.29,k.s[2],0,0,2);k.add(rocks[4],.2,.13,.2,-.33,.065,.1,k.s[1]);
    k.mossy([[-.16,-.16,.2],[-.02,-.08,.15],[.24,-.02,.17],[-.18,.2,.14],[.17,.28,.09]]);k.vine(-.02,.44,.085,.2);k.vine(.2,.28,.2,.16);k.fern(.32,.02,.26,5,.12);k.fern(-.33,.02,.29,5,.11,.5)
   }else{
    // broken column and fallen drum
    k.add(octo,.36,.08,.36,-.18,.04,-.14,k.s[3]);k.add(octo,.28,.3,.28,-.18,.22,-.14,k.s[2]);k.add(rocks[2],.28,.14,.28,-.18,.41,-.14,k.s[4]);
    for(let i=0;i<8;i++){const a=(i+.5)*PI/4;k.box(.03,.29,.03,-.18+Math.sin(a)*.146,.22,-.14+Math.cos(a)*.146,k.s[4],0,0,a)}
    k.add(octo,.26,.3,.26,.17,.13,.1,k.s[3],0,PI/2,0,.5);k.add(octo,.17,.31,.17,.17,.13,.1,k.s[0],0,PI/2,0,.5);
    k.add(block,.26,.14,.2,-.2,.07,.24,k.s[2],0,0,.4);k.add(rocks[0],.2,.12,.2,.26,.06,-.24,k.s[1]);k.glow(.2,.02,.02,-.2,.1,.345,k.g,.8,0,.4);
    k.mossy([[-.12,-.08,.14],[.17,.1,.16],[-.2,.24,.12]]);k.vine(-.1,.42,.02,.26);k.fern(.08,.02,.32,6,.12);k.fern(.02,.02,-.28,5,.13,.4)
   }
  },
  (k,v)=>{
   if(!v){
    k.add(block,.4,.5,.36,-.08,.25,-.16,k.s[2]);k.add(block,.34,.33,.4,.24,.165,-.04,k.s[1],0,0,.12);k.add(block,.4,.24,.32,-.14,.12,.18,k.s[3],0,0,-.1);k.add(block,.22,.14,.2,.16,.07,.28,k.s[2],0,0,.3);k.add(block,.16,.2,.24,-.35,.1,-.08,k.s[1],0,0,.1);
    k.vein([[.02,-.3],[.0,-.1],[-.12,-.02],[-.12,.16],[-.04,.24],[-.04,.385]],.036);k.vein([[.3,-.2],[.24,-.05],[.3,.05],[.3,.2]],.028)
   }else{
    k.add(block,.62,.27,.5,-.08,.135,-.1,k.s[2]);k.box(.66,.05,.54,-.08,.03,-.1,k.s[4]);k.box(.44,.03,.34,-.08,.275,-.1,k.s[4]);k.box(.32,.032,.24,-.08,.282,-.1,k.s[0]);
    k.add(block,.26,.2,.24,-.14,.39,-.12,k.s[3]);k.glow(.12,.05,.02,-.14,.39,.0,k.g,1.3);k.glow(.09,.02,.09,-.14,.49,-.12,k.g,1.2);k.glow(.02,.05,.1,-.007,.39,-.12,k.g,1.2);
    k.glow(.2,.055,.02,-.16,.09,.152,k.g,1.2);both(s=>k.box(.05,.2,.03,-.08+s*.27,.14,.15,k.s[4]));k.box(.26,.03,.03,-.16,.145,.155,k.s[4]);for(let i=0;i<4;i++)k.box(.02,.09,.02,.04+i*.035,.12,.152,k.m[0]);
    k.glow(.02,.13,.05,.232,.13,.02,k.g,1.2);k.glow(.02,.03,.2,.232,.2,-.12,k.g,1.1);
    k.add(octo,.22,.2,.22,.29,.1,.27,k.s[2]);k.add(octo,.25,.04,.25,.29,.21,.27,k.s[4]);k.glow(.05,.11,.02,.29,.1,.383,k.g,1.2);k.box(.08,.07,.18,.06,.035,.31,k.m[1],0,0,.5)
   }
  },
  (k,v)=>{
   if(!v){
    k.add(block,.38,.5,.36,-.02,.25,-.18,k.s[2],0,0,.15);k.add(rocks[1],.42,.34,.42,.23,.17,.04,k.s[1]);k.add(block,.38,.26,.34,-.2,.13,.14,k.s[3],0,0,-.2);k.add(rocks[4],.24,.14,.22,.08,.07,.31,k.s[2]);
    k.vein([[-.02,-.3],[.06,-.12],[.0,.04],[.08,.16],[.04,.38]],.042);k.vein([[.0,.02],[-.2,.1],[-.24,.3],[-.2,.38]],.036,k.g,1.2);k.vein([[.05,-.02],[.24,.02],[.32,.18]],.03,k.p,1);
    for(const [x,y,z,c] of [[-.36,.34,.1,.07],[.38,.4,.14,.06],[.3,.49,-.2,.06],[-.3,.47,-.14,.05],[.4,.12,.3,.06],[-.4,.1,.34,.05]])k.glow(c,c,c,x,y,z,k.pick([k.g,k.p]),1.2)
   }else{
    // tall slab that breaks up into pixels
    k.add(block,.32,.44,.34,.04,.25,-.08,k.s[3],0,0,.1,-.16);k.add(rocks[2],.38,.24,.36,-.24,.12,.12,k.s[2]);k.add(rocks[0],.32,.16,.3,.26,.08,.2,k.s[1]);k.add(rocks[3],.24,.15,.22,-.2,.075,-.26,k.s[1]);
    for(const [x,y,z,w,h] of [[.19,.36,-.02,.12,.09],[.24,.24,.03,.1,.1],[.18,.14,.09,.12,.12],[-.07,.2,.1,.09,.07],[-.1,.1,.13,.1,.12],[.06,.4,.07,.07,.07],[-.02,.3,.1,.05,.05],[.33,.45,-.06,.07,.07],[.38,.3,.08,.06,.06],[.31,.52,.1,.045,.045],[-.3,.36,.04,.06,.06],[-.38,.27,-.1,.05,.05],[.4,.2,-.14,.05,.05],[.12,.04,.36,.1,.05]])k.glow(w,h,h,x,y,z,k.pick([k.g,k.g,k.p,k.d]),1.15);
    k.vein([[-.36,.14],[-.2,.1],[-.16,.3]],.032)
   }
  },
  (k,v)=>{
   if(!v){
    k.add(rocks[0],.38,.5,.34,.08,.25,-.2,k.s[2]);k.add(rocks[1],.38,.24,.36,.2,.12,.14,k.s[3]);k.add(rocks[2],.32,.17,.3,-.2,.085,-.08,k.s[1]);k.add(rocks[3],.22,.12,.2,-.03,.06,.3,k.s[2]);
    // glowing mushrooms
    for(const [x,z,h,w,y] of [[-.2,-.04,.46,.3,.1],[-.29,.24,.24,.2,0],[.24,.16,.4,.2,.2],[-.08,.24,.18,.13,0]]){
     k.bar(tube,[x+.03,y,z],[x,h-.03,z],w*.2,k.p,.7);k.add(roof,w,w*.42,w,x,h,z,k.g,.85);k.add(bowl,w*.85,w*.14,w*.85,x,h-w*.24,z,k.d,.9);k.glow(w*.16,w*.1,w*.16,x+w*.2,h+w*.05,z+w*.2,k.p,1.2);k.glow(w*.12,w*.1,w*.12,x-w*.22,h+w*.02,z+w*.16,k.p,1.2)
    }
   }else{
    k.add(block,.28,.5,.3,-.02,.25,-.16,k.s[2],0,0,.2);k.add(block,.26,.35,.28,.22,.175,-.04,k.s[3],0,0,-.1);k.add(block,.28,.24,.26,-.24,.12,-.02,k.s[1],0,0,.1);k.add(rocks[4],.26,.15,.24,.12,.075,.26,k.s[2]);k.add(rocks[2],.22,.12,.2,-.16,.06,.25,k.s[3]);
    k.gem(-.03,.0,.12,.12,.36,.25,.1);k.gem(-.11,.0,.13,.09,.25,.3,.5);k.gem(.06,.0,.14,.08,.24,.35,-.4);k.gem(.31,.0,.2,.08,.2,.3,-.4);k.gem(-.31,.0,.2,.08,.2,.3,.4);k.gem(.24,.32,-.02,.07,.17,0,-.3);
    k.vein([[-.02,-.28],[.0,-.1],[-.04,.02]],.026,k.g,1)
   }
  }
 ]);

 // ---- lantern: post in the middle, lamp towards +z
 const L=[0,.55,.34];
 function cage(k,n,w,h,c0,c1){
  const [x,y,z]=L;
  k.add(n===4?block:roof,w*1.35,h*.34,w*1.35,x,y+h*.62,z,c1);k.add(n===4?B:hex,w*1.12,h*.1,w*1.12,x,y-h*.52,z,c1);k.add(bowl,w*.7,h*.2,w*.7,x,y-h*.66,z,c0);k.add(drop,w*.2,h*.22,w*.2,x,y-h*.8,z,c1);
  k.add(n===4?B:hex,w*.78,h*.92,w*.78,x,y,z,k.g,1.7);k.add(n===4?B:hex,w*.5,h*.6,w*.86,x,y,z,k.p,2.1);k.add(n===4?B:hex,w*.86,h*.6,w*.5,x,y,z,k.p,2.1);
  for(let i=0;i<n;i++){const a=(i+.5)/n*2*PI,q=w*.47/Math.cos(PI/n);k.box(w*.12,h,w*.12,x+Math.sin(a)*q,y,z+Math.cos(a)*q,c0,0,0,a)}
 }
 const chain=(k,top,low,c)=>{for(let y=low,i=0;y<top;y+=.032,i++)k.box(i%2?.012:.034,.036,i%2?.034:.012,0,y+.016,L[2],c)};
 const lantern=kind(53,[.3,0,1,-.3,.6],[
  k=>{
   const m=k.m;k.add(block,.24,.08,.24,0,.04,0,k.s[3]);k.add(block,.15,.08,.15,0,.11,0,m[2]);k.box(.075,.8,.075,0,.52,0,m[1]);k.box(.1,.04,.1,0,.36,0,m[2]);k.box(.1,.05,.1,0,.95,0,m[2]);
   k.box(.07,.07,.48,0,.89,.18,m[1]);k.box(.085,.085,.05,0,.89,.42,m[2]);k.bar(B,[0,.66,.02],[0,.87,.21],.05,m[2]);chain(k,.86,.72,m[2]);cage(k,6,.2,.25,m[0],m[2]);k.box(.05,.04,.05,0,.735,.34,m[2])
  },
  k=>{
   const m=k.m;k.add(block,.26,.1,.26,0,.05,0,k.s[4]);k.box(.1,.82,.08,0,.5,0,m[1]);k.box(.05,.84,.12,0,.5,0,k.s[3]);k.glow(.106,.34,.022,0,.42,0,k.g,1.1);k.glow(.02,.3,.012,0,.42,.064,k.g,1.2);
   k.bar(B,[0,.88,-.01],[0,.95,.1],.08,k.s[4],0,.02);k.box(.08,.07,.32,0,.95,.24,k.s[3]);k.glow(.084,.018,.2,0,.95,.24,k.g,1.1);k.box(.1,.1,.06,0,.94,.4,k.s[4]);
   chain(k,.91,.77,m[2]);k.add(octo,.2,.05,.2,0,.725,.34,k.s[4]);k.add(octo,.25,.05,.25,0,.68,.34,m[1]);k.add(octo,.15,.26,.15,0,.54,.34,k.g,1.7);k.add(octo,.09,.264,.162,0,.54,.34,k.p,2.1);k.add(octo,.162,.264,.09,0,.54,.34,k.p,2.1);
   k.add(octo,.25,.05,.25,0,.4,.34,k.s[4]);k.add(octo,.19,.05,.19,0,.36,.34,m[1]);k.glow(.06,.03,.06,0,.325,.34,k.g,1.3);
   for(let i=0;i<4;i++){const a=(i+.5)*PI/2;k.box(.028,.26,.028,Math.sin(a)*.115,.54,.34+Math.cos(a)*.115,k.s[3],0,0,a)}
  },
  k=>{
   const m=k.m;k.add(block,.24,.1,.24,0,.05,0,k.s[2]);[0,.018,-.012,.01].forEach((x,j)=>k.box(.085,.205,.085,x,.2+j*.205,-x,k.s[1+j%3]));k.glow(.1,.03,.1,0,.51,0,k.g,1.1);k.glow(.05,.07,.1,.03,.24,.01,k.d,1);
   k.box(.1,.06,.1,0,.94,0,m[2]);k.box(.07,.07,.26,0,.89,.13,m[1]);k.box(.07,.07,.2,.012,.9,.34,m[2]);k.bar(B,[0,.66,.02],[0,.87,.2],.05,m[2]);k.glow(.076,.076,.03,.006,.895,.25,k.g,1.1);
   chain(k,.87,.73,m[2]);cage(k,4,.2,.25,m[0],m[2]);
   for(const [x,y,z,c] of [[.17,.7,.36,.04],[-.18,.62,.3,.035],[.17,.42,.28,.03],[-.14,.36,.4,.04],[-.1,.84,.2,.035],[.1,.72,.05,.04]])k.glow(c,c,c,x,y,z,k.pick([k.g,k.p]),1.3)
  },
  k=>{
   const m=k.m;k.add(hex,.24,.07,.24,0,.035,0,k.s[2]);k.add(hex,.15,.07,.15,0,.1,0,m[2]);k.add(hex,.065,.66,.065,0,.44,0,m[1]);k.add(hex,.1,.04,.1,0,.5,0,m[2]);k.add(hex,.1,.04,.1,0,.76,0,m[2]);
   k.limb([[0,.76,0],[0,.88,.03],[0,.95,.11],[0,.965,.21],[0,.93,.3],[0,.87,.34]],.06,.04,m[2]);k.limb([[0,.7,.02],[0,.76,.12],[0,.84,.13],[0,.85,.07]],.035,.025,m[1]);k.add(spike,.05,.1,.05,0,.94,-.01,m[2]);
   chain(k,.87,.745,m[2]);
   // round cage
   k.add(drop,.24,.3,.24,0,.55,.34,k.g,1.5,0,PI/4);k.add(hex,.17,.17,.17,0,.55,.34,k.p,1.9);
   for(let i=0;i<6;i++){const a=i*PI/3,s=Math.sin(a),c=Math.cos(a),q=(w,y)=>[s*w,y,.34+c*w];k.limb([q(.05,.7),q(.13,.63),q(.145,.55),q(.12,.46),q(.05,.4)],.026,.026,i%2?m[1]:m[2],0,B)}
   k.add(roof,.17,.08,.17,0,.725,.34,m[2]);k.add(bowl,.13,.05,.13,0,.385,.34,m[2]);k.add(drop,.05,.1,.05,0,.33,.34,k.g,1.3)
  }
 ]);

 // ---- banner: cloth from pixels, 11 columns
 const cloth=[['#3f2f49','#4d3a55','#5b4660'],['#123f56','#185069','#1f6480'],['#43204f','#54285f','#66326f'],['#33215f','#412a76','#51368c']];
 const cut=[[9,9,11,11,13,14,13,11,11,9,9],[10,11,12,13,14,15,14,13,12,11,10],[10,13,9,12,15,11,16,12,14,9,12],[12,9,13,10,14,16,12,15,10,13,9]];
 const sign=[
  ['...g...','..gpg..','.gp.pg.','gp.p.pg','.gp.pg.','..gpg..','...g...'],
  ['.pp....','.pp..pp','.g...pp','.g...g.','.ggggg.','...g...','..ppp..'],
  ['..pp...','.gppgg.','...gg.d','dgg.pp.','.gg.pp.','..dg...','.p..gg.'],
  ['..ggg..','.pg....','pp.....','pp.....','pp....g','.ppggp.','..ppp..']
 ];
 function flag(k){
  const u=.044,st=k.style,m=k.m,lit={g:[k.g,1.2],p:[k.p,1.4],d:[k.d,1]};
  k.box(.52,.036,.036,0,.012,.038,m[1]);both(s=>{k.box(.045,.062,.06,s*.262,.012,.036,m[2]);k.box(.02,.036,.036,s*.288,.012,.036,k.g,.6);k.box(.03,.05,.045,s*.17,.012,.038,m[2])});
  for(let i=0;i<11;i++)for(let j=0;j<cut[st][i];j++){
   const x=(i-5)*u,y=-.012-(j+.5)*u,side=i===0||i===10,low=j===cut[st][i]-1,e=sign[st][j-2]?.[i-2],q=e&&lit[e];
   const c=q?q:side||low?[low&&st>1?k.d:k.g,low?.9:.65]:[cloth[st][j<1?0:(i*2+j)%7===0?2:i%4<2?1:0],.14];
   k.add(P,u,u,1,x,y,q?.034:.03,c[0],c[1]);
   // edges of the cloth
   if(i===10||j>=cut[st][i+1])k.add(P,.03,u,1,x+u/2,y,.015,c[0],c[1]*.6,0,PI/2);
   if(i===0||j>=cut[st][i-1])k.add(P,.03,u,1,x-u/2,y,.015,c[0],c[1]*.6,0,-PI/2)
  }
  if(st===0){k.box(.03,.06,.03,0,-.66,.03,m[2]);k.glow(.045,.045,.03,0,-.7,.03,k.g,.8,0,0,PI/4)}
  if(st===1)k.glow(.02,.09,.02,0,-.72,.02,k.g,1.2);
  if(st===2)for(const [x,y] of [[-.2,-.62],[.16,-.7],[-.11,-.7],[.23,-.6]])k.glow(.034,.034,.03,x,y,.03,k.g,1.2);
  if(st===3)k.add(drop,.05,.07,.04,0,-.755,.03,k.p,1.2)
 }
 const banner=kind(71,[.3,-.8,.05,0,.07],[flag,flag,flag,flag]);

 // ---- crystal cluster
 function cluster(k){
  k.gem(0,.02,0,.19,.47,0,0,.3);k.gem(-.11,.04,.05,.11,.25,.2,.62);k.gem(.11,.04,.04,.12,.27,.15,-.62,1);k.gem(.02,.03,.12,.09,.22,.6,-.1);k.gem(.03,.03,-.12,.11,.27,-.5,-.15);
  for(let i=0;i<7;i++){const a=i/7*2*PI+.3,s=.17+.05*(i%3===0);k.add(rocks[i%5],s,.09+.04*(i%2),s,Math.sin(a)*.195,.045+.02*(i%2),Math.cos(a)*.195,k.s[1+i%3],0,0,a)}
 }
 const crystal=kind(89,[.3,0,.5,-.3,.3],[
  k=>{cluster(k);k.mossy([[-.2,.08,.08],[.13,.17,.07]]);k.fern(.2,.03,-.17,4,.08);k.fern(-.2,.03,-.17,4,.08,.6)},
  k=>{cluster(k);k.gem(-.04,.05,.2,.06,.15,.5,.15);k.gem(.19,.05,.16,.05,.13,.3,-.4);k.gem(-.2,.05,-.12,.06,.15,-.3,.3)},
  k=>{cluster(k);for(const [x,y,z,c] of [[-.22,.36,.05,.045],[.23,.4,-.05,.05],[.16,.47,.1,.035],[-.14,.46,-.12,.035],[.25,.24,.14,.035],[-.26,.2,-.1,.04]])k.glow(c,c,c,x,y,z,k.pick([k.g,k.p]),1.2)},
  k=>{cluster(k);for(const [x,z,h] of [[.22,.16,.1],[-.23,.13,.12],[-.16,-.2,.12],[.2,-.18,.11]])k.gem(x,.06,z,.05,h,z,-x)}
 ]);

 // ---- plant: on the wall top and down the face
 const plant=kind(97,[.5,-.8,.9,-.44,.08],[
  (k,v)=>{
   if(!v){
    for(let i=0;i<13;i++){const s=k.r(.19,.11);k.box(s,k.r(.08,.05),s*.9,-.4+i*.066,.02+k.r(.03),k.r(-.08,-.28),k.pick(moss.slice(i%3?1:2)),.1,0,k.r())}
    for(let i=0;i<8;i++)k.box(.12,.07,.055,-.38+i*.108,-.005-.02*(i%2),.035,moss[1+i%3],.12,0,0,k.r(.3,-.3));
    [[-.36,.34],[-.22,.66],[-.07,.4],[.07,.22],[.2,.56],[.36,.3]].forEach(([x,n])=>k.vine(x,-.01,.028,n))
   }else{
    k.fern(-.2,.0,-.22,8,.2);k.fern(.2,.0,-.2,7,.17,.4);k.fern(0,.0,-.12,5,.12,.2);for(let i=0;i<5;i++)k.box(.14,.05,.11,-.3+i*.15,.012,-.1-.05*(i%2),moss[1+i%3],.1,0,i);
    for(let i=0;i<4;i++)k.box(.12,.07,.05,-.24+i*.15,-.01,.03,moss[1+i%3],.12,0,0,k.r(.3,-.3));[[-.22,.3],[.04,.18],[.22,.4]].forEach(([x,n])=>k.vine(x,-.01,.028,n));
    for(const [x,z] of [[-.05,-.28],[.32,-.1],[-.34,-.08]]){k.box(.02,.1,.02,x,.05,z,moss[1],.1);k.glow(.05,.04,.05,x,.11,z,k.g,1)}
   }
  },
  (k,v)=>{
   if(!v){
    // cables with light nodes
    k.add(block,.5,.09,.2,0,.045,-.14,k.s[2]);k.box(.54,.03,.24,0,.015,-.14,k.s[4]);k.glow(.26,.02,.03,0,.092,-.1,k.g,1.2);both(s=>k.box(.05,.05,.05,s*.19,.1,-.14,k.m[2]));
    [[-.34,.42],[-.2,.68],[-.06,.32],[.1,.54],[.24,.26],[.36,.46]].forEach(([x,n],i)=>{
     const x0=x*.55,c=i%2?k.m[1]:k.s[1];k.limb([[x0,.04,-.06],[x0+(x-x0)*.6,.05,.0],[x,-.01,.032],[x,-n,.032]],.036,.03,c,0,B);k.box(.055,.03,.045,x,-n*.45,.034,k.s[4]);k.box(.06,.05,.05,x,-n,.036,k.s[3]);k.glow(.036,.055,.034,x,-n-.045,.036,i%3?k.g:k.p,1.5)
    })
   }else{
    // fibre bush
    k.add(octo,.3,.07,.3,0,.035,-.2,k.s[3]);k.add(octo,.2,.05,.2,0,.09,-.2,k.m[1]);k.add(octo,.15,.02,.15,0,.118,-.2,k.g,1.1);
    for(let i=0;i<11;i++){const a=i*2.4,q=.05+.012*i,h=.42-.02*i,x=Math.sin(a),z=Math.cos(a),e=[x*q*1.9,.1+h,-.2+z*q*1.25];k.limb([[x*.03,.1,-.2+z*.03],[x*q,.1+h*.6,-.2+z*q*.8],e],.02,.014,i%2?k.d:k.g,.5,B);k.glow(.034,.045,.034,...e,i%3?k.g:k.p,1.6)}
    for(const [x,n] of [[-.14,.34],[.12,.22]]){k.limb([[x*.7,.05,-.1],[x,.02,.0],[x,-.02,.03],[x,-n,.03]],.032,.028,k.m[1],0,B);k.glow(.04,.06,.034,x,-n-.03,.032,k.g,1.4)}
   }
  },
  (k,v)=>{
   if(!v){
    // pink slime of pixels runs down the wall
    [3,7,5,10,14,8,4,6,12,9,5,8,3].forEach((n,i)=>{
     const x=-.42+i*.07,h=n*.045;k.glow(.07,h,.022+.012*(i%2),x,.012-h/2,.013+.006*(i%2),i%3===1?k.d:k.g,i%3===1?.8:.95);k.glow(.07,.024,.12+.05*(i*5%4),x,.012,-.03-.025*(i*5%4),i%4?k.g:k.d,.85);
     if(n>6){k.glow(.042,.075,.045,x,-h-.01,.024,k.p,1.25);if(i%2)k.glow(.034,.034,.034,x,-h-.1,.024,k.g,1.2)}
    });
    for(const [x,z,s] of [[-.3,-.2,.1],[-.1,-.3,.08],[.12,-.24,.12],[.34,-.2,.08]]){k.box(s,s*.7,s,x,s*.35,z,k.s[2]);k.glow(s*.5,s*.4,s*.5,x+s*.4,s*.7,z,k.g,1.1)}
   }else{
    // corrupted growth, stacked cubes that fall apart
    for(const [x,z,n] of [[-.24,-.2,4],[.02,-.26,6],[.26,-.18,3],[-.08,-.1,2],[.14,-.08,2]])for(let j=0;j<n;j++){const s=.13-.013*j;k.add(B,s,.08,s,x+.045*Math.sin(j*2.1+x*9),.04+j*.078,z+.03*Math.cos(j*1.7),j%2?k.pick([k.g,k.d]):k.s[1+j%3],j%2?.95:0,0,j*.12)}
    for(const [x,y,z,c] of [[-.3,.42,-.2,.05],[.12,.54,-.22,.05],[-.08,.56,-.3,.04],[.3,.34,-.12,.05],[-.38,.2,-.1,.045],[.4,.2,-.26,.04]])k.glow(c,c,c,x,y,z,k.pick([k.g,k.p]),1.2);
    [[-.27,.2],[-.2,.34],[-.13,.12],[.08,.24],[.15,.44],[.22,.16]].forEach(([x,h],i)=>{k.glow(.07,h,.03,x,.012-h/2,.016,i%2?k.g:k.d,.95);k.glow(.07,.024,.12,x,.012,-.045,k.g,.85);if(i%2)k.glow(.04,.05,.04,x,-h-.04,.022,k.p,1.2)})
   }
  },
  (k,v)=>{
   const flower=(x,y,z,s,flat)=>{for(let i=0;i<5;i++){const a=i/5*2*PI+x*9,c=Math.cos(a)*s,q=Math.sin(a)*s;k.bar(drop,[x,y,z],flat?[x+c,y+s*.45,z+q]:[x+c,y+q,z+.012],s*.6,i%2?k.g:k.p,1,0,flat?s*.6:.03)}k.glow(s*.45,s*.45,.03,x,y+(flat?s*.2:0),z+.01,k.p,1.5)};
   if(!v){
    k.limb([[-.45,.02,-.3],[-.3,.05,-.2],[-.12,.05,-.22],[.05,.05,-.1],[.1,.03,.0],[.08,-.08,.035],[-.02,-.22,.036],[-.06,-.36,.036],[.04,-.5,.036],[.02,-.64,.034],[-.05,-.74,.032]],.085,.035,[k.s[3],k.s[2]]);
    k.limb([[.05,.05,-.1],[.24,.05,-.16],[.34,.03,-.02],[.34,-.08,.034],[.27,-.2,.034],[.32,-.34,.034],[.27,-.44,.03]],.06,.03,[k.s[2],k.s[3]]);k.limb([[-.12,.05,-.22],[-.28,.04,-.02],[-.31,-.07,.032],[-.26,-.18,.032],[-.32,-.3,.03]],.055,.03,k.s[2]);
    for(const [a,b] of [[[-.02,-.22,.036],[.12,-.28,.03]],[[-.06,-.36,.036],[-.18,-.42,.03]],[[.04,-.5,.036],[.15,-.57,.03]],[[-.3,.05,-.2],[-.32,.16,-.22]],[[.05,.05,-.1],[.03,.16,-.13]],[[.24,.05,-.16],[.3,.15,-.2]]])k.bar(spike,a,b,.035,k.s[4]);
    flower(-.18,-.42,.036,.075);flower(.15,-.28,.036,.07);flower(.15,-.58,.036,.055);flower(-.31,-.32,.036,.055);flower(.18,.05,-.26,.09,1);flower(-.22,.06,-.1,.08,1)
   }else{
    // bare tree
    const y=-.2,t=[k.s[2],k.s[3]];for(let i=0;i<5;i++){const a=i*1.26+.3;k.limb([[0,.1,y],[Math.sin(a)*.12,.035,y+Math.cos(a)*.1],[Math.sin(a)*.25,.012,y+Math.cos(a)*.17]],.075,.035,t)}
    k.limb([[0,.02,y],[.03,.14,y],[-.02,.27,y+.02],[.05,.4,y],[.03,.52,y-.02]],.14,.085,t);
    k.limb([[.03,.52,y-.02],[-.06,.62,y],[-.08,.73,y+.03],[-.16,.84,y+.04]],.07,.028,t);k.limb([[.05,.4,y],[.17,.5,y+.03],[.2,.62,y+.02],[.3,.7,y]],.07,.028,t);k.limb([[-.02,.27,y+.02],[-.15,.38,y+.05],[-.26,.42,y+.03],[-.33,.53,y]],.06,.026,t);k.limb([[.03,.52,y-.02],[.08,.66,y-.06],[.05,.78,y-.09],[.1,.87,y-.1]],.055,.024,t);
    for(const [a,b] of [[[-.26,.42,y+.03],[-.38,.4,y+.06]],[[.2,.62,y+.02],[.14,.72,y+.06]],[[-.08,.73,y+.03],[.0,.82,y+.07]],[[.17,.5,y+.03],[.3,.52,y+.08]],[[-.15,.38,y+.05],[-.17,.5,y+.09]]])k.bar(spike,a,b,.032,k.s[4]);
    for(const [x,q,z,h] of [[-.3,.27,y+.03,.14],[.28,.38,y+.07,.13],[.2,.24,y+.03,0]])if(h){k.box(.01,h,.01,x,q+h/2+.03,z,k.s[4]);k.add(drop,.065,.11,.065,x,q,z,k.p,1.5,0,PI/4)}
    k.limb([[.02,.05,y+.04],[.06,.03,-.02],[.08,-.06,.03],[.03,-.2,.032],[.08,-.34,.03]],.055,.028,t);k.limb([[-.06,.04,y+.04],[-.16,.03,-.02],[-.18,-.06,.03],[-.14,-.18,.03]],.045,.025,t)
   }
  }
 ]);

 // ---- depth: relief of a whole wall face; the light strip at the top edge stays free
 const ledge=(k,a,b)=>{for(const [x,w] of [[-.335,.33],[0,.338],[.335,.33]])k.box(w-.008,.1,.08,x,.915,.04,k.stone(a,b))};
 const depth=kind(113,[.5,0,1.12,0,.08],[
  (k,v)=>{
   ledge(k,2,4);k.box(1,.03,.05,0,.85,.025,k.s[0]);k.glow(1,.026,.058,0,.823,.029,k.g,.75);
   for(let i=0;i<3;i++)k.box(.325,.12,.075,-.333+i*.333,.06,.0375,k.stone(1,3));
   if(!v){
    // loose bricks, some are missing
    for(let j=0;j<6;j++)for(let i=0;i<4;i++){if((i*3+j*5)%7===2)continue;const x=-.375+i*.25+(j%2?.06:-.06),w=Math.min(.24,.5-Math.abs(x)+.12)*k.r(1,.86);k.box(w-(Math.abs(x)+w/2>.5?Math.abs(x)*2+w-1:0),.105,k.r(.056,.022),x-Math.sign(x)*Math.max(0,Math.abs(x)+w/2-.5)/2,.178+j*.114,.02,k.stone(0,3))}
   }else{
    both(s=>{k.box(.17,.7,.05,s*.36,.47,.025,k.s[1]);for(let j=0;j<4;j++)k.box(j%2?.15:.18,.16,.066,s*.36,.21+j*.172,.033,k.stone(1,4));k.box(.21,.05,.076,s*.36,.145,.038,k.s[4])});
    k.box(.5,.68,.02,0,.47,.01,k.s[0]);k.glow(.25,.25,.024,0,.48,.018,k.g,.95,0,0,PI/4);k.box(.18,.18,.03,0,.48,.02,k.s[1],0,0,0,PI/4);k.glow(.1,.1,.034,0,.48,.022,k.g,1.1,0,0,PI/4);k.box(.05,.05,.04,0,.48,.024,k.s[0],0,0,0,PI/4);both(s=>k.glow(.024,.16,.024,0,.48+s*.24,.014,k.g,.9));
    both(s=>k.box(.1,.1,.036,s*.17,.2,.018,k.stone(1,3)))
   }
  },
  (k,v)=>{
   k.box(1,.1,.08,0,.915,.04,k.s[3]);k.box(1,.03,.05,0,.85,.025,k.m[0]);k.box(1,.1,.076,0,.05,.038,k.s[2]);k.box(1,.02,.08,0,.11,.04,k.s[4]);
   both(s=>{for(const y of [.915,.055])k.box(.03,.03,.012,s*.44,y,.074,k.m[2])});
   if(!v){
    k.box(.4,.68,.045,-.29,.49,.0225,k.s[1]);k.box(.52,.34,.06,.235,.66,.03,k.s[2]);k.box(.52,.31,.035,.235,.3,.0175,k.s[1]);k.box(.52,.03,.066,.235,.48,.033,k.s[4]);
    // light line with a bend
    k.glow(.035,.27,.02,-.36,.27,.046,k.g,1.2);k.bar(B,[-.36,.4,.046],[-.24,.54,.046],.035,k.g,1.2,.012,.02);k.glow(.2,.035,.02,-.15,.54,.05,k.g,1.2);
    k.glow(.26,.05,.02,.24,.72,.058,k.g,1.2);k.box(.32,.025,.024,.24,.765,.058,k.s[4]);k.box(.32,.025,.024,.24,.675,.058,k.m[0]);for(let i=0;i<4;i++)k.glow(.035,.12-.02*(i%2),.02,.1+i*.075,.29,.032,i%2?k.d:k.g,1);both(s=>k.box(.03,.03,.012,.235+s*.22,.8,.062,k.m[2]))
   }else{
    both(s=>{k.box(.13,.72,.072,s*.42,.48,.036,k.s[2]);k.box(.15,.1,.079,s*.42,.75,.0395,k.s[4]);k.box(.15,.1,.079,s*.42,.17,.0395,k.s[4]);k.glow(.04,.34,.02,s*.42,.46,.067,k.g,1.2)});
    k.box(.68,.7,.02,0,.48,.01,k.s[1]);k.box(.54,.05,.05,0,.56,.025,k.s[3]);both(s=>k.bar(B,[s*.25,.555,.025],[s*.31,.48,.025],.05,k.s[3],0,.02));both(s=>k.box(.05,.34,.05,s*.31,.31,.025,k.s[3]));
    k.box(.52,.36,.012,0,.33,.02,k.m[0]);for(let i=0;i<6;i++)k.box(.035,.33,.03,-.2+i*.08,.32,.026,k.s[2]);k.glow(.46,.03,.02,0,.155,.03,k.d,1);k.glow(.3,.05,.024,0,.7,.018,k.g,1.25);k.box(.38,.025,.034,0,.745,.017,k.s[4]);k.box(.38,.025,.034,0,.655,.017,k.s[3])
   }
  },
  (k,v)=>{
   ledge(k,2,4);k.box(1,.03,.05,0,.85,.025,k.s[0]);
   if(!v){
    // cracked stones, light in the gaps
    k.glow(.98,.7,.006,0,.47,.006,k.d,.75);
    for(const [x,y,w,h,d] of [[-.36,.13,.27,.25,.07],[-.07,.1,.29,.19,.06],[.28,.15,.4,.29,.075],[-.39,.42,.21,.29,.05],[-.11,.36,.31,.27,.04],[.2,.44,.27,.25,.055],[.42,.45,.15,.27,.04],[-.33,.71,.33,.25,.045],[.0,.67,.29,.31,.055],[.32,.71,.35,.24,.045]])k.box(w-.022,h-.022,d,x,y,d/2,k.stone(0,3));
    for(const [x,y,w,h] of [[-.14,.215,.08,.05],[.06,.5,.1,.06],[.34,.31,.06,.05],[-.26,.57,.05,.09],[.42,.6,.09,.04],[-.44,.27,.07,.05],[.16,.8,.06,.05]])k.glow(w,h,.05,x,y,.045,k.pick([k.g,k.p,k.g]),1.15)
   }else{
    // light drips under the ledge
    [4,8,12,6,9,3,5,11,7,14,6,9,5].forEach((n,i)=>{const h=n*.032,x=-.462+i*.077;k.glow(.077,h,.05-.012*(i%2),x,.866-h/2,.03-.006*(i%2),i%3===2?k.d:k.g,i%3===2?.8:1);if(n>8)k.glow(.045,.07,.05,x,.85-h,.036,k.p,1.2)});
    for(let i=0;i<3;i++)k.box(.32,.16,.07,-.333+i*.333,.08,.035,k.stone(1,3));both(s=>k.box(.2,.2,.035,s*.36,.27,.0175,k.stone(0,2)));k.box(.34,.17,.05,.03,.25,.025,k.stone(1,3));k.box(.22,.16,.03,-.2,.42,.015,k.stone(0,2));k.box(.22,.13,.036,.33,.45,.018,k.stone(0,2));
    k.glow(.12,.03,.05,.28,.345,.02,k.g,1.1);k.glow(.05,.05,.05,-.14,.17,.05,k.g,1.1)
   }
  },
  (k,v)=>{
   ledge(k,2,4);k.box(1,.03,.055,0,.85,.0275,k.s[1]);for(let i=0;i<3;i++)k.box(.325,.11,.075,-.333+i*.333,.055,.0375,k.stone(1,3));
   const arch=(x,w,h,y0)=>{
    k.box(w,h*.7,.012,x,y0+h*.35,.006,'#1a1232');k.box(w*.6,h*.2,.012,x,y0+h*.78,.006,'#1a1232');
    both(s=>{k.box(.06,h*.62,.06,x+s*w/2,y0+h*.31,.03,k.s[3]);k.box(.085,.04,.07,x+s*w/2,y0+h*.62,.035,k.s[4]);k.limb([[x+s*w/2,y0+h*.62,.03],[x+s*w*.4,y0+h*.8,.03],[x,y0+h,.03]],.055,.055,k.s[4],0,B)});
    k.add(drop,w*.3,h*.52,.03,x,y0+h*.42,.03,k.g,1.2);k.add(drop,w*.16,h*.34,.045,x,y0+h*.42,.03,k.p,1.5);k.glow(w*.5,.02,.026,x,y0+h*.42,.02,k.g,1.1)
   };
   if(!v){
    both(s=>{for(let j=0;j<4;j++)k.box(j%2?.13:.16,.165,.05+.012*(j%2),s*.42,.2+j*.176,.028,k.stone(0,3))});arch(0,.42,.66,.11);both(s=>k.box(.13,.1,.03,s*.22,.77,.015,k.stone(0,2)))
   }else{
    both(s=>arch(s*.235,.27,.6,.11));k.box(.08,.72,.07,0,.47,.035,k.s[2]);both(s=>k.box(.06,.72,.07,s*.465,.47,.035,k.s[2]));for(const x of [0,.235,-.235])k.add(drop,.06,.08,.03,x,.79,.03,k.g,.9)
   }
  }
 ]);
 return {gate,pillar,rock,lantern,banner,crystal,plant,depth}
})();
// The calm style for the bright arenas: round friendly things from small pixels, coloured by the arena. Same sizes and places as the models above.
const decorCalm=(()=>{
 const U=.055,mix=(a,b,k)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),k).getHexString();
 // leaf and flower are the one accent of an arena, everything else comes from its own colours
 const accents={park:['#7cc45f','#ffd24d'],sweets:['#86d3b4','#ff9fc0'],reef:['#5cc2a2','#ff9a80'],terrace:['#6f9a72','#ffd9b8'],garden:['#6fb35c','#fff0a8'],rooftop:['#568c9c','#ffc978'],porcelain:['#a8b8a4','#f0c987']};
 const look=th=>{
  const main=th.walls[0],[leaf,flower]=accents[th.id]||[mix('#7cc45f',main,.3),th.top],night=th.id==='rooftop';
  const light=mix(th.tops[0],night?'#aab4e0':'#ffffff',night?.75:.45);
  return{main,second:th.caps[1]||th.caps[0],cap:th.caps[0],light,shade:mix(light,main,.3),deep:mix(main,th.floor,.45),leaf,flower,leafLight:mix(leaf,'#fff4b0',.2),leafDark:mix(leaf,th.floor,.2),petal:mix(flower,'#ffffff',.55),lamp:'#ffbe5c'}
 };
 function kit(th){
  const k={...look(th),cells:new Map(),parts:[],
   // pixel at a whole place, later ones replace earlier ones
   dot:(x,y,z,c,shine=0)=>k.cells.set(x+','+y+','+z,[x,y,z,c,shine]),
   slab(x0,x1,y0,y1,z0,z1,c,round=0,shine=0){for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)if(!round||(x>x0&&x<x1)||(z>z0&&z<z1))k.dot(x,y,z,c,shine)},
   round(cx,cy,cz,rx,ry,rz,f,low=-1e9){for(let x=Math.ceil(cx-rx);x<=cx+rx;x++)for(let y=Math.ceil(cy-ry);y<=cy+ry;y++)for(let z=Math.ceil(cz-rz);z<=cz+rz;z++)
    if(y>=low&&((x-cx)/(rx+.3))**2+((y-cy)/(ry+.3))**2+((z-cz)/(rz+.3))**2<=1)k.dot(x,y,z,...[].concat(f(x-cx,y-cy,z-cz)))},
   // leaves in three even layers, light from above
   leaves:r=>(x,y)=>y>r*.45?k.leafLight:y<-r*.45?k.leafDark:k.leaf,
   flowerAt(x,y,z){for(const [a,b] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])k.dot(x+a,y,z+b,a||b?k.flower:k.petal)},
   box:(w,h,d,x,y,z,c,shine=0)=>k.parts.push([geo,w,h,d,x,y,z,c,shine]),
   done(u=U,dx=0,dz=0){
    if(k.cells.size)k.parts.push([voxels([...k.cells.values()],u),1,1,1,dx,u/2,dz,null]);
    const g=bake(k.parts),{normal:n,color:c,emit:e}=g.attributes;for(const p of k.parts)if(p[0]!==geo)p[0].dispose();
    for(let i=0;i<c.count;i++){
     const y=n.getY(i),f=e.getX(i)>.3?.62:y>.5?1.06:y<-.5?.72:Math.abs(n.getX(i))>.5?.86:.95;
     c.setXYZ(i,Math.min(1,c.getX(i)*f),Math.min(1,c.getY(i)*f),Math.min(1,c.getZ(i)*f))
    }
    return g
   }};
  return k
 }
 const both=f=>{for(const s of [-1,1])f(s)};
 return{
  // soft arch in two colours, a few leaves and flowers on the shoulders
  gate(th){
   const k=kit(th),u=.06;
   for(let x=-15;x<=15;x++)for(let y=0;y<41;y++){
    const a=Math.abs(x),h=y+.5-26,r=h>0?Math.hypot(a,h):a; // the round part starts at 1.56
    const leg=y<19&&a>=7&&a<=8,post=y>=18&&h<=0&&a>=8&&a<=12,bow=h>0&&r>=7.6&&r<=12.5;
    if(!leg&&!post&&!bow)continue;
    const part=h>0?Math.floor(Math.atan2(h,a)/Math.PI*10):-1,edge=bow?r>11.5||r<8.6:0,foot=y>=18&&y<20;
    for(let z=leg?-2:-3;z<=(leg?2:3);z++){
     if(!leg&&Math.abs(z)===3&&edge)continue; // rounded rim
     k.dot(x,y,z,leg||foot?k.shade:part%2===0?k.cap:k.light)
    }
   }
   both(s=>{for(const [x,y] of [[12,30],[10,34]])k.round(s*x,y,0,2,1.6,3,k.leaves(1.6));k.flowerAt(s*10,36,0);for(const z of [-3,3])for(const [x,y] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])k.dot(s*12+x,31+y,z+Math.sign(z),x||y?k.flower:k.petal)});
   return k.done(u)
  },
  // round tree in a pot
  pillar(th){
   const k=kit(th);
   k.slab(-3,3,0,2,-3,3,k.light,1);k.slab(-4,4,3,4,-4,4,k.cap,1);k.slab(-3,3,4,4,-3,3,k.deep,1);k.slab(0,0,5,7,0,0,k.shade);k.slab(-1,1,5,5,0,0,k.leafDark);
   k.round(0,12,0,5,5,5,k.leaves(5));
   for(const [x,z] of [[0,5],[5,0],[0,-5],[-5,0]]){const s=Math.sign(x),t=Math.sign(z);k.dot(x+s,12,z+t,k.petal);for(const i of [-1,1]){k.dot(x+s,12+i,z+t,k.flower);k.dot(x+s+(z?i:0),12,z+t+(x?i:0),k.flower)}}
   k.flowerAt(0,18,0);return k.done(.052)
  },
  // smooth pebbles, or three stones on top of each other
  rock(th,v){
   const k=kit(th),a=mix(k.light,k.main,.18),b=mix(k.light,k.deep,.28),stone=c=>(x,y)=>y>0?mix(c,'#ffffff',.2):c;
   if(v){k.round(0,1,0,6,2,5,stone(b),0);k.round(0,5,0,4,1.4,4,stone(a));k.round(0,8,0,2.6,1,2.6,stone(k.cap))}
   else{k.round(0,1,-1,5,3,4,stone(a),0);k.round(-5,0,3,2.4,2,2.4,stone(b),0);k.round(5,0,3,2.4,2,2.4,stone(k.cap),0)}
   return k.done()
  },
  // small lamp post with a warm round light
  lantern(th){
   const k=kit(th),post=mix(k.deep,k.light,.12);
   k.slab(-2,2,0,1,-2,2,k.light,1);k.slab(-1,1,2,2,-1,1,post,1);k.slab(0,0,3,10,0,0,post);k.slab(-1,1,10,10,-1,1,post,1);
   k.round(0,13,0,2.4,2.4,2.4,(x,y)=>[y>1?'#ffdc94':k.lamp,1.25]);k.slab(-1,1,16,16,-1,1,post,1);k.dot(0,17,0,post);return k.done()
  },
  // little flag with a round end and one flower
  banner(th){
   const k=kit(th),u=.048,cut=[8,10,11,11,11,11,11,10,8],sign=['..f..','.fff.','ffpff','.fff.','..f..'];
   k.box(.48,.035,.04,0,.012,.04,k.light);both(s=>k.box(.045,.055,.055,s*.25,.012,.04,k.flower));
   cut.forEach((n,i)=>{const x=(i-4)*u,rim=i===0||i===8;k.box(u,(n-1)*u,.02,x,-(n-1)*u/2,.03,rim?k.cap:k.light,.1);k.box(u,u,.02,x,-(n-.5)*u,.03,k.cap,.1)});
   sign.forEach((row,j)=>[...row].forEach((c,i)=>{if(c!=='.')k.box(u,u,.012,(i-2)*u,-(j+2.5)*u,.042,c==='p'?k.petal:k.flower,.15)}));
   return k.done()
  },
  // low round bush full of flowers
  crystal(th){
   const k=kit(th);k.round(0,1,0,5,4,5,k.leaves(4),0);
   k.flowerAt(0,6,0);for(const [x,z] of [[3,3],[-3,3],[3,-3],[-3,-3]]){k.dot(x,4,z,k.flower);k.dot(x,5,z,k.petal)}for(const [x,z] of [[0,5],[5,0],[0,-5],[-5,0]])k.dot(x*1.2,2,z*1.2,k.flower);
   return k.done()
  },
  // flower box on the edge of a wall
  plant(th,v){
   const k=kit(th);
   k.slab(-8,8,0,2,-2,2,k.light,1);k.slab(-8,8,3,3,-2,2,k.cap,1);
   for(const x of v?[-5,0,5]:[-6,-3,0,3,6]){const r=v?2.4:1.6;k.round(x,v?5:4.6,0,r,r,2,k.leaves(r));const top=v?8:7,c=x%2?k.petal:k.flower;k.dot(x,top,0,c===k.petal?k.flower:k.petal);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])k.dot(x+a,top,b,c)}
   return k.done(U,0,-.2)
  },
  // wall depth: a soft frame, or a round window in it
  depth(th,v){
   const k=kit(th),b=k.box;
   if(!v){b(.86,.06,.04,0,.89,.02,k.light);b(.86,.06,.04,0,.09,.02,k.light);both(s=>b(.06,.76,.04,s*.4,.49,.02,k.light));both(s=>b(.05,.05,.04,s*.345,.835,.02,k.light));both(s=>b(.05,.05,.04,s*.345,.145,.02,k.light))}
   else{const u=.06;for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++){const r=Math.hypot(x,y);if(r<4.5)b(u,u,r>3.2?.05:.02,x*u,.48+y*u,r>3.2?.025:.01,r>3.2?k.light:y>0?k.cap:k.main)}}
   return k.done()
  }
 }
})();
