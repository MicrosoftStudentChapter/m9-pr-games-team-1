// Keys follow the runner: 0 right, 1 turn around, 2 left, 3 run on.
// Gives the direction in the maze for steer().
function worldDir(p,key){
 const at=p.next??p.n;
 // The queued turn is about to happen, so a left or right now is meant for after it.
 // p.after tells steer() that this direction waits behind the queued one.
 const second=key%2===0&&p.moving&&p.wish!=null&&p.wish%2!==p.d%2&&graph[at][p.wish]!=null;
 const d=((second?p.wish:p.d)+[1,2,3,0][key])%4;
 p.after=second?d:null;return d
}
