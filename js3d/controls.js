// Keys follow the runner: 0 right, 1 turn around, 2 left, 3 run on.
// Gives the direction in the maze for steer().
const doubleTap=.2; // seconds
function worldDir(p,key){
 // The second tap of a quick double tap often lands just after the turn. It belongs to that
 // turn, without this it would be a U-turn into the next lane. A quick double tap is under .2 s apart,
 // and the nearest next lane is more than .2 s away, so a second left on purpose still counts.
 if(key===p.side&&p.sinceTurn<doubleTap)return p.wish??p.d;
 return (p.d+[1,2,3,0][key])%4
}
