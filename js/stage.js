// The stage is the background, the arena (colours of the maze) and the style of the design elements.
// Each one is fixed or random. Random ones are picked again for every try.
const backgrounds=[['saturn','SATURN'],['earth','EARTH ORBIT'],['mars','RED MARS'],['hole','BLACK HOLE'],['ice','ICE PLANET'],['belt','ASTEROID BELT'],['galaxy','NEON GALAXY'],['retro','RETRO SUNSET'],['moon','MOON BASE'],['day','SUNNY DAY'],['cotton','COTTON SKY'],['lagoon','LAGOON'],['dusk','GOLDEN DUSK'],['meadow','GREEN HILLS'],['night','CITY NIGHT'],['mist','MORNING MIST']].map(([id,name])=>({id,name}));
// a vibe is one mood for everything: few colours that belong together. colors are for the menus: panel, line, accent
const vibes=[
 {id:'sunny',name:'SUNNY',sky:'day',text:'bright and fresh'},
 {id:'candy',name:'CANDY',sky:'cotton',text:'soft pastels'},
 {id:'ocean',name:'OCEAN',sky:'lagoon',text:'cool and clear'},
 {id:'sunset',name:'SUNSET',sky:'dusk',text:'warm and slow'},
 {id:'forest',name:'FOREST',sky:'meadow',text:'calm greens'},
 {id:'lofi',name:'LO-FI NIGHT',sky:'night',text:'quiet lamps'},
 {id:'calm',name:'CALM',sky:'mist',text:'almost no colour'},
 {id:'space',name:'SPACE',sky:'saturn',text:'many colours, the first look'}
];
const decorNames=['classic','cyber','glitch','shadow','calm'];
let rolled={};
const stageRandom=k=>setting('stage')==='random'||setting(k)==='random';
const pickOther=(list,old)=>{const l=list.filter(v=>v!==old);return l[Math.random()*l.length|0]};
const vibeNow=()=>vibes.find(v=>v.id===(rolled.vibe??setting('vibe')))||vibes[0];
const skyId=()=>{const v=rolled.sky??setting('sky');return backgrounds.some(s=>s.id===v)?v:vibeNow().sky};
function arenaNow(){
 const v=rolled.arena??setting('arena'),hero=round?round.p.hero:choice;
 return arenas.find(a=>v==='runner'?a.hero===hero:v==='auto'?a.sky===skyId():a.id===v)||arenas.find(a=>a.sky===skyId())||arenas[0]
}
const decorStyle=()=>{const k=decorNames.indexOf(rolled.decorStyle??setting('decorStyle'));return k<0?arenaNow().decor:k};
// the menus take the colours of the vibe that owns the background
function vibeColors(){if(typeof document!=='undefined'&&document.body)document.body.dataset.vibe=(vibes.find(v=>v.sky===skyId())||vibes.at(-1)).id}
// a random stage keeps arena and background together, so they always match
function rollStage(){
 const all=setting('stage')==='random',old=rolled;rolled={};
 if(setting('vibe')==='random')rolled.vibe=pickOther(vibes.map(v=>v.id),old.vibe);
 if(stageRandom('sky'))rolled.sky=pickOther(backgrounds.map(s=>s.id),old.sky??skyId());
 if(all)rolled.arena='auto';
 else if(stageRandom('arena'))rolled.arena=pickOther(arenas.map(a=>a.id),old.arena);
 if(!all&&stageRandom('decorStyle'))rolled.decorStyle=pickOther(decorNames,old.decorStyle);
 if(typeof applySky==='function')applySky(skyId());
 vibeColors()
}
onSetting(k=>{if(['vibe','stage','sky','arena','decorStyle'].includes(k)){rollStage();dirty=true}});
// one new stage right now, it stays until somebody changes it
function shuffleStage(){
 setSetting('stage','fixed');
 setSetting('sky',pickOther(backgrounds.map(s=>s.id),skyId()));setSetting('arena',Math.random()<.6?'auto':pickOther(arenas.map(a=>a.id),setting('arena')))
}
// a new vibe brings its own background and arena
function setVibe(id){
 for(const k of ['sky','arena','decorStyle'])setSetting(k,'auto');
 setSetting('stage','fixed');setSetting('vibe',id)
}
vibeColors();
