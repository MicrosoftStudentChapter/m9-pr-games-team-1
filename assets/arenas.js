// Colours of the maze. sky: the background it belongs to, hero: the runner it belongs to.
// walls, caps (their tops), floors and tops (light strips) are the many colours. A block of wall has one number in walls, caps and tops.
// Rules, checked in tests/arenas.test.js: floors are dark and calm, walls have the strong colours, strips are bright, and red is only for danger.
// floor, wall, top, bg (fog and gaps) and neb are single colours for the minimap and for "many colours" off.
// decor is the style of the design elements: 0 classic ruins, 1 cyber, 2 glitch, 3 shadow.
const arenas=[
 {id:'ring',name:'RING STATION',sky:'saturn',decor:1,floor:'#173242',wall:'#35708c',top:'#62f4ff',bg:'#041826',neb:'#2bfaff',
  walls:['#23778f','#a87330','#7148a0','#b9583f'],caps:['#2f94a6','#b8873e','#8a63b8','#cf7857'],floors:['#173242','#282545','#1b3835'],tops:['#62f4ff','#ffd45a','#d6b0ff','#ffb487']},
 {id:'harbour',name:'BLUE HARBOUR',sky:'earth',decor:0,floor:'#182f50',wall:'#2f6f9a',top:'#ffd45a',bg:'#06142e',neb:'#2f86c9',
  walls:['#2262b4','#35884a','#a8854a','#7f9db8'],caps:['#3580cc','#52a35c','#bda066','#9db8cc'],floors:['#182f50','#1a3a38','#2b2b4a'],tops:['#8fd4ff','#8cffc0','#ffd45a','#ffffff']},
 {id:'canyon',name:'RED CANYON',sky:'mars',decor:0,floor:'#2b2a38',wall:'#a0543a',top:'#ffd45a',bg:'#2a120e',neb:'#e98a4e',
  walls:['#b4532f','#23857f','#ad7626','#7a3f78'],caps:['#c87045','#3aa096','#bc8a36','#94568e'],floors:['#2b2a38','#1d3338','#342a33'],tops:['#ffc27a','#6ff2e0','#ffe06a','#eba8ff']},
 {id:'horizon',name:'EVENT HORIZON',sky:'hole',decor:3,floor:'#211c30',wall:'#6a4668',top:'#ff9a4a',bg:'#120810',neb:'#ff7a30',
  walls:['#bb5a22','#5a3da2','#28549c','#8c4468'],caps:['#d07838','#7256b8','#3f6fb4','#a55c7e'],floors:['#211c30','#182540','#2b2028'],tops:['#ffa65a','#b9a6ff','#8fc4ff','#ffe2a6']},
 {id:'frost',name:'FROST HALL',sky:'ice',decor:1,floor:'#1b3a4c',wall:'#5f9fba',top:'#e8fbff',bg:'#0d3142',neb:'#98c6da',
  walls:['#5b9fc0','#1f7584','#5e5eae','#439a80'],caps:['#80bcd4','#35929e','#7878ba','#62b498'],floors:['#1b3a4c','#28325a','#1a4040'],tops:['#e8fbff','#8cecff','#cfc8ff','#b0ffe0']},
 {id:'mine',name:'GOLD MINE',sky:'belt',decor:0,floor:'#2c2824',wall:'#8a6a4a',top:'#ffc23a',bg:'#1d130e',neb:'#ffc070',
  walls:['#b57e26','#944a30','#40658e','#64803a'],caps:['#ba8a34','#ad6444','#587ea6','#7f9a50'],floors:['#2c2824','#222b38','#282e22'],tops:['#ffc84a','#ffa468','#9fd4ff','#dff28a']},
 {id:'nebula',name:'NEBULA CLUB',sky:'galaxy',decor:3,floor:'#251842',wall:'#7a3a9a',top:'#4affe0',bg:'#170838',neb:'#ff4ac8',
  walls:['#9c2f92','#4144bc','#16858f','#c07a2c'],caps:['#b54caa','#5c60d0','#30a0a6','#bc8436'],floors:['#251842','#162248','#15303c'],tops:['#ff96ea','#9cb4ff','#4affe0','#ffdc78']},
 {id:'arcade',name:'ARCADE',sky:'retro',decor:1,floor:'#1e1644',wall:'#6332a8',top:'#ff7ad6',bg:'#1a0636',neb:'#ff8a3d',
  walls:['#6230b0','#c65c22','#10808e','#a82c74'],caps:['#7a48c8','#dc7a38','#289ca6','#c04690'],floors:['#1e1644','#2c163c','#112548'],tops:['#c8a4ff','#ffb65a','#5cf2ff','#ff96d8']},
 {id:'lunar',name:'LUNAR BASE',sky:'moon',decor:1,floor:'#2b2d3a',wall:'#7c7f94',top:'#ffd45a',bg:'#12131c',neb:'#a2a2ac',
  walls:['#7c7f94','#34569a','#a4842a','#96523c'],caps:['#989bae','#4c70b2','#b4963e','#ae6c52'],floors:['#2b2d3a','#222f48','#34312e'],tops:['#ffffff','#a4d2ff','#ffd45a','#ffb890']},
 // calm arenas, one for every vibe: two wall colours in turn, one floor, one accent (tops), quiet drawings.
 // day 0..1 is how sunny it is, shade the colour of the soft shadows. Floors may be lighter here, tops of the walls are the lightest.
 {id:'park',name:'SUNNY PARK',sky:'day',decor:0,calm:true,day:1,shade:'#8fa4e0',floor:'#4a6684',wall:'#3f9fdc',top:'#ffd95a',bg:'#a9dcf5',neb:'#dff4ff',
  walls:['#3f9fdc','#f0deb8'],caps:['#6cc0f2','#ffe9bc'],floors:['#4a6684'],tops:['#ffd95a','#ffd95a']},
 {id:'sweets',name:'SWEET SHOP',sky:'cotton',decor:0,calm:true,day:1,shade:'#94a6dc',floor:'#456a8e',wall:'#66ccb0',top:'#fff6fb',bg:'#f3cfe6',neb:'#ffeaf6',
  walls:['#66ccb0','#f4bccb'],caps:['#88ecca','#ffdce2'],floors:['#456a8e'],tops:['#fff6fb','#fff6fb']},
 {id:'reef',name:'CORAL REEF',sky:'lagoon',decor:1,calm:true,day:1,shade:'#7ba0dc',floor:'#33687f',wall:'#2fa3b8',top:'#fff2cc',bg:'#7fd0dc',neb:'#d6f6f4',
  walls:['#2fa3b8','#f0907a'],caps:['#5ccbd6','#ffb298'],floors:['#33687f'],tops:['#fff2cc','#fff2cc']},
 {id:'terrace',name:'WARM TERRACE',sky:'dusk',decor:0,calm:true,day:.85,shade:'#9a70b4',floor:'#5a3f62',wall:'#dc9c84',top:'#ffe08a',bg:'#f5b28a',neb:'#ffd9a8',
  walls:['#dc9c84','#73659e'],caps:['#f0bfa8','#9a90c8'],floors:['#5a3f62'],tops:['#ffe08a','#ffe08a']},
 {id:'garden',name:'TEA GARDEN',sky:'meadow',decor:0,calm:true,day:1,shade:'#84aaa8',floor:'#4c6a58',wall:'#70b068',top:'#ffe58a',bg:'#bfe0b0',neb:'#eef8dc',
  walls:['#70b068','#eee0ba'],caps:['#94d07e','#f8ebc4'],floors:['#4c6a58'],tops:['#ffe58a','#ffe58a']},
 {id:'rooftop',name:'LO-FI ROOF',sky:'night',decor:1,calm:true,day:.45,shade:'#4a4a90',floor:'#262b50',wall:'#4a5596',top:'#ffc878',bg:'#2a3060',neb:'#4a4a8a',
  walls:['#465a9c','#855494'],caps:['#6278bc','#a274ac'],floors:['#262b50'],tops:['#ffc878','#ffc878']},
 {id:'porcelain',name:'PORCELAIN',sky:'mist',decor:1,calm:true,day:1,shade:'#a4aac4',floor:'#616a7c',wall:'#b4bcca',top:'#f2c46a',bg:'#dfe3e8',neb:'#ffffff',
  walls:['#b4bcca','#e6e1d8'],caps:['#c8d0dd','#f6f0e4'],floors:['#616a7c'],tops:['#f2c46a','#f2c46a']},
 {id:'rainbow',name:'RAINBOW',decor:0,floor:'#27243c',wall:'#6b5a8e',top:'#ffd45a',bg:'#0b0d2a',neb:'#8a6cff',
  walls:['#bd4236','#c26c1c','#a68c20','#33903f','#148088','#2462c0','#6c3ab8','#ac3480'],caps:['#d05c4c','#d68636','#b49c34','#4eaa56','#2c9ca0','#3e7ed4','#8654cc','#b04488'],
  floors:['#27243c','#1c2d46','#1c3634','#33291f'],tops:['#ffb09a','#ffb65a','#ffee6a','#9cff9a','#6cf4f0','#94c8ff','#ccaaff','#ff9cdc']},
 {id:'cyber',name:'CYBER BLUE',hero:1,decor:1,floor:'#1a3a50',wall:'#35708c',top:'#62f4ff',bg:'#041826',neb:'#2bfaff',
  walls:['#35708c','#28578a','#35838a'],caps:['#41829c','#366a9e','#479a9c'],floors:['#1a3a50','#1a2f52','#173c44'],tops:['#62f4ff','#8ecbff','#7dffe6']},
 {id:'glitch',name:'GLITCH PINK',hero:2,decor:2,floor:'#371d46',wall:'#8a3d7e',top:'#ff8fd0',bg:'#1c0722',neb:'#ff529b',
  walls:['#8a3d7e','#6a3a92','#9a3a62'],caps:['#a04f92','#7e4ea8','#b04e78'],floors:['#371d46','#2a1f4c','#3c1c3c'],tops:['#ff8fd0','#d49cff','#ffb0c8']},
 {id:'shadow',name:'SHADOW VIOLET',hero:3,decor:3,floor:'#201a38',wall:'#46376e',top:'#b088ff',bg:'#0a0716',neb:'#7b4fd8',
  walls:['#46376e','#383a78','#5a3a72'],caps:['#574784','#484b8e','#6c4a86'],floors:['#201a38','#1a1c3a','#271a36'],tops:['#b088ff','#93a4ff','#d79cff']},
 {id:'volt',name:'VOLT GREEN',hero:5,decor:1,floor:'#1b3324',wall:'#3f8048',top:'#a4ff3d',bg:'#061c10',neb:'#4dff7a',
  walls:['#3a7a44','#277466','#6a7c2c'],caps:['#4a9054','#378a7a','#7f943c'],floors:['#1b3324','#18332f','#2a331c'],tops:['#a4ff3d','#6cffc4','#e6ff6a']},
 {id:'blaze',name:'BLAZE GOLD',hero:4,decor:0,floor:'#33271d',wall:'#95602a',top:'#ffb02e',bg:'#231004',neb:'#ff8a2a',
  walls:['#a0682a','#944426','#927c30'],caps:['#b67e3c','#a85a36','#a8923e'],floors:['#33271d','#33232a','#2c2a1c'],tops:['#ffb02e','#ff9a5c','#ffe26a']}
];
