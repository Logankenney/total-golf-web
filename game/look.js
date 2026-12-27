// Light, sky, haze and picture quality. Every material on the course takes its sun, sky colour and haze from here.
import * as T from './three.module.js'

// low: no live shadows, flat trees. medium: live shadows, full trees. high: sharper shadows, reflections, dense grass.
export const QUALITY={
 low:{name:'Low',pixels:1,shadow:0,grass:5000,reach:5.5,solid:false,mirror:0,rain:700},
 medium:{name:'Medium',pixels:1.2,shadow:2048,grass:24000,reach:6.5,solid:true,mirror:0,rain:1500},
 high:{name:'High',pixels:1.5,shadow:3072,grass:50000,reach:8.5,solid:true,mirror:.47,rain:2600},
 ultra:{name:'Ultra',pixels:2,shadow:4096,grass:85000,reach:10,solid:true,mirror:.75,rain:3200}
}
// Auto's last resort: Low with a smaller picture.
const SMALL={...QUALITY.low,name:'Low, Smaller Picture',pixels:.75}
export const levelOf=k=>k==='small'?SMALL:QUALITY[k]
const order=['high','medium','low','small']
// Auto starts on High and steps down when the usual frame takes longer than 20 ms. It never steps back up in one session.
export class Governor{
 constructor(limit=20){this.limit=limit;this.gaps=[];this.level='high';this.wait=0}
 // gap: ms since the last frame. The page applies a new level between shots, never during a swing.
 frame(gap,now){
  if(gap>250||gap<=0){this.gaps.length=0;return null}
  if(now<this.wait)return null
  this.gaps.push(gap);if(this.gaps.length<90)return null
  const mid=this.gaps.sort((a,b)=>a-b)[45];this.gaps=[]
  if(mid<=this.limit||this.level==='small')return null
  this.level=order[order.indexOf(this.level)+1];this.wait=now+2500;return this.level
 }
 // A new hole takes a moment to build; those frames do not count.
 pause(now){this.gaps.length=0;this.wait=now+1500}
}

// Linear light values. sun: strength and colour, sky: light from above, ground: light from below.
const MOODS={
 clear:{dir:[.80,.47,-.30],sun:[1.62,1.42,1.10],sky:[.25,.34,.48],ground:[.10,.12,.06],zenith:[.024,.129,.39],horizon:[.58,.742,.86],glow:[1,.86,.62],cover:[.50,.70],lit:[1.25,1.22,1.16],shade:[.50,.58,.70],haze:.00165,exposure:.86,wet:0},
 wind:{dir:[.74,.52,-.36],sun:[1.45,1.30,1.05],sky:[.29,.36,.47],ground:[.10,.12,.06],zenith:[.05,.17,.43],horizon:[.58,.70,.80],glow:[1,.88,.68],cover:[.44,.62],lit:[1.2,1.17,1.12],shade:[.40,.47,.57],haze:.0018,exposure:.86,wet:0},
 dusk:{dir:[.36,.214,-.91],sun:[1.85,.98,.45],sky:[.31,.32,.44],ground:[.09,.08,.05],zenith:[.05,.12,.31],horizon:[.88,.50,.27],glow:[1.3,.62,.24],cover:[.50,.72],lit:[1.5,.78,.44],shade:[.30,.24,.33],haze:.0022,exposure:.95,wet:0},
 rain:{dir:[.35,.85,.30],sun:[.13,.14,.15],sky:[.55,.58,.58],ground:[.12,.14,.09],zenith:[.23,.27,.31],horizon:[.42,.48,.52],glow:[.15,.15,.15],cover:[.28,.62],lit:[.50,.54,.58],shade:[.23,.26,.30],haze:.0024,exposure:1.16,wet:1}
}

export const noiseGLSL=`
uniform sampler2D grain;
uniform float clock;
float n(vec2 p){return texture2D(grain,p/256.).r;}
float fbm(vec2 p){
  mat2 rot=mat2(1.66,1.27,-1.27,1.66);
  float f=.50*n(p); p=rot*p;
  f+=.25*n(p); p=rot*p;
  f+=.13*n(p); p=rot*p;
  #ifdef LITE
   return f+.06;
  #endif
  f+=.07*n(p); p=rot*p;
  return f+.05*n(p);
}
`
export const skyGLSL=`
uniform vec3 sunDir,sunLight,skyLight,groundLight,zenith,horizon,glow,cloudLit,cloudShade;
uniform vec2 cover,drift;
uniform float hazeK,wet;
vec3 clearSky(vec3 ray){
  float y=max(0.,ray.y),s=max(0.,dot(ray,sunDir));
  vec3 col=mix(horizon,zenith,1.-exp(-y*3.6));
  return col+glow*(.10*pow(s,5.)+.26*pow(s,40.));
}
vec3 skyColor(vec3 ray){
  float y=max(0.,ray.y),s=max(0.,dot(ray,sunDir));
  vec3 col=clearSky(ray);
  vec2 p=ray.xz*2.1/(y+.10)+drift;
  float d=fbm(p);
  #ifdef LITE
   float toSun=n(p+normalize(sunDir.xz)*.55)*.5+.25;
  #else
   float toSun=fbm(p+normalize(sunDir.xz)*.55);
  #endif
  float body=smoothstep(cover.x,cover.y,d);
  #ifndef LITE
   float cirrus=smoothstep(.51,.72,fbm(p*vec2(.92,4.3)+drift*.37+3.7));
   col=mix(col,cloudLit,cirrus*.19*smoothstep(.05,.36,y));
  #endif
  float light=clamp(.55+(d-toSun)*3.4-.35*smoothstep(cover.y-.06,cover.y+.14,d),0.,1.);
  vec3 cloud=mix(cloudShade,cloudLit,light)+glow*pow(s,12.)*(1.-body)*.9;
  col=mix(col,mix(horizon,cloud,smoothstep(0.,.22,y)),body*smoothstep(.0,.10,y)*.95);
  return col+glow*(1.-body)*(.24*pow(s,42.)+.76*pow(s,375.)+1.2*pow(s,900.)+14.*smoothstep(.99986,.99995,s));
}
vec3 haze(vec3 col,vec3 at){
  vec3 ray=at-cameraPosition;float d=length(ray);ray/=d;
  float s=max(0.,dot(ray,sunDir)),k=(1.-exp(-d*d*hazeK*hazeK))*(1.-.82*smoothstep(.12,.75,-ray.y));
  return mix(col,horizon*.92+glow*.16*pow(s,6.),k)+glow*.036*pow(s,9.)*smoothstep(28.,190.,d);
}
`
const finish=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`

let grain
function grainTexture(){
 if(grain)return grain
 let seed=91423;const px=Uint8Array.from({length:65536},()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)*256)
 grain=new T.DataTexture(px,256,256,T.RedFormat);grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter
 grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;grain.anisotropy=8;grain.needsUpdate=true;return grain
}

export function makeLook(sky,quality){
 const m=MOODS[sky]??MOODS.clear,q=levelOf(quality),v=a=>new T.Vector3(...a),dir=v(m.dir).normalize()
 const uniforms={grain:{value:grainTexture()},clock:{value:0},drift:{value:new T.Vector2()},gustv:{value:new T.Vector2()},
  sunDir:{value:dir},sunLight:{value:v(m.sun)},skyLight:{value:v(m.sky)},groundLight:{value:v(m.ground)},zenith:{value:v(m.zenith)},horizon:{value:v(m.horizon)},
  glow:{value:v(m.glow)},cloudLit:{value:v(m.lit)},cloudShade:{value:v(m.shade)},cover:{value:new T.Vector2(...m.cover)},hazeK:{value:m.haze},wet:{value:m.wet}}
 // Built-in materials divide by pi, so the lights carry it.
 const sun=new T.DirectionalLight(new T.Color(...m.sun),Math.PI),hemi=new T.HemisphereLight(new T.Color(...m.sky),new T.Color(...m.ground),Math.PI)
 if(q.shadow){
  sun.castShadow=true;sun.shadow.mapSize.set(q.shadow,q.shadow);sun.shadow.bias=-.0003;sun.shadow.normalBias=.035;sun.shadow.radius=2.2;sun.shadow.intensity=1
  const c=sun.shadow.camera;c.near=1;c.far=520
 }
 const right=new T.Vector3(),up=new T.Vector3(),spot=new T.Vector3()
 return {sky,mood:m,quality:q,uniforms,sun,hemi,dir,
  // Keep the shadow box on what the camera sees. Moving in whole texels stops the edges from crawling.
  follow(camera,half){
   if(!q.shadow)return
   camera.getWorldDirection(spot);const flat=Math.max(.15,Math.hypot(spot.x,spot.z)),ahead=half*.8
   spot.set(camera.position.x+spot.x/flat*ahead,camera.position.y,camera.position.z+spot.z/flat*ahead)
   const c=sun.shadow.camera;if(c.right!==half){c.left=c.bottom=-half;c.right=c.top=half;c.updateProjectionMatrix()}
   right.set(dir.z,0,-dir.x).normalize();up.crossVectors(dir,right).normalize();const t=2*half/q.shadow
   const a=spot.dot(right),b=spot.dot(up);spot.addScaledVector(right,Math.round(a/t)*t-a).addScaledVector(up,Math.round(b/t)*t-b)
   sun.target.position.copy(spot);sun.position.copy(spot).addScaledVector(dir,260);sun.target.updateMatrixWorld()
  }}
}

// Course sun, haze and wind on a built-in material. sway: metres of movement at the top, needs a "bend" attribute.
export function dress(material,look,{sway=0,through=0,soft=false}={}){
 material.fog=false
 material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,look.uniforms)
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
   varying vec3 hazeAt;${sway?'attribute float bend;uniform vec2 gustv;uniform float clock;':''}`)
   .replace('#include <project_vertex>',`${sway?`{
     mat4 im=modelMatrix;
     #ifdef USE_INSTANCING
      im=modelMatrix*instanceMatrix;
     #endif
     vec3 root=im[3].xyz;vec3 where=(im*vec4(transformed,1.)).xyz;
     float g=length(gustv),ph=dot(root.xz,vec2(.13,.17));
     vec2 push=gustv*(.55+.45*sin(clock*1.3+ph))+vec2(sin(clock*(2.1+g*.25)+ph*3.+where.y*.6),cos(clock*(1.7+g*.2)+ph*2.+where.x*.5))*(.25+g*.18);
     vec3 move=vec3(push.x,-.12*length(push),push.y)*bend*${sway.toFixed(4)};
     transformed+=(vec4(move,0.)*im).xyz/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]));
    }`:''}
    #include <project_vertex>
    {vec4 w=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     w=instanceMatrix*w;
    #endif
    hazeAt=(modelMatrix*w).xyz;}`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 hazeAt;'+noiseGLSL+skyGLSL)
   .replace('#include <opaque_fragment>',`${through?`{vec3 eye=normalize(hazeAt-cameraPosition);
     outgoingLight+=diffuseColor.rgb*sunLight*${through.toFixed(3)}*pow(max(0.,dot(eye,sunDir)),3.)*vec3(1.1,1.15,.55);}`:''}
    #include <opaque_fragment>
    gl_FragColor.rgb=haze(gl_FragColor.rgb,hazeAt);`)
  // Leaves are lit as part of a round crown, so both sides of a card use the same direction.
  if(soft)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
 }
 material.customProgramCacheKey=()=>['dress',sway,through,soft].join()
 return material
}

export function skyDome(look){
 const sky=new T.Mesh(new T.SphereGeometry(2,24,12),new T.ShaderMaterial({uniforms:look.uniforms,defines:look.quality.solid?{}:{LITE:1},side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 dir;
   void main(){dir=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
  fragmentShader:noiseGLSL+skyGLSL+`varying vec3 dir;
   void main(){gl_FragColor=vec4(skyColor(normalize(dir)),1.);`+finish}))
 sky.frustumCulled=false;sky.renderOrder=1000;return sky
}
export {finish}
