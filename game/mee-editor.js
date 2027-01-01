// The Mee editor: pick one of the five, change its parts, see it from every side. It has its own small 3D view and gives it back when closed.
import * as T from './three.module.js'
import {golfer} from './golfer.js'
import {MEES,PARTS,KEYS,EDITOR,pack,unpack,stock,changed} from './mees.js'
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e}
const hex=c=>'#'+c.toString(16).padStart(6,'0')
const GROUPS=[...new Set(KEYS.filter(k=>EDITOR.parts.includes(k)).map(k=>PARTS[k].group))]
let faces=null // pictures of the five for the line-up, drawn once
export function meeLab(dialog,{codes,names,colors,first=0,hand=1,still=false,save}){
 if(!EDITOR.on||dialog.open)return
 const now=codes.map(c=>unpack(c));let seat=first,group=GROUPS[0],turn=.5,spin=0,held=null,swing=-1,raf=0
 const canvas=el('canvas',{className:'meeView',tabIndex:0});canvas.setAttribute('role','img')
 let gl;try{gl=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}catch{gl=null}
 const g=golfer(),scene=new T.Scene(),cam=new T.PerspectiveCamera(27,1,.1,30);scene.add(g.root);g.live(false);g.wink(!still)
 const at=new T.Vector3(),eye=new T.Vector3()
 // Pose and frame: feet at the middle of the view, turned by the player. close: a portrait of the head.
 function draw(a=0,lag=0,angle=turn,close=0){
  g.pose(a,lag,close?13:8);g.place(at.set(.5,0,0),0,hand)
  if(close){g.eye(eye);cam.position.set(eye.x+hand*Math.cos(angle)*1.25,eye.y-.1,Math.sin(angle)*1.25);cam.lookAt(eye.x,eye.y+.02,0)}
  else{cam.position.set(hand*Math.cos(angle)*6.2,1.75,Math.sin(angle)*6.2);cam.lookAt(0,.98,0)}
  gl.render(scene,cam)
 }
 function size(w,h,ratio){gl.setPixelRatio(ratio);gl.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
 if(gl&&!faces){
  size(150,150,1);g.mark(null);g.wink(false);faces=MEES.map(m=>{g.dress(m.look);draw(0,0,.42,1);return canvas.toDataURL()});g.wink(!still)
 }
 const line=el('div',{className:'meeLine'}),tabs=el('div',{className:'meeTabs'}),parts=el('div',{className:'meeParts'}),who=el('div',{className:'meeWho'}),title=el('h2'),about=el('p')
 line.setAttribute('role','group');line.setAttribute('aria-label','The five Mees');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','What to change')
 const press=(b,on)=>(b.setAttribute('aria-pressed',on),b)
 const mine=()=>now[seat],code=()=>pack(mine().base,mine().look)
 function dress(){g.dress(mine().look);g.mark(names?colors[seat]:null);const m=MEES[mine().base],own=!changed(code());title.textContent=m.name;about.textContent=own?m.line:'Your version of '+m.name;canvas.setAttribute('aria-label',m.name+(own?'':', changed by you'));undo.disabled=own;wake()}
 function build(){
  who.hidden=!names;if(names)who.replaceChildren(...names.map((n,k)=>{const b=press(el('button',{onclick(){seat=k;build();who.children[k].focus()}},el('i'),n),k===seat);b.firstChild.style.background=colors[k];return b}))
  line.replaceChildren(...MEES.map((m,k)=>{const b=press(el('button',{onclick(){now[seat]={base:k,look:{...m.look}};build();line.children[k].focus()}}),k===mine().base);if(faces)b.append(el('img',{src:faces[k],alt:''}));b.append(m.name);return b}))
  tabs.replaceChildren(...GROUPS.map((n,k)=>press(el('button',{textContent:n,onclick(){group=n;build();tabs.children[k].focus()}}),n===group)))
  parts.replaceChildren(...KEYS.filter(k=>EDITOR.parts.includes(k)&&PARTS[k].group===group).map(k=>{
   const p=PARTS[k],say=el('output',{textContent:p.list[mine().look[k]][0]}),set=el('div',{className:p.tones?'swatches':'chips'});set.setAttribute('role','group');set.setAttribute('aria-label',p.label)
   set.append(...p.list.map(([n,c],i)=>{const b=press(el('button',{onclick(){mine().look[k]=i;for(const [j,o] of [...set.children].entries())press(o,j===i);say.textContent=n;dress()}}),i===mine().look[k]);if(p.tones){b.style.setProperty('--tone',hex(c));b.title=n;b.setAttribute('aria-label',n)}else b.textContent=n;return b}))
   return el('section',{},el('header',{},p.label,p.tones?say:''),set)}))
  dress()
 }
 const undo=el('button',{textContent:'Undo Changes',onclick(){now[seat]=unpack(stock(mine().base));build();tabs.firstChild?.focus()}})
 const mix=el('button',{textContent:'Surprise Me',onclick(){for(const k of EDITOR.parts)mine().look[k]=Math.floor(Math.random()*PARTS[k].list.length);build()}})
 const hit=el('button',{className:'meeSwing',textContent:'Take A Swing',onclick(){swing=performance.now();wake()}})
 dialog.replaceChildren(el('div',{className:'meeStage'},canvas,el('div',{className:'meeName'},title,about),hit),
  el('div',{className:'meeDesk'},who,line,tabs,parts,el('footer',{},el('button',{className:'gold',textContent:'Save',onclick(){save(now.map(m=>pack(m.base,m.look)));dialog.close()}}),undo,mix,el('button',{textContent:'Cancel',onclick(){dialog.close()}}))))
 // The swing shown here is the same one the game uses: back, through, and a held finish.
 const ease=n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n)}
 function frame(t){
  raf=0;if(!dialog.open||!gl)return
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,2),id=[w,h,ratio].join();if(w&&h&&frame.id!==id){frame.id=id;size(w,h,ratio)}
  let a=still?0:.012*Math.sin(t*.0021),lag=0
  if(swing>=0){const s=(t-swing)/1000;if(still)a=s<1.6?2.35:0;else if(s<.9)a=-2.2*ease(s/.9);else if(s<1.15){const u=(s-.9)/.25;a=-2.2*(1-u**2.1);lag=1-ease((u-.55)/.45)}else if(s<3)a=2.35*(1-Math.exp(-(s-1.15)/.15));else a=2.35*(1-ease((s-3)/.6));if(s>3.6)swing=-1}
  if(!held){turn+=spin;spin*=.92;if(Math.abs(spin)<.0004)spin=0}
  draw(a,lag);if(!still||swing>=0||held||spin)wake()
 }
 const wake=()=>{raf||=requestAnimationFrame(frame)}
 canvas.onpointerdown=e=>{held=e.clientX;spin=0;canvas.setPointerCapture(e.pointerId);wake()}
 canvas.onpointermove=e=>{if(held==null)return;spin=(e.clientX-held)*.011;turn+=spin;held=e.clientX;wake()}
 canvas.onpointerup=canvas.onpointercancel=()=>{held=null;if(still)spin=0;wake()}
 canvas.onkeydown=e=>{const d={ArrowLeft:-.2,ArrowRight:.2}[e.key];if(d){turn+=d;e.preventDefault();wake()}}
 const see=new ResizeObserver(wake);see.observe(canvas)
 dialog.onclose=()=>{cancelAnimationFrame(raf);see.disconnect();g.dispose();gl?.dispose();gl?.forceContextLoss();dialog.replaceChildren()}
 build();dialog.showModal();wake()
}
