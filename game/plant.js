// Where the grass tufts around the ball stand. No drawing here, so the thinking thread can work it out ahead of time (thinker.js).
import {TRAPS} from './traps.js'
const {sin,cos,PI}=Math,tau=PI*2
// Tufts follow the real lie, and the band round a bunker is mown. Short turf gets short blades; greens and sand get none. The same ball position always gives the same tufts.
export function planted(h,b,{count,reach}){
 const plant=new Float32Array(count*4),coat=new Float32Array(count*4)
 let seed=(132431+Math.round(b.x*31+b.d*17))>>>0,u=0;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),range=(a,c)=>a+(c-a)*rand()
 for(let i=0;i<count;i++){
  const a=rand()*tau,rad=.03+reach*rand()**.62,x=b.x+cos(a)*rad,d=b.d+sin(a)*rad,lie=h.lie(x,d)
  if(lie==='sand'||lie==='water'||lie==='green'||lie==='ob')continue
  // Thin out towards the edge so the patch has no visible border.
  if(rad>reach*.7&&rand()<(rad/reach-.7)/.3)continue
  const long=lie==='rough'&&!(h.toSand?.(x,d)<TRAPS.band),dry=long&&rand()<.08,l=range(.72,1.30),c=dry?[.20,.18,.080]:long?[.080,.156,.028]:[.098,.196,.034]
  plant.set([x,h.height(x,d)-.003,-d,rand()*tau],u*4);coat.set([c[0]*l,c[1]*l,c[2]*l,(long?.062:.0155)*range(.7,1.25)*(rad<.12?.45:1)],u*4);u++
 }
 return {plant,coat,n:u}
}
