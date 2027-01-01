// Browser checks with a local file server and headless Chrome. No exe.
//   node tools/test-page.cjs modes|set|two|online|web|round|settings|input|aerial|shape|both|drills|v5|avatar|mees|pictures|frames|classic [real|arcade] [picture folder]
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const {chromium}=(()=>{try{return require('playwright-core')}catch{return require(require('node:path').resolve(__dirname,'../../../tools/node_modules/playwright-core'))}})()
const root=path.resolve(process.env.ROOT||path.join(__dirname,'..')),[what='modes',physics='real',shots]=process.argv.slice(2)
const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'}
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));if(!f.startsWith(root)||!fs.existsSync(f))return process.env.LOG404&&console.log("404",q.url),r.writeHead(404).end();r.writeHead(200,{'content-type':type[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)})
server.listen(0,'127.0.0.1',async()=>{
 const br=await chromium.launch({channel:'chrome',headless:true,args:what==='frames'?['--disable-gpu-vsync','--disable-frame-rate-limit',...(process.env.RTX?['--force_high_performance_gpu']:[])]:process.env.RTX?['--force_high_performance_gpu']:[]}),errors=[]
 try{
  const ctx=await br.newContext({viewport:{width:1360,height:816},hasTouch:what==='input'}),p=await ctx.newPage();p.setDefaultTimeout(20000)
  p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&!/favicon/.test(e.location().url))errors.push(e.text().slice(0,300))})
  await p.addInitScript(v=>{if(!localStorage.getItem('tg04settings'))localStorage.setItem('tg04settings',JSON.stringify({physics:v}))
   // A stand-in gamepad for the input test.
   window.__pad=null;navigator.getGamepads=()=>window.__pad?[window.__pad]:[]},physics)
  const url=`http://127.0.0.1:${server.address().port}/`,pic=async n=>{if(shots){fs.mkdirSync(shots,{recursive:true});await p.screenshot({path:path.join(shots,n+'.png')})}}
  const shot=()=>p.evaluate(()=>JSON.parse(document.getElementById('receipt').dataset.shot||'null'))
  const gauge=()=>p.evaluate(()=>({...document.getElementById('gauge').dataset}))
  const begin=async(mode,sky)=>{
   await p.selectOption('#mode',mode);if(sky)await p.selectOption('#sky',sky);await p.click('#play')
   if(await p.locator('#modal').isVisible())await p.getByRole('button',{name:'New round'}).click()
   await p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing')
  }
  const home=()=>p.evaluate(()=>{const m=document.getElementById('modal');if(m.open)m.close();document.getElementById('receipt').dataset.shot='null';document.getElementById('home').click()})
  // Two presses on a stepped clock: exact power, then the ball strikes itself.
  const swing=(skip=true)=>p.evaluate(async skip=>{const $=i=>document.getElementById(i),{TUNE}=await import('./swing.js'),frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   while($('swing').textContent==='Opening')await new Promise(r=>setTimeout(r,10)) // the next hole is still being prepared
   const target=Math.min(1,+$('gauge').dataset.target);let now=performance.now();performance.now=()=>now
   const was=$('receipt').dataset.shot='null';try{$('swing').click();if($('gauge').dataset.stage!=='fill')await frames();now+=target*TUNE.fill;$('swing').click();if(!/Shape|Putting/.test($('swing').textContent))throw Error('power not set: '+$('swing').textContent)
    now+=4000;await frames();if($('swing').textContent==='Skip'){if(skip){now+=400;$('swing').click()}}else if($('receipt').dataset.shot===was)throw Error('no strike: '+$('swing').textContent)}finally{delete performance.now}},skip)
  // NODRAW=1 skips the 3D drawing, so timing checks also work on a computer without a graphics chip
  if(process.env.NODRAW)await p.addInitScript(()=>{for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}})
  // graphics level for picture and timing runs: env GFX=high|medium|low
  if(process.env.GFX)await p.addInitScript(g=>{const c=JSON.parse(localStorage.getItem('tg04controls')||'{}');c.graphics=g;localStorage.setItem('tg04controls',JSON.stringify(c))},process.env.GFX)
  if(what==='classic'){
   await p.goto(url+'classic.html');await p.waitForTimeout(1500);assert(await p.getByText('Back To The Pines').isVisible());await p.getByText('Tee to green on').click();await p.waitForTimeout(600)
   for(const n of ['Tour 18','Start','Play'])await p.getByRole('button',{name:n}).first().click({timeout:1200}).catch(()=>{})
   await p.waitForFunction(()=>{const f=document.getElementById('fpPad');return f&&f.offsetParent&&getComputedStyle(f).visibility==='visible'},null,{timeout:20000});await p.waitForTimeout(3600)
   const strokes=async()=>(await p.innerText('body')).match(/Strokes\s*(\d+)/)?.[1],before=await strokes();await p.click('#fpPad');await p.waitForTimeout(700);await pic('classic-gauge');assert.equal(await p.innerText('#fpPad'),'SET POWER')
   await p.click('#fpPad');await p.waitForTimeout(2600);await pic('classic-flight');const after=await strokes();console.log('classic Full Golf, two presses: strokes',before,'to',after);assert.notEqual(before,after)
   assert.deepEqual(errors,[]);console.log('classic PASS, no console errors');return
  }
  await p.goto(url);await p.waitForSelector('#play:enabled')
  if(what==='drills'){
   await begin('putt')
   for(const ft of [3,6,12,25]){
    await p.click('#drills');await p.getByRole('button',{name:ft+' ft',exact:true}).click()
    assert.equal(await p.textContent('#distance'),ft+'.0 ft')
    assert.equal(await p.textContent('#lie'),'Green')
    assert.match(await p.textContent('#event'),/^0 \/ 0/)
    await p.click('#preview');await p.click('#findLine')
    console.log(ft,'ft',await p.textContent('#forecast'))
    await p.click('#preview');await swing()
    await p.waitForSelector('#receipt:not([hidden])')
    const record=await p.textContent('#event')
    assert.match(record,/^[01] \/ 1/)
    assert.equal(await p.textContent('#distance'),ft+'.0 ft')
    await p.click('#replay');await p.click('#swing')
    assert.equal(await p.textContent('#event'),record)
    console.log(ft,record)
   }
   await p.click('#drills');await p.getByRole('button',{name:'3 ft',exact:true}).click()
   assert.match(await p.textContent('#event'),/^[01] \/ 1/)
   await pic('putting')
   await p.click('#more');await p.click('#setup');await p.selectOption('#pinIn','false')
   await p.getByRole('button',{name:'Save'}).click()
   await swing();await p.waitForSelector('#receipt:not([hidden])')
   const last=await p.evaluate(()=>JSON.parse(localStorage.getItem('tg04v5log')).at(-1))
   assert.equal(last.flagstick,'out')
   await p.click('#more');await p.click('#logbook');console.log('Pin out',last.cup,last.entryMph,last.offsetIn)
   if(last.entryMph!=='')assert.match(await p.textContent('#info'),/mph at the rim/)
   await p.keyboard.press('Escape')
   await home()
   await begin('quick');assert(!await p.isVisible('#drills'));assert(await p.isVisible('#shape'))
  }else if(what==='v5'){
   await pic('clubhouse')
   await p.click('[data-play=ladder]')
   await begin('ladder')
   assert.equal(await p.getAttribute('#view','data-kit'),'loaded')
   await p.click('#preview');await p.click('#first');await p.selectOption('#shape','draw')
   await p.waitForTimeout(300);await pic('ladder')
   for(let i=0;i<5;i++){
    await p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing')
    await swing();await p.waitForSelector('#modal[open]');console.log('ladder',i,await p.innerText('#info'))
    if(i===0){
     const result=await p.innerText('#info')
     await p.getByText('Replay shot',{exact:true}).click();await p.click('#swing')
     assert.equal(await p.innerText('#info'),result)
    }
    await p.click('#actions button:first-child')
   }
   await pic('results')
   assert.equal(await p.locator('#info tbody tr').count(),6)
   await p.click('#actions button:first-child')
   await begin('quick','dusk');await p.waitForTimeout(300);await pic('address')
   await p.click('#first');await p.waitForTimeout(300);await pic('tee')
   await p.click('#mapwrap');await p.mouse.click(610,300);await p.click('#mapwrap');await p.selectOption('#shape','fade')
   await swing();await p.click('#replay');await p.click('#freeze')
   await p.selectOption('#lens','Drone');await p.selectOption('#rate','.25')
   await p.locator('#seek').evaluate(e=>{e.value=530;e.dispatchEvent(new Event('input'))})
   await p.waitForTimeout(240);await pic('replay')
   await p.click('#swing');await p.click('#more');await p.click('#logbook');await pic('lab')
   assert.equal(await p.locator('#info tbody tr').count(),7)
   const dl=p.waitForEvent('download');await p.click('#actions button:last-child');assert((await dl).suggestedFilename().endsWith('.csv'))
   await p.setViewportSize({width:390,height:844});await pic('phone');await home();await pic('phone-menu')
   await p.setViewportSize({width:1440,height:900})
   await begin('rush','clear');await swing();await home();await p.reload();await p.waitForSelector('#play:enabled');await p.click('#resume')
   for(let i=0;i<72;i++){
    await p.waitForFunction(()=>document.getElementById('modal').open||document.getElementById('swing').textContent==='Swing')
    if(await p.locator('#modal').isVisible()){
     console.log('rush',await p.innerText('#info'))
     if(await p.locator('#info table').count())break
     await p.click('#actions button:first-child')
    }else await swing()
   }
   assert.equal(await p.locator('#info tbody tr').count(),7)
   await pic('tour-six')
  }else if(what==='web'){
   // The web edition, built by build-web.mjs: env ROOT=<its folder>. Classic opens in a frame and closes again, and the shot log is copied.
   assert.equal(await p.title(),'Total Golf');await ctx.grantPermissions(['clipboard-read','clipboard-write'])
   await begin('quick');await swing();await p.click('#more');await p.click('#logbook');await p.getByRole('button',{name:'Copy CSV'}).click();await p.getByText('Your shots are copied').waitFor();assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/^"hole","mode"/);console.log('PASS shot log copied');await home()
   await p.click('#legacy');const f=p.frameLocator('#classic');await f.locator('#toPines').waitFor();await f.getByText('Tee to green on').waitFor();await p.waitForTimeout(1500);await pic('web-classic');await f.locator('#toPines').click();await p.waitForFunction(()=>!document.getElementById('classic'));assert(await p.isVisible('#play'));console.log('PASS classic opens and closes')
   await p.click('#book');await p.selectOption('#series','home');await p.selectOption('#page','2');await p.click('#playHere');await f.locator('#toPines').waitFor();assert.match(await p.getAttribute('#classic','src'),/hole=home-03/);await p.waitForTimeout(1500);await f.locator('#toPines').click();await begin('quick');await swing();console.log('PASS Course Book opens a classic hole, and the main game plays on')
  }else if(what==='two'){
   // Two players on one device: names, whose turn, both balls, both scores, resume, results.
   const board=()=>p.innerText('#duo'),seats=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('tg04round')||'null'))
   assert(!await p.isVisible('#names'));await p.click('[data-players="2"]');await p.fill('#name0','Ann <b>');await p.fill('#name1','Bo');await p.press('#name1','Tab');assert.equal(await p.inputValue('#name0'),'Ann b')
   await p.selectOption('#mode','rush');assert(!await p.isVisible('#party'));await p.selectOption('#mode','match');assert(await p.isVisible('#names'));assert(!await p.isVisible('#players'));await pic('two-start')
   const turn=async()=>(await p.textContent('#scorelabel')).split('  ·')[0],next=()=>p.waitForFunction(()=>document.getElementById('modal').open||document.getElementById('swing').textContent==='Swing')
   await begin('match');assert.equal(await turn(),'Ann b');assert(await p.isVisible('#turn'));await p.waitForTimeout(500);await pic('two-tee')
   await swing();await next();assert.equal(await turn(),'Bo','the other player tees off second');assert.match(await p.innerText('#lie'),/Tee/i);await p.waitForTimeout(400);assert(await p.isVisible('#mate'));await pic('two-second')
   await swing();await next();let s=await seats();const far=o=>Math.hypot(o.ball.x-s.pin?.x,0);assert.equal(s.seats.filter(o=>o.shots===1||o.shots===2).length,2)
   // leave and come back in the middle of a hole
   const who=await turn(),was=await board();await home();await p.reload();await p.waitForSelector('#play:enabled');await p.click('#resume');await p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing');assert.equal(await turn(),who);assert.equal(await board(),was);console.log('PASS resume keeps the turn:',who)
   // farthest plays: the distance on the card is never shorter than the waiting ball's
   let checks=0
   for(let i=0;i<260;i++){await next()
    if(await p.locator('#modal').isVisible()){const t=(await p.innerText('#info')).replace(/\s+/g,' ');if(await p.getByRole('button',{name:'Clubhouse'}).count()){console.log('match result:',t);break}
     console.log(t);assert.match(t,/Ann b .* strokes.*Bo .* strokes/);if(i<30){await pic('two-hole');await p.getByText('Replay shot',{exact:true}).click();await p.click('#swing')}await p.click('#actions button:first-child');await p.waitForFunction(()=>document.getElementById('swing').textContent!=='Opening');continue}
    const q=await p.evaluate(()=>{const r=JSON.parse(localStorage.getItem('tg04round'));return r&&{p:r.player,s:r.seats}});const d=await p.evaluate(()=>[document.getElementById('distance').textContent,document.getElementById('mate').hidden?'':document.getElementById('mate').textContent.split('  ·  ')[1]])
    const m=t=>/ft/.test(t)?parseFloat(t)/3:parseFloat(t);if(d[1]&&q.s.every(o=>o.shots)){checks++;assert(m(d[0])>=m(d[1])-1.01,'nearer ball played first: '+d)}
    if(i===3)await pic('two-fairway');await swing()}
   assert(checks>3);await pic('two-result');console.log('PASS farthest plays first, checked',checks,'times');await p.getByRole('button',{name:'Clubhouse'}).click()
   for(const m of ['pin','long','quick']){await p.selectOption('#mode',m);if(!await p.isVisible('#names'))await p.click('[data-players="2"]');await begin(m)
    for(let i=0;i<40;i++){await next();if(await p.locator('#modal').isVisible()){if(await p.getByRole('button',{name:'Clubhouse'}).count())break;await p.click('#actions button:first-child');await p.waitForFunction(()=>document.getElementById('swing').textContent!=='Opening');continue}await swing()}
    console.log(m,(await p.innerText('#info')).replace(/\s+/g,' '));await pic('two-'+m);await home()}
   // a match saved by the earlier Rev 6 carries on
   await p.evaluate(()=>localStorage.setItem('tg04round',JSON.stringify({m:'match',sky:'clear',idx:0,ids:[0,1,2,3,4,5,6,7,8],ball:{x:0,d:0},shots:0,cards:[],player:1,opponent:5,edit:''})));await p.reload();await p.waitForSelector('#play:enabled');await p.click('#resume');await p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing');assert.equal(await turn(),'Bo');console.log('PASS an older saved match carries on');await home()
   // one player is unchanged
   await p.selectOption('#mode','quick');await p.click('[data-players="1"]');await begin('quick');assert.equal(await p.textContent('#scorelabel'),'Stroke');assert(!await p.isVisible('#duo'));assert(!await p.isVisible('#turn'));await swing();await next();assert(!await p.isVisible('#mate'));console.log('PASS one player as before')
  }else if(what==='online'){
   // PART=basics, round or modes runs one third, so they can run at the same time.
   const part=q=>!process.env.PART||process.env.PART===q
   // Two devices: two pages with a stand-in for the page host's room. ROOT must be a web edition (build-web.mjs).
   const room=()=>{const bus=new BroadcastChannel('room'),id=Math.random().toString(36).slice(2,12),all=new Map([[id,{peer:id,by:null,isMe:true,sameTab:true,kind:'viewer',guest:false,presence:{},updatedAt:0}]]),subs=[];let list=[...all.values()],on=true
     const tell=()=>{list=[...all.values()];for(const f of subs)f({peers:list,joined:[],left:[],updated:[]})},say=m=>on&&bus.postMessage({id,...m}),mine=()=>all.get(id)
     bus.onmessage=({data:m})=>{if(!on)return;if(m.bye)all.delete(m.id);else all.set(m.id,{peer:m.id,by:null,isMe:false,sameTab:false,kind:'viewer',guest:false,presence:m.presence,updatedAt:Date.now()});if(m.hi)say({presence:mine().presence});tell()}
     addEventListener('pagehide',()=>say({bye:1}));say({presence:{},hi:1})
     // Cuts this page off and joins it up again, as a lost connection does.
     window.__cut=c=>{if(c){say({bye:1});on=false;for(const k of [...all.keys()])if(k!==id)all.delete(k)}else{on=true;say({presence:mine().presence,hi:1})}tell()};window.__most=0
     setInterval(()=>{all.set('stranger',{peer:'stranger',by:null,isMe:false,sameTab:false,kind:'viewer',guest:true,presence:{x:Math.random(),open:'<b>'},updatedAt:0});tell()},16)
     window.claude={use:async n=>n==='room'&&!localStorage.getItem('noroom')?{connected:()=>on,peers:()=>list,onPeers:f=>{subs.push(f);setTimeout(tell);return()=>{}},presence:async patch=>{const next={...mine().presence};for(const [k,v] of Object.entries(patch))if(v===null)delete next[k];else next[k]=JSON.parse(JSON.stringify(v))
       const size=new TextEncoder().encode(JSON.stringify(next)).length;window.__most=Math.max(window.__most,size);if(size>4096)throw {code:'invalid_argument'};all.set(id,{...mine(),presence:next});say({presence:next});tell()}}:null}}
   await ctx.addInitScript(room);await p.reload();await p.waitForSelector('#play:enabled')
   // The second device has its own saved data, but shares the room: the same browser, another set of names for its storage.
   const g=await ctx.newPage();g.setDefaultTimeout(20000);g.on('pageerror',e=>errors.push('B '+e.message));g.on('console',e=>{if(e.type()==='error'&&!/favicon/.test(e.location().url))errors.push('B '+e.text().slice(0,300))})
   await g.addInitScript(()=>{const S=Storage.prototype,get=S.getItem,set=S.setItem;S.getItem=function(k){return get.call(this,'B'+k)};S.setItem=function(k,v){return set.call(this,'B'+k,v)}
    if(!localStorage.getItem('tg04settings'))localStorage.setItem('tg04settings','{"physics":"arcade","difficulty":"relaxed"}')
    if(/#x/.test(location.hash))0})
   if(process.env.NODRAW)await g.addInitScript(()=>{for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}})
   if(process.env.GFX)await g.addInitScript(q=>localStorage.setItem('tg04controls',JSON.stringify({graphics:q})),process.env.GFX)
   await g.goto(url);await g.waitForSelector('#play:enabled')
   // The guest plays as Ace, who must show up on the first device too.
   const ace=await g.evaluate(async()=>{const {stock,MEES}=await import('./mees.js');localStorage.setItem('tg04mees',JSON.stringify([stock(5)]));return JSON.stringify(MEES[5].look)});await g.reload();await g.waitForSelector('#play:enabled')
   const meeOf=q=>q.evaluate(()=>new Promise(ok=>{window.__probe=(now,phase,player)=>{window.__probe=null;ok(player.look)}}))
   const two=[p,g],say=(q,id)=>q.textContent('#'+id),picOf=async(q,n)=>{if(shots){fs.mkdirSync(shots,{recursive:true});await q.screenshot({path:path.join(shots,n+'.png')})}}
   const idle=q=>q.waitForFunction(()=>document.getElementById('modal').open||['Swing','Watching'].includes(document.getElementById('swing').textContent))
   const hit=(q,skip=true)=>q.evaluate(async skip=>{const $=i=>document.getElementById(i),{TUNE}=await import('./swing.js'),frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const target=Math.min(1,+$('gauge').dataset.target);let now=performance.now();performance.now=()=>now
     try{$('swing').click();await frames();now+=target*TUNE.fill;$('swing').click();now+=4000;await frames();if($('swing').textContent==='Skip'&&skip){now+=400;$('swing').click()}}finally{delete performance.now}},skip)
   const skip=q=>q.evaluate(async()=>{const s=document.getElementById('swing');for(let i=0,seen=false;i<900;i++){if(s.textContent==='Skip'){seen=true;s.click()}else if(seen)return;await new Promise(r=>setTimeout(r,20))}throw Error('no shot arrived: '+s.textContent)})
   const state=q=>q.evaluate(b=>{const s=JSON.parse(localStorage.getItem('tg04online')||'null');return s&&s.state},0)
   const same=async why=>{for(let i=0;;i++){const [a,b]=[await state(p),await state(g)];try{assert.deepEqual(a,b);assert(a);return a}catch(e){if(i>400)throw Error(why+' '+JSON.stringify([a,b]));await p.waitForTimeout(50)}}}
   // whose turn: exactly one page can swing
   const turn=async()=>{for(let i=0;i<200;i++){const t=await Promise.all(two.map(q=>say(q,'swing')));if(t.filter(x=>x==='Swing').length===1&&t.includes('Watching'))return t.indexOf('Swing');assert(t.filter(x=>x==='Swing').length<2,'both can swing');await p.waitForTimeout(50)}throw Error('nobody can swing: '+await Promise.all(two.map(async q=>[await say(q,'swing'),await say(q,'stepSay'),JSON.stringify(await state(q))])))}
   const button=(q,name)=>q.getByRole('button',{name,exact:true})
   await p.fill('#name0','Ann').catch(async()=>{await p.click('[data-players="net"]');await p.fill('#name0','Ann');await p.press('#name0','Tab')})
   assert(!await p.isVisible('#name1'));await g.click('[data-players="net"]');await g.fill('#name0','Bo');await g.press('#name0','Tab');await picOf(p,'online-start')
   const start=async(m,sky)=>{await p.selectOption('#mode',m);if(sky)await p.selectOption('#sky',sky);assert.equal(await say(p,'play'),'Start Match');await p.click('#play');if(await button(p,'New match').isVisible())await button(p,'New match').click();await p.getByText('Waiting For The Other Player').waitFor();await g.locator('#lobby').getByText('Ann is waiting').waitFor()}
   const step=async()=>{const k=await turn(),q=two[k],o=two[1-k];await hit(q);await skip(o);await Promise.all(two.map(idle))}
   let s,k,a,o
   if(part('basics')){
   await start('front','wind');await picOf(p,'online-wait');await picOf(g,'online-join');await button(p,'Cancel').click();await g.waitForFunction(()=>document.getElementById('lobby').hidden);console.log('PASS a cancelled match goes away')
   await start('front','wind');await button(g,'Join').click();assert.equal(await turn(),0);s=await same('start');assert.equal(await say(g,'stock'),await say(p,'stock'),'the same physics on both');assert.equal(await say(g,'wind'),await say(p,'wind'))
   assert(await g.isVisible('#duo'));assert(!await g.isVisible('#cams'));await g.waitForFunction(()=>/Choosing/.test(document.getElementById('stepSay').textContent));await g.waitForTimeout(500);await picOf(p,'online-mine');await picOf(g,'online-watch')
   const [hitFrom]=[await say(p,'distance')];await hit(p,false);await g.waitForFunction(()=>document.getElementById('swing').textContent==='Skip');await g.waitForTimeout(1500);await picOf(g,'online-flight');await skip(p).catch(()=>{});await skip(g);assert.equal(await turn(),1);assert.equal(await meeOf(p),ace);assert.equal(await meeOf(g),ace);console.log('PASS the other player keeps their own Mee on both devices');s=await same('one shot');assert.equal(s.n,1);assert.equal(await say(g,'receipt').then(t=>t.slice(0,3)),'Ann');console.log('PASS a shot is seen on the other device, from',hitFrom);await g.waitForTimeout(400);await picOf(g,'online-second')
   await step();await step();await same('three shots');console.log('PASS both keep the same score')
   // the watcher reloads and comes back; meanwhile the other plays on
   k=await turn();a=two[k];o=two[1-k];await o.reload();await o.waitForSelector('#play:enabled');await a.waitForFunction(()=>/Not connected/.test(document.getElementById('duo').textContent),null,{timeout:9000});assert.equal(await say(a,'swing'),'Swing');await hit(a);await idle(a);await picOf(o,'online-rejoin');await button(o,'Rejoin').click();await idle(o);await same('after a reload');await turn();console.log('PASS reload and rejoin, caught up with a missed shot')
   // the one to play reloads
   k=await turn();a=two[k];await a.reload();await a.waitForSelector('#play:enabled');await button(a,'Rejoin').click();assert.equal(await turn(),k);await step();await same('rejoined player');console.log('PASS the player to swing reloads and plays on')
   // a lost connection
   k=await turn();a=two[k];o=two[1-k];await o.evaluate(()=>window.__cut(true));await o.waitForFunction(()=>/connection dropped/.test(document.getElementById('stepSay').textContent));await hit(a);await idle(a);await o.evaluate(()=>window.__cut(false));await skip(o);await same('after the cut');console.log('PASS a cut connection shows the shot afterwards')
   await g.evaluate(()=>document.getElementById('home').click());await button(g,'Leave Match').click();await button(p,'Clubhouse').click()
   }
   const play=async()=>{let holes=0,shotsPlayed=0
    for(let i=0;i<260;i++){await Promise.all(two.map(idle));const open=await Promise.all(two.map(q=>q.locator('#modal').isVisible()))
     if(open[0]&&open[1]){const t=await Promise.all(two.map(async q=>(await q.innerText('#info')).replace(/\s+/g,' ')));assert.equal(t[0],t[1]);if(await button(p,'Clubhouse').count())return {holes,shotsPlayed,text:t[0]}
      if(!holes)await picOf(p,'online-hole');holes++;const last=(await button(p,'Results').count())>0,one=holes%3
      // sometimes only the next to hit goes on, and the other is taken along by the tee shot
      if(last||!one)for(const q of two)await q.click('#actions button:first-child');else{const honour=(await state(p)).h;await two[honour].click('#actions button:first-child');await two[honour].waitForFunction(()=>document.getElementById('swing').textContent==='Swing');await hit(two[honour]);await skip(two[1-honour]);shotsPlayed++;console.log('hole',holes,'the other device was taken to the next tee')}
      continue}
     if(open[0]!==open[1]){await p.waitForTimeout(60);continue}
     await step();shotsPlayed++;if(i%5===0)await same('shot '+i)}throw Error('round did not end')}
   let r
   if(part('round')){
   await start('front','wind');await button(g,'Join').click();assert.equal(await turn(),0)
   r=await play();assert(r.holes>=9);console.log('PASS Front Nine to the end:',r.shotsPlayed,'more shots.',r.text.slice(0,70));await picOf(g,'online-result');assert.equal(await state(p),null)
   await button(p,'Play again').click();await p.getByText('Waiting for Bo').waitFor();await button(g,'Play again').click();assert.equal(await turn(),0);await step();await same('second round');console.log('PASS play again')
   // leaving tells the other, and gives back their own settings
   await g.click('#more');assert(!await g.isVisible('#yardage'));await g.click('#home');await button(g,'Leave Match').click();await p.getByText('Bo left the match').waitFor();await button(p,'Clubhouse').click();assert.equal((await g.evaluate(async()=>(await import('./links.js')).settings.physics)),'arcade');assert.equal(await g.locator('#lobby').isVisible(),false);console.log('PASS leaving ends the match on both')
   }
   if(part('modes')){
   // a set stretch on two devices: both get the same holes
   await p.selectOption('#mode','set');await p.selectOption('#setSpan','3');await p.selectOption('#setFrom','16');await start('set');assert.match(await g.locator('#lobby').innerText(),/3 holes from 17/i);await button(g,'Join').click();assert.equal(await turn(),0)
   for(const q of two)assert.match(await q.textContent('#holelabel'),/^Hole 17\b/);await step();await same('set stretch')
   await p.evaluate(()=>document.getElementById('home').click());await button(p,'Leave Match').click();await button(g,'Clubhouse').click();console.log('PASS a 3 hole stretch from the 17th starts on both devices')
   for(const m of ['pin','long','match','quick']){await start(m);await button(g,'Join').click();assert.equal(await turn(),0);if(m==='match'){await step();await step();await p.evaluate(()=>document.getElementById('home').click());await button(p,'Leave Match').click();await button(g,'Clubhouse').click();console.log('match starts');continue}
    r=await play();console.log(m,r.text.slice(0,90));for(const q of two)await button(q,'Clubhouse').click()}
   console.log('largest card',await p.evaluate(()=>window.__most),await g.evaluate(()=>window.__most),'of 4096 bytes')
   await g.evaluate(()=>localStorage.setItem('noroom','1'));await p.evaluate(()=>localStorage.setItem('noroom','1'));await p.reload();await p.waitForSelector('#play:enabled');await p.click('#play');await p.getByText('signed in to Claude').first().waitFor();await button(p,'Back').click();await p.click('[data-players="1"]');await p.selectOption('#mode','quick');await begin('quick');await swing();console.log('PASS without a connection the rest of the game still plays')
   }
  }else if(what==='modes'){
   for(const m of ['quick','front','back','full','career','match','range','putt','pin','long','daily']){
    await begin(m,{front:'wind',back:'rain',career:'dusk',match:'clear'}[m]);await swing();await p.waitForTimeout(120)
    console.log(m.padEnd(7),await p.evaluate(()=>document.getElementById('receipt').textContent.slice(13)));await home()
   }
  }else if(what==='set'){
   // A set play through: 3, 6 or 18 holes of one course in order, from a chosen hole.
   const vis=id=>p.isVisible('#'+id),say=async id=>(await p.textContent('#'+id)).trim(),seen=id=>p.innerText('#'+id)
   const rows=()=>p.evaluate(()=>Array.from(document.querySelectorAll('#info table tr')).slice(1).map(r=>parseInt(r.cells[0].textContent)).filter(n=>n>0))
   const card=async()=>{await p.click('#more');await p.click('#score');const r=await rows();await p.evaluate(()=>document.getElementById('modal').close());return r}
   const pick=async(n,start,venue='0')=>{await p.selectOption('#mode','set');await p.selectOption('#venue',venue);await p.selectOption('#setSpan',String(n));await p.selectOption('#setFrom',String(start-1))}
   const holeName=()=>p.evaluate(()=>document.getElementById('setFrom').selectedOptions[0].text.replace(/^From \d+\s+/,''))
   assert(!await vis('setSpan')&&!await vis('setFrom'));await p.click('[data-play=set]');assert.equal(await p.inputValue('#mode'),'set');assert(await vis('setSpan')&&await vis('setFrom')&&await vis('venue'))
   assert.deepEqual(await p.evaluate(()=>Array.from(document.getElementById('setSpan').options).map(o=>o.value)),['18','6','3']);assert.equal(await p.locator('#setFrom option').count(),18)
   assert.match(await say('desc'),/^All 18 holes in order/);assert.match(await say('tag'),/^18 Holes/i);await pic('set-start');console.log('PASS Play Through offers 18, 6 and 3 holes and 18 start holes')
   // three holes from the 7th, played to the end
   await pick(3,7);assert.match(await say('desc'),/^Holes 7 to 9 in order/);assert.match(await say('tag'),/^3 Holes/i);assert.match(await say('scoutId'),/^Hole 07/);const seventh=await holeName();await pic('set-three');await begin('set')
   assert.match(await say('holelabel'),/^Hole 7\b/);assert.equal(await say('name'),seventh);assert.deepEqual(await card(),[7,8,9])
   for(let i=0;i<3;i++){let n=0;while(!(await p.locator('#modal').isVisible())&&n<14){await swing();n++;await p.waitForTimeout(40)}
    await p.locator('#actions button').first().click();await p.waitForFunction(()=>document.getElementById('swing').textContent!=='Opening')
    if(i<2)assert.match(await say('holelabel'),new RegExp('^Hole '+(8+i)+'\\b'))}
   assert.match(await seen('info'),/Round complete/i);assert.deepEqual(await rows(),[7,8,9]);assert.equal(await p.evaluate(()=>localStorage.getItem('tg04round')),'null');await pic('set-results');console.log('PASS 3 holes from the 7th:',(await seen('info')).split('\n').filter(Boolean).slice(0,2).join(' | '))
   await p.getByRole('button',{name:'Play again'}).click();await p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing');assert.match(await say('holelabel'),/^Hole 7\b/);await home();console.log('PASS Play again starts the same stretch')
   // six holes from the 16th carry on at the 1st; a round in progress is saved
   await pick(6,16);assert.match(await say('desc'),/^Holes 16 to 18, then holes 1 to 3 in order/);await begin('set');assert.match(await say('holelabel'),/^Hole 16\b/);assert.deepEqual(await card(),[16,17,18,1,2,3])
   await swing();await p.waitForTimeout(150);await home();assert(await vis('resume'));await p.click('#resume');await p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing');assert.match(await say('holelabel'),/^Hole 16\b/);assert.equal(await say('count'),'2');await home();console.log('PASS 6 holes from the 16th run 16, 17, 18, 1, 2, 3 and can be resumed')
   // all 18 from the 10th
   await pick(18,10);assert.match(await say('desc'),/^All 18 holes in order, starting at hole 10/);await begin('set');assert.deepEqual(await card(),[10,11,12,13,14,15,16,17,18,1,2,3,4,5,6,7,8,9]);await home()
   await pick(18,1);assert.match(await say('desc'),/^All 18 holes in order  ·/);await begin('set');assert.deepEqual(await card(),Array.from({length:18},(_,j)=>j+1));await home();console.log('PASS 18 holes from the 10th and from the 1st')
   // the other course
   if(await p.locator('#venue option[value="100"]').count()&&await vis('venue')){await pick(3,4,'100');const fourth=await holeName();assert.match(await say('titleCourse'),/Glades/);await begin('set');assert.match(await say('holelabel'),/^Hole 4\b/);assert.equal(await say('name'),fourth);assert.deepEqual(await card(),[4,5,6]);await p.click('#more');await p.click('#score');assert.match(await seen('info'),/Play Through/i);await home();console.log('PASS The Glades: 3 holes from the 4th,',fourth)}
   // two players on one device
   await pick(3,17);await p.click('[data-players="2"]');assert.match(await say('desc'),/^Holes 17 to 18, then hole 1 in order  ·  Two players/);await begin('set');assert(await vis('duo'));assert.deepEqual(await card(),[17,18,1]);await home();await p.click('[data-players="1"]');console.log('PASS two players can play a stretch')
   // every other mode is as it was
   for(const m of ['quick','front','back','full','match','rush']){await p.selectOption('#mode',m);assert(!await vis('setSpan')&&!await vis('setFrom'),m)}
   await p.selectOption('#mode','full');await p.selectOption('#venue','0');assert.match(await say('tag'),/^18 Holes/i);assert.equal(await say('desc'),'All 18 holes, saved after each shot');await begin('full');assert.deepEqual(await card(),Array.from({length:18},(_,j)=>j+1));await home()
   await p.selectOption('#mode','front');await begin('front');assert.deepEqual(await card(),[1,2,3,4,5,6,7,8,9]);await home();console.log('PASS the other modes are unchanged')
  }else if(what==='settings'){
   await pic('home');await p.click('#settings');await pic('settings');await p.selectOption('#setLevel','mid');await p.selectOption('#setStimp','12');await p.selectOption('#ctlRisk','tour');await p.selectOption('#setGround','firm');await p.getByRole('button',{name:'Save'}).click();await p.click('#help');await pic('how-to-play');await p.getByRole('button',{name:'Got It'}).click()
   await begin('quick');const mid=await p.innerText('#stock'),clean=+(await gauge()).clean;assert(Math.abs(clean-.84)<.001,'tour risk zone '+clean);await swing();await p.click('#replay');await p.waitForTimeout(400);await p.click('#swing')
   // change physics in the middle of a hole, from the in-game menu
   await p.click('#more');await pic('menu');await p.click('#setup');assert.equal(await p.inputValue('#setStimp'),'12');await p.selectOption('#setPhysics','arcade');await p.getByRole('button',{name:'Save'}).click();await p.selectOption('#club','0');const arc=await p.innerText('#stock');assert.equal(await p.innerText('#count'),'2')
   console.log('mid driver',mid,'| arcade driver',arc);assert.equal(arc.trim().toLowerCase(),'265 yd');assert.notEqual(mid,arc)
   for(const id of ['score','yardage','keys']){await p.click('#more');await p.click('#'+id);await p.waitForTimeout(80);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()))}
   // Leaving with the ball in the air must not carry that shot into the next hole.
   await home();await begin('quick');await swing(false);await home();await begin('pin');await p.waitForTimeout(700);assert.equal(await p.innerText('#count'),'1');assert.equal(await p.innerText('#lie'),'Tee');console.log('PASS a round left in mid-flight stays left')
   await p.click('#more');await p.click('#home');assert(await p.locator('#start').isVisible());console.log('PASS every menu item opens, Leave Round goes home')
  }else if(what==='round'){
   await begin('full')
   for(let i=0;i<18;i++){const name=await p.innerText('#name');let n=0
    while(!(await p.locator('#modal').isVisible())&&n<14){await swing();n++;await p.waitForTimeout(40)}
    console.log(i+1,name,(await p.innerText('#info')).split('\n').filter(Boolean).slice(1,3).join(' | '));await p.locator('#actions button').first().click();await p.waitForFunction(()=>document.getElementById('swing').textContent!=='Opening')}
   console.log((await p.innerText('#info')).split('\n').filter(Boolean).slice(0,4).join(' | '));await pic('results')
  }else if(what==='input'){
   // Real clock, real events. Each row presses at a planned time and checks what the game took.
   const FILL=1600,struck=async()=>{await p.waitForFunction(()=>document.getElementById('swing').textContent==='Skip');await p.waitForTimeout(420);await p.keyboard.press('Space');await p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing');return shot()}
   const strokes=()=>p.innerText('#count'),row=(n,s)=>console.log('PASS',n.padEnd(34),`gauge ${(s.g*100).toFixed(1)}%  ${s.kind}  shape ${s.shape.toFixed(2)}  height ${s.height.toFixed(2)}`)
   await begin('range')
   // keyboard: power equals the time between the two key events
   await p.evaluate(()=>{window.__t=[];addEventListener('keydown',e=>{if(e.code==='Space')__t.push(e.timeStamp)},true)})
   await p.keyboard.press('Space');await p.waitForTimeout(800);await p.keyboard.press('Space');const t=await p.evaluate(()=>__t.slice(0,2));let s=await struck();assert(Math.abs(s.g-(t[1]-t[0])/FILL)<.002,`set ${s.g} after ${t[1]-t[0]} ms`);assert.equal(s.kind,'standard');assert.equal(s.timing,0);row('keyboard, clean at '+Math.round(t[1]-t[0])+' ms',s)
   await p.keyboard.press('Space');await p.waitForTimeout(700);await p.keyboard.press('Space');await p.waitForTimeout(60);await p.keyboard.press('Space');s=await struck();assert.equal(s.kind,'top');row('Space twice',s)
   {const m=await p.innerText('#receipt');for(const k of ['Ball Speed','Launch','Apex','Carry','Total'].concat(physics==='real'?['Spin','Club Speed','Direction','Spin Axis','Land Angle','Hang Time']:[]))assert(m.includes(k),'launch monitor has no '+k);await pic('launch-monitor');console.log('PASS launch monitor shows every number')}
   await p.keyboard.press('Space');await p.waitForTimeout(700);await p.keyboard.press('KeyB');await p.keyboard.down('ArrowRight');await p.waitForTimeout(900);await p.keyboard.up('ArrowRight');s=await struck();assert.equal(s.kind,'back');assert(s.shape>.9);row('B, hold right',s)
   await p.keyboard.press('Space');await p.waitForTimeout(700);await p.keyboard.press('KeyS');await p.waitForTimeout(60);await p.keyboard.press('KeyS');await p.waitForTimeout(300);await p.keyboard.down('KeyA');await p.keyboard.down('KeyW');await p.waitForTimeout(400);await p.keyboard.up('KeyA');await p.keyboard.up('KeyW');s=await struck();assert.equal(s.kind,'super');assert(s.shape<-.4&&s.height>.4);row('S twice, A and W',s)
   // cancel three ways, no stroke. The range resets the count, so use a hole.
   await home();await begin('quick');assert.equal(await strokes(),'1')
   await p.keyboard.press('Space');await p.waitForTimeout(300);await p.keyboard.press('Escape');assert.equal(await p.innerText('#swing'),'Swing')
   await p.keyboard.press('Space');await p.waitForTimeout(300);await p.click('#abort');assert.equal(await p.innerText('#swing'),'Swing')
   await p.keyboard.press('Space');await p.waitForTimeout(2500);assert.equal((await gauge()).stage,'fill');await p.waitForTimeout(950);assert.equal(await p.innerText('#swing'),'Swing');assert.equal(await strokes(),'1');assert.equal(await shot(),null);console.log('PASS Esc, Cancel and letting it fall back      still stroke 1, no shot recorded')
   await home();await begin('range')
   // mouse only
   const g=await p.locator('#gauge').boundingBox(),mx=g.x+g.width/2,my=g.y+g.height/2
   await p.mouse.click(mx,my);await p.waitForTimeout(700);await p.mouse.click(mx,my,{button:'right'});await p.waitForTimeout(60);await p.mouse.click(mx,my,{button:'right'});s=await struck();assert.equal(s.kind,'super');row('mouse, right click twice',s)
   await p.mouse.click(mx,my);await p.waitForTimeout(700);await p.mouse.down();await p.mouse.move(mx-60,my+45,{steps:5});await p.mouse.up();s=await struck();assert(s.shape<-.6&&s.height<-.4);row('mouse, drag left and down',s)
   // touch only
   await p.touchscreen.tap(mx,my);await p.waitForTimeout(700);const bs=await p.locator('#backspin').boundingBox();await p.touchscreen.tap(bs.x+20,bs.y+15);s=await struck();assert.equal(s.kind,'back');row('touch, Backspin button',s)
   // gamepad only
   const pad=(on,ax=[0,0])=>p.evaluate(([on,ax])=>{window.__pad={buttons:Array.from({length:17},(_,i)=>({pressed:on.includes(i)})),axes:ax,timestamp:performance.now()}},[on,ax]),ticks=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))),tap=async i=>{await pad([i]);await ticks();await pad([]);await ticks()}
   await pad([]);await tap(5);assert.equal(await p.inputValue('#club'),'1');await tap(4);await tap(0);await p.waitForTimeout(600);await tap(1);await pad([],[1,-1]);await p.waitForTimeout(500);await pad([]);s=await struck();assert.equal(s.kind,'back');assert(s.shape>.5&&s.height>.5);row('gamepad, B and stick',s)
   await tap(0);await p.waitForTimeout(200);await tap(2);assert.equal(await p.innerText('#swing'),'Swing');await tap(9);assert(await p.locator('#menu').isVisible());for(let i=0;i<6;i++)await tap(13);await tap(0);assert(await p.locator('#start').isVisible());console.log('PASS gamepad X cancels, Start opens the menu, A on Leave Round goes home');await p.evaluate(()=>window.__pad=null)
   // hold to charge
   await p.click('#settings');await p.selectOption('#ctlHold','true');await p.getByRole('button',{name:'Save'}).click();await p.selectOption('#mode','range');await p.click('#play');await p.locator('#game').waitFor()
   await p.keyboard.down('Space');await p.waitForTimeout(800);await p.keyboard.up('Space');await p.waitForFunction(()=>document.getElementById('swing').textContent==='Skip');s=await shot();assert(Math.abs(s.g-.5)<.06);row('hold to charge, 800 ms',s)
  }else if(what==='avatar'){
   // Frame by frame: the club must be at the ball on the last frame before the ball leaves, for both hands and three kinds of club.
   for(const hand of ['right','left']){
    await p.evaluate(h=>localStorage.setItem('tg04controls',JSON.stringify({hand:h})),hand);await p.reload();await p.waitForSelector('#play:enabled')
    for(const [mode,club] of [['range','0'],['range','6'],['putt','13']]){
     await begin(mode);await p.selectOption('#club',club)
     await p.evaluate(()=>{window.__log=[];const v={};window.__probe=(now,phase,player,ball)=>{const T=ball.position.constructor;v.a??=new T();player.head(v.a);__log.push([now,phase,v.a.distanceTo(ball.position),ball.position.x,ball.position.y,ball.position.z,v.a.x-ball.position.x,player.root.position.x-ball.position.x])}})
     await p.keyboard.press('Space');await p.waitForTimeout(900);await p.keyboard.press('Space');await p.keyboard.down('ArrowLeft');await p.waitForFunction(()=>document.getElementById('swing').textContent==='Skip');await p.waitForTimeout(350);await p.keyboard.up('ArrowLeft')
     const log=await p.evaluate(()=>{window.__probe=null;return __log}),x0=log[0].slice(3,6),moved=log.findIndex(r=>Math.hypot(r[3]-x0[0],r[4]-x0[1],r[5]-x0[2])>.02),last=log[moved-1],stands=log[5][7]
     // first frame after contact on which the club has moved on
     let away=moved;while(away>0&&log[away-1][2]>last[2]+.05&&log[away-1][1]==='flight')away--
     console.log('PASS'.padEnd(5),hand.padEnd(6),club.padEnd(3),`club to ball ${(last[2]*100).toFixed(1)} cm before launch, ball and club leave ${Math.abs(moved-away)} frame(s) apart, golfer stands ${stands<0?'left':'right'} of ball`)
     assert(last[2]<.09,'club is '+last[2]+' m away');assert(Math.abs(moved-away)<=1);assert.equal(stands<0,hand==='right')
     await p.waitForTimeout(100);await p.keyboard.press('Space');const txt=await p.evaluate(()=>document.getElementById('receipt').textContent),s=await shot()
     if(club!=='13'){assert(s.shape<-.3);assert(txt.includes(hand==='right'?'Draw':'Fade'),txt);console.log('PASS left curve is called '+(hand==='right'?'Draw':'Fade'))}
     await home()
    }
   }
  }else if(what==='mees'){
   // The Mee editor: five Mees, changes that last, two players with their own Mee, and nothing in the round disturbed.
   const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('tg04mees'))),lab=p.locator('#meeLab'),b=(n,exact=true)=>lab.getByRole('button',{name:n,exact})
   await p.click('#mees');assert.equal(await lab.locator('.meeLine button').count(),5);assert.equal(await lab.locator('.meeLine img').count(),5);await p.waitForTimeout(300);await pic('mees-editor')
   for(const n of ['Duff','Dot','Chip','Hana','Ace']){await b(n).click();assert.equal(await lab.locator('h2').innerText(),n);if(shots){await p.waitForTimeout(200);await pic('mees-'+n)}}
   for(const t of ['Hair','Face','Outfit','Body']){await b(t).click();assert(await lab.locator('.meeParts section').count()>1);await pic('mees-tab-'+t)}
   await b('Ace').click();await b('Hair').click();await b('Visor').click();await b('Rose').click();assert.match(await lab.locator('.meeName p').innerText(),/Your version of Ace/)
   await b('Undo Changes').click();assert(await b('Undo Changes').isDisabled());await b('Beanie').click();await b('Take A Swing').click();await p.waitForTimeout(500);await b('Save').click();assert(!await lab.isVisible())
   const one=await saved();assert.equal(one[0][2],'5');await p.reload();await p.waitForSelector('#play:enabled');await p.click('#mees');assert.equal(await lab.locator('h2').innerText(),'Ace');await b('Hair').click();assert.equal(await b('Beanie').getAttribute('aria-pressed'),'true');await b('Dot').click();await b('Cancel').click();assert.deepEqual(await saved(),one);console.log('PASS five Mees, changes are saved, Cancel keeps the old one')
   // Damaged data must never stop the game.
   await p.evaluate(()=>localStorage.setItem('tg04mees','["m1zzz",{"a":1}]'));await p.reload();await p.waitForSelector('#play:enabled');await p.click('#mees');assert.equal(await lab.locator('h2').innerText(),'Duff');await p.keyboard.press('Escape');console.log('PASS damaged saved Mee falls back to Duff')
   // During a round: the editor changes the golfer and nothing else. Keys typed in it do not swing.
   await begin('quick');await p.waitForTimeout(300);await pic('mees-round');const was=await p.evaluate(()=>['distance','count','lie','clubname','pct'].map(i=>document.getElementById(i).textContent))
   await p.click('#more');await p.click('#meeEdit');await lab.locator('canvas').focus();await p.keyboard.press('KeyQ');await p.keyboard.press('Space');await b('Chip').click();await b('Save').click()
   assert.deepEqual(await p.evaluate(()=>['distance','count','lie','clubname','pct'].map(i=>document.getElementById(i).textContent)),was);assert.equal(await p.innerText('#swing'),'Swing');await p.waitForTimeout(200);await pic('mees-round-changed');await swing();assert(await shot());console.log('PASS edited during a round, the round is untouched');await home()
   // Two players, each with their own Mee.
   await p.selectOption('#mode','quick');await p.click('[data-players="2"]');await p.click('#mees');assert.equal(await lab.locator('.meeWho button').count(),2);await lab.locator('.meeWho button').nth(1).click();await b('Ace').click();await pic('mees-two-editor');await b('Save').click();const both=await saved();assert.equal(both[0][2]+both[1][2],'25')
   await begin('quick');await p.waitForTimeout(400);await pic('mees-two')
   for(const [w,ht] of [[390,844],[1024,700],[844,390]]){await p.setViewportSize({width:w,height:ht});await p.evaluate(()=>document.getElementById('meeEdit').click());await p.waitForTimeout(250);await pic('mees-'+w)
    const out=await p.evaluate(()=>{const d=document.getElementById('meeLab').getBoundingClientRect();return [...document.querySelectorAll('#meeLab footer button,#meeLab .meeLine button,#meeLab .meeTabs button')].filter(e=>{const r=e.getBoundingClientRect();return r.left<d.left-1||r.right>d.right+1||r.bottom>d.bottom+1||r.top<d.top-1||r.right>innerWidth+1||r.bottom>innerHeight+1}).map(e=>e.textContent)});assert.deepEqual(out,[],w+' wide: '+out);await b('Cancel').click()}
   console.log('PASS two players each edit their own Mee, four window sizes')
  }else if(what==='book'){
   // Every collection in the Course Book opens, every picture loads, and the count is the real one.
   await p.click('#book');const total=await p.evaluate(async()=>{let n=0;const bad=[];for(const o of [...document.querySelector('#series').options]){document.querySelector('#series').value=o.value;document.querySelector('#series').onchange();const pages=[...document.querySelector('#page').options].length;n+=pages;for(let i=0;i<pages;i++){document.querySelector('#page').value=i;document.querySelector('#page').onchange();try{await document.querySelector('#plate').decode()}catch{bad.push(o.value+' '+(i+1))}}}return {n,bad}})
   assert.deepEqual(total.bad,[]);assert.equal(await p.innerText('#layouts'),total.n+' Layouts');console.log('PASS',total.n,'layouts, every picture loads')
   await p.selectOption('#series','glades');for(const n of [0,14,17]){await p.selectOption('#page',String(n));await p.waitForTimeout(150);await pic('book-glades-'+(n+1))}console.log('Glades play button visible:',await p.locator('#playHere').isVisible())
  }else if(what==='glades'){const from=+(process.argv[5]||1),to=+(process.argv[6]||18);
   const list=await p.evaluate(()=>[...document.querySelectorAll('#course option')].filter(o=>+o.value>=100).map(o=>o.disabled));assert.equal(list.length,18);assert(!list.includes(true));assert(!/PGA|Bear Trap|Champion Course/i.test(await p.content()))
   // From the Course Book, then every hole to the end.
   await p.click('#book');await p.selectOption('#series','glades');await p.selectOption('#page','14');await p.click('#playHere');await p.waitForTimeout(300);assert.match(await p.innerText('#holelabel'),/Hole 15/);console.log('PASS Course Book starts hole 15');await home()
   let total=0;for(let n=from;n<=to;n++){
    await p.selectOption('#mode','quick');await p.selectOption('#course',String(99+n));await p.click('#play');await p.waitForTimeout(350);await pic('glades-'+n);const len=await p.innerText('#distance'),wrong=[]
    let first='';for(let k=0;k<14;k++){await swing();await p.waitForTimeout(30);if(!k){first=JSON.stringify((await shot()).carry/.9144|0)+' yd';if(shots&&[1,7,18].includes(n)){await p.waitForTimeout(250);await pic('glades-'+n+'-second')}}if(await p.locator('#modal').isVisible())break}
    const t=(await p.innerText('#info')).replace(/\s+/g,' '),s=+t.match(/(\d+) strokes/)[1];total+=s;console.log('hole',n,len,'first carry',first,'|',t.split('/').slice(0,3).join('/'));await home()
   }console.log('total',total,'strokes')
  }else if(what==='course'){
   // One surveyed course from its first hole to its last: course real folder id from to. Its ground is fetched hole by hole.
   const id=process.argv[5]||'links',from=+(process.argv[6]||1),to=+(process.argv[7]||18),every=process.argv[8]!=='tee';
   const {first,name}=await p.evaluate(async id=>{const c=(await import('./survey.js')).courses.find(c=>c.id===id);return {first:c.first,name:c.name}},id);
   await p.selectOption('#mode','set');await p.selectOption('#venue',String(first));assert.match((await p.innerText('#start h1')).replace(/\s+/g,' '),new RegExp(name.replace(/^The /,''),'i'));if(from===1)await pic(id+'-front');
   let total=0;for(let n=from;n<=to;n++){
    await p.selectOption('#mode','quick');await p.selectOption('#course',String(first+n-1));await p.click('#play');await p.waitForSelector('#game:not([hidden])');await p.waitForFunction(()=>!document.querySelector('#play').disabled);await p.waitForTimeout(500);assert.match(await p.innerText('#holelabel'),new RegExp('Hole '+n+'\\b'));await pic(id+'-'+n);
    if(every){for(let k=0;k<14;k++){await swing();await p.waitForTimeout(30);if(shots&&k===0){await p.waitForTimeout(200);await pic(id+'-'+n+'-second')}if(await p.locator('#modal').isVisible())break}
     const t=(await p.innerText('#info')).replace(/\s+/g,' '),s=+t.match(/(\d+) strokes/)[1];total+=s;console.log(id,'hole',n,'|',t.split('/').slice(0,3).join('/'))}
    await home()
   }console.log('PASS',name,'holes',from,'to',to,every?total+' strokes':'opened')
  }else if(what==='still'){
   // One fixed frame of three Pines holes, to compare before and after a change.
   await p.evaluate(()=>{performance.now=()=>5000});for(const n of [0,8,15]){await p.selectOption('#course',String(n));await p.click('#play');await p.waitForTimeout(500);await p.locator('#view').evaluate(c=>c.style.zIndex=99999);await p.screenshot({path:path.join(shots,'still-'+n+'.png')});await p.locator('#view').evaluate(c=>c.style.zIndex='');await home()}
  }else if(what==='auto'){
   // Auto must step down on a slow chip, only between shots, and stay on High on a fast one (RTX=1).
   await p.setViewportSize({width:1920,height:1080});await p.selectOption('#mode','quick');await p.selectOption('#course','10');await p.selectOption('#sky','rain');await p.click('#play');const level=()=>p.evaluate(()=>document.getElementById('view').dataset.graphics),seen=[await level()]
   for(let k=0;k<50;k++){await p.waitForTimeout(500);const l=await level();if(l!==seen.at(-1))seen.push(l)}
   console.log('auto levels',seen.join(' > '),'| ball still on',await p.innerText('#lie'),'stroke',await p.innerText('#count'));assert.equal(await p.innerText('#count'),'1');if(process.env.RTX)assert.deepEqual(seen,['high'])
  }else if(what==='clip'){
   // One hole played by the caddie's advice, recorded from the game picture (no panels): clip real folder hole sky
   await p.setViewportSize({width:1920,height:1080});await p.selectOption('#mode','quick');await p.selectOption('#course',process.argv[5]||'2');await p.selectOption('#sky',process.argv[6]||'clear');await p.click('#play');await p.waitForTimeout(800)
   await p.evaluate(()=>{const r=window.__rec=new MediaRecorder(document.getElementById('view').captureStream(60),{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:5e6});window.__bits=[];r.ondataavailable=e=>window.__bits.push(e.data);r.start(500)});await p.waitForTimeout(900)
   for(let n=0;n<8&&!(await p.locator('#modal').isVisible());n++){await p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing'||document.getElementById('modal').open);if(await p.locator('#modal').isVisible())break
    const g=+(await gauge()).target;await p.keyboard.press('Space');await p.waitForFunction(g=>+document.getElementById('gauge').dataset.g>=g-.012,g,{polling:'raf'});await p.keyboard.press('Space');await p.waitForTimeout(1500);await p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing'||document.getElementById('modal').open,null,{timeout:20000});await p.waitForTimeout(500)}
   const data=await p.evaluate(()=>new Promise(r=>{window.__rec.onstop=()=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(new Blob(window.__bits))};window.__rec.stop()}));fs.mkdirSync(shots,{recursive:true});fs.writeFileSync(path.join(shots,'one-hole.webm'),Buffer.from(data,'base64'));console.log('clip',Math.round(data.length*.75/1e6*10)/10,'MB',(await p.innerText('#info')).split('\n').filter(Boolean).slice(0,2).join(' | '))
  }else if(what==='scene'){
   // One shot, frozen at chosen moments: scene real folder "hole:sky:x:d:club:at,at,..." ("-" keeps the tee or the caddie's club), at = ms after the strike, a = address, g = gauge
   await p.setViewportSize({width:1920,height:1080})
   for(const item of process.argv[5].split(';')){const [n,sky,x,d,club,at]=item.split(':');await home();await p.selectOption('#mode','quick');await p.selectOption('#course',n);await p.selectOption('#sky',sky);await p.click('#play');await p.waitForTimeout(300)
    if(x!=='-')await p.evaluate(([x,d])=>new Promise(r=>{window.__probe=(a,b,c,e,put)=>{window.__probe=null;put({x:+x,d:+d});r()}}),[x,d]);if(club!=='-')await p.selectOption('#club',club);await p.waitForTimeout(1500)
    const list=at.split(','),name=k=>n+'-'+sky+(x==='-'?'':'-'+x+'-'+d)+'-'+k;if(list[0]==='a'){await pic(name('address'));list.shift()}
    const target=Math.min(1,+(await gauge()).target);await p.evaluate(()=>{window.__hit=undefined;window.__held=0});await p.keyboard.press('Space');await p.waitForFunction(t=>+document.getElementById('gauge').dataset.g>=t||window.__g>=t,target,{timeout:2500}).catch(()=>{})
    if(list[0]==='g'){await pic(name('gauge'));list.shift()}
    for(let k=0;k<list.length;k++){const ms=+list[k];await p.evaluate(ms=>{window.__held=0;window.__probe=(now,phase)=>{if(phase!=='flight')return;window.__hit??=now;if(!window.__held&&now-window.__hit>=ms){window.__held=now;performance.now=()=>now}}},ms);if(!k)await p.keyboard.press('Space');else await p.evaluate(()=>{const at=performance.now();delete performance.now;const own=performance.now.bind(performance),lag=own()-at;performance.now=()=>own()-lag});await p.waitForFunction(()=>window.__held,null,{timeout:15000});await p.waitForTimeout(150);await pic(name(ms))}
    await p.evaluate(()=>{window.__probe=null;delete performance.now});console.log(item,await p.innerText('#lie'))}
  }else if(what==='look'){
   // Quick looks at chosen holes without the panels: look real folder "hole:sky:view,..." view: tee, green, fly, up
   await p.setViewportSize({width:1920,height:1080});await p.addStyleTag({content:'#game,#start{opacity:0!important}'})
   for(const item of process.argv[5].split(',')){const [n,sky='clear',view='tee',x,d]=item.split(':');await p.selectOption('#mode',n==='18'?'range':n==='19'?'putt':'quick');if(!['18','19'].includes(n))await p.selectOption('#course',n);if(await p.locator('#sky').isEnabled()&&!['18','19'].includes(n))await p.selectOption('#sky',sky);
    await p.click('#play',{force:true});if(view==='green')await p.evaluate(()=>window.__peek=1);if(x)await p.evaluate(([x,d])=>new Promise(r=>{window.__probe=(a,b,c,e,put)=>{window.__probe=null;put({x:+x,d:+d});r()}}),[x,d]);if(view==='up')await p.click('#mapwrap',{force:true});if(view==='fly'){await p.click('#fly',{force:true});await p.waitForTimeout(+(process.env.AT||3000))}
    await p.waitForTimeout(900);await p.screenshot({path:path.join(shots,item.replaceAll(':','-')+'.png')});await home()}
  }else if(what==='both'){
   // The Rev 5 tools and the Rev 6 aerial, action box and shaping used together.
   const text=id=>p.innerText('#'+id),val=id=>p.inputValue('#'+id),box=id=>p.locator('#'+id).boundingBox(),same=(a,b)=>['x','y','width','height'].every(k=>Math.abs(a[k]-b[k])<.6)
   const step=ms=>p.evaluate(ms=>{window.__now=(window.__now??performance.now())+ms;performance.now=()=>window.__now;return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))},ms)
   const tap=()=>p.evaluate(()=>document.getElementById('swing').click()),slide=(id,v)=>p.evaluate(([id,v])=>{const c=document.getElementById(id);c.value=v;c.oninput()},[id,v])
   const left=()=>p.evaluate(()=>[...document.querySelectorAll('#forecast .cStats div')].at(-1).lastChild.textContent),pressed=id=>p.getAttribute('#'+id,'aria-pressed')
   await begin('quick')
   await p.selectOption('#shape','fade');assert.equal(await val('curve'),'60');assert.match(await text('shapeSay'),/fade/i)
   await p.selectOption('#shape','punch');assert.equal(await val('curve'),'0');assert(+await val('loft')<-80);assert.match(await text('shapeSay'),/low/i)
   await slide('curve',-100);assert.equal(await val('shape'),'custom');assert.match(await text('shapeSay'),/big draw/i)
   await p.selectOption('#club','13');assert(await p.locator('#shape').isDisabled());await p.keyboard.press('KeyC');assert.equal(await val('shape'),'straight');console.log('PASS the shape list and the sliders set the same shot')
   // A planned curve still finishes near the same spot in the preview.
   await p.keyboard.press('KeyP');assert.equal(await pressed('preview'),'true');const straight=parseInt(await left());await p.selectOption('#shape','draw');const drawn=parseInt(await left());assert(Math.abs(straight-drawn)<30,'the preview ignores the planned start line: '+straight+' '+drawn)
   const plan=[await text('angle'),await val('power')];await p.click('#findLine');if(await text('findLine')==='Undo'){await p.click('#findLine');assert.deepEqual([await text('angle'),await val('power')],plan)}assert.equal(await val('shape'),'draw');console.log('PASS preview, Find line and Undo with a draw:',straight,'and',drawn,'yd left')
   // First person and aerial swap cleanly and aerial returns to the view before it.
   await p.keyboard.press('Digit1');assert.equal(await pressed('first'),'true');await p.click('#mapwrap');assert.equal(await pressed('mapwrap'),'true');assert.equal(await pressed('first'),'false');await p.click('#landing');await p.waitForTimeout(500);assert.equal(await pressed('mapwrap'),'true');await pic('aerial-landing')
   await p.keyboard.press('KeyV');assert.equal(await pressed('first'),'true');assert.equal(await pressed('mapwrap'),'false');await p.click('#landing');await p.waitForTimeout(300);await pic('landing');await p.click('#landing');console.log('PASS first person, aerial and landing views')
   // One place for the button, also in the replay with its own controls above it.
   const b0=await box('swing');await step(0);await tap();await step(900);assert(same(b0,await box('swing')));await tap();await step(2600);await step(1500);assert.equal(await text('swing'),'Skip');assert(await p.locator('#telemetry').isVisible());assert(same(b0,await box('swing')));await tap();await p.evaluate(()=>{delete performance.now})
   if(await p.locator('#replay').isVisible()){await p.click('#replay');const d=await box('deck'),q=await box('panel');assert(same(b0,await box('swing')));assert(d.y+d.height<=q.y,'replay controls cover the action box');await p.click('#swing')}console.log('PASS the button keeps its place in flight and replay')
   const last=await p.evaluate(()=>JSON.parse(localStorage.getItem('tg04v5log')).at(-1));assert.match(last.form,/draw/);assert(Math.abs(last.side)<45,'side is measured from the start line');console.log('PASS Shot Lab keeps the shape:',last.form,last.side,'yd to the side')
   // Nothing covers anything else at five window sizes, with every tool open.
   for(const [vw,vh] of [[1920,1080],[1360,816],[1100,700],[820,1100],[390,844]])for(const mode of ['quick','putt','ladder'])for(const air of [false,true]){
    await home();await p.setViewportSize({width:vw,height:vh});await begin(mode);if(await pressed('preview')==='false')await p.keyboard.press('KeyP');if(await pressed('first')==='true')await p.keyboard.press('Digit1');if(air)await p.keyboard.press('KeyV');await p.waitForTimeout(60);await pic(['tools',vw,mode,air?'aerial':'player'].join('-'))
    const bad=await p.evaluate(()=>{const out=[],list=['#card','#mapwrap','#panel','#gauge','#event','#assist','#fly','#first','#preview','#drills','#zoomIn','#zoomOut','#zoomTarget','#zoomFit','#forecast'].map(s=>[s,document.querySelector(s).getBoundingClientRect()]).filter(x=>x[1].width)
     for(const [n,r] of list)if(r.left<0||r.top<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5)out.push(n+' is off the screen')
     for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const [m,a]=list[i],[n,b]=list[j];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)out.push(m+' over '+n)}return out})
    if(bad.length)errors.push([vw,mode,air,...bad].join(' '))}
   assert.deepEqual(errors,[]);console.log('PASS nothing overlaps at five window sizes')
  }else if(what==='aerial'){
   // Rev 6: the hole map opens the aerial view, the shot is changed and zoomed there, the button never moves, and shapes land on the target line.
   const text=id=>p.innerText('#'+id),box=id=>p.locator('#'+id).boundingBox(),same=(a,b)=>['x','y','width','height'].every(k=>Math.abs(a[k]-b[k])<.6),settle=()=>p.waitForTimeout(700)
   const sight=()=>p.evaluate(()=>{const c=document.getElementById('sight');return {hidden:c.hidden,pic:c.hidden?0:c.toDataURL().length}}),look=()=>p.locator('#sight').screenshot()
   await begin('quick');assert.equal(await p.locator('#camera').count(),0);await pic('player')
   await p.click('#mapwrap');await settle();assert.equal(await text('mapNote'),'Back To Ball');assert(!(await sight()).hidden);await pic('aerial');console.log('PASS the hole map opens the aerial view, no Aerial button')
   const w=1360,hh=816,carry=()=>text('project'),far=async()=>parseInt(await carry()),was=[await text('angle'),await far()]
   await p.mouse.click(w*.5+40,hh*.55);await settle();const short=[await text('angle'),await far(),await text('clubname')];assert(short[1]<was[1]-20,'clicking nearer did not shorten: '+was+' '+short);await pic('aerial-click');console.log('PASS clicking the ground sets the shot:',was.join(' '),'to',short.join(' '))
   // Find the gold target from the page's own numbers, then drag it.
   const spot=()=>p.evaluate(()=>{const c=document.getElementById('sight'),x=c.getContext('2d').getImageData(0,0,c.width,c.height),r=c.width/innerWidth;let sx=0,sy=0,n=0;for(let y=0;y<c.height;y++)for(let i=0;i<c.width;i++){const k=(y*c.width+i)*4;if(x.data[k]===255&&x.data[k+1]===224&&x.data[k+2]===138&&x.data[k+3]===255){let ok=1;for(const [a,b] of [[17,0],[-17,0],[0,17],[0,-17]]){const q=((y+Math.round(b*r))*c.width+i+Math.round(a*r))*4;if(!(x.data[q]>200&&x.data[q+1]>180&&x.data[q+2]<190))ok=0}if(ok){sx+=i;sy+=y;n++}}}return n?{x:sx/n/r,y:sy/n/r}:null})
   const t=await spot();assert(t,'no target drawn');assert(Math.hypot(t.x-(w*.5+40),t.y-hh*.55)<14,'the target is not where the click was: '+JSON.stringify(t))
   await p.mouse.move(t.x,t.y);await p.mouse.down();await p.mouse.move(t.x-60,t.y-70,{steps:6});await settle();await p.mouse.up();const t2=await spot();assert(Math.hypot(t2.x-t.x+60,t2.y-t.y+70)<14,'drag missed '+JSON.stringify([t,t2]));console.log('PASS dragging the target moves the shot:',await text('angle'),await carry(),await text('clubname'))
   // Zoom about the target: it stays under the pointer.
   for(let i=0;i<4;i++)await p.mouse.wheel(0,-240);await p.waitForTimeout(100);await p.mouse.move(t2.x,t2.y);await settle();await settle();await pic('aerial-zoomed');const kept=await text('project');await p.click('#zoomTarget');await settle();await settle();const mid=await spot();assert(Math.hypot(mid.x-w/2,mid.y-hh/2)<25,'Landing did not centre: '+JSON.stringify(mid));await pic('aerial-landing');assert.equal(await text('project'),kept)
   await p.mouse.move(w*.3,hh*.6);await p.mouse.down();await p.mouse.move(w*.3+120,hh*.6,{steps:5});await p.mouse.up();await settle();const m2=await spot();assert(Math.abs(m2.x-mid.x-120)<14&&Math.abs(m2.y-mid.y)<14,'drag did not pan '+JSON.stringify([mid,m2]));assert.equal(await text('project'),kept);console.log('PASS zoom and drag move the view, the shot stays',kept)
   // Adjust while zoomed in.
   await p.mouse.click(m2.x+90,m2.y+60);await settle();const m3=await spot();assert(Math.hypot(m3.x-m2.x-90,m3.y-m2.y-60)<14);await p.click('#zoomFit');await settle();await settle()
   // Shape in the aerial view.
   await p.selectOption('#club','0');await p.evaluate(()=>{const c=document.getElementById('curve');c.value=100;c.oninput()});await settle();assert.match(await text('shapeSay'),/fade/i);await pic('aerial-fade')
   // The button: same place in every step of the swing.
   // The clock is stepped by hand, so slow pictures do not run the gauge out.
   const step=ms=>p.evaluate(ms=>{window.__now=(window.__now??performance.now())+ms;performance.now=()=>window.__now;return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))},ms)
   const home0=await box('swing'),tap=()=>p.evaluate(()=>document.getElementById('swing').click());await step(0);await tap();await step(1100);const b1=await box('swing');assert.equal(await text('swing'),'Set Power');assert(await p.locator('#abort').isVisible());await pic('step-power');await tap();await step(350);const b2=await box('swing');assert.match(await text('swing'),/Shape/);await pic('step-shape')
   await step(2500);await step(1200);const b3=await box('swing');assert.equal(await text('swing'),'Skip');await pic('step-flight');for(const b of [b1,b2,b3])assert(same(home0,b),'the button moved '+JSON.stringify([home0,b]));await tap();await p.evaluate(()=>{delete performance.now});assert.match(await text('swing'),/^(Swing|Complete)$/);console.log('PASS Swing, Set Power, Shape The Shot and Skip share one place')
   assert.equal(await text('mapNote'),'Back To Ball');await settle();await pic('aerial-second');await p.keyboard.press('Escape');await settle();assert.equal(await text('mapNote'),'Open Aerial');assert((await sight()).hidden);await pic('player-second')
   await p.keyboard.press('KeyX');await p.keyboard.press('KeyX');await p.keyboard.press('KeyW');assert.match(await text('shapeSay'),/^High Slight Fade$/i);console.log('PASS keys set',await text('shapeSay'))
  }else if(what==='shape'){
   const text=id=>p.innerText('#'+id),box=id=>p.locator('#'+id).boundingBox(),same=(a,b)=>['x','y','width','height'].every(k=>Math.abs(a[k]-b[k])<.6),settle=()=>p.waitForTimeout(700)
   await begin('range');await p.selectOption('#club','0');await p.evaluate(()=>{const c=document.getElementById('curve');c.value=-100;c.oninput()});await settle();await pic('player-draw')
   // A clean strike with a full draw planned: the shot record keeps the shape.
   const aim=+(await gauge()).target;await swing();const s=await shot();assert.equal(s.shape,-1);console.log('PASS the planned shape is hit without steering:',(await p.evaluate(()=>document.getElementById('receipt').textContent)).slice(0,60))
   await home();await begin('putt');assert(await p.locator('#curve').isDisabled());await p.click('#mapwrap');await settle();await pic('aerial-putt')
   for(const [vw,vh] of [[1920,1080],[1100,700],[820,1100],[390,844]]){await home();await p.setViewportSize({width:vw,height:vh});await begin('quick');const a=await box('swing');await pic('size-'+vw);await p.click('#mapwrap');await settle();await pic('size-'+vw+'-aerial');await p.evaluate(()=>{const n=performance.now();performance.now=()=>n;document.getElementById('swing').click()});await p.waitForTimeout(100);assert(same(a,await box('swing')),vw+' button moved');await pic('size-'+vw+'-power');await p.evaluate(()=>{delete performance.now});const over=await p.evaluate(()=>{const r=document.getElementById('panel').getBoundingClientRect();return r.left<0||r.right>innerWidth||r.bottom>innerHeight||[...document.querySelectorAll('#panel button,#panel input,#panel select')].some(e=>{const q=e.getBoundingClientRect();return q.width&&(q.left<r.left-1||q.right>r.right+1||q.bottom>r.bottom+1||q.top<r.top-1)})});assert(!over,vw+' panel overflows');await p.keyboard.press('Escape')}
   console.log('PASS four window sizes, button fixed and nothing outside the box')
  }else if(what==='frames'){
// Frame time at 1920 x 1080 with no refresh cap. frames real - "hole:sky,..." ; GFX picks the level
   await p.setViewportSize({width:1920,height:1080});console.log(await p.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)}))
   for(const item of (process.argv[5]||'0:clear,10:rain,7:dusk,103:clear').split(',')){const [n,sky,mode='quick']=item.split(':');await home();await p.selectOption('#mode',mode);if(mode==='quick'){await p.selectOption('#course',n);await p.selectOption('#sky',sky)}
    await p.evaluate(()=>{const t=performance.now();window.__t0=t});await p.click('#play');const build=await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(Math.round(performance.now()-window.__t0))))));await p.waitForTimeout(900)
    const r=await p.evaluate(async()=>{const gap=[];let last=0,on=true;const gl=document.getElementById('view').getContext('webgl2'),px=new Uint8Array(4),tick=t=>{gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);t=performance.now();if(last)gap.push(t-last);last=t;if(on)requestAnimationFrame(tick)};requestAnimationFrame(tick);await new Promise(r=>setTimeout(r,2500));on=false;gap.sort((x,y)=>x-y);const q=f=>+gap[Math.floor(gap.length*f)].toFixed(1);return {median:q(.5),p95:q(.95),worst:+gap.at(-1).toFixed(1)}})
    console.log((process.env.GFX||'auto').padEnd(7),item.padEnd(12),JSON.stringify(r),'build',build,'ms, level',await p.evaluate(()=>document.getElementById('view').dataset.graphics))}
  }else{
   // pictures for people, on the real clock
   const fill=async ms=>{await p.keyboard.press('Space');await p.waitForTimeout(ms)},ready=()=>p.waitForFunction(()=>document.getElementById('swing').textContent==='Swing')
   // Stop the clock a set time after the strike, take the picture, then let it run on.
   const arm=ms=>p.evaluate(ms=>{window.__held=0;window.__probe=(now,phase)=>{if(phase!=='flight')return;window.__hit??=now;if(!window.__held&&now-window.__hit>=ms){window.__held=now-window.__hit;performance.now=()=>now}}},ms),still=async(ms,name)=>{await p.waitForFunction(()=>window.__held);await p.waitForTimeout(80);await pic(name);const at=await p.evaluate(()=>window.__held);console.log('picture',name,at.toFixed(0),'ms after the strike');assert(at<ms+120,name+' was taken late')}
   const run=()=>p.evaluate(()=>{if(window.__held)window.__probe=null;const at=performance.now();delete performance.now;const own=performance.now.bind(performance),lag=own()-at;performance.now=()=>own()-lag})
   await pic('home');await begin('quick');await p.waitForTimeout(500);await pic('address');await fill(850);await pic('mid-backswing');await p.waitForTimeout(600);await pic('risk-zone');await arm(10);await p.keyboard.press('Space');await p.keyboard.down('ArrowLeft');await p.waitForTimeout(1300);await pic('shaping');await p.keyboard.up('ArrowLeft')
   await still(10,'impact');await arm(560);await run();await still(560,'finish');await arm(2600);await run();await still(2600,'flight');await run();await ready();await p.waitForTimeout(300);await pic('after-shot')
   let best=0
   for(let hole=0;hole<18&&best<1.6;hole++){await home();await p.selectOption('#mode','quick');await p.selectOption('#course',String(hole));await p.click('#play');for(let n=0;n<4;n++){const v=Math.abs(+(await gauge()).push),lie=await p.innerText('#lie');if(v>best&&!/Green|Tee/.test(lie)){best=v;await p.waitForTimeout(150);await pic('slope')}await swing();await p.waitForTimeout(30);if(await p.locator('#modal').isVisible())break}}
   console.log('largest slope push found',best.toFixed(2),'degrees')
   await home();await p.selectOption('#mode','putt');await p.click('#play');await p.waitForTimeout(400);await pic('putting');await fill(700);await p.evaluate(()=>{window.__hit=undefined});await arm(400);await p.keyboard.press('Space');await still(400,'putting-stroke');await run();await ready()
   await p.evaluate(()=>localStorage.setItem('tg04controls',JSON.stringify({hand:'left'})));await p.reload();await p.waitForSelector('#play:enabled');await begin('quick');await fill(850);await pic('left-handed')
   await p.evaluate(()=>localStorage.removeItem('tg04controls'))
   for(const [n,w,h] of [['1920',1920,1080],['phone',390,844]]){await p.setViewportSize({width:w,height:h});await p.reload();await p.waitForSelector('#play:enabled');await p.waitForTimeout(400);await pic('home-'+n);await begin('quick');await p.waitForTimeout(400);await pic('play-'+n)
    // nothing may overlap the ball, the pin label or each other; every button is at least 44 px tall
    const bad=await p.evaluate(()=>{const $=s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null||getComputedStyle(e).position==='absolute').filter(e=>!e.hidden&&e.getBoundingClientRect().width),R=e=>e.getBoundingClientRect(),hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1,out=[],box=['#card','#cams','#mapwrap','#panel'].map(s=>[s,$(s)[0]]).filter(x=>x[1]);
     for(let i=0;i<box.length;i++)for(let j=i+1;j<box.length;j++)if(hit(R(box[i][1]),R(box[j][1])))out.push(box[i][0]+' over '+box[j][0]);for(const b of $('#game button'))if(R(b).height<43.5)out.push('short button '+b.id);if(document.documentElement.scrollWidth>innerWidth)out.push('page is wider than the screen');return out});console.log(n,bad.length?bad.join(', '):'no overlaps, buttons 44 px or taller');assert.deepEqual(bad,[])}
  }
  assert.deepEqual(errors,[]);console.log(what,physics,'PASS, no console errors')
 }catch(e){console.error('FAIL',e.stack.slice(0,900),errors);process.exitCode=1}finally{await br.close();server.close()}
})
