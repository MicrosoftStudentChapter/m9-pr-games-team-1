const test=require('node:test'),assert=require('node:assert/strict'),{load}=require('./load.js');
// A pretend AudioContext that remembers sources and connections.
function rig(){
 const made=[],timers=[];
 class Node{
  constructor(kind){this.kind=kind;this.to=new Set();made.push(this);
   for(const k of ['gain','frequency','delayTime','pan'])this[k]={value:1,setValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(v){this.value=v}}}
  connect(n){this.to.add(n)}disconnect(){this.to.clear()}start(at){this.at=at}stop(at){this.end=at}
 }
 class AudioContext{
  constructor(){this.currentTime=0;this.sampleRate=100;this.state='running';this.destination=new Node('destination')}
  createBuffer(){return {getChannelData:()=>new Float32Array(100)}}resume(){}
 }
 for(const k of ['Oscillator','BufferSource','Gain','BiquadFilter','Delay','DynamicsCompressor','StereoPanner'])AudioContext.prototype['create'+k]=()=>new Node(k);
 const {run}=load({globals:{AudioContext,setTimeout:f=>timers.push(f)}});run('unlock()');
 const ac=run('ac');
 return {run,made,ac,
  advance(t){ac.currentTime=t;for(const n of made)if(n.end<=t&&!n.done){n.done=true;n.onended?.()}for(const f of timers.splice(0))f()},
  // Sources still sounding with a live route to the speakers.
  heard(){const out=n=>n===ac.destination||n!==run('echo')&&[...n.to].some(out)||n===run('echo');return made.filter(n=>n.at!=null&&n.end>ac.currentTime&&out(n))}}
}
test('every sound plays, including the shield',()=>{
 const {run,made}=rig();run('round=fresh(1)');
 for(const k of ['boom','lob','land','ui','count','go','power','panic','win','lose','gem','step','warn','shield','shieldbreak','shieldend','shieldtick']){
  const before=made.length;run(`fx('${k}',1,round.foes[0])`);assert.ok(made.length>before,k)
 }
});
test('music drones and the alarm stop when the round ends or pauses',()=>{
 for(const end of ['WON','LOST','PAUSED']){
  const {run,advance,heard}=rig();
  run(`round=fresh(1);round.time=50;round.taken=8;state='PLAYING';fx('panic');musicTick()`);assert.ok(heard().length>5);
  run(`state='${end}';musicTick()`);advance(.3);
  assert.equal(heard().length,0,end);
  run(`state='PLAYING';musicTick()`);assert.ok(heard().length>0)
 }
});
test('the alarm still sounds with music off',()=>{
 const {run,heard}=rig();run(`music=false;round=fresh(1);state='PLAYING';fx('panic');musicTick()`);assert.equal(heard().length,5)
});
test('finished sounds leave nothing connected',()=>{
 const {run,made,advance}=rig();run('round=fresh(1)');
 const live=()=>made.filter(n=>['Gain','StereoPanner'].includes(n.kind)&&n.to.size).length,before=live();
 for(let i=0;i<20;i++)run(`fx('warn',1,round.foes[0]);fx('gem');fx('step')`);
 assert.ok(live()>before);advance(5);assert.equal(live(),before)
});

test('warnings come from the side the guardian is on, for every camera heading',()=>{
 const {run,made}=rig();run('round=fresh(1)');
 const p=run('round.p'),dirs=run('dirs'),pan=(d,side)=>{
  const [fx,fz]=dirs[d],[x,y]=dirs[side];run(`yaw=${Math.atan2(fx,fz)}`);
  run(`fx('warn',1,{x:${p.x+3*x},y:${p.y+3*y}})`);return made.filter(n=>n.kind==='StereoPanner').at(-1).pan.value
 };
 for(let d=0;d<4;d++){
  assert.ok(pan(d,(d+1)%4)>.99);assert.ok(pan(d,(d+3)%4)<-.99);assert.ok(Math.abs(pan(d,d))<.01)
 }
});
test('an unknown sound is silent and never throws',()=>{
 const {run,made}=rig();run('round=fresh(1)');const before=made.length;
 for(const k of ['nope','','toString','constructor','__proto__',undefined,null])run('fx')(k);
 assert.equal(made.length,before)
});
