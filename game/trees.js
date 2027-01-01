// Trees. Close ones are built from a trunk and many small leaf cards; far ones are two or three crossed pictures.
import * as T from './three.module.js'
import {dress} from './look.js'
const tau=Math.PI*2,{sin,cos,floor,min,max,sqrt,PI}=Math
const V=(x,y,z)=>new T.Vector3(x,y,z)
function sheet(size,draw){const c=document.createElement('canvas');c.width=size[0];c.height=size[1];const x=c.getContext('2d');x.lineCap='round';draw(x);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}

// ---------- pictures ----------
// The original crossed spruce, used far away and on Low.
function firPicture(rand,species){
 const range=(a,b)=>a+(b-a)*rand()
 return sheet([384,768],ctx=>{
  ctx.fillStyle='#523c28';ctx.beginPath();ctx.moveTo(183,768);ctx.lineTo(192,3);ctx.lineTo(201,768);ctx.fill();
  const line=(x,y,u,v,w,c)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()};
  line(196,766,192,64,3,'#88744b');
  for(let j=0;j<202;j++){
   const f=1-j/206,y=6+f*range(587,651),side=j%2?1:-1;
   const radius=156*Math.pow(f,.78+species*.05),len=radius*range(.29,1.07),drop=len*range(.08,.53);
   const lit=range(-1,1)+side*.4-f*.66;
   const dark=lit<-.4?'#102d25':'#1b402c',mid=lit<-.35?'#1c432d':lit<.4?'#295637':'#416d43';
   const tip=lit<-.4?'#2d573a':lit<.36?'#457546':'#759846';
   line(192,y,192+side*len,y+drop,range(3,7),dark);
   for(let k=0;k<24;k++){
    const u=k/24,x=192+side*u*len,z=y+drop*u+sin(u*3.14)*len*.07,a=(1-u*.56)*range(11,37)*(.54+.73*f);
    line(x,z,x+side*a,z+range(0,1.2)*a,range(3,9),dark);line(x,z,x+side*a,z-a*range(-.3,.88),range(2,6),mid);
    line(x+side*a*.42,z-2,x+side*a*range(.7,1.3),z-range(4,16),range(.7,2.6),tip);
   }
  }
 })
}
function oakPicture(rand){
 const range=(a,b)=>a+(b-a)*rand()
 return sheet([512,512],ctx=>{
  const line=(p,w,c)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...p[0]);ctx.quadraticCurveTo(...p[1],...p[2]);ctx.stroke()};
  line([[256,512],[250,420],[262,300]],30,'#4c4033');line([[250,512],[244,420],[254,300]],9,'#7b6a55');
  for(const [x,y] of [[120,250],[180,190],[330,185],[400,255]])line([[256,390],[(256+x)/2,330],[x,y]],11,'#46392d');
  const lumps=Array.from({length:46},()=>{const a=rand()*tau,q=sqrt(rand());return [256+cos(a)*q*196,190+sin(a)*q*128,range(38,62)]}).sort((a,b)=>b[1]-a[1]);
  for(const [x,y,s] of lumps)for(let k=0;k<150;k++){
   const a=rand()*tau,q=sqrt(rand())*s,u=x+cos(a)*q,v=y+sin(a)*q*.8,lit=.5-(v-190)/300-(sin(a)*q)/s*.35+range(-.16,.16)+(u-256)/900;
   ctx.fillStyle=lit<.3?'#1f3a22':lit<.5?'#2f5530':lit<.72?'#47733c':'#6d9450';ctx.beginPath();ctx.ellipse(u,v,range(3,7),range(2,4.6),rand()*3,0,7);ctx.fill();
  }
 })
}
function palmPicture(rand){
 const range=(a,b)=>a+(b-a)*rand()
 return sheet([512,512],ctx=>{
  const line=(p,w,c)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...p[0]);ctx.quadraticCurveTo(...p[1],...p[2]);ctx.stroke()};
  line([[262,512],[246,300],[256,76]],17,'#6d5a45');line([[258,512],[243,300],[253,76]],6,'#9a8364');
  for(let k=0;k<23;k++)line([[248,506-k*19],[256,509-k*19],[264,505-k*19]],1.6,'#54442f');
  const fronds=Array.from({length:26},()=>({a:-PI*(.02+.96*rand()),l:range(150,235),lit:rand()})).sort((a,b)=>a.lit-b.lit);
  for(const f of fronds){
   const dx=cos(f.a)*f.l,up=sin(f.a)*f.l*.34,tip=[256+dx,82+up+f.l*.33],mid=[256+dx*.52,60+up*1.15],c=['#24482a','#35663a','#528245','#7aa055'][min(3,floor(f.lit*4))];line([[256,78],mid,tip],3.4,c);
   for(let k=2;k<34;k++){
    const u=k/34,x=(1-u)**2*256+2*u*(1-u)*mid[0]+u*u*tip[0],y=(1-u)**2*78+2*u*(1-u)*mid[1]+u*u*tip[1],len=(1-Math.abs(u-.45))*range(25,40);
    for(const side of [-1,1])line([[x,y],[x+Math.sign(dx)*len*.35,y+side*len*.25],[x+Math.sign(dx)*len*.5+side*3,y+len*(side>0?.85:.3)]],2.6,c);
   }
  }
 })
}
// One branch, seen from above: base at the left, tip at the right.
function spray(rand){
 const range=(a,b)=>a+(b-a)*rand()
 return sheet([256,256],x=>{
  const line=(a,b,c,d,w,s)=>{x.strokeStyle=s;x.lineWidth=w;x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke()}
  const greens=['#20402a','#2c5534','#3a6a3d','#4f8148'];line(0,128,244,128,6,'#4a3a28')
  for(let k=0;k<30;k++){
   const u=k/30,bx=4+u*236,len=(1-u*.72)*range(78,122)*min(1,.45+u*3)
   for(const s of [-1,1]){
    const ex=bx+len*.62,ey=128+s*len*.92;line(bx,128,ex,ey,2.6,'#3d3a26')
    for(let j=0;j<15;j++){const v=j/15,px=bx+(ex-bx)*v,py=128+(ey-128)*v,l=range(9,17)*(1-v*.35),c=greens[min(3,floor(rand()*2+v*2.2))]
     line(px,py,px+l,py+s*l*.25,2.6,c);line(px,py,px+l*.25,py+s*l,2.6,c)}
   }
   line(bx,128,bx+range(10,18),128+range(-13,13),2.8,greens[2])
  }
 })
}
function leaves(rand){
 const range=(a,b)=>a+(b-a)*rand()
 return sheet([256,256],x=>{
  for(let k=0;k<9;k++){x.strokeStyle='#4a3d2d';x.lineWidth=2.4;x.beginPath();x.moveTo(128,128);const a=rand()*tau;x.lineTo(128+cos(a)*92,128+sin(a)*92);x.stroke()}
  for(let k=0;k<430;k++){
   const a=rand()*tau,q=sqrt(rand())*112,lit=rand()*.75+q/112*.3;x.fillStyle=lit<.3?'#2a4a28':lit<.6?'#3a6231':lit<.85?'#4d783a':'#668f45'
   x.beginPath();x.ellipse(128+cos(a)*q,128+sin(a)*q,range(5,9.5),range(2.6,4.4),rand()*3.1,0,7);x.fill()
  }
 })
}
function frond(rand){
 const range=(a,b)=>a+(b-a)*rand()
 return sheet([256,128],x=>{
  const line=(a,b,c,d,w,s)=>{x.strokeStyle=s;x.lineWidth=w;x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke()}
  for(let k=0;k<62;k++){const u=k/62,l=58*sin(min(1,u*2.6+.18)*PI/2)*(1-u*.62);for(const s of [-1,1])line(4+u*244,64,4+u*244+l*.55,64+s*l*range(.85,1),3,['#3b6233','#4d773b','#648d45'][floor(rand()*3)])}
  line(0,64,252,64,4,'#8a9150')
 })
}

// ---------- shapes ----------
// Collects vertices for a trunk (group 0) and leaf cards (group 1).
function builder(){
 const p=[],n=[],uv=[],col=[],bend=[],sets=[[],[]]
 const vert=(a,b,u,v,c,w)=>{p.push(a.x,a.y,a.z);n.push(b.x,b.y,b.z);uv.push(u,v);col.push(c,c,c);bend.push(w);return p.length/3-1}
 return {vert,quad(g,a,b,c,d){sets[g].push(a,b,c,a,c,d)},
  tube(pts,radii,sides,shade=1){
   let last;pts.forEach((c,i)=>{const ring=[];for(let k=0;k<=sides;k++){const a=k/sides*tau,o=V(cos(a),.05,sin(a));ring.push(vert(V(c.x+o.x*radii[i],c.y,c.z+o.z*radii[i]),o.normalize(),k/sides*2,c.y*6,shade,c.y*c.y))}
    if(last)for(let k=0;k<sides;k++)sets[0].push(last[k],ring[k],ring[k+1],last[k],ring[k+1],last[k+1]);last=ring})},
  done(){const g=new T.BufferGeometry();for(const [k,a,s] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',col,3],['bend',bend,1]])g.setAttribute(k,new T.Float32BufferAttribute(a,s))
   g.setIndex([...sets[0],...sets[1]]);g.addGroup(0,sets[0].length,0);g.addGroup(sets[0].length,sets[1].length,1);return g}}
}
// Unit trees: height 1, crown radius about 1.
function firShape(rand){
 const b=builder(),range=(a,c)=>a+(c-a)*rand();b.tube([V(0,-.03,0),V(0,.5,0),V(0,.985,0)],[.085,.05,.006],6,.8)
 for(let j=0;j<17;j++){
  const f=j/17,y=.09+.88*f**.93+range(-.014,.014),L=1.12*(1-f)**.82+.07,num=max(4,Math.round(8-f*4)),turn=rand()*tau
  for(let k=0;k<num;k++){
   const a=turn+k/num*tau+range(-.45,.45),l=L*range(.55,1.18),out=V(cos(a),0,sin(a)),side=V(-sin(a),0,cos(a)),drop=(.045+.075*(1-f))*range(.5,1.5),w=l*.40+.05
   // Two leaves of a shallow roof, so a branch has body from the side too.
   for(const s of [-1,1]){
    let prev;for(let i=0;i<3;i++){
     const u=i/2,yy=y-drop*(u*.55+u*u*.6)+(i===2?.012:0),mid=out.clone().multiplyScalar(l*u),lit=(.45+.55*u)*(.72+.28*f)
     const na=V(out.x*(.35+u*.5),.62,out.z*(.35+u*.5)).normalize(),c=b.vert(V(mid.x,yy+.012,mid.z),na,.02+u*.96,.5,lit,yy*yy+.06*u),nb=na.clone().addScaledVector(side,s*.45).normalize()
     const e=b.vert(V(mid.x+side.x*s*w,yy-.050*(1-f*.6),mid.z+side.z*s*w),nb,.02+u*.96,.5+s*.48,lit*1.08,yy*yy+.09*u)
     if(prev)b.quad(1,prev[0],prev[1],e,c);prev=[c,e]
    }
   }
  }
 }
 return b.done()
}
function oakShape(rand){
 const b=builder(),range=(a,c)=>a+(c-a)*rand();b.tube([V(0,-.03,0),V(.01,.2,.01),V(-.01,.42,0)],[.075,.055,.045],8,.75)
 for(let k=0;k<6;k++){const a=k/6*tau+rand(),r=range(.4,.62);b.tube([V(0,range(.25,.38),0),V(cos(a)*r*.45,range(.44,.5),sin(a)*r*.45),V(cos(a)*r,range(.56,.7),sin(a)*r)],[.034,.024,.010],5,.7)}
 // Lumps of leaves round a wide crown.
 const lumps=Array.from({length:15},(_,k)=>{const a=k*2.4+rand()*.5,r=sqrt((k+.4)/15)*.74;return V(cos(a)*r,.80-r*r*.30+range(-.05,.05),sin(a)*r)})
 for(const c of lumps)for(let k=0;k<13;k++){
  const d=V(rand()-.5,rand()-.36,rand()-.5).normalize(),o=c.clone().add(V(d.x*.24,d.y*.12,d.z*.24)),nn=V(d.x+c.x*.7,d.y*1.1+.35,d.z+c.z*.7).normalize()
  const x=V(rand()-.5,rand()-.5,rand()-.5).cross(d).normalize(),y=d.clone().cross(x),s=range(.15,.22),lit=min(1.15,.42+.55*(o.y-.45)/.45+.25*max(0,d.y)),w=o.y*o.y*.7
  const v=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>b.vert(V(o.x+(x.x*i+y.x*j)*s,o.y+(x.y*i+y.y*j)*s*.5,o.z+(x.z*i+y.z*j)*s),nn,.5+i*.5,.5+j*.5,lit,w));b.quad(1,...v)
 }
 return b.done()
}
function palmShape(rand){
 const b=builder(),range=(a,c)=>a+(c-a)*rand(),at=y=>V(.05*sin(y*2.2),y,.03*y*y),pts=[],rad=[];for(let k=0;k<=9;k++){pts.push(at(k/9*.86-.02));rad.push(.062-.026*k/9+(k?0:.02))}b.tube(pts,rad,8,.85)
 const top=at(.85)
 for(let k=0;k<30;k++){
  const a=k*2.4+range(-.2,.2),rise=range(-.35,1),l=range(.86,1.08),out=V(cos(a),0,sin(a)),side=V(-sin(a),0,cos(a))
  for(const s of [-1,1]){let prev;for(let i=0;i<=5;i++){
   const u=i/5,y=top.y+.10*rise*sin(u*2.1)-.20*u*u*(1.25-rise*.35),r=l*u*(1-.10*u),w=.15*sin(min(1,u*2.4+.25)*PI/2)*(1-u*.55),lit=(.62+.38*max(0,rise))*(.8+.25*u),nn=V(out.x*.4,.8,out.z*.4).addScaledVector(side,s*.4).normalize()
   const c=b.vert(V(top.x+out.x*r,y,top.z+out.z*r),nn,u,.5,lit,.7+u*.55),e=b.vert(V(top.x+out.x*r+side.x*s*w,y-.035*w/.15,top.z+out.z*r+side.z*s*w),nn,u,.5+s*.5,lit,.7+u*.6);if(prev)b.quad(1,prev[0],prev[1],e,c);prev=[c,e]
  }}
 }
 return b.done()
}

// Species share their silhouettes across holes. A tree switches representations
// only after leaving the hysteresis band, using the same position and scale.
const textures=new Map(),LEAFY=new T.Color(0x3f6b2c),FIRRY=new T.Color(0x2c5434)
function imageFor(id,make){
 if(!textures.has(id)){
  let seed=8483;for(const c of id)seed=(seed*33+c.charCodeAt(0))>>>0
  const map=make(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296))
  map.userData.persistent=true;textures.set(id,map)
 }
 return textures.get(id)
}
export function forest(trees,{look,flat,rand,ground}){
 const group=new T.Group(),kinds=5,o=new T.Object3D(),sets=Array.from({length:kinds},()=>[]),jobs=[]
 const sum=look.mood.sun.map((s,i)=>.62*s*(1-look.mood.wet*.3)+look.mood.sky[i])
 const radius=look.quality.shadow>2048?108:76
 for(const t of trees){
  const q=flat&&!t.fir?+!!t.palm:floor(rand()*3),k=flat&&!t.fir?q:2+q
  const tint=new T.Color([0xfffdf0,0xffffff,0xcfdcd6,0xf2ecdc,0xf3e2bd][k]).multiplyScalar(.72+.44*rand())
  const far=new T.Color(...sum).multiply(tint).multiplyScalar(.95)
  // A bush is the crown of a tree twice its height, sunk to the ground.
  const tall=t.bush?t.h:0
  sets[k].push({x:t.x,z:-t.d,y:(t.y??ground(t.x,t.d))-tall,yaw:rand()*tau,w:t.wide??t.r,r:t.wide??t.r*1.12,h:t.h+tall,tint,far,solid:false,near:t.near})
 }
 function instances(g,m,n,shadow){
  const a=new T.InstancedMesh(g,m,n);a.frustumCulled=false;a.castShadow=a.receiveShadow=shadow
  a.instanceMatrix.setUsage(T.DynamicDrawUsage);a.setColorAt(0,new T.Color());a.instanceColor.setUsage(T.DynamicDrawUsage)
  group.add(a);return a
 }
 // Broadleaf, palm, then three kinds of conifer.
 sets.forEach((list,q)=>{const flat=q<2,k=flat?q:q-2
  if(!list.length)return
  let real
  if(look.quality.solid){
   const shape=(flat?[oakShape,palmShape][k]:firShape)(rand),bark=dress(new T.MeshLambertMaterial({color:flat&&k?0x8d7a62:0x5a4836,vertexColors:true}),look,{sway:.05})
   const map=imageFor('needles'+flat+k,flat?(k?frond:leaves):spray)
   const leaf=dress(new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.42,alphaToCoverage:true,side:T.DoubleSide}),look,{sway:flat?(k?.16:.055):.05,through:flat?.55:.30,soft:true})
   real=instances(shape,[bark,leaf],list.length,true)
  }
  const pic=imageFor('trees'+flat+k,flat?(k?palmPicture:oakPicture):r=>firPicture(r,k))
  const mat=dress(new T.MeshBasicMaterial({map:pic,alphaTest:.38,alphaToCoverage:true,side:T.DoubleSide}),look,{})
  const cards=instances(new T.PlaneGeometry(2.32,1).translate(0,.49,0),mat,list.length*2,false)
  // Flat pictures vanish when seen from straight above, so the aerial view draws round crowns in their place.
  const crowns=instances(new T.IcosahedronGeometry(1,1),dress(new T.MeshLambertMaterial({flatShading:true}),look,{}),list.length,false)
  jobs.push((x,z,above)=>{
   let i=0,j=0,c=0
   for(const t of list){
    const dist=(x-t.x)**2+(z-t.z)**2
    const close=real&&t.near&&(above||dist<(radius+(t.solid?9:0))**2)
    t.solid=close;o.position.set(t.x,t.y,t.z)
    if(close){
     o.scale.set(t.r,t.h,t.r);o.rotation.y=t.yaw;o.updateMatrix()
     real.setMatrixAt(i,o.matrix);real.setColorAt(i++,t.tint)
    }else if(above){
     o.position.y+=t.h*.62;o.scale.set(t.w,t.h*.36,t.w);o.rotation.y=t.yaw;o.updateMatrix()
     crowns.setMatrixAt(c,o.matrix);crowns.setColorAt(c++,flat?LEAFY:FIRRY)
    }else{
     const w=flat?t.w/1.16:t.w;o.scale.set(w,t.h,w)
     for(let a=0;a<2;a++){o.rotation.y=t.yaw+a*PI/2;o.updateMatrix();cards.setMatrixAt(j,o.matrix);cards.setColorAt(j++,t.far)}
    }
   }
   for(const m of [cards,real,crowns])if(m){m.count=m===real?i:m===cards?j:c;m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}
  })
 })
 let x=Infinity,z=Infinity,over
 // above: the camera looks straight down on the whole hole.
 group.userData.focus=(p,above=false)=>{if(above===over&&(above||(p.x-x)**2+(p.z-z)**2<36))return;x=p.x;z=p.z;over=above;for(const job of jobs)job(x,z,above)}
 group.userData.focus({x:0,z:0});return group
}
