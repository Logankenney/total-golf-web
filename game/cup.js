// Swept contact with the mouth of a golf cup. Metres and seconds.
// y in the returned track is the bottom of the ball relative to the putting surface.
const {min,max,sqrt,hypot,sin,cos,abs}=Math
export const CUP=.054,RADIUS=.02135,CAPTURE=1.63,DEPTH=.108
export const PIN={r:.00635,top:2.4,e:.45}
export const captureSpeed=offset=>CAPTURE*max(0,1-(offset/CUP)**2)
export function pinHit(speed,offset){
 const s=abs(offset)/(PIN.r+RADIUS);if(s>=1)return null
 const into=speed*sqrt(1-s*s),along=speed*s
 return {speed:hypot(into*PIN.e,along),into,along}
}
// No random magnetism. Resolve the first crossing, even when a step spans the whole opening.
export function resolveCup(h,px,pd,x,d,vx,vd,t0,t,flag=true,arcade=false){
 const rx=px-h.pin.x,rd=pd-h.pin.d,L=hypot(x-px,d-pd),speed=hypot(vx,vd)
 if(L<1e-10||speed<1e-9||hypot(rx,rd)>CUP+L+1e-7)return null
 const fx=(x-px)/L,fd=(d-pd)/L,along=rx*fx+rd*fd,side=rx*fd-rd*fx,off=abs(side),sign=Math.sign(side)||1
 if(off>=CUP||along>=0)return null
 const chord=sqrt(CUP*CUP-off*off),entry=max(0,-chord-along)
 if(entry>L+1e-9)return null
 const start=along+entry,touch=t0+(t-t0)*min(1,entry/L)
 const pts=[]
 function add(f,r,y,dt,kind){
  const X=h.pin.x+fx*f+fd*r,D=h.pin.d+fd*f-fx*r
  pts.push({x:X,d:D,y:h.height(X,D)+y,t:touch+dt,roll:true,cup:kind})
 }
 const hit=flag?pinHit(speed,off):null
 const limit=captureSpeed(off)*(arcade?1.18:1)
 const drops=speed<=limit||!!(hit&&hit.speed<CAPTURE)
 const kind=drops?'drop':hit?'stick':'lip'
 add(start,side,0,0,kind)
 let outF=0,outR=0
 if(drops){
  // The inside of the liner leaves a narrow gap beside the pin. Fall into that gap.
  const clearance=flag?.030:.004,angle=Math.asin(Math.min(1,off/CUP))
  const pull=min(.16,max(.014,(CUP-clearance)/max(speed,.18)))
  for(let j=1;j<=6;j++){
   const u=j/6,a=angle+u*(off/CUP)*.35,r0=hypot(start,side),r=r0+(clearance-r0)*u
   add(-cos(a)*r,sign*sin(a)*r,-.004*u*u,pull*u,kind)
  }
  const fall=sqrt(2*(DEPTH-.004)/9.81)
  for(let j=1;j<=14;j++){
   const u=j/14,a=angle+.35*(off/CUP)+u*.52
   add(-clearance*cos(a),sign*clearance*sin(a),-.004-(DEPTH-.004)*u*u,pull+u*fall,kind)
  }
  const last=pts.at(-1)
  for(let j=1;j<=7;j++)pts.push({...last,t:last.t+j*.013,y:last.y+.008*sin(Math.PI*j/7)})
 }else if(hit){
  // Project velocity on the stick normal. The transverse component points away from the stick.
  const s=off/(PIN.r+RADIUS),m=sqrt(1-s*s)
  outF=hit.along*s-hit.into*PIN.e*m
  outR=sign*(hit.along*m+hit.into*PIN.e*s)
  const z=-m*(PIN.r+RADIUS),dt=max(.0005,(z-start)/speed)
  add(z,side,-.002,dt,kind)
  const a=outF/hit.speed,b=outR/hit.speed,proj=z*a+side*b
  const step=-proj+sqrt(max(0,proj*proj+CUP*CUP-z*z-side*side))
  add(z+step*a,side+step*b,.001,dt+step/hit.speed,kind)
 }else{
  // A glancing putt rides the lip. Firmer hits cut across the opening and skip the far rim.
  const over=min(1,max(0,(speed-limit)/1.8)),wrap=(1-over)*min(1,off/.036)
  const alpha=Math.acos(off/CUP),turn=min(1.3,alpha+.53*wrap)
  const elapsed=max(.004,(2*chord*(1-wrap)+CUP*(alpha+turn)*wrap)/max(.18,speed))
  for(let j=1;j<=12;j++){
   const u=j/12,a=-alpha+u*(alpha+turn)
   const forward=start+(chord-start)*u
   add(forward*(1-wrap)+CUP*sin(a)*wrap,side*(1-wrap)+sign*CUP*cos(a)*wrap,
    -sin(Math.PI*u)*min(.011,.5*9.81*elapsed*elapsed*.25)*(chord/CUP),elapsed*u,kind)
  }
  const deflect=wrap*turn,exit=speed*(.57+.36*over)
  outF=exit*cos(deflect);outR=-sign*exit*sin(deflect)
 }
 return {pts,kind,hit:!!hit,holed:drops,vx:fx*outF+fd*outR,vd:fd*outF-fx*outR,entrySpeed:speed,offset:side}
}
