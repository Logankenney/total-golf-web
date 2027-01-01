// The thinking thread: the caddie's advice and the grass around the ball, worked out while the last shot is still in the air.
// It runs the game's own hole, caddie and physics files, so its answers are the ones the main thread would get.
import {readAtlas,hole,recommend,settings,configure} from './links.js'
import {loadCourses,ready} from './survey.js'
import {put} from './edits.js'
import {give} from './tables.js'
import {planted} from './plant.js'
const need=async f=>{const r=await fetch(f);if(!r.ok)throw Error('Missing '+f);return r}
const loaded=Promise.all([need('atlas/relief.bin').then(r=>r.arrayBuffer()).then(readAtlas),loadCourses()])
let h
const jobs={
 async hole({i,sky,physics,wind,id,edit,numbers,settings:s}){give(numbers);for(const k in settings)delete settings[k];configure(s);put(id,edit);await ready(i);h=Object.assign(hole(i),{sky,physics,wind})},
 ask({key,ball,grass}){const setup=recommend(h,ball),g=grass&&planted(h,ball,grass);postMessage({key,setup,g},g?[g.plant.buffer,g.coat.buffer]:[])}
}
loaded.then(()=>postMessage({ready:true}),e=>postMessage({failed:e.message}))
// One job at a time, so a question never overtakes the hole it is about.
let line=loaded
onmessage=({data:{job,...rest}})=>{line=line.then(()=>jobs[job](rest)).catch(e=>postMessage({failed:e.message}))}
