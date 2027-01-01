// Surveyed courses: a register in courses-<id>/<id>.json and one grid file per finished hole.
// The same grids drive the ground, the bounce, the lie, the shading and the map.
import {active,holeId} from './edits.js'
import {sculpt,collar} from './traps.js'
const {min,max,floor,hypot,sqrt}=Math,clamp=(n,a,b)=>max(a,min(b,n))
const COURSES=['glades','azalea','pacific','links'],FIRST=100 // hole numbers 0 to 19 belong to The Pines; each surveyed course gets the next hundred
const NOW=['glades'] // fetched with the page. The ground of the other courses (about 1 MB a hole) comes in when a hole is opened.
export const courses=[]
const cache=new WeakMap()
let fetcher
const rowOf=i=>{const c=surveyed(i);return c&&{c,h:c.holes[i-c.first]}}
// True when a hole can be worked out now. ready(i) fetches its ground first when it is not here yet.
export const here=i=>{const r=rowOf(i);return !r?.h?.data||!!r.h.buf}
export async function ready(i){
 const {c,h}=rowOf(i)??{};if(!h?.data||h.buf)return
 try{h.buf=await (h.wait??=(async()=>(await fetcher('courses-'+c.id+'/'+h.data)).arrayBuffer())())}finally{h.wait=null}
}
export async function loadCourses(get=async f=>{const r=await fetch(f);if(!r.ok)throw Error('Missing '+f);return r}){
 courses.length=0;fetcher=get
 const books=await Promise.all(COURSES.map(async id=>(await get('courses-'+id+'/'+id+'.json')).json()))
 for(const [n,c] of books.entries()){
  c.first=FIRST*(n+1)
  courses.push(c);if(NOW.includes(c.id))await Promise.all(c.holes.map((h,j)=>ready(c.first+j)))
 }
 return courses
}
export const surveyed=i=>courses.find(c=>i>=c.first&&i<c.first+c.holes.length)
// Signed distance in metres to a group of zones, negative inside. Two passes of an exact squared distance transform.
function field(zone,w,n,ids){
 const inside=new Uint8Array(w*n);for(let i=0;i<inside.length;i++)inside[i]=ids.includes(zone[i])?1:0
 const far=want=>{
  const g=new Float64Array(w*n),m=max(w,n),f=new Float64Array(m),v=new Int32Array(m),z=new Float64Array(m+1)
  for(let i=0;i<g.length;i++)g[i]=inside[i]===want?0:1e12
  const line=(start,step,len)=>{
   for(let q=0;q<len;q++)f[q]=g[start+q*step]
   let k=0;v[0]=0;z[0]=-1e20;z[1]=1e20
   for(let q=1;q<len;q++){let s;while((s=(f[q]+q*q-f[v[k]]-v[k]*v[k])/(2*q-2*v[k]))<=z[k])k--;k++;v[k]=q;z[k]=s;z[k+1]=1e20}
   k=0;for(let q=0;q<len;q++){while(z[k+1]<q)k++;g[start+q*step]=(q-v[k])**2+f[v[k]]}
  }
  for(let x=0;x<w;x++)line(x,w,n);for(let y=0;y<n;y++)line(y*w,1,w)
  return g
 }
 const a=far(1),b=far(0),raw=new Float32Array(w*n),out=new Float32Array(w*n)
 for(let i=0;i<raw.length;i++)raw[i]=clamp(inside[i]?.5-sqrt(b[i]):sqrt(a[i])-.5,-60,60)
 // A light blur rounds the one-metre steps of the source outline.
 for(let y=0;y<n;y++)for(let x=0;x<w;x++){let s=0,k=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const u=x+i,t=y+j;if(u<0||t<0||u>=w||t>=n)continue;const m=(2-Math.abs(i))*(2-Math.abs(j));s+=raw[t*w+u]*m;k+=m}out[y*w+x]=s/k}
 return out
}
// Rounds an outline by averaging its distances with their neighbours, near the line only.
function soften(a,w,n){
 const was=Float32Array.from(a)
 for(let y=1;y<n-1;y++)for(let x=1;x<w-1;x++){const k=y*w+x;if(was[k]<-3||was[k]>3)continue;a[k]=(4*was[k]+2*(was[k+1]+was[k-1]+was[k+w]+was[k-w])+was[k+w+1]+was[k+w-1]+was[k-w+1]+was[k-w-1])/16}
}
// Name of a hole number in the edits: pines-04, glades-15.
export const editId=i=>i<20?holeId('pines',i+1):(c=>c?holeId(c.id,i-c.first+1):null)(surveyed(i))
export function surveyHole(i){
 const c=surveyed(i),r=c?.holes[i-c.first];if(!r)throw Error('No hole '+i)
 const about={i,course:c,name:r.name??'Coming Soon',par:r.par,card:r.yards,soon:!r.data,flat:true,land:c.land,wind:{x:r.wind?.[0]??0,d:r.wind?.[1]??0}}
 if(!r.data)return about
 if(!r.buf)return {...about,len:r.pin[1],pin:{x:r.pin[0],d:r.pin[1]},path:r.path,trees:[],water:[],sand:[],waiting:true}
 const n=r.cols*r.rows,zone=new Uint8Array(r.buf,n*2,n);if(r.buf.byteLength!==n*3)throw Error(r.data+' is not the size the register gives')
 const trees=r.trees.map(([x,d,crown,s,palm,wide,trunk])=>({x,d,r:crown,h:(palm===1?9.1:9.5)*s,wide:wide??(palm===1?3.27:4.7)*s,palm:palm===1,fir:palm===2,bush:!!c.land&&!palm&&s<.34,trunk}))
 const e=active(editId(i));if(e)return editedHole({...about,trees,path:r.path},e,(x,d)=>zoneAt(zone,r.cols,r.rows,r.x0,r.d0,r.cell??1,x,d))
 // Heights are measured from the tee. Water cells show the surface, not the bed:
 // one level for the hole, or each cell's own height when the register gives none.
 const heights=()=>{const raw=new DataView(r.buf),e=new Float32Array(n);for(let k=0;k<n;k++)e[k]=(zone[k]===24&&r.water!=null?r.water:r.min+(r.max-r.min)*raw.getUint16(k*2,true)/65535)-r.tee;return e}
 return gridHole(about,{key:r.buf,cols:r.cols,rows:r.rows,cell:r.cell??1,x0:r.x0,d0:r.d0,zone,heights,pin:r.pin,path:r.path,trees,scale:!!r.cell,traps:r.bunkers??c.bunkers??{}})
}
const zoneAt=(zone,w,n,x0,d0,cell,x,d)=>{const a=Math.round((x-x0)/cell),b=Math.round((d-d0)/cell);return a<0||b<0||a>=w||b>=n?0:zone[b*w+a]}
// A hole from the course editor, saved in resources/edits/. Name, par, wind and trees stay the hole's own. The tee becomes 0, 0.
export function editedHole(base,rec,was=()=>21){
 const q=rec.data,[tx,ty]=q.tee,pin=[q.pin[0]-tx,q.pin[1]-ty],open=[21,22,25,0]
 // A tree goes when the ground under it was turned into something else.
 const trees=base.trees.filter(t=>{const z=zoneAt(q.zone,q.cols,q.rows,q.x0,q.y0,q.cell,t.x,t.d);return open.includes(z)||z===was(t.x,t.d)}).map(t=>({...t,x:t.x-tx,d:t.d-ty}))
 const mid=(q.line.length>1?q.line:(base.path??[]).slice(1,-1)).map(([x,d])=>[x-tx,d-ty]).filter(([x,d])=>hypot(x,d)>4&&hypot(x-pin[0],d-pin[1])>4)
 return Object.assign(gridHole({i:base.i,course:base.course,name:base.name,par:base.par,card:base.card,flat:!!base.flat,land:base.land,wind:{...base.wind}},{key:q,cols:q.cols,rows:q.rows,cell:q.cell,x0:q.x0-tx,d0:q.y0-ty,zone:q.zone,heights:()=>q.e,pin,path:[[0,0],...mid,pin],trees,scale:true,traps:q.flat?{}:undefined}),{edit:rec.key,shift:{x:tx,d:ty}})
}
function gridHole(about,r){
 const w=r.cols,n=r.rows,{x0,d0,cell:s0,zone}=r,x1=x0+(w-1)*s0,d1=d0+(n-1)*s0,pin={x:r.pin[0],d:r.pin[1]}
 // Worked out when the hole is first played, not for every name on the menu.
 let mine;const got=()=>{
  if(mine)return mine;let g=cache.get(r.key);if(g)return mine=g
  const f=ids=>{const a=field(zone,w,n,ids);if(r.scale)for(let k=0;k<a.length;k++)a[k]*=s0;return a}
  g={e:r.heights(),zone,fair:f([2,32]),tee:f([1]),green:f([33,34]),sand:f([23]),water:f([24])}
  // Groomed outlines: no wiggles finer than a metre, and a collar of turf between a green and the sand.
  if(r.traps){for(const a of [g.sand,g.green])for(let r=0;r<(s0<.75?2:1);r++)soften(a,w,n);for(let k=0;k<g.sand.length;k++)g.sand[k]=collar(g.sand[k],g.green[k])}
  // Bunkers and pond banks get their depth here (traps.js). A course editor save from before the sculpting gets it too; later saves keep their own heights.
  if(r.traps)g.e=sculpt({...g,w,n,cell:s0,x0,d0,pin},r.traps)
  cache.set(r.key,g);return mine=g
 }
 const at=(a,x,d)=>{const u=clamp((x-x0)/s0,0,w-1),v=clamp((d-d0)/s0,0,n-1),p=min(w-2,floor(u)),q=min(n-2,floor(v)),k=q*w+p,s=u-p,t=v-q;return (a[k]*(1-s)+a[k+1]*s)*(1-t)+(a[k+w]*(1-s)+a[k+w+1]*s)*t}
 // The same two triangles per cell that are drawn.
 const height=(x,d)=>{const e=got().e,u=clamp((x-x0)/s0,0,w-1),v=clamp((d-d0)/s0,0,n-1),p=min(w-2,floor(u)),q=min(n-2,floor(v)),k=q*w+p,s=u-p,t=v-q;return s+t<=1?e[k]+s*(e[k+1]-e[k])+t*(e[k+w]-e[k]):e[k+w+1]+(1-s)*(e[k+w]-e[k+w+1])+(1-t)*(e[k+1]-e[k+w+1])}
 // Greens and tees of neighbouring holes play as fairway. A penalty strip is played as it lies, so it counts as rough.
 const lie=(x,d)=>{
  if(x<x0||x>x1||d<d0||d>d1)return 'ob'
  const g=got();if(zone[Math.round((d-d0)/s0)*w+Math.round((x-x0)/s0)]===0)return 'ob'
  if(at(g.water,x,d)<0)return 'water';if(at(g.sand,x,d)<0)return 'sand'
  if(at(g.green,x,d)<0)return hypot(x-pin.x,d-pin.d)<45?'green':'fairway'
  if(at(g.tee,x,d)<0)return hypot(x,d)<20?'tee':'fairway'
  if(hypot(x,d)<1.5)return 'tee'
  return at(g.fair,x,d)<0?'fairway':'rough'
 }
 const line=r.path,center=d=>{if(d<=line[0][1])return line[0][0];for(let k=1;k<line.length;k++)if(d<=line[k][1]){const [a,b]=line[k-1],[p,q]=line[k];return a+(p-a)*(d-b)/(q-b||1)}return line.at(-1)[0]}
 return {...about,len:pin.d,pin,center,width:()=>20,height,lie,toWater:(x,d)=>at(got().water,x,d),toSand:(x,d)=>at(got().sand,x,d),trees:r.trees,water:[],sand:[],green:{...pin,rx:13,rd:13},
  box:{x0,x1,d0,d1},get mesh(){return {e:got().e,w,n,cell:s0}},get fields(){return got()},path:line}
}
