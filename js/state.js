let state='MENU',round,choice=1,level=1; // level is the round number, starting at 1
function read(k,fallback){
 try{return JSON.parse(localStorage.getItem('pixelpanic.space3d.'+k))??fallback}catch{return fallback}
}
function save(k,v){try{localStorage.setItem('pixelpanic.space3d.'+k,JSON.stringify(v))}catch{}}
let scores=read('scores',[]);
function fresh(type){
 const start=sample(carve());
 const d=[0,3,2,1].find(d=>graph[start][d]!=null); // face an open corridor
 return {level,p:{...actor(start,type),d,wish:null,then:null,after:null,turned:null,ox:0,oy:0,cool:0,active:0,flash:0,shield:false,shieldLeft:0,safe:0,late:0},foes:spawn(start),time:0,ready:3,
 shield:null,gems:new Set(),flights:[],used:new Set(),taken:0,score:0,combo:0,last:-10,warn:0,shake:0,near:false,particles:[],end:0};
}


