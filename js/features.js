// Features menu. Each row is one setting with all of its choices in view.
const onOff=[[true,'ON'],[false,'OFF']];
const mapStyles=[['radar','RADAR'],['full','FULL'],['off','OFF']];
const featureGroups={
 Map:[['map','Style',mapStyles],['mapEnemies','Show enemies'],['mapCrystals','Show crystals'],['mapRotate','Rotate with runner']],
 Display:[['fov','Field of view',[['normal','NORMAL'],['wide','WIDE'],['ultra','ULTRA']]],['quality','Graphics',[['high','HIGH'],['low','LOW']]]],
 World:[['aura','Red guardian light'],['fog','Crystal fog'],['astronauts','Astronauts'],['shake','Camera shake']],
 Sound:[['music','Music'],['sfx','Sound effects']]
};
const featureList=Object.values(featureGroups).flat();
const choicesOf=k=>featureList.find(f=>f[0]===k)[2]||onOff;
const featureValue=k=>k==='music'?music:k==='sfx'?sfx:setting(k);
function setFeature(k,v){
 if(k==='music'){music=v;save(k,v);audioIcon()}
 else if(k==='sfx'){sfx=v;save(k,v);audioIcon()}
 else setSetting(k,v);
 showFeatures()
}
function changeFeature(k,step){
 const list=choicesOf(k),i=list.findIndex(([v])=>v===featureValue(k));
 setFeature(k,list[(Math.max(0,i)+step+list.length)%list.length][0]);fx('ui')
}
const featureRow=([k,name])=>'<button class="row" data-do="set" data-k="'+k+'"><span>'+name+'</span><span class="opts">'+choicesOf(k).map(([,t],i)=>'<i data-v="'+i+'">'+t+'</i>').join('')+'</span></button>';
const featureGroup=name=>'<h3>'+name+'</h3>'+featureGroups[name].map(featureRow).join('');
function showFeatures(){
 dialog.querySelectorAll('.row').forEach(row=>{
  const k=row.dataset.k,list=choicesOf(k),i=list.findIndex(([v])=>v===featureValue(k));
  row.querySelectorAll('i').forEach((el,j)=>el.classList.toggle('on',i===j));
  row.setAttribute('aria-label',row.firstChild.textContent+': '+(list[i]?.[1]||''));
  row.classList.toggle('dim',k==='mapRotate'?setting('map')!=='radar':['mapEnemies','mapCrystals'].includes(k)&&setting('map')==='off')
 })
}
function features(){
 popup('FEATURES','<div class="feat"><div>'+featureGroup('Map')+featureGroup('Display')+'</div><div>'+featureGroup('World')+featureGroup('Sound')+'</div></div><div class="ends">'+link('Reset to defaults','defaults')+primary('DONE','close')+'</div>'+hint('features'),'wide');
 showFeatures()
}
function featureDefaults(){
 for(const k in settingDefaults)setSetting(k,settingDefaults[k]);
 setFeature('music',true);setFeature('sfx',true)
}
function cycleMap(){
 const i=mapStyles.findIndex(([v])=>v===setting('map')),[v,name]=mapStyles[(i+1)%mapStyles.length];
 setSetting('map',v);toast('MAP: '+name)
}
