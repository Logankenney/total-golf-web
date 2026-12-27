// Shaped shots: the planned curve comes down on the target line, and the struck ball does what was planned.
//   node tools/test-shape.mjs
import assert from 'node:assert/strict'
import {configure,planShot,powerToReach,powerFor,reachAt,simulate,settings,clubFor} from '../links.js'
const flat={i:0,wind:{x:0,d:0},height:()=>0,lie:()=>'tee',trees:[],water:[],sand:[],pin:{x:1e6,d:1e6}},ball={x:4,d:10},off=(q,a)=>(q.x-ball.x)*Math.cos(a)-(q.d-ball.d)*Math.sin(a)
for(const physics of ['real','arcade']){
 configure({physics});let side=0,miss=0,reach=0,widest=0
 for(const club of [0,3,6,9,12])for(const shape of [-1,-.5,0,.5,1])for(const height of [-1,0,1])for(const aim of [0,.7]){
  const power=powerFor(club,.8*reachAt(club,1)),p=planShot(flat,ball,{club,power,aim,shape,height})
  side=Math.max(side,Math.abs(off(p.spot,aim)))
  // Early in the flight a right-curving ball is left of the target line, and the other way round.
  const mid=off(p.path[Math.floor(p.land/2)],aim);if(shape)assert(mid*shape<0,`club ${club} shape ${shape} starts on the wrong side`);widest=Math.max(widest,Math.abs(mid))
  const r=simulate(flat,ball,{club,power,aim:aim+p.bend,shape,height,kind:'standard',seed:5}),up=r.path.reduce((m,q,i,a)=>q.y>a[m].y?i:m,0),down=r.path.find((q,i)=>i>up&&q.y<.02)??r.path.at(-1)
  miss=Math.max(miss,Math.hypot(down.x-p.spot.x,down.d-p.spot.d)/p.carry)
  const want=.7*reachAt(club,1),got=planShot(flat,ball,{club,aim,shape,height,power:powerToReach(flat,club,want,shape,height)}).carry;reach=Math.max(reach,Math.abs(got-want)/want)
 }
 console.log('PASS',settings.physics.padEnd(6),`lands ${side.toFixed(2)} m off the target line at most, struck ball within ${(miss*100).toFixed(1)}% of the plan, asked distance within ${(reach*100).toFixed(1)}%, widest bow ${widest.toFixed(1)} m`)
 assert(side<.01);assert(miss<.02);assert(reach<.02)
}
configure({physics:'real'});assert.equal(clubFor(flat,ball,60),12);assert.equal(clubFor(flat,ball,235),0);console.log('PASS clubs for a distance\nALL PASS')
