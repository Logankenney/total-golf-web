// Number checks for physics-real.js. node tools/test-physics.mjs
import * as P from '../physics-real.js'
import {PGA} from './tour-data.mjs'
import * as W from '../swing.js'
let fails=0;const ok=(name,pass,info)=>{console.log((pass?'PASS ':'FAIL ')+name+'  '+info);if(!pass)fails++}
const yd=m=>(m/P.YD).toFixed(1),flat=(surf,gx=0,gd=0,pin={x:1e6,d:1e6})=>({wind:{x:0,d:0},height:(x,d)=>gx*x+gd*d,lie:()=>surf,trees:[],pin})
const Z={x:0,d:0},calm={gust:0}
// stock carries
const rows=['Driver','3-wood','5-wood','Hybrid','5 Iron','6 Iron','7 Iron','8 Iron','9 Iron','PW']
rows.forEach((n,k)=>{const pub=PGA.find(r=>r[0]===n)[9],c=P.assumedShot({club:k,power:1,aim:0}).carry/P.YD;ok('stock '+n,Math.abs(c/pub-1)<=.03,`${c.toFixed(1)} yd, published ${pub}`)})
for(const l of ['tour','scratch','mid'])console.log('  '+l.padEnd(8)+P.STOCK.map((_,k)=>Math.round(P.assumedShot({club:k,power:1,aim:0},{level:l}).carry/P.YD)).join(' '))
// putting, measured on the model without a hole
const roll=(v,env,h=flat('green'))=>P.simulateReal(h,Z,{club:13,power:v/P.PUTT_MAX,aim:0,nocup:true},{...calm,...env})
let lo=.5,hi=5;for(let i=0;i<30;i++){const m=(lo+hi)/2;roll(m,{stimp:10}).total>3?hi=m:lo=m}
const theory=Math.sqrt(3/(12/49/(P.SURFACE.green.slide*P.G)+25/49/(2*P.stimpDecel(10))))
ok('3 m putt, flat, Stimp 10',Math.abs(hi-theory)<.03,`${hi.toFixed(2)} m/s off the putter (hand formula ${theory.toFixed(2)}; ${Math.sqrt(6*P.stimpDecel(10)).toFixed(2)} if it rolled from the start)`)
for(const s of [8,10.5,13]){const b={p:[0,0,0],v:[0,0,1.83],w:P.rollingSpin([0,0,1.83])};let d=0;while(P.groundStep(b,0,0,P.surface('green',{stimp:s}),P.DT))d+=b.v[2]*P.DT;ok('Stimpmeter roll '+s,Math.abs(d/.3048-s)<.15,(d/.3048).toFixed(2)+' ft')}
const br=roll(hi,{stimp:10},flat('green',.02));ok('2% side slope breaks downhill',br.end.x<-.05,`falls towards -x by ${(-br.end.x*100).toFixed(0)} cm over 3 m`)
const up=roll(hi,{stimp:10},flat('green',0,.02)).total,dn=roll(hi,{stimp:10},flat('green',0,-.02)).total;ok('uphill short, downhill long',up<3&&dn>3,`${up.toFixed(2)} m / ${dn.toFixed(2)} m`)
// the hole
const putt=(v,x,flag=true)=>P.simulateReal(flat('green',0,0,{x,d:.3}),Z,{club:13,power:v/P.PUTT_MAX,aim:0},{...calm,stimp:10,flag})
let cap=0;for(let v=.5;v<4;v+=.01)if(putt(v,0,false).holed)cap=v
const at=v=>{const r=roll(v,{stimp:10}),i=r.path.findIndex(q=>q.d>.3),a=r.path[i-1],b=r.path[i];return (b.d-a.d)/(b.t-a.t)}
ok('centre capture limit, stick out',Math.abs(at(cap)-1.63)<.1,`${at(cap).toFixed(2)} m/s at the hole`)
ok('edge putt lips out at pace',!putt(1.6,.045).holed&&putt(1.6,.045).lips===1,'45 mm off centre')
ok('edge putt drops slowly',putt(.95,.03).holed,'30 mm off centre')
// run-out
const run=(k,surf,o={},env={})=>{const r=P.simulateReal(flat(surf),Z,{club:k,power:1,aim:0,mean:true,nocup:true,...o},{...calm,...env});return{r,run:(r.total-r.carry)/P.YD}}
const dr=run(0,'fairway');ok('driver runs 15 to 30 yd on fairway',dr.run>=15&&dr.run<=30,dr.run.toFixed(1)+' yd')
for(const k of [6,9,11,12]){const w=run(k,'green');ok(P.STOCK[k][4]+' rpm club '+k+' on green',Math.abs(w.run)<(k===6?12:5),w.run.toFixed(1)+' yd after landing, '+w.r.bounces+' bounces')}
// curve
const cv=o=>P.assumedShot({club:6,power:1,aim:0,...o}).end.x/P.YD
ok('fade right, draw left of a push',cv({shape:1})>cv({shape:0})-8&&cv({shape:-1})<8,`fade ${cv({shape:1}).toFixed(1)}, draw ${cv({shape:-1}).toFixed(1)} yd`)
const late=run(0,'fairway',{timing:.3}).r.end.x/P.YD,early=run(0,'fairway',{timing:-.3}).r.end.x/P.YD;ok('late goes right, early left',late>5&&early<-5,`driver ${late.toFixed(0)} / ${early.toFixed(0)} yd at 30% error`)
for(const [n,s] of [['stock',0],['backspin',1],['low',-1],['high',2]]){const q=run(6,'green',{spin:s});console.log('  7i '+n.padEnd(9),`carry ${yd(q.r.carry)} apex ${yd(q.r.apex)} land ${q.r.land.toFixed(0)} spin ${q.r.spinRate.toFixed(0)} run ${q.run.toFixed(1)}`)}
// air and wind
const hot=P.assumedShot({club:0,power:1,aim:0},{temp:35}).carry,cold=P.assumedShot({club:0,power:1,aim:0},{temp:5}).carry,high=P.assumedShot({club:0,power:1,aim:0},{altitude:1600}).carry,sea=P.assumedShot({club:0,power:1,aim:0}).carry
ok('warm and high air carry further',hot>sea&&sea>cold&&high>sea*1.03,`5C ${yd(cold)}, 20C ${yd(sea)}, 35C ${yd(hot)}, 1600 m ${yd(high)} yd`)
{const y=(club,level,env)=>P.assumedShot({club,power:1,aim:0},{level,...env}).carry,clubs=[...Array(13).keys()],levels=['tour','scratch','mid'],gain=(k,l,e)=>(y(k,l,e)/y(k,l,{})-1)*100
 const d=levels.map(l=>gain(0,l,{altitude:1600}));ok('tour driver gains 5 to 7% at 1,600 m, slower swings a little less',d[0]>=5&&d[0]<=7&&d[0]>d[1]&&d[1]>d[2]&&d[2]>1,d.map(v=>v.toFixed(1)+'%').join(', '))
 let least=[99],drop=[99],slow=99;for(const l of levels)for(const k of clubs){for(const altitude of [500,1000,1600,2200]){const g=gain(k,l,{altitude});if(g<least[0])least=[g,k,l,altitude]}const g=y(k,l,{temp:35})/y(k,l,{})-1,c=1-y(k,l,{temp:5})/y(k,l,{}),w=Math.min(g,c)*100;if(l==='mid')slow=Math.min(slow,w);else if(w<drop[0])drop=[w,k,l]}
 ok('every club flies further in thin air',least[0]>0,`least ${least[0].toFixed(2)}%, club ${least[1]} ${least[2]} at ${least[3]} m`);ok('every Tour and Scratch club flies further when warm, shorter when cold',drop[0]>0,`least change ${drop[0].toFixed(2)}% for 15 C, club ${drop[1]} ${drop[2]}`);ok('a slow swing loses almost nothing in hot air',slow>-.3,`worst ${slow.toFixed(2)}%`)}
const wind=(x,d)=>{const h=flat('fairway');h.wind={x,d};return P.simulateReal(h,Z,{club:6,power:1,aim:0,mean:true},calm)}
ok('wind works both ways',wind(0,4.47).carry>wind(0,-4.47).carry&&wind(4.47,0).end.x>5,`7i, 10 mph: helping ${yd(wind(0,4.47).carry)}, hurting ${yd(wind(0,-4.47).carry)}, cross drift ${yd(wind(4.47,0).end.x)} yd`)
let t0=performance.now();for(let i=0;i<20;i++)run(0,'fairway');console.log('  driver simulation '+((performance.now()-t0)/20).toFixed(1)+' ms')
const s=JSON.stringify,a=P.simulateReal(flat('rough'),Z,{club:6,power:1,aim:0,seed:7});ok('same seed, same shot',s(a)===s(P.simulateReal(flat('rough'),Z,{club:6,power:1,aim:0,seed:7})),'replay safe')
const fl=Array.from({length:200},(_,i)=>P.simulateReal(flat('rough'),Z,{club:6,power:1,aim:0,seed:i+1},calm).carry/P.YD).sort((a,b)=>a-b);console.log(`  7i from rough: ${fl[10].toFixed(0)} to ${fl[190].toFixed(0)} yd (5th to 95th), median ${fl[100].toFixed(0)}`)
// gear effect, stick, cold ball, firm ground, shot data
{const e=P.air(),off=(toe,face)=>P.flatShot(P.deliver({club:0,toe,face}),e).x/P.YD
 ok('10 mm toe strike curves back to the line',Math.abs(off(10,2))<3&&off(10,2)<off(0,2)-10,`${off(10,2).toFixed(1)} yd offline, ${off(0,2).toFixed(1)} without gear effect`)
 const t=run(0,'fairway',{timing:.5}).r,i=run(6,'fairway',{timing:.5}).r;ok('irons have no gear effect',P.fromTiming(1,6).toe===0&&P.fromTiming(1,0).toe>0,`driver axis ${t.spinAxis.toFixed(1)}, 7 iron ${i.spinAxis.toFixed(1)} deg`)
 const F=f=>(f-32)/1.8,y=f=>P.flatShot({speed:150*P.MPH*P.ballTemperature(F(f)),launch:12.6,spin:2700},P.air({temp:F(f)})).carry/P.YD,per=(y(75)-y(45))/3;ok('cold costs 2 yd per 10 F at 150 mph',Math.abs(per-2)<.15,per.toFixed(2)+' yd')
 ok('stick stops a firm centre putt',putt(3,0).holed&&putt(3,0).pinHits===1&&!putt(7,0).holed,`limit now ${(()=>{let c=0;for(let v=.5;v<7;v+=.02)if(putt(v,0).holed)c=v;return at(Math.min(c,6.9))})().toFixed(1)} m/s at the hole, 1.63 without it`)
 ok('stick does not catch a putt that misses it',!putt(3,.04).pinHits,'40 mm off centre')
 let inAir=0,near=0;for(let d=-3;d<=3;d+=.1){const c=P.assumedShot({club:9,power:1,aim:0}).carry,q=P.simulateReal({...flat('green'),pin:{x:0,d:c+d}},Z,{club:9,power:1,aim:0,mean:true},calm);if(q.pinHits){inAir++;if(Math.hypot(q.end.x,q.end.d-c-d)<8)near++}}
 ok('a wedge can hit the stick on the fly',inAir>5&&near===inAir,`${inAir} of 61 pins hit, all finish within 8 m`)
 const f=run(0,'fairway',{},{firm:1}).run,s=run(0,'fairway',{},{firm:-1}).run,m=run(0,'fairway').run;ok('firm runs, soft holds',f>m+3&&s<m-3,`driver run ${s.toFixed(0)}, ${m.toFixed(0)}, ${f.toFixed(0)} yd`)
 const d=run(0,'fairway').r;ok('shot data is complete',['velocity','launch','spinRate','spinAxis','direction','apex','carry','total','land','flightTime','clubSpeed'].every(k=>Number.isFinite(d[k]))&&d.flightTime>5&&d.flightTime<8,`flight ${d.flightTime.toFixed(1)} s`)}
// the two-press swing
{const m=new W.Swing(),go=(g,o={},press='main')=>{m.start(1000,{club:6,...o});const out=m.press(1000+g*1600,press);return out}
 go(.6);ok('power is the time between presses',Math.abs(m.g-.6)<1e-9,'960 ms gives '+(m.g*100).toFixed(1)+'%')
 m.start(0,{club:6});m.press(2400);ok('the marker falls back after the top',Math.abs(m.g-.5)<1e-9,'2400 ms gives '+m.g*100+'%')
 m.start(0,{club:6});ok('no second press cancels',m.read(3300).expired&&m.press(3300)==='cancel'&&m.stage==='ready','at 3200 ms')
 const a=(()=>{go(.6);m.steer(2000,1,0);for(let t=2000;t<m.strikeAt+50;t+=16)m.settle(t);return m.finish(9e3).shape})(),b=(()=>{go(.6);m.steer(2000,1,0);return m.finish(9e3).shape})();ok('shape does not depend on frame rate',Math.abs(a-b)<1e-9,a.toFixed(3)+' and '+b.toFixed(3))
 const z=W.risk({club:0,lie:'tee'});ok('no stray below the risk zone',W.stray(z,.89)===0&&W.stray(z,1)>.3,`0 at 89%, ${W.stray(z,1).toFixed(2)} at 100%`)
 ok('bad lies widen the risk zone',W.risk({club:6,lie:'rough'}).clean<W.risk({club:6,lie:'fairway'}).clean&&W.risk({club:6,lie:'sand'}).amp>W.risk({club:6,lie:'rough'}).amp,'fairway, rough, sand')
 ok('left curve is a draw for right hand, fade for left',W.shapeName(-1,1)==='Draw'&&W.shapeName(-1,-1)==='Fade'&&W.shapeName(1,-1)==='Draw','names follow the hand')
 const sh=o=>P.simulateReal(flat('fairway'),Z,{club:6,power:.9,aim:0,mean:true,nocup:true,...o},calm),n=sh({}),top=sh({kind:'top'}),bk=sh({kind:'back'}),su=sh({kind:'super'}),hi=sh({height:1}),lo=sh({height:-1})
 ok('topspin choice: lower, less spin, more run',top.launch<n.launch&&top.spinRate<n.spinRate&&top.total-top.carry>n.total-n.carry,`${top.spinRate.toFixed(0)} against ${n.spinRate.toFixed(0)} rpm`)
 ok('backspin choices: more spin, less run',su.spinRate>bk.spinRate&&bk.spinRate>n.spinRate&&su.total-su.carry<n.total-n.carry,`${n.spinRate.toFixed(0)}, ${bk.spinRate.toFixed(0)}, ${su.spinRate.toFixed(0)} rpm`)
 ok('high and low',hi.launch>n.launch&&lo.launch<n.launch&&hi.apex>n.apex,`launch ${lo.launch.toFixed(1)}, ${n.launch.toFixed(1)}, ${hi.launch.toFixed(1)}`)
 const side=P.simulateReal(flat('fairway',-.1),Z,{club:9,power:.9,aim:0,mean:true,nocup:true},calm);ok('a side slope pushes the shot downhill',side.end.x>1&&P.slopeLie(9,-.1,0).dir>0,`10% fall to the right: ${P.slopeLie(9,-.1,0).dir.toFixed(1)} degrees, ${yd(side.end.x)} yd`)}
console.log(fails?fails+' FAILED':'ALL PASS');process.exitCode=fails?1:0
