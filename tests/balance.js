// Balance report: npm run balance [rounds per cell]. One process per level keeps it well under a minute.
// The bot is not a person. Compare rows and columns with each other; do not read them as real win rates.
const {spawn}=require('node:child_process'),{game,play}=require('./bot.js');
const [count=200,only]=process.argv.slice(2).map(Number);
if(only){
 const g=game(),row={};
 for(const [type,name] of [[1,'Cyber'],[2,'Glitch'],[3,'Shadow']]){
  let wins=0,taken=0;
  for(let i=0;i<count;i++){const r=play(g,type,only,1000+i,.3);wins+=r.win;taken+=r.taken}
  row[name+' win %']=Math.round(wins/count*100);row[name+' crystals']=+(taken/count).toFixed(2)
 }
 console.log(JSON.stringify(row))
}else{
 const level=n=>new Promise((done,fail)=>{
  const child=spawn(process.execPath,[__filename,count,n],{stdio:['ignore','pipe','inherit']});let text='';
  child.stdout.on('data',d=>text+=d);child.on('close',code=>code?fail(Error('level '+n+' failed')):done(JSON.parse(text)))
 });
 Promise.all([1,2,3,4,5,6,7,8].map(level)).then(rows=>{
  console.log('Bot results, '+count+' rounds per cell. Relative only.');
  console.table(Object.fromEntries(rows.map((r,i)=>['Round '+(i+1),r])))
 })
}
