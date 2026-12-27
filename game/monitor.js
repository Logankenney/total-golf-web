// Launch monitor numbers for the last shot, as a table. Range shots only; other modes keep the short card.
const YD=.9144,MPH=.44704,row=(k,v)=>'<tr><td>'+k+'</td><td>'+v+'</td></tr>',side=(n,l,r,unit='°',digits=1)=>Math.abs(n)<.05?'0'+unit:Math.abs(n).toFixed(digits)+unit+' '+(n>0?r:l)
export function readout(q){
 const yd=m=>(m/YD).toFixed(0)+' yd'
 return '<table>'+[['Ball Speed',(q.velocity/MPH).toFixed(1)+' mph'],
  q.clubSpeed&&['Club Speed',(q.clubSpeed/MPH).toFixed(1)+' mph'],
  ['Launch',q.launch.toFixed(1)+'°'],
  q.direction!==undefined&&['Direction',side(q.direction,'L','R')],
  q.spinRate&&['Spin',Math.round(q.spinRate).toLocaleString()+' rpm'],
  q.spinAxis!==undefined&&['Spin Axis',side(q.spinAxis,'L','R')],
  ['Apex',(q.apex*3.281).toFixed(0)+' ft'],['Carry',yd(q.carry)],['Total',yd(q.total)],
  q.land&&['Land Angle',q.land.toFixed(1)+'°'],q.flightTime&&['Hang Time',q.flightTime.toFixed(1)+' s']].filter(Boolean).map(r=>row(...r)).join('')+'</table>'
}
