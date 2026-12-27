// Small things near the player: grass blades, divots and ball marks, flying turf and sand, rain, and the ball itself.
import * as T from './three.module.js'
import {planted} from './plant.js'
import {dress,noiseGLSL,skyGLSL,finish} from './look.js'
const {sin,cos,sqrt,PI,max,min,floor,hypot}=Math,tau=PI*2

// ---------- grass ----------
// One tuft of seven blades, planted tens of thousands of times around the ball by the graphics card.
function tuft(){
 const p=[],up=[],n=7;let s=5;const r=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
 for(let i=0;i<n;i++){
  const a=i/n*tau+r(),q=.004+.024*r(),x=cos(a)*q,z=sin(a)*q,t=r()*tau,w=.00135+.0008*r(),tall=.55+.6*r(),lean=(.25+.5*r())*tall,wx=cos(t)*w,wz=sin(t)*w,lx=cos(a)*lean,lz=sin(a)*lean
  // x and z spread in metres; y and lean are shares of the blade height.
  p.push(x-wx,0,z-wz,x+wx,0,z+wz,x,tall,z);up.push(0,0,0,0,0,0,lx,lz,1)
 }
 return {p:new Float32Array(p),lean:new Float32Array(up)}
}
export function grassPatch(look){
 const mat=new T.ShaderMaterial({lights:true,side:T.DoubleSide,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...look.uniforms},
  vertexShader:`
   #include <common>
   #include <shadowmap_pars_vertex>
   attribute vec3 lean;attribute vec4 plant,coat;varying vec3 pos,tint;varying float up;uniform vec2 gustv;uniform float clock;
   void main(){
    vec3 objectNormal=vec3(0.,1.,0.);
    #include <defaultnormal_vertex>
    float c=cos(plant.w),s=sin(plant.w),tall=coat.w*(1.-smoothstep(18.,34.,distance(plant.xyz,cameraPosition)));mat2 turn=mat2(c,s,-s,c);up=lean.z;
    // Wider further away, so thin blades do not flicker.
    float away=distance(plant.xyz,cameraPosition),thick=1.+clamp(away-2.5,0.,9.)*.22;
    vec3 transformed=plant.xyz+vec3(turn*(position.xz*thick+lean.xy*tall*.6),position.y*tall).xzy;
    float g=length(gustv),ph=dot(plant.xz,vec2(1.7,2.3));
    transformed.xz+=(gustv*.10*(.6+.4*sin(clock*2.2+ph*.35))+vec2(sin(clock*5.+ph),cos(clock*4.3+ph*1.3))*.035*g)*up*tall;
    #include <project_vertex>
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
    pos=transformed;tint=coat.xyz;
   }`,
  fragmentShader:`
   #include <common>
   #include <packing>
   #include <lights_pars_begin>
   #include <shadowmap_pars_fragment>
   #include <shadowmask_pars_fragment>
   `+noiseGLSL+skyGLSL+`
   varying vec3 pos,tint;varying float up;
   void main(){
    vec3 eye=normalize(cameraPosition-pos);float sun=1.;
    #ifdef USE_SHADOWMAP
     sun=getShadowMask();
    #endif
    sun*=mix(.74,1.,smoothstep(.36,.62,fbm(pos.xz*vec2(1.,-1.)*.006+drift*.6)));
    vec3 alb=tint*mix(.42,1.12,up)*(1.-.22*wet);
    vec3 col=alb*(sunLight*sun*(.16+.80*sunDir.y+.14*up)+mix(groundLight,skyLight,.45+.55*up));
    col+=alb*sunLight*sun*vec3(1.05,1.,.45)*.6*up*pow(max(0.,dot(-eye,sunDir)),3.);
    col+=sunLight*sun*up*up*(.020+.015*wet)*pow(max(0.,dot(normalize(eye+sunDir),vec3(0.,1.,0.))),22.);
    gl_FragColor=vec4(haze(col,pos),1.);`+finish})
 const base=tuft(),shape=new T.InstancedBufferGeometry(),{grass:count,reach}=look.quality,plant=new Float32Array(count*4),coat=new Float32Array(count*4)
 shape.setAttribute('position',new T.BufferAttribute(base.p,3));shape.setAttribute('lean',new T.BufferAttribute(base.lean,3))
 const A=new T.InstancedBufferAttribute(plant,4),B=new T.InstancedBufferAttribute(coat,4);A.setUsage(T.DynamicDrawUsage);B.setUsage(T.DynamicDrawUsage);shape.setAttribute('plant',A);shape.setAttribute('coat',B);shape.instanceCount=0
 const mesh=new T.Mesh(shape,mat);mesh.receiveShadow=true;mesh.frustumCulled=false
 let last=''
 // made: the same tufts, already worked out by the thinking thread.
 mesh.userData.at=(h,b,made)=>{
  const key=b.x+' '+b.d;if(key===last)return;last=key
  const g=made??planted(h,b,{count,reach});plant.set(g.plant);coat.set(g.coat);shape.instanceCount=g.n;A.needsUpdate=B.needsUpdate=true
 }
 return mesh
}

// ---------- marks and flying bits ----------
function markPicture(kind){
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');let s=7;const r=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
 const dab=(a,b,q,col)=>{x.fillStyle=col;x.beginPath();x.arc(a,b,q,0,7);x.fill()}
 if(kind==='divot'){for(let k=0;k<260;k++){const u=r()*2-1,v=r()*2-1;if(u*u+v*v>1)continue;dab(64+u*24,64+v*50,2+r()*5,['#3a2a18','#4b3821','#2c2013','#5b4a2a'][floor(r()*4)])}for(let k=0;k<90;k++){const a=r()*7;dab(64+cos(a)*26,64+sin(a)*52,1+r()*3,r()<.5?'#41602a':'#59752f')}}
 else if(kind==='pitch'){for(let k=0;k<120;k++){const a=r()*7,q=sqrt(r())*22;dab(64+cos(a)*q,64+sin(a)*q,2+r()*4,r()<.5?'#33401c':'#4a4a28')}for(let k=0;k<70;k++){const a=r()*7;dab(64+cos(a)*27,64+sin(a)*27,2+r()*3,'#8db05a')}}
 else{const g=x.createRadialGradient(64,64,4,64,64,60);g.addColorStop(0,'rgba(70,52,28,.75)');g.addColorStop(.55,'rgba(90,70,40,.45)');g.addColorStop(.72,'rgba(255,240,205,.5)');g.addColorStop(1,'rgba(255,240,205,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
const SIZE={divot:[.13,.26],pitch:[.085,.085],crater:[.34,.42]},BITS=64
export function groundMarks(look){
 const group=new T.Group(),mats={},old=[],plane=new T.PlaneGeometry(1,1)
 for(const k of Object.keys(SIZE))mats[k]=dress(new T.MeshLambertMaterial({map:markPicture(k),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),look)
 const geo=new T.BufferGeometry(),pos=new Float32Array(BITS*3),bits=Array.from({length:BITS},()=>({p:new T.Vector3(),v:new T.Vector3()}));geo.setAttribute('position',new T.BufferAttribute(pos,3))
 const dots={turf:new T.PointsMaterial({color:0x4d4a22,size:.034}),sand:new T.PointsMaterial({color:0xe6cf9b,size:.022}),water:new T.PointsMaterial({color:0xdcecf2,size:.05,transparent:true,opacity:.8})}
 const cloud=new T.Points(geo,dots.turf);cloud.frustumCulled=false;cloud.visible=false;group.add(cloud);let born=-1,seen=0,floorY=0
 return {group,extra:[plane,geo,...Object.values(dots)],
  mark(kind,h,x,d,aim=0){
   const m=new T.Mesh(plane,mats[kind]),e=.12,y=h.height(x,d),n=new T.Vector3((h.height(x-e,d)-h.height(x+e,d))/(2*e),1,(h.height(x,d+e)-h.height(x,d-e))/(2*e)).normalize()
   m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);m.rotateZ(-aim);m.scale.set(...SIZE[kind],1);m.position.set(x,y+.004,-d);m.receiveShadow=true;m.renderOrder=2;group.add(m);old.push(m);if(old.length>40)group.remove(old.shift())
  },
  burst(kind,h,x,d,aim,power,now){
   cloud.material=dots[kind];born=seen=now;floorY=h.height(x,d);cloud.visible=true
   for(const b of bits){const s=power*(.35+Math.random()*.9),a=aim+(Math.random()-.5)*(kind==='water'?6:.9),u=(kind==='water'?1.6:1)*(.9+Math.random()*1.7)*power*.62;b.p.set(x,floorY+.02,-d);b.v.set(sin(a)*s,u,-cos(a)*s)}
  },
  tick(now){
   if(!cloud.visible)return;const dt=min(.05,max(0,now-seen));seen=now;if(now-born>1.3){cloud.visible=false;return}
   bits.forEach((b,i)=>{b.v.y-=9.8*dt;b.v.multiplyScalar(1-.9*dt);b.p.addScaledVector(b.v,dt);if(b.p.y<floorY){b.p.y=floorY;b.v.set(0,0,0)}b.p.toArray(pos,i*3)});geo.attributes.position.needsUpdate=true
  }}
}

// ---------- rain ----------
export function rainfall(look){
 const n=look.quality.rain,p=new Float32Array(n*6),e=new Float32Array(n*2);let s=99;const r=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
 for(let i=0;i<n;i++){const v=[r()*26,r()*14,r()*26];p.set([...v,...v],i*6);e[i*2+1]=1}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('end',new T.BufferAttribute(e,1))
 const m=new T.LineSegments(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:look.uniforms,
  vertexShader:`attribute float end;uniform float clock;uniform vec2 gustv;varying float a;
   void main(){vec3 fall=vec3(gustv.x*.9,-9.,gustv.y*.9);vec3 p=position+fall*clock;vec3 c=cameraPosition;
    p=mod(p-c,vec3(26.,14.,26.))-vec3(13.,6.,13.)+c;p+=fall*.030*end;float d=length(p-c);a=(1.-smoothstep(5.,13.,d))*smoothstep(.6,2.,d)*mix(.5,.05,end);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying float a;void main(){gl_FragColor=vec4(vec3(.82,.88,.92),a*.55);}`}));m.frustumCulled=false;m.renderOrder=20;return m
}

// ---------- the ball ----------
// 332 dimples spread evenly, drawn into a picture of surface directions.
function dimples(){
 const W=1024,H=512,N=332,data=new Uint8Array(W*H*4),R=.076,pts=Array.from({length:N},(_,i)=>{const y=1-(i+.5)/N*2,a=i*2.399963;return [cos(a)*sqrt(1-y*y),y,sin(a)*sqrt(1-y*y)]})
 const rows=[];for(const q of pts){const b=floor((1-q[1])*20);for(let k=b-3;k<=b+3;k++)(rows[k]??=[]).push(q)}
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  // Same layout as SphereGeometry: x = -cos(phi) sin(theta), z = sin(phi) sin(theta).
  const ph=(i+.5)/W*tau,th=(1-(j+.5)/H)*PI,n=[-cos(ph)*sin(th),cos(th),sin(ph)*sin(th)];let best=9,q
  for(const c of rows[floor((1-n[1])*20)]??[]){const d=(n[0]-c[0])**2+(n[1]-c[1])**2+(n[2]-c[2])**2;if(d<best){best=d;q=c}}
  const d=sqrt(best);if(d<R){const f=1.05*sin(d/R*PI*.93)*(d/R)**.4/max(d,1e-5);for(let k=0;k<3;k++)n[k]+=(q[k]-n[k])*f*.42}
  const l=hypot(...n),o=(j*W+i)*4;for(let k=0;k<3;k++)data[o+k]=(n[k]/l*.5+.5)*255;data[o+3]=255
 }
 const t=new T.DataTexture(data,W,H);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t
}
export function golfBall(){
 const m=new T.Mesh(new T.SphereGeometry(.04,48,32),new T.MeshPhysicalMaterial({color:0xf4f4f1,roughness:.34,clearcoat:.55,clearcoatRoughness:.12,normalMap:dimples(),normalMapType:T.ObjectSpaceNormalMap,envMapIntensity:.8,emissive:0x15171a}))
 // A fine alignment stripe makes the true roll and spin axis visible in the cup camera.
 const logo=document.createElement('canvas');logo.width=256;logo.height=256
 const g=logo.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,256,256)
 g.fillStyle='#244d45';g.fillRect(0,125,256,6)
 g.fillStyle='#c89437';g.fillRect(0,121,256,2);g.fillRect(0,133,256,2)
 m.material.map=new T.CanvasTexture(logo);m.material.map.colorSpace=T.SRGBColorSpace
 m.castShadow=true;return m
}
