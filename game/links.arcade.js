import {resolveCup} from './cup.js'
// The original 0.5.0 flight model, used when Arcade is chosen. The holes themselves come from links.js.
// Course coordinates are metres. Positive d runs from tee to green.
const rad=Math.PI/180, {sin,cos,hypot,abs,max,min,sqrt}=Math
const clamp=(n,a=0,b=1)=>min(b,max(a,n))
export const distance=(a,b)=>hypot(a.x-b.x,a.d-b.d)
export const clubs=[
  ['Driver','DR',265,13],['3 Wood','3W',235,15],['5 Wood','5W',218,18],
  ['4 Hybrid','4H',202,21],['5 Iron','5I',187,24],['6 Iron','6I',175,27],
  ['7 Iron','7I',162,31],['8 Iron','8I',150,35],['9 Iron','9I',138,40],
  ['Pitching Wedge','PW',125,45],['Gap Wedge','GW',110,50],
  ['Sand Wedge','SW',95,55],['Lob Wedge','LW',78,60],['Putter','PT',32,3]
].map(([name,code,yards,loft])=>({name,code,yards,loft}))

const inside=(q,x,d)=>((x-q.x)/q.rx)**2+((d-q.d)/q.rd)**2

// Approximate drag and Magnus lift in air. Calibrate muzzle speed for
// each listed carry using the same integrator as the live shot.
const dt=.04,G=9.81,drag=.0046
const launchAngle=k=>.71*clubs[k].loft+3.5
const lift=k=>.00232+.00009*k
function flatCarry(k,speed){
  const a=launchAngle(k)*rad
  let u=speed*cos(a),v=speed*sin(a),y=0,d=0
  do{
    const f=hypot(u,v)*dt,b=u
    u-=f*(drag*u+lift(k)*v)
    v+=f*(lift(k)*b-drag*v)-G*dt
    d+=u*dt;y+=v*dt
  }while(y>0)
  return d-u*y/v
}
const speeds=clubs.map(({yards},k)=>{
  let lo=0,hi=100
  for(let j=0;j<16;j++){
    const v=(lo+hi)/2
    if(flatCarry(k,v)>yards*.9144)hi=v
    else lo=v
  }
  return hi
})
const friction={green:.66,tee:1.6,fairway:1.44,rough:3.6,sand:8}
const loss=(lie,k)=>lie==='rough'?(k<4?.72:.87):lie==='sand'?(k<9?.45:.74):1
function slope(h,x,d){
  const y=h.height(x,d)
  return [(h.height(x+.1,d)-y)*10,(h.height(x,d+.1)-y)*10]
}
export function simulate(h,ball,shot){
  const {club:k,power,aim,shape=0,spin=0,timing=0}=shot
  const putt=k===13, p=clamp(power,0,putt?1:1.1), start=h.lie(ball.x,ball.d)
  const angle=aim+timing*(putt?.12:.158)-(putt?0:shape*.052)
  const launch=putt?0:launchAngle(k)+spin*4+(start==='sand'?5:0)
  const velocity=(putt?p*sqrt(2*friction.green*clubs[k].yards*.9144):
    speeds[k]*p**.69*loss(start,k)*(1-spin*.025))*(1-.17*abs(timing))
  let x=ball.x,d=ball.d,t=0,y=h.height(x,d),base=y
  let vx=velocity*cos(launch*rad)*sin(angle),vd=velocity*cos(launch*rad)*cos(angle),vy=velocity*sin(launch*rad)
  let carry=0,apex=0,penalty=0,holed=false,drop={x,d},surface=start
  const path=[{x,d,y,t}]
  const record=()=>{path.push({x,d,y,t});apex=max(apex,y-base)}
  function contact(){
    surface=h.lie(x,d)
    if(surface==='water'||surface==='ob'){
      penalty=1
      if(surface==='ob')drop={x:ball.x,d:ball.d}
      return false
    }
    drop={x,d}
    return true
  }
  let cupInfo,near=false,pinHits=0,lips=0,flightTime=0
  function cup(px,pd){
    if(surface!=='green')return false
    if(near&&hypot(px-h.pin.x,pd-h.pin.d)>.1)near=false
    if(near)return false
    const q=resolveCup(h,px,pd,x,d,vx,vd,t-dt,t,h.flag!==false,true)
    if(!q)return false
    for(const pt of q.pts)if(pt.t>path.at(-1).t)path.push(pt)
    const last=path.at(-1)
    t=last.t;vx=q.vx;vd=q.vd;holed=q.holed
    x=holed?h.pin.x:last.x;d=holed?h.pin.d:last.d;y=last.y
    if(q.hit)pinHits++
    if(q.kind==='lip')lips++
    cupInfo={entrySpeed:q.entrySpeed,offset:q.offset,kind:q.kind};near=true
    return true
  }
  // Group trees by depth for inexpensive crown and trunk collisions.
  const bins=h._bins??=new Map()
  if(!bins.size)for(const q of h.trees){
    for(let b=Math.floor((q.d-q.r)/10);b<=Math.floor((q.d+q.r)/10);b++){
      if(!bins.has(b))bins.set(b,[])
      bins.get(b).push(q)
    }
  }
  let lastTree
  function trees(){
    const group=bins.get(Math.floor(d/10))
    if(!group)return
    for(const q of group){
      if(q===lastTree||abs(x-q.x)>q.r)continue
      const r=hypot(x-q.x,d-q.d),a=y-h.height(q.x,q.d)
      if(r>max(.27,q.r*clamp((q.h-a)/(.78*q.h)))||(a<q.h*.2&&r>.27)||a>q.h)continue
      const nx=(x-q.x)/(r||1),nd=(d-q.d)/(r||1),along=min(0,vx*nx+vd*nd)
      vx=(vx-1.4*along*nx)*.39
      vd=(vd-1.4*along*nd)*.39
      vy=min(0,vy*.38)
      lastTree=q
      return
    }
  }
  if(!putt){
    const l=lift(k)*(1+.24*spin),curve=.00165*shape+.0012*timing
    for(let j=0;j<380;j++){
      const wx=vx-h.wind.x,wd=vd-h.wind.d,u=hypot(wx,wd),f=hypot(u,vy)*dt
      const resistance=drag+l*vy/max(1,u)
      vx+=f*(curve*wd-resistance*wx)
      vd+=f*(-curve*wx-resistance*wd)
      vy+=f*(l*u-drag*vy)-G*dt
      const above=y-h.height(x,d)
      x+=vx*dt;d+=vd*dt;y+=vy*dt;t+=dt
      trees()
      const floor=h.height(x,d)
      if(y<=floor){
        const frac=dt*(floor-y)/(above+floor-y||1)
        x-=vx*frac;d-=vd*frac;t-=frac;y=h.height(x,d)
        flightTime=t;carry=distance({x,d},ball)
        contact();record();break
      }
      if(h.lie(x,d)!=='water'&&h.lie(x,d)!=='ob'&&distance(drop,{x,d})>2)drop={x,d}
      record()
    }
    // First impact depends on descent angle, spin, turf and local slope.
    for(let b=0;b<3&&!penalty;b++){
      const [gx,gd]=slope(h,x,d),vn=max(0,vx*gx+vd*gd-vy)
      const soft=surface==='rough'?.53:surface==='sand'?.17:surface==='green'?.82:1
      const speed=hypot(vx,vd)
      const keep=b===0?clamp(.55-.255*vn/max(1,speed)-.135*spin,.04,.56)*soft:.77*soft
      vx=(vx-gx*vn)*keep;vd=(vd-gd*vn)*keep
      vy=min(3.7,vn*(b?.32:.19)*soft)+gx*vx+gd*vd
      if(vy<.54||speed<1.5)break
      for(let j=0;j<40;j++){
        vy-=G*dt;x+=vx*dt;d+=vd*dt;y+=vy*dt;t+=dt
        const floor=h.height(x,d)
        if(y<=floor){y=floor;contact();record();break}
        record()
      }
    }
  }
  for(let j=0;j<500&&!penalty&&!holed;j++){
    const [gx,gd]=slope(h,x,d),resist=(friction[surface]??3)*(h.sky==="rain"?1.22:1)
    const speed=hypot(vx,vd)
    if(speed<=resist*dt)break
    const f=1-resist*dt/speed,px=x,pd=d
    vx=vx*f-7*gx*dt;vd=vd*f-7*gd*dt
    x+=vx*dt;d+=vd*dt;t+=dt;y=h.height(x,d)
    trees()
    if(!contact()||!cup(px,pd))record()
  }
  if(path.length<2){t+=dt;record()}
  return {velocity,path,flightTime,cupInfo,lips,pinHits,end:penalty?drop:{x,d},penalty,holed,carry,total:distance(ball,{x,d}),apex,launch}
}

export function recommend(h,ball){
  const lie=h.lie(ball.x,ball.d),dist=distance(ball,h.pin),putt=lie==='green'
  let club=putt?13:lie==='tee'?0:lie==='sand'?11:lie==='rough'?4:1
  const reach=k=>clubs[k].yards*.9144*loss(lie,k)**1.5
  let goal=h.pin
  if(!putt&&dist>reach(club)+9){
    const d=min(h.len,ball.d+reach(club)+6)
    goal={x:h.center(d),d}
  }
  const length=distance(ball,goal),bearing=Math.atan2(goal.x-ball.x,goal.d-ball.d)
  if(!putt)while(club<12&&reach(club+1)>length*.997)club++
  let aim=bearing,power=clamp((length/reach(club))**(putt?.5:.87))
  // Correct for effective carry, wind and line break using a few trial shots.
  for(let j=0;j<5;j++){
    const s=simulate(h,ball,{club,aim,power})
    if(s.holed||distance(s.end,goal)<.11)break
    if(s.penalty){
      const last=s.path.at(-1)
      const pond=h.water.find(q=>inside(q,last.x,last.d)<=1)
      if(!pond)break
      aim+=Math.sign(goal.x-pond.x||1)*.05
      continue
    }
    const actual=Math.atan2(s.end.x-ball.x,s.end.d-ball.d)
    aim+=clamp(Math.atan2(sin(bearing-actual),cos(bearing-actual)),-.16,.16)
    power=clamp(power*(length/max(.1,s.total))**(putt?.5:.75),.02,1)
    if(!putt&&power===1&&s.total<length-1&&club>0&&
      (lie==='tee'||club>1)&&lie!=='sand'&&lie!=='rough'){
      club--;power=clamp((length/reach(club))**.87)
    }
  }
  if(!putt){
    // A caddie estimates wind drift. Keep fine adjustments in the player's hands.
    aim=bearing+.78*(aim-bearing)
    power=Math.round(power*50)/50
  }
  return {club,power,aim}
}
