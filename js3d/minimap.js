// Mini map. drawMap(r,t) is called once per frame while a round is on screen.
function drawMap(r,t){
 const g=$('#map').getContext('2d'),u=10;
 g.clearRect(0,0,250,170);g.fillStyle=themes[r.p.type].wall;
 for(const n of paths){const [x,y]=point(n);g.fillRect(x*u,y*u,u,u)}
 const dot=(x,y,c,s)=>{g.fillStyle='#08201c';g.fillRect((x+.5)*u-s/2-1,(y+.5)*u-s/2-1,s+2,s+2);g.fillStyle=c;g.fillRect((x+.5)*u-s/2,(y+.5)*u-s/2,s,s)};
 for(const n of r.gems)dot(...point(n),crystals[[...r.used].indexOf(n)][3],8);
 for(const f of r.flights)if(Math.floor(t*10)%2)dot(...point(f.n),'#ffffff',6);
 r.foes.forEach((e,i)=>dot(e.x,e.y,['#ff8a3d','#5b7bff','#e45cf0'][i],9));
 g.save();g.translate((r.p.x+.5)*u,(r.p.y+.5)*u);g.rotate(r.p.d*Math.PI/2);
 g.fillStyle=heroes[r.p.type][2];g.strokeStyle='#000';g.lineWidth=2;
 g.beginPath();g.moveTo(9,0);g.lineTo(-6,-7);g.lineTo(-3,0);g.lineTo(-6,7);g.closePath();g.stroke();g.fill();g.restore()
}
