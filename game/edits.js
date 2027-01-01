// Course editor saves. Finds them, checks them and says which one a hole should use. The contract is in EDITS.md.
// Sources: import (a file picked by the player) and built (resources/edits). The newest valid one wins. Nothing here uses the network.
export const HOLES={pines:20,glades:18,azalea:18,pacific:18,links:18,home:9,legends:9,tour:18,garden:18}
export const SOURCE={import:'Imported',built:'Built In'}
export const LIMITS={cells:2e6,text:4e7,span:2000,rise:300,line:400,classic:20000}
const SCULPTED=Date.UTC(2026,11,31) // saves from before this day still have flat bunkers and banks; traps.js shapes them
const MINI=['home','legends','tour','garden'],ZONES=new Set([0,1,2,21,22,23,24,25,31,32,33,34]),{abs,hypot,round,min}=Math
const num=(v,lim=1e6)=>typeof v==='number'&&Number.isFinite(v)&&abs(v)<=lim,int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b
const list=(p,n,lim)=>Array.isArray(p)&&p.length>=n&&p.slice(0,n).every(v=>num(v,lim))
export const isMini=id=>MINI.includes(String(id).split('-')[0])
export function holeId(course,hole){const n=+hole;return Object.hasOwn(HOLES,course)&&int(n,1,HOLES[course])?course+'-'+String(n).padStart(2,'0'):null}
export function readId(id){const m=/^([a-z]+)-(\d\d)$/.exec(id);return m&&holeId(m[1],m[2])}
const need=(ok,why)=>{if(!ok)throw Error(why)}
function bytes(s,n){
 need(typeof s==='string'&&s.length===4*Math.ceil(n/3),'The ground data does not match the grid')
 let b;try{b=atob(s)}catch{throw Error('The ground data cannot be read')}
 need(b.length===n,'The ground data does not match the grid');const a=new Uint8Array(n);for(let i=0;i<n;i++)a[i]=b.charCodeAt(i);return a
}
// Which hole a file is for. Exports from the first editor have no id, only a course slug and a hole number.
export function idOf(j){
 if(j?.id!=null)return typeof j.id==='string'?readId(j.id):null
 if(typeof j?.slug==='string'&&int(j.hole,15,18)&&!isMini(j.slug)&&!/^pines/.test(j.slug))return holeId('glades',j.hole)
 return null
}
// Checks everything the game will use and returns it ready to play. Throws with a plain reason.
export function check(j,id){
 need(j&&typeof j==='object'&&j.format==='golf-hole-edit'&&j.version===1,'Not a course edit file');need(id&&idOf(j)===id,'This file is for another hole')
 const g=j.grid
 need(g&&int(g.cols,2,4000)&&int(g.rows,2,4000)&&num(g.cell)&&g.cell>=.01&&g.cell<=5&&num(g.x0,LIMITS.span)&&num(g.y0,LIMITS.span),'The grid is not valid')
 const n=g.cols*g.rows,x1=g.x0+(g.cols-1)*g.cell,y1=g.y0+(g.rows-1)*g.cell
 need(n<=LIMITS.cells,'The grid is too large');need((g.cols-1)*g.cell<=LIMITS.span&&(g.rows-1)*g.cell<=LIMITS.span,'The grid is not valid')
 need(j.height&&num(j.height.min_m,1e4)&&j.zones,'The ground data is missing')
 const raw=bytes(j.height.data,n*2),zone=bytes(j.zones.data,n);for(const z of zone)if(!ZONES.has(z))throw Error('Unknown area type')
 need(list(j.tee,3,1e4)&&list(j.pin,3,1e4),'The tee or pin is missing')
 const inside=p=>p[0]>=g.x0&&p[0]<=x1&&p[1]>=g.y0&&p[1]<=y1,at=p=>zone[round((p[1]-g.y0)/g.cell)*g.cols+round((p[0]-g.x0)/g.cell)]
 need(inside(j.tee),'The tee is off the course');need(inside(j.pin),'The pin is off the course');need(![0,24].includes(at(j.pin)),'The pin is in water or out of play');need(isMini(id)||![0,24].includes(at(j.tee)),'The tee is in water or out of play')
 need(hypot(j.pin[0]-j.tee[0],j.pin[1]-j.tee[1])>=(isMini(id)?.2:3),'The tee and pin are too close')
 const water=j.water_level??null;need(water===null||num(water,1e4),'The water level is not valid')
 const line=j.fairway??[];need(Array.isArray(line)&&line.length<=LIMITS.line&&line.every(p=>p&&num(p.x,LIMITS.span)&&num(p.y,LIMITS.span)&&(p.w==null||num(p.w,LIMITS.span))),'The fairway line is not valid')
 if(isMini(id))return {id,classic:classic(j.classic)}
 // Heights in metres above the tee, on the ground as drawn.
 const v=new DataView(raw.buffer),e=new Float32Array(n),h=k=>zone[k]===24&&water!==null?water:j.height.min_m+v.getUint16(k*2,true)/1000
 const u=(j.tee[0]-g.x0)/g.cell,t=(j.tee[1]-g.y0)/g.cell,a=min(g.cols-2,Math.floor(u)),b=min(g.rows-2,Math.floor(t)),k=b*g.cols+a,s=u-a,q=t-b
 const zero=s+q<=1?h(k)+s*(h(k+1)-h(k))+q*(h(k+g.cols)-h(k)):h(k+g.cols+1)+(1-s)*(h(k+g.cols)-h(k+g.cols+1))+(1-q)*(h(k+1)-h(k+g.cols+1))
 for(let i=0;i<n;i++){e[i]=h(i)-zero;if(abs(e[i])>LIMITS.rise)throw Error('The ground is too steep to be right')}
 return {id,e,zone,cols:g.cols,rows:g.rows,cell:g.cell,x0:g.x0,y0:g.y0,tee:j.tee.slice(0,2),pin:j.pin.slice(0,2),line:line.map(p=>[p.x,p.y]),flat:Date.parse(j.saved)<SCULPTED}
}
// The fields a mini golf hole takes from an edit, in the classic game's own pixels.
function classic(c){
 const pt=p=>list(p,2,4000),grid=(q,ok)=>q&&int(q.cols,2,LIMITS.classic)&&int(q.rows,2,LIMITS.classic)&&q.cols*q.rows<=LIMITS.classic&&num(q.cell,500)&&q.cell>=4&&pt(q.origin??[0,0])&&Array.isArray(q.data)&&q.data.length===q.cols*q.rows&&q.data.every(ok)
 need(c&&pt(c.start)&&pt(c.cup)&&Array.isArray(c.shape)&&c.shape.length>=3&&c.shape.length<=4000&&c.shape.every(pt),'The mini golf outline is missing')
 need(grid(c.height,v=>num(v,50))&&grid(c.zones,v=>ZONES.has(v)),'The mini golf ground is not valid')
 const take=q=>({cell:q.cell,cols:q.cols,rows:q.rows,origin:q.origin??[0,0],data:q.data})
 return {start:c.start.slice(0,2),cup:c.cup.slice(0,2),shape:c.shape.map(p=>p.slice(0,2)),hills:[],green:null,sand:[],water:[],rough:[],height:{...take(c.height),units:'m'},zones:take(c.zones)}
}

// ---------- which edits exist ----------
const found=new Map();let live=new Map(),originals=new Set(),notes=[]
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}}
try{originals=new Set(JSON.parse(store.get('tg-original')||'[]').filter(readId))}catch{}
const time=v=>{const t=typeof v==='number'?v:Date.parse(v);return Number.isFinite(t)?t:0}
const note=(source,id,why)=>{notes=notes.filter(n=>n.id!==id||n.source!==source);if(why)notes.push({source,id,why})}
function add(source,id,text,info){
 try{
  need(text.length<=LIMITS.text,'The file is too large');let j;try{j=JSON.parse(text)}catch{throw Error('Not a course edit file')}
  const data=check(j,id),updated=time(info.updated)||time(j.saved);found.set(source+':'+id,{id,source,updated,version:String(info.version??''),data,key:source+':'+updated+':'+(info.version??'')});note(source,id);return true
 }catch(e){note(source,id,e.message);return false}
}
// New edits wait here until the game is between holes, so the ground never changes under a ball.
export function commit(){
 const was=live;live=new Map();for(const r of found.values()){if(shared&&r.source!=='built')continue;const o=live.get(r.id);if(!o||r.updated>o.updated)live.set(r.id,r)}
 return was.size!==live.size||[...live].some(([id,r])=>was.get(id)?.key!==r.key)
}
// A match on two devices needs the same ground on both, so only the edits that come with the game count while it lasts.
let shared=false
export function sharedOnly(on){shared=on;return commit()}
export const edit=id=>live.get(id)||null
export const active=id=>originals.has(id)&&!shared?null:edit(id)
// For the thinking thread, which is handed the edit of the hole in play instead of reading the folder.
export const put=(id,r)=>{r?live.set(id,r):live.delete(id)}
export const stamp=id=>active(id)?.key||''
export const refused=id=>notes.filter(n=>!id||n.id===id)
export function useOriginal(id,on){on?originals.add(id):originals.delete(id);store.set('tg-original',JSON.stringify([...originals]))}

// ---------- kept on this computer ----------
let base;const memory=new Map()
const open=()=>base??=new Promise(ok=>{try{const q=indexedDB.open('total-golf-edits',1);q.onupgradeneeded=()=>q.result.createObjectStore('edits',{keyPath:'key'});q.onsuccess=()=>ok(q.result);q.onerror=q.onblocked=()=>ok(null)}catch{ok(null)}})
async function db(mode,f){const d=await open();if(!d)return null;return new Promise(ok=>{try{const t=d.transaction('edits',mode),q=f(t.objectStore('edits'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>ok(null)}catch{ok(null)}})}
const keep=r=>{memory.set(r.key,r);return db('readwrite',s=>s.put(r))}
const kept=async()=>{for(const r of await db('readonly',s=>s.getAll())??[])memory.set(r.key,r);return [...memory.values()]}

// ---------- the two sources ----------
async function built(get){
 let j;try{j=JSON.parse(await get('edits/index.json'))}catch{return}
 await Promise.all(Object.entries(j?.holes??{}).map(async([name,v])=>{
  const id=readId(name);if(!id)return;const file=typeof v?.file==='string'&&/^[\w-]+(\/[\w-]+)?\.json$/.test(v.file)?v.file:id+'.json'
  try{add('built',id,await get('edits/'+file),{updated:typeof v==='string'?v:v?.updated,version:v?.version})}catch{note('built',id,'The edit file is missing')}
 }))
}
export async function importText(text){
 let j;try{need(text.length<=LIMITS.text,'The file is too large');j=JSON.parse(text)}catch(e){return {ok:false,why:/large/.test(e.message)?e.message:'Not a course edit file'}}
 const id=idOf(j);if(!id)return {ok:false,why:j?.format==='golf-hole-edit'?'This file does not say which hole it is for':'Not a course edit file'}
 try{check(j,id)}catch(e){return {ok:false,id,why:e.message}}
 const r={key:'import:'+id,id,source:'import',updated:Date.now(),version:'',text};add('import',id,text,r);await keep(r);useOriginal(id,false);commit();return {ok:true,id}
}
// Reads the edits folder and earlier imports.
export async function start(get=async f=>{const r=await fetch(f,{cache:'no-cache'});if(!r.ok)throw Error('Missing '+f);return r.text()}){
 await Promise.all([built(get),kept().then(rows=>{for(const r of rows)if(typeof r.text==='string'&&readId(r.id)&&r.source==='import')add(r.source,r.id,r.text,r)})]);commit()
}
