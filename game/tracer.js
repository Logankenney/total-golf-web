import * as T from './three.module.js'
// A depth-tested ribbon in world space. Rebuild only the last half-second of flight.
// All geometry and scratch vectors are reused, including when seeking backwards.
export function tracer(scene){
 const N=42,geo=new T.BufferGeometry(),verts=new T.BufferAttribute(new Float32Array(6*N),3)
 const uv=[],indices=[]
 for(let i=0;i<N;i++){
  uv.push(i/(N-1),0,i/(N-1),1)
  const k=i*2
  if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
 }
 geo.setAttribute('position',verts.setUsage(T.DynamicDrawUsage))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices)
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{fade:{value:1}},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;uniform float fade;
   void main(){
    float x=abs(v.y*2.-1.);
    float core=1.-smoothstep(.09,.28,x);
    vec3 col=mix(vec3(.16,.84,.76),vec3(1.,.8,.32),smoothstep(.15,.85,v.x));
    gl_FragColor=vec4(mix(col,vec3(1.,.98,.8),core*.69),fade*v.x*(.5*pow(1.-x,2.)+.56*core));
   }`})
 const ribbon=new T.Mesh(geo,mat)
 ribbon.frustumCulled=false;ribbon.visible=false;scene.add(ribbon)
 const pos=new T.Vector3(),next=new T.Vector3(),across=new T.Vector3(),view=new T.Vector3()
 function draw(f,t,cam,ball){
  const path=f.result.path,stop=path[f.j-1].t+(path[f.j].t-path[f.j-1].t)*t
  mat.uniforms.fade.value=Math.min(1,stop*5,Math.max(0,(f.result.flightTime-stop)*4))
  ribbon.visible=mat.uniforms.fade.value>.01
  if(!ribbon.visible)return
  let j=f.j
  for(let i=N-1;i>=0;i--){
   const v=i/(N-1),sec=stop-Math.min(.52,stop)*(1-v)
   while(j>1&&path[j-1].t>sec)j--
   const a=path[j-1],b=path[j],u=(sec-a.t)/Math.max(.000001,b.t-a.t)
   pos.set(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u+ball.scale.x*.04,-a.d-(b.d-a.d)*u)
   view.subVectors(cam.position,pos)
   const width=Math.min(.29,view.length()*(.001+.0045*v))
   if(i===N-1)across.set(b.x-a.x,b.y-a.y,a.d-b.d)
   else across.subVectors(next,pos)
   across.cross(view).normalize().multiplyScalar(width)
   verts.setXYZ(2*i,pos.x-across.x,pos.y-across.y,pos.z-across.z)
   verts.setXYZ(2*i+1,pos.x+across.x,pos.y+across.y,pos.z+across.z)
   next.copy(pos)
  }
  verts.needsUpdate=true
 }
 return {draw,hide(){ribbon.visible=false}}
}
