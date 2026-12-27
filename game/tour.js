import * as T from './three.module.js'
import {GLTFLoader} from './GLTFLoader.js'
import {clubs,reachAt,powerFor,distance,simulate} from './links.js'

export const ladder=[60,105,135,165,200]
export const rush=[2,101,8,109,10,117]
export const scoreStable=(n,par)=>Math.max(0,2+par-n)
export const points=(yd)=>yd<=3?100:yd<=7?75:yd<=12?50:yd<=20?25:0
export const total=rows=>rows.reduce((s,c)=>s+(c.pts||0),0)
export const marker=i=>({x:0,d:ladder[i]*.9144})
export function pickShot(h,b,dest,putt=false){
 const aim=Math.atan2(dest.x-b.x,dest.d-b.d),goal=distance(dest,b)
 let club=putt?13:12
 while(club>0&&!putt&&reachAt(club,1)<goal/.955)club--
 return {aim,club,power:powerFor(club,Math.min(goal,reachAt(club,1)))}
}
export function preset(key,hand,club){
 if(club===13)return {shape:0,height:0}
 return {shape:hand*({draw:-.58,fade:.58}[key]||0),height:({punch:-.85,loft:.78}[key]||0)}
}
export function plan(h,b,setup,shape){
 return simulate(h,b,{...setup,...shape,mean:true,timing:0,seed:42,kind:'standard'})
}
const loader=new GLTFLoader()
const get=name=>loader.loadAsync('kit/'+name+'.glb').then(o=>o.scene)
export function makeKit(scene){
 const kit=new T.Group(),rings=new T.Group()
 scene.add(kit,rings)
 let current
 const loaded=Promise.all([get('TourBag'),get('Compass')]).then(([bag,token])=>{
  for(const [asset,x,d,s,yaw] of [[bag,-2.55,-.4,1.13,.60],[token,1.77,.06,1,0],[token.clone(),-1.77,.06,1,0]]){
   asset.position.set(x,0,-d);asset.rotation.y=yaw;asset.scale.setScalar(s)
   asset.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
   kit.add(asset)
  }
  const patch=new T.Mesh(new T.CircleGeometry(.245,32),new T.MeshBasicMaterial({color:0x142519,transparent:true,opacity:.32,depthWrite:false}))
  patch.rotation.x=-Math.PI/2;patch.position.set(0,.012,0);patch.scale.set(1,1.3,1)
  bag.add(patch)
  if(current)place(current)
  document.getElementById('view').dataset.kit='loaded'
 }).catch(e=>console.warn('Tee equipment unavailable',e))
 function place(h){
  current=h
  for(const obj of kit.children)obj.position.y=h.height(obj.position.x,-obj.position.z)
 }
 const radii=[0,3,7,12,20]
 for(let j=0;j<4;j++){
  const geometry=new T.RingGeometry(radii[j]*.9144,radii[j+1]*.9144,96,10)
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:[0xffb439,0xfbf3cf,0x09b4ad,0x154463][j],side:T.DoubleSide,transparent:true,opacity:.84,depthWrite:false,toneMapped:false}))
  mesh.rotation.x=-Math.PI/2;rings.add(mesh)
 }
 const stick=new T.Mesh(new T.CylinderGeometry(.075,.075,4,10),new T.MeshBasicMaterial({color:0xffc350}))
 rings.add(stick)
 function update(h,r){
  place(h);kit.visible=h.i!==19;rings.visible=r?.m==='ladder'
  if(!rings.visible)return
  const {d}=marker(r.idx);rings.position.z=-d;stick.position.y=h.height(0,d)+2
  for(const {geometry:g} of rings.children.slice(0,4)){
   const pos=g.attributes.position
   for(let i=0;i<pos.count;i++)pos.setZ(i,h.height(pos.getX(i),d+pos.getY(i))+.058)
   pos.needsUpdate=true;g.computeBoundingSphere()
  }
 }
 return {update,loaded,kit,rings}
}
export function record(q,from,h,r,form){
 const hit=q.holed?q.end:q.path.at(-1),dx=hit.x-from.x,dd=hit.d-from.d
 // Side is measured from the target line. A shaped shot starts off that line on purpose.
 const line=q.target??q.aim
 return {hole:h.name,mode:r.m,player:r.player+1,club:clubs[q.club].name,form,carry:Math.round(q.carry/.9144),total:Math.round(q.total/.9144),mph:Math.round(q.velocity*2.237),apex:Math.round(q.apex*3.281),side:+((dx*Math.cos(line)-dd*Math.sin(line))/.9144).toFixed(1),lie:q.penalty?'Penalty':q.holed?'Cup':h.lie(hit.x,hit.d),quality:q.quality,
  airSeconds:+(q.flightTime||0).toFixed(2),flagstick:q.pinIn===false?'out':'in',
  cup:q.cupInfo?.kind||(q.holed?'drop':''),entryMph:q.cupInfo?+(q.cupInfo.entrySpeed*2.237).toFixed(2):'',
  offsetIn:q.cupInfo?+(q.cupInfo.offset*39.37).toFixed(2):'',
  remainingFt:+(Math.hypot(q.end.x-h.pin.x,q.end.d-h.pin.d)*3.28084).toFixed(2)}
}
export function journal(rows){
 if(!rows.length)return '<p>Take a shot to start tracking your clubs, carry and misses.</p>'
 const shots=[...rows].reverse(),last=shots[0],same=shots.filter(x=>x.club===last.club)
 const avg=k=>Math.round(same.reduce((v,x)=>v+x[k],0)/same.length)
 const spread=Math.max(5,...same.map(s=>Math.abs(s.side)))
 const far=Math.max(1,...same.map(s=>s.total))
 const dots=same.slice().reverse().map((s,i)=>'<circle cx="'+(230+198*s.side/spread)+'" cy="'+(144-126*s.total/far)+'" r="'+(i===same.length-1?6:3.6)+'" fill="'+(i===same.length-1?'#fbd17d':'#85d6c6')+'"/>').join('')
 const entry=last.entryMph!==''&&last.entryMph!=null?
  '<p><b>'+({drop:'Holed',lip:'Lip out',stick:'Flagstick'}[last.cup]||'Rim contact')+'</b> &nbsp; '+Number(last.entryMph)+' mph at the rim &nbsp; · &nbsp; '+Math.abs(last.offsetIn)+' in '+(last.offsetIn===0?'on center':last.offsetIn<0?'left':'right')+' &nbsp; · &nbsp; Pin '+(last.flagstick==='in'?'in':'out')+'</p>':
  last.airSeconds?'<p><b>'+Number(last.airSeconds)+' s</b> in flight &nbsp; · &nbsp; '+Number(last.apex)+' ft apex &nbsp; · &nbsp; '+Number(last.mph)+' mph off the club</p>':''
 return entry+'<small>'+last.club+' &nbsp; / &nbsp; '+same.length+' shots &nbsp; / &nbsp; '+avg('carry')+' yd avg carry</small><svg viewBox="0 0 460 162" role="img" aria-label="Total distance and deviation from aim" style="background:#08211f;width:100%;margin-top:10px;border-radius:10px"><path stroke="#ffffff30" fill="none" d="M0 18H460M0 81H460M0 144H460M230 0V144" stroke-dasharray="4 4"/>'+dots+'<g fill="#cfdfce" font-size="11"><text x="6" y="12">'+far+' yd</text><text x="5" y="157">'+spread+' L</text><text x="230" y="157" text-anchor="middle">Aim line</text><text x="455" y="157" text-anchor="end">'+spread+' R</text></g></svg><p>Gold marks your last shot. Left and right are yards from your intended line.</p><table><tr><th>Club</th><th>Carry</th><th>Total</th><th>Miss</th><th>Finish</th></tr>'+shots.slice(0,20).map(s=>'<tr><td>'+s.club+'</td><td>'+s.carry+'</td><td>'+s.total+'</td><td>'+Math.abs(s.side)+(s.side<0?' L':s.side>0?' R':'')+'</td><td>'+s.lie+'</td></tr>').join('')+'</table>'
}
export function exportCSV(rows,copy){
 if(!rows.length)return
 const safe=v=>'"'+String(v).replace(/^[=+@-]/,c=>typeof v==='number'?c:"'"+c).replaceAll('"','""')+'"'
 const keys=[...new Set(rows.flatMap(row=>Object.keys(row)))]
 const data=[keys,...rows.map(row=>keys.map(k=>row[k]??''))].map(row=>row.map(safe).join(',')).join('\r\n')
 if(copy)return copy(data)
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/csv'}));a.download='Total-Golf-shots.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
