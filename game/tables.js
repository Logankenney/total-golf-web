// Custom club and physics numbers (Settings, Use Custom Club And Physics Data). Off by default.
// Reads data/clubs.json and data/physics.json from the game's own folder, only when the setting is on. A file is used whole or not at all.
// The built-in numbers stay in links.js and physics-real.js. Arcade never uses any of this. The format is in DATA-PULL.md.
import {STOCK,LEVELS,AERO,SURFACE,YD,deliver,flatShot,air,simulateReal} from './physics-real.js'
const copy=v=>JSON.parse(JSON.stringify(v)),need=(ok,why)=>{if(!ok)throw Error(why)}
const BUILT=copy({STOCK,LEVELS,AERO,SURFACE}),TABLES={STOCK,LEVELS,AERO,SURFACE}
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b
const text=(s,n)=>typeof s==='string'&&s.length<=n&&/^[\p{L}\p{N}][\p{L}\p{N} .+'-]*$/u.test(s) // shown inside the page, so no markup
const keys=(o,want,what)=>{need(o&&typeof o==='object'&&!Array.isArray(o),what+' is missing or not valid');for(const k of want)need(Object.hasOwn(o,k),what+' has no '+k);for(const k in o)need(want.includes(k),what+' has an unknown field')}
const LIST=['Driver','3 Wood','5 Wood','4 Hybrid','5 Iron','6 Iron','7 Iron','8 Iron','9 Iron','Pitching Wedge','Gap Wedge','Sand Wedge','Lob Wedge','Putter']

function readClubs(j){
 const c=j.clubs;need(Array.isArray(c)&&c.length===14,'It needs 14 clubs')
 c.forEach((q,k)=>{keys(q,['id','name','code'],'Club '+(k+1));need(q.id===k,'The clubs are out of order');need(text(q.name,20)&&text(q.code,3),'Club '+(k+1)+' has a name that cannot be shown')})
 need(new Set(c.map(q=>q.name)).size===14&&new Set(c.map(q=>q.code)).size===14,'Two clubs have the same name');need(c[13].code==='PT','The putter has to be last')
 return c.map(({name,code})=>({name,code}))
}
const FIELDS={mu:[.05,1.5],slide:[.05,1.5],roll:[.1,15],tilt:[0,.1],floor:[0,.6],e:[0,1.5],plough:[0,.95]}
function readPhysics(j){
 const out={}
 if('STOCK' in j){
  need(Array.isArray(j.STOCK)&&j.STOCK.length===13,'STOCK needs 13 clubs')
  j.STOCK.forEach((r,k)=>need(Array.isArray(r)&&r.length===5&&num(r[0],40,140)&&num(r[1],-10,10)&&num(r[2],r[0],1.55*r[0])&&num(r[3],5,45)&&num(r[4],1000,13000),'STOCK has a number out of range for '+LIST[k]));out.STOCK=j.STOCK
 }
 if('LEVELS' in j){
  keys(j.LEVELS,Object.keys(BUILT.LEVELS),'LEVELS')
  for(const [k,l] of Object.entries(j.LEVELS)){keys(l,['name','speed','blend'],'LEVELS '+k);need(text(l.name,20)&&num(l.speed,.5,1.2)&&num(l.blend,0,1),'LEVELS has a number or name out of range for '+k)}out.LEVELS=j.LEVELS
 }
 if('AERO' in j){
  const a=j.AERO,list=(v,lo,hi)=>Array.isArray(v)&&v.length===a.S.length&&v.every(n=>num(n,lo,hi));keys(a,Object.keys(BUILT.AERO),'AERO')
  need(Array.isArray(a.S)&&a.S.length>=2&&a.S.length<=20&&list(a.S,.001,2)&&a.S.every((v,i)=>!i||v>a.S[i-1]),'AERO spin steps have to rise');need(list(a.cd,.05,.8)&&list(a.cl,0,.6),'AERO has drag or lift out of range')
  need(num(a.rise,0,.5)&&num(a.re,2e4,3e5)&&num(a.width,1e3,2e5)&&num(a.decay,0,.01),'AERO has a number out of range');out.AERO=a
 }
 if('SURFACE' in j){
  keys(j.SURFACE,Object.keys(BUILT.SURFACE),'SURFACE')
  for(const [k,s] of Object.entries(j.SURFACE)){keys(s,Object.keys(BUILT.SURFACE[k]),'SURFACE '+k);for(const f in s)need(num(s[f],...FIELDS[f]),'SURFACE has a number out of range for '+k)}out.SURFACE=j.SURFACE
 }
 need(Object.keys(out).length,'It has no tables');return copy(out)
}
const HEAD=['format','version','kind','made','note'],BODY={clubs:['clubs'],physics:Object.keys(BUILT)},LIMIT=1e6
// Returns what a file holds, or throws with a plain reason.
export function read(kind,body){
 need(typeof body==='string'&&body.length<=LIMIT,'The file is too large');let j;try{j=JSON.parse(body)}catch{throw Error('It is not a data file')}
 need(j&&typeof j==='object'&&j.format==='total-golf-data'&&j.kind===kind,'It is not a '+kind+' data file');need(j.version===1,'It is for another version of the game')
 for(const k in j)need(HEAD.includes(k)||BODY[kind].includes(k),'It has an unknown field');for(const k of ['made','note'])need(!(k in j)||typeof j[k]==='string'&&j[k].length<=300,'The '+k+' line is not valid')
 return kind==='clubs'?readClubs(j):readPhysics(j)
}

// ---------- using them ----------
// Other modules hold these tables, so numbers are written into them, never swapped for new ones.
function put(t){for(const k in TABLES){const to=TABLES[k],from=copy(t?.[k]??BUILT[k]);if(Array.isArray(to))to.splice(0,to.length,...from);else{for(const f in to)delete to[f];Object.assign(to,from)}}}
const carries=()=>Object.keys(LEVELS).map(level=>BUILT.STOCK.map((_,club)=>flatShot(deliver({club,power:1,level}),air(),AERO,1/60).carry/YD))
// Numbers can each look fine and still make a silly game, so the shots are flown before a file is accepted.
function fly(t){
 const mean=carries()
 try{
  put(t);const names=Object.keys(LEVELS)
  carries().forEach((row,i)=>row.forEach((y,k)=>{
   const who=LEVELS[names[i]].name+' '+LIST[k],off=y/mean[i][k]-1
   need(Number.isFinite(y)&&y>=30&&y<=350,who+' does not fly a sensible distance');need(Math.abs(off)<=.15,who+' would carry '+Math.round(100*Math.abs(off))+'% '+(off>0?'further':'shorter')+'. The limit is 15%');need(!k||y<row[k-1],who+' would carry further than the club before it')
  }))
  for(const lie of ['fairway','green','rough','sand']){
   const s=simulateReal({wind:{x:0,d:0},height:()=>0,lie:(x,d)=>d<1?'tee':lie,trees:[],pin:{x:1e6,d:1e6}},{x:0,d:0},{club:6,power:1,aim:0,mean:true,nocup:true},{gust:0}),run=s.total-s.carry
   need(Number.isFinite(run)&&run>-30&&run<60&&s.path.at(-1).t<60,'A 7 Iron would not come to rest properly on '+lie)
  }
 }finally{put(null)}
}
let files={clubs:{state:'none'},physics:{state:'none'}},on=false
export const custom=()=>on
// Reads both files again. Built-in numbers are in force while they are checked.
export async function load(get=async f=>{const r=await fetch(f,{cache:'no-cache'});if(r.status===404)return null;if(!r.ok)throw Error('The file could not be read');return r.text()}){
 const got={}
 for(const kind of ['clubs','physics'])try{const body=await get('data/'+kind+'.json');got[kind]=body===null?{state:'none'}:{state:'custom',data:read(kind,body)}}catch(e){got[kind]={state:'refused',why:e.message}}
 const was=on;use(false);const p=got.physics;if(p.data)try{fly(p.data)}catch(e){got.physics={state:'refused',why:e.message}}
 files=got;use(was);return status()
}
export function use(yes){on=!!yes;put(on?files.physics.data:null)}
// The physics numbers in use, for the thinking thread, and how it takes them.
export const numbers=()=>on?files.physics.data??null:null
export const give=t=>{files.physics=t?{state:'custom',data:t}:{state:'none'}}
export const names=()=>on?files.clubs.data:undefined
export const status=()=>({clubs:files.clubs.state,physics:files.physics.state,why:Object.entries(files).filter(([,f])=>f.why).map(([k,f])=>(k==='clubs'?'Clubs':'Physics')+': '+f.why)})
// The built-in numbers as the two files, for the export tool.
export const builtIn=clubs=>({clubs:{format:'total-golf-data',version:1,kind:'clubs',clubs:clubs.map(({name,code},id)=>({id,name,code}))},physics:{format:'total-golf-data',version:1,kind:'physics',...copy(BUILT)}})
