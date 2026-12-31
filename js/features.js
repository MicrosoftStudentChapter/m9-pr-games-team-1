// features menu
const onOff=[[true,'ON'],[false,'OFF']];
const mapStyles=[['radar','RADAR'],['full','FULL'],['off','OFF']];
const featureGroups={
 Map:[['map','Style',mapStyles],['mapEnemies','Show enemies'],['mapCrystals','Show crystals'],['mapRotate','Rotate with runner'],['mapLook','Map look',[['pixel','PIXEL'],['smooth','SMOOTH']]]],
 Game:[['guards','Guardians',[2,3,4,5].map(n=>[n,String(n)])],['motion','Movement',[['first','FIRST'],['second','VERSION 2']]],['vibration','Vibration']],
 Display:[['fov','Field of view',[['normal','NORMAL'],['wide','WIDE'],['ultra','ULTRA']]],['quality','Graphics',[['high','HIGH'],['low','LOW']]]],
 World:[['aura','Red guardian light'],['fog','Crystal fog'],['astronauts','Astronauts'],['shake','Camera shake']],
 Sound:[['music','Music'],['sfx','Sound effects']]
};
// this one is on the main menu
const mazeChoice=['maze','Maze',[['daily','DAILY MAZE'],['random','RANDOM MAZE']]];
// design elements on the map, they have their own page
const decorAll=['decor','All elements'],decorStyles=['decorStyle','Style',[['auto','FOLLOW THE RUNNER'],['classic','CLASSIC RUINS'],['cyber','CYBER TECH'],['glitch','GLITCH CORRUPTED'],['shadow','SHADOW ABYSS']]];
const decorList=[['decorGates','Gates'],['decorPillars','Pillars'],['decorRocks','Rocks'],['decorLanterns','Lanterns'],['decorBanners','Banners'],['decorCrystals','Crystals on walls'],['decorPlants','Plants'],['decorDepth','Wall depth'],['decorEffects','Effects']];
const featureList=[...Object.values(featureGroups).flat(),mazeChoice,decorAll,decorStyles,...decorList];
const choicesOf=k=>featureList.find(f=>f[0]===k)[2]||onOff;
const featureValue=k=>k==='music'?music:k==='sfx'?sfx:setting(k);
function setFeature(k,v){
 if(k==='music'){music=v;save(k,v);audioIcon()}
 else if(k==='sfx'){sfx=v;save(k,v);audioIcon()}
 else setSetting(k,v);
 if(k==='vibration'&&v)buzz('test');
 if(k==='guards'&&round&&state!=='DEMO')toast(v+' GUARDIANS FROM THE NEXT ROUND');
 showFeatures()
}
function changeFeature(k,step){
 const list=choicesOf(k),i=list.findIndex(([v])=>v===featureValue(k));
 setFeature(k,list[(Math.max(0,i)+step+list.length)%list.length][0]);fx('ui')
}
const featureRow=([k,name])=>'<button class="row" data-do="set" data-k="'+k+'"><span>'+name+'</span><span class="opts">'+choicesOf(k).map(([,t],i)=>'<i data-v="'+i+'">'+t+'</i>').join('')+'</span></button>';
const featureGroup=name=>'<div><h3>'+name+'</h3>'+(name==='World'?skyBox()+decorBox():'')+featureGroups[name].map(featureRow).join('')+'</div>';
function showFeatures(){
 document.querySelectorAll('.row[data-k]').forEach(row=>{
  const k=row.dataset.k,list=choicesOf(k),i=list.findIndex(([v])=>v===featureValue(k));
  row.querySelectorAll('i').forEach((el,j)=>el.classList.toggle('on',i===j));
  row.setAttribute('aria-label',row.firstChild.textContent+': '+(list[i]?.[1]||''));
  row.classList.toggle('dim',k==='mapRotate'?setting('map')!=='radar':['mapEnemies','mapCrystals','mapLook'].includes(k)?setting('map')==='off':/^decor./.test(k)&&!setting('decor'))
 });
 showSky();showDecor()
}
// background: a box with the current one, it opens a page with all of them
const allSkies=()=>typeof skies==='undefined'?[]:skies;
const skyNow=()=>allSkies().find(s=>s.id===setting('sky'))||allSkies()[0];
const skyArt={};
function skyPicture(id){
 if(!skyArt[id]){const c=skyArt[id]=document.createElement('canvas');c.width=192;c.height=108;if(typeof skyPreview==='function')skyPreview(c,id)}
 return skyArt[id]
}
const skyBox=()=>allSkies().length?'<button class="skybox" data-do="skies"><span class="shot"></span><span>Background<b></b></span></button>':'';
function showSky(){
 const box=dialog.querySelector('.skybox');if(!box)return;
 const {id,name}=skyNow();box.querySelector('.shot').replaceChildren(skyPicture(id));box.querySelector('b').textContent=name
}
function skyPage(){
 const now=skyNow().id;
 popup('BACKGROUND','<div class="skies">'+allSkies().map(({id,name})=>'<button class="sky'+(id===now?' on':'')+'" data-do="sky" data-id="'+id+'"><span class="shot"></span>'+name+'</button>').join('')+'</div><div class="ends">'+link('Back','skyback')+primary('APPLY','skyuse')+'</div>'+hint('skies'),'wide');
 const start=dialog.querySelector('.sky.on');start.focus();start.scrollIntoView({block:'nearest'});
 // one picture per frame, so the page opens at once
 const todo=[...dialog.querySelectorAll('.sky')];
 (function next(){const b=todo.shift();if(!b?.isConnected)return;b.firstChild.append(skyPicture(b.dataset.id));requestAnimationFrame(next)})()
}
// design elements: everything at once, the style, and a list to switch each one
const decorState=()=>{const on=decorList.filter(([k])=>setting(k)).length;return !setting('decor')||!on?'OFF':on===decorList.length?'ON':on+' OF '+decorList.length};
const decorBox=()=>'<button class="row jump" data-do="decors"><span>Design elements</span><span class="opts"><b></b> &#9654;</span></button>';
const dropBox=(k,name,list)=>'<button class="drop" data-do="drop"'+(k?' data-k="'+k+'"':'')+' aria-expanded="false"><span>'+name+'</span><span><b></b> <i>&#9660;</i></span></button><div class="droplist" hidden>'+list+'</div>';
function decorPage(){
 popup('DESIGN ELEMENTS','<div class="decor">'+featureRow(decorAll)
  +dropBox('decorStyle','Style',decorStyles[2].map(([v,name])=>'<button class="pick" data-do="style" data-v="'+v+'">'+name+'</button>').join(''))
  +dropBox('','Elements',decorList.map(featureRow).join(''))
  +'</div><div class="ends">'+primary('DONE','decorback')+'</div>'+hint('features'),'decors');
 showFeatures()
}
function showDecor(){
 const box=dialog.querySelector('.jump b');if(box)box.textContent=decorState();
 const page=dialog.querySelector('.decor');if(!page)return;
 const [style,list]=page.querySelectorAll('.drop');
 style.querySelector('b').textContent=decorStyles[2].find(([v])=>v===setting('decorStyle'))?.[1]||decorStyles[2][0][1];
 list.querySelector('b').textContent=decorList.filter(([k])=>setting(k)).length+' OF '+decorList.length+' ON';
 for(const b of [style,list])b.classList.toggle('dim',!setting('decor'));
 page.querySelectorAll('.pick').forEach(b=>{const on=b.dataset.v===setting('decorStyle');b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})
}
// one list open at a time
function openDrop(b){
 const open=b.getAttribute('aria-expanded')!=='true';
 dialog.querySelectorAll('.drop').forEach(d=>{const on=d===b&&open;d.setAttribute('aria-expanded',on);d.nextElementSibling.hidden=!on});
 b.scrollIntoView({block:'nearest'})
}
function useStyle(v){setFeature('decorStyle',v);const b=dialog.querySelector('.drop');openDrop(b);b.focus({preventScroll:true})}
function markSky(b){dialog.querySelectorAll('.sky').forEach(s=>s.classList.toggle('on',s===b))}
function useSky(){setSetting('sky',dialog.querySelector('.sky.on').dataset.id);features(true)}
onSetting((k,v)=>{if(k==='sky'&&typeof applySky==='function')applySky(v)});
function features(fromSky=false){
 popup('FEATURES','<div class="feat">'+Object.keys(featureGroups).map(featureGroup).join('')+'</div><div class="ends">'+link('Reset to defaults','defaults')+primary('DONE','close')+'</div>'+hint('features'),'wide');
 showFeatures();if(fromSky)dialog.querySelector(fromSky==='decor'?'.jump':'.skybox')?.focus()
}
function featureDefaults(){
 for(const k in settingDefaults)if(k!=='maze')setSetting(k,settingDefaults[k]);
 setFeature('music',true);setFeature('sfx',true)
}
function cycleMap(){
 const i=mapStyles.findIndex(([v])=>v===setting('map')),[v,name]=mapStyles[(i+1)%mapStyles.length];
 setSetting('map',v);toast('MAP: '+name)
}
