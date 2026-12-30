// mini map. maze and rim are painted once, then only moved and turned
const mapEl=$('#map'),mapPen=mapEl.getContext('2d'),mazeLayer=document.createElement('canvas'),rimLayer=document.createElement('canvas');
const radarTiles=5.5; // radar radius in tiles
let mapMode,mapRound,mapStale=true;
const blend=(a,b,k)=>'rgb('+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k))+')';
const mapInner=()=>mapEl.width/2*.88,mapBorder=()=>mapEl.width*.022;

function fitMap(){
 const m=setting('map');mapMode=m==='off'||m==='full'?m:'radar';
 mapEl.className=mapMode;
 const s=devicePixelRatio||1,w=Math.round(mapEl.clientWidth*s),h=Math.round(mapEl.clientHeight*s);
 if(mapMode==='off'||!w)return;
 if(mapEl.width!==w||mapEl.height!==h){mapEl.width=w;mapEl.height=h}
 mapStale=true;
 // resize clears the canvas
 if(round)drawMap(round,last)
}
function paintMaze(type,u){
 const th=themes[type],g=mazeLayer.getContext('2d');
 mazeLayer.width=Math.ceil(W*u);mazeLayer.height=Math.ceil(H*u);
 g.fillStyle=blend(th.bg,'#000000',.25);g.fillRect(0,0,W*u,H*u);
 g.beginPath();
 for(const n of paths){
  const x=(n%W+.5)*u,y=((n/W|0)+.5)*u;
  for(let d=0;d<2;d++)if(graph[n][d]!=null){g.moveTo(x,y);g.lineTo(x+dirs[d][0]*u,y+dirs[d][1]*u)}
 }
 // corridors look like roads
 g.lineCap=g.lineJoin='round';
 g.lineWidth=u*.86;g.strokeStyle=th.top;g.stroke();
 g.lineWidth=u*.62;g.strokeStyle=blend(th.bg,th.top,.42);g.stroke()
}
function paintRim(type){
 const th=themes[type],w=mapEl.width,h=mapEl.height,g=rimLayer.getContext('2d');
 rimLayer.width=w;rimLayer.height=h;
 const metal=g.createLinearGradient(0,0,w*.6,h);
 metal.addColorStop(0,'#f4f6ff');metal.addColorStop(.3,'#8d93b4');metal.addColorStop(.5,'#d5d9ee');metal.addColorStop(.75,'#565b7c');metal.addColorStop(1,'#a9aeca');
 if(mapMode==='full'){
  const b=mapBorder();g.strokeStyle='#0a0920';g.lineWidth=b*2;g.beginPath();g.roundRect(0,0,w,h,b*2.4);g.stroke();
  g.strokeStyle=metal;g.lineWidth=b*.62;g.beginPath();g.roundRect(b*.45,b*.45,w-b*.9,h-b*.9,b*2);g.stroke();return
 }
 const c=w/2,R=mapInner(),ring=(r,width,style)=>{g.strokeStyle=style;g.lineWidth=width;g.beginPath();g.arc(c,c,r,0,7);g.stroke()};
 const soft=g.createRadialGradient(c,c,R*.78,c,c,R);
 soft.addColorStop(0,'#04031200');soft.addColorStop(1,'#040312d9');
 g.fillStyle=soft;g.beginPath();g.arc(c,c,R,0,7);g.fill();
 const band=c-R;
 ring(R+band*.5,band*.98,'#0a0920');ring(R+band*.55,band*.62,metal);ring(R+band*.1,Math.max(1,band*.14),th.top);
 // rivets
 g.fillStyle='#2b2e4a';
 for(let i=0;i<12;i++){const a=(i+.5)*Math.PI/6;g.beginPath();g.arc(c+Math.cos(a)*(R+band*.55),c+Math.sin(a)*(R+band*.55),band*.11,0,7);g.fill()}
}
// This frame's view: centre in pixels, centre in tiles, tile size, turn, clamp radius and blip size.
const view={cx:0,cy:0,px:0,py:0,u:1,cos:1,sin:0,max:Infinity,s:1};
// Crystal and shield, stuck to the rim when far. There the crystal is bigger, pulses and points outwards.
function itemBlip(n,color,shield,t){
 const g=mapPen,v=view;
 const mx=(n%W+.5-v.px)*v.u,my=((n/W|0)+.5-v.py)*v.u;
 let dx=mx*v.cos-my*v.sin,dy=mx*v.sin+my*v.cos,s=v.s*1.15;
 const d=Math.hypot(dx,dy);
 const far=d>v.max;
 if(far){const k=(v.max-(shield?0:v.s*.9))/d;dx*=k;dy*=k;s=v.s*(shield?.85:1.2+.12*Math.sin(t*6))}
 const x=v.cx+dx,y=v.cy+dy;
 if(far&&!shield){
  g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));g.beginPath();g.moveTo(v.s*2.5,0);g.lineTo(v.s*1.2,v.s*.95);g.lineTo(v.s*1.2,-v.s*.95);g.closePath();
  g.lineJoin='round';g.lineWidth=v.s*.5;g.strokeStyle='#05040f';g.stroke();g.fillStyle='#fff';g.fill();g.restore()
 }
 g.beginPath();
 if(shield){
  s*=1.15;g.moveTo(x,y-s);g.lineTo(x+s*.9,y-s*.65);g.quadraticCurveTo(x+s*.95,y+s*.55,x,y+s*1.1);g.quadraticCurveTo(x-s*.95,y+s*.55,x-s*.9,y-s*.65)
 }else{g.moveTo(x,y-s);g.lineTo(x+s*.8,y);g.lineTo(x,y+s);g.lineTo(x-s*.8,y)}
 g.closePath();
 g.lineWidth=s*.75;g.strokeStyle='#05040f';g.stroke();g.lineWidth=s*.3;g.strokeStyle='#fff';g.stroke();g.fillStyle=color;g.fill()
}
function drawMap(r,t){
 if(mapMode==='off'||!mapEl.width)return;
 const g=mapPen,v=view,w=mapEl.width,h=mapEl.height,full=mapMode==='full',type=r.p.type;
 const R=mapInner(),edge=full?mapBorder():0,u=full?(w-edge*2)/W:R/radarTiles;
 if(mapStale||mapRound!==r){mapStale=false;mapRound=r;paintMaze(type,u);paintRim(type)}
 // yaw Math.PI looks north, so nothing to turn there
 const turn=!full&&setting('mapRotate')!==false?yaw-Math.PI:0,cos=v.cos=Math.cos(turn),sin=v.sin=Math.sin(turn);
 const cx=v.cx=w/2,cy=v.cy=h/2,px=v.px=full?W/2:r.p.x+.5,py=v.py=full?H/2:r.p.y+.5,s=v.s=full?u*.62:R*.095;
 v.u=u;v.max=full?Infinity:R-s*.7;
 g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.clearRect(0,0,w,h);
 g.save();g.beginPath();
 if(full)g.roundRect(edge*.5,edge*.5,w-edge,h-edge,edge*2);else g.arc(cx,cy,R+1,0,7);
 g.clip();g.fillStyle='#040312';g.fillRect(0,0,w,h);
 g.translate(cx,cy);g.rotate(turn);g.drawImage(mazeLayer,-px*u,-py*u);
 g.restore();
 g.drawImage(rimLayer,0,0);
 if(!full){
  // N on the rim
  const q=(R+w/2)/2,nx=cx+sin*q,ny=cy-cos*q,b=w*.052;
  g.fillStyle='#0a0920';g.beginPath();g.arc(nx,ny,b,0,7);g.fill();
  g.fillStyle='#fff';g.font='bold '+Math.round(b*1.6)+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('N',nx,ny+b*.1)
 }
 if(r.shield!=null)itemBlip(r.shield,'#7fd6ff',true,t);
 if(setting('mapCrystals')){
  let k=-1;
  for(const n of r.used){
   k++;
   let flying=false;for(let i=0;i<r.flights.length;i++)if(r.flights[i].n===n)flying=true;
   // blink while landing
   if(flying?Math.floor(t*10)%2:r.gems.has(n))itemBlip(n,crystals[k][3],false,t)
  }
 }
 // guardians on top
 if(setting('mapEnemies'))for(let i=0;i<r.foes.length;i++){
  const e=r.foes[i],dx=(e.x+.5-px)*u,dy=(e.y+.5-py)*u;
  if(!full&&Math.hypot(dx,dy)>R-s*.6)continue;
  const x=cx+dx*cos-dy*sin,y=cy+dx*sin+dy*cos,k=(t*1.6+i*.33)%1;
  g.globalAlpha=(1-k)*.8;g.strokeStyle='#ff2d3f';g.lineWidth=s*.35;g.beginPath();g.arc(x,y,s*(.9+k*1.1),0,7);g.stroke();
  g.globalAlpha=1;g.fillStyle='#ff1f38';g.strokeStyle='#05040f';g.lineWidth=s*.4;
  g.beginPath();g.arc(x,y,s*(.88+.1*Math.sin(t*10+i*2)),0,7);g.stroke();g.fill();
  g.fillStyle='#fff';g.beginPath();g.arc(x,y,s*.3,0,7);g.fill()
 }
 // runner, turns smoothly with the model
 g.save();g.translate(cx+(r.p.x+.5-px)*u,cy+(r.p.y+.5-py)*u);g.rotate(turn+Math.PI-(hero?hero.g.rotation.y:face(r.p.d)));
 const a=full?s*1.35:s*1.25;
 g.beginPath();g.moveTo(0,-a*1.15);g.lineTo(a*.85,a*.85);g.lineTo(0,a*.4);g.lineTo(-a*.85,a*.85);g.closePath();
 g.lineJoin='round';g.lineWidth=a*.5;g.strokeStyle='#05040f';g.stroke();g.fillStyle='#fff';g.fill();
 g.restore()
}
onSetting(k=>{if(k==='map')fitMap()});
new ResizeObserver(fitMap).observe(mapEl);window.addEventListener('resize',fitMap);
fitMap();
