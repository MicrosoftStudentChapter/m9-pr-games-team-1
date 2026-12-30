// Balance report: npm run balance [rounds per cell] [v1]. One process per cell group keeps it under a minute.
// The bot is an estimate of a skilled player, see bot.js. v1 plays the old rules (git tag dhruv-v1).
const {spawn}=require('node:child_process'),{game,play}=require('./bot.js');
const args=process.argv.slice(2),tag=args.includes('v1')?'dhruv-v1':undefined;
const [count=200,only,slip]=args.filter(a=>a!=='v1').map(Number);
const names={1:'Cyber',2:'Glitch',3:'Shadow'};
if(only){
 const g=game(tag),row={};let all=0,caught=0;
 for(const type in names){
  let wins=0,taken=0;
  for(let i=0;i<count;i++){const r=play(g,+type,only,1000+i,slip>=0?{slip}:{});wins+=r.win;taken+=r.taken;caught+=r.caught}
  all+=wins;row[names[type]+' win %']=Math.round(wins/count*100);row[names[type]+' crystals']=+(taken/count).toFixed(1)
 }
 row['all win %']=Math.round(all/count/3*100);row['caught %']=Math.round(caught/count/3*100);
 console.log(JSON.stringify(row))
}else{
 const level=n=>new Promise((done,fail)=>{
  const child=spawn(process.execPath,[__filename,count,n,...(tag?['v1']:[])],{stdio:['ignore','pipe','inherit']});let text='';
  child.stdout.on('data',d=>text+=d);child.on('close',code=>code?fail(Error('round '+n+' failed')):done(JSON.parse(text)))
 });
 Promise.all([1,2,3,4,5,6,7,8].map(level)).then(rows=>{
  console.log((tag?'Version 1 rules. ':'')+'Estimate from a bot, '+count+' rounds per cell.');
  console.table(Object.fromEntries(rows.map((r,i)=>['Round '+(i+1),r])))
 })
}
