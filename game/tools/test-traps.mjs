// Checks the shape and the play of the bunkers and ponds on every hole, without a browser.   node tools/test-traps.mjs [first and last hole number]
import fs from 'node:fs'
import {loadCourses,courses,ready} from '../survey.js'
import {readAtlas,hole,configure,recommend,simulate,distance,clubs,clubFor} from '../links.js'
import {TRAPS} from '../traps.js'
import {start} from '../edits.js'
let fails=0;const ok=(n,p,t='')=>{console.log(p?'PASS':'FAIL',n,t);if(!p)fails++}
const bin=f=>{const b=fs.readFileSync(new URL('../'+f,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
readAtlas(bin('atlas/relief.bin'));await loadCourses(async f=>({json:()=>JSON.parse(Buffer.from(bin(f))),arrayBuffer:()=>bin(f)}))
await start(async f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8')) // the holes saved in the course editor, as the game plays them
const ids=[...Array(18).keys(),...courses.flatMap(c=>c.holes.map((h,j)=>c.first+j).filter(i=>!hole(i).soon))].filter(i=>!process.argv[2]||i>=+process.argv[2]&&i<=+process.argv[3])
const mid=a=>a.sort((p,q)=>p-q)[a.length>>1],shown=i=>i<18?'Pines '+(i+1):courses.find(c=>i>=c.first&&i<c.first+100).id+' '+(i%100+1)
configure({physics:'real',level:'tour'});let trapsSeen=0,escapes=0,tries=0,long=0,wet=0,bankTries=0,slid=0,faceTries=0
for(const i of ids){
 await ready(i)
 const h=hole(i),{e,w,n}=h.mesh,cell=h.mesh.cell??1,{sand,water}=h.fields??h.depths,{x0,d0}=h.box,seen=new Uint8Array(w*n),depths=[],starts=[];let steep=0,bad=0
 for(let k=0;k<w*n;k++)if(!Number.isFinite(e[k]))bad++
 for(let s=0;s<w*n;s++){
  if(seen[s]||sand[s]>=0)continue;const list=[s],rim=[];seen[s]=1;let deep=s,sea=false
  for(let q=0;q<list.length;q++){const k=list[q];if(sand[k]<sand[deep])deep=k;if(water[k]<3)sea=true;for(const j of [k%w<w-1?k+1:-1,k%w?k-1:-1,k+w,k-w])if(j>=0&&j<w*n&&!seen[j]){if(sand[j]<0){seen[j]=1;list.push(j)}else rim.push(e[j])}}
  if(list.length*cell*cell<18||-sand[deep]<1.8||list.length*cell*cell>TRAPS.waste)continue
  trapsSeen++;depths.push(mid(rim)-e[deep]);starts.push(deep);if(sea)depths.pop()
  for(const k of list)if(k%w<w-1&&sand[k+1]<0&&sand[k+w]<0)steep=Math.max(steep,Math.hypot(e[k+1]-e[k],e[k+w]-e[k])/cell)
 }
 // From the floor and from a spot near the far lip: the caddie's shot gets out, and so does the club picked for the player.
 for(const k of starts.slice(0,6))for(const f of [0,.6]){
  const deep=-sand[k],a={x:x0+k%w*cell,d:d0+Math.floor(k/w)*cell},r=distance(a,h.pin),b={x:a.x+(h.pin.x-a.x)/r*deep*f,d:a.d+(h.pin.d-a.d)/r*deep*f};if(h.lie(b.x,b.d)!=='sand')continue
  const s=recommend(h,b),q=simulate(h,b,{...s,seed:i*31+7});tries++;if(q.penalty||h.lie(q.end.x,q.end.d)!=='sand'||distance(q.end,b)>25)escapes++
 }
 // A ball left on a bank or a steep face.
 let tried=0;for(let k=w*3+3;k<w*n-w*3&&tried<12;k+=97){
  if(sand[k]<-.3&&sand[k]>-1.4){const g=Math.hypot(e[k+1]-e[k-1],e[k+w]-e[k-w])/2/cell;let low=e[k];for(let y=-6;y<7;y+=2)for(let x=-6;x<7;x+=2){const j=k+y*w+x;if(sand[j]<0)low=Math.min(low,e[j])} // a ball already at the foot of a small pot has nowhere to go
   if(g>.5&&e[k]-low>.35){tried++;faceTries++;const x=x0+k%w*cell,d=d0+Math.floor(k/w)*cell,q=simulate(h,{x,d},{club:12,power:.004,aim:0,mean:true});if(h.height(q.end.x,q.end.d)<h.height(x,d)-.1)slid++}}
 }
 ok(shown(i)+' ground',!bad&&Math.abs(h.height(0,0))<.8&&h.lie(0,0)==='tee'&&h.lie(h.pin.x,h.pin.d)==='green',`${depths.length} bunkers, depth ${depths.map(v=>v.toFixed(1)).join(' ')||'-'} m, steepest sand ${steep.toFixed(2)}`)
 // A mown collar always lies between the sand and the green.
 {let close=99;for(let k=0;k<w*n;k++){if(sand[k]>=0)continue;const x=x0+k%w*cell,d=d0+Math.floor(k/w)*cell;for(let a=0;a<8;a++)for(const r of [.5,1])if(h.lie(x+r*Math.cos(a*Math.PI/4),d+r*Math.sin(a*Math.PI/4))==='green')close=Math.min(close,r)}if(close<99)ok(shown(i)+' collar round the green',close>=1,'sand '+close+' m from the green')}
 if(depths.length)ok(shown(i)+' bunkers are sunken',Math.min(...depths)>.4&&steep<1.35)
}
ok('shots out of bunkers',escapes/tries>.9,`${escapes} of ${tries} out with the caddie's club`)
ok('steep sand gives way',slid/Math.max(1,faceTries)>.7,`${slid} of ${faceTries} balls came down the face`)
// A ball rolling over the edge of a pond goes in: a slow fairway roll towards the water from the top of the bank.
{const h=hole(0),q=h.water[0];let inWater=0,all=0;for(const a of [.2,.8,1.4,5.2,5.8]){const far=t=>({x:q.x+Math.cos(a)*(q.rx+t),d:q.d+Math.sin(a)*(q.rd+t)}),b=far(28);if(h.lie(b.x,b.d)==='ob')continue;all++;let r;for(let p=.05;p<1;p+=.02){r=simulate(h,b,{club:12,power:p,aim:Math.atan2(q.x-b.x,q.d-b.d),mean:true});const l=r.path.find(z=>z.t>=r.flightTime-1e-6);if(l&&Math.hypot((l.x-q.x)/q.rx,(l.d-q.d)/q.rd)*q.rx-q.rx<2.6)break};if(r.penalty)inWater++}
 console.log('INFO bank, wedges landing on the bank of the Pines 1 pond:',inWater,'of',all,'ended in the water')}
console.log(trapsSeen,'bunkers checked.',fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0)
