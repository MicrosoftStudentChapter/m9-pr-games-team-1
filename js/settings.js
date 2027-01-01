// features menu settings, saved in localStorage
const settingDefaults={
 map:'radar',        // 'radar' (circle around the runner), 'full' or 'off'
 mapEnemies:true,    // show guardians on the map
 mapCrystals:true,   // show crystals on the map
 mapRotate:true,     // turn the radar with the runner
 mapLook:'pixel',    // 'pixel' (square pixels) or 'smooth'
 motion:'first',     // 'first' (version 1 movement and camera) or 'second' (version 2)
 maze:'random',      // 'random' (a new map for every try) or 'daily' (the same maps all day for everybody)
 mapStyle:'mix',     // kind of map, see maps in js/maze.js, or 'mix'
 mapSize:'normal',   // 'normal', 'big' or 'huge', see mapSizes in js/maze.js. counts from the next round
 twins:true,         // bigger maps: the same crystal in two places in the first rounds
 laterFog:true,      // bigger maps: thicker fog once there is only one crystal
 difficulty:'normal',// 'easy', 'normal', 'hard' or 'insane', see difficulties in js/enemies.js. counts from the next round
 guards:'auto',      // how many guardians: 'auto' (from map size and difficulty, see guardTable in js/enemies.js) or 2 to 20. counts from the next round
 guardMix:true,      // a new random mix of the 20 guardians every try, off = always the first ones
 idle:30,            // seconds without input until the waiting screen (the game playing itself and the top five) comes, false = never
 vibration:true,     // controller vibration
 aura:true,          // red light around guardians
 fog:true,           // fog thickens with every crystal
 shake:true,         // camera shake
 astronauts:true,    // astronauts drifting around the station
 decor:true,         // design elements on the map, see js3d/decor.js
 decorTidy:true,     // elements stand in calm even rows, off = scattered as in version 5
 decorStyle:'auto',  // 'auto' (follows the arena), 'classic', 'cyber', 'glitch', 'shadow' or 'random'
 decorGates:true,decorPillars:true,decorRocks:true,decorLanterns:true,decorBanners:true,decorCrystals:true,decorPlants:true,decorDepth:true,decorEffects:true,
 vibe:'sunny',       // mood of the whole game, see vibes in js/stage.js, or 'random'
 stage:'fixed',      // 'fixed' or 'random': a new background with its own arena for every try
 sky:'auto',         // background: 'auto' (from the vibe), 'random' or an id from js/stage.js
 pixelSky:true,      // backgrounds in big pixels, off = smooth
 arena:'auto',       // colours of the maze: 'auto' (fits the background), 'runner', 'random' or an id from assets/arenas.js
 arenaColors:true,   // many colours on walls and floor, off = one colour
 arenaGlow:true,     // light strips on the walls
 heroDetail:true,    // detailed runners, off = the simple ones from version 5
 foeDetail:true,     // detailed guardians, off = the simple ones
 heroCute:true,      // softer, rounder, friendlier runners
 foeCute:true,       // the same for the guardians
 heroLight:true,     // light around the runner, so it stands out
 foeLight:true,      // bright edge on the guardians
 pickPower:true,     // choose the ability on its own page, off = every runner has its own
 coins:true,         // a coin on every corner
 bigCoins:true,      // a few big ones for 20 points
 coinText:true,      // +10 or +20 next to the score
 floorGlow:true,     // the floor lights up in the runner's colour where it has been
 popWave:true,       // a wave of light runs over the floor when a crystal is collected
 popBits:true,       // soft pop with sparkles for every pickup
 ribbon:true,        // ribbon of light behind the runner
 bounce:true,        // bouncy running, landing and turning
 softCamera:true,    // the camera glides and leans into turns
 quality:'high',     // 'high' or 'low'
 fov:'wide'          // 'normal', 'wide' or 'ultra'
};
const settings={...settingDefaults,...read('settings',{})};
// settings from before there were vibes: start with the new look
if(!('vibe' in read('settings',{}))){settings.sky=settings.arena='auto'}
// version 7 starts with a new map for every try
if(!('mapStyle' in read('settings',{})))settings.maze='random';
// since version 8.1 the number of guardians follows the map and the difficulty
if(!('guardMix' in read('settings',{})))settings.guards='auto';
// drop old settings we no longer have
for(const k in settings)if(!(k in settingDefaults))delete settings[k];
const settingListeners=[];
const setting=k=>settings[k];
const onSetting=f=>settingListeners.push(f);
function setSetting(k,v){
 settings[k]=v;save('settings',settings);settingListeners.forEach(f=>f(k,v))
}
