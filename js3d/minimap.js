// mini map, smooth look. maze and rim are painted once, then only moved and turned. the pixel look is at the end
const mapEl=$('#map'),mapPen=mapEl.getContext('2d'),mazeLayer=document.createElement('canvas'),rimLayer=document.createElement('canvas');
const radarTiles=5.5; // radar radius in tiles
let mapMode,mapArena,mapRound,mapSize=0,mapStale=true,pix=null; // pix: the small picture of the pixel look
const blend=(a,b,k)=>'rgb('+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k))+')';
const mapInner=()=>mapEl.width/2*.88,mapBorder=()=>mapEl.width*.022;

function fitMap(){
 mapSize=mazeSize();
 const m=setting('map');mapMode=m==='off'||m==='full'?m:'radar';
 const pixel=setting('mapLook')!=='smooth';mapEl.className=mapMode+(pixel?' pixel':'');
 mapEl.style.width=mapEl.style.height='';
 if(mapMode!=='off'&&pixel)return fitPixels();
 const s=devicePixelRatio||1,w=Math.round(mapEl.clientWidth*s),h=Math.round(mapEl.clientHeight*s);
 pix=null;
 if(mapMode==='off'||!w)return;
 if(mapEl.width!==w||mapEl.height!==h){mapEl.width=w;mapEl.height=h}
 mapStale=true;
 // resize clears the canvas
 if(round)drawMap(round,last)
}
function paintMaze(u){
 const th=arenaNow(),g=mazeLayer.getContext('2d');
 mazeLayer.width=Math.ceil(cols*u);mazeLayer.height=Math.ceil(rows*u);
 g.fillStyle=blend(th.bg,'#000000',.25);g.fillRect(0,0,cols*u,rows*u);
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
function paintRim(){
 const th=arenaNow(),w=mapEl.width,h=mapEl.height,g=rimLayer.getContext('2d');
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
 // the full map has the shape of the maze
 if(mapMode==='full'&&mapSize!==mazeSize())return fitMap();
 if(pix)return drawPixels(r,t);
 const g=mapPen,v=view,w=mapEl.width,h=mapEl.height,full=mapMode==='full';
 const R=mapInner(),edge=full?mapBorder():0,u=full?Math.min((w-edge*2)/cols,h/rows):R/radarTiles;
 if(mapStale||mapRound!==r||mapArena!==arenaNow()){mapStale=false;mapRound=r;mapArena=arenaNow();paintMaze(u);paintRim()}
 // yaw Math.PI looks north, so nothing to turn there
 const turn=!full&&setting('mapRotate')!==false?yaw-Math.PI:0,cos=v.cos=Math.cos(turn),sin=v.sin=Math.sin(turn);
 const cx=v.cx=w/2,cy=v.cy=h/2,px=v.px=full?cols/2:r.p.x+.5,py=v.py=full?rows/2:r.p.y+.5,s=v.s=full?u*.62:R*.095;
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
  for(const n of r.gems)itemBlip(n,crystals[kindOf(r,n)][3],false,t);
  // blink while landing
  if(Math.floor(t*10)%2)for(const f of r.flights)itemBlip(f.n,crystals[kindOf(r,f.n)][3],false,t)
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

// Pixel look: a picture of about 70 by 70 pixels, blown up with hard edges.
// Every pixel asks the painted maze what lies under it, so there are never half colours.
const ink=c=>{const n=parseInt(c.slice(1),16);return (255<<24|(n&255)<<16|(n>>8&255)<<8|n>>16)>>>0};
const mixInk=(a,b,k)=>{const p=c=>parseInt(c.slice(1),16),x=p(a),y=p(b),f=s=>Math.round((x>>s&255)*(1-k)+(y>>s&255)*k);return (255<<24|f(0)<<16|f(8)<<8|f(16))>>>0};
const cellSize=6; // pixels per maze tile
function fitPixels(){
 const s=devicePixelRatio||1,full=mapMode==='full',cw=mapEl.clientWidth*s;
 if(!cw)return;
 // whole screen pixels per map pixel, else some rows look thicker than others
 let k,w,h,u=cellSize;
 if(full){k=Math.max(1,Math.round(cw/156));u=Math.max(cols>25?3:4,Math.round((cw/k-6)/cols));w=cols*u+6;h=rows*u+6}
 else{k=Math.max(1,Math.round(cw/68));w=h=Math.max(60,Math.min(76,Math.round(cw/k/2)*2))}
 mapEl.width=w;mapEl.height=h;mapEl.style.width=w*k/s+'px';mapEl.style.height=h*k/s+'px';
 const image=mapPen.createImageData(w,h);
 pix={w,h,u,full,image,out:new Uint32Array(image.data.buffer),rim:new Uint32Array(w*h),inside:new Uint8Array(w*h),maze:null,R:w/2-4};
 mapStale=true;if(round)drawMap(round,last)
}
const speck=(x,y,n)=>{const v=Math.sin(x*12.9+y*78.2+n*3.7)*437.58;return v-Math.floor(v)};
function paintPixels(){
 const th=arenaNow(),{w,h,u,full,rim,inside}=pix,mw=cols*u,mh=rows*u,maze=pix.maze=new Uint32Array(mw*mh);
 const road=[.5,.56,.62].map(k=>mixInk(th.bg,th.top,k)),edge=mixInk(th.top,'#ffffff',.25),block=[.02,.1,.18].map(k=>mixInk(th.wall,'#000000',.45-k)),lip=mixInk(th.wall,'#ffffff',.12),low=mixInk(th.wall,'#000000',.72);
 for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
  const cx=x/u|0,cy=y/u|0,ix=x%u,iy=y%u,free=paths.has(id(cx,cy)),k=speck(x>>1,y>>1,1)*3|0;
  const next=(dx,dy)=>cx+dx>=0&&cy+dy>=0&&cx+dx<cols&&cy+dy<rows&&paths.has(id(cx+dx,cy+dy));
  if(free)maze[y*mw+x]=ix===0&&!next(-1,0)||ix===u-1&&!next(1,0)||iy===0&&!next(0,-1)||iy===u-1&&!next(0,1)?edge:road[k];
  else maze[y*mw+x]=iy===0||ix===0?lip:iy===u-1||ix===u-1?low:block[k] // little blocks with a light and a dark side
 }
 const dark=ink('#0a0920'),steel=['#6d7396','#9aa1c4','#d3d8ee'].map(ink);
 rim.fill(0);inside.fill(0);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;
  if(full){
   const e=Math.min(x,y,w-1-x,h-1-y);if(e>2){inside[i]=1;continue}
   if(e===0&&(x<2||x>w-3)&&(y<2||y>h-3))continue; // stepped corners
   rim[i]=e===1?steel[x+y<(w+h)/2?2:0]:dark;continue
  }
  const dx=x+.5-w/2,dy=y+.5-h/2,d=Math.hypot(dx,dy),R=pix.R;
  if(d<R)inside[i]=1;
  if(d>=R-1&&d<R)rim[i]=dark;
  else if(d>=R&&d<R+3)rim[i]=steel[Math.max(0,Math.min(2,Math.round(1-(dx+dy)/R*.9+(speck(x>>1,y>>1,5)-.5)*.7)))];
  else if(d>=R+3&&d<R+4)rim[i]=dark
 }
}
// icons. o outline, w white, c own colour, d darker, k black, p pink, b blue, y yellow, g green
const icons={
 cat:['oo.....oo','oco...oco','occooocco','occccccco','ocwcccwco','ockccckco','occcpccco','.occccco.','..ooooo..'],
 dog:['.ooooooo.','oocccccoo','odcccccdo','odwcccwdo','odkccckdo','odcwwwcdo','oocwkwcoo','.oocwcoo.','...ooo...'],
 panda:['.oo...oo.','okkoookko','okwwwwwko','.owwwwwo.','owkkwkkwo','owkwwwkwo','owwwkwwwo','.owwwwwo.','..ooooo..'],
 lion:['.ooooooo.','oddoooddo','oddcccddo','odcccccdo','odkccckdo','odcwkwcdo','oddwwwddo','.oddpddo.','..ooooo..'],
 wolf:['oo.....oo','oko...oko','occo.occo','occccccco','ockccckco','occwwwcco','owwwkwwwo','.owwwwwo.','..ooooo..'],
 meteor:['.ooooo.','occcdco','ocwcwco','ocwcwco','occccco','odccdco','.ooooo.'],
 bug:['oo...oo','.ococo.','occccco','owwcwwo','ocdcdco','occccco','o.o.o.o'],
 octo:['.ooooo.','occccco','ocwwwco','ocwkwco','occccco','ocococo','o.o.o.o'],
 slime:['...o...','..oco..','.occco.','occccco','owkckwo','occccco','.ooooo.'],
 ufo:['..ooo..','.odwdo.','.owkwo.','occccco','ocdcdco','.ooooo.','..o.o..'],
 shroom:['.ooooo.','owccwco','occwcco','ooooooo','.okwko.','.owwwo.','..ooo..'],
 robo:['...o...','.ooooo.','occccco','okbkbko','occccco','odkkkdo','.ooooo.'],
 jelly:['.ooooo.','occwcco','ockckco','occccco','.ococo.','.ocoo..','..o....'],
 crab:['oo...oo','oco.oco','.ooooo.','occccco','okcccko','occccco','o.o.o.o'],
 snail:['..ooo..','.odddoo','odwddoc','oddwdoc','.odddoo','occcco.','oooooo.'],
 bat:['o.o.o.o','ooocooo','occccco','ockckco','occwcco','oo.c.oo','...o...'],
 boo:['.ooooo.','owwwwwo','owkwkwo','owwwwwo','owwkwwo','owwwwwo','owowowo'],
 cactus:['..ooo..','..oco.o','o.ocooo','ooocoo.','occcdo.','.ooco..','..ooo..'],
 pumpkin:['...oo..','.oogoo.','occdcco','okcdcko','occccco','odkkkdo','.ooooo.'],
 drako:['ow...wo','occocco','occccco','ockckco','odcccco','.occcoo','..ooo..'],
 bee:['.oo.oo.','owwowwo','.ooooo.','ockckco','okkkkko','occccco','.ooooo.'],
 penguin:['.ooooo.','occccco','ocwcwco','owkwkwo','owwywwo','ocwwwco','.oyoyo.'],
 frog:['oo...oo','owo.owo','okoooko','occccco','okccoko','ockkkco','.ooooo.'],
 cube:['ooooooo','owcccdo','ockckdo','occccdo','ocwwcdo','odddddo','ooooooo'],
 star:['...o...','..oco..','ooocooo','occccco','.okcko.','.occco.','oo...oo'],
 gem:['...o...','..owo..','.owwco.','owwccco','owcccdo','.occdo.','..odo..','...o...'],
 gemBig:['....o....','...owo...','..owwco..','.owwccco.','owwccccco','owccccddo','.occccdo.','..occdo..','...odo...','....o....'],
 shield:['ooooooo','owwbbbo','owwbbbo','owbbbbo','.obbbo.','..obo..','...o...'],
 N:['ooooooo','owooowo','owwoowo','owowowo','owoowwo','owooowo','ooooooo']
};
const paletteOf=(c,d)=>({o:ink('#07060f'),w:ink('#ffffff'),k:ink('#141022'),p:ink('#ff8fc7'),b:ink('#3f9dff'),y:ink('#ffb02e'),g:ink('#3fae4e'),c:ink(c),d:ink(d)});
const darker=c=>'#'+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*.62).toString(16).padStart(2,'0')).join('');
const palettes={};
const palette=c=>palettes[c]??=paletteOf(c,darker(c));
function stamp(rows,cx,cy,pal,line){
 const {w,h,out}=pix,x0=Math.round(cx-rows[0].length/2),y0=Math.round(cy-rows.length/2);
 for(let y=0;y<rows.length;y++)for(let x=0;x<rows[y].length;x++){
  const c=rows[y][x];if(c==='.'||x0+x<0||y0+y<0||x0+x>=w||y0+y>=h)continue;
  out[(y0+y)*w+x0+x]=line&&c==='o'?line:pal[c]
 }
}
// small triangle at x,y pointing along the angle a
function arrow(x,y,a,size,color,border){
 const {w,h,out}=pix,c=Math.cos(a),s=Math.sin(a),n=size+2;
 for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
  const px=Math.round(x)+i,py=Math.round(y)+j;if(px<0||py<0||px>=w||py>=h)continue;
  const l=i*c+j*s,q=Math.abs(-i*s+j*c),fill=l>=-.5&&q<=size-l,line=l>=-1.6&&q<=size+1.5-l;
  if(line)out[py*w+px]=fill?color:border
 }
}
// by look, see guardianLooks in js/enemies.js. Some colours are brighter here than on the model
const foeInks={1:'#5b8bff',2:'#f06cff'},foeIcons=['meteor','bug','octo','slime','ufo','shroom','robo','jelly','crab','snail','bat','boo','cactus','pumpkin','drako','bee','penguin','frog','cube','star'],heroIcons={1:'cat',2:'dog',3:'panda',4:'lion',5:'wolf'};
const turnSteps=32; // the map turns in small steps, that flickers less than every angle
function drawPixels(r,t){
 const {w,h,u,full,image,out,rim,inside,R}=pix,type=r.p.hero,white=ink('#ffffff'),black=ink('#07060f'),red=ink('#ff2038');
 if(mapStale||mapRound!==r||mapArena!==arenaNow()){mapStale=false;mapRound=r;mapArena=arenaNow();paintPixels()}
 const real=!full&&setting('mapRotate')!==false?yaw-Math.PI:0,turn=Math.round(real/6.283185*turnSteps)*6.283185/turnSteps;
 const flat=v=>Math.abs(v)<1e-3?0:Math.abs(Math.abs(v)-1)<1e-3?Math.sign(v):v,cos=flat(Math.cos(turn)),sin=flat(Math.sin(turn));
 const cx=w/2,cy=h/2,px=full?cols*u/2:Math.round((r.p.x+.5)*u),py=full?rows*u/2:Math.round((r.p.y+.5)*u),mw=cols*u,mh=rows*u,maze=pix.maze,space=[ink('#05040f'),ink('#1c1b3a')];
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  if(rim[i]||!inside[i]){out[i]=rim[i];continue}
  const dx=x+.5-cx,dy=y+.5-cy,mx=Math.floor(px+dx*cos+dy*sin),my=Math.floor(py-dx*sin+dy*cos);
  out[i]=mx<0||my<0||mx>=mw||my>=mh?space[speck(mx,my,9)>.97?1:0]:maze[my*mw+mx]
 }
 // x,y of a maze spot on the map
 const at=(x,y)=>{const dx=(x+.5)*u-px,dy=(y+.5)*u-py;return [dx*cos-dy*sin,dx*sin+dy*cos]};
 const max=full?1e9:R-5;
 if(!full)stamp(icons.N,cx+sin*(R-1),cy-cos*(R-1),palette('#ffffff'));
 const item=(n,shield,color)=>{
  let [x,y]=at(...point(n));const d=Math.hypot(x,y),far=d>max;
  if(shield){if(far){x*=max/d;y*=max/d}stamp(icons.shield,cx+x,cy+y,palette('#3f9dff'));return}
  if(!far){stamp(icons.gem,cx+x,cy+y+Math.round(Math.sin(t*5)*.7),palette(color));return}
  // far crystal: big, on the rim, with an arrow outwards. the outline blinks
  const k=(R-7)/d,on=t*3%1<.6;x*=k;y*=k;
  arrow(cx+x+x/(R-7)*6,cy+y+y/(R-7)*6,Math.atan2(y,x),4,on?white:ink(color),black);
  stamp(icons.gemBig,cx+x,cy+y,palette(color),on?0:white)
 };
 if(r.shield!=null)item(r.shield,true);
 if(setting('mapCrystals')){
  for(const n of r.gems)item(n,false,crystals[kindOf(r,n)][3]);
  if(Math.floor(t*10)%2)for(const f of r.flights)item(f.n,false,crystals[kindOf(r,f.n)][3])
 }
 if(setting('mapEnemies'))r.foes.forEach((e,i)=>{
  const [x,y]=at(e.x,e.y);if(!full&&Math.hypot(x,y)>R-3)return;
  const look=lookOf(e);
  stamp(icons[foeIcons[look]],cx+x,cy+y,palette(foeInks[look]||guardianLooks[look][1]),e.chase&&(t*4+i*.33)%1<.5?red:0)
 });
 // runner: the head stays upright, the arrow shows where it runs
 const [x,y]=at(r.p.x,r.p.y),look=turn+Math.PI/2-(hero?hero.g.rotation.y:face(r.p.d)),a=Math.round(look/.7854)*.7854;
 arrow(cx+x+Math.cos(a)*5.5,cy+y+Math.sin(a)*5.5,a,3,white,black);
 stamp(icons[heroIcons[type]]||icons.cat,cx+x,cy+y,palette(heroes[type][2]));
 mapPen.putImageData(image,0,0)
}
onSetting(k=>{if(k==='map'||k==='mapLook')fitMap()});
new ResizeObserver(fitMap).observe(mapEl);window.addEventListener('resize',fitMap);
fitMap();
