// features menu settings, saved in localStorage
const settingDefaults={
 map:'radar',        // 'radar' (circle around the runner), 'full' or 'off'
 mapEnemies:true,    // show guardians on the map
 mapCrystals:true,   // show crystals on the map
 mapRotate:true,     // turn the radar with the runner
 mapLook:'pixel',    // 'pixel' (square pixels) or 'smooth'
 motion:'first',     // 'first' (version 1 movement and camera) or 'second' (version 2)
 maze:'daily',       // 'daily' (same maze all day) or 'random'
 guards:4,           // how many guardians, 2 to 5. counts from the next round
 vibration:true,     // controller vibration
 aura:true,          // red light around guardians
 fog:true,           // fog thickens with every crystal
 shake:true,         // camera shake
 astronauts:true,    // astronauts drifting around the station
 decor:true,         // design elements on the map, see js3d/decor.js
 decorStyle:'auto',  // 'auto' (follows the runner), 'classic', 'cyber', 'glitch' or 'shadow'
 decorGates:true,decorPillars:true,decorRocks:true,decorLanterns:true,decorBanners:true,decorCrystals:true,decorPlants:true,decorDepth:true,decorEffects:true,
 quality:'high',     // 'high' or 'low'
 sky:'saturn',       // background, see skies in js3d/world.js
 fov:'wide'          // 'normal', 'wide' or 'ultra'
};
const settings={...settingDefaults,...read('settings',{})};
// drop old settings we no longer have
for(const k in settings)if(!(k in settingDefaults))delete settings[k];
const settingListeners=[];
const setting=k=>settings[k];
const onSetting=f=>settingListeners.push(f);
function setSetting(k,v){
 settings[k]=v;save('settings',settings);settingListeners.forEach(f=>f(k,v))
}
