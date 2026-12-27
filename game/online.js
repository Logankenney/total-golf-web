// One match on two devices. Each page keeps a small card about itself where the other page can see it (the page host's "room").
// The card holds the whole state of the match and the last shot, so a missed message, a dropped connection or a reload repairs itself.
// Only the player whose turn it is works a shot out. The other device shows the same flight and never simulates it.
// Everything read from the other card is checked here first. No game code and no drawing in this file.
import {canPair,cleanName} from './duo.js'
const LIMIT=4000,VERSION=1,{abs,round,max,min,hypot}=Math
const num=(v,lim=5000)=>typeof v==='number'&&Number.isFinite(v)&&abs(v)<=lim,int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b
const nums=(a,n,lim)=>Array.isArray(a)&&a.length===n&&a.every(v=>num(v,lim))
const words=s=>typeof s==='string'?s.replace(/[<>&"'`\\]/g,'').slice(0,32):''
const mm=v=>round(v*1000)/1000,bytes=o=>new TextEncoder().encode(JSON.stringify(o)).length
const isId=s=>typeof s==='string'&&/^[a-z0-9]{6,16}$/.test(s)
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),v=>(v%36).toString(36)).join('')

// ---------- a shot, small enough to send ----------
// Keeps the points of the path that matter most: the ones a straight line between their neighbours would miss by the most.
export function thin(path,count,pin){
 const keep=new Set([0,path.length-1]),cup=path.findIndex(p=>p.cup);if(cup>0)keep.add(cup).add(cup-1)
 const miss=(a,b)=>{let worst=0,at=-1;const p=path[a],q=path[b];for(let i=a+1;i<b;i++){const r=path[i],u=(r.t-p.t)/max(1e-9,q.t-p.t),e=hypot(r.x-p.x-u*(q.x-p.x),r.y-p.y-u*(q.y-p.y),r.d-p.d-u*(q.d-p.d))*(hypot(r.x-pin.x,r.d-pin.d)<.5?12:1);if(e>worst){worst=e;at=i}}return {worst,at,a,b}}
 const ends=[...keep].sort((a,b)=>a-b),parts=ends.slice(1).map((b,i)=>miss(ends[i],b))
 while(keep.size<count){const k=parts.reduce((m,p,i)=>p.worst>parts[m].worst?i:m,0),p=parts[k];if(p.worst<.002)break;keep.add(p.at);parts.splice(k,1,miss(p.a,p.at),miss(p.at,p.b))}
 return [...keep].sort((a,b)=>a-b).map(i=>path[i])
}
const RESULT=['carry','total','apex','launch','velocity','spinRate','spinAxis','flightTime','land'],KIND=['standard','top','back','super'],CUP=['drop','lip','stick']
export function packShot(q,swing,at,count=90){
 let was=[0,0,0,0];const flat=[],p=thin(q.path,count,at.pin).filter((r,i,a)=>!i||round(r.t*1000)>round(a[i-1].t*1000))
 for(const r of p){const now=[r.t,r.x,r.y,r.d].map(v=>round(v*1000));flat.push(...now.map((v,i)=>v-was[i]));was=now}
 const cup=p.findIndex(r=>r.cup)
 return {n:at.n,i:at.idx,p:flat,cup,r:RESULT.map(k=>mm(q[k]||0)),e:[q.end.x,q.end.d],c:q.club,a:mm(q.aim),tg:mm(q.target??q.aim),pen:+q.penalty||0,in:q.holed?1:0,pin:q.pinIn===false?0:1,hit:q.pinHits||0,
  ...(q.cupInfo?{ci:[max(0,CUP.indexOf(q.cupInfo.kind)),mm(q.cupInfo.entrySpeed||0),mm(q.cupInfo.offset||0)]}:{}),w:words(q.word),q:words(q.quality),
  s:[mm(swing.g),max(0,KIND.indexOf(swing.kind)),mm(swing.shape),mm(swing.height),mm(swing.timing)]}
}
// Back to what the game draws. Between two points on the ground the ball follows the ground of this device.
export function readShot(o,height){
 if(!o||typeof o!=='object'||!int(o.n,1,1e6)||!int(o.i,0,40)||!Array.isArray(o.p)||o.p.length%4||!int(o.p.length/4,2,200)||!o.p.every(v=>num(v,1e7))||!nums(o.r,RESULT.length,1e5)||!nums(o.e,2)||!int(o.c,0,13)||!num(o.a,1e3)||!num(o.tg,1e3)||!int(o.pen,0,5)||!nums(o.s,5,10)||!int(o.cup,-1,200))return null
 const pts=[];let was=[0,0,0,0]
 for(let i=0;i<o.p.length;i+=4){was=was.map((v,k)=>v+o.p[i+k]);const [t,x,y,d]=was.map(v=>v/1000);if(!num(x)||!num(y)||!num(d)||!num(t,400)||pts.length&&t<=pts.at(-1).t)return null;pts.push({t,x,y,d,...(o.cup>=0&&i/4>=o.cup?{cup:o.in?'drop':'lip'}:{})})}
 const q=Object.fromEntries(RESULT.map((k,i)=>[k,o.r[i]])),path=[pts[0]]
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],long=hypot(b.x-a.x,b.d-a.d)
  if(height&&!b.cup&&(o.c===13||a.t>=q.flightTime-.002)&&long>.3&&abs(a.y-height(a.x,a.d))<.03&&abs(b.y-height(b.x,b.d))<.03)for(let k=1,n=min(24,Math.ceil(long/.4));k<n;k++){const u=k/n,x=a.x+(b.x-a.x)*u,d=a.d+(b.d-a.d)*u;path.push({x,d,y:height(x,d),t:a.t+(b.t-a.t)*u})}
  path.push(b)
 }
 return Object.assign(q,{n:o.n,idx:o.i,path,end:{x:o.e[0],d:o.e[1]},club:o.c,aim:o.a,target:o.tg,penalty:o.pen,holed:o.in===1,pinIn:o.pin!==0,pinHits:int(o.hit,0,99)?o.hit:0,hits:0,lips:0,word:words(o.w),quality:words(o.q),
  cupInfo:nums(o.ci,3,1e3)?{kind:CUP[o.ci[0]]||'drop',entrySpeed:o.ci[1],offset:o.ci[2]}:undefined,swing:{g:o.s[0],kind:KIND[o.s[1]]||'standard',shape:o.s[2],height:o.s[3],timing:o.s[4]}})
}

// ---------- the match and its state ----------
const SET=['physics','difficulty','level','stimp','ground','temp','altitude'],SKY=['clear','dusk','wind','rain']
export const rules=s=>Object.fromEntries(SET.map(k=>[k,s[k]]))
export function readMatch(o,known){
 if(!o||typeof o!=='object'||!isId(o.id)||typeof o.m!=='string'||!canPair(o.m)||!SKY.includes(o.sky)||!Array.isArray(o.ids)||!int(o.ids.length,1,18)||!o.ids.every(i=>int(i,0,117)&&known(i))||!o.set||typeof o.set!=='object')return null
 const set={};for(const k of SET){const v=o.set[k];if(typeof v==='string'?!/^[a-z]{2,12}$/.test(v):!num(v))return null;set[k]=v}
 return {id:o.id,m:o.m,sky:o.sky,ids:o.ids.slice(),set,names:[0,1].map(k=>cleanName(o.names?.[k],k))}
}
const single=m=>m==='pin'||m==='long'
export const packState=(r,n,rn)=>({n,rn,i:r.idx,k:r.player,h:r.honour,s:r.seats.map(s=>[s.ball.x,s.ball.d,s.shots,s.done?1:0,s.val??-1]),c:r.cards.map(c=>[single(r.m)?c.val:c.n,c.other])})
export function readState(o,match){
 if(!o||typeof o!=='object'||!int(o.n,0,1e6)||!int(o.rn,0,1e4)||!int(o.i,0,match.ids.length)||!int(o.k,0,1)||!int(o.h,0,1)||!Array.isArray(o.s)||o.s.length!==2||!o.s.every(s=>nums(s,5)&&int(s[2],0,40)&&int(s[3],0,1))||!Array.isArray(o.c)||o.c.length>match.ids.length||!o.c.every(c=>nums(c,2)))return null
 if(o.c.length!==o.i&&!(o.c.length===o.i+1&&o.s.every(s=>s[3])))return null
 return {n:o.n,rn:o.rn,idx:o.i,player:o.k,honour:o.h,seats:o.s.map(s=>({ball:{x:s[0],d:s[1]},shots:s[2],done:!!s[3],...(s[4]>=0?{val:s[4]}:{})})),cards:o.c.map((c,j)=>({i:match.ids[j],[single(match.m)?'val':'n']:c[0],other:c[1]}))}
}
export const newRound=match=>({m:match.m,sky:match.sky,idx:0,ids:match.ids.slice(),ball:{x:0,d:0},shots:0,cards:[],player:0,opponent:0,seats:[0,1].map(()=>({ball:{x:0,d:0},shots:0,done:false})),names:match.names.slice(),honour:0})

// ---------- finding each other, and staying in step ----------
// store: {get(),set(v)} for the match on this device. known(i): this device has that hole. start(match,seat,state|null): play. lobby(): something on the first screen changed.
export function online({store,known,start,lobby,use=()=>window.claude?.use?.('room')}){
 let room=null,peers=[],card={},open=null,want=null,seen=0,last=null
 const api={status:'off',match:null,seat:0,n:0,rn:0,ended:false}
 const put=patch=>{for(const [k,v] of Object.entries(patch))if(v==null)delete card[k];else card[k]=v;room?.presence(patch).catch(e=>console.warn('Not sent: '+e.code))}
 const others=()=>peers.filter(p=>!p.sameTab&&p.kind!=='agent'&&p.presence?.v===VERSION)
 const me=()=>peers.find(p=>p.sameTab)?.peer
 const lost=()=>{api.status='none';room=null;peers=[];lobby()}
 api.connect=async()=>{
  if(api.status!=='off')return;api.status='wait';lobby()
  try{room=await use()??null}catch{room=null}
  if(!room)return lost()
  api.status='on';peers=room.peers();room.onPeers(c=>{peers=c.peers;look();lobby()},lost);lobby()
 }
 api.live=()=>!!room&&room.connected()
 // Matches other people are waiting in.
 api.offers=()=>others().map(p=>({peer:p.peer,match:readMatch(p.presence.open,known)})).filter(o=>o.match)
 api.saved=()=>{const s=store.get(),match=readMatch(s?.match,known);return match&&int(s.seat,0,1)?{match,seat:s.seat,state:readState(s.state,match)}:null}
 function enter(match,seat,state){
  open=want=null;last=null;seen=performance.now();Object.assign(api,{match,seat,n:state?.n??0,rn:state?.rn??0,ended:false})
  put({v:VERSION,open:null,want:null,shot:null,again:null,bye:null,aim:null,st:null,seat:{id:match.id,k:seat}});start(match,seat,state)
 }
 api.host=(m,name)=>{open={id:newId(),...m,names:[cleanName(name,0),'']};put({v:VERSION,open,want:null,game:null,bye:null})}
 api.join=(offer,name)=>{want={...offer,name:cleanName(name,1)};put({v:VERSION,want:{id:offer.match.id,name:want.name}})}
 api.cancel=()=>{open=want=null;put({open:null,want:null})}
 api.rejoin=()=>{const s=api.saved();if(s)enter(s.match,s.seat,s.state)}
 // The one who waits takes the first person who asks, and says so on their card.
 function look(){
  if(open){
   const p=others().find(p=>p.presence.want?.id===open.id);if(!p)return
   let name=cleanName(p.presence.want.name,1);if(name===open.names[0])name=name.slice(0,10)+' 2'
   const match={...open,names:[open.names[0],name]};open=null;put({game:{...match,guest:p.peer}});enter(match,0,null)
  }else if(want){
   const g=others().find(p=>p.peer===want.peer)?.presence,match=g?.game?.id===want.match.id&&g.game.guest===me()&&readMatch(g.game,known);if(match)enter(match,1,null)
  }
 }
 // 'gone' once the match someone asked to join is no longer there.
 api.joining=()=>!want?'':others().some(p=>p.peer===want.peer&&(p.presence.open?.id===want.match.id||p.presence.game?.guest===me()))?'wait':'gone'
 function other(){
  const id=api.match?.id,mates=others().filter(p=>p.presence.seat?.id===id&&p.presence.seat.k===1-api.seat);if(!mates.length)return null
  return mates.reduce((a,p)=>(p.presence.st?.n??-1)>(a.presence.st?.n??-1)?p:a).presence
 }
 // What the other player is doing: here, left, and the aim they are taking.
 api.mate=()=>{
  const o=other(),now=performance.now();if(o)seen=now
  const a=o?.aim,left=others().some(p=>p.presence.bye===api.match?.id)
  return {here:!!o||now-seen<4000,left,again:o?.again===api.rn+1,look:typeof o?.look==='string'?o.look.slice(0,40):null,aim:nums(a,3,1e3)&&int(a[1],0,13)?{aim:a[0],club:a[1],stage:a[2]}:null}
 }
 // The place in the round of a shot that was played there and not shown here yet.
 api.peek=()=>{const s=other()?.shot;return s?.n===api.n+1&&int(s.i,0,17)?s.i:-1}
 // What to do next: one shot to watch, or a later state to catch up to.
 api.next=(watch,height)=>{
  const o=other();if(!o)return null
  if(watch){if(last?.raw!==o.shot)last={raw:o.shot,shot:readShot(o.shot,height)};if(last.shot)return {shot:last.shot}}
  const state=readState(o.st,api.match);return state&&(state.n>api.n||state.rn>api.rn)?{state}:null
 }
 api.shoot=(q,swing,idx,pin)=>{
  let count=90,shot;do{shot=packShot(q,swing,{n:api.n+1,idx,pin},count);count-=8}while(bytes({...card,shot})>LIMIT&&count>12)
  put({game:null,shot})
 }
 // A shot is over and counted, here or there.
 api.settle=()=>{if(api.match)api.n++}
 api.keep=r=>{const st=packState(r,api.n,api.rn);put({st});store.set({match:api.match,seat:api.seat,state:st})}
 api.adopt=s=>{api.n=s.n;if(s.rn!==api.rn){api.rn=s.rn;api.ended=false;put({again:null})}}
 api.aim=a=>{const now=[mm(a.aim),a.club,a.stage];if(String(now)!==String(card.aim))put({aim:now})}
 // How this player's Mee looks (a code from mees.js). The reader checks it before use.
 api.dress=look=>{if(card.look!==look)put({look})}
 api.end=()=>{api.ended=true;store.set(null)}
 api.again=()=>put({again:api.rn+1})
 api.fresh=()=>{api.rn++;api.n++;api.ended=false;put({again:null})}
 api.leave=()=>{const id=api.match?.id;api.match=null;store.set(null);put({seat:null,st:null,shot:null,aim:null,again:null,game:null,bye:id})}
 return api
}
