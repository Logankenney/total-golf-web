// Time mapping only. Neither the simulator nor scorekeeping receives the display clock.
export function playback(shot,mode='long',replay=false){
 const {path,club}=shot,putt=club===13
 const air=putt?0:shot.flightTime||0
 let clock=0,roll=0
 const arcLength=[0],at=[0],first=path.findIndex(s=>s.cup)
 for(let i=1;i<path.length;i++){
  const p=path[i],prev=path[i-1],dt=Math.max(0,p.t-prev.t)
  const flying=Math.max(0,Math.min(air,p.t)-prev.t)
  const nearCup=first>=0&&p.t>=path[first].t-.22&&prev.t<path[first].t+.25
  const scale=mode==='quick'?1:mode==='slow'?2:1.5
  const ground=nearCup&&mode!=='quick'?2.4:putt?1:Math.max(.48,Math.min(1,3/Math.max(.1,path.at(-1).t-air)))
  clock+=replay?dt:(flying*scale+(dt-flying)*ground)
  at.push(clock)
  if(prev.t>=air)roll+=Math.hypot(p.x-prev.x,p.d-prev.d,p.y-prev.y)
  arcLength.push(roll)
 }
 const landIndex=putt?0:path.findIndex(p=>p.t>=air-1e-6)
 return {at,arcLength,land:at[landIndex<0?at.length-1:landIndex],cupAt:first<0?null:at[first]}
}
