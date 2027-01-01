// Checks Putt Putt on the Blender holes: every hole has its picture and its 3D file, the picture lies exactly under the cup and the boards,
// the 3D ground is where the ball is, a real swing works in both views, and a reshaped hole goes back to the drawn look.
//   node tools/test-putt3d.cjs [picture folder]      FROM=1 TO=36 picks part of the 36 holes
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const {chromium}=(()=>{try{return require('playwright-core')}catch{return require(path.resolve(__dirname,'../../../tools/node_modules/playwright-core'))}})()
const root=path.resolve(process.env.ROOT||path.join(__dirname,'..')),shots=process.argv[2],from=+(process.env.FROM||1),to=+(process.env.TO||36)
const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.wasm':'application/wasm'}
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.writeHead(404).end();r.writeHead(200,{'content-type':type[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)})
server.listen(0,'127.0.0.1',async()=>{
 const br=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),errors=[]
 const open=async hook=>{const c=await br.newContext({viewport:{width:1100,height:1000}}),p=await c.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()===404&&!/favicon/.test(r.url()))errors.push('missing '+r.url())})
  await p.addInitScript(h=>{if(h)window.__MG_HOOK=1;window.__MG_FPDBG=1;if(!h)localStorage.setItem('mg-mode','putt')},hook);await p.goto(`http://127.0.0.1:${server.address().port}/classic.html`);await p.waitForTimeout(1800);return p}
 try{
  const p=await open(true);let worst=0
  for(let n=from;n<=to;n++){
   const c=n<=18?'tour':'garden',i=(n-1)%18,name=c+'-'+String(i+1).padStart(2,'0')
   const r=await p.evaluate(async([c,i])=>{
    const W=ms=>new Promise(r=>setTimeout(r,ms)),m=window.__mg;m.setMode('putt');m.useCourse(c);m.setView('fp');m.load(i);
    const h=m.HOLES[i];for(let k=0;k<100;k++){m.fpFrame(.02);if(m.art.shown&&__fp.st.loaded)break;await W(100)}
    const key=m.art.key,ok=m.art.shown&&__fp.st.loaded;if(!ok)return{key,ok};
    // the dark cup in the picture against the cup the ball drops into
    const im=new Image();im.src='putt3d/'+key+'.jpg';await im.decode();const s=im.naturalWidth/800,R=17,q=document.createElement('canvas');q.width=q.height=Math.round(R*2*s);const x=q.getContext('2d');x.drawImage(im,(h.cup[0]-R)*s,(h.cup[1]-R)*s,R*2*s,R*2*s,0,0,q.width,q.height);
    const d=x.getImageData(0,0,q.width,q.height).data;let sx=0,sy=0,k=0;for(let b=0;b<q.height;b++)for(let a=0;a<q.width;a++){const o=(b*q.width+a)*4;if(Math.hypot(a/s-R,b/s-R)<13.5&&d[o]+d[o+1]+d[o+2]<190){sx+=a+.5;sy+=b+.5;k++}}
    const off=Math.hypot(sx/k/s-R,sy/k/s-R),rad=Math.sqrt(k/Math.PI)/s;
    // the 3D ball stands at the same spot of the 3D hole
    __fp.skip();m.fpFrame(.02);const b=__fp.st.ball,g=m.get().ball;
    return{key,ok,off,rad,bx:b[0]*100+250-g.y,bz:-b[2]*100+400-g.x,y:b[1]}
   },[c,i])
   assert(r.ok,name+' did not load: '+JSON.stringify(r));assert(r.key.startsWith(name));assert(r.off<1.2,name+' cup is '+r.off+' px off');assert(r.rad>10&&r.rad<14,name+' cup size '+r.rad);assert(Math.abs(r.bx)<.01&&Math.abs(r.bz)<.01&&r.y>0&&r.y<.5,name+' ball '+JSON.stringify(r));worst=Math.max(worst,r.off)
   if(shots){fs.mkdirSync(shots,{recursive:true});await p.evaluate(async()=>{for(let k=0;k<12;k++){__mg.update(.03);__mg.fpFrame(.06)}});await p.locator('.stage').screenshot({path:path.join(shots,name+'-3d.png')});await p.evaluate(()=>{__mg.setView('top');__mg.fpFrame(.02)});await p.waitForTimeout(200);await p.evaluate(()=>__mg.draw());await p.locator('.stage').screenshot({path:path.join(shots,name+'.png')})}
  }
  console.log('PASS holes '+from+' to '+to+': picture, 3D file, ball place; cup at most '+worst.toFixed(2)+' px off')
  if(from===1){
   await p.evaluate(()=>{const m=window.__mg;m.setView('top');m.useCourse('garden');m.load(1)});assert.equal(await p.evaluate(()=>__mg.art.key),'garden-02');await p.evaluate(()=>{const m=window.__mg;m.HOLES[1].cup=[600,300];m.load(1)});assert.equal(await p.evaluate(()=>__mg.art.key),'');console.log('PASS a reshaped hole uses the drawn look');await p.context().close()
   const u=await open(false);await u.waitForFunction(()=>!document.getElementById('viewBtn').hidden);await u.waitForTimeout(2200)
   const strokes=()=>u.locator('#hStrokes').textContent();const bx=await u.locator('#c').boundingBox();await u.mouse.move(bx.x+400,bx.y+300);await u.mouse.down();await u.mouse.move(bx.x+330,bx.y+300,{steps:4});await u.mouse.up();assert.equal(await strokes(),'1');console.log('PASS drag and release from above')
   await u.click('#viewBtn');await u.waitForFunction(()=>window.__fp&&__fp.st.loaded&&__fp.st.active&&!__fp.st.intro,null,{timeout:40000});await u.waitForTimeout(6000)
   const s0=+await strokes();await u.click('#fpPad');await u.waitForTimeout(500);await u.click('#fpPad');await u.waitForTimeout(3000);assert(+await strokes()>s0,'the swing in 3D counts');assert.equal(await u.locator('#viewBtn').textContent(),'Play From Above');await u.click('#viewBtn');console.log('PASS two-press swing in 3D, and back')
  }
  assert.deepEqual(errors,[]);console.log('putt putt Blender holes PASS, no errors')
 }catch(e){console.log('FAIL',e.stack||e,errors.slice(0,5));process.exitCode=1}finally{await br.close();server.close()}
})
