// Two players on one device. Each seat keeps its own ball and strokes for the hole; the one farther from the pin plays next.
export const SEATS=[{css:'#ffd36b',ball:0xffe39a},{css:'#8fd0ff',ball:0x9ad4ff}]
const TWO=['match','quick','set','front','back','full','pin','long']
export const canPair=m=>TWO.includes(m)
export const freshSeats=()=>[0,1].map(()=>({ball:{x:0,d:0},shots:0,done:false}))
// The seat to play next: anyone still on the tee first (the honour holder before the other), then whoever is farther out. -1 when both are done.
export function nextSeat(seats,pin,honour=0){
 const left=[honour,1-honour].filter(k=>!seats[k].done),far=k=>Math.hypot(seats[k].ball.x-pin.x,seats[k].ball.d-pin.d)
 if(!left.length)return -1
 const tee=left.find(k=>!seats[k].shots);if(tee!=null)return tee
 return left.reduce((a,k)=>far(k)>far(a)+1e-6?k:a)
}
// Above 0: player 1 is ahead. In match play by holes, on the drives and approaches by distance, otherwise by strokes.
export const lead=(m,cards)=>cards.reduce((v,c)=>v+(m==='match'?Math.sign(c.other-c.n):m==='pin'?c.other-c.val:c.other-c.n),0)
export const longest=cards=>[Math.max(0,...cards.map(c=>c.val)),Math.max(0,...cards.map(c=>c.other))]
// Which player won one card: 1, 2, or 0 for a tie.
export function won(m,c){const a=c.val??c.n,d=m==='long'?a-c.other:c.other-a;return Math.abs(d)<1e-9?0:d>0?1:2}
export const cleanName=(s,k)=>String(s??'').replace(/[<>&"']/g,'').replace(/\s+/g,' ').trim().slice(0,12)||'Player '+(k+1)
// Rounds saved by Rev 6 before two balls were in play: player 2 started after player 1 had finished.
export function upgrade(r,names){
 if(r.m!=='match'||r.seats)return r
 const s=freshSeats();if(r.player){s[0]={ball:{x:0,d:0},shots:r.opponent,done:true}}s[r.player]={ball:{...r.ball},shots:r.shots,done:false}
 return Object.assign(r,{seats:s,names,honour:0})
}
