// features menu
const onOff=[[true,'ON'],[false,'OFF']];
const mapStyles=[['radar','RADAR'],['full','FULL'],['off','OFF']];
// one page for each group
const featureGroups={
 Stage:[['stage','Random stage every try',[['random','ON'],['fixed','OFF']]],['arenaColors','Many colours in the arena'],['arenaGlow','Light strips on the walls'],['pixelSky','Pixel background'],['fog','Crystal fog'],['astronauts','Astronauts']],
 Elements:[],
 Characters:[['pickPower','Choose the ability'],['heroDetail','Detailed characters'],['heroCute','Cute characters'],['heroLight','Light around the runner'],['foeDetail','Detailed guardians'],['foeCute','Cute guardians'],['foeLight','Bright edge on guardians'],['aura','Red guardian light']],
 Feel:[['coins','Coins on the corners'],['bigCoins','Big coins for 20 points'],['coinText','Show the points of a coin'],['floorGlow','Floor lights up behind you'],['popWave','Wave of light on pickup'],['popBits','Pop and sparkles'],['ribbon','Ribbon behind the runner'],['bounce','Bouncy running'],['softCamera','Gliding camera']],
 Game:[['difficulty','Difficulty',Object.entries(difficulties).map(([k,d])=>[k,d.name])],['mapSize','Map size',Object.keys(mapSizes).map(k=>[k,k.toUpperCase()])],['twins','Two crystals on bigger maps'],['laterFog','More fog in later rounds'],['guards','Guardians',[['auto','AUTO'],...Array.from({length:mostGuards-1},(_,i)=>[i+2,String(i+2)])]],['guardMix','New guardians every try'],['maze','Maze',[['daily','DAILY'],['random','RANDOM']]],['mapStyle','Kind of map',[['mix','MIX'],...Object.entries(mapNames)]],['motion','Movement',[['first','FIRST'],['second','VERSION 2']]],['idle','Waiting screen after',[[10,'10 S'],[30,'30 S'],[60,'60 S'],[false,'OFF']]],['shake','Camera shake'],['vibration','Vibration']],
 Map:[['map','Style',mapStyles],['mapEnemies','Show enemies'],['mapCrystals','Show crystals'],['mapRotate','Rotate with runner'],['mapLook','Map look',[['pixel','PIXEL'],['smooth','SMOOTH']]]],
 System:[['fov','Field of view',[['normal','NORMAL'],['wide','WIDE'],['ultra','ULTRA']]],['quality','Graphics',[['high','HIGH'],['low','LOW']]],['music','Music'],['sfx','Sound effects']]
};
const soundRows=featureGroups.System.slice(2);
// this one is on the main menu
const mazeChoice=featureGroups.Game.find(f=>f[0]==='maze');
// design elements on the map
const decorAll=['decor','All elements'],decorTidy=['decorTidy','Calm even rows'],decorStyles=['decorStyle','Style',[['auto','FIT THE ARENA'],['classic','CLASSIC RUINS'],['cyber','CYBER TECH'],['glitch','GLITCH CORRUPTED'],['shadow','SHADOW ABYSS'],['calm','CALM GARDEN'],['random','RANDOM EVERY TRY']]];
const decorList=[['decorGates','Gates'],['decorPillars','Pillars'],['decorRocks','Rocks'],['decorLanterns','Lanterns'],['decorBanners','Banners'],['decorCrystals','Crystals on walls'],['decorPlants','Plants'],['decorDepth','Wall depth'],['decorEffects','Effects']];
const featureList=[...Object.values(featureGroups).flat(),decorAll,decorTidy,decorStyles,...decorList];
const choicesOf=k=>featureList.find(f=>f[0]===k)[2]||onOff;
const featureValue=k=>k==='music'?music:k==='sfx'?sfx:setting(k);
function setFeature(k,v){
 if(k==='music'){music=v;save(k,v);audioIcon()}
 else if(k==='sfx'){sfx=v;save(k,v);audioIcon()}
 else setSetting(k,v);
 if(k==='vibration'&&v)buzz('test');
 if(round&&state!=='DEMO'&&['guards','difficulty','mapSize'].includes(k))toast((k==='guards'?(v==='auto'?'AUTO':v)+' GUARDIANS':k==='mapSize'?v.toUpperCase()+' MAP':difficulties[v].name)+' FROM THE NEXT ROUND');
 showFeatures()
}
function changeFeature(k,step){
 const list=choicesOf(k),i=list.findIndex(([v])=>v===featureValue(k));
 setFeature(k,list[(Math.max(0,i)+step+list.length)%list.length][0]);fx('ui')
}
const featureRow=([k,name])=>'<button class="row" data-do="set" data-k="'+k+'"><span>'+name+'</span><span class="opts">'+choicesOf(k).map(([,t],i)=>'<i data-v="'+i+'">'+t+'</i>').join('')+'</span></button>';
let tabNow='Stage';
const tabRows=name=>name==='Stage'?skyBox()+featureGroups.Stage.map(featureRow).join('')+'<button class="row jump" data-do="shuffle"><span>Shuffle the stage now</span><span class="opts"><b>&#8635;</b></span></button>':name==='Elements'?decorRows():featureGroups[name].map(f=>f[0]==='guards'?choiceBox(f):featureRow(f)).join('');
function showFeatures(){
 document.querySelectorAll('.row[data-k]').forEach(row=>{
  const k=row.dataset.k,list=choicesOf(k),i=list.findIndex(([v])=>v===featureValue(k));
  row.querySelectorAll('i').forEach((el,j)=>el.classList.toggle('on',i===j));
  row.setAttribute('aria-label',row.firstChild.textContent+': '+(list[i]?.[1]||''));
  row.classList.toggle('dim',k==='mapRotate'?setting('map')!=='radar':['twins','laterFog'].includes(k)?setting('mapSize')==='normal':['mapEnemies','mapCrystals','mapLook'].includes(k)?setting('map')==='off':/^decor./.test(k)&&!setting('decor'))
 });
 showSky();showChoices();showDecor()
}
// background and arena: a box with the current one, it opens a page with all of them
const allSkies=()=>typeof skies==='undefined'?[]:skies;
const skyNow=()=>allSkies().find(s=>s.id===skyId());
const stageExtras={sky:[['auto','FIT THE VIBE'],['random','RANDOM EVERY TRY']],vibe:[['random','SURPRISE ME']],arena:[['auto','FIT THE BACKGROUND'],['runner','FIT THE CHARACTER'],['random','RANDOM EVERY TRY']]};
const stageName=k=>setting('stage')==='random'?'RANDOM EVERY TRY':(stageExtras[k].find(([v])=>v===setting(k))||[])[1]||(k==='sky'?skyNow():arenaNow()).name;
const stageArt={};
// the pictures are drawn again in the other look
onSetting(k=>{if(k==='pixelSky'){for(const key in stageArt)if(!key.startsWith('arena'))delete stageArt[key];if(dialog.open&&dialog.querySelector('.skybox'))setTimeout(showSky)}});
// v is an id or auto, runner, random. random shows a bit of four pictures
function stagePicture(k,v){
 const auto=k==='sky'?vibeNow().sky:arenas.find(a=>a.sky===skyId()).id;
 const ids=v!=='random'?[v==='auto'?auto:v==='runner'?arenas.find(a=>a.hero===(round?round.p.hero:choice)).id:v]:{sky:['saturn','day','galaxy','dusk'],arena:['ring','canyon','nebula','rainbow'],vibe:['sunny','ocean','sunset','lofi']}[k];
 const key=k+ids;if(stageArt[key])return stageArt[key];
 const c=stageArt[key]=document.createElement('canvas'),g=c.getContext('2d'),n=ids.length;c.width=192;c.height=108;
 const draw=(f,id)=>{const one=document.createElement('canvas');one.width=192;one.height=108;f(one,id);return one};
 ids.forEach((id,i)=>{
  const x=i*48,w=192/n;
  if(k!=='vibe')return g.drawImage(draw(k==='sky'?skyPreview:arenaPreview,id),x,0,w,108,x,0,w,108);
  // a vibe: its sky above, its arena below
  const sky=vibes.find(v=>v.id===id).sky,a=draw(skyPreview,sky),b=draw(arenaPreview,arenas.find(a=>a.sky===sky).id);
  g.drawImage(a,x,20,w,46,x,0,w,46);g.drawImage(b,x,30,w,62,x,46,w,62)
 });
 return c
}
const copyOf=c=>{const n=document.createElement('canvas');n.width=c.width;n.height=c.height;n.getContext('2d').drawImage(c,0,0);return n};
const stageBox=(k,action,name)=>'<button class="skybox" data-do="'+action+'" data-box="'+k+'"><span class="shot"></span><span>'+name+'<b></b></span></button>';
const skyBox=()=>allSkies().length?'<div class="pair">'+stageBox('sky','skies','Background')+stageBox('arena','arenas','Arena')+'</div>':'';
function showSky(){
 dialog.querySelectorAll('.skybox').forEach(box=>{
  const k=box.dataset.box,v=setting('stage')==='random'?'random':setting(k);
  box.querySelector('.shot').replaceChildren(copyOf(stagePicture(k,v)));box.querySelector('b').textContent=stageName(k)
 })
}
let stageKind='sky';
function stagePage(k){
 stageKind=k;
 const list=[...stageExtras[k],...({sky:allSkies(),arena:arenas,vibe:vibes})[k].map(({id,name})=>[id,name])],now=list.some(([v])=>v===setting(k))?setting(k):list.at(1)[0];
 popup(({sky:'BACKGROUND',arena:'ARENA',vibe:'CHOOSE YOUR VIBE'})[k],'<div class="skies">'+list.map(([id,name])=>'<button class="sky'+(id===now?' on':'')+'" data-do="sky" data-id="'+id+'"><span class="shot"></span>'+name+'</button>').join('')+'</div><div class="ends">'+link('Back','skyback')+primary('APPLY','skyuse')+'</div>'+hint('skies'),'wide');
 const start=dialog.querySelector('.sky.on');start.focus();start.scrollIntoView({block:'nearest'});
 // one picture per frame, so the page opens at once
 const todo=[...dialog.querySelectorAll('.sky')];
 (function next(){const b=todo.shift();if(!b?.isConnected)return;b.firstChild.append(copyOf(stagePicture(k,b.dataset.id)));requestAnimationFrame(next)})()
}
function stageBack(){if(stageKind==='vibe'){closeBox();$('[data-do=vibes]')?.focus();return}features('Stage');dialog.querySelector('[data-box='+stageKind+']')?.focus()}
function markSky(b){dialog.querySelectorAll('.sky').forEach(s=>s.classList.toggle('on',s===b))}
function useSky(){
 const v=dialog.querySelector('.sky.on').dataset.id;
 if(stageKind==='vibe'){setVibe(v);return stageBack()}
 if(setting('stage')==='random')setSetting('stage','fixed'); // choosing one ends the random stage
 setSetting(stageKind,v);stageBack()
}
// design elements: everything at once, the style, and a list to switch each one
const dropBox=(k,name,list)=>'<button class="drop" data-do="drop"'+(k?' data-k="'+k+'"':'')+' aria-expanded="false"><span>'+name+'</span><span><b></b> <i>&#9660;</i></span></button><div class="droplist" hidden>'+list+'</div>';
// a list that opens, for a feature with many choices
const choiceBox=([k,name,list])=>dropBox(k,name,list.map(([,t],i)=>'<button class="pick" data-do="style" data-for="'+k+'" data-i="'+i+'">'+t+'</button>').join(''));
function showChoices(){
 dialog.querySelectorAll('.drop[data-k]').forEach(box=>{
  const k=box.dataset.k,list=choicesOf(k),now=Math.max(0,list.findIndex(([v])=>v===setting(k)));
  // AUTO also says how many that is
  box.querySelector('b').textContent=list[now][1]+(k==='guards'&&!now?' ('+guardTable[setting('mapSize')][Object.keys(difficulties).indexOf(setting('difficulty'))]+')':'');
  box.nextElementSibling.querySelectorAll('.pick').forEach((b,i)=>{b.classList.toggle('on',i===now);b.setAttribute('aria-pressed',i===now)})
 })
}
const decorRows=()=>'<div class="decor">'+featureRow(decorAll)+featureRow(decorTidy)
 +choiceBox(decorStyles)
 +dropBox('','Elements',decorList.map(featureRow).join(''))+'</div>';
function showDecor(){
 const page=dialog.querySelector('.decor');if(!page)return;
 const [style,list]=page.querySelectorAll('.drop');
 list.querySelector('b').textContent=decorList.filter(([k])=>setting(k)).length+' OF '+decorList.length+' ON';
 for(const b of [style,list])b.classList.toggle('dim',!setting('decor'))
}
// one list open at a time
function openDrop(b){
 const open=b.getAttribute('aria-expanded')!=='true';
 dialog.querySelectorAll('.drop').forEach(d=>{const on=d===b&&open;d.setAttribute('aria-expanded',on);d.nextElementSibling.hidden=!on});
 if(open)b.nextElementSibling.scrollIntoView({block:'nearest'});
 b.scrollIntoView({block:'nearest'})
}
function useChoice(k,i){setFeature(k,choicesOf(k)[i][0]);const b=dialog.querySelector('.drop[data-k='+k+']');openDrop(b);b.focus({preventScroll:true})}
// the features page: tabs on top, the rows of one group below
function features(tab){
 if(featureGroups[tab])tabNow=tab;
 popup('FEATURES','<div class="tabs" role="tablist">'+Object.keys(featureGroups).map(n=>'<button class="tab" role="tab" data-do="tab" data-tab="'+n+'">'+n+'</button>').join('')+'</div><div class="feat"></div><div class="ends">'+link('Reset to defaults','defaults')+primary('DONE','close')+'</div>'+hint('features'),'wide');
 openTab(tabNow)
}
function openTab(name){
 tabNow=name;
 dialog.querySelectorAll('.tab').forEach(b=>{const on=b.dataset.tab===name;b.classList.toggle('on',on);b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;if(on){b.scrollIntoView({block:'nearest',inline:'center'});b.focus({preventScroll:true})}});
 dialog.querySelector('.feat').innerHTML=tabRows(name);showFeatures()
}
function stepTab(d){const list=Object.keys(featureGroups);openTab(list[(list.indexOf(tabNow)+d+list.length)%list.length]);fx('ui')}
function featureDefaults(){
 for(const k in settingDefaults)if(k!=='maze')setSetting(k,settingDefaults[k]);
 setFeature('music',true);setFeature('sfx',true)
}
function cycleMap(){
 const i=mapStyles.findIndex(([v])=>v===setting('map')),[v,name]=mapStyles[(i+1)%mapStyles.length];
 setSetting('map',v);toast('MAP: '+name)
}
