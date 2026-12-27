// The part of two-device play that needs no browser: a shot survives being sent, and bad data is refused.
//   node tools/test-online.mjs
import assert from 'node:assert/strict'
import {hole,simulate,configure,recommend,distance} from '../links.js'
import {packShot,readShot,packState,readState,readMatch,newRound,thin} from '../online.js'
let worst=0,big=0,shots=0
for(const physics of ['real','arcade']){configure({physics})
 for(const i of [0,2,4,6,9,13]){const h=hole(i);let b={x:0,d:0}
  for(let s=0;s<9;s++){
   const q=simulate(h,b,{...recommend(h,b),timing:(s%3-1)*.1,kind:'standard',shape:s%2?.4:0,height:0,seed:s*77+i}),club=recommend(h,b).club
   q.end={x:Math.round(q.end.x*1000)/1000,d:Math.round(q.end.d*1000)/1000};Object.assign(q,{club,aim:.1,word:'Big <Run>',quality:'Pure'})
   const o=JSON.parse(JSON.stringify(packShot(q,{g:.9,kind:'back',shape:.4,height:0,timing:.1},{n:s+1,idx:0,pin:h.pin})))
   big=Math.max(big,JSON.stringify(o).length);const r=readShot(o,h.height);assert(r,'refused a real shot '+JSON.stringify(o));shots++
   assert.deepEqual(r.end,q.end);assert.equal(r.holed,!!q.holed);assert.equal(r.word,'Big Run');assert.equal(r.swing.kind,'back');assert.equal(!!r.path.find(p=>p.cup),!!q.path.find(p=>p.cup))
   // every point of the true path is close to the path shown on the other device at that time
   let j=1;for(const p of q.path){while(j<r.path.length-1&&r.path[j].t<p.t)j++;const a=r.path[j-1],c=r.path[j],u=Math.min(1,Math.max(0,(p.t-a.t)/(c.t-a.t)));worst=Math.max(worst,Math.hypot(a.x+u*(c.x-a.x)-p.x,a.y+u*(c.y-a.y)-p.y,a.d+u*(c.d-a.d)-p.d))}
   for(const [k,v] of [['p',[1,2,3]],['p',Array(8).fill(0)],['e',[NaN,0]],['e',[1e9,0]],['c',14],['pen','x'],['r',null],['n',-1]])assert.equal(readShot({...o,[k]:v},h.height),null,'took a bad '+k)
   b=q.end;if(q.holed||distance(b,h.pin)<.05)break
  }}}
console.log(shots+' shots sent. Furthest from the true path '+(worst*100).toFixed(1)+' cm, largest '+big+' bytes');assert(worst<.35);assert(big<2900)
const known=i=>i<118,good={id:'abcdef1234',m:'full',sky:'rain',ids:[...Array(18).keys()],set:{physics:'real',difficulty:'tour',level:'tour',stimp:10.5,ground:'normal',temp:20,altitude:0},names:['A<b>','B']}
const m=readMatch(good,known);assert.deepEqual(m.names,['Ab','B'])
for(const bad of [null,{},{...good,m:'rush'},{...good,ids:[200]},{...good,sky:'<x>'},{...good,set:{...good.set,physics:'<img>'}},{...good,id:'../x'}])assert.equal(readMatch(bad,known),null)
const r=newRound(m);r.cards=[{i:0,n:4,other:5}];r.idx=1;r.seats[0]={ball:{x:1.5,d:200},shots:2,done:false};const st=JSON.parse(JSON.stringify(packState(r,7,0))),back=readState(st,m)
assert.deepEqual(back.seats,r.seats);assert.deepEqual(back.cards,r.cards);assert.equal(back.n,7)
for(const bad of [null,{...st,i:99},{...st,k:2},{...st,s:[[0,0,0,0,0]]},{...st,c:[['<b>',1]]},{...st,c:[]}])assert.equal(readState(bad,m),null)
r.idx=17;r.cards=Array.from({length:17},()=>({n:10,other:10}));console.log('PASS checks. Match '+JSON.stringify(good).length+' bytes, state '+JSON.stringify(packState(r,300,2)).length+' bytes')
