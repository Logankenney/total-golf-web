import assert from 'node:assert/strict'
import {resolveCup,CUP,DEPTH} from '../cup.js'
import {playback} from '../flight-clock.js'
import {configure,hole,simulate,recommend} from '../links.js'
const table={pin:{x:0,d:0},height:()=>0}
const roll=(off,v,flag=true,arcade=false)=>resolveCup(table,off,-.08,off,.08,0,v,0,.16/v,flag,arcade)
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
assert.equal(roll(.035,.6).kind,'drop')
assert.equal(roll(.035,1.5).kind,'lip')
assert.equal(roll(0,5).kind,'stick')
assert.equal(roll(0,5,false).kind,'lip')
assert.equal(roll(CUP+.00001,1),null)
assert.equal(roll(0,1.8,false,true).kind,'drop')
assert.equal(roll(0,1.8,false,false).kind,'lip')
let count=0
for(const arcade of [true,false])for(const flag of [true,false])for(let off=0;off<54;off++)for(let i=1;i<=60;i++){
 const v=i*.1,a=roll(off*.001,v,flag,arcade),b=roll(-off*.001,v,flag,arcade)
 assert.equal(a.kind,b.kind);near(a.vx,-b.vx);near(a.vd,b.vd)
 assert(Math.hypot(a.vx,a.vd)<=v+1e-7)
 let t=-1
 for(const p of a.pts){
  assert(p.t>t&&Number.isFinite(p.t+p.x+p.y+p.d))
  assert(p.y>=-DEPTH-.00001)
  t=p.t
 }
 if(a.holed)near(a.pts.at(-1).y,-DEPTH)
 count+=2
}
console.log('PASS',count,'cup crossings with mirrored offsets, 60 speeds, pin in and out, both tunings')
for(const physics of ['real','arcade']){
 configure({physics})
 const h=hole(0),tee={x:0,d:0},s=simulate(h,tee,{club:0,power:1,aim:0,timing:0,seed:4})
 s.club=0
 const original=JSON.stringify(s)
 for(const [mode,scale] of [['quick',1],['long',1.5],['slow',2]]){
  const f=playback(s,mode)
  near(f.land,s.flightTime*scale)
  assert(f.at.every((v,i,a)=>!i||v>=a[i-1]))
  const replay=playback(s,mode,true)
  near(replay.at.at(-1),s.path.at(-1).t)
 }
 assert.equal(JSON.stringify(s),original)
 const g=hole(19)
 for(const ft of [3,6,12,25]){
  const b={x:g.pin.x,d:g.pin.d-ft*.3048}
  const setup=recommend(g,b)
  assert.equal(setup.club,13)
  const putt=simulate(g,b,{...setup,seed:11,timing:0})
  putt.club=13
  const seq=playback(putt)
  assert.equal(seq.land,0)
  assert(seq.at.every(Number.isFinite))
  if(putt.holed){near(putt.end.d,g.pin.d);assert(seq.cupAt>0)}
 }
 console.log('PASS',physics,'playback, replay, drill starts and shot data')
}
