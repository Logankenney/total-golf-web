// Checks the surveyed holes and plays them with the caddie bot, without a browser.   node tools/test-survey.mjs [first hole] [last hole] [course id]
import fs from 'node:fs'
import {loadCourses,ready} from '../survey.js'
import {hole,configure,recommend,shotGauge,simulate,distance,clubs} from '../links.js'
import {TUNE,strikeError} from '../swing.js'
import {noise,gauss} from '../physics-real.js'
let fails=0;const ok=(n,p,t='')=>{console.log(p?'PASS':'FAIL',n,t);if(!p)fails++}
const id=process.argv[4]||'glades',CARD={glades:[71,7223],azalea:[72,7565],pacific:[72,6802],links:[72,7313]}[id]
const course=(await loadCourses(f=>{const b=fs.readFileSync(new URL('../'+f,import.meta.url));return {json:()=>JSON.parse(b),arrayBuffer:()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}})).find(c=>c.id===id)
ok('register',course.holes.length===18&&course.holes.reduce((s,h)=>s+h.par,0)===CARD[0]&&course.holes.reduce((s,h)=>s+h.yards,0)===CARD[1],course.name+', 18 holes, par '+CARD[0]+', '+CARD[1]+' yd')
const want={0:['ob'],1:['tee','fairway'],2:['fairway'],21:['rough'],22:['rough'],23:['sand'],24:['water'],25:['rough'],31:['rough'],32:['fairway'],33:['green','fairway'],34:['green']}
const from=+(process.argv[2]||1),to=+(process.argv[3]||18)
for(let i=from-1;i<to;i++){
 await ready(course.first+i);const t0=performance.now(),h=hole(course.first+i),ms=performance.now()-t0,{w,n}=h.mesh;let same=0,all=0
 for(let y=1;y<n-1;y++)for(let x=1;x<w-1;x++){all++;if(want[h.fields.zone[y*w+x]].includes(h.lie(h.box.x0+x*h.mesh.cell,h.box.d0+y*h.mesh.cell)))same++}
 ok('hole '+(i+1)+' matches its zone map',same/all>.97&&h.lie(0,0)==='tee'&&h.lie(h.pin.x,h.pin.d)==='green'&&Math.abs(h.height(0,0))<.002,(100*same/all).toFixed(1)+'% of cells, ready in '+ms.toFixed(0)+' ms, '+Math.round(distance({x:0,d:0},h.pin)/.9144)+' yd to the pin, card '+h.card)
 for(const physics of ['real','arcade']){
  configure({physics,level:'tour'});const scores=[];let pens=0,first
  for(let game=0;game<4;game++){
   const rnd=noise(game*97+i),hh=hole(course.first+i);let b={x:0,d:0},s=0,q
   do{const c=recommend(hh,b),G=shotGauge(hh,b,c),g=Math.max(.01,Math.min(1,G.target+gauss(rnd)*35/TUNE.fill));q=simulate(hh,b,{club:c.club,aim:c.aim,power:G.powerAt(g),timing:strikeError(G.zone,g,rnd),kind:'standard',seed:Math.floor(rnd()*1e9)});first??=clubs[c.club].name;s+=1+q.penalty;pens+=q.penalty;b=q.end}while(!q.holed&&s<h.par+6)
   scores.push(s)
  }
  ok('bot finishes hole '+(i+1)+' '+physics,scores.filter(s=>s>=h.par+6).length<=1,'par '+h.par+', scores '+scores.join(' ')+', penalties '+pens+', first club '+first)
 }
}
// The caddie keeps clear of water with an ordinary press error. The Pines 7 and 13 once sent a 3 wood into the lake every time.
configure({physics:'real',level:'tour'});for(const [i,left] of [[6,282],[6,291],[12,258]]){const h=hole(i),d=h.pin.d-left,b={x:h.center(d),d},r=recommend(h,b),G=shotGauge(h,b,r),rnd=noise(i*991+left);let wet=0;for(let n=0;n<16;n++){const g=Math.min(1,G.target+gauss(rnd)*25/TUNE.fill);wet+=simulate(h,b,{club:r.club,aim:r.aim,power:G.powerAt(g),timing:strikeError(G.zone,g,rnd),kind:'standard',seed:n*37+1}).penalty?1:0}if(wet>3)fails++;console.log((wet>3?'FAIL':'PASS')+` The Pines ${i+1} from ${left} m: ${clubs[r.club].code}, ${wet} of 16 wet`)}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0)
