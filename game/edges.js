// Single batched mesh for rough, wildflowers and rushes. Sample the same
// elevation and surface classifications as play, including imported edits.
import * as T from './three.module.js'
import {dress} from './look.js'
export function margins(h,look){
 const group=new T.Group()
 if(!look.quality.solid)return group
 let seed=7331+h.i*643
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const P=[],C=[],B=[],pi=Math.PI,flat=!!h.flat
 const blade=(x,y,z,w,ht,a,c,f,tilt)=>{
  const tx=w*Math.cos(a),tz=w*Math.sin(a)
  P.push(x-tx,y,z-tz,x+tx,y,z+tz,x+tz*tilt,y+ht,z-tx*tilt)
  for(const v of [.28,.46,f])C.push(c.r*v,c.g*v,c.b*v)
  B.push(0,0,ht)
 }
 const colors=(flat?[0x8b9952,0xbcb35d,0x697c41,0x55743f]:[0x809737,0xb1a657,0x829347,0x506a33]).map(x=>new T.Color(x))
 const tips=(flat?[0xfef2bf,0xf1c384,0xffe8db]:[0xd2b1ff,0xffc956,0xf7f4d6]).map(x=>new T.Color(x))
 const count=look.quality.shadow>=3072?1400:740
 for(let i=0;i<count;i++){
  let d=rand()*h.len,x=h.center(d)+(rand()<.5?-1:1)*(h.width(d)+4+rand()*19)
  if(i%3===0&&h.trees.length){const t=h.trees[Math.floor(rand()*h.trees.length)];x=t.x+rand()*6-3;d=t.d+rand()*6-3}
  if(i%5===1&&h.water.length){const lake=h.water[i%h.water.length],a=rand()*pi*2;x=lake.x+Math.cos(a)*(lake.rx+.8);d=lake.d+Math.sin(a)*(lake.rd+.8)}
  if(h.lie(x,d)!=='rough'||Math.hypot(x-h.pin.x,d-h.pin.d)<19)continue
  const rush=flat&&h.toWater?.(x,d)<2.4,ht=(rush?.82:.18)+rand()*(rush?.45:.38),c=colors[Math.floor(rand()*4)]
  const tip=tips[Math.floor(rand()*3)],flower=rand()<.17
  for(let j=0;j<13;j++){
   const a=rand()*pi*2,r=rand()*.64,X=x+Math.sin(a)*r,Z=-d+Math.cos(a)*r,Y=h.height(X,-Z)-.022,H=ht*(.38+rand()*.8)
   blade(X,Y,Z,.018+rand()*.028,H,a,c,1.25,rand()*5)
   if(flower&&j%3===0)blade(X,Y+H*.68,Z,.033,.16,a+.25,tip,1.75,1.3)
  }
 }
 if(P.length){
  const g=new T.BufferGeometry()
  for(const [k,v,n] of [['position',P,3],['color',C,3],['bend',B,1]])g.setAttribute(k,new T.Float32BufferAttribute(v,n))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,dress(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),look,{sway:.048,through:.35}))
  mesh.receiveShadow=true;group.add(mesh)
 }
 return group
}
