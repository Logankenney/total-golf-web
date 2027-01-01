// The golfer is a Mee (mees.js): an original character with real-life proportions, about seven heads tall, built from simple shapes. One number drives the whole swing:
// 0 is address and impact, below 0 is the backswing, above 0 is the follow-through (radians in the swing plane).
import * as T from './three.module.js'
import {mergeGeometries} from './BufferGeometryUtils.js'
import {MEES,pickName,tone} from './mees.js'
// Working vectors come from a ring, so a frame makes no garbage.
const ring=Array.from({length:96},()=>new T.Vector3());let at=0;
const V=(x=0,y=0,z=0)=>ring[at=(at+1)%96].set(x,y,z),copy=v=>V().copy(v),UP=new T.Vector3(0,1,0),OUT=new T.Vector3(0,0,1),smooth=n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n)}
const PI=Math.PI,{sin,cos}=Math

// ---------- shapes: each is placed once and joined into one mesh per moving part ----------
const paint=new T.Color()
function put(g,color,{p=[0,0,0],r=[0,0,0],s=[1,1,1]}={}){
 g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p),new T.Quaternion().setFromEuler(new T.Euler(...r)),new T.Vector3(...s)))
 paint.set(color);const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)paint.toArray(a,i*3)
 g.setAttribute('tone',new T.BufferAttribute(a,3));g.deleteAttribute('uv');return g
}
const ball=(r,w=14,h=10)=>new T.SphereGeometry(r,w,h),tube=(a,b,h,n=16,open=false)=>new T.CylinderGeometry(a,b,h,n,1,open),pill=(r,l,n=8)=>new T.CapsuleGeometry(r,l,3,n),arc=(r,t,a)=>new T.TorusGeometry(r,t,5,10,a)
const join=list=>{const g=mergeGeometries(list);for(const o of list)o.dispose();return g}
const INK=0x1b2226,WHITE=0xffffff
// Real-life proportions. K: the whole golfer against the old small one. HEAD: head size. TOR and TW: torso length and width.
const K=1.25,HEAD=.47,TOR=1.2,TW=.95
const mix=(a,b,u)=>new T.Color(a).lerp(new T.Color(b),u).getHex()
// The head is an egg around its own centre. The face looks along +x.
const HX=.222,HY=.232,HZ=.24
// Lays a shape made facing +z onto the skin at a turn (left, right) and a tilt (up, down).
function onFace(g,color,turn,tilt,lift=0,s=[1,1,1],roll=0){
 const n=new T.Vector3(cos(tilt)*cos(turn)/HX,sin(tilt)/HY,cos(tilt)*sin(turn)/HZ).normalize(),p=new T.Vector3(cos(tilt)*cos(turn)*HX,sin(tilt)*HY,cos(tilt)*sin(turn)*HZ).addScaledVector(n,lift)
 g.applyMatrix4(new T.Matrix4().makeRotationZ(roll).scale(new T.Vector3(...s)))
 const side=new T.Vector3().crossVectors(UP,n).normalize(),up=new T.Vector3().crossVectors(n,side)
 g.applyMatrix4(new T.Matrix4().makeBasis(side,up,n).setPosition(p));return put(g,color)
}
// Hair and hats sit on the skull: k is how much larger than the head, cut how far down it reaches, back how far it leans off the face.
const shell=(color,k,cut,back=0,y=0)=>put(new T.SphereGeometry(1,20,10,0,2*PI,0,cut),color,{r:[0,0,back],s:[1,1,1]}).applyMatrix4(new T.Matrix4().makeScale(HX*k,HY*k,HZ*k).setPosition(0,y,0))
const spot=(turn,tilt,k=1)=>[cos(tilt)*cos(turn)*HX*k,sin(tilt)*HY*k,cos(tilt)*sin(turn)*HZ*k]
const peak=(color,x,y,s=[1,1,1],tip=.12)=>put(tube(.15,.15,.014,22),color,{p:[x,y,0],r:[0,0,-tip],s})

function hairParts(l,out){
 const c=tone(l,'hairTone'),style=pickName(l,'hair'),hat=pickName(l,'hat'),shut=['Ball Cap','Flat Cap','Boater','Beanie'].includes(hat),light=new T.Color(c).multiplyScalar(1.22).addScalar(.004).getHex()
 if(style==='Bald')return
 out.push(shell(c,1.05,style==='Bob'?1.75:1.62,.5))
 if(style==='Crop')for(const t of [-.5,-.17,.17,.5])!shut&&out.push(put(ball(.055,9,7),c,{p:spot(t,.78,1.02),s:[.8,.7,1.1]}))
 // A fan of feathers along the crown.
 if(style==='Crest'&&!shut){for(let i=0;i<7;i++){const a=.92+i*.33,big=1-.06*Math.abs(i-2);out.push(put(new T.ConeGeometry(.088*big,.27*big,10),i%2?light:c,{p:[cos(a)*HX*1.2,sin(a)*HY*1.2,0],r:[0,0,a-PI/2+.62],s:[1,1,.55]}))}for(const [t,k] of [[-.62,.8],[-.3,1],[.05,1.1],[.4,.95],[.7,.75]])out.push(put(new T.ConeGeometry(.045*k,.12*k,8),c,{p:spot(t,.62,1.03),r:[0,-t,-2.05]}))}
 if(style==='Curls')for(let i=0;i<34;i++){const u=(i+.5)/34,tilt=Math.asin(1-u*1.25),turn=i*2.39996,p=spot(turn,tilt,1.07);if(p[0]>.1&&p[1]<.13||shut&&p[1]>.03)continue;out.push(put(ball(.062+.008*(i%3),9,7),i%4?c:light,{p}))}
 if(style==='High Tail'){
  if(!shut)out.push(put(ball(.066,11,8),c,{p:[-.13,.21,0]}))
  out.push(put(tube(.04,.04,.03,12),tone(l,'trim'),{p:[-.185,.215,0],r:[0,0,1.15]}))
  for(let i=0;i<6;i++){const u=i/5;out.push(put(ball(.062*(1-.62*u*u),10,8),i%2?light:c,{p:[-.235-.1*sin(u*1.9),.21-.3*u*u-.02*u,0],s:[1,1.25,.95]}))}
 }
 if(style==='Flat Top'&&!shut)for(let i=0;i<31;i++){const d=.196*Math.sqrt((i+.5)/31),a=i*2.39996,x=cos(a)*d,z=sin(a)*d*1.06;out.push(put(pill(.038,.09+.012*(i%3),7),i%3?c:light,{p:[x-.02,.215-.05*(d/.196)**2+.02*(x>.08),z],r:[z*.7,0,-x*.7]}))}
 if(style==='Swept'){if(!shut)for(const [x,y,z,s] of [[.13,.17,-.05,1.1],[.06,.21,-.01,1.25],[-.03,.225,.03,1.2],[-.11,.19,.06,1]])out.push(put(ball(.07,11,8),c,{p:[x,y,z],r:[.5,0,-.2],s:[1.2*s,.6*s,1.25*s]}));for(const s of [-1,1])out.push(put(ball(.045,9,7),c,{p:[-.02,-.03,s*.232],s:[1.1,1.7,.5]}))}
 if(style==='Bob'){for(const s of [-1,1])for(const [x,y,k] of [[.02,-.07,1],[-.07,-.1,1.1],[-.15,-.11,1.1]])out.push(put(ball(.085*k,11,8),c,{p:[x,y,s*(.2+x*.35)],s:[.85,1.45,.6]}));out.push(put(ball(.15,13,9),c,{p:[-.13,-.1,0],s:[.7,1,1.15]}))}
 // Long and uneven, with a middle parting.
 if(style==='Shaggy'){for(let i=0;i<17;i++){const a=PI*.36+i/16*PI*1.28,s=.226+.012*(i%2);out.push(put(pill(.036,.17+.035*(i%3),7),i%3?c:light,{p:[cos(a)*s,-.07-.018*(i%3),sin(a)*s*1.04],r:[sin(a)*-.1,0,cos(a)*.1]}))}for(const s of [-1,1])for(const [t,u,l,k] of [[.2,.62,.085,.75],[.5,.5,.11,.5],[.8,.3,.13,.28]])out.push(onFace(pill(.027,l,7),t===.5?light:c,s*t,u,.012,[1,1,.6],s*k))}
 // Straight, over the shoulders and down the back.
 if(style==='Long'){for(let i=0;i<13;i++){const a=PI*.5+i/12*PI,s=.215,l=.27+.05*sin(i/12*PI);out.push(put(pill(.05,l,8),i%4===2?light:c,{p:[cos(a)*s-.012,-.03-l/2,sin(a)*s*1.06],r:[sin(a)*-.05,0,cos(a)*.12],s:[.8,1,1]}))}out.push(put(ball(.17,13,9),c,{p:[-.09,-.1,0],s:[.75,1.2,1.15]}))}
 // Short and tousled: tufts swept every which way, with a loose fringe.
 if(style==='Messy'){
  if(!shut)for(let i=0;i<26;i++){const u=(i+.5)/26,tilt=Math.asin(1-u*.72),turn=i*2.39996,p=spot(turn,tilt,1.05);if(p[0]>.13&&p[1]<.13)continue;out.push(put(ball(.052,8,6),i%3?c:light,{p,r:[.5*sin(i*1.7),turn,.5*cos(i*2.3)],s:[1.35,.55,.8]}))}
  for(const [t,l,k,u] of [[-.62,.05,.5,.56],[-.34,.062,.75,.53],[-.05,.055,.45,.56],[.24,.066,.8,.52],[.54,.05,.35,.56]])out.push(onFace(pill(.026,l,7),u<.54?light:c,t,u,.01,[1,1,.55],k))
  for(const s of [-1,1])for(const [x,y] of [[.035,.03],[-.05,.0],[-.12,-.03]])out.push(put(ball(.045,9,7),c,{p:[x,y,s*(.225+x*.25)],s:[.85,1.3,.5]}))
 }
 if(style==='Short Curls')for(let i=0;i<58;i++){const u=(i+.5)/58,tilt=Math.asin(1-u*1.02),turn=i*2.39996,p=spot(turn,tilt,1.06);if(p[0]>.08&&p[1]<.14||shut&&p[1]>.03)continue;out.push(put(ball(.036+.005*(i%3),8,6),i%3?c:light,{p}))}
 if(style==='Bun'){const [x,y]=shut?[-.27,-.02]:[-.17,.225];out.push(put(ball(.088,13,10),c,{p:[x,y,0],s:[1,.92,1]}),put(new T.TorusGeometry(.058,.013,6,16),tone(l,'trim'),{p:[x+(shut?.05:.035),y-(shut?0:.05),0],r:shut?[0,PI/2,0]:[PI/2,.6,0]}),put(ball(.03,8,6),light,{p:[x-.03,y+.055,.02]}))}
 if(style==='Locs')for(let i=0;i<13;i++){const a=PI*.42+i/12*PI*1.16,s=.24+.012*(i%2);out.push(put(pill(.03,.15+.03*(i%3),7),i%3?c:light,{p:[cos(a)*s,-.05-.02*(i%2),sin(a)*s*1.03],r:[sin(a)*-.14,0,cos(a)*.14]}))}
}
function hatParts(l,out){
 const c=tone(l,'hatTone'),t=tone(l,'trim'),kind=pickName(l,'hat'),dark=mix(c,0x000000,.22)
 if(kind==='Ball Cap'){out.push(shell(c,1.12,1.42,.1,.012),peak(dark,.2,.1,[1.05,1,1.15],.02),put(ball(.018,8,6),t,{p:[-.025,.272,0]}),put(ball(.036,12,8),t,{p:[.226,.125,0],s:[.35,1,1]}))}
 if(kind==='Flat Cap'){out.push(put(ball(.27,20,12),c,{p:[-.012,.15,0],r:[0,0,.06],s:[1.06,.44,1.02]}),put(tube(.235,.24,.05,22),dark,{p:[-.012,.108,0],r:[0,0,.1],s:[1,1,1.05]}),peak(dark,.165,.122,[.95,1.5,1.2],.12),put(ball(.02,8,6),t,{p:[-.018,.27,0],s:[1,.6,1]}))}
 if(kind==='Visor'){out.push(put(tube(.236,.243,.055,24,true),c,{p:[0,.1,0],r:[0,0,.16],s:[.99,1,1.05]}),put(tube(.238,.24,.014,24,true),t,{p:[0,.102,0],r:[0,0,.16],s:[.995,1,1.055]}),peak(c,.2,.128,[1,1,1.2],-.02))}
 if(kind==='Boater'){out.push(put(tube(.205,.215,.115,24),c,{p:[-.01,.185,0],s:[1,1,1.05]}),put(tube(.218,.219,.045,24),t,{p:[-.01,.15,0],s:[1,1,1.05]}),put(tube(.345,.345,.018,30),c,{p:[0,.122,0],r:[0,0,-.05]}),put(tube(.347,.347,.008,30),dark,{p:[0,.119,0],r:[0,0,-.05]}))}
 if(kind==='Sweatband'){out.push(put(tube(.241,.246,.06,24,true),c,{p:[0,.09,0],r:[0,0,.14],s:[.99,1,1.05]}),put(tube(.243,.246,.016,24,true),t===c?WHITE:mix(t,WHITE,.4),{p:[0,.09,0],r:[0,0,.14],s:[.995,1,1.055]}))}
 if(kind==='Beanie'){out.push(shell(c,1.13,1.4,.16,.02),put(new T.TorusGeometry(.238,.03,8,24),t,{p:[-.01,.065,0],r:[PI/2,.1,0],s:[1,1.06,1]}),put(ball(.05,10,8),t,{p:[-.04,.3,0]}))}
}
// The mouth is a dark line on light skin and a light line on dark skin, so it reads on every tone.
const mouthOf=l=>l.skin>3?0xf0ac9c:0x7c2f2c
function headParts(l){
 const skin=tone(l,'skin'),deep=mix(skin,0x5a1f18,.35),hairC=tone(l,'hairTone'),lids=pickName(l,'lids'),face=pickName(l,'face'),glasses=pickName(l,'glasses')
 const out=[put(ball(1,24,16),skin,{s:[HX,HY,HZ]}),put(ball(.024,10,8),mix(skin,deep,.16),{p:[HX-.006,-.05,0],s:[.75,1.15,.85]})]
 for(const s of [-1,1]){
  out.push(put(ball(.045,10,8),skin,{p:[-.015,-.02,s*HZ],s:[.75,1.1,.55]}),put(ball(.026,8,6),deep,{p:[-.004,-.02,s*(HZ+.014)],s:[.6,1,.5]}))
  out.push(onFace(ball(1,12,8),mix(skin,0xff5a5a,.06),s*.74,-.33,-.001,[.032,.019,.006]))
  out.push(onFace(pill(.007,.042,6),mix(hairC,INK,.3),s*.37,.21,.004,[1,1,.7],PI/2+s*(lids==='Sleepy'?.04:-.1)))
  // One quiet smile.
  if(s>0)out.push(onFace(ball(1,10,6),mouthOf(l),0,-.43,.0005,[.034,.0065,.006]));out.push(onFace(ball(1,7,5),mouthOf(l),s*.15,-.405,.0005,[.009,.006,.005],s*.5))
  if(face==='Freckles')for(const [a,b] of [[.6,-.2],[.72,-.17],[.84,-.21]])out.push(onFace(ball(1,6,4),mix(skin,deep,.75),s*a,b,0,[.0065,.0065,.004]))
  if(face==='Mustache')out.push(onFace(ball(1,10,7),hairC,s*.16,-.255,.004,[.05,.021,.016],s*-.28),onFace(ball(1,8,6),hairC,s*.33,-.235,.002,[.02,.013,.01],s*.5))
  if(face==='Beard')for(const [a,b,k] of [[.12,-.62,1.1],[.42,-.55,1.05],[.74,-.5,1],[1.05,-.38,.9],[1.3,-.16,.72],[.1,-.86,1.1],[.5,-.82,1.05]])out.push(onFace(ball(1,9,7),k>1?hairC:mix(hairC,WHITE,.1),s*a,b,0,[.055*k,.052*k,.03]))
  if(glasses==='Round')out.push(onFace(new T.TorusGeometry(.044,.006,6,20),0x3a4046,s*.37,.03,.016),put(tube(.006,.006,.19,6),0x3a4046,{p:[.075,.02,s*.236],r:[0,s*.2,PI/2]}))
  if(glasses==='Shades')out.push(onFace(ball(1,14,9),0x14181c,s*.37,.03,.01,[.05,.034,.016]),onFace(ball(1,8,6),0x5d7d8c,s*.33,.07,.024,[.017,.006,.005],.3),put(tube(.008,.008,.19,6),0x14181c,{p:[.075,.02,s*.238],r:[0,s*.2,PI/2]}))
 }
 if(face==='Laugh Lines'||face==='Grandpa')for(const s of [-1,1]){const line=mix(skin,deep,.75);for(const [b,r] of [[.03,.5],[-.05,0],[-.13,-.5]])out.push(onFace(pill(.0035,.022,4),line,s*.82,b,.002,[1,1,.6],PI/2+s*r));out.push(onFace(arc(.03,.0035,PI*.6),line,s*.3,-.34,.002,[1,1,.6],s>0?PI*1.55:PI*.85))}
 // Bushy brows and a small soft mustache.
 if(face==='Grandpa')for(const s of [-1,1])out.push(onFace(ball(1,9,7),hairC,s*.37,.22,.004,[.044,.016,.014],s*-.2),onFace(ball(1,8,6),hairC,s*.52,.19,.004,[.024,.012,.011],s*-.5),onFace(ball(1,10,7),hairC,s*.13,-.262,.004,[.04,.02,.016],s*-.22))
 if(face==='Goatee')for(const [a,b,w] of [[0,-.62,.04],[0,-.78,.047],[0,-.95,.042],[-.17,-.66,.028],[.17,-.66,.028]])out.push(onFace(ball(1,10,7),hairC,a,b,0,[w,w*.9,.024]))
 if(glasses!=='None')out.push(put(tube(.006,.006,.062,6),glasses==='Shades'?0x14181c:0x3a4046,{p:[HX+.012,.01,0],r:[PI/2,0,0]}))
 hairParts(l,out);hatParts(l,out);return join(out)
}
// Eyes at real size: white, iris in the chosen colour, pupil, a small highlight and the upper lid.
function eyeParts(l){
 const iris=tone(l,'eyes'),lids=pickName(l,'lids'),skin=tone(l,'skin'),out=[]
 if(lids==='Happy')return lidParts(l)
 for(const s of [-1,1]){const e=s*.37
  out.push(onFace(ball(1,14,9),WHITE,e,.03,0,[.034,.021,.01]),onFace(ball(1,12,9),iris,e,.03,.002,[.0175,.0185,.0105]),onFace(ball(1,10,8),mix(iris,0x000000,.85),e,.03,.0045,[.0085,.009,.0095]),onFace(ball(1,6,5),WHITE,e-.02,.055,.011,[.004,.004,.003]))
  out.push(onFace(arc(.036,lids==='Lashes'?.0065:.0045,PI*.5),INK,e,-.03,.007,[1,1,1],PI*.25))
  if(lids==='Lashes')out.push(onFace(pill(.004,.016,5),INK,e+s*.115,.085,.007,[1,1,1],s*.95))
  if(lids==='Sleepy')out.push(onFace(new T.SphereGeometry(1,14,7,0,2*PI,0,PI*.5),mix(skin,0x5a1f18,.16),e,.03,.001,[.037,.024,.014]))
 }
 return join(out)
}
const lidParts=l=>join([-1,1].map(s=>onFace(arc(.026,.0055,PI),INK,s*.37,0,.006,[1,.7,1])))
function torsoParts(l){
 const c=tone(l,'topTone'),t=tone(l,'trim'),kind=pickName(l,'top'),W=1.16,out=[]
 const line=[[0,-.035],[.138,-.035],[.156,-.02],[.158,.03],[.15,.12],[.14,.22],[.128,.29],[.098,.33],[.06,.352],[0,.355]]
 const wide=y=>{for(let i=1;i<line.length;i++)if(y<=line[i][1]&&line[i][1]!==line[i-1][1]){const [a,b]=line[i-1],[d,e]=line[i];return a+(d-a)*Math.max(0,(y-b)/(e-b))}return .05}
 out.push(put(new T.LatheGeometry(line.map(p=>new T.Vector2(...p)),22),c,{s:[1,1,W]}))
 const hoop=(y,h,color,k=1.012)=>out.push(put(tube(wide(y+h/2)*k,wide(y-h/2)*k,h,22,true),color,{p:[0,y,0],s:[1,1,W]}))
 // Small shapes on the chest and back. side 1 is the front.
 const badge=(g,color,y,z,side)=>{const r=wide(y),x=Math.sqrt(Math.max(.0004,1-(z/(r*W))**2))*r;out.push(put(g,color,{p:[side*(x+.001),y,z],r:[0,side*PI/2-side*(z/(r*W))*.9,0],s:[1,1,1]}))}
 const gem=(w,h)=>{const g=new T.OctahedronGeometry(1,0);g.scale(w,h,.007);return mergeReady(g)}
 out.push(put(tube(.062,.07,.08,14),tone(l,'skin'),{p:[0,.365,0]}))
 if(kind!=='Hoodie')out.push(put(tube(.074,.104,.042,20),kind==='Argyle Vest'?t:c,{p:[0,.336,0],s:[1,1,1.12]}),put(tube(.0755,.078,.009,20),t,{p:[0,.357,0],s:[1,1,1.12]}))
 if(kind==='Polo'){hoop(-.012,.016,t);badge(new T.BoxGeometry(.03,.1,.01),new T.Color(c).multiplyScalar(1.35).getHex(),.25,0,1);for(const y of [.28,.245])badge(ball(.0065,7,5),t,y,0,1);badge(gem(.017,.017),t,.225,.075,1)}
 if(kind==='Argyle Vest'){for(const side of [1,-1])for(const [z,y] of [[0,.2],[0,.07],[-.075,.135],[.075,.135]])badge(gem(.036,.058),z?mix(c,WHITE,.35):t,y,z,side);hoop(-.012,.028,mix(c,0,.25))}
 if(kind==='Hoodie'){out.push(put(new T.TorusGeometry(.088,.034,8,20),c,{p:[-.022,.325,0],r:[PI/2,.28,0],s:[1.1,1.15,1]}),put(ball(.075,12,9),mix(c,0,.12),{p:[-.115,.265,0],s:[.62,1,1.15]}));for(const z of [-.032,.032])badge(pill(.0055,.075,6),t,.235,z,1);badge(new T.BoxGeometry(.15,.075,.014),mix(c,0,.16),.05,0,1);hoop(-.012,.026,t)}
 if(kind==='Stripes')for(const y of [.01,.08,.15,.22])hoop(y,.032,t,1.01)
 // An open checked shirt over a plain white tee.
 if(kind==='Flannel'){for(const y of [.03,.1,.17,.24])hoop(y,.018,t,1.01);for(let k=0;k<7;k++)for(const side of [1,-1])for(const z of [-.11,-.066,.066,.11,...(side<0?[0]:[])])badge(new T.BoxGeometry(.012,.046,.008),t,-.005+k*.044,z,side);for(let k=0;k<7;k++)badge(new T.BoxGeometry(.06,.05,.012),WHITE,-.005+k*.044,0,1);hoop(-.022,.016,mix(c,0,.25))}
 if(kind==='Caddie Bib'){out.push(put(tube(.146,.166,.24,22,true),WHITE,{p:[0,.09,0],s:[1.01,1,W]}));for(const y of [-.022,.2])hoop(y,.014,t,1.05);for(const side of [1,-1]){badge(new T.BoxGeometry(.03,.085,.03),INK,.1,0,side);badge(new T.BoxGeometry(.052,.016,.03),INK,.062,0,side)}}
 return join(out)
}
// Shapes without an index get one, so they can be joined with the rest.
function mergeReady(g){if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));return g}
function hipParts(l){
 const c=tone(l,'legTone'),out=[put(ball(.15,18,11),c,{s:[1,.62,1.14]})]
 if(pickName(l,'legs')==='Skirt'){out.push(put(tube(.142,.235,.27,22),c,{p:[0,-.11,0],s:[1,1,1.1]}),put(tube(.2345,.239,.014,22),tone(l,'trim'),{p:[0,-.238,0],s:[1,1,1.1]}))}
 return join(out)
}
const FOOT=.155
function legParts(l,build){
 const c=tone(l,'legTone'),skin=tone(l,'skin'),t=tone(l,'trim'),shoe=tone(l,'shoe'),kind=pickName(l,'legs'),out=[]
 const bone=(a,b,r0,r1,color)=>{const p=new T.Vector3(...a),d=new T.Vector3(...b).sub(p),len=d.length(),g=tube(r1,r0,len,12);g.applyMatrix4(new T.Matrix4().compose(p.addScaledVector(d,.5),new T.Quaternion().setFromUnitVectors(UP,d.divideScalar(len)),new T.Vector3(1,1,1)));out.push(put(g,color))}
 for(const s of [-1,1]){
  const hip=[-.02,.72,s*.08*build],knee=[.03,.39,s*.125],ankle=[0,.075,s*FOOT],mid=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u)
  const bare=kind!=='Trousers'&&kind!=='Ripped Jeans',puff=kind==='Plus Fours'
  if(kind==='Skirt')bone(hip,knee,.055,.047,skin);else bone(hip,knee,.082*build,puff?.088:.066,c)
  out.push(put(ball(kind==='Skirt'?.048:puff?.09:.067,11,8),kind==='Skirt'?skin:c,{p:knee,s:[1,puff?.75:kind==='Shorts'?.6:1,1]}))
  if(kind==='Ripped Jeans'){const [x,y,z]=knee;out.push(put(ball(1,11,8),skin,{p:[x+.046,y+.004,z],s:[.028,.036,.044]}));for(const d of [-.014,.004,.021])out.push(put(tube(.0035,.0035,.075,5),mix(c,WHITE,.75),{p:[x+.074-Math.abs(d)*.35,y+d,z],r:[PI/2+d*6,0,0]}))}
  if(!bare)bone(knee,ankle,.064,.058,c)
  else{bone(knee,ankle,.045,.04,puff?t:skin);if(puff)for(const u of [.45,.7]){const p=mid(knee,ankle,u);out.push(put(tube(.0455,.0455,.012,12),mix(t,INK,.55),{p}))}else bone(mid(knee,ankle,.55),ankle,.046,.046,WHITE)}
  out.push(put(ball(1,16,10),shoe,{p:[.045,.052,s*(FOOT+.006)],s:[.108,.052,.064]}),put(tube(1,1,.022,18),INK,{p:[.045,.012,s*(FOOT+.006)],s:[.11,1,.066]}),put(ball(1,10,7),mix(shoe,shoe===WHITE?INK:WHITE,.28),{p:[.112,.05,s*(FOOT+.006)],s:[.044,.036,.048]}))
  for(const x of [.035,.062])out.push(put(tube(.006,.006,.062,6),shoe===WHITE?t:WHITE,{p:[x,.101-(x-.035)*.35,s*(FOOT+.006)],r:[PI/2,0,0]}))
 }
 return join(out)
}

export function golfer(){
 const outer=new T.Group(),root=new T.Group(),fade={value:1};outer.add(root)
 // First pass writes depth only, so limbs do not show through each other. The second draws colour over the finished scene.
 const solid=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
 const FRAG=(source,extra)=>`${extra}uniform float fade;varying vec3 n,e;void main(){vec3 N=normalize(n);float f=1.-abs(dot(N,normalize(e))),rim=pow(f,2.4);
   vec3 tint=${source};float sun=smoothstep(.02,.3,dot(N,normalize(vec3(.76,.68,-.24)))),edge=smoothstep(.74,.95,f);vec3 c=tint*(vec3(.6,.65,.72)+vec3(.46,.38,.33)*sun+.15*N.y);c=mix(c,tint*.34,edge*.8);gl_FragColor=vec4(c,.985*fade);
   #include <colorspace_fragment>
  }`
 const mat=color=>new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tint0:{value:new T.Color(color)},fade},
  vertexShader:'varying vec3 n,e;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:FRAG('tint0','uniform vec3 tint0;')})
 const cloth=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{fade},
  vertexShader:'attribute vec3 tone;varying vec3 n,e,k;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;k=tone;gl_Position=projectionMatrix*p;}',fragmentShader:FRAG('k','varying vec3 k;')})
 const steel=mat(0xd5e0e4),dark=mat(0x1c2d38),skin=mat(0xb97a56),glove=mat(0xffffff),trim=mat(0xf9f1d8)
 const shadow=new T.MeshBasicMaterial({color:0x142112,opacity:.3,transparent:true,depthWrite:false,depthTest:false}),seatMat=new T.MeshBasicMaterial({color:0xffffff,opacity:.9,transparent:true,depthWrite:false,depthTest:false,toneMapped:false})
 const flat=m=>m===shadow||m===seatMat
 const add=(g,m,p=root)=>{const o=new T.Mesh(g,m);o.renderOrder=flat(m)?9:11;p.add(o);if(!flat(m)){const d=new T.Mesh(g,solid);d.renderOrder=10;o.add(d)}return o}
 const slot=(p=root)=>add(new T.BufferGeometry(),cloth,p),fill=(o,g)=>{o.geometry.dispose();o.geometry=o.children[0].geometry=g}
 const limb=(r0,r1,m)=>add(new T.CylinderGeometry(r1,r0,1,12,1,true),m),joint=(r,m)=>add(new T.SphereGeometry(r,12,8),m)
 const span=(o,a,b)=>{const d=copy(b).sub(a),l=d.length()||1e-6;o.position.copy(a).addScaledVector(d,.5);o.scale.set(1,l,1);o.quaternion.setFromUnitVectors(UP,d.divideScalar(l))}
 // body: chest faces +x towards the ball, the target is along -z
 const HIP=.735,body=new T.Group();root.add(body);body.position.set(0,HIP,0)
 const torso=slot(body),hips=slot(),legs=slot(),head=new T.Group();root.add(head);head.scale.setScalar(HEAD);hips.position.set(-.015,HIP,0)
 const skull=slot(head),eyes=slot(head),lids=slot(head);lids.visible=false
 const arm=[-1,1].map(s=>({s,upper:slot(),lower:slot(),shoulder:slot(),elbow:slot()})),hands=slot()
 const shaft=limb(.008,.011,steel),grip=limb(.014,.014,dark)
 // In the address camera the near forearms continue out of frame toward the elbows.
 const closeArms=[-1,1].map(side=>({side,skin:limb(.057,.034,skin),cuff:limb(.045,.044,side<0?glove:dark),palm:joint(.051,side<0?glove:skin)}))
 const firstOnly=closeArms.flatMap(o=>[o.skin,o.cuff,o.palm]);for(const o of firstOnly)o.visible=false
 const wood=add(new T.SphereGeometry(1,16,10),dark),iron=add(new T.BoxGeometry(.1,.05,.018),steel),wedge=add(new T.BoxGeometry(.112,.068,.02),steel),blade=add(new T.BoxGeometry(.115,.03,.035),steel),band=add(new T.BoxGeometry(.03,.006,.05),trim)
 wood.scale.set(.062,.034,.055)
 const shade=add(new T.CircleGeometry(.34,28),shadow);shade.rotation.x=-PI/2;shade.position.y=.02;shade.scale.set(1,.8,1)
 // A ring at the feet in the player's colour, when two play.
 const seat=add(new T.RingGeometry(.33,.375,40),seatMat);seat.rotation.x=-PI/2;seat.position.set(.03,.022,0);seat.visible=false
 let reach=.8,size=1,firstPerson=false,winks=true,mee='',last=null,where=null
 const beat=Math.random()*4000
 // Puts a look from mees.js on the golfer. Only the shapes change: the swing, the club and where it meets the ball do not.
 function dress(look){
  const id=JSON.stringify(look);if(id===mee)return;mee=id
  size=[.94,1,1.05,.8,1.09,.69][look.size];const wide=[.92,1,1.13][look.build],top=tone(look,'topTone'),kind=pickName(look,'top'),sleeve=kind==='Argyle Vest'||kind==='Caddie Bib'?tone(look,kind==='Caddie Bib'?'topTone':'trim'):top,bare=tone(look,'skin'),long=['Hoodie','Argyle Vest','Flannel'].includes(kind)
  fill(skull,headParts(look));fill(eyes,eyeParts(look));fill(lids,lidParts(look));fill(torso,torsoParts(look));fill(hips,hipParts(look));fill(legs,legParts(look,wide))
  torso.scale.set(wide*TW,TOR,wide*TW);hips.scale.set(wide*TW,1,wide*TW)
  for(const m of arm){
   fill(m.upper,put(tube(.045,.056,1,12,true),sleeve));fill(m.lower,put(tube(.033,.042,1,12,true),long?sleeve:bare));fill(m.shoulder,put(ball(.052,12,9),sleeve));fill(m.elbow,put(ball(.045,11,8),sleeve));m.wide=wide}
  fill(hands,join([put(ball(.043,12,9),tone(look,'glove'),{p:[0,0,0]}),put(ball(.04,12,9),bare,{p:[0,-.043,0]})]))
  skin.uniforms.tint0.value.set(bare);glove.uniforms.tint0.value.set(tone(look,'glove'));trim.uniforms.tint0.value.set(tone(look,'trim'))
  if(last)pose(...last)
 }
 const clubDown=new T.Vector3(0,-1,0)
 // a: swing angle, lag: 0 to 1 keeps the wrists cocked on the way down, club: index
 function pose(a,lag,club){
  last=[a,lag,club]
  // First person keeps the longer arms it was framed for.
  const putt=club===13,near=firstPerson;reach=near?putt?.62:club<3?.88:.84-.013*(club-3):putt?.44:club<3?.8:.77-.012*(club-3)
  const S=near?V(.2,1.33,0):V(.16,1.19,0),R=near?putt?.6:.57:putt?.52:.5,spot=V(reach,.035,0),down=copy(spot).sub(S),L=down.length(),u=down.divideScalar(L),target=V(0,0,-1)
  const swung=(ang,r)=>V().addScaledVector(u,cos(ang)*r).addScaledVector(target,sin(ang)*r)
  const back=smooth(-a/2.2),cock=putt?0:a<0?-1.3*Math.max(back,lag):1.25*smooth(a/2.2)
  const H=copy(S).add(swung(a,R)),end=copy(H).add(swung(a+cock,L-R)),turn=putt?a*.12:a<0?a*.52:a*.62
  body.rotation.set(0,turn,-.3+(a>0&&!putt?.22*smooth(a/2.2):0),'YZX');body.updateMatrix()
  hips.rotation.y=turn*.55
  const top=V(0,.345*TOR,0).applyMatrix4(body.matrix)
  for(const m of arm){
   const sh=V(0,.288*TOR,m.s*.148*(m.wide||1)).applyMatrix4(body.matrix),mid=copy(sh).lerp(H,.5),bent=Math.max(0,.56-sh.distanceTo(H))
   mid.y-=.02+bent*.5;mid.x-=bent*.25;m.shoulder.position.copy(sh);m.elbow.position.copy(mid);span(m.upper,sh,mid);span(m.lower,mid,H)
  }
  const dir=copy(end).sub(H).normalize();hands.position.copy(H);hands.quaternion.setFromUnitVectors(UP,copy(dir).negate());span(shaft,H,end);span(grip,copy(H).addScaledVector(dir,-.1),copy(H).addScaledVector(dir,.14))
  if(near)for(const m of closeArms){
   const hand=copy(H).addScaledVector(dir,m.side*.045)
   const elbow=V(reach-.51+m.side*.155,.77,1.06+m.side*.065),wrist=copy(hand).lerp(elbow,.075)
   span(m.skin,elbow,wrist);span(m.cuff,wrist,hand);m.palm.position.copy(hand)
  }
  const face=club<4?wood:putt?blade:club>8?wedge:iron;wood.visible=face===wood;iron.visible=face===iron;wedge.visible=face===wedge;blade.visible=face===blade;const u1=near?1:1/K,big=(club===0?1:.78)*u1;wood.scale.set(.062*big,.034*big,.055*big);for(const o of [iron,wedge,blade,band])o.scale.setScalar(u1);band.visible=putt||club<4
  face.position.copy(end);face.position.z+=(club<4?.077:.05)*u1;face.position.x-=.03*u1;face.quaternion.setFromUnitVectors(clubDown,dir);band.position.copy(end).addScaledVector(dir,-.03);band.quaternion.copy(face.quaternion)
  head.position.copy(top).add(V(.03,.135,0));const watch=a>0&&!putt?smooth((a-.5)/1.6):0
  head.rotation.set(0,1.35*watch,-.42*(1-watch)+.08*watch,'YZX')
  // A blink every few seconds.
  const shut=winks&&(performance.now()+beat)%3700<130;eyes.visible=!shut;lids.visible=shut
  // weight shift
  const slide=a>0&&!putt?-.05*smooth(a/2):a<0&&!putt?.022*back:0;body.position.z=hips.position.z=slide;head.position.z+=slide
 }
 dress(MEES[0].look);pose(0,0,0)
 const triangles=()=>{let n=0;outer.traverse(o=>{if(o.isMesh&&o.renderOrder===11)n+=(o.geometry.index?.count??o.geometry.attributes.position?.count??0)/3});return n}
 const tip=()=>wood.visible?wood:iron.visible?iron:wedge.visible?wedge:blade
 const bodyParts=root.children.filter(o=>![...firstOnly,shaft,grip,wood,iron,wedge,blade,band,seat].includes(o));let soft=true
 const show=()=>{for(const o of bodyParts)o.visible=!firstPerson;for(const o of firstOnly)o.visible=firstPerson;shade.visible=soft&&!firstPerson;seat.visible=!!seat.userData.on&&!firstPerson}
 // hand 1 is right-handed: stands to the left of the ball. -1 mirrors everything.
 function place(ball,aim,hand=1,alpha=1){where=[ball,aim,hand,alpha];fade.value=alpha;seatMat.opacity=.9*alpha;const k=firstPerson?1:size*K;root.scale.set(hand*k,k,k);outer.rotation.y=-aim;outer.position.set(ball.x-hand*reach*k*cos(aim),ball.y,ball.z-hand*reach*k*sin(aim))}
 return {root:outer,pose,place,dress,get look(){return mee},get triangles(){return triangles()},eye:v=>head.getWorldPosition(v),
  clubOnly(on){if(on!==firstPerson){firstPerson=on;pose(...last);if(where)place(...where)}show()},
  // With live shadows the golfer casts their own; without them a soft patch lies at their feet.
  live(on){soft=!on;show();outer.traverse(o=>{if(o.isMesh&&o.renderOrder===10)o.castShadow=on})},head:v=>tip().getWorldPosition(v),
  // Player colour at the feet, or null for one player. Winks off for reduced motion.
  mark(c){seat.userData.on=c!=null;if(c!=null)seatMat.color.set(c);show()},wink(on){winks=on},
  dispose(){outer.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}}
}
