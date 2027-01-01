import {Swing,risk,strikeError} from './swing.js';
import {drawGauge} from './gauge.js';
// First person view for Full Golf. The 2D game stays the simulation; this draws it in 3D on the
// terrain holes, and adds the Flick Swing, the shot tracer, the follow camera and the shot card.
import * as THREE from './three.module.js';
import {GLTFLoader} from './GLTFLoader.js';

const CSS=`
.stage.fp{aspect-ratio:8/5}
.stage.fp #c{position:absolute;right:10px;top:10px;width:26%;border:3px solid var(--ink);border-radius:12px;z-index:2;pointer-events:none;box-shadow:0 4px 0 var(--ink)}
#c3{display:none;position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:pointer;z-index:1}
#fpHud{display:none;position:absolute;inset:0;z-index:3;pointer-events:none;font-family:"Baloo 2",sans-serif;color:var(--ink)}
.stage.fp #c3,.stage.fp #fpHud{display:block}
.stage .overlay{z-index:9}
#fpHud button,#fpPad{pointer-events:auto;touch-action:none}
.fpCard{position:absolute;background:#fff;border:3px solid var(--ink);border-radius:14px;box-shadow:0 4px 0 var(--ink);padding:6px 12px;line-height:1.15}
#fpClub{left:10px;top:10px}#fpClub b{display:block;font:22px "Lilita One","Baloo 2",sans-serif}#fpClub span{display:block;font-size:13px;font-weight:700}
#fpWind{left:10px;top:92px;display:flex;align-items:center;gap:8px;font-weight:800}
#fpWindA{display:inline-block;width:26px;height:26px;transition:transform .5s}
#fpMsg{position:absolute;left:0;right:0;top:30%;text-align:center}
#fpMsg b{display:block;font:52px "Lilita One","Baloo 2",sans-serif;color:#ffd23f;-webkit-text-stroke:7px var(--ink);paint-order:stroke fill}
#fpMsg.next b{color:#ff4747}
#fpMsg span{display:inline-block;margin-top:4px;background:#fff;border:3px solid var(--ink);border-radius:12px;padding:2px 12px;font-weight:800}
#fpShot{left:50%;top:10px;transform:translateX(-50%);text-align:center;max-width:46%}
#fpShot table{border-collapse:collapse;margin:0 auto}#fpShot td{padding:0 8px;font-weight:800;font-size:17px}#fpShot th{padding:0 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
#fpShot p{margin:2px 0 0;font-size:13px;font-weight:700}
#fpTurn{position:absolute;left:10px;bottom:10px;display:flex;gap:6px}
#fpSwingT{position:absolute;right:10px;bottom:10px}
#fpPad{text-align:center;line-height:1.1;position:absolute;left:50%;bottom:12px;width:104px;height:104px;margin-left:-52px;border-radius:50%;border:4px solid var(--ink);box-shadow:0 5px 0 var(--ink);cursor:pointer;
  background:radial-gradient(circle at 35% 30%,#fff 0,#ffe98a 30%,#ffb52e 75%);display:flex;align-items:center;justify-content:center;font:20px "Lilita One","Baloo 2",sans-serif;user-select:none}
#fpPad.live{cursor:grabbing;box-shadow:0 2px 0 var(--ink)}
#fpMeter{position:absolute;left:calc(50% + 66px);bottom:14px;width:18px;height:100px;border:3px solid var(--ink);border-radius:9px;background:#fff;overflow:hidden}
#fpMeter i{position:absolute;left:0;right:0;bottom:0;height:100%;background:linear-gradient(#ff4747,#ffd23f 55%,#63e486)}
#fpPow{position:absolute;left:calc(50% + 92px);bottom:50px;font-weight:800;background:#fff;border:3px solid var(--ink);border-radius:10px;padding:0 8px}
#fpStroke{position:absolute;right:10px;bottom:56px;width:120px;text-align:center;padding:4px 6px}
#fpStroke svg{display:block;width:100px;height:84px;margin:0 auto}#fpStroke span{font-size:13px;font-weight:800}
#fpLoad{position:absolute;left:0;right:0;top:44%;text-align:center;font:30px "Lilita One","Baloo 2",sans-serif;color:#fff;-webkit-text-stroke:5px var(--ink);paint-order:stroke fill}
@media(max-width:560px){#fpMsg b{font-size:34px}#fpShot{max-width:60%;top:auto;bottom:128px}#fpWind{top:86px}#fpStroke{display:none}}
`;
const HTML=`
<div class="fpCard" id="fpClub"><b id="fpClubN"></b><span id="fpClubD"></span><span id="fpLie"></span></div>
<div class="fpCard" id="fpWind"><svg id="fpWindA" viewBox="-12 -12 24 24"><path d="M0-10 7 4H2v7h-4V4h-5z" fill="#ff4747" stroke="#1d2b53" stroke-width="2" stroke-linejoin="round"/></svg><span id="fpWindV"></span></div>
<div id="fpMsg" hidden><b></b><span></span></div>
<div class="fpCard" id="fpShot" hidden></div>
<div id="fpTurn"><button class="ghost" id="fpL" aria-label="Aim Left">&#9664;</button><button class="ghost" id="fpPin">Aim At Pin</button><button class="ghost" id="fpR" aria-label="Aim Right">&#9654;</button></div>
<div id="fpPad" role="button" aria-label="Start swing, then set power">Swing</div>
<div id="fpMeter"><i></i></div><div id="fpPow">100%</div>
<div class="fpCard" id="fpStroke" hidden><svg viewBox="-50 -42 100 84"></svg><span></span></div>
<button class="ghost" id="fpSwingT">Cancel swing</button>
<div id="fpLoad" hidden>Loading Hole</div>
`;

export function init(api){
  const stage=document.querySelector('.stage'),$=id=>document.getElementById(id);
  const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
  const c3=document.createElement('canvas');c3.id='c3';c3.setAttribute('aria-label','First person view of the hole. Drag to aim.');
  const hudEl=document.createElement('div');hudEl.id='fpHud';hudEl.innerHTML=HTML;
  stage.prepend(c3);stage.append(hudEl);
  let R;try{R=new THREE.WebGLRenderer({canvas:c3,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:!!window.__MG_FPDBG})}catch(e){c3.remove();hudEl.remove();return null}
  R.setPixelRatio(Math.min(devicePixelRatio||1,2));
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(58,1.6,.03,400);
  // sky, light and a simple backdrop so the hole sits in a bigger world
  {const g=document.createElement('canvas');g.width=4;g.height=256;const x=g.getContext('2d'),gr=x.createLinearGradient(0,0,0,256);
   gr.addColorStop(0,'#2f8fff');gr.addColorStop(.5,'#8fd0ff');gr.addColorStop(.62,'#d8f3ff');gr.addColorStop(1,'#d8f3ff');x.fillStyle=gr;x.fillRect(0,0,4,256);
   const tx=new THREE.CanvasTexture(g);tx.colorSpace=THREE.SRGBColorSpace;scene.background=tx}
  scene.fog=new THREE.Fog(0xd8f3ff,30,110);
  scene.add(new THREE.HemisphereLight(0xffffff,0x7fd46a,1.7));
  const sun=new THREE.DirectionalLight(0xfff2cc,2.1);sun.position.set(5,10,4);scene.add(sun);
  const back=new THREE.Group();scene.add(back);
  const gd=new THREE.Mesh(new THREE.CircleGeometry(160,48),new THREE.MeshBasicMaterial({color:0x58c458}));gd.rotation.x=-Math.PI/2;gd.position.y=-.72;back.add(gd);{
   let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
   const hm=new THREE.MeshToonMaterial({color:0x3fae4f}),cm=new THREE.MeshBasicMaterial({color:0xffffff,fog:false});
   for(let i=0;i<16;i++){const a=i/16*6.283+rnd()*.3,r=48+rnd()*22,h=5+rnd()*8,c=new THREE.Mesh(new THREE.ConeGeometry(9+rnd()*8,h,7),hm);c.position.set(Math.cos(a)*r,h/2-.8,Math.sin(a)*r-8);back.add(c)}
   for(let i=0;i<11;i++){const a=rnd()*6.283,r=45+rnd()*40,c=new THREE.Mesh(new THREE.IcosahedronGeometry(4+rnd()*4,1),cm);c.scale.set(2.2,.55,1.2);c.position.set(Math.cos(a)*r,17+rnd()*10,Math.sin(a)*r-8);back.add(c)}}
  // ball, its shadow, the tracer, the assumed shot guide
  const ballM=new THREE.Mesh(new THREE.SphereGeometry(.03,20,14),new THREE.MeshToonMaterial({color:0xffffff}));scene.add(ballM);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.034,18),new THREE.MeshBasicMaterial({color:0x10301a,transparent:true,opacity:.45,depthWrite:false}));shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const TN=1500,tracer=new THREE.InstancedMesh(new THREE.SphereGeometry(.012,7,5),new THREE.MeshBasicMaterial({color:0xff4747,fog:false}),TN);tracer.count=0;tracer.frustumCulled=false;scene.add(tracer);
  const guide=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineDashedMaterial({color:0xffffff,dashSize:.12,gapSize:.08,fog:false}));guide.frustumCulled=false;scene.add(guide);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.13,.18,28),new THREE.MeshBasicMaterial({color:0xffd23f,side:THREE.DoubleSide,transparent:true,opacity:.9,depthTest:false,fog:false}));ring.rotation.x=-Math.PI/2;ring.renderOrder=5;scene.add(ring);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1.2,6),new THREE.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:.55,fog:false}));scene.add(beam);

  const loader=new GLTFLoader(),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),v0=new THREE.Vector3(),v1=new THREE.Vector3(),mat=new THREE.Matrix4();
  let cur=null,wantKey='',active=false,lastY=0,M=-1,z3=1; // M: which way the game's +y goes on screen (1 right, -1 left on the older mirrored holes). z3: camera distance
  const tex=new THREE.TextureLoader();
  // Putt Putt: ground and boards wear the Blender render itself, planting keeps its own colours, and the moving parts are built here.
  function dressPutt(root,ent,g){
    const map=tex.load(ent.img);map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    root.rotation.y=Math.PI/2;const grounds=[];
    root.traverse(o=>{if(!o.isMesh)return;const n=o.name.split('.')[0];
      o.material=n.startsWith('props')?new THREE.MeshLambertMaterial({vertexColors:true}):new THREE.MeshBasicMaterial({map});
      if(n.startsWith('play_surface')||n.startsWith('decor_terrain'))grounds.push(o)});
    const H=api.H(),live=new THREE.Group(),box=(w,h,l,c)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,l),new THREE.MeshLambertMaterial({color:c})),at=(o,x,y,z)=>{o.position.set((x-400)/100,z,(y-250)/100);live.add(o);return o};
    root.add(live);root.updateMatrixWorld(true);cur={root,grounds,k:ent.k,sx:ent.sx,sy:ent.sy,live,arms:[],gates:[]};
    const high=(x,y)=>ground(wx(y),wz(x)),[cx,cy]=H.cup,cz=high(cx,cy);
    at(new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.62,8),new THREE.MeshLambertMaterial({color:0xf4f1e6})),cx,cy,cz+.31);
    const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute([0,.07,0,0,-.07,0,.24,0,0],3));
    cur.flag=at(new THREE.Mesh(fg,new THREE.MeshBasicMaterial({color:0xe8402c,side:THREE.DoubleSide})),cx,cy,cz+.55);
    for(const s of H.spin||[]){const a=new THREE.Group(),z=high(s[0],s[1]);a.add(box(s[2]/50+.1,.1,.1,0xd9402c));const c=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.16,16),new THREE.MeshLambertMaterial({color:0xe9dfc8}));a.add(c);cur.arms.push(at(a,s[0],s[1],z+.08))}
    for(const s of H.slide||[]){const q=at(box(s[1]/100,.3,s[2]/100,0xc48a4a),s[0],s[3],high(s[0],250)+.15);cur.gates.push(q)}
    if(H.name==='Windmill'){const a=new THREE.Group();for(let i=0;i<4;i++){const b=new THREE.Group(),arm=box(.03,.62,.025,0x5a3c22),sail=box(.15,.48,.012,0xf3ead2);arm.position.y=.31;sail.position.set(.085,.36,0);b.add(arm,sail);b.rotation.z=i*Math.PI/2;a.add(b)}cur.sails=at(a,420,133,.93)}
  }
  function moveLive(){
    const A=api.arms(),G=api.gates();cur.arms.forEach((a,i)=>a.rotation.y=-A[i]);cur.gates.forEach((q,i)=>{if(G[i])q.position.z=(G[i].y+G[i].h/2-250)/100});
    if(cur.sails)cur.sails.rotation.z=-api.t*.9;cur.flag.rotation.y=Math.sin(api.t*1.7)*.18;
  }
  function startLoad(key,ent){
    $('fpLoad').hidden=false;$('fpLoad').textContent='Loading Hole';
    loader.load(ent.glb,g=>{
      if(wantKey!==key)return;
      if(cur){scene.remove(cur.root);cur.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}})}
      const root=g.scene,grounds=[];M=ent.m||-1;z3=ent.m?1.55:1;gd.position.y=ent.m?-.1:-.72;gd.material.color.set(ent.m?0x568f3c:0x58c458);
      if(ent.m){scene.add(root);dressPutt(root,ent);cur.key=key;$('fpLoad').hidden=true;newHole=true;return}
      root.traverse(o=>{if(!o.isMesh)return;const m=o.material;
        o.material=new THREE.MeshToonMaterial({color:m.color,vertexColors:!!o.geometry.attributes.color,transparent:m.opacity<1,opacity:m.opacity,side:THREE.DoubleSide});
        if(o.name==='play_surface'||o.name==='decor_terrain'||o.parent?.name==='play_surface'||o.parent?.name==='decor_terrain')grounds.push(o)});
      scene.add(root);root.updateMatrixWorld(true);
      cur={key,root,grounds,k:ent.k,sx:ent.sx,sy:ent.sy};$('fpLoad').hidden=true;newHole=true;
    },undefined,()=>{if(wantKey===key){$('fpLoad').textContent='3D Hole Did Not Load';failed[key]=1}});
  }
  const failed={};
  function ground(X,Z){
    ray.set(v0.set(X,60,Z),down);const hit=ray.intersectObjects(cur.grounds,false)[0];
    return hit?(lastY=hit.point.y):lastY;
  }
  const wx=y=>M*(y-cur.sy)/cur.k,wz=x=>-(x-cur.sx)/cur.k;
  function toWorld(x,y,z,out){const X=wx(y),Z=wz(x);return out.set(X,ground(X,Z)+z/cur.k,Z)}

  // ---------- state ----------
  let aimA=0,cap=1,prevState='',prevHole=-1,newHole=false,intro=0,turn=0,dragAim=null;
  let shot=null,tN=0,lastT=new THREE.Vector3(),gKey='',cardT=0,strokeT=0,keyCharge=null;
  const camPos=new THREE.Vector3(0,2,3),camLook=new THREE.Vector3(),b3=new THREE.Vector3(),c3v=new THREE.Vector3(),want=new THREE.Vector3(),look=new THREE.Vector3();
  const pinAngle=s=>{const h=api.H();return Math.atan2(h.cup[1]-s.ball.y,h.cup[0]-s.ball.x)};
  // where to face by default: at the pin, or down the open fairway when the pin is round a corner
  function playAngle(s){const h=api.H(),pa=pinAngle(s),d=Math.hypot(h.cup[1]-s.ball.y,h.cup[0]-s.ball.x);lineClear=d;
    if(api.clear(pa,d)>=d-12)return pa;
    let best=pa,bs=-1e9;for(let i=-30;i<=30;i++){const a=pa+i*.05,L=api.clear(a,d),sc=L-Math.abs(i)*5;if(sc>bs){bs=sc;best=a;lineClear=L}}
    return best}
  let lineClear=0;
  const canSwing=s=>s.state==='ready'&&!s.msg?.next&&!intro;
  const setTxt=(id,v)=>{const e=$(id);if(e.textContent!==v)e.textContent=v};

  function swing(p,ang,meta){
    const s=api.s;if(!canSwing(s)||p<.06)return;
    const lofted=api.CLUBS()[s.club].loft>0,a=aimA+M*ang*.12,bend=lofted?M*(ang/.61)*.13:0;
    shot={x:s.ball.x,y:s.ball.y,dx:Math.cos(aimA),dy:Math.sin(aimA),apex:0,bend,ang,p,club:api.CLUBS()[s.club].name,lofted,n:api.shots().length};
    tracer.count=tN=0;$('fpShot').hidden=true;
    if(api.swing(Math.cos(a),Math.sin(a),p,bend)&&meta)strokeMeter(meta,p,ang);
  }
  function strokeMeter(m,p,ang){
    const sv=$('fpStroke').firstElementChild,k=34/Math.max(40,Math.hypot(m.bx,m.by),Math.hypot(m.fx,m.fy));
    const bx=m.bx*k,by=m.by*k,fx=bx+m.fx*k,fy=by+m.fy*k;
    const arrow=(x0,y0,x1,y1,col)=>{const a=Math.atan2(y1-y0,x1-x0),h=7;return`<path d="M${x0} ${y0}L${x1} ${y1}M${x1-h*Math.cos(a-.5)} ${y1-h*Math.sin(a-.5)}L${x1} ${y1}L${x1-h*Math.cos(a+.5)} ${y1-h*Math.sin(a+.5)}" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`};
    const f=v=>Math.round(v*10)/10;
    sv.innerHTML=`<circle cx="0" cy="-14" r="4" fill="#1d2b53"/>`+arrow(0,-14,f(bx),f(by-14),'#4cc2ff')+arrow(f(bx),f(by-14),f(fx),f(fy-14),'#ff4747');
    const d=Math.round(Math.abs(ang)*180/Math.PI);
    $('fpStroke').lastElementChild.textContent=Math.round(p*100)+'% · '+(d<3?'Straight':(ang>0?'Slice ':'Hook ')+d+'°');
    $('fpStroke').hidden=false;strokeT=6;
  }

  // ---------- input ----------
  const pad=$('fpPad');
  const clock=new Swing(),dial=document.createElement('canvas');let dialData;
  dial.style.cssText='position:absolute;top:24%;right:2%;width:170px;height:58%;pointer-events:none;z-index:4';
  dial.hidden=true;stage.append(dial);
  function clearSwing(){clock.cancel();keyCharge=null;cap=1;pad.textContent='START SWING';dial.hidden=true}
  addEventListener('blur',clearSwing);addEventListener('keydown',e=>{if(e.key==='Escape'&&clock.stage==='fill')clearSwing()});
  function buttonSwing(){
    if(intro){intro=0;return}
    if(!active||!canSwing(api.s))return;
    const now=performance.now();
    if(!keyCharge){
      const club=api.CLUBS()[api.s.club],putt=club.loft===0,far=api.maxCarry(api.s.club);
      dialData={club:putt?13:8,putt,zone:risk({club:putt?13:8,lie:'fairway'}),push:0,green:[],target:0,pin:2,ticks:[.25,.5,.75,1].map(g=>({g,label:api.dist(far*g)}))};
      clock.start(now,{club:dialData.club});
      keyCharge={club:api.s.club};cap=.06;pad.textContent='SET POWER';dial.hidden=false;api.wake?.();return
    }
    if(keyCharge.club!==api.s.club)return clearSwing();
    const q=clock.press(now);if(q==='cancel')return clearSwing();
    if(q==='set')pad.textContent='SHAPE IT'
  }
  // The strike comes by itself. Stray comes from the risk zone and curve from shaping, never from a third click.
  function strikeWhenDue(){
    const q=clock.finish(performance.now());if(!q)return false;
    const ang=Math.max(-.6,Math.min(.6,strikeError(dialData.zone,q.g)*.55+q.shape*.3));
    clearSwing();swing(Math.max(.06,q.g),ang,{bx:0,by:40,fx:ang*29,fy:-40});return true
  }
  pad.addEventListener('click',buttonSwing);
  pad.tabIndex=0;
  pad.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(!e.repeat)buttonSwing()}});
  c3.addEventListener('pointerdown',e=>{if(intro){intro=0;return}dragAim={x:e.clientX};c3.setPointerCapture(e.pointerId);api.wake?.()});
  c3.addEventListener('pointermove',e=>{if(!dragAim)return;if(!keyCharge&&canSwing(api.s))aimA+=M*(e.clientX-dragAim.x)*.0035;else clock.nudge((e.clientX-dragAim.x)/75,0);dragAim.x=e.clientX});
  c3.addEventListener('pointerup',()=>dragAim=null);c3.addEventListener('pointercancel',()=>dragAim=null);
  const hold=(id,v)=>{const b=$(id);b.addEventListener('pointerdown',e=>{turn=v;b.setPointerCapture(e.pointerId)});for(const n of['pointerup','pointercancel'])b.addEventListener(n,()=>turn=0)};
  hold('fpL',-1);hold('fpR',1);
  $('fpPin').addEventListener('click',()=>{aimA=pinAngle(api.s)});
  $('fpSwingT').textContent='Cancel swing';
  pad.setAttribute('aria-label','Start swing, then set power');
  pad.textContent='START SWING';
  $('fpSwingT').addEventListener('click',()=>{if(clock.stage==='fill')clearSwing()});
  let keyTurn=0;
  addEventListener('keydown',e=>{if(!active||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
    if(e.key==='ArrowLeft'){keyTurn=-1;e.preventDefault()}if(e.key==='ArrowRight'){keyTurn=1;e.preventDefault()}
    if(e.key===' '){e.preventDefault();if(!e.repeat)buttonSwing()}});
  addEventListener('keyup',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')keyTurn=0});
 
  // ---------- shot card ----------
  function shotCard(s){
    const L=api.shots(),r=L[L.length-1];if(!shot||!r||L.length<=shot.n&&L.length<500){shot=null;return}
    const yd=m=>api.putt?Math.round(m*10)/10:Math.round(m*100/api.YD),lat=M*((s.ball.x-shot.x)*-shot.dy+(s.ball.y-shot.y)*shot.dx),un=api.putt?' m':' yd',pu=api.putt?100:api.YD,cv=api.putt?Math.round(Math.abs(lat)/10)/10:Math.round(Math.abs(lat)/api.YD);
    const w=api.H().wind||[0,0],wl=M*(Math.cos(w[1])*-shot.dy+Math.sin(w[1])*shot.dx)*w[0],wm=api.mph(w[0]);
    let why='Clean strike, it flew about as assumed';
    const lieN={sand:'sand',rough:'rough',brush:'brush',greenRough:'green rough'}[r.lie];
    if(r.end==='water')why='It found the water';
    else if(r.end==='oob'||r.end==='penalty')why='It finished out of play';
    else if(r.end==='holed')why='Right in the cup';
    else if(shot.lofted&&Math.abs(shot.ang)>=.07&&Math.sign(M*shot.bend)===Math.sign(lat))why='Your flick went '+(shot.ang>0?'right':'left')+' of straight, so it '+(shot.ang>0?'sliced':'hooked');
    else if(shot.lofted&&wm>=4&&Math.abs(wl)>w[0]*.4&&Math.sign(wl)===Math.sign(lat)&&cv>=2)why='A '+wm+' mph wind carried it '+(lat>0?'right':'left');
    else if(lieN)why='The '+lieN+' took speed off the club';
    else if(shot.lofted&&wm>=4&&Math.abs(wl)<=w[0]*.4)why=(Math.cos(w[1])*shot.dx+Math.sin(w[1])*shot.dy>0?'A helping':'A hurting')+' wind of '+wm+' mph changed the carry';
    else if(!shot.lofted&&cv>=(api.putt?.3:1))why=(api.putt&&!api.H().hills&&!api.H().slope&&!api.H().height?'It came off a board to the ':'The slope turned it ')+(lat>0?'right':'left');
    const row=shot.lofted?[['Carry',yd(r.carryM)+un],['Total',yd(r.totalM)+un],['Apex',(api.putt?Math.round(shot.apex/10)/10:Math.round(shot.apex/pu))+un],['Curve',cv?cv+un+' '+(lat>0?'R':'L'):'0'+un]]
      :[['Rolled',yd(r.totalM)+un],['Break',cv?cv+un+' '+(lat>0?'R':'L'):'0'+un],['Power',Math.round(shot.p*100)+'%']];
    const el=$('fpShot');el.textContent='';
    const tb=document.createElement('table'),a=tb.insertRow(),b=tb.insertRow();
    for(const[k,v]of row){const th=document.createElement('th');th.textContent=k;a.append(th);b.insertCell().textContent=v}
    const p=document.createElement('p');p.textContent=shot.club+' · '+why;el.append(tb,p);el.hidden=false;cardT=7;shot=null;
  }

  // ---------- per frame ----------
  let W0=0,H0=0;
  function frame(dt,ent){
    const on=!!ent&&!failed[api.s.courseKey+':'+api.s.hole];
    if(on!==active){active=on;stage.classList.toggle('fp',on);api.view(on);if(!on){api.setAim(null);dragAim=null;clearSwing()}}
    if(!on)return;
    const s=api.s,key=s.courseKey+':'+s.hole;
    if(key!==wantKey){wantKey=key;startLoad(key,ent)}
    const w=c3.clientWidth,h=c3.clientHeight;if(w!==W0||h!==H0){W0=w;H0=h;R.setSize(w,h,false);cam.aspect=w/Math.max(1,h);cam.updateProjectionMatrix()}
    if(!cur||cur.key!==key){if(cur)cur.root.visible=false;ballM.visible=shadow.visible=guide.visible=ring.visible=beam.visible=false;tracer.count=0;R.render(scene,cam);return}
    cur.root.visible=true;if(cur.live)moveLive();
    const hh=api.H(),ready=canSwing(s);
    if(newHole||s.hole!==prevHole){clearSwing();intro=1e-6;tracer.count=tN=0;$('fpShot').hidden=true;newHole=false;prevHole=s.hole;aimA=playAngle(s)}
    if(s.state!==prevState){
      if(s.state==='ready'||s.state==='holed'||s.state==='sunk'&&prevState==='ready')aimA=playAngle(s);
      if(prevState==='moving'||prevState==='splash'||prevState==='sunk')if(s.state!=='moving'&&s.state!=='splash'&&s.state!=='sunk')shotCard(s);
      prevState=s.state;
    }
    if(ready&&!keyCharge)aimA+=M*(turn||keyTurn)*dt*.8;
    if(keyCharge){
      const now=performance.now(),q=clock.read(now);
      if(q.expired||keyCharge.club!==s.club||!ready)clearSwing();
      else if(!strikeWhenDue()){cap=Math.max(.06,q.g);clock.steer(now,keyTurn,0);drawGauge(dial,dialData,{...q,stage:clock.stage,shape:clock.shape,height:0,share:q.left/(clock.strikeAt-clock.setAt||1)})}
    }
    const dx=Math.cos(aimA),dy=Math.sin(aimA);
    api.setAim(ready?{sx:s.ball.x+dx*cap*170,sy:s.ball.y+dy*cap*170,x:s.ball.x,y:s.ball.y}:null);
    // ball
    toWorld(s.ball.x,s.ball.y,Math.max(0,s.ball.z),b3);const gy=lastY;
    const sunk=s.state==='sunk'||s.state==='holed';
    ballM.visible=!sunk&&s.state!=='splash';shadow.visible=ballM.visible;
    const br=api.putt?api.BR()/100:.03;ballM.position.set(b3.x,b3.y+br,b3.z);shadow.position.set(b3.x,gy+.006,b3.z);
    toWorld(hh.cup[0],hh.cup[1],0,c3v);
    // tracer
    if(s.state==='moving'&&shot){
      shot.apex=Math.max(shot.apex,s.ball.z);
      if(!tN){lastT.copy(ballM.position);tN=1}
      const d=lastT.distanceTo(ballM.position),n=Math.min(60,Math.floor(d/.03));
      for(let i=1;i<=n&&tracer.count<TN;i++){v1.lerpVectors(lastT,ballM.position,i/n);mat.makeTranslation(v1.x,v1.y,v1.z);tracer.setMatrixAt(tracer.count++,mat)}
      if(n){lastT.copy(ballM.position);tracer.instanceMatrix.needsUpdate=true}
    }
    // assumed shot guide
    guide.visible=ring.visible=beam.visible=ready;
    if(ready){
      const k=aimA.toFixed(3)+cap.toFixed(2)+s.club+'|'+(s.ball.x|0)+'|'+(s.ball.y|0)+key;
      if(k!==gKey){gKey=k;const a=api.assumed(dx,dy,cap),pts=[],lof=api.CLUBS()[s.club].loft>0;
        if(lof){const g0=gy;toWorld(a.x,a.y,0,v1);const g1=lastY,n=a.pts.length;
          a.pts.forEach((p,i)=>pts.push(new THREE.Vector3(wx(p[1]),g0+(g1-g0)*(i/Math.max(1,n-1))+Math.max(0,p[2])/cur.k+.03,wz(p[0]))));pts.push(new THREE.Vector3(v1.x,g1+.03,v1.z))}
        else for(let i=0;i<=14;i++){toWorld(s.ball.x+(a.x-s.ball.x)*i/14,s.ball.y+(a.y-s.ball.y)*i/14,0,v1);pts.push(new THREE.Vector3(v1.x,v1.y+.03,v1.z))}
        guide.geometry.setFromPoints(pts);guide.computeLineDistances();
        const e=pts[pts.length-1];ring.position.set(e.x,e.y,e.z);beam.position.set(e.x,e.y+.6,e.z);beam.visible=lof;ring.userData.lof=lof}
      beam.visible=!!ring.userData.lof;
    }
    // camera
    const putt=api.CLUBS()[s.club].loft===0,dCup=Math.hypot(hh.cup[0]-s.ball.x,hh.cup[1]-s.ball.y);
    let fov=58,rate=7;
    if(intro){intro+=dt/3.2;const u=Math.min(1,intro),e=u*u*(3-2*u);
      v0.set(c3v.x-M*dy*1.6*z3,0,c3v.z+dx*1.6*z3);v1.set(b3.x-M*dy*.95*z3,0,b3.z+dx*.95*z3);want.lerpVectors(v0,v1,e);
      want.y=b3.y+.38+(c3v.y-b3.y+.5)*(1-e)+2*Math.sin(Math.PI*u);
      look.lerpVectors(c3v,v1.set(b3.x+M*dy*4,b3.y+.15,b3.z-dx*4),e);rate=30;if(u>=1)intro=0}
    else if(s.state==='moving'||s.state==='splash'){
      const sp=Math.hypot(s.vel.x,s.vel.y),ux=sp>30?s.vel.x/sp:dx,uy=sp>30?s.vel.y/sp:dy,near=!s.fly&&dCup<170;
      want.set(b3.x-M*uy*(near?.8:1.25)*z3,b3.y+(near?.34:.42)*z3*z3,b3.z+ux*(near?.8:1.25)*z3);look.copy(b3);if(near){look.lerp(c3v,.4);fov=46}
      rate=s.fly?2.6:3.2;
    }else if(sunk){want.set(c3v.x-M*dy*.9*z3,c3v.y+.4*z3,c3v.z+dx*.9*z3);look.copy(c3v);fov=44;rate=3}
    else{const bk=putt?.7:.95,ht=putt?.3:.38;want.set(b3.x-M*dy*bk*z3,b3.y+ht*z3*z3,b3.z+dx*bk*z3);look.set(b3.x+M*dy*4,b3.y+(api.putt?-.95:putt?.02:.22),b3.z-dx*4);if(putt&&dCup<200)fov=50;rate=9}
    const gc=ground(want.x,want.z);if(want.y<gc+.16)want.y=gc+.16;lastY=gy;
    const kf=1-Math.exp(-rate*dt);camPos.lerp(want,kf);camLook.lerp(look,1-Math.exp(-(rate+4)*dt));
    cam.position.copy(camPos);cam.lookAt(camLook);
    if(Math.abs(cam.fov-fov)>.05){cam.fov+=(fov-cam.fov)*(1-Math.exp(-3*dt));cam.updateProjectionMatrix()}
    const dc=cam.position.distanceTo(ballM.position);ballM.scale.setScalar(br/.03*Math.max(1,Math.min(7,dc/(api.putt?4:2.4))));shadow.scale.setScalar(br/.03*Math.max(1,Math.min(5,dc/(api.putt?4:3))));
    R.render(scene,cam);
    // HUD
    const c=api.CLUBS()[s.club];setTxt('fpClubN',c.name);setTxt('fpClubD',(putt?'Assumed Roll ':'Assumed Carry ')+api.dist(api.maxCarry(s.club)*(putt?1:1)));setTxt('fpLie',api.lie()+' · Pin '+api.dist(dCup));
    const wd=hh.wind||[0,0],wm=api.mph(wd[0]);setTxt('fpWindV',wd[0]>20?wm+' mph':'Calm');$('fpWindA').style.transform=`rotate(${M*(wd[1]-aimA)*180/Math.PI}deg)`;$('fpWindA').style.opacity=wd[0]>20?1:.25;
    $('fpMeter').firstElementChild.style.height=Math.round(cap*100)+'%';setTxt('fpPow',Math.round(cap*100)+'%');
    const show=ready&&!sunk;for(const id of['fpPad','fpMeter','fpPow','fpTurn'])$(id).style.visibility=show?'visible':'hidden';
    const m=s.msg,me=$('fpMsg');if(m){me.hidden=false;me.classList.toggle('next',!!m.next);setTxt2(me.firstElementChild,m.text||'');setTxt2(me.lastElementChild,m.sub||'');me.lastElementChild.style.display=m.sub?'':'none'}else me.hidden=true;
    if(cardT>0&&(cardT-=dt)<=0)$('fpShot').hidden=true;if(strokeT>0&&(strokeT-=dt)<=0)$('fpStroke').hidden=true;
  }
  const setTxt2=(e,v)=>{if(e.textContent!==v)e.textContent=v};
  const out={frame};
  if(window.__MG_FPDBG)window.__fp={get st(){return{lineClear,aimA,cap,intro,active,loaded:!!cur&&cur.key===wantKey,tracer:tracer.count,cam:cam.position.toArray(),ball:ballM.position.toArray()}},swing:(p,a)=>swing(p,a||0,{bx:0,by:40,fx:0,fy:-40}),setAim:a=>aimA=a,skip:()=>intro=0};
  return out;
}
