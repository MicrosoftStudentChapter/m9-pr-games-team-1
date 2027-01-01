let state='MENU',round,choice=1,power=1,level=1; // level is the round number, starting at 1
function read(k,fallback){
 try{return JSON.parse(localStorage.getItem('pixelpanic.space3d.'+k))??fallback}catch{return fallback}
}
function save(k,v){try{localStorage.setItem('pixelpanic.space3d.'+k,JSON.stringify(v))}catch{}}
let scores=read('scores',[]);
// daily: the same maze, starts and shield for everybody that day. day is for the tests
// type is the ability, hero the runner
function fresh(type,day,hero=type){
 const daily=setting('maze')==='daily'&&state!=='DEMO',source=daily?numbers(dailySeed(level,day)):()=>Math.random();
 return using(source,()=>{
  const show=state==='DEMO',size=!show&&mapSizes[setting('mapSize')]?setting('mapSize'):'normal',hard=!show&&difficulties[setting('difficulty')]?setting('difficulty'):'normal';
  const map=pickMap(setting('mapStyle'),daily),start=sample(carve(map,size));
  const coins=new Set(bends().filter(n=>n!==start)); // one on every corner, a collected one is gone for the round
  const bigCoins=new Set(spreadOut(coins,{big:6,huge:8}[size]||4));
  const d=[0,3,2,1].find(d=>graph[start][d]!=null); // face an open corridor
  return {level,map,size,hard,twin:null,rand:source,p:{...actor(start,type),hero,d,wish:null,turned:null,side:null,sinceTurn:9,stopped:false,bump:0,ox:0,oy:0,cool:0,active:0,flash:0,shield:false,shieldLeft:0,safe:0,late:0},foes:spawn(start,guardCount(size,hard)),time:0,ready:3,
  shield:null,gems:new Set(),flights:[],used:new Set(),taken:0,score:0,combo:0,mult:1,multLeft:0,last:-10,nearAt:-10,nearPoints:0,
  warn:0,beat:0,shake:0,near:false,coins,coinsAll:coins.size,coinsGot:0,bigCoins,coinScore:0,lit:new Map([[start,0]]),trail:[],replay:null,caught:false,particles:[],end:0}
 })
}
