// Balance report: npm run balance [rounds per cell] [v1] [second] [daily] [guards=5]. One process per cell group keeps it under a minute.
// The bot is an estimate of a skilled player, see bot.js. v1 plays the old rules (git tag dhruv-v1).
const {spawn}=require('node:child_process'),{game,play}=require('./bot.js');
const args=process.argv.slice(2),tag=args.includes('v1')?'dhruv-v1':undefined;
const settings={motion:args.includes('second')?'second':'first',maze:args.includes('daily')?'daily':'random',mapStyle:(args.find(a=>a.startsWith('map='))||'=mix').split('=')[1],mapSize:(args.find(a=>a.startsWith('size='))||'=normal').split('=')[1],difficulty:(args.find(a=>a.startsWith('hard='))||'=normal').split('=')[1],guards:+(args.find(a=>a.startsWith('guards='))||'=0').split('=')[1]||'auto'}; // daily takes a new date for every round
const words=args.filter(a=>isNaN(a)),[count=200,only,slip]=args.filter(a=>!isNaN(a)).map(Number);
const names={1:'Cyber',2:'Glitch',3:'Shadow'};
if(only){
 const g=game(tag,settings),row={};let all=0,caught=0;
 for(const type in names){
  let wins=0,taken=0;
  for(let i=0;i<count;i++){const r=play(g,+type,only,1000+i,slip>=0?{slip}:{});wins+=r.win;taken+=r.taken;caught+=r.caught}
  all+=wins;row[names[type]+' win %']=Math.round(wins/count*100);row[names[type]+' crystals']=+(taken/count).toFixed(1)
 }
 row['all win %']=Math.round(all/count/3*100);row['caught %']=Math.round(caught/count/3*100);
 console.log(JSON.stringify(row))
}else{
 const level=n=>new Promise((done,fail)=>{
  const child=spawn(process.execPath,[__filename,count,n,...words],{stdio:['ignore','pipe','inherit']});let text='';
  child.stdout.on('data',d=>text+=d);child.on('close',code=>code?fail(Error('round '+n+' failed')):done(JSON.parse(text)))
 });
 Promise.all([1,2,3,4,5,6,7,8].map(level)).then(rows=>{
  console.log((words.length?words.join(', ')+'. ':'')+'Estimate from a bot, '+count+' rounds per cell.');
  console.table(Object.fromEntries(rows.map((r,i)=>['Round '+(i+1),r])))
 })
}
