import * as T from './three.module.js';
import {dress,skyDome} from './look.js';
import {turfMaterial} from './turf.js';
import {margins} from './edges.js';
import {forest} from './trees.js';
import {grassPatch,groundMarks,rainfall} from './details.js';
import {windAt} from './physics-real.js';
import {hollows} from './traps.js';

// Local, seeded assets. Replaying a hole keeps the same treeline and landmarks.
const tau=Math.PI*2, clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const C=c=>new T.Color(c), V=(x,y,z)=>new T.Vector3(x,y,z);
function geometry(p,c,idx){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  if(c)g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  if(idx)g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// look comes from makeLook: light, sky, haze and quality for this round's weather.
const environments=new WeakMap();
export function scenery(scene,h,look,renderer){
  const root=new T.Group(), resources=new Set();
  const {x0,x1,d0,d1}=h.box, wide=x1-x0, long=d1-d0, cx=(x0+x1)/2, flat=!!h.flat, end=d1, mid=h.len*.5, sun=look.dir;
  let seed=(91423+h.i*2731)>>>0;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*rand();
  const add=o=>{root.add(o);return o};
  const mesh=(g,m)=>add(new T.Mesh(g,m));
  // Layer 1 is what still water reflects.
  const seen=o=>{o.traverse(q=>q.layers.enable(1));return o};
  scene.add(root);
  seen(add(look.hemi));seen(add(look.sun));add(look.sun.target);
  const [tone,thick]={clear:[[.62,.66,.73],[.16,.34,.42]],wind:[[.56,.60,.67],[.20,.38,.46]],dusk:[[.86,.62,.58],[.10,.26,.40]],rain:[[.42,.46,.50],[.66,.72,.70]]}[look.sky]??[[1,1,1],[.2,.3,.4]];
  const far=[0,1,2].map(i=>new T.Color(...tone).multiply(C([0xffffff,0xf0f6e8,0xd8e4b8][i]))),air=new T.Color(...look.mood.horizon).multiplyScalar(.86);
  const sky=seen(add(skyDome(look)));
  // Reflections on the ball and club come from this sky over a green ground.
  let around=environments.get(renderer);
  if(!around||around.weather!==look.sky){
    around?.dispose();
    const pmrem=new T.PMREMGenerator(renderer),small=new T.Scene(),dome=skyDome(look),lawn=new T.Mesh(new T.CircleGeometry(60,24).rotateX(-Math.PI/2).translate(0,-1,0),new T.MeshBasicMaterial({color:new T.Color(.07,.14,.03)}));
    small.add(dome,lawn);around=pmrem.fromScene(small,.02,.1,100);around.weather=look.sky;environments.set(renderer,around);
    pmrem.dispose();for(const o of [dome,lawn]){o.geometry.dispose();o.material.dispose()}
  }
  scene.environment=around.texture;
  // Serrated granite massifs and the nearer, forested foothills.
  for(let band=flat?2:0;band<3;band++){
    const n=band===0?1408:640, rows=band===0?52:19;
    const p=[],idx=[],c=[],phase=range(0,tau);
    const radii=[1480,915,655],peaks=flat?[0,0,h.land?.hills??21]:[307,132,62];
    const centerZ=-mid,rugged=h.land?Math.min(1,h.land.hills/21):1; // low land has a smooth skyline
    for(let j=0;j<=rows;j++){
      const u=j/rows;
      for(let i=0;i<=n;i++){
        const a=(i%n)/n*tau, b=a+phase+.09*(1-u)*Math.cos(a*13);
        const broad=.79+.19*Math.cos(b*4)+.12*Math.sin(b*7)+.07*Math.cos(b*11)+.05*Math.sin(b*31)+.021*Math.cos(b*68);
        const crag=.13*Math.abs(Math.sin(17*b))+.06*Math.sin(27*b)+.029*Math.cos(72*b)+.018*Math.cos(144*b)+.012*Math.sin(316*b)+.008*Math.cos(570*b);
        const y=-58*(1-u)+peaks[band]*u*(broad+crag*(band?.82:1))+rugged*(range(-1,1)*(band?2.2:4)+(band===2?Math.sin(a*151)*2+Math.sin(a*244)*1.8:0));
        const r=radii[band]*(.74+.24*u+.033*Math.sin(7*b)+.014*Math.sin(23*b)+.009*Math.cos(99*b));
        p.push(Math.sin(a)*r,y,centerZ-Math.cos(a)*r);
        if(i&&j){
          const k=p.length/3-1;
          idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
        }
      }
    }
    const g=geometry(p,null,idx),normal=g.attributes.normal;
    for(let i=0;i<p.length/3;i++){
      const v=V().fromBufferAttribute(normal,i);
      const altitude=p[i*3+1]/peaks[band];
      const light=clamp(.28+v.dot(sun)*.68+range(-.055,.055));
      const col=C([0x53687e,0x325a72,0x174c46][band]).lerp(C([0xc4b39f,0x638e93,0x537c55][band]),light);
      if(!band){
        const snow=clamp((altitude+.3*v.y+range(-.082,.082)-.86)*7);
        col.lerp(C(0xc7dbe9).lerp(C(0xfffdf1),light),snow);
      }
      if(band===2)col.multiplyScalar(.74+.16*Math.cos(p[i*3]*.19)+range(.01,.29));
      if(!band)col.multiplyScalar(.92+.08*Math.sin(p[i*3]*.45+altitude*33)+.12*Math.cos(p[i*3]*.064+altitude*19));
      if(h.sky==='dusk')col.lerp(C(0xffa164),.06+light*.27);
      // Air between here and there, thicker near the ground.
      col.multiply(far[band]).lerp(air,clamp(thick[band]*.78+Math.max(0.,.50-altitude)*.16,.045,.65));
      c.push(...col.toArray());
    }
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    seen(mesh(g,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide})));
  }

  // Tree shade drawn on the ground. Red: soft shade under the crown. Green: the cast shadow, used where live shadows end.
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=1536;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,768,1536);
  ctx.scale(768/wide,1536/long);ctx.translate(-x0,-d0);ctx.globalCompositeOperation='multiply';
  function shade(x,d,w,l,rot,alpha,channel){
    const rgb=channel?'255,0,255,':'0,255,255,';
    ctx.save();ctx.translate(x,d);ctx.rotate(rot);ctx.scale(w,l);
    const gr=ctx.createRadialGradient(0,0,0,0,0,1);
    gr.addColorStop(0,'rgba('+rgb+alpha+')');gr.addColorStop(.64,'rgba('+rgb+alpha*.76+')');gr.addColorStop(1,'rgba('+rgb+'0)');
    ctx.fillStyle=gr;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  for(const t of h.trees){
    const r=t.wide??t.r;
    shade(t.x,t.d,r*1.5,r*1.4,0,.62,0);
    if(look.mood.wet)continue;
    for(let j=1;j<=6;j++){
      const f=Math.min(j*.14*t.h/sun.y,60)*Math.hypot(sun.x,sun.z),a=Math.atan2(sun.x,sun.z),top=flat?1.15:1.5-j*.16;
      shade(t.x-f*Math.sin(a),t.d+f*Math.cos(a),r*top,r*top*1.15,0,.5,1);
    }
  }
  const shadows=new T.CanvasTexture(canvas);
  shadows.flipY=false;resources.add(shadows);
  const info=new Float32Array(1024*4);
  for(let i=0;i<1024;i++){
    const d=i*long/1023+d0;
    info.set([h.center(d),h.width(d),0,1],i*4);
  }
  const fair=new T.DataTexture(info,1024,1,T.RGBAFormat,T.FloatType);
  fair.needsUpdate=true;resources.add(fair);
  // Surveyed holes carry their outlines as distance maps instead of ellipses.
  function zoneMaps(){
    if(!h.fields)return {};
    const f=h.fields,w=h.mesh.w,n=h.mesh.n,half=T.DataUtils.toHalfFloat;
    const map=(list)=>{
      const a=new Uint16Array(w*n*4);
      for(let i=0;i<w*n;i++)for(let k=0;k<4;k++)a[i*4+k]=list[k]?half(list[k][i]):0;
      const t=new T.DataTexture(a,w,n,T.RGBAFormat,T.HalfFloatType);
      t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;resources.add(t);return {value:t};
    };
    return {zoneMap:map([f.fair,f.tee,f.green,f.sand]),waterMap:map([f.water])};
  }
  // Still water: the scene drawn again from below the surface, at half size, on High.
  const ponds=h.fields?pools():h.water.map(q=>({x:q.x,d:q.d,y:h.height(q.x,q.d)}));
  // Each separate stretch of water on a grid, largest first. Ponds of one hole can stand at different heights.
  function pools(){
    const {water}=h.fields,{e,w,cell}=h.mesh,first=water.findIndex(v=>v<0);if(first<0)return [];
    const seen=new Uint8Array(water.length),out=[];
    for(let s=first;s<water.length;s++){
      if(seen[s]||water[s]>=0)continue;const todo=[s];seen[s]=1;let n=0,x=0,d=0,y=0;
      while(todo.length){const k=todo.pop(),a=k%w;n++;x+=a;d+=(k-a)/w;y+=e[k];for(const [j,ok] of [[k+1,a<w-1],[k-1,a>0],[k+w,true],[k-w,true]])if(ok&&water[j]<0&&!seen[j]){seen[j]=1;todo.push(j)}}
      if(n>8)out.push({n,x:x0+x/n*cell,d:d0+d/n*cell,y:y/n});
    }
    return out.sort((a,b)=>b.n-a.n);
  }
  const mirrored=look.quality.mirror&&ponds.length?{target:new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,samples:0}),cam:new T.PerspectiveCamera()}:null;
  const turf=turfMaterial(h,look,{shadows,layout:fair,zones:zoneMaps()});
  function land(g,apron=false){
    const p=g.attributes.position,grid=apron?null:h.mesh?.e;
    // Shade inside bunkers and under pond banks, worked out from the ground itself.
    if(grid&&(h.fields||h.depths))g.setAttribute('hollow',new T.BufferAttribute(hollows(h,sun),2));
    if(grid){for(let i=0;i<p.count;i++)p.setY(i,grid[i])}else
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),d=-p.getZ(i);
      const outside=Math.max(0,x0-x,x-x1,d0-d,d-end);
      const rise=flat?0:outside*(.15+.077*Math.cos(x*.043+d*.031)+.04*Math.sin(d*.154-x*.12));
      p.setY(i,h.height(clamp(x,x0,x1),clamp(d,d0,end))+(apron?rise-.18:0));
    }
    p.needsUpdate=true;
    g.computeVertexNormals();g.computeBoundingSphere();
    mesh(g,turf).receiveShadow=true;
  }
  land(new T.PlaneGeometry(wide,long,h.mesh?h.mesh.w-1:wide,h.mesh?h.mesh.n-1:long).rotateX(Math.PI/2).translate(cx,0,-(d0+d1)/2));
  // Slope the outer approach up to the foot of the forest.
  for(const [x,d,w,l] of [[x0-115,mid,234,long+470],[x1+115,mid,234,long+470],[cx,d0-114,wide,230],[cx,end+114,wide,230]]){
    land(new T.PlaneGeometry(w,l,Math.ceil(w/6),Math.ceil(l/6)).rotateX(-Math.PI/2).translate(x,0,-d),true);
  }
  const trees=h.trees.map(t=>({...t,near:true}));
  const wild=h.land;
  for(let j=0;j<(wild?.wild??900);j++){
    let x=range(x0-134,x1+134),d=range(d0-105,end+120);
    if(x>x0-2&&x<x1+2&&d>d0-3&&d<end+3)continue;
    const outside=Math.max(0,x0-x,x-x1,d0-d,d-end);
    if(outside<(flat?5:16))continue;
    const base=h.height(clamp(x,x0,x1),clamp(d,d0,end));
    if(flat){
      if(h.lie(clamp(x,x0,x1),clamp(d,d0,end))==='water')continue;
      if(wild){const s=range(...wild.size),fir=rand()<wild.fir;if(h.lie(clamp(x,x0,x1),clamp(d,d0,end))!=='sand')trees.push({x,d,h:s,r:s*.2,wide:s*(fir?.26:.36),fir,y:base-.3,near:outside<26});continue}
      const palm=rand()<.4,s=range(.7,1.5);trees.push({x,d,h:(palm?9.1:9.5)*s,r:3*s,wide:(palm?3.27:4.7)*s,palm,y:base-.3,near:outside<26});continue;
    }
    const rise=outside*(.15+.077*Math.cos(x*.043+d*.031)+.04*Math.sin(d*.154-x*.12));
    trees.push({x,d,h:range(10,27),r:range(1.9,3.8),y:base+rise-1.6,near:outside<30});
  }
  const wood=seen(add(forest(trees,{look,flat,rand,ground:h.height})));
  add(margins(h,look));
  const blades=add(grassPatch(look)),marks=groundMarks(look);add(marks.group);for(const r of marks.extra)resources.add(r);
  if(look.mood.wet)add(rainfall(look));

  // Cup, striped flagstick and a two-sided cloth flag.
  const px=h.pin.x,pd=h.pin.d,py=h.height(px,pd);
  function simple(g,color,x,y,d,rough=.6){
    const m=mesh(g,dress(new T.MeshStandardMaterial({color,roughness:rough}),look));
    m.position.set(x,y,-d);m.castShadow=m.receiveShadow=true;return m;
  }
  // Cut through the green in turf.js, then recess a dark, two-tone liner in the mesh.
  const liner=(rad,z,len,color)=>{
    const o=simple(new T.CylinderGeometry(rad,rad,len,64,1,true),color,px,py+z,pd,.84)
    o.material.side=T.DoubleSide;o.castShadow=false;return o
  }
  liner(.054,-.008,.028,0x403523)
  liner(.0539,-.066,.089,0xc4d1c7)
  simple(new T.CylinderGeometry(.054,.054,.003,64),0x080d0a,px,py-.109,pd).castShadow=false
  const rim=simple(new T.RingGeometry(.0539,.058,72),0xeee8ce,px,py+.001,pd)
  rim.rotation.x=-Math.PI/2;rim.castShadow=false
  const turfNormal=new T.Vector3((py-h.height(px+.025,pd))/.025,1,(h.height(px,pd+.025)-py)/.025).normalize()
  rim.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),turfNormal)
  const stickParts=[]
  for(let i=0;i<6;i++)
    stickParts.push(seen(simple(new T.CylinderGeometry(.00635,.00635,.4,16),i%2?0xfaf8ee:0x242830,px,py+.2+i*.4,pd,.35)))
  stickParts.push(liner(.00635,-.054,.108,0x242830))
  const cloth=new T.PlaneGeometry(.85,.52,20,6).translate(.425,0,0);
  const flag=seen(mesh(cloth,dress(new T.MeshStandardMaterial({color:0xe3261d,roughness:.75,side:T.DoubleSide,emissive:0x3a0604}),look,{through:.5})));
  stickParts.push(flag)
  function setPin(inCup){
   for(const part of stickParts)part.visible=inCup
  }
  setPin(h.flag!==false)
  flag.castShadow=true;flag.position.set(px,py+2.18,-pd);
  const cp=cloth.attributes.position,original=cp.array.slice(),u=look.uniforms;
  const breeze={x:h.wind.x,d:h.wind.d,gust:h.sky==='wind'?.42:.15,shear:.15,seed:h.i};
  // The same wind model that moves the ball moves the flag, trees, grass, water and rain.
  function tick(t){
    u.clock.value=t;
    const [wx,wd]=windAt(breeze,3,t),power=Math.hypot(wx,wd);
    u.gustv.value.set(wx,-wd);u.drift.value.set(-t*(.004+.0011*h.wind.x),t*(.0016+.0011*h.wind.d));
    flag.rotation.y=Math.atan2(wd,wx||.001);
    const lift=clamp(power/5);
    for(let i=0;i<cp.count;i++){
      const x=original[3*i],y=original[3*i+1],a=x*9.-t*(4+power*1.6)+y*1.5,k=x/.85;
      cp.setXYZ(i,x*(.42+.55*lift)+.02*k*Math.cos(a),y-x*(1-lift)*(.75+.2*Math.sin(t*.9))+x*.03*Math.cos(a),k*(.05+.07*lift)*Math.sin(a)+k*(1-lift)*.05*Math.sin(y*14));
    }
    cp.needsUpdate=true;cloth.computeVertexNormals();marks.tick(t);
  }
  tick(0);
  const at=V(),dir=V(),size=new T.Vector2();
  // Draw the reflection for the pond nearest to where the camera looks.
  const lastEye=V(0,0,0),lastRotation=new T.Quaternion();
  let lastPass=-Infinity,lastFov=0;
  function reflect(camera,above=false){
    wood.userData.focus(camera.position,above);
    if(!mirrored)return;
    const now=performance.now();
    // Reflect at most ten times a second at address, every frame in motion.
    if(now-lastPass<100 && lastEye.distanceToSquared(camera.position)<.00001 && lastFov===camera.fov && Math.abs(camera.quaternion.dot(lastRotation))>.9999999)return;
    lastEye.copy(camera.position);lastRotation.copy(camera.quaternion);lastFov=camera.fov;lastPass=now;
    camera.getWorldDirection(dir);at.copy(camera.position);
    const best=ponds.length<2?ponds[0]:ponds.reduce((a,q)=>{const v=Math.hypot(q.x-at.x-dir.x*60,-q.d-at.z-dir.z*60);return !a||v<a.v?{...q,v}:a},null),{target,cam}=mirrored,y=best.y;
    if(at.y<=y+.05){turf.uniforms.mirrorY.value=-1e4;return}
    renderer.getDrawingBufferSize(size).multiplyScalar(look.quality.mirror).floor();if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y);
    cam.position.set(at.x,2*y-at.y,at.z);cam.up.set(0,1,0).applyQuaternion(camera.quaternion);cam.up.y*=-1;
    cam.lookAt(at.x+dir.x,2*y-at.y-dir.y,at.z+dir.z);cam.projectionMatrix.copy(camera.projectionMatrix);cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);cam.layers.set(1);cam.updateMatrixWorld();
    turf.uniforms.mirrorAt.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    turf.uniforms.mirrorMap.value=target.texture;turf.uniforms.mirrorY.value=y;
    const was=renderer.getRenderTarget(),auto=renderer.shadowMap.needsUpdate;renderer.shadowMap.needsUpdate=false;renderer.setRenderTarget(target);renderer.render(scene,cam);renderer.setRenderTarget(was);renderer.shadowMap.needsUpdate=auto;
  }
  function dispose(){
    scene.remove(root);scene.environment=null;mirrored?.target.dispose();look.sun.dispose();
    root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry)resources.add(o.geometry);
      for(const m of [o.material].flat())if(m){resources.add(m);if(m.map&&!m.map.userData.persistent)resources.add(m.map)}
    });
    for(const r of resources)r.dispose();
    resources.clear();
  }
  return {tick,setPin,dispose,reflect,marks,look,grass:(b,made)=>blades.userData.at(h,b,made),mirror:mirrored?.target??null};
}
