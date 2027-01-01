// The coins on the corners: models, turning and the little pop. Two draw calls at most.
let coinsFrame;
{
 // o = rim, l = light edge, g = face, s = star
 const art=['...ooooo...','..olllllo..','.olgggggdo.','olgggsgggdo','olggsssggdo','olsssssssdo','olggsssggdo','olggsgsggdo','.olgggggdo.','..odddddo..','...ooooo...'];
 // two sets of gold: with its own light for dark arenas, with a deeper rim for bright ones
 const coin=(tones,glow)=>voxels(art.flatMap((row,j)=>[...row].flatMap((s,i)=>s==='.'?[]:[-.5,.5].map(z=>[i-5,5-j,z,tones[s],glow[s]]))),.0385);
 const night=coin({o:'#d98a1c',l:'#ffe7a0',g:'#ffc53d',d:'#f2a92c',s:'#fff3c4'},{o:.25,l:.45,g:.4,d:.35,s:.6});
 const sunny=coin({o:'#a85a08',l:'#ffdf7a',g:'#ffb81f',d:'#ee9a12',s:'#fff6cf'},{o:.1,l:.3,g:.3,d:.25,s:.45});
 const most=480,all=new THREE.InstancedMesh(night,pickMat,most+6),sparks=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({color:'#fff0b8',fog:false}),48);
 for(const m of [all,sparks]){m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);m.onBeforeRender=()=>{if(!round)m.count=0}}
 const bigger=1.75; // the 20 point ones
 const tile=new Int16Array(most),grow=new Float32Array(most),far=new Float32Array(most);
 const pops=Array.from({length:6},()=>({x:0,y:0,age:9,size:1,a:0}));
 const unit=k=>k<0?0:k>1?1:k,out=k=>1-(1-k)**3;
 let seen=null,last=null,n=0,time=0,shown=false,next=0;
 // turned around the upright axis, written straight into the buffer
 const place=(m,x,y,z,s,a)=>{
  const e=m.instanceMatrix.array,i=m.count++*16,c=Math.cos(a)*s,d=Math.sin(a)*s;
  e[i]=c;e[i+1]=0;e[i+2]=-d;e[i+3]=0;e[i+4]=0;e[i+5]=s;e[i+6]=0;e[i+7]=0;e[i+8]=d;e[i+9]=0;e[i+10]=c;e[i+11]=0;e[i+12]=x;e[i+13]=y;e[i+14]=z;e[i+15]=1
 };
 const turnOf=(x,y,slow)=>{if(slow)return yaw+Math.PI;const a=time*1.3-(x+y)*.3;return a-.3*Math.sin(2*a)}; // stays a little longer on the face
 const waveOf=(x,y,slow)=>.38+(slow?0:.045*Math.sin(time*2.4-(x+y)*.6));
 function start(r){
  seen=r;last=r.coinAt;n=0;shown=false;for(const q of pops)q.age=9;
  for(const k of r.coins){if(n>=most)break;const x=k%W,y=k/W|0;tile[n]=k;far[n++]=Math.hypot(x-r.p.x,y-r.p.y)}
 }
 // another thing waits or lands on this tile
 const taken=(r,k)=>{if(r.shield===k||r.gems.has(k))return true;for(let i=0;i<r.flights.length;i++)if(r.flights[i].n===k)return true;return false};
 coinsFrame=(t,dt)=>{
  const r=round;all.count=sparks.count=0;
  if(!r){seen=null;return}
  if(seen!==r)start(r);
  time+=dt;
  const on=setting('coins'),slow=calm.matches,bits=setting('popBits'),low=setting('quality')==='low';
  if(r.coinAt!==last){
   last=r.coinAt;
   if(last&&on){
    const k=last[0];let size=0;for(let i=0;i<n;i++)if(tile[i]===k)size=grow[i];
    if(size>.3){const q=pops[next++%pops.length];q.x=k%W;q.y=k/W|0;q.age=0;q.size=size*(bigCoin(r,k)?1.4:1);q.a=turnOf(q.x,q.y,slow)}
   }
  }
  if(!on){shown=false;for(const q of pops)q.age=9;return}
  all.geometry=shared.day.value>.5?sunny:night;
  // the end: after the replay of a catch, else at once
  const over=r.caught?(hasReplay(r)?(r.replay-1.7)/.3:(r.end-hitPause)/.4):r.end/.45,left=1-unit(over)**2,begun=3-r.ready-.25,ease=1-Math.exp(-dt*9);
  if(left>0)for(let i=0;i<n;i++){
   const k=tile[i];if(!r.coins.has(k))continue;
   const want=taken(r,k)?0:1;grow[i]=shown?grow[i]+(want-grow[i])*ease:want;
   const b=unit((begun-far[i]*.075)/.4),s=grow[i]*left*(slow?b:out(b)*(1+.35*Math.sin(Math.PI*b)*b)),large=bigCoin(r,k);
   if(s<.02)continue;
   const x=k%W,y=k/W|0;large?place(all,x,waveOf(x,y,slow)+.06,y,s*bigger*(slow?1:1+.07*Math.sin(time*5)),turnOf(x,y,slow)):place(all,x,waveOf(x,y,slow),y,s,turnOf(x,y,slow))
  }
  shown=true;
  const p=r.p,many=low?4:6;
  for(const q of pops){
   const life=bits?.35:.14;if(q.age>=life)continue;
   q.age+=dt;const k=unit(q.age/life);if(k>=1)continue;
   if(!bits||slow){place(all,q.x,waveOf(q.x,q.y,slow),q.y,q.size*(1-k),q.a);continue}
   // the runner is fast, so the pop travels along
   const h=out(k);place(all,p.x,.85+.8*h,p.y,q.size*.9*(1-k*k*k),q.a+h*9);
   for(let i=0;i<many;i++){const a=(i+.5)/many*Math.PI*2+yaw,d=.2+.3*h;place(sparks,p.x+Math.cos(a)*Math.cos(yaw)*d,.85+.8*h+Math.sin(a)*d,p.y-Math.cos(a)*Math.sin(yaw)*d,.07*(1-k*k),yaw)}
  }
  if(all.count)all.instanceMatrix.needsUpdate=true;if(sparks.count)sparks.instanceMatrix.needsUpdate=true
 }
}
