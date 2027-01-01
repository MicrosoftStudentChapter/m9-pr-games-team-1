// The floor lights up where the runner has been, drawn by lit() in js3d/render3d.js.
// Only times are stored here, one pixel per tile. The shader does the rest, so it is sent only for a new tile.
let floorFrame;
{
 const map=shared.litMap.value,data=map.image.data;map.needsUpdate=true;
 // orange and pink are close to the red danger light, so they are softer on the floor
 const tones={4:'#ffc65c',2:'#ff8ccb'};
 let own=null,size=0,here=-1;
 const clear=r=>{data.fill(-1);own=r;size=0;here=-1;map.needsUpdate=true};
 floorFrame=()=>{
  const r=round;if(!r)return;
  if(r!==own||r.lit.size<size)clear(r);
  if(r.lit.size!==size){
   size=r.lit.size;map.needsUpdate=true;
   for(const [n,at] of r.lit)if(data[n*4]<0)data[n*4]=data[n*4+1]=at
  }
  // back on a tile that is already lit: it gets a little brighter for a moment
  const n=id(Math.round(r.p.x),Math.round(r.p.y));
  if(n!==here){here=n;if(data[n*4]>=0&&r.time-data[n*4]>.5){data[n*4+1]=r.time;map.needsUpdate=true}}
  const slow=calm.matches,won=state==='WON';
  shared.litOn.value=setting('floorGlow')?slow?2:1:0;
  shared.litNow.value=r.time+r.end;
  shared.litTone.value.set(tones[r.p.hero]||heroes[r.p.hero][2]);
  // won: a soft wave from the runner over everything it has lit
  shared.litWave.value.set(r.p.x,r.p.y,slow?99:r.end*13,won?slow?Math.min(1,r.end):Math.min(1,r.end*6):0)
 };
 onSetting(k=>{if(k==='floorGlow')dirty=true});
 scenery.push({frame(t,dt,r){if(!r&&own){clear(null);shared.litOn.value=0}}})
}
