// Draws the shot gauge. It shows the assumed shot only: power, risk and the push of the slope under the ball.
// It never shows wind or the result.
import {stray,shapeName} from './swing.js'
const C={ink:'#0a1f1a',rim:'#fffdf3',gold:['#ffb52e','#ffd86b'],hot:['#ff5a36','#ff8a3d'],putt:['#2f9bff','#6fd0ff'],risk:'229,52,48',green:'#7fd06a',mark:'#ffe08a'}
const WAVE=36 // px of wing at full stray
export function drawGauge(canvas,G,q={}){
 const dpr=Math.min(2,window.devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!G)return
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
 const flip=q.left?-1:1,yb=h-58,yt=26,half=h<430?7:9,cx=w/2-flip*w*.1
 const lean=Math.max(-34,Math.min(34,G.push*8)),X=g=>cx+lean*(.3*g*g+.7*g*g*g),Y=g=>yb-(yb-yt)*g
 const N=40,band=(a,b,l,r)=>{c.beginPath();for(let i=0;i<=N;i++){const g=a+(b-a)*i/N;c.lineTo(X(g)-l(g),Y(g))}for(let i=N;i>=0;i--){const g=a+(b-a)*i/N;c.lineTo(X(g)+r(g),Y(g))}c.closePath()}
 const full=()=>half,fill=(a,b,style)=>{if(b<=a)return;band(a,b,full,full);c.fillStyle=style;c.fill()}
 const shade=([a,b])=>{const s=c.createLinearGradient(cx-half,0,cx+half,0);s.addColorStop(0,a);s.addColorStop(.42,b);s.addColorStop(1,a);return s}
 const font=(n,b=700)=>c.font=b+' '+n+'px "Segoe UI",Arial,sans-serif'
 const text=(s,x,y,col,size=12,align=flip>0?'left':'right')=>{font(size);c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';c.lineWidth=4;c.strokeStyle='#06201add';c.strokeText(s,x,y);c.fillStyle=col;c.fillText(s,x,y)}
 // risk wings: their width is the possible stray at that power
 const z=G.zone
 if(z.amp>0&&z.clean<1){
  const wing=g=>half+stray(z,g)*WAVE+(g>z.clean?1.5:0),s=c.createLinearGradient(0,Y(z.clean),0,Y(1));s.addColorStop(0,`rgba(${C.risk},.35)`);s.addColorStop(1,`rgba(${C.risk},.92)`)
  band(z.clean,1,wing,wing);c.fillStyle=s;c.fill();c.strokeStyle='#ffffff99';c.lineWidth=1;c.stroke()
 }
 // tube
 c.save();c.shadowColor='#0007';c.shadowBlur=10;c.shadowOffsetY=3;band(0,1,g=>half+2,g=>half+2);c.fillStyle=C.rim;c.fill();c.restore()
 fill(0,1,C.ink)
 // where the green sits along the aim line
 for(const [a,b] of G.green){const rows=Math.max(1,Math.round((Y(a)-Y(b))/7));for(let i=0;i<rows;i++){const g0=a+(b-a)*i/rows,g1=a+(b-a)*(i+1)/rows;band(g0,g1,i%2?full:()=>0,i%2?()=>0:full);c.fillStyle='#4d9c50';c.fill();band(g0,g1,i%2?()=>0:full,i%2?full:()=>0);c.fillStyle='#2e7040';c.fill()}}
 const on=q.stage==='fill'||q.stage==='drive'||q.stage==='flight',g=on?q.g:0
 fill(0,g,shade(G.putt?C.putt:q.stage==='fill'?g>z.clean?C.hot:C.gold:C.hot))
 if(q.stage==='drive'&&q.pulse>0){ // the strike running up the bar
  const a=Math.max(0,q.pulse-.12),s=c.createLinearGradient(0,Y(a),0,Y(q.pulse));s.addColorStop(0,'#fff0');s.addColorStop(1,'#fff');fill(a,q.pulse,s)
 }
 if(z.clean<1&&z.amp>0){c.strokeStyle='#ff6a5e';c.lineWidth=2;c.beginPath();c.moveTo(X(z.clean)-half,Y(z.clean));c.lineTo(X(z.clean)+half,Y(z.clean));c.stroke()}
 // distances
 for(const t of G.ticks){const x=X(t.g)+flip*(half+3),long=t.g===.5||t.g===1,wing=stray(z,t.g)*WAVE;c.strokeStyle='#fff';c.lineWidth=long?2:1.2;c.beginPath();c.moveTo(X(t.g)-half,Y(t.g));c.lineTo(X(t.g)+half,Y(t.g));c.globalAlpha=.55;c.stroke();c.globalAlpha=1;text(t.label,x+flip*(5+wing),Y(t.g),'#fff',long?13:11)}
 // the shot in mind
 if(G.target>0&&G.target<=1.001){const x=X(G.target)-flip*(half+4+stray(z,G.target)*WAVE),y=Y(G.target);c.beginPath();c.moveTo(x,y);c.lineTo(x-flip*12,y-7);c.lineTo(x-flip*12,y+7);c.closePath();c.fillStyle=C.mark;c.strokeStyle='#0a1f1a';c.lineWidth=2;c.stroke();c.fill()}
 // pin
 if(G.pin<=1){const x=X(G.pin),y=Y(G.pin);c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(x,y+3);c.lineTo(x,y-14);c.stroke();c.fillStyle='#ff4138';c.beginPath();c.moveTo(x,y-14);c.lineTo(x+flip*12,y-10);c.lineTo(x,y-5);c.fill()}
 if(on){ // marker
  const y=Y(g),x=X(g);c.fillStyle='#fff';c.strokeStyle='#0a1f1a';c.lineWidth=2;c.beginPath();c.roundRect(x-half-4,y-3,2*half+8,6,3);c.stroke();c.fill()
  if(q.stray>=1)text('± '+Math.round(q.stray)+' yd',X(g)-flip*(half+22+stray(z,g)*WAVE),y,'#ff9d8f',13,flip>0?'right':'left')
 }
 // Shape pad: where the shot is being bent, and how long is left to do it
 if(q.stage==='drive'&&!G.putt){
  const x=cx,y=h-24,r=19;c.fillStyle='#0a1f1ae6';c.beginPath();c.arc(x,y,r,0,7);c.fill();c.lineWidth=3;c.strokeStyle='#ffffff55';c.stroke()
  c.strokeStyle=C.mark;c.beginPath();c.arc(x,y,r,-Math.PI/2,-Math.PI/2+2*Math.PI*q.share);c.stroke()
  c.fillStyle='#fff';c.beginPath();c.arc(x+q.shape*11,y-q.height*11,5,0,7);c.fill()
  const s=[q.height>.2?'High':q.height<-.2?'Low':'',shapeName(q.shape,q.left?-1:1)].filter(Boolean).join(' ')||'Shape';text(s,x+flip*26,y,'#ffe08a',13)
 }else if(Math.abs(G.push)>=.4)text((G.push>0?'→ ':'← ')+(G.putt?'Breaks ':'Pushes ')+(G.push>0?'Right':'Left'),cx,h-34,'#ffe08a',12,'center')
}
