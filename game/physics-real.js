// Real golf ball physics in SI units. No dependencies. Sources, fits and limits are in PHYSICS.md.
// Axes: x right, y up, d down the hole. Spin is a vector in rad/s; +x spin is backspin for a shot along +d.
const {sin,cos,tan,hypot,abs,min,max,sqrt,exp,atan2,PI}=Math
const rad=PI/180,clamp=(n,a=0,b=1)=>min(b,max(a,n)),smooth=n=>{n=clamp(n);return n*n*(3-2*n)}
export const YD=.9144,MPH=.44704,RPM=PI/30
export const BALL={m:.04593,r:.02135},G=9.81,DT=1/240
const R=BALL.r,AREA=PI*R*R

// ---------- air ----------
export function air({temp=20,altitude=0,humidity=.5}={}){
 const T=temp+273.15,p=101325*(1-2.25577e-5*altitude)**5.25588
 const pv=humidity*610.94*exp(17.625*temp/(temp+243.04))
 const rho=(p-pv)/(287.05*T)+pv/(461.495*T)
 return {rho,nu:1.458e-6*T**1.5/(T+110.4)/rho}
}
// Fitted by tools/fit-aero.mjs. Drag and lift are straight lines between the spin ratios in S, flat past the ends.
// A dimpled ball loses its low drag below a critical Reynolds number: drag rises by `rise` across `width`, centred on `re`.
export const AERO=/*AERO*/{S:[.05,.12,.2,.3,.45,.7],cd:[.1682,.2629,.2778,.3227,.3325,.344],cl:[.1423,.1796,.2677,.3155,.3137,.3429],rise:.1552,re:70400,width:25190,decay:2e-5}/*END*/
const along=(X,Y,s)=>{if(s<=X[0])return Y[0];for(let i=1;i<X.length;i++)if(s<=X[i])return Y[i-1]+(Y[i]-Y[i-1])*(s-X[i-1])/(X[i]-X[i-1]);return Y[Y.length-1]}
export function coefficients(S,Re,a=AERO){
 // Lift grows from zero spin: a ball that does not spin has no lift.
 return {cd:along(a.S,a.cd,S)+a.rise*smooth((a.re-Re)/a.width+.5),cl:along(a.S,a.cl,S)*min(1,S/a.S[0])}
}
// Mean wind is quoted at 10 m. It follows a power law with height, and gusts are smooth noise around it.
export function windAt(w,z,t){
 if(!w||!(w.x||w.d))return [0,0]
 const f=(clamp(z,.3,120)/10)**(w.shear??.15),g=w.gust??0,s=w.seed??0
 const n=(a,b,c)=>.5*sin(.71*t+a+s)+.32*sin(1.63*t+b+2.1*s)+.18*sin(3.7*t+c+3.7*s)
 const k=f*(1+g*n(0,1.3,4.2)),turn=g*.45*n(2.2,5.1,.4),c=cos(turn),q=sin(turn)
 return [k*(w.x*c+w.d*q),k*(w.d*c-w.x*q)]
}
// v: velocity [x,y,d]; w: spin [x,y,d]. z is height above ground, for the wind profile.
function accel(v,w,z,t,env,a){
 const [wx,wd]=windAt(env.wind,z,t),x=v[0]-wx,y=v[1],d=v[2]-wd,s=hypot(x,y,d)||1e-9
 const om=hypot(w[0],w[1],w[2]),{cd,cl}=coefficients(R*om/s,2*R*s/env.nu,a),q=.5*env.rho*AREA/BALL.m*s
 // Magnus direction is spin axis cross velocity
 let lx=w[2]*y-w[1]*d,ly=w[0]*d-w[2]*x,ld=w[1]*x-w[0]*y;const n=hypot(lx,ly,ld)
 const l=n>1e-9?q*s*cl/n:0
 return [l*lx-q*cd*x,l*ly-q*cd*y-G,l*ld-q*cd*d]
}
const add=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
// One fourth-order Runge-Kutta step. b: {p,v,w}, t: time, ground: ground height under the ball.
export function flightStep(b,t,h,env,ground=0,a=AERO){
 const {p,v,w}=b,z=y=>max(0,y-ground)
 const k1=accel(v,w,z(p[1]),t,env,a),v2=add(v,k1,h/2),k2=accel(v2,w,z(p[1]+v[1]*h/2),t+h/2,env,a)
 const v3=add(v,k2,h/2),k3=accel(v3,w,z(p[1]+v2[1]*h/2),t+h/2,env,a),v4=add(v,k3,h),k4=accel(v4,w,z(p[1]+v3[1]*h),t+h,env,a)
 for(let i=0;i<3;i++){p[i]+=h/6*(v[i]+2*v2[i]+2*v3[i]+v4[i]);v[i]+=h/6*(k1[i]+2*k2[i]+2*k3[i]+k4[i])}
 const f=exp(-a.decay*hypot(v[0],v[1],v[2])/R*h);w[0]*=f;w[1]*=f;w[2]*=f
}
// Flat ground, still air. Used by the fit, the shown club distances and the aim guide.
export function flatShot({speed,launch,spin,dir=0,tilt=0},env=air(),a=AERO,h=DT){
 const b=ballFrom({speed,launch,spin,dir,tilt},[0,0,0]);let t=0,apex=0,q
 for(;t<20;t+=h){q=[...b.p];flightStep(b,t,h,env,0,a);apex=max(apex,b.p[1]);if(b.p[1]<=0)break}
 const f=q[1]/(q[1]-b.p[1]||1),x=q[0]+(b.p[0]-q[0])*f,d=q[2]+(b.p[2]-q[2])*f
 return {carry:hypot(x,d),x,d,apex,land:atan2(-b.v[1],hypot(b.v[0],b.v[2]))/rad,t:t+h*f,ball:b}
}
// Angles in degrees. dir: start direction, + is right. tilt: spin axis, + curves right.
export function ballFrom({speed,launch,spin,dir=0,tilt=0},p){
 const l=launch*rad,a=dir*rad,k=tilt*rad,w=spin*RPM
 return {p:[...p],v:[speed*cos(l)*sin(a),speed*sin(l),speed*cos(l)*cos(a)],
  w:[w*cos(k)*cos(a),-w*sin(k),-w*cos(k)*sin(a)]}
}

// ---------- club delivery ----------
// club mph, attack, ball mph, launch, spin. Driver to PW: TrackMan 2023 PGA Tour averages.
// The last three wedges are estimates continued from that table; no published row was found.
export const STOCK=[
 [115,-.9,171,10.4,2545],[110,-2.3,162,9.3,3663],[106,-2.5,156,9.7,4322],[102,-2.4,149,10.2,4587],
 [96,-3.4,135,11.9,5280],[94,-3.7,130,14,6204],[92,-3.9,123,16.1,7124],[89,-4.2,118,17.8,8078],
 [87,-4.3,112,20,8793],[84,-4.7,104,23.7,9316],[82,-4.8,96,26.5,9700],[80,-4.9,88,29,10000],[77,-5,79,32,10200]
]
// Slower swings launch higher: attack, launch and spin at the LPGA Tour 2023 club speeds (same source; wedges past PW estimated).
const SLOW=[[96,2.8,12.6,2506],[92,-.8,11.6,2595],[90,-1.6,12.3,4320],[87,-1.9,13.9,4504],[81,-2,14.6,4966],[80,-2.3,16.7,5904],
 [78,-2.5,18.5,6630],[76,-2.8,20.8,7413],[74,-3.2,23.5,7605],[72,-3.2,25.2,8465],[70,-3.3,28,8700],[68,-3.4,30.5,8900],[66,-3.5,33.5,9000]]
// Stock delivery for a level. blend: 0 is the PGA Tour row, 1 the LPGA row's launch at this player's speed.
function delivery(k,{speed,blend}){
 const [c0,a0,ball,l0,s0]=STOCK[k],[c1,a1,l1,s1]=SLOW[k],mix=(a,b)=>a+(b-a)*blend,club=c0*speed
 const attack=mix(a0,a1),launch=mix(l0,l1),spin=mix(s0/c0,s1/c1)*club
 const face=k===0?.85:.75 // share of launch direction set by the face
 const loft=(launch-(1-face)*attack)/face
 return {club,attack,launch,spin,face,loft,smash:ball/c0,spinLoft:loft-attack}
}
// Clubhead speed relative to the Tour table. Driver: Tour 115, scratch about 106, average male amateur 93.4 mph.
export const LEVELS={tour:{name:'Tour',speed:1,blend:0},scratch:{name:'Scratch',speed:106/115,blend:.47},mid:{name:'Mid handicap',speed:93.4/115,blend:1}}
export const PUTT_MAX=7.2 // m/s off the putter at full power
// Shape, height and spin change the delivery only, never the result. Right-handed numbers, in degrees.
// shape runs from -1 (draw, curves left) to 1 (fade, curves right).
// Less lofted clubs need less path for the same curve.
export const SHAPE={face:.5,path:-5.5}
const swerve=k=>clamp(STOCK[k][3]/16.1*.55+.45,.5,1.2)
export const FLIGHTS={0:{loft:0,attack:0},1:{loft:.5,attack:-2.5},[-1]:{loft:-4,attack:-1},2:{loft:4,attack:1}}
// Second press. No real iron shot has true topspin: "top" is a shallow, delofted strike that spins less and runs more.
export const SPINS={standard:{loft:0,attack:0},top:{loft:-3.5,attack:2},back:{loft:2.5,attack:-2.5},super:{loft:4.5,attack:-5}}
export const HEIGHT={loft:4,attack:1}
// A sloping lie tips the loft: it aims the face down the slope sideways and adds the slope to the launch.
// right and along are the ground's rise per metre to the right of the target line and along it. Degrees out.
export function slopeLie(k,right,along,level='tour',loft=0){
 const dyn=delivery(k,LEVELS[level]??LEVELS.tour).loft+loft
 return {dir:-atan2(tan(dyn*rad)*right,1)/rad,launch:clamp(atan2(along,1)/rad,-12,12)}
}
// A cold ball is slower off the face. The slope is fitted so that air and ball together lose 2 yd per 10 F
// on a 150 mph drive, as measured on TrackMan (PHYSICS.md). No gain above 25 C: a baked ball was slower, not faster.
export const COLD=.0005
export const ballTemperature=(temp=20)=>1+COLD*(min(temp,25)-20)
// Gear effect, woods only. toe: strike position in mm, + towards the toe. The curved face points 0.2 degrees further
// right per mm (TrackMan) and the turning head adds spin the other way. GEAR is set so that a 10 mm miss at Tour speed
// comes back to the target line, which is what a curved face is for.
export const BULGE=.2,GEAR=1.26
export function deliver({club:k,power=1,level='tour',face=0,path=0,loft=0,attack=0,quality=1,toe=0}){
 const s=delivery(k,LEVELS[level]??LEVELS.tour),f=power<=1?power:1+(power-1)*.5 // over-swinging finds half the extra asked for
 const speed=s.club*MPH*f,aoa=s.attack+attack,dyn=max(2,s.loft+loft),sl=max(3,dyn-aoa)
 const ball=speed*s.smash*cos(sl*rad)/cos(s.spinLoft*rad)*quality
 const f2p=face-path
 return {clubSpeed:speed,speed:ball,launch:s.face*dyn+(1-s.face)*aoa,dir:s.face*face+(1-s.face)*path,
  spin:s.spin*speed/(s.club*MPH)*sin(sl*rad)/sin(s.spinLoft*rad),tilt:atan2(sin(f2p*rad),sin(sl*rad))/rad-GEAR*toe,spinLoft:sl}
}
// timing runs from -1 (early) to 1 (late). It turns the face and moves the strike off centre.
// On a wood the miss is also a strike 12 mm towards the toe (late) or heel (early). The wood angles include 2.4 degrees of
// face curve and are set so that the largest miss is as wide as it was before gear effect.
export const fromTiming=(t,k)=>({face:(k===0?6.6:k<3?7.8:4.8)*t,quality:1-.13*abs(t),toe:k<3?12*t:0})

// ---------- lies and ground ----------
// quality 0 is buried, 1 is sitting up. Rough: grass between face and ball costs speed and spin (a flyer keeps speed, loses spin).
export function lieEffect(lie,k,q=.5,wet=false){
 let speed=1,spin=1
 if(lie==='rough'){speed=(k<4?.74:.83)+(k<4?.18:.15)*q;spin=.52+.3*(1-abs(2*q-1))}
 else if(lie==='sand'){speed=(k<9?.72:.64)+.16*q;spin=.6+.25*q}
 else if(lie==='fairway')speed=.985+.015*q
 if(wet&&lie!=='tee')spin*=.85
 return {speed,spin}
}
// mu: sliding friction on impact, slide: friction while skidding along, roll: rolling deceleration m/s^2,
// tilt: turf compliance (rad per m/s per rad), floor: restitution at high speed, e: scale on the curve, plough: speed and spin lost digging in.
// tilt, mu, floor and plough for mown turf are fitted to measured bounces on natural turf (PHYSICS.md).
export const SURFACE={
 green:{mu:.6,slide:.4,tilt:.011,floor:.17,e:1,plough:.38},
 fairway:{mu:.6,slide:.42,roll:1.15,tilt:.011,floor:.18,e:1,plough:.35},tee:{mu:.6,slide:.42,roll:1.15,tilt:.011,floor:.18,e:1,plough:.35},
 rough:{mu:.7,slide:.6,roll:3.4,tilt:.014,floor:.1,e:.6,plough:.5},sand:{mu:.8,slide:.8,roll:7.5,tilt:.02,floor:.02,e:.12,plough:.8}
}
// Sand on a steep face gives way: a ball there trickles back to the floor. FACE: rise per metre where this starts and where
// it is complete, and the share of the rolling resistance that is left. An estimate, near the angle at which dry sand slides.
export const FACE={from:.28,to:.48,keep:.2}
export const face=(s,gx,gd)=>{const k=smooth((hypot(gx,gd)-FACE.from)/(FACE.to-FACE.from));return k?{...s,roll:s.roll*(1-(1-FACE.keep)*k)}:s}
export const stimpDecel=ft=>1.83**2/(2*ft*.3048)
// firm runs from -1 (soft) to 1 (firm).
export function surface(lie,{stimp=10.5,wet=false,firm=0}={}){
 const s=SURFACE[lie]??SURFACE.rough
 let roll=lie==='green'?stimpDecel(stimp):s.roll,{mu,slide,e,plough,floor}=s
 if(firm&&lie!=='sand'){e*=1+.22*firm;floor*=1+.35*firm;plough*=1-.4*firm;if(lie!=='green')roll*=1-.25*firm}
 if(wet){mu*=.8;slide*=.8;roll*=1.2;e*=.8}
 return {...s,roll,mu,slide,e,plough,floor}
}
export const restitution=(v,floor=.12)=>v<20?max(floor,.51-.0375*v+.000903*v*v):floor
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[2]*b[1]-a[1]*b[2],a[0]*b[2]-a[2]*b[0],a[1]*b[0]-a[0]*b[1]]
export function normal(gx,gd){const n=1/hypot(gx,1,gd);return [-gx*n,n,-gd*n]}
// Contact point velocity along a surface with unit normal n
function slip(v,w,n){const t=add(v,n,-dot(v,n)),s=cross(w,n);return add(t,s,-R)}
// Penner-style turf impact: a rigid bounce off a surface tilted back towards the incoming ball.
export function bounce(v,w,n,s){
 const into=-dot(v,n);if(into<=0)return {v,w,into:0}
 const t=add(v,n,into),ts=hypot(...t),speed=hypot(...v),b=min(24*rad,s.tilt*speed*atan2(into,ts))
 const m=ts>1e-6?add([n[0]*cos(b),n[1]*cos(b),n[2]*cos(b)],t,-sin(b)/ts):n
 const vn=-dot(v,m),e=max(restitution(vn,0)*s.e,s.floor),u=slip(v,w,m),us=hypot(...u),J=s.mu*(1+e)*vn
 // grip takes 2/7 of the contact speed; a sliding contact is limited by friction
 const j=us>1e-9?min(2/7*us,J)/us:0,dv=[-u[0]*j,-u[1]*j,-u[2]*j]
 // The ball also ploughs into the turf, which takes the same share of its sliding speed and its spin.
 const keep=1-(s.plough??0)*smooth(vn/12),o=add(add(v,dv,1),m,vn),sp=add(w,cross(m,dv),-5/(2*R))
 return {v:add([o[0]*keep,o[1]*keep,o[2]*keep],m,e*vn),w:[sp[0]*keep,sp[1]*keep,sp[2]*keep],into,grip:2/7*us<=J,e}
}
export const rollingSpin=v=>[-v[2]/R,0,v[0]/R]
// One ground step on slope (gx,gd). Skids with sliding friction until the contact point stops slipping, then rolls.
export function groundStep(b,gx,gd,s,h){
 const {v,w}=b;v[1]=0
 const g=G/(1+gx*gx+gd*gd),spin=[-R*w[2],R*w[0]],ux=v[0]+spin[0],ud=v[2]+spin[1],us=hypot(ux,ud)
 // us is the contact speed; pure rolling has none
 if(us>3.6*s.slide*G*h){
  const a=s.slide*G/us;v[0]-=(a*ux+g*gx)*h;v[2]-=(a*ud+g*gd)*h
  w[0]-=2.5*a*ud*h/R;w[2]+=2.5*a*ux*h/R
  const q=exp(-4*h);w[1]*=q
  return true
 }
 const sp=hypot(v[0],v[2]),ax=-5/7*g*gx,ad=-5/7*g*gd,pull=hypot(ax,ad)
 if(sp<=s.roll*h&&pull<=s.roll){v[0]=v[2]=0;w.fill(0);return false}
 v[0]+=ax*h;v[2]+=ad*h;const n=hypot(v[0],v[2]),f=max(0,1-s.roll*h/(n||1));v[0]*=f;v[2]*=f
 const r=rollingSpin(v);w[0]=r[0];w[1]=0;w[2]=r[2]
 return true
}

// ---------- the hole ----------
import {CUP,CAPTURE,PIN,resolveCup} from './cup.js'
export {CUP,CAPTURE,PIN,pinHit,captureSpeed} from './cup.js'
export function noise(seed){let s=(seed>>>0)||1;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const gauss=r=>sqrt(-2*Math.log(1-r()))*cos(2*PI*r())
// env: {temp,altitude,humidity,stimp,wet,level,gust,shear}. shot.mean: average wind and lie, for the caddie. shot.nocup: roll over the hole.
export function simulateReal(h,ball,shot,env={}){
 const {club:k,power,aim,shape=0,spin=0,timing=0,seed=1,mean=false,nocup=false,kind='standard',height=0}=shot,putt=k===13,start=h.lie(ball.x,ball.d),rnd=noise(seed)
 const wind={x:h.wind.x,d:h.wind.d,shear:env.shear??.15,gust:mean?0:env.gust??.15,seed:rnd()*40}
 const world={...air(env),wind},lie=mean?.5:rnd(),wet=!!env.wet
 let shotData,b,p=[ball.x,0,ball.d]
 const slopeAt=()=>{const y=h.height(p[0],p[2]);return [(h.height(p[0]+.1,p[2])-y)*10,(h.height(p[0],p[2]+.1)-y)*10]}
 const y0=h.height(ball.x,ball.d)
 if(putt){
  const speed=max(.05,min(1,power)*PUTT_MAX*(1-.1*abs(timing)))
  shotData={clubSpeed:speed/1.6,speed,launch:0,spin:0,tilt:0,dir:timing*3.2}
 }else{
  const t=fromTiming(timing,k),f=FLIGHTS[spin]??FLIGHTS[0],z=SPINS[kind]??SPINS.standard,loft=f.loft+z.loft+HEIGHT.loft*height
  shotData=deliver({club:k,power,level:env.level,face:t.face+SHAPE.face*shape,path:SHAPE.path*swerve(k)*shape,loft,attack:f.attack+z.attack+HEIGHT.attack*height,quality:t.quality*ballTemperature(env.temp),toe:t.toe})
  const [gx,gd]=slopeAt(),lean=slopeLie(k,gx*cos(aim)-gd*sin(aim),gx*sin(aim)+gd*cos(aim),env.level,loft)
  shotData.dir+=lean.dir;shotData.launch=max(1,shotData.launch+lean.launch)
  const l=lieEffect(start,k,lie,wet);shotData.speed*=l.speed;shotData.spin*=l.spin
 }
 b=ballFrom({...shotData,dir:shotData.dir+aim/rad},[ball.x,y0,ball.d])
 p=b.p;const {v,w}=b;let t=0,steps=0,carry=0,apex=0,land=0,penalty=0,holed=false,drop={x:ball.x,d:ball.d},surf=start,near=false,lips=0,bounces=0,hits=0,pin=0,down=0
 const path=[{x:p[0],d:p[2],y:p[1],t}]
 const record=(roll=false)=>{path.push({x:p[0],d:p[2],y:p[1],t,...(roll?{roll:true}:{})});apex=max(apex,p[1]-y0)}
 function contact(){
  surf=h.lie(p[0],p[2])
  if(surf==='water'||surf==='ob'){penalty=1;if(surf==='ob')drop={x:ball.x,d:ball.d};return false}
  drop={x:p[0],d:p[2]};return true
 }
 // Trees keep the original trunk and crown test, with depth bins.
 const bins=h._bins??=new Map()
 if(!bins.size)for(const q of h.trees)for(let j=Math.floor((q.d-q.r)/10);j<=Math.floor((q.d+q.r)/10);j++){if(!bins.has(j))bins.set(j,[]);bins.get(j).push(q)}
 // Crowns overlap in a wood: after one knock the ball is free of all branches for a moment, not caught between two trees.
 let lastTree,knock=-1
 function trees(){
  if(t<knock)return;const group=bins.get(Math.floor(p[2]/10));if(!group)return
  for(const q of group){
   if(q===lastTree||abs(p[0]-q.x)>q.r)continue
   const r=hypot(p[0]-q.x,p[2]-q.d);const trunk=q.trunk?q.trunk+R:.27;if(r>q.r&&r>trunk)continue
   const a=p[1]-h.height(q.x,q.d)
   if(r>max(trunk,q.r*clamp((q.h-a)/(.78*q.h)))||(a<q.h*.2&&r>trunk)||a>q.h)continue
   const nx=(p[0]-q.x)/(r||1),nd=(p[2]-q.d)/(r||1),along=min(0,v[0]*nx+v[2]*nd)
   v[0]=(v[0]-1.4*along*nx)*.39;v[2]=(v[2]-1.4*along*nd)*.39;v[1]=min(0,v[1]*.38)
   w[0]*=.4;w[1]*=.4;w[2]*=.4;lastTree=q;knock=t+.12;hits++;return
  }
 }
 // The flagstick, for a ball in the air.
 function stick(q){
  if(pin||abs(p[0]-h.pin.x)>1||abs(p[2]-h.pin.d)>1||p[1]>h.height(h.pin.x,h.pin.d)+PIN.top)return
  const dx=p[0]-q[0],dd=p[2]-q[2],L=hypot(dx,dd);if(L<1e-6)return
  const ax=h.pin.x-q[0],ad=h.pin.d-q[2],s=(ax*dx+ad*dd)/L,reach=PIN.r+R;if(s<0||s>L+reach)return
  const off=(ax*dd-ad*dx)/L;if(abs(off)>=reach)return
  const back=sqrt(reach*reach-off*off);if(s-back>L)return
  p[0]=q[0]+dx/L*(s-back);p[2]=q[2]+dd/L*(s-back)
  const nx=(p[0]-h.pin.x)/reach,nd=(p[2]-h.pin.d)/reach,into=v[0]*nx+v[2]*nd;if(into>=0)return
  v[0]-=(1+PIN.e)*into*nx;v[2]-=(1+PIN.e)*into*nd;for(let i=0;i<3;i++)w[i]*=.5;pin++
 }
 // True when the ball has landed. Drag and lift act on every hop.
 function fly(limit){
  for(let j=0;j<limit;j++){
   const q=[...p],g0=h.height(q[0],q[2]);flightStep(b,t,DT,world,g0);t+=DT;steps++;trees();if(!nocup&&env.flag!==false)stick(q)
   const g=h.height(p[0],p[2])
   if(p[1]<=g){
    const f=clamp((q[1]-g0)/(q[1]-g0+g-p[1]||1));t-=DT*(1-f)
    p[0]=q[0]+(p[0]-q[0])*f;p[2]=q[2]+(p[2]-q[2])*f;p[1]=h.height(p[0],p[2]);return true
   }
   if(steps%8===0){record();if(j%24===0){const l=h.lie(p[0],p[2]);if(l!=='water'&&l!=='ob')drop={x:p[0],d:p[2]}}}
  }
  return true
 }
 if(!putt){
  fly(4800);down=t;carry=hypot(p[0]-ball.x,p[2]-ball.d);land=atan2(-v[1],hypot(v[0],v[2]))/rad
  contact();record()
  // Bounce until the ball no longer leaves the turf.
  for(;bounces<40&&!penalty;bounces++){
   const [gx,gd]=slopeAt(),n=normal(gx,gd),r=bounce(v,w,n,surface(surf,env))
   for(let i=0;i<3;i++){v[i]=r.v[i];w[i]=r.w[i]}
   const off=dot(v,n);if(off<.25){for(let i=0;i<3;i++)v[i]-=off*n[i];break}
   p[1]+=1e-4;fly(1200);if(!contact()){record();break}
   record()
   if(!nocup&&surf==='green'&&hypot(p[0]-h.pin.x,p[2]-h.pin.d)<CUP&&hypot(v[0],v[2])<CAPTURE){holed=true;break}
  }
 }
 let cupInfo
 function cup(px,pd){
  if(nocup||surf!=='green')return false
  if(near&&hypot(p[0]-h.pin.x,p[2]-h.pin.d)>.09)near=false
  if(near||abs(px-h.pin.x)>.19||abs(pd-h.pin.d)>.19)return false
  const q=resolveCup(h,px,pd,p[0],p[2],v[0],v[2],t-DT,t,env.flag!==false)
  if(!q)return false
  near=true;cupInfo={entrySpeed:q.entrySpeed,offset:q.offset,kind:q.kind}
  if(q.hit)pin++
  if(q.kind==='lip')lips++
  for(const point of q.pts)if(point.t>path.at(-1).t)path.push(point)
  const end=path.at(-1);t=end.t;p[0]=end.x;p[1]=end.y;p[2]=end.d
  v[0]=q.vx;v[2]=q.vd;const spin=rollingSpin(v);w[0]=spin[0];w[2]=spin[2]
  return holed=q.holed
 }
 if(!penalty&&!holed){
  if(putt)contact()
  let s=surface(surf,env),was=surf
  for(let j=0;j<14400;j++){
   const [gx,gd]=slopeAt(),px=p[0],pd=p[2]
   if(!groundStep(b,gx,gd,surf==='sand'?face(s,gx,gd):s,DT))break
   p[0]+=v[0]*DT;p[2]+=v[2]*DT;t+=DT;p[1]=h.height(p[0],p[2]);trees()
   if(!contact())break
   if(surf!==was){s=surface(surf,env);was=surf}
   if(cup(px,pd))break
   if((j%8===7||hypot(p[0]-h.pin.x,p[2]-h.pin.d)<.2)&&t>path.at(-1).t)record(surf==='green')
  }
 }
 if(holed){
  if(!cupInfo){
   const y=h.height(h.pin.x,h.pin.d)
   for(let j=1;j<=12;j++)path.push({x:h.pin.x-.03,d:h.pin.d,y:y-.108*(j/12)**2,t:t+.15*j/12,cup:'drop',roll:true})
   t=path.at(-1).t
  }
  p[0]=h.pin.x;p[2]=h.pin.d
 }
 if(path.length<2)t+=DT
 if(!holed&&t>path.at(-1).t)record(surf==='green')
 const end={x:p[0],d:p[2]}
 return {velocity:shotData.speed,path,end:penalty?drop:end,penalty,holed,carry,total:hypot(p[0]-ball.x,p[2]-ball.d),apex,launch:shotData.launch,
  spinRate:shotData.spin,spinAxis:shotData.tilt,direction:shotData.dir,flightTime:down,clubSpeed:shotData.clubSpeed,land,lips,bounces,hits,pinHits:pin,lieQuality:lie,cupInfo}
}
// The assumed shot: clean lie, still air, flat ground, no variation. Shown to the player; never the real result.
export function assumedShot(shot,env={}){
 const flat={wind:{x:0,d:0},height:()=>0,lie:()=>shot.club===13?'green':'tee',trees:[],pin:{x:1e6,d:1e6}}
 return simulateReal(flat,{x:0,d:0},{...shot,timing:0,mean:true,nocup:true,seed:1},{...env,gust:0,wet:false})
}
