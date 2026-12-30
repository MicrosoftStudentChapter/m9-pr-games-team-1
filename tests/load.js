// Loads the real browser files into a private node:vm context, with drawing stubbed out.
const fs=require('node:fs'),{execFileSync}=require('node:child_process'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const files=['js/maze.js','js/state.js','js/settings.js','js3d/audio3d.js','js/player.js','js/enemies.js','js/engine.js','js/autoplay.js','js3d/controls.js'];
// Stand-ins for the files that need a page. calls records what the rules asked for.
const stubs=`
const calls=[],crystals=Array.from({length:9},(_,i)=>[i,'','','#fff']);
let yaw=0,stepGap=.32,help,buzz,warned;
const burst=()=>{},shatter=()=>{},updateParticles=()=>{},render=()=>{},requestAnimationFrame=()=>{};
const result=()=>calls.push('result'),pause=()=>calls.push('pause'),popup=()=>{};
const window=globalThis,localStorage={getItem:()=>null,setItem(){}};
`;
// Small seeded generator so every run is the same.
const random=seed=>()=>{
 seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);
 t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296
};
// Returns run(code), which evaluates code in the same scope as the game's own globals.
// tag loads the rules of an older version from git.
function load({seed=1,globals={},tag}={}){
 const context=vm.createContext({...globals});
 const source=files.filter(f=>!tag||f!=='js/autoplay.js').map(f=>tag?execFileSync('git',['show',tag+':'+f],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,f),'utf8')).join('\n;\n');
 const run=vm.runInContext('(()=>{'+stubs+source+'\n;return code=>eval(code)})()',context);
 const reseed=s=>{vm.runInContext('Math',context).random=random(s)};
 reseed(seed);
 // the daily maze is the default, but tests want a new one for every seed
 if(!tag)run("settings.maze='random'");
 return {run,reseed}
}
// The route planner alone, so the bot can also play the version 1 rules with it.
const planner=()=>{
 const source=fs.readFileSync(path.join(root,'js/autoplay.js'),'utf8');
 return Function(source.slice(0,source.indexOf('const demoGame'))+';return {planRoute,turnAhead}')()
};
module.exports={load,random,planner};
