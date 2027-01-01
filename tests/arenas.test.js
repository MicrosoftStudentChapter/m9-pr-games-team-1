const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const arenas=Function(read('assets/arenas.js')+';return arenas')();
const heroes=Function(read('js/player.js').match(/const heroes=\[[\s\S]*?\n\];/)[0]+';return heroes')().slice(1);
const backgrounds=[...read('js/stage.js').match(/const backgrounds=(\[\[.*?\]\])/)[1].matchAll(/\['(\w+)','/g)].map(m=>m[1]);
const suit='#e4fbff',guards=['#ff8a3d','#5b7bff','#e45cf0','#6bea62','#ffe14d'];
// colour maths: linear light, WCAG contrast and the distance the eye sees (OKLab)
const linear=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
const bright=c=>{const [r,g,b]=linear(c);return .2126*r+.7152*g+.0722*b};
const contrast=(a,b)=>{const [x,y]=[bright(a),bright(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
const lab=([r,g,b])=>{
 const l=Math.cbrt(.4122*r+.5363*g+.0515*b),m=Math.cbrt(.2119*r+.6807*g+.1074*b),s=Math.cbrt(.0883*r+.2817*g+.63*b);
 return [.2105*l+.7936*m-.0041*s,1.978*l-2.4286*m+.4506*s,.0259*l+.7828*m-.8087*s]
};
const apart=(a,b)=>{const p=lab(linear(a)),q=lab(linear(b));return Math.hypot(...p.map((v,i)=>v-q[i]))};
// bright arenas have mid-tone floors, there the runner also has an outline and the colours may be softer
const sunny=a=>a.day>=.8,calm=arenas.filter(a=>a.calm),each=(list,f)=>list.forEach(a=>f(a,a.id));
test('ids and names are unique, every background and every runner has one arena',()=>{
 for(const k of ['id','name'])assert.equal(new Set(arenas.map(a=>a[k])).size,arenas.length);
 assert.ok(backgrounds.length>=16);
 for(const s of backgrounds)assert.equal(arenas.filter(a=>a.sky===s).length,1,s);
 for(const h of [1,2,3,4,5])assert.equal(arenas.filter(a=>a.hero===h).length,1,'runner '+h);
 for(const a of arenas)assert.ok(!a.sky||backgrounds.includes(a.sky),a.id)
});
test('colours are valid and there are enough of them',()=>each(arenas,(a,name)=>{
 for(const k of ['floor','wall','top','bg','neb'])assert.match(a[k],/^#[0-9a-f]{6}$/,name+' '+k);
 for(const k of ['walls','caps','floors','tops'])for(const c of a[k])assert.match(c,/^#[0-9a-f]{6}$/,name+' '+k);
 assert.ok([0,1,2,3].includes(a.decor),name);
 assert.equal(a.caps.length,a.walls.length,name);assert.equal(a.tops.length,a.walls.length,name);
 assert.ok(a.walls.length>=(a.hero?2:4)&&a.floors.length>=(a.hero?2:3)||a.calm&&a.walls.length===2&&a.floors.length===1,name);
 // blocks next to each other must look different
 if(!a.hero)a.walls.forEach((c,i)=>a.walls.forEach((d,j)=>{if(i<j)assert.ok(apart(c,d)>.07,name+' '+c+' '+d)}))
}));
test('floors are dark, and runners and guardians stand out on them',()=>each(arenas.filter(a=>!sunny(a)),(a,name)=>{
 for(const f of [a.floor,...a.floors]){
  assert.ok(bright(f)<.045,name+' '+f+' is too bright');
  assert.ok(contrast(f,suit)>=9,name+' suit on '+f);
  for(const [who,,c] of heroes){assert.ok(contrast(f,c)>=3,name+' '+who+' on '+f);assert.ok(apart(f,c)>=.3,name+' '+who+' on '+f)}
  for(const c of guards)assert.ok(contrast(f,c)>=2.7&&apart(f,c)>=.3,name+' guardian '+c+' on '+f)
 }
}));
test('arenas of the backgrounds do not use the colour of a runner on their walls',()=>each(arenas.filter(a=>!a.hero&&!sunny(a)),(a,name)=>{
 for(const c of [a.wall,...a.walls,...a.caps])for(const [who,,own] of heroes)assert.ok(apart(c,own)>=.12,name+' '+c+' looks like '+who+' '+apart(c,own).toFixed(3))
}));
test('from floor over wall to light strip it gets brighter',()=>each(arenas.filter(a=>!a.calm),(a,name)=>{
 const low=Math.max(...a.floors.map(bright)),walls=a.walls.map(bright),tops=a.tops.map(bright);
 assert.ok(Math.min(...walls)>low,name+' walls');assert.ok(Math.min(...tops)>Math.max(...walls)*1.15,name+' strips');
 a.walls.forEach((w,i)=>assert.ok(contrast(w,a.tops[i])>=1.9,name+' strip on '+w))
}));
test('the red light of a guardian can be read on every floor',()=>each(arenas,(a,name)=>{
 for(const f of [a.floor,...a.floors]){
  // same sum as in the shader, at a middle distance
  const c=linear(f),k=.5*(.22+1.6*(c[0]+c[1]+c[2])*.34),less=1-.425*(a.day||0),red=[c[0]+k,c[1]*less+k*.012,c[2]*less+k*.02],p=lab(c),q=lab(red);
  assert.ok(Math.hypot(...p.map((v,i)=>v-q[i]))>(a.calm?.1:.12),name+' '+f);
  assert.ok(c[0]<=1.7*Math.max(c[1],c[2]),name+' '+f+' is red itself')
 }
 for(const t of a.tops){const [r,g,b]=linear(t);assert.ok(Math.max(g,b)>r*.2,name+' '+t+' looks like danger')}
}));
test('calm arenas: the floor is darker than every wall, tops are the lightest, runners and guardians are clear',()=>{
 assert.equal(calm.length,7);
 each(calm,(a,name)=>{
  assert.ok(a.day>0&&a.day<=1&&/^#[0-9a-f]{6}$/.test(a.shade),name);
  const f=a.floors[0];assert.equal(f,a.floor,name);
  a.walls.forEach((w,i)=>{assert.ok(bright(w)>bright(f)*1.1,name+' wall '+w);assert.ok(bright(a.caps[i])>bright(w)*1.1,name+' top '+a.caps[i])});
  // the two colours can be told apart, and neither is as loud as a runner
  assert.ok(apart(...a.walls)>=.09,name+' walls '+apart(...a.walls));
  assert.ok(bright(f)<.16,name+' floor');assert.ok(contrast(f,suit)>=4.5,name+' suit');
  for(const [who,,c] of heroes)assert.ok(apart(f,c)>=.2,name+' '+who+' '+apart(f,c).toFixed(2));
  for(const c of guards)assert.ok(apart(f,c)>=.16,name+' guardian '+c+' '+apart(f,c).toFixed(2))
 })
});
