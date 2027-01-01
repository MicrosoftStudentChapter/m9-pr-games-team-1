// the bag at the top of the screen, it fills with the crystals
function pixelLayer(width,height,paint){
 const c=document.createElement('canvas');c.width=width;c.height=height;
 const g=c.getContext('2d');
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))};
 paint(box,g);return c
}
function seedRandom(s){
 return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}
}
function satchel(r){
 const c=$('#bag');if(c.dataset.n==String(r.taken))return;
 c.dataset.n=r.taken;
 const pic=pixelLayer(38,30,b=>{
  b(12,2,14,5,'#b9aed0');b(14,4,10,3,'#181728');
  b(5,7,28,22,'#181728');b(7,9,24,18,'#d9d5ee');b(9,11,20,14,'#2a2650');
  for(let i=0;i<9;i++){
   const x=11+i%3*6,y=12+Math.floor(i/3)*4;
   b(x,y,4,3,i<r.taken?crystals[i][3]:'#181728');if(i<r.taken)b(x,y,2,1,'#fff')
  }
 });
 const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.clearRect(0,0,76,60);g.drawImage(pic,0,0,76,60)
}
