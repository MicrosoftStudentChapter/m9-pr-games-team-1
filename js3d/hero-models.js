// The detailed runners in fine pixels: every part is built from small cubes on one grid, like the guardians. Used when 'Detailed characters' is on.
// heroGear(type,cute) gives one geometry for each moving part and the pixel picture (map) they share. The joints are the same as in js3d/heroes.js.
const heroGear=(()=>{
 const {abs,floor,min,max,round,hypot,atan2,PI}=Math,u=.025,both=[-1,1];
 const X=64,Y=84,Z=64,OX=32,OY=24,OZ=32,space=new Uint16Array(X*Y*Z),at=(x,y,z)=>x+OX+(y+OY)*X+(z+OZ)*X*Y;
 // ---- colours. tone(c,-3..3) = darker or lighter shade of the same colour
 const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),hex=a=>'#'+a.map(v=>round(max(0,min(255,v))).toString(16).padStart(2,'0')).join('');
 const made={},mixed=(a,b,k)=>made[a+b+k]||=hex(rgb(a).map((v,i)=>v+(rgb(b)[i]-v)*k));
 const tone=(c,k)=>!k?c:k<0?mixed(c,'#1c0c34',min(.8,-k*.15)):mixed(c,'#fff6dc',min(.8,k*.17));
 let calm=false; // the cute ones have softer edges between the pixels
 const looks=[null],names=new Map(),look=c=>{
  const [k,e,thin]=typeof c==='string'?[c,.1]:c,key=k+e+(thin||'');let i=names.get(key);
  if(!i){names.set(key,i=looks.length);looks.push([...rgb(k),e,thin])}return i
 };
 // locks of fur: 0 plain, -1 the dark edge of a lock, 1 its lit tip
 const locks=(a,b,w=5,h=5)=>{const row=floor(b/h),v=b-row*h,q=((a+(row&1)*(w>>1))%w+w)%w,k=min(q,w-1-q);return v===2-min(2,k)?-1:v===3-min(2,k)?1:0};
 const dither=(x,y,z)=>(x+y+z)&1;

 // ---- one moving part. All cells of it are painted first, then its outside becomes faces
 function part(){
  const lo=[99,99,99],hi=[-99,-99,-99];
  const p={
   get:(x,y,z)=>space[at(x,y,z)],
   set(x,y,z,c){
    if(!c)return;if(x<lo[0])lo[0]=x;if(y<lo[1])lo[1]=y;if(z<lo[2])lo[2]=z;if(x>hi[0])hi[0]=x;if(y>hi[1])hi[1]=y;if(z>hi[2])hi[2]=z;
    space[at(x,y,z)]=look(c)
   },
   // f(x,y,z,|x|) gives a colour, [colour,glow,no outline] or nothing. A plain colour fills the box
   box(x0,x1,y0,y1,z0,z1,f){for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)p.set(x,y,z,typeof f==='function'?f(x,y,z,abs(x)):f)},
   pair(x0,x1,y0,y1,z0,z1,f){for(const s of both)p.box(s>0?x0:-x1,s>0?x1:-x0,y0,y1,z0,z1,f)},
   // a round shape. The sizes are set between two cells, so no single cell sticks out at the ends
   ball(cx,cy,cz,rx,ry,rz,f,n=2){[rx,ry,rz]=[rx,ry,rz].map(v=>floor(v)+.6);p.box(round(cx-rx),round(cx+rx),round(cy-ry),round(cy+ry),round(cz-rz),round(cz+rz),(x,y,z,w)=>abs((x-cx)/rx)**n+abs((y-cy)/ry)**n+abs((z-cz)/rz)**n>1?null:typeof f==='function'?f(x,y,z,w):f)},
   // a body in slices from the top: [half width, back, front]. n = how square the slices are
   slices(top,rows,f,n=2.6,cx=0){
    rows.forEach(([w,b,e],i)=>{
     const y=top-i,c=(b+e)/2,d=(e-b)/2+.45;
     for(let x=-Math.ceil(w);x<=Math.ceil(w);x++)for(let z=b;z<=e;z++)if((abs(x)/(w+.45))**n+(abs(z-c)/d)**n<=1)p.set(x+cx,y,z,typeof f==='function'?f(x,y,z,abs(x)):f)
    })
   },
   // Draws a picture on what is already there, seen from one side. rows from the top, '.' = leave it. lift = cells that stand out
   draw(side,rows,ink,a0,top,lift=0){
    rows.forEach((row,j)=>[...row].forEach((ch,i)=>{
     const c=ink[ch];if(!c)return;const a=a0+i,b=top-j;
     const go=(from,to,step,q)=>{for(let k=from;k!==to;k+=step){const v=q(k);if(p.get(...v)){p.set(...v,c);for(let l=1;l<=lift;l++)p.set(...q(k-step*l),c);return}}};
     if(side==='front')go(hi[2],lo[2]-1,-1,k=>[a,b,k]);
     else if(side==='back')go(lo[2],hi[2]+1,1,k=>[-a,b,k]);
     else if(side==='top')go(hi[1],lo[1]-1,-1,k=>[a,k,-b]);
     else if(side==='right')go(hi[0],lo[0]-1,-1,k=>[k,b,-a]);
     else go(lo[0],hi[0]+1,1,k=>[k,b,a])
    }))
   },
   line(points,c,r=0){
    for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=max(...a.map((v,k)=>abs(b[k]-v)))||1;for(let j=0;j<=n;j++){const [x,y,z]=a.map((v,k)=>round(v+(b[k]-v)*j/n));p.box(x-r,x,y,y+r,z,z,typeof c==='function'?c(j,i):c)}}
   },
   // => faces with their little pictures. Neighbours are joined whatever their colour is, so there are few triangles
   done(sheet){
    const pos=[],nor=[],grow=[],ix=[],rim=[],S=[1,X,X*Y],O=[OX,OY,OZ],start=[0,1,2].map(k=>lo[k]+O[k]),size=[0,1,2].map(k=>hi[k]-lo[k]+1),origin=start[0]+start[1]*S[1]+start[2]*S[2];
    const uvAt=[];
    for(let a=0;a<3;a++)for(const d of [1,-1]){
     const s=(a+1)%3,t=(a+2)%3,A=size[s],B=size[t],n=[0,0,0];n[a]=d;const state=new Uint8Array(A*B);
     for(let l=0;l<size[a];l++){
      let some=false;const base=origin+l*S[a];
      for(let j=0;j<B;j++)for(let i=0;i<A;i++){const o=base+i*S[s]+j*S[t],k=space[o];state[i+j*A]=!k?0:space[o+d*S[a]]?2:(some=true,1)}
      if(!some)continue;
      const done=new Uint8Array(A*B);
      for(let j=0;j<B;j++)for(let i=0;i<A;i++){
       if(state[i+j*A]!==1||done[i+j*A])continue;
       // a face may run on under covered cells, nobody sees that part
       let w=1,h=1;for(let x=1;i+x<A&&state[i+x+j*A];x++)if(state[i+x+j*A]===1&&!done[i+x+j*A])w=x+1;
       taller:for(let y=1;j+y<B;y++){let seen=false;for(let x=0;x<w;x++){const q=i+x+(j+y)*A;if(!state[q])break taller;seen||=state[q]===1&&!done[q]}if(seen)h=y+1}
       const pic=new Uint8Array(w*h*4);
       for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        done[i+x+(j+y)*A]=1;
        const o=base+(i+x)*S[s]+(j+y)*S[t],q=o+d*S[a],[r,g,b,e]=looks[space[o]];
        // shade beside a step, a lit upper edge, a dark lower edge
        let k=1-(calm?.055:.1)*min(3,(space[q+S[s]]?1:0)+(space[q-S[s]]?1:0)+(space[q+S[t]]?1:0)+(space[q-S[t]]?1:0));
        if(a!==1)k*=!space[o+X]?calm?1.04:1.1:!space[o-X]?calm?.94:.86:1;
        const m=(x+y*w)*4;pic[m]=min(255,r*k);pic[m+1]=min(255,g*k);pic[m+2]=min(255,b*k);pic[m+3]=min(255,e*127)
       }
       const q=pos.length/3;d>0?ix.push(q,q+1,q+2,q,q+2,q+3):ix.push(q,q+2,q+1,q,q+3,q+2);
       // the same face again, inside out: the shader blows these up a little, so only a thin outline shows round the runner
       if(!looks[space[base+i*S[s]+j*S[t]]][4])d>0?rim.push(q+4,q+6,q+5,q+4,q+7,q+6):rim.push(q+4,q+5,q+6,q+4,q+6,q+7);
       for(const out of [0,1])for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
        const v=[0,0,0];v[a]=l+(d>0?1:0);v[s]=i+x*w;v[t]=j+y*h;
        pos.push(...v.map((k,r)=>(k+lo[r]-.5)*u));nor.push(...n);
        const e=[0,0,0];if(out){e[a]=d;e[s]=x*2-1;e[t]=y*2-1}grow.push(...e)
       }
       sheet.push({w,h,pic,uv:uvAt,n:uvAt.length});uvAt.push(null)
      }
     }
    }
    for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)space.fill(0,at(lo[0],y,z),at(hi[0],y,z)+1);
    const g=new THREE.BufferGeometry(),add=(k,v,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(v,n));
    add('position',pos,3);add('normal',nor,3);add('grow',grow,3);add('emit',new Float32Array(pos.length/3),1);
    g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(pos.length).fill(255),3,true));g.setIndex(ix.concat(rim));
    g.userData.uv=uvAt;return g
   }
  };
  return p
 }
 // packs all little pictures of one runner into one, with a border of one pixel so nothing bleeds in
 function pack(sheet,parts){
  const W=256;let x=2,y=0,row=2;const list=[...sheet].sort((a,b)=>b.h-a.h||b.w-a.w);
  for(const q of list){if(x+q.w+2>W){x=0;y+=row;row=0}q.x=x+1;q.y=y+1;x+=q.w+2;row=max(row,q.h+2)}
  const H=2**Math.ceil(Math.log2(y+row)),data=new Uint8Array(W*H*4);data.fill(255,0,3); // pixel 0 is white, for the simple models
  for(const q of list){
   for(let j=-1;j<=q.h;j++)for(let i=-1;i<=q.w;i++){const a=(max(0,min(q.w-1,i))+max(0,min(q.h-1,j))*q.w)*4,b=(q.x+i+(q.y+j)*W)*4;for(let k=0;k<4;k++)data[b+k]=q.pic[a+k]}
   q.uv[q.n]=[q.x,q.y,q.x+q.w,q.y,q.x+q.w,q.y+q.h,q.x,q.y+q.h].map((v,i)=>v/(i&1?H:W));q.uv[q.n].push(...q.uv[q.n])
  }
  for(const g of parts){g.setAttribute('uv',new THREE.Float32BufferAttribute(g.userData.uv.flat(),2));delete g.userData.uv}
  const t=new THREE.DataTexture(data,W,H);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=t.minFilter=THREE.NearestFilter;t.needsUpdate=true;return t
 }
 const mirror=rows=>rows.map(r=>[...r.slice(1)].reverse().join('')+r);
 // ---- faces. Pictures are drawn as the right half, the first letter is the middle of the face
 const half=(p,side,rows,ink,top,lift)=>{const w=max(...rows.map(r=>r.length));p.draw(side,mirror(rows.map(r=>r.padEnd(w,'.'))),ink,1-w,top,lift)};
 // An eye, 5 wide: a dark lid all round, a big pupil with a light, the iris shines below. o.slant = drawn up at the sides
 function eyes(p,x,top,o){
  const ink={K:[o.lid,.02],I:[o.iris,.3],L:[o.low,.45],P:['#120b1c',0],w:['#ffffff',.9],s:[mixed(o.low,'#ffffff',.6),.6],W:['#ffffff',.35]};
  const rows=o.rows||['.KKK.','KwPPK','KPPPK','KIPIK','KLILK'];
  for(const s of both){p.draw('front',rows,ink,s*x-2,top);if(o.slant){p.draw('front',['K'],ink,s*(x-3),top-1)}}
 }
 const whisk=(p,x,y,z,c)=>{for(const s of both)for(const dy of [1,-1])for(let i=0;i<4;i++)p.set(s*(x+i),y+dy,z,[c,.3,true])};

 const heads={
  // tabby cat
  1(p,a){
   const fur=(x,y,z,w)=>{
    const back=z<3,top=y>36;
    if(w<2-(y<30)&&(back||top))return tone(a.dark,z<-6&&y%4===0?-1:0);
    if(back&&y>27&&(w===4||w===5)&&(top||(y+30)%7||1))return tone(a.dark,dither(x,y,z)&&w===5?1:0);
    if(w>7&&back&&(y===33||y===32&&z<0||y===29||y===28&&z<0))return a.dark;
    if(y<28&&z>-3)return tone(a.pale,dither(x,y,z)?-1:0);
    const k=locks(x+z,y);return tone(a.fur,k<0?-1:y>35?1:k>0?1:y<30&&dither(x,y,z)?-1:0)
   };
   p.slices(39,[[4,-4,2],[6,-6,4],[7,-7,5],[8,-8,6],[8,-8,6],[9,-8,7],[9,-8,7],[9,-8,7],[10,-8,7],[10,-7,7],[10,-7,7],[9,-6,7],[7,-5,6],[5,-4,4]],fur);
   for(const s of both){p.box(s>0?10:-11,s>0?11:-10,28,30,-1,3,(x,y,z,w)=>w===11&&(y!==29||z>1)?null:tone(a.fur,y===28?-1:0));p.set(s*10,27,2,a.pale);p.set(s*10,27,1,a.pale)}
   p.slices(31,[[2,4,8],[4,4,9],[4,4,10],[4,4,10],[3,4,9]],(x,y,z,w)=>y===31?tone(a.fur,1):tone(a.pale,y===27?-1:z>8&&w>2?1:0),3);
   half(p,'front',['D..DD','D..D','','....pp'],{D:a.dark,p:[a.pale,.2]},38);
   eyes(p,5,36,{iris:'#36c96c',low:'#9af7a8',lid:'#6b2408'});
   half(p,'front',['NN','n','M','.MM'],{N:[a.nose,.3],n:[tone(a.nose,-2),.2],M:'#a5522e'},30);
   whisk(p,10,28,5,'#fff4e6')
  },
  // beagle
  2(p,a){
   const fur=(x,y,z,w)=>{
    if(w<2+(z<-5&&y<33)+(z<-5&&y<30)||y<28)return tone(a.pale,locks(x,y+z)<0?-1:y<27?-1:0);
    if(z<0&&y>29&&w<8)return tone(a.dark,locks(x+z,y+z)>0?1:0); // dark saddle on the back of the head
    const k=locks(x+z,y);return tone(a.fur,k<0?-1:y>36||k>0?1:0)
   };
   p.slices(39,[[4,-4,2],[7,-7,4],[8,-8,5],[8,-8,6],[9,-8,6],[9,-8,7],[9,-8,7],[9,-8,7],[9,-8,7],[9,-7,7],[8,-7,7],[8,-6,7],[7,-5,6],[5,-4,4]],fur);
   p.slices(32,[[2,5,9],[3,5,11],[4,5,12],[5,5,13],[5,5,13],[4,5,12],[3,5,10]],(x,y,z,w)=>tone(a.pale,y<28?-1:z>10&&y===29&&w>3?1:0),3);
   half(p,'front',['....tttt','....ttt'],{t:tone(a.fur,3)},38);
   eyes(p,5,36,{iris:'#a85f24',low:'#e8a75a',lid:'#33140a'});
   half(p,'front',['NNN','NNN','.N'].map((r,i)=>i<2?r:'N'),{N:['#1d1420',.02]},32,1);p.draw('front',['hh'],{h:['#8f86a4',.3]},-2,32);
   half(p,'front',['M','M','.MMM'],{M:'#8a5640'},29);half(p,'front',['...f','....f'],{f:'#b98a68'},30);
   p.box(-1,1,24,26,11,11,(x,y)=>x||y===24?['#ff7a96',.3]:['#d64a6e',.2]);p.box(-1,1,26,26,12,12,['#ff7a96',.3])
  },
  // panda: wide cheeks, black patches
  3(p,a){
   const fur=(x,y,z,w)=>{const k=locks(x+z,y+(z<0?z:0));return tone(a.fur,y<27?-2:k<0?-1:y<29&&dither(x,y,z)?-1:0)};
   p.slices(40,[[5,-4,2],[7,-7,4],[9,-8,5],[9,-9,6],[10,-9,7],[10,-9,7],[10,-9,7],[11,-9,7],[11,-9,7],[11,-8,7],[11,-8,7],[10,-7,7],[8,-6,6],[6,-4,4]],fur,2.5);
   half(p,'front',['...DDD','..DDDDDD','..DDDDDDD','..DDDDDDD','..DDDDDDDD','..DDDDDDDD','...DDDDDDD','....DDDDDD','.....DDDD'],{D:a.dark},37);
   half(p,'front',['...ddd'],{d:tone(a.dark,2)},37);
   eyes(p,5,36,{iris:'#8a5cf0',low:'#d2b8ff',lid:a.dark,rows:['.III.','IwPPI','IPPPI','IPLPI','ILsLI','.III.']});
   p.slices(31,[[3,5,9],[4,5,10],[4,5,10],[3,5,9]],(x,y,z,w)=>tone('#ffffff',y===28?-1:0),3);
   half(p,'front',['NN','N','M','.MM'],{N:['#1c1628',.02],M:'#5a4f78'},31);p.draw('front',['h'],{h:['#8d84a8',.3]},-1,31);
   half(p,'front',['.......BB','.......B'],{B:['#ffa9c4',.2]},29);
   // grey fur in the neck, a dark tuft on top
   half(p,'back',['ggg','gggg','ggg','gg'],{g:'#cfc8e4'},31);half(p,'top',['d','dd','d'],{d:'#cfc8e4'},2)
  },
  // lion: a big mane in three layers, golden face
  4(p,a){
   const tooth=(t,n)=>abs(((t/(2*PI)*n)%1+1)%1-.5)*2;
   const ring=(z0,z1,r,deep,n,colour,turn)=>p.box(-19,19,15,49,z0,z1,(x,y,z)=>{
    const Y=y-32,d=hypot(x,Y*(Y<0?.86:1.02)),t=atan2(x,Y)+turn,k=tooth(t,n),R=r+deep*(floor(k*3)/2-.5)-(z===z0||z===z1?1:0);
    if(d>R||y<18)return null;const e=R-d;
    return tone(colour,e<1.2?1:k<.24?-2:e>4&&dither(x,y,z)?-1:floor(d+k*2)%4===0?-1:0)
   });
   ring(-7,-3,13.6,3,15,'#6d2f14',0);ring(-3,1,13,3,17,'#8f431a',.2);ring(1,4,11,2.4,15,'#b9621f',0);
   // the back of the mane: rows of locks that hang over each other
   for(const [z,r,y0] of [[-8,12,0],[-9,11,0],[-10,9.4,1],[-11,7,2]])p.box(-13,13,16,46,z,z,(x,y)=>{
    const Y=y-32-y0,d=hypot(x,Y*(Y<0?.8:1.05)),k=locks(x,y+(abs(x)>>2),7,6);if(d>r+(abs(x)%3===0?.6:-.4))return null;
    return k>0?'#8e4a22':tone('#5e2a13',k<0?-3:Y>5?1:dither(x,y,0)&&Y<-6?-1:0)
   });
   // a crest of lighter fur from the forehead to the neck
   half(p,'top',['c','cc','cc','c','cc','cc','c','cc','c','c'],{c:'#c9702a'},-4);half(p,'back',['c','cc','c','cc','cc','c','cc','c','c'],{c:'#a65420'},44);
   const fur=(x,y,z,w)=>{const k=locks(x,y);return y<27?tone(a.pale,-1):w<2&&y>31?tone(a.fur,2):tone(a.fur,w>6?-1:k<0?-1:y>35?1:0)};
   p.slices(38,[[5,-2,5],[7,-2,7],[7,-2,7],[8,-2,8],[8,-2,8],[8,-2,8],[8,-2,8],[8,-2,8],[8,-2,8],[7,-2,8],[7,-2,8],[6,-2,7],[4,-2,6]],fur,3);
   p.slices(33,[[2,6,9],[2,6,10],[4,6,11],[5,6,12],[5,6,12],[5,6,11],[3,6,10],[2,6,9]],(x,y,z,w)=>y>31?tone(a.fur,w<2?2:0):y<28?tone('#ffffff',-1):tone(a.pale,w>3&&y===30?1:0),3);
   half(p,'front',['....ppp','....pp'],{p:[a.pale,.15]},38);
   eyes(p,5,36,{iris:'#e08a14',low:'#ffd75a',lid:'#4a1f0c'});
   half(p,'front',['NNN','NN','N'],{N:['#64261c',.02]},32);p.draw('front',['h'],{h:['#c98a78',.3]},-1,32);
   half(p,'front',['M','M','.MMM'],{M:'#8a4a2c'},30);half(p,'front',['...f','....','...f'],{f:'#b57a3c'},31);
   p.box(-1,1,24,25,8,9,(x,y)=>y===24&&x?null:tone(a.pale,y===24?-1:0));whisk(p,8,28,7,'#fff6dc')
  },
  // wolf: white ruff, dark saddle over the head, long snout
  5(p,a){
   const fur=(x,y,z,w)=>{
    const k=locks(x+z,y+(z<0?z>>1:0));
    if((z<3||y>37)&&w<6-(y<32?(32-y)*.7:0)-(z>0?2:0))return k>0?mixed(a.dark,a.fur,.4):tone(a.dark,k<0?-1:0);
    if(y<28)return tone(a.pale,k<0?-1:0);
    return tone(a.fur,k<0?-2:k>0?1:y>35?1:0)
   };
   p.slices(39,[[4,-5,2],[6,-7,4],[7,-8,5],[8,-8,5],[8,-8,6],[9,-8,6],[9,-8,6],[9,-8,7],[9,-8,7],[9,-8,7],[8,-7,7],[8,-6,7],[7,-5,6],[5,-4,4]],fur);
   // the ruff stands out in steps, with grey tips
   for(const s of both)[[33,10,2],[32,11,2],[31,11,4],[30,13,3],[29,12,5],[28,13,4],[27,11,5],[26,12,3],[25,10,4]].forEach(([y,w,d])=>{for(let x=8-(y<28?2:0);x<=w;x++)for(let z=-d;z<=(x>10?1:3);z++)if(x<w-1||z<=1)p.set(s*x,y,z,x===w?tone(a.fur,1):tone(a.pale,locks(x+z,y,4,4)<0?-1:0))});
   p.slices(33,[[1,5,8],[2,5,10],[3,5,12],[4,5,13],[4,5,13],[3,5,12],[2,5,10]],(x,y,z,w)=>y>31||w<2&&y>30?tone(a.fur,y>32?0:1):tone(a.pale,y<28?-1:0),3);
   half(p,'front',['','','','.........','WW......','WWW......','.WW....W','......WWW','.....WWWW','....WWWWW','....WWWW'],{W:a.pale},39);
   half(p,'front',['....pp','...ppp'],{p:tone(a.pale,-1)},38);
   eyes(p,5,36,{iris:'#f0a01c',low:'#ffe07a',lid:'#1c2233',slant:true,rows:['.KKK.','KwPIK','KPPIK','KILLK','.KKK.']});
   half(p,'front',['NN','NN','N'],{N:['#171522',.02]},32,1);p.draw('front',['h'],{h:['#8b93ad',.3]},-1,32);
   half(p,'front',['M','M..M','.MM'],{M:'#4b526c'},29);p.set(3,27,11,['#ffffff',.3]);p.set(-3,27,11,['#ffffff',.3])
  }
 };

 // ---- ears, their origin is where they join the head
 function ears(p,type,a,s){
  if(type===1)[4,4,4,3,3,2,2,1,1,0].forEach((w,y)=>{for(let x=-w;x<=w;x++)for(let z=-1;z<=1;z++){
   const in_=abs(x)<w&&y<7&&y>0;if(z===1&&in_)continue;p.set(x+s*(y>>2),y,z,y>6?tone(a.dark,y>8?1:0):z===0&&in_?[tone(a.nose,y>4?-1:y<2?1:0),.25]:z<0?tone(a.fur,abs(x)<2&&y%3===0?-1:0):tone(a.fur,abs(x)===w?1:0))}});
  if(type===2)p.box(-2,2,-12,2,-4,4,(x,y,z)=>{
   const w=y>1?1:y>0?2:y>-3?3:y>-9?4:y>-11?3:2,o=x*s;if(abs(z)>w||o<-(y>-2?1:0)||o>1+(y<-1&&y>-10&&abs(z)<w?1:0))return null;
   const k=locks(z,y,5,4);return tone(a.dark,k<0?-1:k>0?1:y>0?1:0)
  });
  if(type===3)p.box(-5,5,-2,7,-1,1,(x,y,z)=>{const d=hypot(x,y-2);if(d>4.8||z>0&&d<2.9)return null;return d<2.9&&!z?tone(a.dark,3):tone(a.dark,d>4?1:z<0&&(x+y)%4===0?1:0)});
  if(type===4)p.box(-4,4,-1,6,-1,1,(x,y,z)=>{const d=hypot(x,y-2);if(d>3.8||z>0&&d<2.3)return null;return d<2.3&&!z?['#f2c48a',.15]:z<0?d<2.4?'#4a2010':tone(a.fur,-1):tone(a.fur,y>3?1:0)});
  if(type===5)[4,4,4,4,3,3,2,2,1,1,0].forEach((w,y)=>{for(let x=-w;x<=w;x++)for(let z=-1;z<=1;z++){
   const in_=abs(x)<w&&y<8&&y>0;if(z===1&&in_)continue;p.set(x+s*(y>>3),y,z,y>7?tone(a.dark,-1):z===0&&in_?tone(a.pale,abs(x)===w-1||y>5?-2:0):z<0?tone(a.dark,abs(x)<2&&y%3===0?1:0):tone(a.fur,abs(x)===w?1:0))}})
 }
 // ---- tails, each piece hangs on the one before
 function tails(type,a){
  const tube=(y0,y1,r,f)=>p=>p.box(-6,6,y0,y1,-6,6,(x,y,z)=>{const q=typeof r==='function'?r(y):r;return hypot(x,z)>q?null:f(x,y,z)});
  const swell=(...v)=>y=>v[max(0,min(v.length-1,y+1))],bush=(c,low)=>(x,y,z)=>{const k=locks(x+z,-y,5,4);return tone(c,k<0?-2:k>0?1:low&&dither(x,y,z)?-1:0)};
  if(type===1)return [0,1,2].map(i=>tube(-1,i>1?10:8,y=>i>1&&y>8?1.5:2.3,(x,y,z)=>i>1&&y>6||((y+1+i*8)%5+5)%5<2?tone(a.dark,dither(x,y,z)?1:0):tone(a.fur,x+z>1?1:dither(x,y,z)&&x<0?-1:0)));
  if(type===2)return [tube(-1,7,y=>2+y*.09,bush(a.fur)),tube(-1,10,swell(2.6,3,3.4,3.4,3.4,3.2,3,2.6,2.2,1.5,1),(x,y,z)=>y>2+((x*3+z)&1)?tone(a.pale,locks(x+z,-y,4,4)<0?-1:0):bush(a.fur)(x,y,z))];
  if(type===3)return [p=>p.box(-3,3,-3,3,-6,0,(x,y,z)=>hypot(x,y,(z+3)*.95)>3.5?null:tone('#ffffff',locks(x,y+z,4,4)<0?-2:y<-1?-1:0))];
  if(type===4)return [tube(-1,8,1.6,(x,y,z)=>tone(a.fur,dither(x,y,z)?-1:0)),tube(-1,8,1.5,(x,y,z)=>tone(a.fur,dither(x,y,z)?0:-1)),
   p=>{tube(-1,3,1.5,(x,y,z)=>tone(a.fur,-1))(p);tube(2,11,y=>[2.2,3.1,3.6,3.6,3.3,3,2.3,1.6,1,.5][y-2],(x,y,z)=>{const k=locks(x+z,-y,4,4);return k>0?'#94502a':tone('#6d2f14',k<0?-2:0)})(p)}];
  return [tube(-1,7,swell(2.2,2.5,3,3,3.4,3.6,3.6,3.6,3.6),bush(a.fur)),
   tube(-1,9,swell(3.6,4,4.3,4.4,4.6,4.6,4.6,4.6,4.5,4.4,4.2),(x,y,z)=>bush(x+z>3||z>2?tone(a.pale,-1):a.fur)(x,y,z)),
   tube(-1,12,swell(4.3,4.6,4.6,4.4,4.4,4,3.6,3.4,2.8,2.4,1.6,1.2,.6,0),(x,y,z)=>y>4+((x+z)&1)*2?bush(a.dark)(x,y,z):bush(a.fur)(x,y,z))]
 }

 // ---- suit
 const badges={ // the sign of each runner, on the backpack and the shoulders
  1:['.......','.###..#','#####.#','#.#####','#####.#','.###..#','.......'], // fish
  2:['.......','##...##','#######','.#####.','#######','##...##','.......'], // bone
  3:['..#.#..','#.#.#.#','#.....#','..###..','.#####.','.#####.','.##.##.'], // paw
  4:['...#...','#..#..#','##.#.##','#######','#.#.#.#','#######','.......'], // crown
  5:['..####.','.###...','###....','###....','###...#','.#####.','..###..']}; // moon
 const small={1:['.....','##..#','#.###','##..#'],2:['.....','##.##','#####','##.##'],3:['#.#.#','.....','.###.','#####'],4:['#.#.#','#.#.#','#####','#####'],5:['.###.','##...','##...','##..#','.###.']};
 function suit(p,type,a){
  const dark=tone(a.shade,-3),gold='#ffc83d',steel='#c3cfe2',on=[a.glow,.75];
  // hips, waist, chest and shoulders
  p.slices(23,[[5,-5,5],[7,-6,5],[8,-6,6],[8,-6,6],[8,-6,6],[8,-6,6],[7,-6,6],[7,-6,6],[7,-6,6],[7,-6,6],[7,-6,6],[8,-6,6],[8,-6,6],[7,-6,6],[6,-5,5]],(x,y,z,w)=>{
   if(y===12||y===11)return [tone(y===12?a.glow:a.deep,y===12&&(x+z)%4===0?1:0),.35];
   if(y>20)return tone(a.yoke,y===21?-1:0);
   if(w>6&&abs(z)<2)return z===0?[a.glow,.6]:tone(a.shade,0); // side stripe
   if(w===5&&y>12)return tone(a.suit,-2);            // seams
   if(y===17&&abs(z)>4)return tone(a.suit,-2);
   return tone(a.suit,y<11?-2:y<15&&dither(x,y,z)?-1:w>6&&dither(x,y,z)?-1:0)
  },3);
  // chest computer
  p.draw('front',['ssssssssssssss'.slice(0,13),'sGGGGsWWWsRYs','sG.gGsWkWsNGs','sGg.GsWWWsssS'.replace('S','s'),'sGGGGsssssLLs','sssssssssssss','s.LgLgLg.oo.s','sssssssssssss'],
   {s:a.shade,G:[a.deep,.4],g:[a.glow,1],'.':[dark,.1],W:['#ffffff',.6],k:['#1b1530',0],R:['#ff4f4f',.8],Y:['#ffd23f',.8],N:['#5be37d',.8],L:[a.glow,.7],o:[steel,.1]},-6,20,1);
  // straps with clips, belt, buckle, pouches
  for(const s of both){
   p.box(s*7-(s<0?1:0),s*7+(s>0?1:0),13,21,6,6,(x,y)=>y===18||y===19?[gold,.15]:y===15?on:tone(a.shade,-1));
   p.pair(4,7,9,12,7,8,(x,y,z,w)=>y===12?tone(a.shade,2):y===11?(w===5||w===6)&&z===8?[gold,.2]:tone(a.shade,1):tone(a.shade,w===4||y===9?-2:0));
   p.pair(8,9,9,12,-3,2,(x,y,z)=>y===12?tone(a.shade,2):z===-1&&y===11?[gold,.2]:tone(a.shade,y===9?-2:0));
   // hoses from the chest round the side to the backpack
   p.line([[s*7,16,7],[s*8,14,7],[s*9,13,5],[s*9,14,1],[s*9,15,-4],[s*8,16,-7]],(j,i)=>[tone(a.deep,(j+i)&1?1:-1),.2])
  }
  p.box(-2,2,10,13,6,7,(x,y,z)=>z===7&&abs(x)<2&&y>10&&y<13?x?[dark,.1]:on:[tone(gold,y===13?1:y===10?-2:0),.2]);
  // collar: a pixel ring with lamps
  for(const [y,r,c] of [[23,8.6,a.deep],[24,9.6,a.glow],[25,8.8,'#dfe8f6']])p.box(-11,11,y,y,-10,10,(x,Y,z)=>{const d=hypot(x,z*1.06);if(d>r+.4||d<r-2.6)return null;return y===24&&(abs(x)===5&&abs(z)>5||abs(z)===4&&abs(x)>6)?['#ffffff',.9]:[tone(c,z<0&&dither(x,y,z)?-1:0),y===24?.4:.15]});
  backpack(p,type,a,{dark,gold,steel,on})
 }
 function backpack(p,type,a,{dark,gold,steel,on}){
  // frame, straps on top, the plate with the sign
  p.box(-7,7,11,22,-9,-6,(x,y,z,w)=>w===7&&(y===11||y===22)?null:tone(a.shade,y===22?2:z===-9&&(w===7||y===11)?-2:w>5&&y%3===0?-2:0));
  p.box(-5,5,12,22,-11,-10,(x,y,z,w)=>w===5&&(y===12||y===22)?null:tone(a.suit,y===22?0:w===5||y===12?-2:0));
  p.box(-4,4,13,21,-12,-12,(x,y,z,w)=>w===4||y===13||y===21?tone(a.shade,-1):[dark,.05]);
  p.draw('back',badges[type],{'#':[a.glow,.95]},-3,20);
  // top of the pack: handle, vents and lamps, the camera looks right at them
  p.box(-3,3,23,24,-9,-9,(x,y,z,w)=>y===24||w===3?[steel,.12]:null);
  p.draw('top',['RsLsLsLsN'],{s:dark,L:on,R:['#ff5a5a',.9],N:['#ffffff',.8]},-4,11);
  for(const s of both){const c=s*9,T=(y0,y1,r,z0,f)=>p.box(c-3,c+3,y0,y1,z0-3,z0+3,(x,y,z)=>hypot(x-c,z-z0)>r?null:f(x-c,y,z-z0));
   if(type===3){ // bamboo tanks
    T(11,22,2.4,-9,(x,y,z)=>y===14||y===18||y===22?['#d8f79a',.3]:[tone('#6fbf4e',x<0?0:z<-1?1:-1),.22]);T(23,23,1.1,-9,()=>steel);T(9,10,1.6,-9,()=>'#3b3a55')
   }else if(type===4){ // short gold rockets with fins
    T(12,20,2.6,-9,(x,y,z)=>y===18||y===17?[a.glow,.5]:y===13?dark:tone(a.suit,x*s>1?-1:0));T(21,22,1.7,-9,()=>[a.glow,.4]);T(23,24,.6,-9,()=>['#ff6a3a',.8]);T(10,11,1.7,-9,(x,y)=>y===10?['#ff9a3c',1]:'#4a4562');
    for(let i=0;i<5;i++)p.box(s>0?12:-12-(i<3?1:0),s>0?12+(i<3?1:0):-12,10+i,10+i,-9,-8,[tone(a.deep,i&1),.25])
   }else if(type===5){ // batteries with a charge bar
    p.box(c-2,c+2,11,22,-12,-7,(x,y,z)=>{const e=abs(x-c)===2&&(z===-12||z===-7);if(e&&(y===22||y===11))return null;return z===-12&&abs(x-c)<2&&y>12&&y<21?y%2?dark:[y>18?'#ffffff':a.glow,.9]:tone(y>20?a.shade:a.suit,e||y===12?-2:0)});T(23,23,1.3,-9,()=>[gold,.3])
   }else{
    T(11,21,2.5,-9,(x,y,z)=>y===19||y===18?[a.glow,.55]:y===13?[a.deep,.3]:y===15&&z<-1&&!x?['#ffffff',.6]:tone(a.suit,y===21?1:x*s>1?-2:dither(x,y,z)&&y<16?-1:0));T(22,22,1.6,-9,()=>steel);T(23,23,1,-9,()=>['#ff8a3c',.6]);T(9,10,1.7,-9,(x,y)=>y===9?['#ffb04a',1]:'#454a63')
   }
  }
  if(type===2){ // a rolled blanket on top
   p.box(-9,9,23,26,-13,-10,(x,y,z,w)=>{const e=(y===23||y===26)&&(z===-13||z===-10);if(e)return null;return w===5||w===4?['#ffffff',.2]:w===9?tone(a.deep,(y+z)&1?1:-1):[tone(a.glow,(y+z)&1?0:-1),.25]})
  }
  if(type!==2&&type!==4){p.box(10,10,23,28,-7,-7,(x,y)=>y===28?[type===5?a.glow:'#ff5a5a',1.1]:y===27?['#ffffff',.5]:steel)}
  if(type===3)for(const [x,y] of [[-9,24],[-9,25],[-9,26],[-10,27],[-8,27],[-11,28],[-10,28],[-7,28]])p.set(x,y,-9,[y>26?'#a6ef7c':'#6fbf4e',.3])
 }
 function leg(p,type,a,s){
  const dark=tone(a.shade,-3),on=[a.glow,.6];
  p.slices(1,Array(7).fill([3,-3,3]),(x,y,z,w)=>x*s===3&&abs(z)<2?tone(a.shade,z?0:1):y===-1&&z<0?tone(a.limb,-2):tone(a.limb,y<-3?-1:dither(x,y,z)&&z<0?-1:0),3.4);
  p.draw('front',['sssss','sLLLs','sssss','.sss.'],{s:a.shade,L:on},-2,0,1);p.draw('back',['.sss.','.sss.'],{s:tone(a.shade,-1)},-2,-1);
  p.slices(-5,[[3.4,-4,4],[3,-3,4],[3,-4,5],[3,-4,6],[3,-4,6]],(x,y,z,w)=>y===-5?[tone(a.glow,(x+z)%3===0?1:0),.4]:y===-6?tone(a.boot,1):y===-9?(z+8)%2?'#1d182b':'#3a3350':y===-8&&z>3?tone('#ffffff',-1):y===-8?tone(a.boot,-2):z>3?tone(a.boot,2):w>2&&z===0?['#ffc83d',.2]:tone(a.boot,dither(x,y,z)?-1:0),4);
 }
 function arm(p,type,a,s){
  p.slices(1,Array(8).fill([2,-3,3]),(x,y,z)=>y===-2||y===-4?tone(a.limb,-2):tone(a.limb,dither(x,y,z)&&z<0?-1:0),3.6);
  p.slices(2,[[2,-3,3],[3,-4,4],[3,-4,4]],(x,y,z)=>tone(a.pad,y===2?1:y===0?-2:abs(z)===4?-1:0),3.4);
  p.draw(s>0?'right':'left',small[type],{'#':[a.glow,.7]},-2,-1);
  p.box(-1,1,-5,-3,-4,-4,(x,y)=>tone(a.shade,y===-3?1:0));                       // elbow pad
  p.slices(-6,[[3,-3,3],[3,-3,3]],(x,y,z)=>[y===-6?tone(a.glow,(x+z)%3===0?1:0):a.deep,.4],4);
  p.draw('front',['kWk'],{k:tone(a.shade,-3),W:['#ffffff',.8]},-1,-6,1);
  // glove: palm, three fingers with light tips, a thumb
  p.slices(-8,[[2,-3,3],[2,-3,3],[2,-3,3]],(x,y,z)=>x*s===-2&&abs(z)<2&&y<-8?[a.pink,.2]:tone(a.paw,y===-8?1:dither(x,y,z)?-1:0),4);
  for(const z of [-3,-1,1,3])p.box(-1,1,-12,-11,z,z,(x,y)=>z===3&&y===-12?null:tone(a.toe,y===-12?1:0));
  for(const z of [-2,0,2])p.box(-1,1,-11,-11,z,z,tone(a.paw,-3));
  p.box(s>0?-2:1,s>0?-1:2,-10,-8,4,4,(x,y)=>tone(a.toe,y===-10?1:0))
 }
 const extra={
  1:{fur:'#f08a2a',dark:'#a9501a',pale:'#fff0d8',nose:'#ff86a4',suit:'#e9f6ff',shade:'#5f86a4',boot:'#587d9a',glow:'#27d8ff',deep:'#0a82c0',yoke:'#b9e4f7',pad:'#7fb2d0',limb:'#e9f6ff',paw:'#f08a2a',toe:'#ffd9a8',pink:'#ff9db0'},
  2:{fur:'#a9602f',dark:'#6b3216',pale:'#fff4e4',suit:'#fff0f7',shade:'#94688c',boot:'#8d5f86',glow:'#ff4aa2',deep:'#c01c6c',yoke:'#ffc6df',pad:'#d583b4',limb:'#fff0f7',paw:'#a9602f',toe:'#fff0dc',pink:'#5c2c22'},
  3:{fur:'#f6f4ff',dark:'#2d2744',pale:'#ffffff',suit:'#ebe5fb',shade:'#574585',boot:'#46386f',glow:'#b184ff',deep:'#6a3dd0',yoke:'#b99cf5',pad:'#7f5fd6',limb:'#443a68',paw:'#2d2744',toe:'#5a5080',pink:'#a493d0'},
  4:{fur:'#eaa83a',dark:'#5c2711',pale:'#fff0cf',suit:'#fff6e0',shade:'#8c5a34',boot:'#7c4a28',glow:'#ffc02e',deep:'#c86a12',yoke:'#ffdc8a',pad:'#c8553a',limb:'#fff6e0',paw:'#eaa83a',toe:'#ffe6b0',pink:'#8c4a30'},
  5:{fur:'#7f93b8',dark:'#3a4666',pale:'#f2f6ff',suit:'#f3faee',shade:'#4c6b5a',boot:'#3f5c50',glow:'#a4ff3d',deep:'#4f9e1c',yoke:'#cdf0a4',pad:'#6ca04c',limb:'#f3faee',paw:'#7f93b8',toe:'#dfe8f8',pink:'#4a5474'}
 };
 // helmet: a bubble of bigger pixels, only its rim can be seen (js3d/heroes.js paints it)
 const bubble=(rx,ry,rz)=>{
  const v=.05,cells=[],inside=(x,y,z)=>(x/rx)**2+(y/ry)**2+(z/rz)**2<=1,pos=[],nor=[],soft=[];
  const n=11;for(let x=-n;x<=n;x++)for(let y=-n;y<=n;y++)for(let z=-n;z<=n;z++){
   if(!inside(x*v,y*v,z*v))continue;
   for(let a=0;a<3;a++)for(const d of [1,-1]){
    const q=[x,y,z];q[a]+=d;if(inside(q[0]*v,q[1]*v,q[2]*v))continue;
    const s=(a+1)%3,t=(a+2)%3,m=[0,0,0];m[a]=d;const L=new THREE.Vector3(x/rx,y/ry,z/rz).normalize();
    for(const [i,j] of d>0?[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]:[[-1,-1],[1,1],[1,-1],[-1,-1],[-1,1],[1,1]]){const c=[x,y,z];c[a]+=d/2;c[s]+=i/2;c[t]+=j/2;pos.push(...c.map(k=>k*v));nor.push(...m);soft.push(L.x,L.y,L.z)}
   }
  }
  const g=new THREE.BufferGeometry();for(const [k,l] of [['position',pos],['normal',nor],['soft',soft]])g.setAttribute(k,new THREE.Float32BufferAttribute(l,3));return g
 };

 // ---- the cute ones: a big round head on a short round body. Same suits, packs and signs
 const soft={
  1:{fur:'#ffa552',dark:'#ee7f2c',pale:'#fff4e2',nose:'#ff8fa6',suit:'#f2faff',shade:'#8db4d0',boot:'#7fa9c8',glow:'#3fdcff',deep:'#2f9fd8',yoke:'#c6ebfa',pad:'#9ccbe4',limb:'#f2faff',paw:'#ffa552',toe:'#ffe9cf',pink:'#ffb3c0',iris:'#3fbf7c',low:'#b4f5c4',mouth:'#c06a48'},
  2:{fur:'#cf8a52',dark:'#a7683a',pale:'#fff6ea',nose:'#5a3a3a',suit:'#fff5fa',shade:'#c294b6',boot:'#b683aa',glow:'#ff6fb5',deep:'#de4f95',yoke:'#ffd3e6',pad:'#eba6cb',limb:'#fff5fa',paw:'#cf8a52',toe:'#fff3e4',pink:'#f2a9a0',iris:'#9a6236',low:'#f0bd84',mouth:'#a8705a'},
  3:{fur:'#fffdfa',dark:'#5d5378',pale:'#ffffff',nose:'#51476b',suit:'#f4f0ff',shade:'#8f7cc0',boot:'#7f6cb0',glow:'#c09cff',deep:'#8a63e0',yoke:'#d3c0fb',pad:'#a78be6',limb:'#6b6088',paw:'#5d5378',toe:'#8c82a6',pink:'#c3b2e6',iris:'#7f5fd0',low:'#d9c8ff',mouth:'#8a7fa6'},
  4:{fur:'#ffe2ad',dark:'#f39a35',pale:'#fff8e6',nose:'#c9735c',suit:'#fffaec',shade:'#c99a6a',boot:'#bb8a5a',glow:'#ffc93f',deep:'#e8922a',yoke:'#ffe7a6',pad:'#f08f6c',limb:'#fffaec',paw:'#ffe2ad',toe:'#fff3d2',pink:'#f0a88c',iris:'#c9822c',low:'#ffe39a',mouth:'#b5744c'},
  5:{fur:'#aab5cb',dark:'#6b7a9a',pale:'#fbfcff',nose:'#4c5270',suit:'#f7fcf2',shade:'#83a891',boot:'#749a84',glow:'#b5f25c',deep:'#6fbb3c',yoke:'#dcf5bd',pad:'#98c77c',limb:'#f7fcf2',paw:'#aab5cb',toe:'#eef3fc',pink:'#b9a7c4',iris:'#e0a03c',low:'#ffe7a0',mouth:'#7c86a8'}
 };
 const ink='#33203a';
 // calm fur: a little lighter on top, with a few wide locks
 const fluff=(c,x,y,z)=>{const k=locks(x+z,y,9,7);return tone(c,(y>36?.5:y<24?-.4:0)+(k<0?-.5:k>0?.4:0))};
 const faces={
  1(p,a){
   p.face((x,y,z,w)=>z>3&&y<27&&w<9-(y-22)*.6||y<22?a.pale:z<4&&y>23&&(w<2||w===5||w===6)||w>10&&(y===30||y===31||y===27)&&z<3?fluff(a.dark,x,y,z):fluff(a.fur,x,y,z));
   half(p,'front',['D..D','D..D','D'],{D:a.dark},38);p.snout(a.pale);whisk(p,12,26,4,'#fffaf0');half(p,'front',['NN','N'],{N:[a.nose,.25]},27)
  },
  2(p,a){
   p.face((x,y,z,w)=>w<2+(z<-4&&y<28)+(y>27&&y<34&&z>0?0:y<=27&&z>0?2:0)||y<23||z>3&&y<26&&w<8?a.pale:z<0&&w<10&&y>25?fluff(a.dark,x,y,z):fluff(a.fur,x,y,z));
   half(p,'front',['.....tt'],{t:tone(a.fur,2.4)},35);p.snout(a.pale,5,3.2,3.6);half(p,'front',['NN','NN'],{N:a.nose},28);p.draw('front',['h'],{h:['#a98c94',.2]},-1,28)
  },
  3(p,a){
   p.face((x,y,z)=>tone(fluff(a.fur,x,y,z),y<24?-.5:0),12.5);
   // round soft patches, a little lower on the outside
   for(const s of both)for(let x=1;x<12;x++)for(let y=22;y<36;y++)if(((x-6.4)+(y-29)*.25)**2/20+(y-28.8)**2/24<=1)p.draw('front',['D'],{D:a.dark},s*x,y);
   p.snout('#ffffff',4,2.6,2.6);half(p,'front',['NN','N'],{N:a.nose},27)
  },
  4(p,a){
   // the mane is a sunflower: rings of round petals, one behind the other
   const petals=(z0,z1,r,n,turn,c,edge)=>p.box(-19,19,13,49,z0,z1,(x,y,z)=>{
    const Y=(y-30.5)*1.06,d=hypot(x,Y),t=(atan2(x,Y)/(2*PI)*n+turn+n*2)%1,k=Math.sqrt(1-(2*t-1)**2);
    return d>r-3.2+3.2*k||y<16?null:k<.5||d>r-.9?edge:c
   });
   petals(1,4,15.8,12,.5,'#ffae3a','#f48f2c');petals(-4,0,17.4,12,0,'#ffae44','#f4942f');petals(-8,-5,15,10,.5,'#ffb34e','#f79c38');
   petals(-11,-9,11.6,8,0,'#ffba5a','#fba844');petals(-13,-12,7.4,6,.5,'#ffc269','#ffc269');
   p.ball(0,29.5,1,11,9.5,10,(x,y,z,w)=>y<22?a.pale:w<2&&y>30?tone(a.fur,1.4):fluff(a.fur,x,y,z),2.6);for(const s of both)p.ball(s*6.5,26,5,4.8,4,5.4,(x,y)=>y<25?a.pale:a.fur);
   petals(3,6,13.8,12,0,'#ffbf4c','#f7a038');p.box(-8,8,21,37,5,7,(x,y,z)=>hypot(x,y-29)>8.6?null:y<24?a.pale:a.fur); // a tuft on the forehead
   p.ball(0,29,2,10,8.6,9.6,(x,y,z,w)=>y<25&&w<7?a.pale:w<2&&y>30?tone(a.fur,1.4):a.fur,2.6);
   p.snout(a.pale,4.6,3,3.2);half(p,'front',['NN','N'],{N:a.nose},28);whisk(p,10,25,8,'#fffaf0')
  },
  5(p,a){
   p.face((x,y,z,w)=>y<23||z>1&&y<29&&w>1+(y-24)*.5&&w<12||z>2&&y<26?a.pale:z<4&&w<7-(y<28?(28-y)*.8:0)||y>31&&w<(y-30)*.9?fluff(a.dark,x,y,z):fluff(a.fur,x,y,z));
   // fluffy cheeks in three tufts
   for(const s of both)for(const [y,w,d] of [[30,12,2],[29,13,3],[28,15,2],[27,13,4],[26,14,3],[25,15,2],[24,13,3],[23,14,2],[22,12,2]])for(let x=9;x<=w;x++)for(let z=-d;z<=(x>11?2:5);z++)p.set(s*x,y,z,z<-1?tone(a.pale,-.8):a.pale);
   half(p,'front',['.....ppp','....ppp'],{p:a.pale},35);p.snout(a.pale,4,3,5);half(p,'front',['NN','NN','N'],{N:a.nose},28);p.draw('front',['h'],{h:['#9aa2c0',.2]},-1,28)
  }
 };
 // returns where the closed eyes go
 function cuteHead(p,type,a){
  p.face=(f,rx=12)=>{p.ball(0,30,0,rx,9.6,10,f,2.5);for(const s of both)p.ball(s*7.4,26.4,3,5.4,4.6,6,f)};
  p.snout=(c,rx=4.4,ry=2.8,rz=3)=>p.ball(0,25.4,9,rx,ry,rz,(x,y)=>tone(c,y<24?-.5:0),2.3);
  faces[type](p,a);
  const C={P:[type===3?'#2b2040':ink,.03],w:['#ffffff',1.1],I:[a.iris,.35],L:[a.low,.5]},M={M:a.mouth,t:['#ff9aac',.25]};
  for(const s of both)p.draw('front',['.PPP.','PwwPP','PwwPP','PPPPP','PIIwI','.LLL.'],C,s*6-2,32);
  half(p,'front',type===2?['..M','MM','tt','t']:['..M','MM'],M,25);
  if(type!==3)half(p,'front',['........bbb','........bbb'],{b:[mixed(type===5?a.pale:a.fur,'#ff8f9c',.55),.2]},26);
  else half(p,'front',['.........bb','.........bb'],{b:['#ffc0cc',.2]},25);
  const shut=[];
  for(const s of both)for(let i=-2;i<=2;i++)for(let y=27;y<=32;y++){let z=20;while(z>0&&!p.get(s*6+i,y,z))z--;shut.push([s*6+i,y,z+1,y===(abs(i)>1?29:30)?[ink,.03]:type===3?a.dark:type===5&&y<29?a.pale:a.fur])}
  return shut
 }
 const moved=(p,dy,dz)=>({box:(x0,x1,y0,y1,z0,z1,f)=>p.box(x0,x1,y0+dy,y1+dy,z0+dz,z1+dz,typeof f==='function'?(x,y,z,w)=>f(x,y-dy,z-dz,w):f),
  set:(x,y,z,c)=>p.set(x,y+dy,z+dz,c),draw:(side,rows,ink,x,top)=>p.draw(side,rows,ink,x,side==='top'?top-dz:top+dy)});
 function cuteSuit(p,type,a){
  const dark=tone(a.shade,-1.6),gold='#ffd76a',steel='#dbe5f2',on=[a.glow,.7];
  p.slices(20,[[7,-5,5],[8,-6,6],[9,-6,7],[9,-7,7],[10,-7,8],[10,-7,8],[10,-7,8],[10,-7,8],[10,-7,8],[10,-7,8],[9,-7,7],[9,-6,7],[8,-6,6],[6,-5,5]],(x,y,z,w)=>y===10||y===11?[tone(y===11?a.glow:a.deep,0),.3]:y>18?a.yoke:w>8&&abs(z)<2?[a.glow,.4]:tone(a.suit,y<10?-.9:0),2.4);
  // chest computer, buckle, pouches
  p.draw('front',['sssssssss','sGGGsWWWs','sGgGsWkWs','sGGGsssLs','sssssssss'],{s:a.shade,G:[a.deep,.35],g:[a.glow,1],W:['#ffffff',.5],k:dark,L:['#ffd23f',.7]},-4,17,1);
  p.box(-2,2,9,12,8,9,(x,y,z)=>abs(x)===2&&(y===9||y===12)?null:z===9&&abs(x)<2&&y>9&&y<12?on:[gold,.2]);
  p.pair(5,8,8,11,7,8,(x,y,z,w)=>(w===5||w===8)&&y===8?null:tone(a.shade,y===11?1:0));
  for(const s of both)p.box(s*7,s*7,13,18,7,8,(x,y)=>y===16?[gold,.15]:tone(a.shade,.4));
  for(const [y,r,c] of [[19,9,a.deep],[20,10.4,a.glow],[21,9.8,'#eef4fc']])p.box(-11,11,y,y,-11,11,(x,Y,z)=>{const d=hypot(x,z);return d>r+.3||d<r-3?null:y===20&&(abs(x)===6&&abs(z)>6||abs(z)===4&&abs(x)>7)?['#ffffff',.8]:[c,y===20?.35:.12]});
  backpack(moved(p,-3,-1),type,a,{dark,gold,steel,on})
 }
 const cuteLeg=(p,type,a,s)=>{
  p.slices(0,Array(5).fill([3.4,-3,3]),(x,y)=>tone(a.limb,y<-2?-.5:0),2.4);
  p.slices(-5,[[3.6,-4,4],[3.5,-4,5],[3.5,-4,6],[3.5,-4,7],[3.5,-4,7]],(x,y,z)=>y===-5?[a.glow,.35]:y===-9?tone(a.boot,-1):z>4&&y<-6?tone(a.boot,1.6):tone(a.boot,y===-6?.6:0),2.8)
 };
 const cuteArm=(p,type,a,s)=>{
  p.ball(0,-3,0,3.5,3.6,4,(x,y)=>y>-2?a.pad:a.limb,2.4);p.slices(-3,Array(3).fill([3,-3,3]),()=>a.limb,2.6);
  p.draw(s>0?'right':'left',small[type],{'#':[a.glow,.6]},-2,-2);
  p.slices(-6,[[3.4,-4,4]],()=>[a.glow,.35],2.6);
  p.ball(0,-9,0,3.9,3.3,4.2,(x,y,z)=>x*s<-2?a.pink:y<-10?a.toe:a.paw,2.3);for(const z of [-2,1])p.box(-3,3,-12,-11,z,z,()=>null)
 };
 const cuteEars=(p,type,a,s)=>{
  const peak=(rows,tip,inside,back)=>rows.forEach((w,y)=>{for(let x=-w;x<=w;x++)for(let z=-1;z<=1;z++){const in_=abs(x)<w-.5&&y<rows.length-3&&y>=0;if(z===1&&in_&&y>0)continue;p.set(x+s*(y>>3),y-1,z,y>rows.length-3?tip:z===0&&in_?[inside,.2]:z<0?back:a.fur)}});
  if(type===1)peak([5,5,4,4,4,3,3,2,1],a.dark,'#ffb0c0',a.fur);
  else if(type===5)peak([4,4,4,4,4,3,3,2,2,1,0],a.dark,'#f3dfe8',a.dark);
  else if(type===2)p.box(-3,3,-13,2,-5,5,(x,y,z)=>{const o=x*s,w=y>0?2.4:y>-3?3.4:y>-10?4.8:y>-12?4:2.4;return abs(z)>w||o<-1||o>(y<0&&y>-12&&abs(z)<w-1?2:1)?null:fluff(a.dark,x*3,y,z)});
  else{const R=type===3?5.5:4.3;p.box(-6,6,-3,8,-2,1,(x,y,z)=>{const d=hypot(x,y-2);return d>R||z===-2&&d>R-1||z>0&&d<R-1.7?null:!z&&d<R-1.7?[type===3?'#9a8fb4':'#ffe9c0',.15]:type===3?a.dark:'#ffcb80'})}
 };
 const cuteTails=(type,a)=>{
  const tube=(y0,rs,f)=>p=>p.box(-7,7,y0,y0+rs.length-1,-7,7,(x,y,z)=>hypot(x,z)>rs[y-y0]?null:f(x,y,z));
  if(type===1)return [0,1,2].map(i=>tube(-1,i>1?[3,3.2,3.4,3.4,3.4,3.4,3.4,3.2,2.8,2.2,1.2]:[2.6,2.8,3,3,3,3.1,3.1,3.1,3.1,3.1],(x,y,z)=>i>1&&y>5||i<2&&y>2&&y<5?a.dark:fluff(a.fur,x,y,z)));
  if(type===2)return [tube(-1,[2.2,2.6,3,3.2,3.4,3.4,3.4,3.4,3.4],()=>a.fur),tube(-1,[3.4,3.8,4.2,4.2,4,3.8,3.4,2.8,2.2,1.2],(x,y)=>y>1+(x&1)?a.pale:a.fur)];
  if(type===3)return [p=>p.ball(0,0,-3,4.4,4.2,4,(x,y,z)=>tone('#ffffff',y<-1?-.8:0))];
  if(type===4)return [tube(-1,Array(10).fill(2),()=>a.fur),tube(-1,Array(10).fill(2),()=>a.fur),tube(-1,[2,2,3,4.2,4.8,5,5,4.6,4.2,3.4,2.4,1.2],(x,y,z)=>y<1?a.fur:fluff(y>7?'#ffb850':a.dark,x,y,z))];
  return [tube(-1,[2.4,3,3.4,3.8,4,4.2,4.4,4.4,4.4],()=>a.fur),tube(-1,[4.4,4.8,5,5.2,5.4,5.4,5.4,5.4,5.2,5.2,5],(x,y,z)=>x+z>4?a.pale:fluff(a.fur,x,y,z)),tube(-1,[5,5.2,5.2,5,4.8,4.4,4,3.4,2.6,1.8,1],(x,y,z)=>y>3?a.dark:fluff(a.fur,x,y,z))]
 };
 const ears2=[0,[.175,.965,-.02],[.285,.945,0],[.24,.965,-.02],[.255,1.01,.17],[.17,.965,-.02]];
 function cuteGear(type){
  const a={...soft[type]},sheet=[],parts=[],make=f=>{const p=part();f(p);const g=p.done(sheet);parts.push(g);return g};let shut;calm=true;
  const G={body:make(p=>{cuteSuit(p,type,a);shut=cuteHead(p,type,a)}),leg:both.map(s=>make(p=>cuteLeg(p,type,a,s))),arm:both.map(s=>make(p=>cuteArm(p,type,a,s))),ears:both.map(s=>make(p=>cuteEars(p,type,a,s))),tail:cuteTails(type,a).map(make)};
  G.lids=make(p=>shut.forEach(([x,y,z,c])=>p.set(x,y,z,typeof c==='string'?[c,.1,true]:[...c,true])));
  G.map=pack(sheet,parts);calm=false;G.glass=type===4?bubble(.5,.45,.42):bubble(.43,.37,.41);G.glassY=.76;
  G.earAt=ears2[type];G.tailAt=type===3?[.2,-.24]:[type===5?.25:.2,-.2];return G
 }
 return (type,cute)=>{
  if(cute)return cuteGear(type);
  const a={...animals[type],...extra[type]},sheet=[],parts=[],make=f=>{const p=part();f(p);const g=p.done(sheet);parts.push(g);return g};
  const G={body:make(p=>{suit(p,type,a);heads[type](p,a)}),leg:both.map(s=>make(p=>leg(p,type,a,s))),arm:both.map(s=>make(p=>arm(p,type,a,s))),ears:both.map(s=>make(p=>ears(p,type,a,s))),tail:tails(type,a).map(make)};
  G.map=pack(sheet,parts);G.glass=type===4?bubble(.45,.43,.4):type===5?bubble(.38,.35,.4):bubble(.36,.35,.38);return G
 }
})();
