// Guardians 5 to 19 in the same fine pixels as the ones in js3d/ghosts.js, which hands over its tools (kit).
// Each entry builds one model: body, face, and the arm with the red torch.
const moreGhosts=({u,egg,front,face,decal,foot,torch,TX,TZ,STILL,LEG,BEND,WAVE,ORBIT,LAMP,FIRE,BLINK})=>{
 const {sin,cos,abs,max,min,floor,ceil,hypot,atan2,PI}=Math;
 const soft={ao:0,grain:0},ball=(b,p,[A,B,C],c,o)=>b.vox(u,[-ceil(A),ceil(A),-ceil(B),ceil(B),-ceil(C),ceil(C)],(x,y,z)=>egg(x,y,z,A,B,C)?typeof c==='function'?c(x,y,z):c:null,{p,ao:.16,grain:0,...o});
 const arm=(b,c,from=[.28,.4,.12],r=.055,y=.42)=>b.line(.036,[from,[(from[0]+TX)/2+.02,(from[1]+y)/2-.02,(from[2]+TZ)/2],[TX,y,TZ]],r,()=>c,soft);
 const sway=(p,k=0)=>({p,...soft,move:[BEND,k,p]}),pair=f=>{for(const s of [-1,1])f(s)};
 const knob=(b,p,c,r=2.3,o={})=>b.vox(.027,[-3,3,-3,3,-3,3],(x,y,z)=>hypot(x,y,z)<r?c:null,{p,...soft,...o});
 return [
  // 5 shroom: cream stalk under a wide red cap with raised white dots
  b=>{
   const cy=.31,f=front(cy,0,7.6*u,8*u,7.4*u),dots=[[0,1,.1],[.62,.62,.62],[-.66,.55,.55],[.85,.35,-.35],[-.8,.45,-.45],[.1,.62,-.85],[0,.35,1]].map(p=>p.map(v=>v/hypot(...p)));
   ball(b,[0,cy,0],[7.6,8,7.4],(x,y)=>y<-4?'#e2c9a4':'#fff0d2');
   b.vox(u,[-12,12,-2,10,-12,12],(x,y,z)=>{
    const d=hypot(x/11,y/9.2,z/10.6);if(d>1.06||y<0&&(hypot(x,z)>10.2||hypot(x,z)<4))return null;if(y<0)return y<-1?null:'#f3cfa6';
    const l=hypot(x/11,y/9.2,z/10.6)||1,on=dots.some(s=>(s[0]*x/11+s[1]*y/9.2+s[2]*z/10.6)/l>.945);
    return on?'#fff6ec':d>1?null:y<2?'#c92f45':y>7?'#ff6a6e':'#ee4457'
   },{p:[0,.565,-.01],ao:.16,grain:0});
   face(b,f,{v:.0225,ex:.108,y:.385,down:.135,cheek:.185,iris:'#ff6a55',ink:'#4a2430'});
   pair(s=>foot(b,s*.14,.06,.07,'#d9b98e',s>0?.5:0,[3.1,2.2,3.5]));arm(b,'#fff0d2',[.25,.34,.1],.05);torch(b)
  },
  // 6 robo: square head with a screen, side bolts, a lamp on top, and two tracks
  b=>{
   const box=(x,y,z,a,c,d,k=1)=>abs(x)<=a&&abs(y)<=c&&abs(z)<=d&&(abs(x)===a)+(abs(y)===c)+(abs(z)===d)<4-k;
   b.vox(u,[-9,9,-6,6,-7,7],(x,y,z)=>{
    if(!box(x,y,z,9,6,7,2))return null;
    if(z===7)return abs(x)<8&&abs(y)<5?'#1d3358':'#7fe0d8';
    if(z===-7&&abs(x)<5&&abs(y)<4)return y&1?'#2b8f94':'#3fb5b4';
    return y===6?'#8ff0e4':y<-4?'#36a3a6':'#4fcfc8'
   },{p:[0,.6,0],ao:.16,grain:0});
   face(b,()=>7.3*u,{v:.0235,ex:.145,y:.64,down:.145,cheek:.25,iris:'#22d8ff',ink:'#8ffcff'});
   b.vox(u,[-6,6,-3,2,-5,5],(x,y,z)=>!box(x,y+.0,z,6,3,5,2)&&y<2?null:z===5&&abs(x)<2&&abs(y)<2?['#ffb52e',.7]:'#a9b8cc',{p:[0,.29,0],ao:.16,grain:0});
   pair(s=>{
    b.vox(u,[-2,2,-2,2,-7,7],(x,y,z)=>abs(y)+max(0,abs(z)-5)>2?null:(z+20)%3?'#3c4868':'#63729a',{p:[s*.215,.1,0],ao:.1,grain:0});
    b.vox(u,[-1,1,-2,2,-2,2],(x,y,z)=>abs(y)+abs(z)<4?x*s>0&&!y&&!z?['#ffe46a',.6]:'#a9b8cc':null,{p:[s*.4,.62,0],...soft})
   });
   const p=[0,.85,0];b.vox(.03,[-2,2,0,7,-2,2],(x,y,z)=>y<4?!x&&!z?'#8796b0':null:hypot(x,y-5.4,z)<2.2?['#ff5a5a',.8]:null,sway(p));
   arm(b,'#a9b8cc',[.22,.32,.1],.045);torch(b,true)
  },
  // 7 jelly: wide glowing bell with a frill and long waving threads
  b=>{
   const cy=.56,f=front(cy,0,10.8*u,10*u,10.2*u);
   b.vox(u,[-12,12,-3,10,-12,12],(x,y,z)=>{
    const a=atan2(z,x),r=hypot(x,z);if(y<-1)return r<=10.4+.9*cos(a*9)&&r>7.5&&y>=-2-(cos(a*9)>.2?1:0)?['#e9dcff',.35]:null;
    if(!egg(x,y,z,10.8,10,10.2))return null;
    return y>1&&abs(cos(a*3.5+.4))<.16&&r>4?['#f4ecff',.5]:y>7?['#d9c4ff',.35]:y>2?['#b596ff',.3]:['#9a78f5',.28]
   },{p:[0,cy,0],ao:.1,grain:0});
   face(b,f,{y:.655,ex:.125,down:.145,cheek:.225,iris:'#7a5cff',ink:'#33205c'});
   for(let k=0;k<7;k++){
    const a=PI/2+(k+.5)*2*PI/7,p=[cos(a)*.19,.47,sin(a)*.19];if(p[0]>.1&&p[2]>.1)continue;
    b.line(.038,[[0,0,0],[cos(a)*.05,-.14,sin(a)*.05],[cos(a)*.03,-.28,sin(a)*.03],[cos(a)*.08,-.4,sin(a)*.08]],t=>.046-.012*t,t=>floor(t*7)&1?['#f4ecff',.45]:['#b596ff',.35],{p,...soft,move:[WAVE,k*.29%1,p]})
   }
   arm(b,['#b596ff',.3],[.22,.5,.16],.042,.44);torch(b)
  },
  // 8 crab: flat orange shell, eyes on stalks, big claws, six legs
  b=>{
   const cy=.33,f=front(cy,.02,10.4*u,6.2*u,7.6*u);
   ball(b,[0,cy,.02],[10.4,6.2,7.6],(x,y,z)=>y<-2?'#ffd0a0':y>1&&((abs(x)===4&&abs(z+1)<2)||(!x&&abs(z+3)<2))?'#ffb27a':y>3?'#ff8a4a':'#f56a2c');
   pair(s=>{b.line(.036,[[s*.12,.5,.08],[s*.13,.66,.08]],.045,()=>'#f56a2c',soft);ball(b,[s*.13,.735,.07],[3.9,3.9,3.9],'#ff8a4a')});
   const e=front(.735,.07,3.9*u,3.9*u,3.9*u);
   face(b,f,{v:.0225,ex:.13,y:.745,ef:(x,y)=>e(x-(x>0?.13:-.13),y),down:.365,cheek:.24,iris:'#2fa8c8',ink:'#5a1f14'});
   pair(s=>[.1,-.06,-.22].forEach((z,i)=>{const p=[s*.28,.27,z];b.line(u,[[0,0,0],[s*.1,.02,0],[s*.13,-.2,0]],.045,t=>t>.7?'#c9481c':'#f56a2c',{p,...soft,move:[LEG,(i+(s>0))%2*.5,p]})}));
   // free claw up high, the other one holds the torch
   b.line(.036,[[-.3,.38,.12],[-.38,.44,.16],[-.36,.56,.18]],.05,()=>'#f56a2c',soft);
   const claw=(x,y,z)=>abs(z)<3&&hypot(x,y-3)<4.6&&!(y>3&&abs(x-.5)<(y-2)*.5);
   b.vox(.034,[-5,5,-2,8,-2,2],(x,y,z)=>claw(x,y,z)?y>5?'#ffd0a0':'#ff8a4a':null,{p:[-.36,.6,.18],...soft});
   arm(b,'#f56a2c',[.3,.36,.12],.05,.38);b.vox(.028,[-4,4,0,4,-3,3],(x,y,z)=>max(abs(x),abs(z))===3&&abs(x)<4&&!(z>0&&!x)?'#ff8a4a':y<1&&abs(x)<3&&abs(z)<3?'#f56a2c':null,{p:[TX,.37,TZ],...soft});torch(b)
  },
  // 9 snail: big curled shell on its back, two feelers
  b=>{
   ball(b,[0,.13,-.02],[6,3.4,11],(x,y)=>y<-1?'#c99a6a':'#f0c48e');
   const at=[0,.56,-.12],R=10.4;
   b.vox(u,[-6,6,-10,10,-10,10],(x,y,z)=>{
    const r=hypot(y,z);if(r>R||(x/6.3)**2+(r/R)**2*.72>1)return null;
    const a=(atan2(y,z)/2/PI+1)%1,w=(r/3.5+a)%1;if(r<1.5)return '#ffe1ec';
    return w<.3?'#a8326c':w<.5?'#ff9cc0':'#ef5f95'
   },{p:at,ao:.12,grain:0});
   const f=front(.36,.2,6.6*u,6.8*u,6*u);ball(b,[0,.36,.2],[6.6,6.8,6],(x,y)=>y<-3?'#e0b07c':'#ffdcae');
   face(b,f,{v:.022,ex:.105,y:.41,down:.13,cheek:.18,iris:'#4fae5a',ink:'#5a3222'});
   pair(s=>{const p=[s*.13,.58,.24];b.line(.03,[[0,-.03,0],[s*.06,.09,.04],[s*.1,.17,.06]],.026,()=>'#f0c48e',sway(p,s>0?.3:0));b.vox(.027,[-2,2,-2,2,-2,2],(x,y,z)=>hypot(x,y,z)<2.3?['#ffe46a',.5]:null,{...sway(p,s>0?.3:0),p:[p[0]+s*.11,.77,.31]})});
   arm(b,'#ffdcae',[.22,.32,.2],.048,.4);torch(b)
  },
  // 10 bat: round and dark, huge ears, scalloped wings, two fangs
  b=>{
   const cy=.5,f=front(cy,0,8.6*u,8.4*u,8*u);
   ball(b,[0,cy,0],[8.6,8.4,8],(x,y,z)=>z>3&&(x/5.5)**2+((y+4)/5)**2<1?'#9a7cc4':y>5?'#6a4a9e':'#54388a');
   face(b,f,{v:.025,y:.555,ex:.12,down:.15,cheek:.21,iris:'#ff9a2e',ink:'#1d1036'});
   pair(s=>decal(b,.021,['FF','FF','.F'].map(r=>s>0?r:[...r].reverse().join('')),{F:['#ffffff',.6]},s*.052,.372,f));
   pair(s=>{
    b.vox(u,[-4,4,0,9,-2,1],(x,y,z)=>{const w=y>6?[2.4,1.4,.5][y-7]??0:3.6-.02*y*y;return y>8||abs(x)>w?null:z===1&&abs(x)<w-1&&y<7?'#ff8fb4':z<1?'#54388a':null},{p:[s*.21,.73,-.02],...soft});
    // wings reach up and back, with points below
    const p=[s*.22,.52,-.1];
    b.vox(u,[-1,7,-8,9,-1,0],(x,y,z)=>{const top=3+x*.75-max(0,x-6)*2.5,low=-7+abs((x+1)%3-1)*-1.8+x*.55;if(y>top||y<low)return null;return y>top-1.4||x>0&&!(x%3)?'#3c2570':z?'#a478ec':'#9468e0'},{p:[p[0],p[1],p[2]],...soft,edge:true,move:[LEG,s>0?.5:0,p],flip:s})
   });
   pair(s=>foot(b,s*.12,.13,.05,'#3c2570',s>0?.5:0,[2.4,2,2.8]));arm(b,'#54388a',[.27,.42,.12],.045);torch(b)
  },
  // 11 boo: a bed sheet with a wavy hem that floats along
  b=>{
   const cy=.66,half=y=>y>0?9*Math.sqrt(max(0,1-(y/9.6)**2)):9+.05*y*y*.35,f=(x,y)=>{const q=half((y-cy)/u);return q*u*.95*Math.sqrt(max(.04,1-(x/u/q)**2))};
   b.vox(u,[-11,11,-14,10,-11,11],(x,y,z)=>{
    const r=hypot(x,z/.95),a=atan2(z,x),q=half(y)+(y<-5?.9*cos(a*7)*(-5-y)/8:0);if(r>q||y<-11-2.4*cos(a*7)||y<-7&&r<q-2.2)return null;
    return y<-10?'#a9c0ee':y<-4&&cos(a*7)<-.55?'#c9d8f8':y>6?'#ffffff':'#eef4ff'
   },{p:[0,cy,0],ao:.14,grain:0,glow:.3});
   // tall dark eyes instead of white ones
   decal(b,.026,['.KKK.','KKKKK','KHHKK','KHHKK','KKKKK','KKKKK','KKhKK','.KKK.'],{K:['#27305e',.05],H:['#ffffff',1],h:['#7f92d8',.5]},-.115,.7,f,{move:[BLINK,0,[-.115,.7,0]]});
   decal(b,.026,['.KKK.','KKKKK','KHHKK','KHHKK','KKKKK','KKKKK','KKhKK','.KKK.'],{K:['#27305e',.05],H:['#ffffff',1],h:['#7f92d8',.5]},.115,.7,f,{move:[BLINK,0,[.115,.7,0]]});
   face(b,f,{y:.7,ex:.115,eyes:false,down:.2,cheek:.215,ink:'#27305e'});
   b.line(.038,[[-.3,.5,.1],[-.38,.52,.2],[-.36,.6,.28]],.07,()=>'#eef4ff',soft);arm(b,'#eef4ff',[.3,.47,.12],.068,.44);torch(b)
  },
  // 12 cactus: ribbed green column in a clay pot, arm up, pink flower
  b=>{
   const rib=(x,z,r,R)=>r<=R+.55*cos(atan2(z,x)*8),cy=.56;
   b.vox(u,[-8,8,-9,11,-8,8],(x,y,z)=>{
    const R=y>4?7.1*Math.sqrt(max(0,1-((y-4)/7.2)**2)):7.1,r=hypot(x,z);if(!rib(x,z,r,R))return null;
    const a=cos(atan2(z,x)*8);return a>.75&&(y+20)%4===1&&z<5?['#f4ffd0',.4]:a<-.5?'#1f9a5c':y>7?'#6fe08a':'#3cc074'
   },{p:[0,cy,0],ao:.1,grain:0});
   b.vox(u,[-9,9,-5,1,-9,9],(x,y,z)=>{const r=hypot(x,z);return r<=(y>-1?9.2:7.9+y*.28)?y>-1?'#e88a5a':'#c9683c':null},{p:[0,.25,0],ao:.16,grain:0});
   face(b,(x,y)=>7.4*u*Math.sqrt(max(.04,1-(x/(7.8*u))**2)),{v:.0235,ex:.108,y:.67,down:.15,cheek:.18,iris:'#ffb02e',ink:'#154a34'});
   b.line(.036,[[-.24,.52,0],[-.38,.54,0],[-.39,.66,0],[-.39,.78,0]],.072,(t)=>t>.85?'#6fe08a':'#3cc074',soft);
   const p=[-.03,.98,0];b.vox(.034,[-4,4,0,3,-4,4],(x,y,z)=>{const r=hypot(x,z),a=atan2(z,x);return r<1.6&&y<3?['#ffe46a',.5]:y>0&&y<3&&r<3.2+1*cos(a*5)?'#ff6fae':null},sway(p));
   pair(s=>foot(b,s*.13,.05,.08,'#9c4a2c',s>0?.5:0,[2.8,1.9,3.2]));arm(b,'#3cc074',[.24,.44,.1],.062,.42);torch(b)
  },
  // 13 pumpkin: fat ribs, carved glowing face, curled stem with a leaf
  b=>{
   const cy=.44,A=10.8,B=9,f=front(cy,0,A*u*.97,B*u,A*u*.95);
   b.vox(u,[-12,12,-9,9,-12,12],(x,y,z)=>{
    const a=atan2(x,z),c=abs(cos(a*5)),r=hypot(x,z),q=A*(.91+.1*c**.6);if((r/q)**2+(y/(B-(r<3?1.4:0)))**2>1)return null;
    return c<.3?'#c9540f':y>5?'#ffa63a':y<-5?'#d9640f':'#ff8a1e'
   },{p:[0,cy,0],ao:.16,grain:0});
   const L={Y:['#fff07a',1],O:['#ffc02e',.8],K:['#6a2408',.05]},eye=['...KK....','..KYYK...','.KYYYYK..','KYYYYYYK.','KOOOOOOOK','KKKKKKKKK'];
   pair(s=>decal(b,.026,eye.map(r=>s<0?[...r].reverse().join(''):r),L,s*.15,.53,f,{move:[BLINK,0,[s*.15,.53,0]]}));
   decal(b,.026,['KKK.........KKK','KYYKKYYKKYYKYYK','.KYYYYYYYYYYYK.','..KOOOKKOOOOK..','...KKKK.KKKK...'],L,0,.33,f);
   face(b,f,{y:.53,ex:.15,eyes:false,mouth:false,down:.15,cheek:.3,ink:'#6a2408'});
   const p=[0,.76,0];b.line(.036,[[0,0,0],[0,.1,0],[-.05,.18,0],[-.12,.19,0]],t=>.062-.02*t,()=>'#4f9a3a',sway(p));
   b.vox(.03,[0,7,-1,1,-3,3],(x,y,z)=>y===(x>4?-1:0)&&abs(z)<=[1,2,3,3,2,2,1,0][x]?z?'#6fc84a':'#4f9a3a':null,{p:[.04,.8,.02],...soft});
   pair(s=>foot(b,s*.18,.06,.1,'#4f9a3a',s>0?.5:0,[3.2,2.2,3.6]));arm(b,'#4f9a3a',[.33,.38,.12],.042);torch(b)
  },
  // 14 drako: turquoise dragon, orange horns and spikes, small wings, thick tail
  b=>{
   ball(b,[0,.3,-.02],[7.4,7,7],(x,y,z)=>z>2&&abs(x)<5?(y+20)%3?'#ffe9b0':'#f0cd86':'#1fb5a8');
   const cy=.66,f=front(cy,.05,8.2*u,7*u,7.4*u);
   ball(b,[0,cy,.05],[8.2,7,7.4],(x,y)=>y>4?'#4fe0cc':'#27c8b8');
   // muzzle with two nostrils
   b.vox(u,[-5,5,-2,2,-3,3],(x,y,z)=>egg(x,y,z,5.2,2.7,3.4)?y===1&&abs(x)===2&&z===2?'#0f5a58':'#7ff0dc':null,{p:[0,.545,.3],...soft});
   face(b,f,{v:.0235,ex:.13,y:.72,down:.2,cheek:.245,iris:'#ff8a2e',ink:'#0f4a4c',mouth:false});
   pair(s=>{
    b.line(.034,[[s*.17,.87,-.02],[s*.23,.98,-.06],[s*.22,1.08,-.12]],t=>.058-.035*t,t=>t>.5?'#ffd27a':'#ff9a3a',soft);
    const p=[s*.2,.42,-.2];b.vox(u,[0,6,-4,5,0,0],(x,y)=>y<=3+x*.3-max(0,x-4)*2&&y>=-3+abs(x%3-1)*1.2+x*.35?y>2+x*.3-max(0,x-4)*2||!(x%3)?'#15908a':'#ffa64a':null,{p,...soft,move:[LEG,s>0?.5:0,p],flip:s})
   });
   b.line(u,[[0,.2,-.2],[0,.12,-.34],[.04,.14,-.45],[.07,.24,-.48]],t=>.095-.06*t,t=>t>.86?'#ff9a3a':'#1fb5a8',soft);
   [[.95,-.08],[.84,-.2],[.6,-.25],[.42,-.29],[.26,-.33]].forEach(([y,z],i)=>b.vox(.034,[0,0,-1,3,-2,2],(x,k,l)=>abs(l)<=2-max(0,k)*.8?'#ff9a3a':null,{p:[0,y,z],...soft}));
   pair(s=>foot(b,s*.15,.06,.08,'#15908a',s>0?.5:0,[3.2,2.3,4]));arm(b,'#1fb5a8',[.24,.38,.1],.05);torch(b)
  },
  // 15 bee: striped, pale wings, stinger behind
  b=>{
   const cy=.47;
   b.vox(u,[-9,9,-8,8,-11,8],(x,y,z)=>{
    if(!egg(x,y,z+1,8.8,8.4,z<-1?9.6:8.6))return null;const k=floor((z+13)/3.4);
    return z>2?y>6?'#ffe07a':'#ffcf33':k&1?'#3a2a3e':y>5?'#ffe07a':'#ffcf33'
   },{p:[0,cy,0],ao:.14,grain:0});
   const f=front(cy,-u,8.8*u,8.4*u,8.6*u);face(b,f,{y:.52,ex:.12,down:.15,cheek:.215,iris:'#8a5a2e',ink:'#3a2a3e'});
   b.line(.032,[[0,.45,-.4],[0,.43,-.5]],t=>.05-.035*t,()=>'#3a2a3e',soft);
   pair(s=>{
    const p=[s*.1,.77,-.1];b.vox(u,[-1,9,-2,7,0,0],(x,y)=>{const q=((x-4.6)*.8+(y-2.6)*.6)/5.2,w=((y-2.6)*.8-(x-4.6)*.6)/3.1,d=q*q+w*w;return d>1?null:d>.68?['#8fd0f4',.3]:['#e6f8ff',.5]},{p,...soft,move:[LEG,s>0?.5:0,p],flip:s});
    const q=[s*.08,.76,.16];b.line(.03,[[0,0,0],[s*.03,.1,.03],[s*.08,.17,.06]],.022,()=>'#3a2a3e',sway(q,s>0?.3:0));knob(b,[q[0]+s*.085,.95,.23],'#3a2a3e',2.2,{move:[BEND,s>0?.3:0,q]});
    [.08,-.1].forEach((z,i)=>{const p=[s*.13,.2,z];b.line(.036,[[0,0,0],[s*.04,-.1,.01]],.036,()=>'#3a2a3e',{p,...soft,move:[LEG,i*.5,p]})})
   });
   arm(b,'#3a2a3e',[.27,.42,.12],.04);torch(b)
  },
  // 16 penguin: blue coat, white front, beak, flippers and an orange scarf
  b=>{
   const cy=.5,half=[8.2,11,7.8],f=front(cy,0,half[0]*u,half[1]*u,half[2]*u);
   ball(b,[0,cy,0],half,(x,y,z)=>{const X=abs(x);return z>1&&(y<2?X<6.2-max(0,-y-5)*.3:hypot(X-2.9,y-3.4)<3.9)?'#f6fbff':y>7?'#4f78c4':'#34569c'});
   face(b,f,{v:.0235,ex:.11,y:.65,down:.16,cheek:.2,iris:'#3a6cff',ink:'#20356a',mouth:false});
   b.vox(.034,[-3,3,-2,2,-1,4],(x,y,z)=>abs(x)<=3-max(0,z)*.6&&abs(y)<=1.6-max(0,z-1)*.5?y<0?'#e8801c':'#ffab2e':null,{p:[0,.56,.3],...soft});
   b.vox(u,[-10,10,-1,1,-10,10],(x,y,z)=>{const r=hypot(x/1.05,z);return r<9&&r>6.2?(floor(atan2(z,x)*4+20)&1?'#ff6a3a':'#ff8f4a'):null},{p:[0,.43,0],...soft});
   b.vox(u,[-1,1,-5,0,0,1],(x,y)=>y<-4&&!x?null:y&1?'#ff8f4a':'#ff6a3a',{p:[-.14,.4,.315],...soft});
   const p=[-.3,.46,0];b.line(u,[[0,.02,0],[-.08,-.08,.01],[-.1,-.2,.03]],t=>.066-.02*t,()=>'#2a4684',{p,...soft,move:[LEG,0,p]});
   b.vox(u,[-2,2,0,2,-3,0],(x,y,z)=>abs(x)<=2+z*.5&&y<=-z*.6?'#2a4684':null,{p:[0,.16,-.27],...soft});
   pair(s=>foot(b,s*.13,.05,.12,'#ffab2e',s>0?.5:0,[3.1,1.9,4]));arm(b,'#2a4684',[.28,.45,.08],.058);torch(b)
  },
  // 17 frog: wide and low, eyes on top of the head, huge mouth, big feet
  b=>{
   const cy=.37,f=front(cy,0,11*u,7.6*u,9*u);
   ball(b,[0,cy,0],[11,7.6,9],(x,y,z)=>z>1&&y<0&&(x/8)**2+((y+5)/5)**2<1?'#f0ffc4':y>1&&z<1&&(hypot(abs(x)-5,z+4)<1.9||hypot(x,z+1)<1.6)?'#4f9a1e':y>4?'#a8e84a':'#86d02e');
   pair(s=>ball(b,[s*.19,.685,.06],[4.7,4.7,4.5],(x,y)=>y>3?'#a8e84a':'#86d02e'));
   const e=front(.685,.06,4.7*u,4.7*u,4.5*u);
   face(b,f,{v:.026,ex:.19,y:.7,ef:(x,y)=>e(x-(x>0?.19:-.19),y),down:.29,cheek:.3,iris:'#ffb52e',ink:'#2c5210',mouth:false});
   decal(b,.026,['K.............K','KK...........KK','.KKKKKKKKKKKKK.','....KRRRRRK....','.....KKKKK.....'],{K:['#2c5210',.1],R:['#ff6f8c',.4]},0,.4,f);
   pair(s=>{ball(b,[s*.3,.2,-.08],[3.6,4.4,5.4],'#6ab81f');foot(b,s*.25,.05,.17,'#6ab81f',s>0?.5:0,[3.9,1.9,4.2])});
   arm(b,'#86d02e',[.34,.32,.15],.052,.38);torch(b)
  },
  // 18 cube: a stone block with moss on top, a rune behind and loose fists
  b=>{
   const n=(x,y)=>sin(x*12.9+y*78.2)*43758.5%1;
   b.vox(u,[-9,9,-8,9,-8,8],(x,y,z)=>{
    const e=(abs(x)===9)+(y===9||y===-8)+(abs(z)===8);if(e>1)return null;
    const side=abs(z)===8?x:z;if(y>8||y>5+2*abs(sin(side*.9+(abs(z)===8?0:2))))return y>8&&!(floor(x/3)+floor(z/3)&3)?'#9ade5a':'#6cbf45';
    if(z===-8&&(abs(x)+abs(y)===4||!x&&!y))return ['#6ff4ff',.8];
    const crack=abs(x)>5&&z===8&&y+abs(x)===3||abs(x)===9&&(z===y||z===y+1)&&abs(y)<4;
    return crack?'#6c7088':(y+8)%6===0&&e?'#8a8fa8':(floor((side+20)/5)+floor((y+20)/6))&1?'#a4a9c0':'#b4b9ce'
   },{p:[0,.56,0],ao:.18,grain:.03});
   const q=8.3*u,S={Y:['#6ff4ff',.9],W:['#ffffff',1.2],K:['#3c4058',.05]};
   pair(s=>decal(b,.026,['KKKKKKKK','KYYYYYYK','KYWWYYYK','KYWWYYYK','KYYYYYYK','KYYYYYYK','KKKKKKKK'],S,s*.16,.6,()=>q,{move:[BLINK,0,[s*.16,.6,0]]}));
   face(b,()=>q,{y:.6,ex:.16,eyes:false,down:.17,cheek:.265,ink:'#3c4058'});
   pair(s=>b.vox(u,[-3,3,-2,2,-3,3],(x,y,z)=>(abs(x)===3)+(abs(y)===2)+(abs(z)===3)>1?null:'#8a8fa8',{p:[s*.18,.1,.02],...soft,move:[4,s>0?.5:0,[s*.18,.1,.02]]}));
   b.vox(u,[-2,2,-2,2,-2,2],(x,y,z)=>(abs(x)===2)+(abs(y)===2)+(abs(z)===2)>1?null:y>1?'#6cbf45':'#a4a9c0',{p:[-.41,.42,.14],...soft});
   b.vox(u,[-2,2,-2,1,-2,2],(x,y,z)=>(abs(x)===2)+(y===-2)+(abs(z)===2)>1?null:'#a4a9c0',{p:[TX,.42,TZ],...soft});torch(b)
  },
  // 19 star: puffy five pointed star that bobs along, small sparks around it
  b=>{
   const cy=.55,R=a=>{const k=abs(((a/(2*PI)*5+100)%1)-.5)*2;return 6.5+6.2*k**1.4},deep=(x,y)=>{const r=hypot(x,y),q=R(atan2(x,y));return r>q?-1:1.2+4.6*Math.sqrt(max(0,1-(r/q)**2))};
   b.vox(u,[-12,12,-11,13,-6,6],(x,y,z)=>{const d=deep(x,y);if(d<0||abs(z)>d)return null;const r=hypot(x,y)/R(atan2(x,y));return r>.86?['#ffc22e',.35]:z<0?['#ffd84a',.35]:y>5?['#fff6a8',.45]:['#ffec6a',.4]},{p:[0,cy,0],ao:.08,grain:0});
   const f=(x,y)=>{const d=deep(x/u,(y-cy)/u);return max(1.5,d)*u};
   face(b,f,{v:.0225,ex:.105,y:.57,down:.135,cheek:.18,iris:'#ff7ac8',ink:'#7a3a5c'});
   [[.36,.98,-.08],[-.4,.9,.06],[-.34,.2,-.12]].forEach((p,i)=>b.vox(.028,[-2,2,-2,2,-1,1],(x,y,z)=>abs(x)+abs(y)+abs(z)*2<3?['#ff9ad8',.7]:null,{p,...soft,edge:false,move:[LAMP,i/3]}));
   arm(b,['#ffd84a',.35],[.24,.44,.08],.045);torch(b)
  }
 ]
};
// The same fifteen in big pixels, for 'Detailed guardians' off. box and grow are the tools of guardian() in render3d.js.
const plainGhost=(i,box,grow,blob)=>{
 const {abs,cos,sin,PI}=Math,pair=f=>{for(const s of [-1,1])f(s)};
 const eyes=(x,y,z,c='#ffffff',w=.13)=>pair(s=>{box(w,w*1.25,.05,s*x,y,z,c,1);box(w*.5,w*.7,.05,s*x*.95,y-.01,z+.025,'#1a1030',0)}),smile=(y,z,c='#24102e',w=.2)=>box(w,.05,.05,0,y,z,c,0);
 const feet=(c,x=.16)=>pair(s=>box(.16,.1,.2,s*x,.06,.08,c,.3)),all=(a,b,c,y,f,z)=>grow(blob(a,b,c,typeof f==='function'?f:()=>[f,.35]),y,z);
 [()=>{all(3.3,3.6,3.3,.33,'#fff0d2');all(5.5,2.6,5.3,.76,(x,y,z)=>[(x*3+z*5+y+40)%7?'#ee4457':'#fff6ec',.4]);eyes(.11,.4,.27);smile(.27,.28);feet('#d9b98e',.13)},
  ()=>{box(.7,.5,.54,0,.6,0,'#4fcfc8',.4);box(.58,.36,.05,0,.6,.27,'#1d3358',.1);eyes(.15,.64,.29,'#22d8ff',.11);smile(.49,.3,'#8ffcff');box(.44,.24,.38,0,.27,0,'#a9b8cc');pair(s=>{box(.16,.18,.54,s*.22,.1,0,'#3c4868',.2);box(.07,.16,.16,s*.38,.62,0,'#a9b8cc')});box(.04,.16,.04,0,.92,0,'#8796b0');box(.12,.12,.12,0,1.03,0,'#ff5a5a',1.6)},
  ()=>{all(5.3,3.4,5,.66,(x,y)=>[y>1?'#d9c4ff':'#a486f8',.7]);eyes(.13,.68,.38);smile(.53,.39);for(let k=0;k<6;k++){const a=k*PI/3;box(.06,.42,.06,cos(a)*.22,.26,sin(a)*.22,k&1?'#f4ecff':'#b596ff',.7,sin(a)*.2,0,-cos(a)*.2)}},
  ()=>{all(5.3,2.8,3.8,.34,(x,y)=>[y<-1?'#ffd0a0':'#f56a2c',.4]);pair(s=>{box(.06,.2,.06,s*.13,.6,.1,'#f56a2c');for(const z of [-.2,0,.18])box(.08,.3,.08,s*.42,.16,z-.04,'#c9481c',.3,0,0,s*.4)});eyes(.13,.74,.13,'#ffffff',.14);smile(.33,.31);box(.24,.14,.14,-.4,.56,.16,'#ff8a4a');box(.08,.16,.14,-.49,.69,.16,'#ff8a4a');box(.08,.16,.14,-.32,.69,.16,'#ff8a4a')},
  ()=>{box(.4,.18,.84,0,.1,-.02,'#f0c48e');all(2.8,5,5,.58,(x,y,z)=>[['#ef5f95','#ff9cc0','#a8326c'][Math.floor(Math.hypot(y,z))%3],.4],-.14);all(3.1,3.1,2.6,.36,'#ffdcae',.22);eyes(.11,.42,.42,'#ffffff',.11);smile(.28,.43);pair(s=>{box(.04,.22,.04,s*.15,.64,.27,'#ffdcae',.3,0,0,-s*.2);box(.09,.09,.09,s*.18,.77,.28,'#ffe46a',.8)})},
  ()=>{all(4.2,4,3.8,.5,'#54388a');pair(s=>{box(.16,.3,.08,s*.2,.88,-.02,'#54388a',.3,0,0,-s*.15);box(.08,.2,.03,s*.2,.87,.03,'#ff8fb4',.4,0,0,-s*.15);box(.26,.34,.05,s*.38,.56,-.12,'#7a4cc2',.4,0,0,s*.25);box(.05,.09,.04,s*.07,.34,.31,'#ffffff',1)});eyes(.13,.56,.29);smile(.4,.3)},
  ()=>{all(4.5,4.8,4.3,.68,'#f2f6ff');all(4.6,2.8,4.4,.42,'#dfe9ff');for(let k=0;k<7;k++){const a=k*PI*2/7;box(.14,.2,.14,cos(a)*.28,.17,sin(a)*.27,k&1?'#c9d8f8':'#f2f6ff',.5)}pair(s=>box(.11,.2,.05,s*.12,.72,.33,'#27305e',0));smile(.5,.34,'#27305e',.14)},
  ()=>{all(3.5,5.6,3.5,.6,(x,y,z)=>[(x+z+20)&1?'#3cc074':'#2cae66',.4]);box(.68,.1,.68,0,.28,0,'#e88a5a');box(.56,.2,.56,0,.15,0,'#c9683c');box(.18,.13,.13,-.33,.54,0,'#3cc074');box(.13,.3,.13,-.4,.68,0,'#3cc074');box(.24,.08,.24,0,1.06,0,'#ff6fae',.7);box(.1,.12,.1,0,1.08,0,'#ffe46a',1);eyes(.11,.68,.26,'#ffffff',.11);smile(.5,.28)},
  ()=>{all(5.4,4.3,5.2,.43,(x,y,z)=>[Math.round(Math.atan2(x,z)*10/PI+20)%3?'#ff8a1e':'#d9640f',.42]);box(.1,.2,.1,0,.84,0,'#4f9a3a',.3,0,0,.3);box(.22,.04,.14,.13,.8,0,'#6fc84a',.4);pair(s=>{box(.17,.07,.05,s*.16,.5,.4,'#ffc02e',1.6);box(.09,.08,.05,s*.16,.56,.4,'#fff07a',1.6)});box(.36,.08,.05,0,.3,.4,'#fff07a',1.6);feet('#4f9a3a',.18)},
  ()=>{all(3.5,3.3,3.3,.3,(x,y,z)=>[z>1&&abs(x)<3?'#ffe9b0':'#1fb5a8',.4]);all(4.1,3.2,3.6,.68,'#27c8b8',.05);box(.34,.16,.16,0,.56,.34,'#7ff0dc');pair(s=>{box(.09,.24,.09,s*.2,.98,-.06,'#ff9a3a',.5,-.3,0,-s*.2);box(.24,.24,.04,s*.34,.48,-.2,'#ffa64a',.4,0,0,s*.3)});box(.16,.16,.3,0,.14,-.36,'#1fb5a8');for(const [y,z] of [[.96,-.1],[.8,-.24],[.42,-.3]])box(.06,.14,.12,0,y,z,'#ff9a3a',.5);eyes(.14,.74,.33);feet('#15908a')},
  ()=>{all(4.3,4.1,4.9,.47,(x,y,z)=>[z<2&&(z+20)%3===0?'#3a2a3e':'#ffcf33',.42]);pair(s=>{box(.3,.2,.04,s*.24,.88,-.1,'#e6f8ff',.9,0,0,s*.5);box(.04,.2,.04,s*.11,.87,.2,'#3a2a3e',.1,.2,0,-s*.3)});box(.06,.06,.16,0,.45,-.44,'#3a2a3e',.1);eyes(.13,.54,.35);smile(.38,.36)},
  ()=>{all(4,5.4,3.8,.5,(x,y,z)=>[z>1&&abs(x)<3&&y<4?'#f6fbff':'#34569c',.4]);eyes(.12,.68,.27,'#ffffff',.11);box(.18,.1,.16,0,.56,.33,'#ffab2e',.6);box(.68,.11,.64,0,.43,0,'#ff6a3a',.5);pair(s=>box(.08,.32,.18,s*.36,.38,0,'#2a4684',.3,0,0,s*.3));feet('#ffab2e',.13)},
  ()=>{all(5.4,3.6,4.5,.36,(x,y,z)=>[z>2&&y<0?'#f0ffc4':y>1&&(x*3+z*5+40)%7===0?'#4f9a1e':'#86d02e',.4]);pair(s=>{box(.28,.28,.26,s*.19,.7,.04,'#86d02e');box(.2,.16,.34,s*.34,.12,.06,'#6ab81f')});eyes(.19,.72,.17,'#ffffff',.17);smile(.38,.36,'#2c5210',.46)},
  ()=>{box(.72,.6,.64,0,.52,0,'#a9aec4',.35);box(.74,.13,.66,0,.87,0,'#6cbf45',.4);box(.2,.2,.04,0,.55,-.32,'#6ff4ff',1.4,0,0,.78);pair(s=>{box(.17,.14,.05,s*.17,.6,.32,'#6ff4ff',1.5);box(.22,.18,.26,s*.18,.1,.02,'#8a8fa8')});smile(.41,.32,'#3c4058');box(.19,.19,.19,-.45,.42,.14,'#a4a9c0')},
  ()=>{const c=[];for(let x=-6;x<7;x++)for(let y=-6;y<7;y++){const k=abs(((Math.atan2(x,y)/(2*PI)*5+100)%1)-.5)*2,r=Math.hypot(x,y),q=3.2+3.1*k**1.4;if(r<=q)for(let z=-2;z<3;z++)if(abs(z)<=(r/q<.55?2:1))c.push([x,y,z,r/q>.8?'#ffc22e':'#ffec6a',.7])}grow(c,.55);eyes(.11,.6,.18,'#ffffff',.11);smile(.46,.19,'#7a3a5c',.15)}
 ][i-5]()
};
