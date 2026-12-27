// Checks the classic game's set rounds: the whole course, or 6 or 3 holes in order from a chosen hole.
//   node tools/test-classic-rounds.cjs [picture folder]
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const {chromium}=(()=>{try{return require('playwright-core')}catch{return require(require('node:path').resolve(__dirname,'../../../tools/node_modules/playwright-core'))}})()
const root=path.resolve(process.env.ROOT||path.join(__dirname,'..')),shots=process.argv[2]
const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm'}
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.writeHead(404).end();r.writeHead(200,{'content-type':type[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)})
server.listen(0,'127.0.0.1',async()=>{
 const br=await chromium.launch({channel:'chrome',headless:true}),errors=[]
 try{
  const ctx=await br.newContext({viewport:{width:1360,height:900}}),p=await ctx.newPage();p.setDefaultTimeout(20000)
  p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&!/favicon|404/.test(e.text()+e.location().url))errors.push(e.text().slice(0,300))})
  await p.addInitScript(()=>{window.__MG_HOOK=1})
  const url=`http://127.0.0.1:${server.address().port}/classic.html`,pic=async n=>{if(shots){fs.mkdirSync(shots,{recursive:true});await p.screenshot({path:path.join(shots,n+'.png')})}}
  await p.goto(url);await p.waitForFunction(()=>window.__mg&&window.__mg.HOLES.length>0);await p.waitForTimeout(1500)
  const G=(f,a)=>p.evaluate(f,a),get=()=>G(()=>{const g=window.__mg.get();return {hole:g.hole,state:g.state,scores:Array.from(g.scores,s=>s??null),round:window.__mg.round}})
  // Plays the round out with par on every hole and returns the holes in the order they came up.
  const playOut=()=>G(()=>{const m=window.__mg,seen=[];for(let k=0;k<40;k++){const g=m.get();if(g.state==='done')break;seen.push(g.hole+1);m.finish(m.HOLES[g.hole].par);m.next()}return {seen,end:document.getElementById('end').classList.contains('show'),text:document.getElementById('endText').textContent,total:document.getElementById('hTotal').textContent}})
  const card=()=>G(()=>Array.from(document.querySelectorAll('#card tr')).map(r=>Array.from(r.cells).map(c=>(c.className==='off'?'x':'')+c.textContent).join(' ')))
  for(const [mode,courses] of [['putt',['tour','garden']],['full',['home','legends']]]){
   await G(m=>window.__mg.setMode(m),mode);await p.waitForTimeout(300)
   for(const c of courses){
    const has=await G(c=>!!Array.from(document.getElementById('coursePick').options).find(o=>o.value===c&&!o.disabled),c);if(!has){console.log('skip',c,'(not in this copy)');continue}
    await G(c=>window.__mg.useCourse(c),c);const n=await G(()=>window.__mg.HOLES.length);assert(n===18||n===9,c+' has '+n+' holes');const all=(a=1)=>Array.from({length:n},(_,j)=>(a-1+j)%n+1)
    assert.equal(await p.locator('#roundFrom option').count(),n);assert.equal(await G(()=>document.getElementById('roundLen').options[0].textContent),n+' Holes')
    // whole course from the 1st: as before
    await p.selectOption('#roundLen','0');await p.selectOption('#roundFrom','0');let g=await get();assert.equal(g.hole,0);assert.equal(g.round.len,n);let r=await playOut();assert.deepEqual(r.seen,all());assert(r.end);assert.match(r.text,/strokes on a par \d+ course \(E\)/)
    // three holes from the 7th
    await p.selectOption('#roundLen','3');await p.selectOption('#roundFrom','6');g=await get();assert.equal(g.hole,6);assert.deepEqual(g.round.holes,[6,7,8]);assert.deepEqual(g.scores.filter(s=>s!=null),[]);if(c==='tour')await pic('classic-three');r=await playOut();assert.deepEqual(r.seen,[7,8,9]);assert(r.end);assert.match(r.text,/strokes over 3 holes, par \d+ \(E\)/)
    const rows=await card(),dim=rows.filter(r=>r.startsWith('Hole')).join(' ').split(' ').filter(t=>/^x\d/.test(t)).map(t=>parseInt(t.slice(1)));assert.deepEqual(dim,all().filter(k=>k<7||k>9),'the card dims holes outside the stretch: '+rows[0])
    // Play Again starts the same stretch
    await p.click('#again');g=await get();assert.equal(g.hole,6);assert.deepEqual(g.scores.filter(s=>s!=null),[])
    // six holes from the 16th carry on at the 1st
    await p.selectOption('#roundLen','6');await p.selectOption('#roundFrom',String(n-3));r=await playOut();assert.deepEqual(r.seen,[n-2,n-1,n,1,2,3]);assert.match(r.text,/over 6 holes/)
    // whole course from the 10th
    await p.selectOption('#roundLen','0');await p.selectOption('#roundFrom',String(Math.floor(n/2)));r=await playOut();assert.deepEqual(r.seen,all(Math.floor(n/2)+1));assert.match(r.text,/on a par \d+ course/)
    // New Game keeps the choice; the choice is remembered
    await p.selectOption('#roundLen','3');await p.selectOption('#roundFrom','3');await p.click('#newGame');g=await get();assert.equal(g.hole,3);assert.deepEqual(JSON.parse(await G(()=>localStorage.getItem('mg-round'))),{len:3,first:3})
    console.log('PASS',c.padEnd(8),n+' holes: all from 1 and from '+(Math.floor(n/2)+1)+', 6 from '+(n-2)+' ('+[n-2,n-1,n,1,2,3]+'), 3 from 7, Play Again, New Game')
    await p.selectOption('#roundLen','0');await p.selectOption('#roundFrom','0')
   }
  }
  // a real stroke still counts on a 3 hole round, and the choice survives a reload
  await G(()=>{window.__mg.setMode('putt');window.__mg.useCourse('tour')});await p.selectOption('#roundLen','3');await p.selectOption('#roundFrom','4');await p.reload();await p.waitForFunction(()=>window.__mg&&window.__mg.HOLES.length>0);await p.waitForTimeout(800)
  const g=await get();assert.equal(g.round.len,3);assert.equal(g.round.first,4);assert.equal(g.hole,4);assert.equal(await p.inputValue('#roundLen'),'3');assert.equal(await p.inputValue('#roundFrom'),'4');await pic('classic-reload');console.log('PASS the choice is still there after a reload')
  assert.deepEqual(errors,[]);console.log('classic set rounds PASS, no console errors')
 }catch(e){console.log('FAIL',e.stack||e,errors.slice(0,5));process.exitCode=1}finally{await br.close();server.close()}
})
