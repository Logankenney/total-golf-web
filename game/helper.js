// The main thread's side of thinker.js. If that thread is missing, late or fails, take() finds nothing and the game works the answer out itself, as it always did.
import {settings} from './links.js'
import {editId} from './survey.js'
import {active} from './edits.js'
import {numbers} from './tables.js'
let worker,hole='',done=new Map(),wait=new Map()
const stop=why=>{if(worker){worker.terminate();worker=null;console.warn('Thinking thread off: '+why)}for(const f of wait.values())f();wait.clear();done.clear()}
export function start(){
 try{worker=new Worker('thinker.js',{type:'module'})}catch(e){return stop(e.message)}
 worker.onerror=e=>stop(e.message||'it could not start')
 worker.onmessage=({data:m})=>{if(m.failed)return stop(m.failed);if(m.ready)return;done.set(m.key,m);if(done.size>4)done.delete(done.keys().next().value);wait.get(m.key)?.();wait.delete(m.key)}
}
// Everything an answer depends on besides the ball.
const about=h=>JSON.stringify([h.i,h.edit||'',h.sky,h.physics,h.wind,settings,numbers()])
const keyOf=(h,b,grass)=>[about(h),b.x,b.d,grass?.count,grass?.reach].join('|')
export function ask(h,b,grass){
 if(!worker)return;const a=about(h),key=keyOf(h,b,grass);if(done.has(key)||wait.has(key))return
 if(a!==hole){hole=a;const id=editId(h.i);worker.postMessage({job:'hole',i:h.i,sky:h.sky,physics:h.physics,wind:{...h.wind},id,edit:active(id),numbers:numbers(),settings:{...settings}})}
 wait.set(key,()=>{});worker.postMessage({job:'ask',key,ball:{x:b.x,d:b.d},grass})
}
export const take=(h,b,grass)=>done.get(keyOf(h,b,grass))
// Settles when the answer is in, or after a while without one.
export const answered=(h,b,grass,ms=4000)=>{const key=keyOf(h,b,grass);return !worker||!wait.has(key)?Promise.resolve():new Promise(ok=>{const t=setTimeout(ok,ms);wait.set(key,()=>{clearTimeout(t);ok()})})}
