// Course coordinates are metres. Positive d runs from tee to green.
// Holes and settings live here. Ball flight is physics-real.js, or links.arcade.js (the original model) when Arcade is chosen.
import {surveyHole,editedHole,editId} from './survey.js'
import {active} from './edits.js'
import {sculpt,finer,wavy,edge,distances,collar} from './traps.js'
import * as arcade from './links.arcade.js'
import {simulateReal,assumedShot,noise,gauss,YD,PUTT_MAX,LEVELS,deliver,fromTiming,flatShot,air,slopeLie,ballTemperature,AERO} from './physics-real.js'
import {risk,stray,safe,TUNE} from './swing.js'
import * as data from './tables.js'
const {sin,cos,hypot,abs,max,min,sqrt}=Math
const clamp=(n,a=0,b=1)=>min(b,max(a,n))
const smooth=n=>{n=clamp(n);return n*n*(3-2*n)}
export const distance=(a,b)=>hypot(a.x-b.x,a.d-b.d)
export const clubs=[
  ['Driver','DR',265,13],['3 Wood','3W',235,15],['5 Wood','5W',218,18],
  ['4 Hybrid','4H',202,21],['5 Iron','5I',187,24],['6 Iron','6I',175,27],
  ['7 Iron','7I',162,31],['8 Iron','8I',150,35],['9 Iron','9I',138,40],
  ['Pitching Wedge','PW',125,45],['Gap Wedge','GW',110,50],
  ['Sand Wedge','SW',95,55],['Lob Wedge','LW',78,60],['Putter','PT',32,3]
].map(([name,code,yards,loft])=>({name,code,yards,loft}))

// Name, par, length, shoulder offset, pin offset, elevation change,
// wind across and along, ponds, fairway bunkers, green protection.
const holes=[
  ['The Arrival',4,385,0,0,4,1.4,1,[-45,190,23,45],[25,246,9,15],1],
  ['Silver Fir',5,505,-37,18,-7,-2,2.8,[51,401,33,39],[-61,220,9,21],-1],
  ['Glacier Tarn',3,149,8,-9,-5,2.6,-.8,[25,108,32,33],[],1],
  ['Chamois',4,344,41,6,9,-1.3,2.7,[-11,202,26,50],[64,242,9,14],-1],
  ['Moraine',4,414,-23,-39,-6,3,1.5,[12,325,34,54],[-62,244,9,17],1],
  ['Eagle Pass',3,191,-15,26,4,-2.7,1.4,[-27,154,31,35],[],1],
  ['Ridge Walk',5,533,46,-14,7,1.8,-2,[1,284,18,46,46,449,30,41],[63,175,8,14],-1],
  ['Alpenrose',4,318,-36,-6,3,-1,-3,[9,217,26,60],[-56,195,9,12],-1],
  ['The Chalet',4,396,19,34,-9,3.8,1,[68,258,23,49],[10,210,12,17],1],
  ['Larch Hollow',4,365,34,-32,-4,-3.5,-1,[-37,145,37,73],[42,215,10,21],1],
  ['Mirror Lake',3,122,0,10,-3,1.4,3.4,[8,64,51,37],[],-1],
  ['The Saddle',5,487,-49,5,9,2.1,-2.6,[-1,326,25,44],[-69,258,8,16],1],
  ['Bell Tower',4,428,-12,36,-7,-2.4,2,[56,356,32,49],[-26,247,12,19],-1],
  ['North Face',4,331,37,27,10,1.6,-3.4,[11,159,21,59],[72,179,11,14],1],
  ['Switchback',5,552,-27,-33,-11,3.1,2,[15,226,37,56,-76,445,22,45],[-67,267,11,14],1],
  ['Avalanche',3,173,0,-32,-8,4.6,-1,[-1,122,36,31],[],-1],
  ['Last Light',4,403,24,-18,5,-3.3,-2,[48,238,24,72],[-10,216,9,18],1],
  ['Summit Home',4,421,-40,0,-4,2.6,2.7,[-3,170,20,72,41,367,31,54],[-63,225,9,16],-1],
  ['Driving Range',4,320,0,0,0,0,0,[],[],0],
  ['Putting Green',3,14,0,3,0,0,0,[],[],0]
]
const inside=(q,x,d)=>((x-q.x)/q.rx)**2+((d-q.d)/q.rd)**2
// Surveyed meshes are baked by Blender. The same triangle is used by the ground and rolling simulator.
const relief=new Map()
export function readAtlas(buf){
 const v=new DataView(buf);let off=0
 for(let i=0;i<20;i++){
  const w=v.getUint32(off,true),n=v.getUint32(off+4,true);off+=8
  if(w!==201||n!==holes[i][2]+41)throw Error('Terrain dimensions H'+(i+1))
  relief.set(i,{e:new Float32Array(buf,off,w*n),n,w});off+=4*w*n
 }
 if(off!==buf.byteLength)throw Error('Terrain atlas incomplete')
}
function sample({e,n,w,cell=1},x,d){
 const u=clamp((x+100)/cell,0,w-1),v=clamp((d+15)/cell,0,n-1),a=min(w-2,Math.floor(u)),b=min(n-2,Math.floor(v)),i=b*w+a,s=u-a,t=v-b
 return s+t<=1?e[i]+s*(e[i+1]-e[i])+t*(e[i+w]-e[i]):e[i+w+1]+(1-s)*(e[i+w]-e[i+w+1])+(1-t)*(e[i+1]-e[i+w+1])
}
function ellipses(numbers){
  const out=[]
  for(let j=0;j<numbers.length;j+=4){
    const [x,d,rx,rd]=numbers.slice(j,j+4)
    out.push({x,d,rx,rd})
  }
  return out
}
export function hole(i){
  if(i>=100)return surveyHole(i)
  const [name,par,len,bend,offset,rise,wx,wd,lakes,traps,side]=holes[i]
  const center=d=>i===0?13*sin(d/85):offset*d/len+bend*sin(Math.PI*d/len)
  const width=d=>i===18?75:18+3.2*sin(d/44+i)+2.25*cos(d/27-i)+2*sin(d/17+i*3)
  const pin={x:center(len),d:len},wind={x:wx,d:wd}
  const green=i===19?{x:1,d:7,rx:18,rd:20}:
    {...pin,rx:17-1.7*(i%3),rd:16+1.4*sin(i)}
  const water=ellipses(lakes),sand=ellipses(traps),trees=[]
  if(side){
    sand.push({x:pin.x+side*(green.rx+3),d:len-9,rx:7,rd:10})
    sand.push({x:pin.x-side*(green.rx+1),d:len-16,rx:8,rd:6})
    if(i%3===1)sand.push({x:pin.x-8*side,d:len+18,rx:8,rd:4})
  }
  // Natural outlines: each ellipse gets its own wavy edge.
  water.forEach((q,k)=>wavy(q,i*8+k,.10));sand.forEach((q,k)=>wavy(q,i*8+k+400,.17))
  // Metres to the nearest sand, negative inside. A collar of turf keeps it off the green.
  const toGreen=(x,d)=>(sqrt(inside(green,x,d))-1)*min(green.rx,green.rd)
  const toSand=(x,d)=>{let v=60;for(const q of sand)v=min(v,edge(q,x,d));return v<8?collar(v,toGreen(x,d)):v}
  function lie(x,d,round=false){
    if(abs(x)>96||d< -13||d>len+(i===0?19:23))return 'ob'
    for(const q of water)if((round?inside(q,x,d)-1:edge(q,x,d))<=0)return 'water'
    if(round?sand.some(q=>inside(q,x,d)<=1):toSand(x,d)<=0)return 'sand'
    if(inside(green,x,d)<=1)return 'green'
    if(abs(x)<=5&&abs(d)<=5)return 'tee'
    return d>=-5&&d<=len+2&&abs(x-center(d))<=width(d)?'fairway':'rough'
  }
  function terrain(x,d){
    if(i>=18)return 0
    const bank=max(0,abs(x-center(d))-23)
    return rise*d/len+1.05*sin(d/37)*cos(x/29+i)+.8*sin(x/26)*sin(d/61+i)
      +bank*.065*(1+.45*sin(d/18+i))
  }
  const level=terrain(pin.x,len)
  const sx=.014*sin(i*4+1),sd=.013*cos(i*3)
  for(const q of water)q.y=terrain(q.x,q.d)-.7
  function height(x,d){
    let y=terrain(x,d)
    if(i!==19)y*=smooth((max(abs(x),abs(d))-5)/13)
    const g=inside(green,x,d)
    if(g<2.4)y+=(level+sx*(x-pin.x)+sd*(d-len)+.045*sin((x-pin.x)/5)*sin((d-len)/5)-y)*smooth((2.4-g)/1.4)
    for(const q of water){
      const a=inside(q,x,d)
      if(a<=1)return q.y
      if(a<1.55)y+=(q.y-y)*smooth((1.55-a)/.55)
    }
    for(const q of sand)y-=.28*smooth((1-inside(q,x,d))*1.8)
    return y
  }
  let seed=4173+i*131
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let j=0;j<2400&&trees.length<min(178,100+len*.16);j++){
    const x=186*rng()-93,d=rng()*(len+29)-9
    if(abs(x-center(d))<width(d)+11||inside(green,x,d)<2.8||lie(x,d,true)!=='rough')continue // the plain ellipses, so the trees stay where they were
    if(trees.some(q=>(q.x-x)**2+(q.d-d)**2<22))continue
    const h=7+11*rng()
    trees.push({x,d,h,r:1.5+(h-7)*.2+rng()*.25})
  }
  // The surveyed ground at half a metre, with the bunkers dug and the pond banks sloped (traps.js). Made once, when first needed.
  const ground=()=>{
    const m=relief.get(i);if(i>=18||m.made)return m.made??m
    const g=finer(m.e,m.w,m.n),size=g.w*g.n,sandAt=distances(sand,g,-100,-15,6),waterAt=distances(water,g,-100,-15,24),greenAt=distances([green],g,-100,-15,6),teeAt=new Float32Array(size)
    for(let k=0;k<size;k++){
      const x=k%g.w*g.cell-100,d=Math.floor(k/g.w)*g.cell-15
      teeAt[k]=max(abs(x),abs(d))-5
      if(sandAt[k]<8)sandAt[k]=collar(sandAt[k],toGreen(x,d))
      if(waterAt[k]<0)g.e[k]=sample(m,...(q=>[q.x,q.d])(water.find(q=>edge(q,x,d)<0)))
    }
    g.e=sculpt({...g,x0:-100,d0:-15,sand:sandAt,water:waterAt,green:greenAt,tee:teeAt,pin})
    return m.made=Object.assign(g,{depths:{sand:sandAt,water:waterAt}})
  }
  const mesh=relief.has(i),saved=active(editId(i))
  if(saved)return editedHole({i,name,par,wind,trees,path:Array.from({length:21},(_,k)=>[center(len*k/20),len*k/20])},saved)
  return {i,name,par,len,pin,wind,box:{x0:-100,x1:100,d0:-15,d1:len+25},center,width,height:mesh?(x,d)=>sample(ground(),x,d):height,get mesh(){return mesh?ground():undefined},get depths(){return mesh?ground().depths:undefined},lie:(x,d)=>lie(x,d),toSand,trees,water,sand,green}
}

// ---------- settings ----------
const FIRM={soft:-1,normal:0,firm:1}
export const settings={physics:'real',level:'tour',stimp:10.5,temp:20,altitude:0,ground:'normal',difficulty:'standard',custom:false}
export const levels=LEVELS,isReal=()=>settings.physics==='real'
const tables=new Map() // gauge distances, by club and settings
const listed=arcade.clubs.map(c=>c.yards),builtNames=clubs.map(({name,code})=>({name,code}))
export function configure(change={}){
 Object.assign(settings,change)
 if(!['real','arcade'].includes(settings.physics))settings.physics='real'
 if(!LEVELS[settings.level])settings.level='tour'
 if(!TUNE.difficulty[settings.difficulty])settings.difficulty='standard'
 if(!(settings.ground in FIRM))settings.ground='normal'
 for(const [k,lo,hi,def] of [['stimp',8,13,10.5],['temp',-5,45,20],['altitude',0,3000,0]])settings[k]=Number.isFinite(+settings[k])?clamp(+settings[k],lo,hi):def
 // Custom numbers (tables.js) are for Real only. Gauge tables are worked out again, since the numbers may have changed.
 settings.custom=settings.custom===true;data.use(settings.custom&&isReal());tables.clear();const names=data.names()??builtNames;clubs.forEach((c,k)=>Object.assign(c,names[k]))
 // Listed club distances come from the model in use: a stock swing, clean lie, still air, flat ground.
 clubs.forEach((c,k)=>{const r=isReal()?assumedShot({club:k,power:1,aim:0},conditions()):null;c.yards=r?Math.round((k===13?r.total:r.carry)/YD):listed[k]})
}
// Weather settings plus the sky chosen for the round. Rain is wet turf, damp air and slower greens.
export function conditions(h){
 const wet=h?.sky==='rain'
 return {flag:h?.flag!==false,level:settings.level,temp:settings.temp,altitude:settings.altitude,humidity:wet?.95:.5,wet,firm:FIRM[settings.ground],
  stimp:settings.stimp,gust:h?.sky==='wind'?.42:.15,shear:.15}
}
// Arcade has one spin number: the second press sets it, or a high or low shot moves it half a step.
const old=({kind,height=0,...shot})=>kind?{...shot,spin:{standard:.5*height,top:-1,back:1,super:1}[kind]}:shot
export const simulate=(h,ball,shot)=>isReal()?simulateReal(h,ball,shot,conditions(h)):arcade.simulate(h,ball,old(shot))
// What the player is shown before a shot. In Real this is the assumed shot only: still air, clean lie, flat ground.
export const assumed=(h,ball,shot)=>isReal()?assumedShot(shot,conditions(h)):arcade.simulate(h,ball,{...old(shot),timing:0})
export const recommend=(h,ball)=>isReal()?caddie(h,ball):arcade.recommend(h,ball)

// ---------- the shot gauge ----------
// The gauge is even in distance: half way up is half the distance shown at the top. Clean lie, still air, flat ground.
const FLAT={wind:{x:0,d:0},height:()=>0,trees:[],pin:{x:1e6,d:1e6}},STEPS=20
function table(k){
 const key=JSON.stringify([k,settings.physics,settings.level,settings.stimp,settings.temp,settings.altitude,settings.ground])
 if(!tables.has(key)){
  const env=conditions(),world=air(env),t=[0]
  for(let i=1;i<=STEPS;i++){
   const power=i/STEPS,shot={club:k,power,aim:0}
   t[i]=max(t[i-1]+1e-6,!isReal()?flatArcade(shot)[k===13?'total':'carry']:k===13?assumedShot(shot,env).total:flatShot(deliver({club:k,power,level:settings.level,quality:ballTemperature(settings.temp)}),world,AERO,1/60).carry)
  }
  tables.set(key,t)
 }
 return tables.get(key)
}
const flatArcade=shot=>arcade.simulate({...FLAT,lie:()=>shot.club===13?'green':'tee'},{x:0,d:0},shot)
export function reachAt(k,power){const t=table(k),u=clamp(power)*STEPS,i=min(STEPS-1,Math.floor(u));return t[i]+(t[i+1]-t[i])*(u-i)}
export function powerFor(k,metres){
 const t=table(k);if(metres>=t[STEPS])return 1
 let i=0;while(t[i+1]<metres)i++
 return max(.004,(i+(metres-t[i])/(t[i+1]-t[i]))/STEPS)
}
const FT=.3048,PUTT_TOPS=[3,6,12,25,50],SPANS=[.1,.3,.55]
// scale: how far the chosen shape and height carry compared with a straight shot. It moves the distances beside the gauge.
export function shotGauge(h,ball,{club:k,power,aim,scale=1}){
 const putt=k===13,full=reachAt(k,1),want=reachAt(k,power),lie=h.lie(ball.x,ball.d)
 // Short shots get a shorter scale, so they are not squeezed into the bottom of the gauge.
 const top=putt?min(full,(PUTT_TOPS.find(f=>f*FT*.78>=want)??1e9)*FT):full*(SPANS.find(s=>s*.8>=want/full)??1)
 const zone=risk({club:k,lie,difficulty:settings.difficulty,span:top/full,feet:top/FT})
 const y=h.height(ball.x,ball.d),gx=(h.height(ball.x+.1,ball.d)-y)*10,gd=(h.height(ball.x,ball.d+.1)-y)*10
 const right=gx*cos(aim)-gd*sin(aim),along=gx*sin(aim)+gd*cos(aim)
 // Degrees of push from the slope under the ball. Putts show the fall of the green there instead.
 const push=putt?-Math.atan(right)*180/Math.PI:isReal()?slopeLie(k,right,along,settings.level).dir:0
 const on=[];for(let i=0,a=null;i<=60;i++){const r=top*scale*i/60,g=!putt&&h.lie(ball.x+r*sin(aim),ball.d+r*cos(aim))==='green'&&i<60;if(g&&a===null)a=i/60;if(!g&&a!==null){on.push([a,i/60]);a=null}}
 return {club:k,putt,top,zone,push,along,green:on,target:want/top,pin:distance(ball,h.pin)/(top*scale),
  ticks:[.25,.5,.75,1].map(g=>({g,label:putt?(g*top/FT).toFixed(top/FT<25&&g*top/FT%1?1:0)+' ft':Math.round(g*top*scale/YD)+' yd'})),
  powerAt:g=>powerFor(k,g*top)}
}
// ---------- the planned shot ----------
// The assumed shot (clean lie, still air, flat ground) with the chosen curve and height.
// A curved shot starts to one side and comes back: bend is the angle added to the aim so that it lands on the target line.
const flatPlan=(k,power,shape,height,h)=>{
 const shot={club:k,power,aim:0,...(k===13?{}:{shape,height})}
 return isReal()?assumedShot(shot,conditions(h)):flatArcade(k===13?shot:old({...shot,kind:'standard'}))
}
export function planShot(h,ball,{club:k,power,aim,shape=0,height=0}){
 const r=flatPlan(k,power,shape,height,h),path=r.path,putt=k===13
 let up=0;path.forEach((p,i)=>{if(p.y>path[up].y)up=i})
 let land=putt?path.length-1:path.findIndex((p,i)=>i>up&&p.y<.02);if(land<0)land=path.length-1
 const bend=putt||!shape?0:-Math.atan2(path[land].x,path[land].d),a=aim+bend,c=cos(a),s=sin(a)
 const world=path.map(p=>({x:ball.x+p.x*c+p.d*s,d:ball.d-p.x*s+p.d*c,up:p.y}))
 return {path:world,land,spot:world[land],bend,carry:r.carry,total:r.total,apex:r.apex,reach:putt?r.total:hypot(path[land].x,path[land].d)}
}
// Power that lands a shaped shot at a distance. Shape and height change the carry, so it is worked out in a few steps.
export function powerToReach(h,k,metres,shape=0,height=0){
 let power=powerFor(k,metres);if(k===13||!shape&&!height)return power
 for(let j=0,want=metres;j<4;j++){const got=flatPlan(k,power,shape,height,h).carry;if(abs(got-metres)<.4)break;want*=metres/max(1,got);power=powerFor(k,want)}
 return power
}
// The longest club that clears the bunker's lip on the way to the pin.
function overLip(h,ball){
 const a=Math.atan2(h.pin.x-ball.x,h.pin.d-ball.d),up=r=>h.height(ball.x+r*sin(a),ball.d+r*cos(a))-h.height(ball.x,ball.d)
 let need=0;for(let r=.8;r<14;r+=.4)need=max(need,Math.atan2(up(r)+.1,r)*180/Math.PI)
 const lean=isReal()?slopeLie(5,0,up(.1)*10).launch:0
 let k=5;while(k<12&&(isReal()?deliver({club:k,level:settings.level}).launch+lean:.71*clubs[k].loft+8.5)<need+2)k++
 return k
}
// The club for a distance: the shortest one that gets there without entering the risk zone.
export function clubFor(h,ball,metres){
 const lie=h.lie(ball.x,ball.d);if(lie==='green')return 13
 const first=lie==='tee'?0:lie==='rough'?4:lie==='sand'?max(5,overLip(h,ball)):1
 for(let k=12;k>first;k--)if(reachAt(k,1)*risk({club:k,lie,difficulty:settings.difficulty}).clean>=metres)return k
 return first
}
// Furthest side stray in yards at a gauge setting, for the read-out beside the wings.
export function strayYards(g,s){
 const t=stray(g.zone,s);if(!t)return 0
 const power=g.powerAt(s)
 if(g.putt)return Math.abs(s*g.top*sin(3.2*t*Math.PI/180))/YD
 if(!isReal())return abs(flatArcade({club:g.club,power,aim:0,timing:t}).end.x)/YD
 return abs(flatShot(deliver({club:g.club,power,level:settings.level,...fromTiming(t,g.club)}),air(conditions()),AERO,1/60).x)/YD
}

// ---------- the caddie (Real) ----------
// Tries clubs and targets in the average wind on the real ground, then reads them with a person's error.
// The error is fixed for a given ball position, so asking again does not average it out.
function caddie(h,ball){
 const env=conditions(h),lie=h.lie(ball.x,ball.d),putt=lie==='green',toPin=distance(ball,h.pin)
 const rnd=noise(Math.imul(Math.round(ball.x*100)+7919,31)^Math.imul(Math.round(ball.d*100)+104729,17)^(h.i+1)*2654435)
 const e1=clamp(gauss(rnd),-2,2),e2=clamp(gauss(rnd),-2,2),bearing=g=>Math.atan2(g.x-ball.x,g.d-ball.d)
 const wrap=a=>Math.atan2(sin(a),cos(a)),trial=shot=>simulateReal(h,ball,{...shot,mean:true,nocup:true},env)
 if(putt){
  // Aim to finish about 35 cm past the hole, then misread some of the break and pace.
  const line=bearing(h.pin),goal={x:h.pin.x+.35*sin(line),d:h.pin.d+.35*cos(line)},length=distance(ball,goal)
  let aim=line,power=clamp(sqrt(length/(12/49/(.4*9.81)+25/49/(2*1.83**2/(2*env.stimp*.3048))))/PUTT_MAX,.01,1)
  for(let j=0;j<9;j++){
   const q=trial({club:13,aim,power}).end,got=distance(ball,q)
   if(distance(q,goal)<.03)break
   aim+=clamp(wrap(bearing(goal)-bearing(q)),-.2,.2)*.9;power=clamp(power*sqrt(length/max(.05,got)),.01,1)
  }
  return {club:13,aim:line+(aim-line)*(1+.22*e1)+.0045*e1,power:clamp(power*(1+.035*e2),.01,1)}
 }
 const first=lie==='tee'?0:lie==='sand'?(toPin<70?10:5):lie==='rough'?4:1
 // The club that needs the fullest swing for a distance, judged from this lie.
 // It stays at the edge of the risk zone rather than swinging flat out.
 // Trees are left out here, or one in the line would make every club look short.
 const open={...h,trees:[],_bins:new Map()},reach=[],cap=[];for(let k=first;k<13;k++){cap[k]=powerFor(k,reachAt(k,1)*safe(risk({club:k,lie,difficulty:settings.difficulty})));reach[k]=simulateReal(open,ball,{club:k,aim:bearing(h.pin),power:cap[k],mean:true,nocup:true},env).carry}
 const far=max(...reach.filter(Boolean))
 const along=p=>{let near=1e9,best=0,rest=0;for(let k=h.path.length-1;k>=0;k--){const [x,d]=h.path[k];if(k<h.path.length-1)rest+=hypot(x-h.path[k+1][0],d-h.path[k+1][1]);const off=hypot(p.x-x,p.d-d);if(off<near){near=off;best=rest+off}}return best}
 function plan(goal){
  const want=distance(ball,goal),line=bearing(goal);let club=first
  
  // The last club that gets there. Out of a deep bunker the long clubs may hit the lip and carry less than a wedge.
  let most=first;for(let k=first;k<13;k++){if(reach[k]>=want*.98)club=k;if(reach[k]>reach[most])most=k}
  if(reach[club]<want*.98)club=most
  let aim=line,power=clamp(cap[club]*(want/max(1,reach[club]))**.62,.05,cap[club]),q
  for(let j=0;j<5;j++){
   q=trial({club,aim,power});const last=q.path.at(-1),got=distance(ball,last)
   if(distance(last,goal)<max(.6,want*.012))break
   aim+=clamp(wrap(line-bearing(last)),-.12,.12);power=clamp(power*(want/max(.5,got))**.6,.04,cap[club])
  }
  q=trial({club,aim,power})
  const left=distance(q.end,h.pin),l=h.lie(q.end.x,q.end.d)
  // Water close to the landing spot is a risk the caddie steers away from.
  const wet=h.toWater?h.toWater(q.end.x,q.end.d)<10:h.water.some(p=>((q.end.x-p.x)/(p.rx+9))**2+((q.end.d-p.d)/(p.rd+11))**2<1)
  // Also judge where the ball comes down, and a little short, long and wide of it.
  let splash=0;if(h.toWater||h.water.length)for(const [a,s] of [[0,1],[.045,1],[-.045,1],[0,1.05],[0,.94]])if(h.lie(ball.x+q.carry*s*sin(aim+a),ball.d+q.carry*s*cos(aim+a))==='water')splash++
  // Trees in the way of the next shot.
  let wood=0;if(h.toWater&&left>40&&left<far*1.1){const tx=(h.pin.x-q.end.x)/left,td=(h.pin.d-q.end.d)/left,run=min(left-15,180);for(const t of h.trees){const s=(t.x-q.end.x)*tx+(t.d-q.end.d)*td;if(s>3&&s<run&&abs((t.x-q.end.x)*td-(t.d-q.end.d)*tx)<t.r+1.5&&++wood>3)break}}
  // Far from the pin, a spot on the playing line is worth more than one that is only near as the crow flies.
  const bend=h.path&&left>190?.8*max(0,along(q.end)-left):0
  return {club,aim,power,line,cost:bend+wood*11+splash*18+left+(q.penalty?140:0)+(l==='rough'?(h.toWater&&left>190?40:16):l==='sand'?26:0)+(wet&&l!=='green'?14:0)}
 }
 const goals=[]
 if(toPin<=far*1.12)goals.push(h.pin)
 if(toPin>far*.8)for(const f of [1.06,.94,.8,.66])for(const side of [0,-9,9]){
  const d=ball.d+(h.pin.d>ball.d?1:-1)*far*f;if(d<h.pin.d-8&&d>ball.d)goals.push({x:h.center(d)+side,d})
 }else if(toPin>30)for(const [x,d] of [[0,-10],[-7,-3],[7,-3]])goals.push({x:h.pin.x+x,d:h.pin.d+d})
 // Around a bend: points on the playing line that a full shot reaches in a straight line.
 if(h.path&&toPin>far*.8)for(const f of [1,.9,.78,.62]){let spot;for(let k=1;k<h.path.length;k++){const [a,b]=h.path[k-1],[p,q]=h.path[k];for(let t=0;t<1;t+=.2){const g={x:a+(p-a)*t,d:b+(q-b)*t};if(distance(ball,g)<=far*f&&distance(g,h.pin)<toPin)spot=g}}if(spot)goals.push(spot)}
 if(!goals.length)goals.push(h.pin)
 const pick=list=>list.map(plan).reduce((a,b)=>b.cost<a.cost?b:a)
 let best=pick(goals)
 // Nothing clears the water from here: lay up along the hole and leave the carry for the next shot.
 if(h.toWater&&best.cost>=54&&toPin>60){
  const spots=[],to=bearing(h.pin)
  for(let r=20;r<far;r+=12)for(let a=-1.05;a<=1.06;a+=.15){const x=ball.x+r*sin(to+a),d=ball.d+r*cos(to+a),l=h.lie(x,d);if((l==='fairway'||l==='rough')&&h.toWater(x,d)>12)spots.push({x,d,v:distance({x,d},h.pin)+(l==='rough'?20:0)})}
  spots.sort((a,b)=>a.v-b.v);const short=[];for(const q of spots)if(short.length<5&&short.every(k=>distance(k,q)>15))short.push(q)
  if(short.length){const lay=pick(short);if(lay.cost<best.cost)best=lay}
 }
 const full=best.power,shot={club:best.club,aim:best.line+(best.aim-best.line)*(1+.3*e1)+.012*e1,power:clamp(Math.round(full*(1+.022*e2)*100)/100,.04,1)}
 // A misread is part of golf, but the caddie does not talk a player into a pond it can see.
 return h.toWater&&!trial(best).penalty&&trial(shot).penalty?{club:best.club,aim:best.aim,power:best.power}:shot
}
configure()
