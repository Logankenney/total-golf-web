import {tracer} from './tracer.js';
import {playback} from './flight-clock.js';
import * as tourV from './tour.js';
import * as T from './three.module.js';
import {Swing,strikeError,stray,strikeWord,resultWord,shapeName} from './swing.js';
import {drawGauge} from './gauge.js';
import {golfer} from './golfer.js';
import {EDITOR,START,readSeats,unpack} from './mees.js';
import {meeLab} from './mee-editor.js';
import {sound,tone,thud,rumble,ready as awake} from './sound.js';
import {drawHoleMap} from './map.js';
import {readout} from './monitor.js';
import {book} from './book.js';
import {SEATS,canPair,freshSeats,nextSeat,lead,longest,won,cleanName,upgrade} from './duo.js';
import {online,rules,newRound} from './online.js';
import {scenery} from './scenery.js';
import {makeLook,Governor,QUALITY,levelOf} from './look.js';
import {golfBall} from './details.js';
import {courses,loadCourses,editId,here as grounded,ready as fetchGround} from './survey.js';
import * as data from './tables.js';
import * as edits from './edits.js';
import * as helper from './helper.js';
import {readAtlas,clubs,hole,distance,simulate,recommend,settings,configure,isReal,levels,shotGauge,strayYards,powerFor,reachAt,planShot,powerToReach,clubFor} from './links.js';
const $=id=>document.getElementById(id), txt=(id,t)=>{const el=$(id);if(el.textContent!==String(t))el.textContent=t};
const {sin,cos,min,max,round,abs,hypot,atan2,PI}=Math;
const clamp=(x,a,b)=>max(a,min(x,b)),yd=m=>round(m/.9144),measure=m=>m<12?(m*3.281).toFixed(1)+' ft':yd(m)+' yd',sign=n=>n===0?'E':n>0?'+'+n:''+n;
const $b=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{$('modal').close();fn()};return b};
const safeGet=k=>{try{return JSON.parse(localStorage.getItem('tg04'+k))}catch{return null}},save=(k,v)=>{try{localStorage.setItem('tg04'+k,JSON.stringify(v))}catch{}};
const stats=safeGet('stats')||{shots:0,holes:0,best:0,birdies:0,aces:0,putts:0,wins:0,level:0,rounds:0};
configure(safeGet('settings')||{});
let resume=safeGet('round');sound.on=safeGet('sound')??true;
let reviewResult=false
function box(title,html,actions,locked=false){
 // Replay a scoring shot without awarding points twice or losing the next-tee action.
 if(locked&&phase==='done'&&lastShot&&actions.length===1){
  actions.push(['Replay shot',()=>{reviewResult=true;playFlight(true)}])
 }
 $('tourArt').hidden=title!=='Clubhouse';
 $('info').innerHTML='<h2>'+title+'</h2>'+html;
 $('actions').replaceChildren(...actions.map(([label,fn])=>$b(label,fn||(()=>{}))));
 $('actions').firstChild.className='gold';$('modal').oncancel=e=>{if(locked)e.preventDefault()};
 if(!$('modal').open)$('modal').showModal();
}
const range=(a,n)=>Array.from({length:n},(_,j)=>a+j), day=Math.floor((Date.now()-new Date().getTimezoneOffset()*60000)/86400000);
const entries=range(0,20).map(hole),tour=[[0,1,2],[3,4,5,6,7,8],range(9,9),range(0,18)];
const selected=()=>+$('venue').value;
const canChoose=m=>['front','back','full','match','set'].includes(m);
// A set play through: 3, 6 or 18 holes of one course in order, from any hole. Past the 18th it carries on at the 1st.
const setLen=()=>[3,6,18].includes(+$('setSpan').value)?+$('setSpan').value:18,setStart=()=>(+$('setFrom').value||0)%18,setIds=()=>range(0,setLen()).map(j=>selected()+(setStart()+j)%18);
const holesSay=(a,z)=>a===z?'hole '+a:'holes '+a+' to '+z;
const setSay=()=>{const a=setStart()+1,n=setLen(),z=(a+n-2)%18+1,s=n===18?'all 18 holes in order'+(a>1?', starting at hole '+a:''):(z>=a?holesSay(a,z):holesSay(a,18)+', then '+holesSay(1,z))+' in order';return s[0].toUpperCase()+s.slice(1)};
const lineup=(m)=>m==='rush'?tourV.rush[0]:m==='ladder'?18:canChoose(m)?selected()+(m==='back'?9:m==='set'?setStart():0):m==='quick'?+$('course').value:m==='career'?tour[stats.level][0]:m==='daily'?day%18:m==='long'||m==='range'?18:m==='putt'?19:2;
const choices={rush:()=>tourV.rush.slice(),ladder:()=>tourV.ladder.map(()=>18),quick:()=>[+$('course').value],set:()=>setIds(),front:()=>range(selected(),9),back:()=>range(selected()+9,9),full:()=>range(selected(),18),match:()=>range(selected(),9),career:()=>tour[stats.level],pin:()=>[2,5,10,15],long:()=>[18,18,18],range:()=>[18],putt:()=>[19],daily:()=>[day%18]};
const desc={rush:'Six holes across both courses. Par earns 2 points, birdie 3, bogey 1.',ladder:'Five shots from 60 to 200 yd. Finish inside the gold ring for 100 points.',quick:'Pick any hole and play it out',set:'Saved after each shot',front:'Holes 1 to 9',back:'Holes 10 to 18',full:'All 18 holes, saved after each shot',match:'Two players take turns on one device, most holes wins',pin:'One shot at each par 3, lowest total distance wins',long:'Three drives, longest one counts',range:'Unlimited drives with shot data',putt:'Practise pace and break',daily:'One hole a day, beat your best'};
// The web edition (tools/build-web.mjs) runs inside a frame: the classic game opens over this page, and files cannot be downloaded.
const web=document.querySelector('meta[name=edition]')?.content==='web';
// Who plays: one player, or two taking turns. Local Match Play is always two.
const party={two:false,names:['Player 1','Player 2'],...safeGet('players')};party.names=[0,1].map(k=>cleanName(party.names?.[k],k));
const pairing=m=>m==='match'||party.two&&canPair(m);
const apart=m=>web&&party.net===true&&canPair(m); // one match on two devices (online.js)
const net=online({store:{get:()=>safeGet('online'),set:v=>save('online',v)},known:i=>!!entries[i]&&!entries[i].soon,start:startApart,lobby:()=>lobby()});
const desc2=m=>m==='pin'?'Two players take turns, lowest total distance wins':m==='long'?'Two players, three drives each, longest one wins':'Two players take turns, farthest from the pin plays first. Fewest strokes wins';
const modeName=m=>Array.from($('mode').options).find(o=>o.value===m).text;
function describe(){
 const m=$('mode').value;
 for(const btn of document.querySelectorAll('[data-play]'))btn.setAttribute('aria-pressed',btn.dataset.play===m)
 $('sky').hidden=['range','putt','daily','long','pin','ladder'].includes(m);$('course').hidden=m!=='quick';$('setSpan').hidden=$('setFrom').hidden=m!=='set';
 txt('desc',m==='career'?'Stage '+(stats.level+1)+' Of 4  ·  '+tour[stats.level].length+' Holes, finish at par or better to advance':desc[m]);
  const e=entries[+$('course').value];if(m==='quick'&&e?.course)txt('desc',e.course.name+'  ·  Par '+e.par+'  ·  '+yd(distance({x:0,d:0},e.pin))+' yd to the pin');
 $('resume').hidden=!resume;
 const far=apart(m),pair=far||pairing(m),who=far?'net':pair?'2':'1';$('party').hidden=!canPair(m);$('players').hidden=m==='match'&&!web;$('names').hidden=!pair;$('name1').parentElement.hidden=far;
 for(const o of $('players').children){o.setAttribute('aria-pressed',o.dataset.players===who);o.hidden=o.dataset.players==='net'?!web:o.dataset.players==='1'&&m==='match'}
 if(pair&&m!=='match')txt('desc',desc2(m));
 if(!$('play').disabled)txt('play',far?'Start Match':'Tee Off');
 if(far)txt('desc',net.status==='on'?'You play here, the other player on their own device. '+(m==='match'?'Most holes wins':desc2(m).replace(/^Two players( take turns)?, /,'').replace(/^./,c=>c.toUpperCase())):net.status==='none'?'This needs both players signed in to Claude, on this same page':'Connecting to other players');
 if(m==='set')txt('desc',setSay()+'  ·  '+$('desc').textContent);
 $('venue').hidden=!canChoose(m)||!entries[100];
 const i=lineup(m),a=entries[i]||entries[0],at=a.course,wet=!!at,own=wet&&at.id!=='glades',base=at?.first??0;
 const holes=m==='set'?setIds().map(k=>entries[k]||a):entries.slice(base,base+18);
 $('start').querySelector('h1').firstChild.nodeValue=m==='rush'?'':m==='ladder'?'Target ':wet&&!/^The /.test(at.name)?'':'The '
 txt('titleCourse',m==='rush'?'Tour Six':m==='ladder'?'Ladder':wet?at.name.replace(/^The /,''):'Pines');$('seriesName').innerHTML='<i></i> '+(wet?at.series??'Lowland Series':'Alpine Series');
 if(m==='rush'||m==='ladder')$('seriesName').innerHTML='<i></i> '+(m==='rush'?'Pines × Glades':'Practice Series')
 const group=wet?at.id:'pines',id=String(i%100+1).padStart(2,'0');
 const src='atlas/'+group+'-'+id+'.jpg';
 if($('scoutImage').getAttribute('src')!==src)$('scoutImage').src=src;
 $('start').classList.toggle('lowland',wet);$('start').classList.toggle('surveyed',own);$('start').style.setProperty('--plate',own?"url('atlas/"+group+"-cover.jpg')":'none');
 txt('scoutName',a.name);txt('scoutId',(i===18||i===19?'Practice':'Hole '+id+'  ·  Par '+a.par)+(a.edit?'  ·  Original view':''));
 txt('tag',holes.length+' Holes   ·   Par '+holes.reduce((s,k)=>s+k.par,0)+'   ·   '+holes.reduce((s,k)=>s+(k.card||yd(distance({x:0,d:0},k.pin))),0).toLocaleString()+' yd');
 if(m==='rush')txt('tag','6 holes   ·   Stableford   ·   Best '+(stats.rush||0)+' pts')
 if(m==='ladder')txt('tag','5 shots   ·   Precision   ·   Best '+(stats.ladder||0)+' / 500')
}
$('venue').onchange=()=>{startList();describe()};$('setSpan').onchange=$('setFrom').onchange=describe;
for(const o of $('players').children)o.onclick=()=>{party.net=o.dataset.players==='net';party.two=party.net?party.two:o.dataset.players==='2';save('players',party);describe()};
for(const k of [0,1]){const el=$('name'+k);el.value=party.names[k];el.previousElementSibling.style.background=SEATS[k].css;el.onfocus=()=>el.select();el.onchange=()=>{el.value=party.names[k]=cleanName(el.value,k);save('players',party)}}
for(const btn of document.querySelectorAll('[data-play]'))btn.onclick=()=>{$('mode').value=btn.dataset.play;$('mode').onchange()}
$('film').onclick=()=>{$('cinema').showModal();$('cinema').querySelector('video').play().catch(()=>{})}
$('endfilm').onclick=()=>$('cinema').close()
$('cinema').onclose=()=>$('cinema').querySelector('video').pause()
// ---------- two devices: the first screen ----------
// Who is waiting for an opponent, and a match to go back to.
function lobby(){
 if(playing())return
 const list=$('lobby'),saved=net.saved(),rows=[],offers=net.offers()
 const row=(who,m,label,fn)=>{const e=document.createElement('div'),s=document.createElement('span'),b=document.createElement('button'),first=entries[m.ids[0]];s.textContent=who+'  ·  '+modeName(m.m)+'  ·  '+(m.ids.length>1?first.course?.name||'The Pines':first.name)+(m.m==='set'?'  ·  '+m.ids.length+' holes from '+(m.ids[0]%100+1):'');b.textContent=label;b.className='gold';b.onclick=fn;e.append(s,b);rows.push(e)}
 if(saved)row('Your match with '+saved.match.names[1-saved.seat],saved.match,'Rejoin',()=>net.rejoin())
 for(const o of offers.slice(0,4))row(o.match.names[0]+' is waiting for a player',o.match,'Join',()=>joinMatch(o))
 // Other people move about all the time. A button that is rebuilt under a finger loses the press, so only a real change is drawn.
 const now=JSON.stringify([net.status,saved?.match.id,offers]);if(now!==lobby.was){lobby.was=now;describe();list.replaceChildren(...rows);list.hidden=!rows.length}
 if(waiting==='join'&&net.joining()==='gone'){waiting='';net.cancel();box('Match Not Available','<p>That match has started without you, or was closed.</p>',[['Back']])}
 if(waiting==='host'&&$('others')){const o=offers[0];txt('others',o?o.match.names[0]+' is waiting for a player too. One of you should cancel and join the other.':'')}
}
let waiting=''
const stopWaiting=()=>{waiting='';net.cancel()}
function hostMatch(m,sure=false){
 if(net.status!=='on')return box('Two Devices','<p>'+(net.status==='wait'?'Still connecting. Try again in a moment.':'Playing on two devices needs both players signed in to Claude, on this same page. If the page was shared with you by an open link, ask for an invitation instead.')+'</p>',[['Back']])
 const old=net.saved();if(old&&!sure)return box('Start a new match?','<p>This ends your match with '+old.match.names[1-old.seat]+'.</p>',[['Rejoin',()=>net.rejoin()],['New match',()=>hostMatch(m,true)],['Cancel']])
 waiting='host';net.host({m,sky:$('sky').hidden?'clear':$('sky').value,ids:choices[m](),set:rules(settings)},party.names[0])
 box('Waiting For The Other Player','<p><b>'+modeName(m)+'</b> is open. On the other device, open this same page and press <b>Join</b> on the first screen.</p><p>Another person needs this page shared with them first, from Share at the top of the page. Your own second device only needs you signed in.</p><p id="others"></p>',[['Cancel',stopWaiting]],true);lobby()
}
function joinMatch(o){
 waiting='join';net.join(o,party.names[0]==='Player 1'?'Player 2':party.names[0]);box('Joining '+o.match.names[0],'<p>'+modeName(o.match.m)+' with their settings: '+(o.match.set.physics==='real'?'Real':'Arcade')+' physics, '+o.match.set.difficulty+' difficulty.</p>',[['Cancel',stopWaiting]],true)
}
const logs=safeGet('v5log')||[]
$('logbook').onclick=$('history').onclick=()=>box('Shot Lab',tourV.journal(logs),logs.length?[['Continue'],[web?'Copy CSV':'Export CSV',()=>tourV.exportCSV(logs,web?copyText:null)]]:[['Back']])

$('openScout').onclick=()=>$('book').click();
$('mode').onchange=()=>{if($('mode').value==='quick'&&entries[100])$('course').value=String(selected()+(+$('course').value%100));describe()};
const num=i=>i>=100?i%100+1:i+1,two=n=>String(n).padStart(2,'0');
function courseList(){
 const group=(label,list)=>{const g=document.createElement('optgroup');g.label=label;g.append(...list.map(e=>{const o=new Option(two(num(e.i))+'   '+e.name+(e.edit?'  ·  Edited':''),e.i);o.disabled=!!e.soon;return o}));return g};
 for(const c of courses)c.holes.forEach((_,j)=>entries[c.first+j]=hole(c.first+j));
 for(let i=0;i<20;i++)entries[i]=hole(i);
 const venue=$('venue').value;$('venue').replaceChildren(new Option('The Pines',0),...courses.map(c=>new Option(c.name,c.first)));$('venue').value=venue;if(!$('venue').value)$('venue').value='0';
 const chosen=$('course').value;$('course').replaceChildren(group('The Pines',entries.slice(0,18)),...courses.map(c=>group(c.name,entries.slice(c.first,c.first+c.holes.length))));if(chosen&&$('course').querySelector('option[value="'+chosen+'"]'))$('course').value=chosen;startList();
}
// Where a play through can start: the 18 holes of the chosen course.
function startList(){const k=$('setFrom').value,base=selected();$('setFrom').replaceChildren(...range(0,18).map(j=>new Option('From '+two(j+1)+'   '+(entries[base+j]||entries[j]).name,j)));$('setFrom').value=k||0}
courseList();$('course').onchange=()=>{$('venue').value=String(100*Math.floor(+$('course').value/100));describe()};
const listClubs=()=>{const k=$('club').value;$('club').replaceChildren(...clubs.map((c,i)=>new Option(c.name,i)));$('club').value=k||0};listClubs();
// The graphics chip that draws the game. Windows picks it, not the game (UX.md).
function chip(){
 try{const g=renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info'),s=String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER));return (/^ANGLE \([^,]*, (.+?)(?: \(0x| Direct3D|,)/.exec(s)?.[1]??s).replace(/[<>&]/g,'').slice(0,80)}catch{return 'Unknown'}
}
// What custom data is in use, for Settings.
function dataNote(){
 if(!settings.custom)return 'Built-In Numbers In Use';const s=data.status(),say={custom:'Custom',none:'Built In, No File',refused:'Built In, File Refused'};
 return (isReal()?'':'Arcade always uses its own numbers  ·  ')+'Clubs: '+say[s.clubs]+'  ·  Physics: '+say[s.physics]+(s.why.length?'<br>'+s.why.join('<br>'):'')
}
txt('tag','18 Holes   ·   Par '+entries.slice(0,18).reduce((s,h)=>s+h.par,0)+'   ·   '+entries.slice(0,18).reduce((s,h)=>s+yd(distance({x:0,d:0},h.pin)),0).toLocaleString()+' yd');describe();
$('profile').onclick=()=>box('Clubhouse','<p>Career stage '+(stats.level+1)+' of 4 · '+stats.wins+' titles</p><table>'+Object.entries({'Tour Six best':(stats.rush||0)+' pts','Target Ladder best':(stats.ladder||0)+' / 500',Rounds:stats.rounds,Holes:stats.holes,Shots:stats.shots,Putts:stats.putts,'Best Drive':stats.best+' yd','Birdies Or Better':stats.birdies,Aces:stats.aces,'Long Drive Record':(stats.long||0)+' yd'}).map(([k,v])=>'<tr><td>'+k+'</td><td>'+v+'</td></tr>').join('')+'</table>',[['Back']]);
const ctl={airtime:'long',pinIn:true,cupCam:true,speed:'normal',hand:'right',hold:false,graphics:'auto',reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,...safeGet('controls')};
const hand=()=>ctl.hand==='left'?-1:1;
const pick=(id,label,opts,v)=>'<tr><td><label for="'+id+'">'+label+'</label></td><td><select id="'+id+'">'+opts.map(([k,t])=>'<option value="'+k+'"'+(String(k)===String(v)?' selected':'')+'>'+t+'</option>').join('')+'</select></td></tr>',onOff=[['false','Off'],['true','On']];
const keyRows=[['Swing','Space, then Space','Tap the gauge twice','A, then A'],['Shape Before The Swing','Z X curve, W S height','Shape sliders',''],['Shape During The Pulse','Arrows or A D W S','Drag','Left stick'],['Backspin','B, S or Shift','Right click or button','B'],['Topspin','Space twice','Double tap','A twice'],['Cancel','Esc','Cancel button','X'],['Aim','← →  Shift is finer','Drag the view','Left stick'],['Target Distance','↑ ↓','Slider',''],['Club','Q  E','Club list','LB  RB'],['First Person','1','Button',''],['Shot Preview','P','Button',''],['Aerial','V, Esc to close','Click the hole map','Y'],['Aerial Zoom','+ and −, 0 for the whole hole','Wheel, pinch or buttons',''],['Caddie','C','Button',''],['Flyover, Replay','F, R','Buttons','']];
function howTo(){
 box('How To Play','<ol><li><b>Press once</b> to start the gauge</li><li><b>Press again</b> at the gold arrow to set power</li><li><b>Hold a direction</b> while the pulse runs to bend it further</li></ol><p><b>Shape:</b> set the curve and height before you swing. The ball starts to one side and comes back to your target line. Long clubs curve more than wedges.</p><p><b>Aerial:</b> click the hole map. Scroll or pinch to zoom, drag to move, and drag or click the gold target to change the shot. You can swing from there too.</p><p><b>Two players:</b> choose 2 Players on the first screen and type both names. You take turns on one device. The ball farther from the pin plays next, and the colours show whose turn it is.</p>'+(web?'<p><b>Two devices:</b> choose 2 Devices and Start Match, then press Join on the other device. Each player swings on their own screen and sees every shot of the other. If one of you reloads or loses the connection, press Rejoin on the first screen.</p>':'')+'<p><b>Shot preview</b> (P) shows where a clean strike should finish in the current wind and ground. Landing moves the camera downrange. Find line tries nearby aim and power settings with the same club, and Undo puts yours back. Press 1 for first person.</p><p>Settings has flight playback, the cup camera and pulling the flagstick on the green. Drills on the Putting Green repeats 3, 6, 12 and 25 ft putts. Replay has slow motion and three cameras.</p><p>Red wings are the risk zone: the wider they are, the further the ball can stray. The gauge leans the way the slope will push the shot. Read wind at the top. On the putting grid, dots run downhill. Gold and red mark stronger slopes. Press G to inspect the green and Esc to return.</p><table class="keys"><tr><th></th><th>Keyboard</th><th>Mouse Or Touch</th><th>Gamepad</th></tr>'+keyRows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</table>',[['Got It']]);
}
function options(){
 box('Settings','<h3>Swing</h3><table>'
  +pick('ctlHand','Golfer',[['right','Right-Handed'],['left','Left-Handed']],ctl.hand)
  +(net.match?'':pick('ctlRisk','Difficulty',[['relaxed','Relaxed'],['standard','Standard'],['tour','Tour']],settings.difficulty))
  +pick('airtime','Flight playback',[['quick','Real time'],['long','Extended · 1.5× airtime'],['slow','Cinematic · 2× airtime']],ctl.airtime)
  +pick('cupCam','Cup close-up',onOff,ctl.cupCam)
  +pick('pinIn','Flagstick on green',[['true','Leave in'],['false','Pull for putting']],ctl.pinIn)
  +pick('ctlSpeed','Gauge Speed',[['slow','Slow'],['normal','Normal'],['fast','Fast']],ctl.speed)
  +pick('ctlHold','Hold To Charge',onOff,ctl.hold)
  +pick('ctlGraphics','Graphics',[['auto','Auto ('+levelOf(quality).name+')'],...Object.entries(QUALITY).reverse().map(([k,q])=>[k,q.name])],ctl.graphics)
  +pick('ctlReduced','Reduced Motion',onOff,ctl.reduced)+'</table><p id="chipNote">Graphics Chip: '+chip()+'</p>'+(net.match?'<p>Difficulty, physics and course settings are fixed for this match</p>':'<h3>Ball And Course</h3><table>'
  +pick('setPhysics','Physics',[['real','Real'],['arcade','Arcade']],settings.physics)
  +pick('setLevel','Player Level',Object.entries(levels).map(([k,l])=>[k,l.name]),settings.level)
  +pick('setStimp','Green Speed',[8,9,10,10.5,11,12,13].map(n=>[n,'Stimp '+n]),settings.stimp)
  +pick('setGround','Ground',[['soft','Soft'],['normal','Normal'],['firm','Firm']],settings.ground)
  +pick('setTemp','Temperature',[5,10,15,20,25,30,35].map(n=>[n,n+' °C / '+round(n*1.8+32)+' °F']),settings.temp)
  +pick('setAltitude','Altitude',[0,500,1000,1600,2200].map(n=>[n,n?n.toLocaleString()+' m / '+(round(n*3.281/100)*100).toLocaleString()+' ft':'Sea Level']),settings.altitude)
  +pick('setCustom','Use Custom Club And Physics Data',onOff,settings.custom)
  +'</table><p id="dataNote">'+dataNote()+'</p><p>Player level, greens, weather and custom data change Real physics only</p>'),[['Save',async()=>{
   Object.assign(ctl,{pinIn:$('pinIn').value==='true',airtime:$('airtime').value,cupCam:$('cupCam').value==='true',graphics:$('ctlGraphics').value,hand:$('ctlHand').value,speed:$('ctlSpeed').value,hold:$('ctlHold').value==='true',reduced:$('ctlReduced').value==='true'});save('controls',ctl);if(ctl.graphics!=='auto')quality=ctl.graphics;else quality=governor.level;
   if(net.match){dress();if(!flight&&['ready','watch'].includes(phase)){load(h.i);reset()}return}
   const custom=$('setCustom').value==='true';
   configure({custom,difficulty:$('ctlRisk').value,physics:$('setPhysics').value,level:$('setLevel').value,stimp:+$('setStimp').value,ground:$('setGround').value,temp:+$('setTemp').value,altitude:+$('setAltitude').value});
   save('settings',settings);dress();if(custom)await customData(true);listClubs();if(playing()){load(h.i);reset()}}],['Cancel']]);
}
// Reads the data folder, then works the club distances out again.
async function customData(tell){const s=await data.load();configure();listClubs();if(tell)message(s.why[0]?'Custom Data Refused. '+s.why[0]:s.clubs==='custom'||s.physics==='custom'?'Custom Data In Use':'No Custom Data Files Found')}
const dress=()=>{$('game').classList.toggle('lefty',ctl.hand==='left');$('game').classList.toggle('still',ctl.reduced)};dress();
const openMenu=on=>{$('menu').hidden=!on;$('more').setAttribute('aria-expanded',on)};
$('more').onclick=()=>openMenu($('menu').hidden);$('menu').addEventListener('click',e=>{if(e.target.tagName==='BUTTON'&&e.target.id!=='sound')openMenu(false)});
$('help').onclick=$('keys').onclick=howTo;$('settings').onclick=$('setup').onclick=options;
const motor=new Swing(),swinging=()=>phase==='fill'||phase==='drive';
let classicOpen=null;
function openClassic(id=''){
 const to='classic.html'+(id?'?hole='+id:'');if(!web)return window.location.assign(to);
 $('atlas').close();classicOpen=document.createElement('iframe');classicOpen.id='classic';classicOpen.title='Classic and Mini Golf';classicOpen.src=to;document.body.append(classicOpen)
}
addEventListener('message',e=>{if(classicOpen&&e.source===classicOpen.contentWindow&&e.data==='total-golf-back'){classicOpen.remove();classicOpen=null}});
const copyText=s=>navigator.clipboard.writeText(s).then(()=>box('Shot Lab','<p>Your shots are copied. Paste them into a spreadsheet.</p>',[['Back']]),()=>box('Shot Lab','<p>This browser blocked the copy.</p>',[['Back']]));
$('legacy').onclick=()=>openClassic();
const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,1,.025,2400);
let renderer;const governor=new Governor();let quality=ctl.graphics==='auto'?governor.level:ctl.graphics;
try{renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'})}catch(e){box('3D unavailable','<p>Enable hardware acceleration or use the original top-down game.</p>',[['Original courses',()=>$('legacy').click()]]);throw e}
function resize(){
 // Setting the size wipes the picture, so only when it changed.
 const size=[innerWidth,innerHeight,devicePixelRatio,quality].join();if(size===resize.was)return;resize.was=size;renderer.setPixelRatio(min(devicePixelRatio,levelOf(quality).pixels,(quality==='ultra'?3840:2560)/innerWidth));renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
addEventListener('resize',()=>{resize();if(view===1&&phase==='ready')fitAir(true)});resize();
const V=(x,y,z)=>new T.Vector3(x,y,z),point=(b,y=0)=>V(b.x,(b.y??h.height(b.x,b.d))+y,-b.d);
const ribbon=tracer(scene),ball=golfBall(),mateBall=golfBall(),teeKit=tourV.makeKit(scene)
let landingView=false,estimate=null,undoLine=null
const eye=()=>view===2
let replayTime=0,paused=false,clock=0,showPlan=false
// What this shot is aimed at: the ladder target or the pin.
const goalSpot=()=>roundData.m==='ladder'?tourV.marker(roundData.idx):h.pin
const changed=()=>{undoLine=null;sync()}
// Shot preview: a clean strike flown through the real ground and conditions, started off line by the planned bend.
function forecast(s){
 const form=s.club===13?{shape:0,height:0}:{shape:s.shape||0,height:s.height||0}
 return tourV.plan(h,b,{...s,aim:s.aim+planShot(h,b,{...s,...form}).bend},form)
}
const expected=line(0x71f9ef,.94,true)
expected.visible=false;expected.material.dashSize=1.5;expected.material.gapSize=.5
const previewRing=new T.Mesh(new T.RingGeometry(.88,1,52),new T.MeshBasicMaterial({color:0x66fff0,side:T.DoubleSide,toneMapped:false}))
previewRing.rotation.x=-PI/2;previewRing.visible=false;scene.add(previewRing)
const eventScore=()=>tourV.total(roundData.cards)
function courseExtras(){
 const r=roundData,ladder=r.m==='ladder'
 if(teeKit.kit.children.length){
  const bag=teeKit.kit.children[0]
  bag.position.x=-2.55*hand();bag.rotation.y=.60*hand()
 }
 teeKit.update(h,r)
 const practice=r.m==='putt'
 $('drills').hidden=!practice
 $('shaper').hidden=practice
 $('event').hidden=!practice&&!ladder&&r.m!=='rush'
 if(practice){
  const record=puttStats(r)
  txt('drills',r.drill?r.drill+' ft drills':'Drills')
  txt('event',record.made+' / '+record.tries+' made   ·   Streak '+record.run+'   ·   Best '+record.best)
 }
 if(ladder)txt('event','Target '+(r.idx+1)+'/5   ·   '+tourV.ladder[r.idx]+' yd   ·   '+eventScore()+' pts')
 if(r.m==='rush')txt('event','Tour Six   ·   '+(r.idx+1)+'/6   ·   '+eventScore()+' pts   ·   Best '+(stats.rush||0))
}

// The swing clock drives the golfer. a: 0 address and impact, below 0 back, above 0 through.
const golfers=[golfer(),golfer()];let player=golfers[0];for(const g of golfers)scene.add(g.root);
const ease=n=>{n=clamp(n,0,1);return n*n*(3-2*n)};
function stand(now,since=-1,alpha=1){
 const k=setup.club,putt=k===13,back=putt?.6:2.25,through=putt?.55:2.35;let a=0,lag=0;
 if(ctl.reduced)a=since>=0?through:phase==='ready'||phase==='watch'&&!mateSwing?0:-back*.7;
 else if(since>=0)a=since<HIT?0:through*(.35+.65*(gaugeNow?.g??1))*(1-Math.exp(-(since-HIT)/.15));
 else if(phase==='watch'&&mateSwing)a=-back*ease((now-mateSwing)/1100);
 else if(phase==='fill')a=-back*ease(motor.read(now).g*(putt?1:1.05));
 else if(phase==='drive'){const left=motor.read(now).left,u=clamp(1-left/(putt?240:300),0,1),top=back*ease(motor.g*(putt?1:1.05));a=-top*(1-u**2.1)-(u?0:.05*Math.sin(clamp((now-motor.setAt)/300,0,1)*PI/2));lag=u&&!putt?ease(top/2.2)*(1-ease((u-.55)/.45)):0}
 else a=.012*sin(now*.0021);
 player.pose(a,lag,k);player.place(point(since>=0?flight.from:b),since>=0?flight.result.aim:setup.aim,hand(),alpha);player.root.visible=true;player.clubOnly(eye())
}
const HIT=.07; // seconds the picture holds at impact

const shadow=new T.Mesh(new T.CircleGeometry(.06,24),new T.MeshBasicMaterial({color:0x142112,opacity:.64,transparent:true}));
shadow.rotation.x=-PI/2;
function line(color,opacity,dash=false){const l=new T.Line(new T.BufferGeometry(),dash?new T.LineDashedMaterial({color,transparent:true,opacity,toneMapped:false,dashSize:.32,gapSize:.18}):new T.LineBasicMaterial({color,transparent:true,opacity,toneMapped:false}));l.frustumCulled=false;scene.add(l);return l}
const trace=line(0xffd265,.98),guide=line(0xfff4a8,.9,true),arch=line(0xaeeaff,.85),grid=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffffff,opacity:.22,transparent:true,toneMapped:false}));
mateBall.visible=false;scene.add(ball,mateBall,shadow,grid);
// Each bead moves along a surveyed one-metre grid segment. Its travel
// follows the downhill component. In reduced motion mode it sits at the lower end.
const beads=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({size:3.2,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:.84,depthWrite:false,toneMapped:false}));
beads.frustumCulled=false;scene.add(beads);beads.visible=false;
let readings=[];
function readBreak(pts){
 readings=[];const colors=[];
 for(let i=0;i<pts.length;i+=2){
  let a=pts[i],b=pts[i+1];if(a.y<b.y)[a,b]=[b,a];
  const grade=a.y-b.y;if(grade<.002)continue;
  readings.push([a,b,min(1.7,.14+grade*23)]);
  colors.push(...(grade<.014?[.68,1,.85]:grade<.03?[1,.81,.26]:[1,.31,.16]))
 }
 beads.geometry.dispose();beads.geometry=new T.BufferGeometry();
 beads.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(colors.length),3));
 beads.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
}
function updateBreak(t){
 beads.visible=grid.visible&&(phase==='ready'||swinging());
 if(!beads.visible)return;
 const a=beads.geometry.attributes.position;
 for(let i=0;i<readings.length;i++){
  const [p,q,speed]=readings[i],u=ctl.reduced?.84:(t*speed)%1;
  a.setXYZ(i,p.x+u*(q.x-p.x),p.y+u*(q.y-p.y)+.003,p.z+u*(q.z-p.z))
 }
 a.needsUpdate=true
}
function setLine(l,pts){l.geometry.dispose();l.geometry=new T.BufferGeometry().setFromPoints(pts);if(l===guide)l.computeLineDistances()}
let gaugeData,gaugeNow,crossed=0;
let angleAround=0,zoomed=false;
let plan;
let h,env,roundData,b,setup,phase='home',lastShot,flight,view=0,flyStart=0,notice,delay,flyTime=7;
const playing=()=>!$('game').hidden,ready=()=>playing()&&phase==='ready'&&!$('modal').open&&!$('atlas').open&&!$('meeLab').open;
const readLie=()=>h.lie(b.x,b.d);
function load(i){
 const sky=phase==='home'?'clear':roundData.sky||'clear';
 if(h?.i===i&&(h.edit||'')===edits.stamp(editId(i))&&h.sky===sky&&h.physics===settings.physics&&env.look.level===quality)return;
 env?.dispose();h=hole(i);h.sky=sky;h.physics=settings.physics;
 // Real: Gusty is a fresher breeze with strong gusts around it. Arcade keeps its fixed stronger wind.
 if(h.sky==='wind'&&isReal()){h.wind.x*=1.35;h.wind.d*=1.35}
 else if(h.sky==='wind'){h.wind.x=h.wind.x*1.8+2;h.wind.d*=1.44}
 if(h.sky==='rain'){h.wind.d-=1.8;h.wind.x+=.6}
 if(phase!=='home')think(roundData.ball);
 const look=Object.assign(makeLook(sky,quality),{level:quality});env=scenery(scene,h,look,renderer);renderer.toneMappingExposure=look.mood.exposure;for(const g of golfers)g.live(!!look.quality.shadow);resize();governor.pause(performance.now());$('view').dataset.graphics=quality;const pts=[];
 for(let j=-12;j<=12;j++)for(let k=-12;k<12;k++)for(let swap=0;swap<2;swap++){
  const a=h.pin.x+(swap?j:k),d=h.pin.d+(swap?k:j);
  if(h.lie(a,d)==='green')pts.push(point({x:a,d},.034),point({x:a+1-swap,d:d+swap},.034));
 }setLine(grid,pts);readBreak(pts);
}
// ---------- two players ----------
const pairOn=()=>!!roundData?.seats,nameOf=k=>roundData.names[k];
function takeSeat(k){const r=roundData,s=r.seats[k];r.player=k;r.shots=s.shots;r.ball=b=s.ball}
// ---------- the Mees ----------
// Each player's Mee as a code (mees.js), kept on this device. On two devices this device's player is player 1 here, and the other Mee comes with the match.
let mees=readSeats(safeGet('mees')),mateLook=null;
const codeOf=k=>!net.match?mees[k]:k===net.seat?mees[0]:mateLook??START[1];
function dressMees(){const two=pairOn();for(const j of [0,1]){golfers[j].dress(unpack(codeOf(j)).look);golfers[j].mark(two?SEATS[j].css:null);golfers[j].wink(!ctl.reduced)}if(net.match)net.dress(mees[0])}
function openMees(){
 const two=!net.match&&(playing()?pairOn():pairing($('mode').value)&&!apart($('mode').value));
 meeLab($('meeLab'),{codes:mees,names:two?playing()?roundData.names:party.names:null,colors:SEATS.map(s=>s.css),first:two&&playing()?roundData.player:0,hand:hand(),still:ctl.reduced,save:now=>{mees=readSeats(now);save('mees',mees);if(playing())dressMees()}})
}
$('mees').onclick=$('meeEdit').onclick=openMees;$('mees').hidden=$('meeEdit').hidden=!EDITOR.on;
// Golfer, ball and trace take the colours of whoever is hitting.
function dressSeat(k=roundData.player){
 const two=pairOn(),c=SEATS[k];player=golfers[two?k:0];dressMees();
 ball.material.color.set(two?c.ball:0xf4f4f1);trace.material.color.set(two?c.css:0xffd265);mateBall.material.color.set(SEATS[1-k].ball)
}
// What the seats look like once this shot counts. One shot is the whole turn on Closest To Pin and Long Drive.
function seatsAfter(q,r=roundData){
 const s=r.seats.map(o=>({...o})),shots=r.shots+1+q.penalty;
 s[r.player]={...s[r.player],ball:q.end,shots,done:q.holed||shots>=h.par+6||r.m==='pin'||r.m==='long'};return s
}
const toPar=k=>roundData.cards.reduce((v,c)=>v+(k?c.other:c.n)-entries[c.i].par,0);
function standing(){
 const r=roundData,c=r.cards;if(!c.length)return 'All square';
 if(r.m==='long'){const [p,q]=longest(c);return p===q?'All square':nameOf(p>q?0:1)+' leads, '+max(p,q)+' yd'}
 const n=lead(r.m,c),who=nameOf(n>0?0:1),by=abs(n);if(by<1e-9)return 'All square';
 return r.m==='match'?who+' '+by+' up':r.m==='pin'?who+' leads by '+measure(by):who+' leads by '+by
}
function scoreboard(){
 const r=roundData,on=pairOn();$('duo').hidden=!on;if(!on)return;
 $('duo').innerHTML='<small>'+standing()+'</small>'+[0,1].map(k=>{
  const s=r.seats[k],shots=k===r.player?r.shots:s.shots,sum=r.m==='pin'?measure(r.cards.reduce((v,c)=>v+(k?c.other:c.val),0)):r.m==='long'?longest(r.cards)[k]+' yd':r.m==='match'?r.cards.filter(c=>won('match',c)===k+1).length+' won':sign(toPar(k));
  return '<div'+(k===r.player?' class="on"':'')+'><i style="background:'+SEATS[k].css+'"></i><b>'+nameOf(k)+'</b><span>'+(net.match&&k!==net.seat&&far.here===false?'Not connected':s.done?'Done':shots?shots+(shots===1?' stroke':' strokes'):'On the tee')+'</span><em>'+(r.ids.length>1?sum:'')+'</em></div>'}).join('')
}
const turnOf=k=>nameOf(k)+(/s$/i.test(nameOf(k))?'’':'’s')+' turn';
let turnTimer;
function turnBanner(say=''){
 clearTimeout(turnTimer);const e=$('turn');e.hidden=!pairOn()||say===null;if(e.hidden)return;
 const k=roundData.player;e.style.setProperty('--seat',SEATS[k].css);e.firstChild.textContent=net.match&&k===net.seat?'Your turn':turnOf(k);e.lastChild.textContent=say;
 e.style.animation='none';void e.offsetWidth;e.style.animation='';turnTimer=setTimeout(()=>e.hidden=true,3000)
}
// The other player's ball, name and golfer. They stand by their own ball, or beside the hitter when it is close or not in play.
function showMate(){
 const r=roundData,tag=$('mate'),on=pairOn()&&playing()&&!['open','fly','explore','home'].includes(phase)&&!landingView;
 mateBall.visible=false;if(!on){tag.hidden=true;return}
 const k=1-(flight?.result.seat??r.player),s=r.seats[k],live=s.shots>0&&!s.done,at=point(s.ball,.042);
 mateBall.visible=live;
 if(live){mateBall.position.copy(at);mateBall.scale.setScalar(clamp(camera.position.distanceTo(at)/7,1.12,3.2))}
 const q=at.clone().project(camera),show=live&&q.z<1&&abs(q.x)<.95&&abs(q.y)<.9;tag.hidden=!show;
 if(show){tag.style.left=50*(1+q.x)+'%';tag.style.top=50*(1-q.y)+'%';tag.style.setProperty('--seat',SEATS[k].css);const say=nameOf(k)+'  ·  '+measure(distance(s.ball,h.pin));if(tag.textContent!==say)tag.textContent=say}
 if(view===1||flight?.replay)return;
 const from=flight?.from||b,g=golfers[k],away=live&&distance(from,s.ball)>30,spot=away?s.ball:from,a=atan2(h.pin.x-spot.x,h.pin.d-spot.d);
 if(away)g.place(at,a,hand());
 else g.place(point({x:spot.x+sin(a)*4-cos(a)*2.7*hand(),d:spot.d+cos(a)*4+sin(a)*2.7*hand()}),a,hand());
 g.pose(0,0,8);g.clubOnly(false);g.root.visible=true
}
// ---------- two devices: the round ----------
let far={},mateSwing=0,mateSay='',ownRules=null,aimSent=0,wantAgain=false,toldLeft=false,watched=false;
const myTurn=()=>!net.match||roundData.player===net.seat,mateName=()=>nameOf(1-net.seat);
// Both devices play by the rules of whoever opened the match, on the ground that comes with the game.
function startApart(match,seat,state){
 waiting='';wantAgain=toldLeft=watched=false;mateSay='';far={};mateLook=null;$('modal').close();$('meeLab').close();lobby.was='';$('lobby').hidden=true;
 ownRules??={...rules(settings),custom:settings.custom};configure({...match.set,custom:false});listClubs();edits.sharedOnly(true);courseList();
 roundData=newRound(match);tone(660,.2,.06,1.5);if(state)return catchUp(state,true);
 tee();snapshot()
}
function leaveApart(){
 if(!net.match)return;net.leave();configure(ownRules);ownRules=null;listClubs();edits.sharedOnly(false);courseList()
}
// Takes over a later state of the match: after a reload, a lost connection, or shots played while this device was away.
function catchUp(s,entering=false){
 const r=roundData,here=!entering&&r.idx===s.idx&&phase!=='done';if(phase==='done')$('modal').close();
 net.adopt(s);wantAgain=false;let over=false;
 if(s.cards.length>s.idx){if(s.idx+1<r.ids.length){s.idx++;s.seats=freshSeats();s.player=s.honour}else over=true}
 Object.assign(r,{idx:s.idx,cards:s.cards,honour:s.honour,seats:s.seats});r.edit=edits.stamp(editId(r.ids[r.idx]));takeSeat(s.player);lastShot=null;trace.visible=false;snapshot();
 if(over){if(entering){visit++;phase='done'}else setPhase('done');return advance()}
 if(here){reset();message('Caught up with '+mateName(),1800)}else tee()
}
function playAgain(){wantAgain=true;net.again();box('Play Again','<p>Waiting for '+mateName()+' to press Play Again too.</p>',[['Clubhouse',home]],true)}
// Every frame: tells the other device where this player aims, and brings in what happened there.
function watchApart(now){
 const r=roundData,mine=myTurn(),was=far.here;far=net.mate();
 if(far.look&&far.look!==mateLook&&unpack(far.look)){mateLook=far.look;dressMees()}
 if(now-aimSent>180){aimSent=now;net.aim(mine&&setup&&phase!=='done'?{aim:setup.aim,club:setup.club,stage:swinging()?1:0}:{aim:0,club:0,stage:phase==='done'?2:3})}
 if(was!==far.here&&r.idx<r.ids.length)scoreboard();
 if(phase==='watch'){
  const a=far.aim,say=!net.live()?'Your connection dropped. Trying again':!far.here?'Not connected. The match waits, and you can leave and rejoin':a?.stage===2?'Still looking at the last result':a?.stage===1?'Swinging':a?.stage===0?'Choosing a shot':'Getting ready';
  if(say!==mateSay)txt('stepSay',mateSay=say);
  mateSwing=a?.stage===1?mateSwing||now:0;
  if(a&&a.stage<2){if(a.club!==setup.club){setup.club=a.club;txt('clubname',clubs[a.club].name)}const turn=a.aim-setup.aim;setup.aim+=atan2(sin(turn),cos(turn))*(1-Math.exp(-(frame.gap||16)/150))}
 }
 if(!['watch','ready','done'].includes(phase))return;
 if(far.left&&!toldLeft&&(!net.ended||wantAgain)){toldLeft=true;net.end();setPhase('done');return box(mateName()+' left the match',table(),[['Clubhouse',home]],true)}
 if(toldLeft)return;
 if(wantAgain&&far.again){wantAgain=false;net.fresh();roundData=newRound(net.match);$('modal').close();tee();return snapshot()}
 const next=net.peek();
 // They have already teed off on the next hole.
 if(phase==='done'&&!net.ended&&next===r.idx+1&&next<r.ids.length){$('modal').close();return advance()}
 const news=net.next(phase==='watch'&&next===r.idx,h?.height);if(!news)return;
 if(news.state)return catchUp(news.state);
 const q=news.shot,s=q.swing;q.seat=1-net.seat;lastShot=q;mateSwing=0;setup.club=q.club;setup.aim=q.target;gaugeNow={g:s.g};
 showReceipt(q,s);turnBanner(null);message('');strike(q,s.timing,.2);playFlight(false,now,b);
 const k=nextSeat(seatsAfter(q),h.pin,r.honour);if(k>=0)think(seatsAfter(q)[k].ball)
}
function message(s,ms=3400){clearTimeout(notice);txt('toast',s);$('toast').hidden=!s;if(s)notice=setTimeout(()=>$('toast').hidden=true,ms)}
function soundLabel(){txt('sound',sound.on?'Sound On':'Sound Off')}
$('sound').onclick=()=>{sound.on=!sound.on;save('sound',sound.on);soundLabel();tone(600)};soundLabel();
function snapshot(){if(net.match)return net.keep(roundData);if(!['range','putt','quick','pin','long','daily','ladder'].includes(roundData.m)){resume=structuredClone(roundData);save('round',resume)}}
function home(){
 leaveApart();
 visit++;teeKit.kit.visible=teeKit.rings.visible=expected.visible=previewRing.visible=false;clearTimeout(delay);flight=null;message('');turnBanner(null);phase='home';freshEdits();document.body.className='';$('game').hidden=true;$('start').hidden=false;lobby.was='';lobby();trace.visible=false;lastShot=null;if(!$('start').classList.contains('cover'))load(0);
}
// Asks the thinking thread for the caddie's advice and the grass at a spot the ball will be played from.
const grassAt=()=>{const {grass,reach}=levelOf(quality);return {count:grass,reach}};
const think=at=>helper.ask(h,at,grassAt());
// The graphics card prepares its programs in the background while the last picture stays up. They are kept for later holes.
const kept=new Set(),rest=ms=>new Promise(ok=>setTimeout(ok,ms));
async function prepare(){
 const was=renderer.getRenderTarget();
 if(env.mirror){renderer.setRenderTarget(env.mirror);renderer.compile(scene,camera)}
 renderer.setRenderTarget(was);renderer.compile(scene,camera);
 const list=renderer.info.programs;for(const p of list)if(!kept.has(p)){kept.add(p);p.usedTimes++}
 for(let k=0;k<400&&list.some(p=>!p.isReady());k++)await rest(10);
}
let visit=0;
async function tee(){
 const mine=++visit;
 const r=roundData;let again=false;if(!r.shots)freshEdits();
 // The ground of this hole changed since its first stroke, so it starts again.
 const now=edits.stamp(editId(r.ids[r.idx]));if((r.edit??'')!==now&&(r.seats?r.seats.some(s=>s.shots):r.shots)){again=true;r.shots=r.player=0;if(r.seats){r.seats=freshSeats();takeSeat(r.honour)}}if(!r.shots)r.ball={x:0,d:0};r.edit=now;
 setPhase('open');$('play').disabled=true;txt('play','Opening');
 // The ground of a hole on the newer courses is fetched the first time it is opened.
 const id=r.ids[r.idx];if(!grounded(id)){turnBanner('Opening The Course');try{await fetchGround(id)}catch(e){console.warn(e);if(mine===visit){$('play').disabled=false;txt('play','Tee Off');box('The Course Did Not Load','<p>Check the connection, then try again.</p>',[['Try Again',tee],['Clubhouse',home]])}return}turnBanner(null);if(mine!==visit){$('play').disabled=false;txt('play','Tee Off');return}}
 load(id);think(r.ball);await Promise.all([teeKit.loaded,prepare().catch(e=>console.warn(e)),helper.answered(h,r.ball,grassAt())]);$('play').disabled=false;txt('play','Tee Off');if(mine!==visit)return;
 document.body.className=h.sky;b=r.ball;view=ctl.first?2:0;lastShot=null;trace.visible=false;message('');$('start').hidden=true;$('game').hidden=false;
 txt('holelabel',h.i<18||h.course?'Hole '+num(h.i)+'  ·  Par '+h.par+(h.edit?'  ·  Edited':''):h.edit?'Practice  ·  Edited':'Practice');txt('name',h.name);
 txt('wind',round(hypot(h.wind.x,h.wind.d)*2.237)+' mph');reset();turnBanner(h.i<100||h.course?h.name+'  ·  Par '+h.par:'');if(again)message('The Ground Changed. Hole Starts Again');
 const next=r.ids[r.idx+1];if(next!=null&&!grounded(next))fetchGround(next).catch(()=>{});
}
// Edits that arrived since the last tee come in here, between holes.
function freshEdits(){if(edits.commit())courseList()}
function begin(m){
 $('play').blur();
 roundData={m,sky:$('sky').hidden?'clear':$('sky').value,idx:0,ids:choices[m](),ball:{x:0,d:0},shots:0,cards:[],player:0,opponent:0};
 if(pairing(m))Object.assign(roundData,{seats:freshSeats(),names:party.names.slice(),honour:0});
 if(m==='daily')roundData.day=day;
 tee();snapshot();tone(440,.2,.06,1.5);
}
$('play').onclick=()=>{
 const m=$('mode').value;if(apart(m))return hostMatch(m);
 if(resume&&['career','match','front','back','full','rush','set'].includes(m))box('Start over?','<p>This replaces your saved '+modeName(resume.m)+' round.</p>',[['Resume',()=>$('resume').click()],['New round',()=>begin(m)],['Cancel']]);
 else begin(m);
};
$('resume').onclick=()=>{roundData=upgrade(structuredClone(resume),party.names.slice());tee()};
const goTo=i=>{
 $('venue').value=String(100*Math.floor(i/100));$('mode').value=i===18?'range':i===19?'putt':'quick';if(i<18||i>=100)$('course').value=i;describe();$('play').click()
};
const openBook=()=>book(()=>playing()?h.i:lineup($('mode').value),goTo,()=>{courseList();describe();if(playing()&&edits.stamp(editId(h.i))!==(h.edit||'')){tee();snapshot()}else if(!playing())load(0)},()=>!playing()||phase==='ready',openClassic);
function setPhase(s){
 if(s==='ready'&&!myTurn())s='watch'
 ribbon.hide()
 phase=s
 const watching=s==='replay'||s==='flight'
 $('telemetry').hidden=!watching
 $('game').classList.toggle('inFlight',watching)
 if(s!=='ready'){landingView=false;undoLine=null}
 $('deck').hidden=s!=='replay'
 expected.visible=previewRing.visible=s==='ready'&&showPlan
 $('first').setAttribute('aria-pressed',eye())
 $('preview').setAttribute('aria-pressed',showPlan)
 $('game').classList.toggle('busy',s!=='ready'&&s!=='watch');$('game').classList.toggle('watching',s==='watch');$('game').classList.toggle('apart',!!net.match);$('game').classList.toggle('touring',s==='explore'||s==='fly');$('tourbar').hidden=s!=='explore';$('game').classList.toggle('swinging',swinging());
 for(const id of ['club','power','left','right','pinAim','assist','mapwrap','more'])$(id).disabled=s!=='ready'&&!(s==='watch'&&id==='more');for(const id of ['curve','loft','shape'])$(id).disabled=s!=='ready'||setup?.club===13;
 openMenu(false);$('replay').hidden=!lastShot;$('replay').disabled=!lastShot||s!=='ready';$('fly').disabled=!['ready','fly'].includes(s);
 $('swing').disabled=!['ready','fill','drive','fly','flight','replay'].includes(s);
 txt('swing',({open:'Opening',ready:ctl.hold?'Hold To Swing':'Swing',fill:ctl.hold?'Let Go To Set Power':'Set Power',drive:setup?.club===13?'Putting':'Shape The Shot',flight:'Skip',fly:'Skip',replay:'End Replay',done:'Complete',watch:'Watching'})[s]);
 txt('fly',s==='fly'?'Skip':'Flyover');txt('mapNote',view===1?'Back To Ball':'Open Aerial');$('mapwrap').setAttribute('aria-pressed',view===1);$('mapwrap').setAttribute('aria-label',view===1?'Close the aerial view':'Open the aerial view');
 const key=(...a)=>a.join('      ·      ');
 txt('hint',s!=='ready'?'':view===1?key('Click Or Drag The Target To Aim','Scroll To Zoom','Drag The Ground To Move','Space  Swing','V  Back To Ball'):key('Space  Swing','← →  Aim','↑ ↓  Distance','Q E  Club','Z X  Curve','W S  Height','V  Aerial','F  Flyover','G  Green',...(innerWidth>1200?['P  Preview','1  First Person']:[])));
 $('panel').dataset.stage=s;const [title,say]=stepWords(s);txt('stepTitle',title);txt('stepSay',say);
 $('abort').hidden=s!=='fill';$('backspin').hidden=!swinging()||setup.club===13;
 $('receipt').hidden=!lastShot||!['ready','watch'].includes(s);$('gauge').hidden=!(s==='ready'&&view!==1||swinging());$('zoomer').hidden=!(view===1&&s==='ready');$('game').classList.toggle('aerial',view===1&&(s==='ready'||swinging()));$('mapwrap').hidden=swinging()||s==='fly'||s==='explore';
 guide.visible=s==='ready'||swinging();arch.visible=guide.visible&&view!==1&&!!plan&&setup.club!==13&&!!(setup.shape||setup.height);
 grid.visible=guide.visible&&readLie()==='green';
}
// A repeatable lie lets the player practise pace without changing the green.
const puttingStart=r=>r.drill?{x:h.pin.x,d:h.pin.d-r.drill*.3048}:{x:0,d:0}
const drillKey=r=>(isReal()?'real':'arcade')+(r.drill||'long')+(ctl.pinIn?'':'Out')
function puttStats(r){
 const key=drillKey(r)
 r.records??={}
 return r.records[key]??={made:0,tries:0,run:0,best:stats.drills?.[key]||0}
}
$('drills').onclick=()=>{
 if(!ready()||roundData.m!=='putt')return
 const r=roundData
 const actions=[3,6,12,25,0].map(ft=>[ft?ft+' ft':'Full green',()=>{
  r.drill=ft;r.shots=0;lastShot=null;b=r.ball=puttingStart(r)
  message('');callout('');reset()
 }])
 box('Putting drills','<p>Repeat the same line and build a streak. Each distance keeps a separate personal best for each physics setting.</p>',[...actions,['Back']])
}
function reset(){
 h.flag=ctl.pinIn||readLie()!=='green'
 if(net.match){if(!myTurn())view=0;else if(watched)view=ctl.first?2:0;watched=!myTurn()}
 env.setPin(h.flag)
 landingView=false;undoLine=null;dressSeat();courseExtras();scoreboard();const r=roundData,made=helper.take(h,b,grassAt());env.grass?.(b,made?.g);setup={shape:0,height:0,...(made?.setup??recommend(h,b))};
 if(r.m==='long'||r.m==='range')Object.assign(setup,{club:0,power:powerFor(0,.92*reachAt(0,1)),aim:0});
 if(r.m==='ladder'){
  const dest=tourV.marker(r.idx)
  setup={shape:0,height:0,...tourV.pickShot(h,b,dest)}
  // Refine the range recipe against actual rollout for this ground and physics model.
  let lo=.02,hi=1
  for(let j=0;j<9;j++){
   const power=(lo+hi)/2
   const shot=tourV.plan(h,b,{...setup,power},{})
   if(shot.total<dest.d)lo=power;else hi=power
  }
  setup.power=(lo+hi)*.5
 }
 const rise=round((h.height(h.pin.x,h.pin.d)-h.height(b.x,b.d))*39.3701);
 const elevation=readLie()==='green'?(abs(rise)+' in'):(round(abs(rise)/12)+' ft');
 txt('pinLabel',abs(rise)<(readLie()==='green'?1:6)?'To pin':'To pin '+(rise<0?'↓':'↑')+elevation);
 txt('distance',measure(distance(b,h.pin)));txt('lie',readLie().replace(/^./,c=>c.toUpperCase()));txt('scorelabel',(r.seats?nameOf(r.player)+'  ·  ':'')+(r.m==='long'?'Drive':'Stroke'));txt('count',r.m==='long'?(r.idx+1)+'/3':r.shots+1);
 if(r.m==='ladder'){
  txt('name','Target Ladder');txt('pinLabel','To target');txt('distance',tourV.ladder[r.idx]+' yd');txt('scorelabel','Points');txt('count',eventScore())
 }
 setPhase('ready');sync();if(view===1)fitAir(true);
}
// What the action box says at each step of the swing. The button beside it never moves.
function stepWords(s){
 const at=$('pct').textContent,putt=setup?.club===13;
 if(s==='fill')return ['Set the power',(ctl.hold?'Let go':'Press again')+' at the gold mark, '+at];
 if(s==='drive')return putt?['Putting','Power is set']:['Shape the shot','Hold ← → or drag to curve it, ↑ ↓ for height'];
 if(s==='watch')return [turnOf(roundData.player),mateSay];
 return ({flight:['Ball in play','Skip goes straight to the result'],replay:['Replay','Your last shot'],done:['Hole complete',''],open:['Opening the hole','']})[s]||['',''];
}
const presetOf=s=>['straight','draw','fade','punch','loft'].find(k=>{const q=tourV.preset(k,hand(),s.club);return abs(q.shape-s.shape)<.02&&abs(q.height-s.height)<.02})||'custom';
function shapeWords(shape,height){
 const curve=abs(shape)<.05?'':(abs(shape)<=.35?'Slight ':abs(shape)>.8?'Big ':'')+((shape>0)===(hand()>0)?'Fade':'Draw');
 return [abs(height)<.05?'':(height>0?'High':'Low'),curve].filter(Boolean).join(' ')||'Straight'
}
function sync(){
 const a=setup.aim,k=setup.club,putt=k===13;
 plan=planShot(h,b,setup);setup.bend=plan.bend;
 const nominal=reachAt(k,setup.power);gaugeData=shotGauge(h,b,{...setup,scale:!putt&&(setup.shape||setup.height)?plan.carry/max(1,nominal):1});const share=round(100*reachAt(k,setup.power)/reachAt(k,1));Object.assign($('gauge').dataset,{target:gaugeData.target,clean:gaugeData.zone.clean,push:gaugeData.push});$('club').value=k;$('power').value=share;txt('pct',share+'%');txt('stock',clubs[k].yards+' yd');txt('clubname',clubs[k].name);
 txt('project',measure(putt?plan.total:plan.carry)+(putt?' Roll':' Carry'));
 $('curve').value=round(setup.shape*100);$('loft').value=round(setup.height*100);$('curve').disabled=$('loft').disabled=$('shape').disabled=putt||phase!=='ready';$('shape').value=putt?'straight':presetOf(setup);$('shaper').classList.toggle('off',putt);
 txt('shapeSay',putt?'Not For Putts':shapeWords(setup.shape,setup.height));txt('curveL',hand()>0?'Draw':'Fade');txt('curveR',hand()>0?'Fade':'Draw');
 const angle=a-atan2(h.pin.x-b.x,h.pin.d-b.d);
 txt('angle',(atan2(sin(angle),cos(angle))*180/PI).toFixed(1)+'°');
 $('dir').style.transform='rotate('+(atan2(h.wind.x,h.wind.d)-a)+'rad)';
 const length=min(distance(b,h.pin),putt?6:15),pts=[];
 for(let i=1;i<=42;i++){const u=length*i/42;pts.push(point({x:b.x+sin(a+plan.bend)*u,d:b.d+cos(a+plan.bend)*u},.028))}
 setLine(guide,pts);
 arch.visible=guide.visible&&view!==1&&!putt&&!!(setup.shape||setup.height);
 if(arch.visible){const y=h.height(b.x,b.d);setLine(arch,plan.path.slice(0,plan.land+1).map(p=>V(p.x,max(y+p.up,h.height(p.x,p.d)+.05),-p.d)))}
 estimate=null
 $('forecast').hidden=!showPlan
 if(showPlan){
  const sim=forecast(setup),last=sim.path.at(-1)
  setLine(expected,sim.path.map(p=>point(p,.09)));expected.computeLineDistances()
  previewRing.position.copy(point(last,.13));previewRing.scale.setScalar(putt?.14:clamp(sim.total*.018,.4,5))
  estimate=sim
  const goal=goalSpot()
  const lie=sim.penalty?(h.lie(last.x,last.d)==='water'?'Water':'Out of bounds'):sim.holed?'In the cup':h.lie(last.x,last.d)
  const surf=sim.penalty||lie==='sand'?'#ff9875':lie==='green'||sim.holed?'#7ff4d6':'#ffda83'
  expected.material.color.set(sim.penalty?0xff795b:0x70faeb);previewRing.material.color.copy(expected.material.color)
  const arc=sim.path,base=arc[0].y,top=max(.03,...arc.map(q=>q.y-base)),bottom=min(0,...arc.map(q=>q.y-base))
  const X=q=>4+252*q.t/max(.01,last.t),Y=q=>47-40*(q.y-base-bottom)/(top-bottom)
  const route=arc.map((q,i)=>i%max(1,Math.ceil(arc.length/95))&&i<arc.length-1?'':X(q).toFixed(1)+','+Y(q).toFixed(1)).join(' ')
  const touch=arc.find(q=>q.t>=(sim.flightTime||0))||last
  const stat=(k,v)=>'<div><small>'+k+'</small>'+v+'</div>'
  $('forecast').innerHTML='<div class="fcTitle"><span>Projected finish</span><b style="color:'+surf+'">'+lie+'</b></div>'+
    '<svg viewBox="0 0 262 55" role="img" aria-label="Flight height over time"><path stroke="#ffffff32" d="M3 47H259M3 27H259M3 7H259" stroke-dasharray="2 5"/><polyline points="'+route+'" fill="none" stroke="#78ecdb" stroke-width="2"/><circle cx="'+X(touch)+'" cy="'+Y(touch)+'" r="3.2" fill="#fffce4"/><circle cx="'+X(last)+'" cy="'+Y(last)+'" r="4" fill="'+surf+'"/></svg>'+
    '<div class="cStats">'+stat(putt?'Roll':'Carry',measure(putt?sim.total:sim.carry))+stat(putt?'To pin':'Total',measure(putt?distance(sim.holed?sim.end:last,goal):sim.total))+stat(putt?'Break':'Remaining',putt?(abs((last.x-b.x)*cos(a)-(last.d-b.d)*sin(a))*39.37).toFixed(1)+' in':measure(distance(sim.holed?sim.end:last,goal)))+'</div>'+
    '<div class="lineTools"><button id="landing" aria-pressed="'+landingView+'">'+(landingView?'Back':'Landing')+'</button><button id="findLine">'+(undoLine?'Undo':'Find line')+'</button></div>'
  // The aerial already looks down on the landing, so there it zooms in instead.
  $('landing').onclick=()=>{if(view===1)goAir(last.x,last.d,putt?tightest()*1.4:60);else{landingView=!landingView;sync()}}
  $('findLine').onclick=()=>findLine(goal)
 }
 drawMap()
}
function findLine(goal){
 if(!ready())return
 if(undoLine){Object.assign(setup,undoLine);undoLine=null;sync();return}
 const score=q=>{
  if(q.holed)return -1
  const end=q.path.at(-1),lie=h.lie(end.x,end.d)
  return distance(end,goal)+(q.penalty?300:lie==='sand'?38:lie==='rough'?21:0)+(q.hits?16:0)
 }
 const before={...setup},oldScore=score(estimate)
 let best=oldScore,pick=before
 const putt=setup.club===13
 for(const offset of [0,-1,1,-2,2,-3,3,-5,5,-8,8])for(const amount of [1,.95,.87,1.04]){
  const trial={...before,aim:before.aim+offset*PI/180*(putt?.4:1),power:powerFor(before.club,reachAt(before.club,before.power)*amount)}
  const cost=score(forecast(trial))+.03*abs(offset)
  if(cost<best){best=cost;pick=trial}
 }
 if(best<oldScore-.004){
  undoLine=before;Object.assign(setup,pick);sync();message('Adjusted aim and power · Undo to compare',1800)
 }else message('Current line rates best for this club',1700)
}
function adjust(x){if(ready()){undoLine=null;setup.aim+=x;sync()}}
$('left').onclick=()=>adjust(-.008);$('right').onclick=()=>adjust(.008);
$('assist').onclick=()=>{reset();message('Caddie  ·  '+clubs[setup.club].name+'   '+$('pct').textContent,1500)};
$('shape').onchange=()=>{if(!ready())return;Object.assign(setup,tourV.preset($('shape').value,hand(),setup.club));changed()}
$('preview').onclick=()=>{if(ready()){showPlan=!showPlan;landingView=false;undoLine=null;setPhase('ready');sync()}}
$('first').onclick=()=>{if(ready()){landingView=false;view=eye()?0:2;ctl.first=eye();save('controls',ctl);$('view').style.cursor='';setPhase('ready');sync()}}
$('pinAim').onclick=()=>{const q=goalSpot();setup.aim=atan2(q.x-b.x,q.d-b.d);changed()};
const share=()=>reachAt(setup.club,setup.power)/reachAt(setup.club,1);
function setShare(u){setup.power=powerFor(setup.club,clamp(u,.01,1)*reachAt(setup.club,1));changed()}
function bendShot(dx,dy){if(!ready()||setup.club===13)return;setup.shape=clamp(round((setup.shape+dx)*20)/20,-1,1);setup.height=clamp(round((setup.height+dy)*20)/20,-1,1);changed()}
// The middle of a slider is easy to find again: close to it counts as straight.
const centred=v=>abs(v)<=8?0:v/100;
$('curve').oninput=()=>{setup.shape=centred(+$('curve').value);changed()};$('loft').oninput=()=>{setup.height=centred(+$('loft').value);changed()};
// After a mouse or finger lets go of a slider, the arrow keys go back to aiming.
for(const id of ['power','curve','loft'])$(id).addEventListener('pointerup',()=>$(id).blur());

// ---------- the aerial view ----------
// Straight down on the hole with the pin at the top. Drag or click to place the landing spot, wheel or pinch to zoom.
// x, d: ground point in the middle of the screen. span: metres from top to bottom. to: where the view is heading.
const AIR_FOV=40,air={x:0,d:0,span:300,yaw:0,full:300,to:{x:0,d:0,span:300}},widest=()=>max(60,h.len*1.55,air.full*1.15);
const jump=()=>Object.assign(air,air.to);
const tightest=()=>readLie()==='green'?5:16;
function goAir(x,d,span,now=false){
 const q=h.box,m=air.full/2;air.to={x:clamp(x,q.x0-m,q.x1+m),d:clamp(d,q.d0-m,q.d1+m),span:clamp(span,tightest(),widest())};if(now||ctl.reduced)jump()
}
// The whole shot to the pin, held clear of the bars at the top and bottom of the screen.
function fitAir(now=false){
 const goal=goalSpot(),pin=distance(b,goal),far=max(pin,min(plan?plan.reach:0,pin*1.4)),top=$('card').getBoundingClientRect().bottom+46,low=$('hud').getBoundingClientRect().top-18,free=max(120,low-top);
 air.yaw=atan2(goal.x-b.x,goal.d-b.d);const span=air.full=max(tightest()*1.4,far*innerHeight/free),back=(innerHeight-top-low)/2/innerHeight*span,s=sin(air.yaw),c=cos(air.yaw),x=b.x+s*(far/2-back),d=b.d+c*(far/2-back);
 goAir(x,d,span,now)
}
const px=()=>air.to.span/innerHeight; // metres in one screen pixel
function slide(dx,dy,now=true){const m=px(),r=-dx*m,f=dy*m,s=sin(air.yaw),c=cos(air.yaw);goAir(air.to.x+r*c+f*s,air.to.d-r*s+f*c,air.to.span,now)}
// Zoom so that the ground under the pointer stays under it.
function zoomAir(by,x=innerWidth/2,y=innerHeight/2){
 const was=air.to.span,span=clamp(was*by,tightest(),widest()),keep=(was-span)/innerHeight,r=(x-innerWidth/2)*keep,f=(innerHeight/2-y)*keep,s=sin(air.yaw),c=cos(air.yaw);
 goAir(air.to.x+r*c+f*s,air.to.d-r*s+f*c,span)
}
function toggleAir(){if(!ready())return;landingView=false;view=view===1?(ctl.first?2:0):1;if(view===1)fitAir(true);else $('view').style.cursor='';setPhase('ready');sync()}
// The ground point under a spot on the screen.
function groundAt(x,y){
 const ray=V(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(camera).sub(camera.position);let g=h.height(air.x,air.d),q;
 for(let i=0;i<5;i++){const t=(g-camera.position.y)/ray.y;q={x:camera.position.x+ray.x*t,d:-(camera.position.z+ray.z*t)};g=h.height(q.x,q.d)}
 return q
}
const onScreen=q=>{const p=point(q,.05).project(camera);return {x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2}};
// Aim at a spot. The club stays while the spot suits it, otherwise the right one is picked.
function aimAt(q){
 const far=distance(b,q);if(far<.15)return;setup.aim=atan2(q.x-b.x,q.d-b.d);
 if(readLie()!=='green'){const full=setup.club===13?0:reachAt(setup.club,1);if(far>full||far<full*.55)setup.club=clubFor(h,b,far)}
 setup.power=powerToReach(h,setup.club,far,setup.shape,setup.height);changed()
}
const touches=new Map();let act=null,wanted=null;
const nearTarget=e=>{const t=onScreen(plan.spot);return hypot(e.clientX-t.x,e.clientY-t.y)<(e.pointerType==='touch'?44:30)};
function airDown(e){
 e.preventDefault();touches.set(e.pointerId,{x:e.clientX,y:e.clientY});try{$('view').setPointerCapture(e.pointerId)}catch{}
 if(touches.size===2)act={kind:'pinch'};else if(touches.size===1)act={kind:nearTarget(e)?'aim':'move',x:e.clientX,y:e.clientY,moved:false}
}
function airMove(e){
 const p=touches.get(e.pointerId);if(!p||!act){if(e.pointerType==='mouse')$('view').style.cursor=nearTarget(e)?'move':'crosshair';return}
 if(act.kind==='pinch'){
  const [m,n]=[...touches.values()],gap=hypot(m.x-n.x,m.y-n.y),cx=(m.x+n.x)/2,cy=(m.y+n.y)/2;p.x=e.clientX;p.y=e.clientY;
  if(touches.size<2)return;const wide=hypot(m.x-n.x,m.y-n.y);if(wide>10&&gap>10){zoomAir(gap/wide,cx,cy);slide((m.x+n.x)/2-cx,(m.y+n.y)/2-cy);jump()}return
 }
 const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(hypot(e.clientX-act.x,e.clientY-act.y)>5)act.moved=true;if(!act.moved)return;
 if(act.kind==='aim')wanted={x:e.clientX,y:e.clientY};else{jump();slide(dx,dy);$('view').style.cursor='grabbing'}
}
function airUp(e){
 if(!touches.delete(e.pointerId))return;
 if(e.type==='pointerup'&&act&&act.kind==='move'&&!act.moved&&view===1&&ready())aimAt(groundAt(e.clientX,e.clientY));
 if(e.pointerType==='mouse')$('view').style.cursor='crosshair';
 // One finger left after a pinch does nothing until it is lifted too.
 act=touches.size?{kind:'rest'}:null
}
$('view').addEventListener('wheel',e=>{if(view!==1||!ready())return;e.preventDefault();zoomAir(Math.exp(clamp(e.deltaY*(e.deltaMode?30:1),-240,240)*.0016),e.clientX,e.clientY)},{passive:false});
$('zoomIn').onclick=()=>zoomAir(.65);$('zoomOut').onclick=()=>zoomAir(1/.65);$('zoomFit').onclick=()=>fitAir();
$('zoomTarget').onclick=()=>goAir(plan.spot.x,plan.spot.d,readLie()==='green'?tightest()*1.4:60);
// The planned shot over the picture: ball, curve, landing spot and what it leaves.
function drawSight(){
 const canvas=$('sight'),on=view===1&&!!plan&&(phase==='ready'||swinging());if(canvas.hidden===on)canvas.hidden=!on;if(!on)return;
 const dpr=min(2,devicePixelRatio||1),W=round(innerWidth*dpr),H=round(innerHeight*dpr);if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
 const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,innerWidth,innerHeight);c.lineCap=c.lineJoin='round';
 const at=onScreen(b),end=onScreen(plan.spot),putt=setup.club===13;
 const draw=(list,color,width,dash=[])=>{c.beginPath();c.setLineDash(dash);for(const q of list)c.lineTo(q.x,q.y);c.strokeStyle=color;c.lineWidth=width;c.stroke();c.setLineDash([])};
 const flown=[at,...plan.path.slice(1,plan.land+1).map(onScreen)],run=plan.path.slice(plan.land).map(onScreen);
 if(plan.bend)draw([at,end],'#ffffff80',1.5,[4,8]);
 if(!putt&&run.length>1)draw(run,'#ffe08a',2.5,[1,7]);
 draw(flown,'#0b2521b0',7);draw(flown,'#ffe08a',3.5);
 const ring=(q,r,fill,edge,w)=>{c.beginPath();c.arc(q.x,q.y,r,0,7);if(fill){c.fillStyle=fill;c.fill()}c.lineWidth=w;c.strokeStyle=edge;c.stroke()};
 ring(at,6,pairOn()?SEATS[roundData.player].css:'#fff','#0b2521',2);ring(end,17,'#ffe08a30','#0b2521b0',6);ring(end,17,null,'#ffe08a',3);ring(end,3.5,'#ffe08a','#0b2521',1.5);
 const word=roundData.m==='ladder'?' to target':' to pin',left=distance(plan.spot,goalSpot()),rows=[clubs[setup.club].name+'  '+measure(putt?plan.total:plan.carry),(setup.shape||setup.height)&&!putt?shapeWords(setup.shape,setup.height)+'  ·  '+measure(left)+word:measure(left)+word];
 c.font='700 15px "Segoe UI",Arial,sans-serif';const w1=c.measureText(rows[0]).width;c.font='600 12px "Segoe UI",Arial,sans-serif';const w=max(w1,c.measureText(rows[1]).width)+22;
 const x=end.x+28+w>innerWidth-12?end.x-28-w:end.x+28,y=clamp(end.y-23,8,innerHeight-54);c.fillStyle='#0b2521ee';c.beginPath();c.roundRect(x,y,w,46,9);c.fill();
 c.textAlign='left';c.textBaseline='middle';c.fillStyle='#ffe08a';c.font='700 15px "Segoe UI",Arial,sans-serif';c.fillText(rows[0],x+11,y+16);c.fillStyle='#e6efe8';c.font='600 12px "Segoe UI",Arial,sans-serif';c.fillText(rows[1],x+11,y+34)
}
function useClub(k){undoLine=null;setup.club=k;const f=shotGauge(h,b,{...setup,power:1}).zone.clean;setup.power=k===13?1:powerFor(k,f*reachAt(k,1));sync()}
$('club').onchange=()=>useClub(+$('club').value);
$('power').oninput=()=>setShare(+$('power').value/100);
$('walk').onclick=()=>{if(!ready())return;angleAround=-.56;zoomed=false;txt('orbitZoom','Zoom in');txt('orbitName',h.name);message('');setPhase('explore')};
$('returnTee').onclick=()=>{if(phase==='explore'){setPhase('ready');sync()}};
$('orbitL').onclick=()=>angleAround-=PI/8;$('orbitR').onclick=()=>angleAround+=PI/8;
$('orbitZoom').onclick=()=>{zoomed=!zoomed;txt('orbitZoom',zoomed?'Zoom out':'Zoom in')};
$('mapwrap').onclick=()=>{$('mapwrap').blur();toggleAir()};
$('fly').onclick=()=>{if(phase==='fly'){setPhase('ready');sync()}else{flyStart=performance.now();setPhase('fly');message('Flyover  ·  '+h.name,1700)}};
$('home').onclick=()=>net.match&&!net.ended?box('Leave the match?','<p>'+mateName()+' will see that you left, and the match ends. To carry on later, close or reload the page instead and press Rejoin.</p>',[['Stay'],['Leave Match',home]]):home();
// Presses use the time of the event itself, so one that lands between frames is neither lost nor late.
const stamp=e=>{const n=performance.now(),t=e?.timeStamp;return t>0&&t<=n&&n-t<150?t:n};
let drag=null,late=null;const which=e=>e.button===2?'alt':'main';
function grab(e){drag={x:e.clientX,y:e.clientY};try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}}
function pull(e){
 if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY};
 if(phase==='drive'){motor.settle(stamp(e));motor.nudge(dx/75,-dy/75)}else if(e.currentTarget===$('view')&&!view)adjust(-dx*.002)
}
function drop(e){if(drag&&ctl.hold&&phase==='fill')letGo(stamp(e));drag=null}
for(const id of ['view','gauge','swing','backspin']){
 const el=$(id);el.addEventListener('pointerdown',e=>{
  if(e.button===1||el.disabled)return;
  if(id==='view'&&!swinging()){if(ready())view?airDown(e):grab(e);return}
  if(id==='gauge'&&!swinging()&&!ready())return;
  e.preventDefault();grab(e);press(id==='backspin'?'alt':which(e),stamp(e))
 });
 if(id==='view'){el.addEventListener('pointermove',e=>{if(view&&ready())airMove(e)});for(const k of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(k,airUp)}
 el.addEventListener('pointermove',pull);el.addEventListener('pointerup',drop);el.addEventListener('lostpointercapture',()=>drag=null);
 // Screen readers and keyboard clicks arrive without a pointer.
 if(id==='swing'||id==='backspin')el.addEventListener('click',e=>{if(e.detail===0)press(id==='backspin'?'alt':'main',performance.now())});
}
$('game').addEventListener('contextmenu',e=>e.preventDefault());$('view').addEventListener('contextmenu',e=>e.preventDefault());
const drawMap=(pos=b)=>drawHoleMap($('map'),{h,goal:roundData.m==='ladder'?goalSpot():null,ball:b,pos,aim:phase==='ready'?plan:null,path:flight?flight.result.path:lastShot?.path,trailCount:flight?.j,forecast:phase==='ready'&&showPlan?estimate:null,...mapSeats()});
function mapSeats(){if(!pairOn())return {};const k=flight?.result.seat??roundData.player,s=roundData.seats[1-k];return {tint:SEATS[k].css,mate:s.shots&&!s.done?{ball:s.ball,color:SEATS[1-k].css}:null}}
const spinNames={standard:'Standard Spin',top:'Topspin',back:'Backspin',super:'Super Backspin'};
let calling;
function callout(word,tone='good',ms=1300){clearTimeout(calling);const e=$('callout');e.hidden=!word;if(!word)return;e.textContent=word;e.className=tone;e.style.animation='none';void e.offsetWidth;e.style.animation='';calling=setTimeout(()=>e.hidden=true,ms)}
const steerNow=now=>{const p=late?.pad,x=(held.has('right')?1:0)-(held.has('left')?1:0),y=(held.has('up')?1:0)-(held.has('down')?1:0);motor.steer(now,x||(p?.x??0),y||(p?.y??0))};
const held=new Set();
function press(kind,now){
 if(!playing()||$('modal').open||$('atlas').open||$('meeLab').open)return;
 if(kind==='main'){
  if(phase==='fly')return $('fly').click();
  if(phase==='replay'||phase==='flight'&&now-flight.start>300)return finishFlight();
  if(ready()){
   message('');callout('');turnBanner(null);crossed=0;motor.start(now,{club:setup.club,target:gaugeData.target,speed:ctl.speed,difficulty:settings.difficulty,hold:ctl.hold,shape:setup.shape,height:setup.height});gaugeNow=null;setPhase('fill');
   tone(300,.09,.035,1.7);rumble(40,.1,.2);return
  }
 }
 if(!swinging())return;
 answer(motor.press(now,kind),now)
}
const letGo=now=>answer(motor.release(now),now);
function answer(out,now){
 if(out==='cancel')return cancel(true);
 if(out==='set'){setPhase('drive');steerNow(now);tone(640,.092,.076,1.42);rumble(60,.25,.4)}
 if(out==='set'||out==='spin'){if(setup.club!==13&&(out==='spin'||motor.kind!=='standard')){callout(spinNames[motor.kind],'spin',900);if(out==='spin')tone(motor.kind==='top'?880:520,.09,.06,motor.kind==='top'?1.5:.7)}}
}
// The card about the last shot, for this player's shot and for one that comes from another device.
function showReceipt(result,q){
 const word=result.quality,extra=[round(q.g*100)+'% Power',q.kind!=='standard'?spinNames[q.kind]:'',shapeName(q.shape,hand()),q.height>.2?'High':q.height<-.2?'Low':''].filter(Boolean).join('  ·  ');
 const metric=result.club===13?measure(result.total)+' Roll':yd(result.carry)+' yd Carry</div><div>'+yd(result.total)+' yd Total';
 const watch=roundData.m==='range';$('receipt').classList.toggle('monitor',watch);
 $('receipt').innerHTML='<small>'+(pairOn()?nameOf(roundData.player):'Last Shot')+'  ·  '+clubs[result.club].name+'</small><b>'+(word||result.word)+'</b><div>'+extra+'</div>'+(watch?readout(result):'<div>'+metric+'</div><div>'+round(result.velocity*2.237)+' mph Ball'+(result.spinRate?'  ·  '+(round(result.spinRate/10)*10).toLocaleString()+' rpm':'')+'</div>');
 $('receipt').dataset.shot=JSON.stringify({g:q.g,kind:q.kind,shape:q.shape,height:q.height,timing:q.timing,carry:result.carry})
}
// The word, the sound and the shake at the strike.
function strike(result,timing,wide){
 const bad=abs(timing)>=.16,lie=readLie();callout(result.quality,bad?'bad':'good');
 if(result.club===13){tone(740,.12,.16,.4);thud(.03,.12,1800);rumble(50,.1,.3)}
 else{tone(bad?700:1640,.19,.2,.085);tone(220,.15,.19,.4);thud(lie==='sand'?.22:.07,.3,lie==='sand'?700:bad?1300:2900);if(!bad&&wide<.1)tone(1320,.3,.035,1.25);rumble(bad?220:140,bad?.9:.55,bad?.4:.8)}
}
function launch(q){
 const g=gaugeData,wide=stray(g.zone,q.g),timing=strikeError(g.zone,q.g),from=b,toPin=distance(b,h.pin);
 const result=simulate(h,b,{club:setup.club,aim:setup.aim+(setup.bend||0),power:g.powerAt(q.g),timing,kind:q.kind,shape:q.shape,height:q.height,seed:Math.floor(Math.random()*2**31)});
 if(net.match)result.end={x:round(result.end.x*1000)/1000,d:round(result.end.d*1000)/1000}; // the same numbers on both devices
 const word=strikeWord({club:setup.club,timing,stray:wide,hand:hand()}),last=result.path.at(-1),left=distance(result.end,h.pin);
 Object.assign(result,{club:setup.club,aim:setup.aim,quality:word,word:resultWord(result,{club:setup.club,end:h.lie(last.x,last.d),left,toPin})});
 gaugeNow={stage:'flight',g:q.g,shape:q.shape,height:q.height};
 const swing={g:q.g,kind:q.kind,shape:q.shape,height:q.height,timing};showReceipt(result,swing);
 result.pinIn=h.flag;result.target=setup.aim;lastShot=result;result.seat=roundData.player;const mine=net.match||!result.seat;if(net.match)net.shoot(result,swing,roundData.idx,h.pin);if(mine)stats.shots++;
 logs.push(tourV.record(result,from,h,roundData,result.club===13?'putt':shapeWords(q.shape,q.height).toLowerCase()))
 if(logs.length>200)logs.shift()
 save('v5log',logs);if(mine&&result.club===13)stats.putts++;
 if(mine&&result.club===0&&!result.penalty)stats.best=max(stats.best,yd(result.total));
 save('stats',stats);
 strike(result,timing,wide);playFlight(false,q.at,from);
 // The next shot is worked out while this one flies.
 if(pairOn()){const s=seatsAfter(result),k=nextSeat(s,h.pin,roundData.honour);if(k>=0)think(s[k].ball)}
 else if(!result.holed)think(['range','putt'].includes(roundData.m)?puttingStart(roundData):result.end);
}
$('freeze').onclick=()=>{paused=!paused;txt('freeze',paused?'Play':'Pause');clock=performance.now()}
$('seek').oninput=()=>{if(flight?.replay){replayTime=flight.at.at(-1)*Number($('seek').value)/1000;flight.j=1;clock=performance.now();paused=true;txt('freeze','Play')}}
function playFlight(replay,at=performance.now(),from){
 if(replay){env.setPin(lastShot.pinIn!==false);callout('');replayTime=0;clock=at;paused=false;txt('freeze','Pause');$('seek').value=0}
 const run=playback(lastShot,ctl.airtime,replay),last=lastShot.path.at(-1)
 dressSeat(lastShot.seat);
 flight={from,...run,near:h.lie(last.x,last.d)==='green'||distance(last,h.pin)<20,result:lastShot,start:replay?at:at+HIT*1000,replay,j:1}
 $('telemetry').dataset.airtime=run.land.toFixed(3)
 $('telemetry').dataset.physical=(lastShot.flightTime||0).toFixed(3)
 setPhase(replay?'replay':'flight')
 setLine(trace,lastShot.path.map(p=>point(p,.05)));trace.geometry.setDrawRange(0,0);trace.visible=true;if(replay)message('Replay',980)
}
// Turf and sand at the strike, a pitch mark or splash where the ball comes down.
function scars(f,sec,now){
 const q=f.result,{marks}=env,t=now*.001,from=h.lie(f.from.x,f.from.d),first=q.path[f.at.findIndex(a=>a>=f.land-1e-6)]??q.path.at(-1);
 if(!f.struck&&sec>0&&q.club!==13){
  f.struck=true;const x=f.from.x+.1*sin(q.aim),d=f.from.d+.1*cos(q.aim);
  if(from==='sand'){marks.mark('crater',h,x,d,q.aim);marks.burst('sand',h,x,d,q.aim,3.2,t)}
  else if(q.club>3&&from!=='green'){marks.mark('divot',h,x,d,q.aim);marks.burst('turf',h,x,d,q.aim,2.4,t)}
 }
 if(!f.landed&&sec>=f.land&&q.club!==13&&q.carry>8){
  f.landed=true;const l=h.lie(first.x,first.d);
  if(l==='water')marks.burst('water',h,first.x,first.d,q.aim,3,t);else if(l==='sand'){marks.mark('crater',h,first.x,first.d,q.aim);marks.burst('sand',h,first.x,first.d,q.aim,1.6,t)}else if(l==='green'&&q.land>25)marks.mark('pitch',h,first.x,first.d,q.aim)
 }
}
// The ball turns about its real spin axis, slowed down so that the eye can follow it.
const axis=V(0,0,0);
function spinBall(q,f,a,c,u){
 const k=(q.spinAxis||0)*PI/180,t=a.t+u*(c.t-a.t),L=f.arcLength
 const rolled=L[f.j-1]+u*(L[f.j]-L[f.j-1])
 const bearing=rolled>0?atan2(c.x-a.x,c.d-a.d):q.aim
 axis.set(cos(bearing)*cos(k),-sin(k),sin(bearing)*cos(k)).normalize()
 ball.quaternion.setFromAxisAngle(axis,(min(14,(q.spinRate||300)/400)*min(t,q.flightTime||0)-rolled/.02135)%(2*PI))
}
function liveStats(f,p,a,c,u,sec){
 const t=a.t+(c.t-a.t)*u,m=Math.max(.00001,c.t-a.t),speed=hypot(c.x-a.x,c.y-a.y,c.d-a.d)/m
 const flying=sec<f.land,atRim=f.cupAt!==null&&sec>=f.cupAt
 const state=atRim?({drop:'In the cup',lip:'Lip out',stick:'Flagstick'}[f.result.cupInfo?.kind]||'In the cup'):flying?'Ball flight':f.result.club===13?'Putting':'Rollout'
 txt('stageText',state)
 txt('flightTime',t.toFixed(1)+' s')
 txt('travel',measure(distance(p,f.result.path[0])))
 txt('heightNow',max(0,round((p.y-h.height(p.x,p.d))*3.281))+' ft')
 txt('mphNow',round(speed*2.237)+' mph')
 $('travelBar').value=clamp(sec/max(.01,f.at.at(-1)),0,1)
}
function finishFlight(){
 if(!flight)return;
 const {result:q,replay}=flight;flight=null;ball.quaternion.identity();trace.visible=false;message('');
 if(replay){
  env.setPin(h.flag!==false)
  if(reviewResult){reviewResult=false;setPhase('done');$('modal').showModal();return}
  dressSeat();setPhase('ready');sync();return
 }
 if(!pairOn())callout(q.word,q.penalty||/Rough|Sand|Tree|Short|Past|Lipped/.test(q.word)?'bad':'good',1900);
 const r=roundData;r.shots+=1+q.penalty;b=r.ball=q.end;txt('distance',measure(distance(b,h.pin)));
 // The last-shot card carries the numbers. Phones have no card, and a penalty needs saying.
 const tell=()=>{if(q.penalty||innerWidth<=700)message(note,4500)};
 const data=yd(q.carry)+' yd carry   ·   '+yd(q.total)+' yd total   ·   '+round(q.apex*3.28)+' ft high   ·   '+round(q.launch)+'° launch';
 const note=q.penalty?'Penalty +1  ·  Dropped on dry ground':q.club===13?'Putt  ·  '+measure(q.total)+'   /   '+measure(distance(b,h.pin))+' remaining':data;
 if(q.pinHits)tone(1900,.12,.09,.7);
 if(q.holed){tone(640,.32,.13,2);setTimeout(()=>tone(960,.35,.08,1.4),115)}
 else tone(q.penalty?100:200,.13,.06);
 if(r.m==='ladder'){
  const miss=distance(q.path.at(-1),tourV.marker(r.idx))/.9144,pts=q.penalty?0:tourV.points(miss)
  r.cards.push({i:h.i,pts,miss,ed:!!h.edit});setPhase('done')
  return box('+'+pts+' points','<p>'+tourV.ladder[r.idx]+' yd target · '+miss.toFixed(1)+' yd from center</p><p>3 / 7 / 12 / 20 yard rings score 100 / 75 / 50 / 25 points. Your final resting spot counts.</p><h3>'+eventScore()+' points after '+(r.idx+1)+' of 5</h3>',[[r.idx<4?'Next target':'Results',advance]],true)
 }
 if(r.m==='putt'){
  const record=puttStats(r)
  record.tries++
  record.run=q.holed?record.run+1:0
  if(q.holed)record.made++
  if(record.run>record.best){
   stats.drills??={};stats.drills[drillKey(r)]=record.best=record.run;save('stats',stats)
  }
 }
 if(r.m==='range'||r.m==='putt'){r.ball=b=puttingStart(r);reset();tell();return}
 if(r.seats)return finishTurn(q,note,tell);
 if(r.m==='pin'||r.m==='long'){
  const val=r.m==='pin'?(q.penalty?distance({x:0,d:0},h.pin):distance(b,h.pin)):(q.penalty?0:yd(q.total));
  r.cards.push({i:h.i,val,ed:!!h.edit});setPhase('done');
  return box(r.m==='pin'?measure(val)+' to pin':val+' yd','<p>'+note+'</p><p>Attempt '+(r.idx+1)+' of '+r.ids.length+'</p>',[[r.idx+1<r.ids.length?'Next tee':'Results',advance]],true)
 }
 if(q.holed||r.shots>=h.par+6){
  const cap=!q.holed;setPhase('done');const n=r.shots,delta=n-h.par;
  if(!cap){stats.holes++;if(delta<0)stats.birdies++;if(n===1)stats.aces++;save('stats',stats)}
  const title=cap?'Stroke limit':scoreWord(n);
  r.cards.push({i:h.i,n,ed:!!h.edit});
  if(r.m==='rush')r.cards.at(-1).pts=tourV.scoreStable(n,h.par)
  return box(title,(r.m==='rush'?'<h3>+'+r.cards.at(-1).pts+' points · '+eventScore()+' total</h3>':'')+'<p>'+h.name+' &nbsp; / &nbsp; '+n+' strokes &nbsp; / &nbsp; Par '+h.par+'</p><p>'+note+'</p>',[[r.idx+1<r.ids.length?'Next hole':'Results',advance]],true)
 }
 reset();snapshot();tell();
}
function scoreWord(n){const d=n-h.par;return n===1?'Hole in one':d<=-3?'Albatross':d===-2?'Eagle':d===-1?'Birdie':d===0?'Par':d===1?'Bogey':sign(d)+' to par'}
// After a shot with two players: the farther ball plays next, and the hole ends when both are done.
function finishTurn(q,note,tell){
 const r=roundData,k=r.player,me=nameOf(k),only=r.m==='pin'||r.m==='long',cap=!only&&!q.holed&&r.shots>=h.par+6,s=r.seats[k];
 s.shots=r.shots;s.ball=r.ball;s.done=only||q.holed||cap;
 if(only)s.val=r.m==='pin'?(q.penalty?distance({x:0,d:0},h.pin):distance(b,h.pin)):(q.penalty?0:yd(q.total));
 if((net.match?k===net.seat:!k)&&q.holed){stats.holes++;if(r.shots<h.par)stats.birdies++;if(r.shots===1)stats.aces++;save('stats',stats)}
 const did=only?(r.m==='pin'?measure(s.val)+' from the pin':s.val+' yd'):cap?'Stroke limit':q.holed?scoreWord(r.shots)+' with '+r.shots:q.word+(q.penalty?', penalty +1':''),next=nextSeat(r.seats,h.pin,r.honour);
 net.settle();if(net.match&&next===net.seat&&k!==next)tone(880,.25,.07,1.5);
 if(next>=0){takeSeat(next);reset();snapshot();turnBanner(me+': '+did);tell();return}
 const [p,o]=r.seats,card=only?{i:h.i,val:p.val,other:o.val,ed:!!h.edit}:{i:h.i,n:p.shots,other:o.shots,ed:!!h.edit},w=won(r.m,card);
 r.cards.push(card);if(w)r.honour=w-1;scoreboard();setPhase('done');if(net.match)snapshot();
 const show=v=>r.m==='pin'?measure(v):r.m==='long'?v+' yd':v+' strokes, '+scoreWord(v).toLowerCase();
 return box(w?nameOf(w-1)+(only?' wins this one':' wins the hole'):'All level','<table class="pair2">'+r.seats.map((x,j)=>'<tr><td><i style="background:'+SEATS[j].css+'"></i>'+nameOf(j)+'</td><td>'+show(only?x.val:x.shots)+'</td></tr>').join('')+'</table><p>'+h.name+' &nbsp; / &nbsp; Par '+h.par+'</p>'+(r.ids.length>1?'<h3>'+standing()+' after '+(r.idx+1)+' of '+r.ids.length+'</h3>':''),[[r.idx+1<r.ids.length?(only?'Next tee':'Next hole'):'Results',advance]],true)
}
// The card for two: one column each, with totals below.
function pairTable(){
 const r=roundData,only=r.m==='pin'||r.m==='long',say=v=>v==null?'–':r.m==='pin'?measure(v):r.m==='long'?v+' yd':v,mine=c=>c&&(only?c.val:c.n);
 const total=k=>r.m==='long'?longest(r.cards)[k]+' yd':say(r.cards.reduce((v,c)=>v+(k?c.other:mine(c)),0));
 return '<table><tr><th>Hole</th><th>Par</th><th>'+nameOf(0)+'</th><th>'+nameOf(1)+'</th></tr>'+r.ids.map((i,j)=>{const c=r.cards[j],k=entries[i],w=c?won(r.m,c):0,cell=(v,n)=>'<td>'+(w===n?'<b style="color:'+SEATS[n-1].css+'">'+say(v)+'</b>':say(v))+'</td>';return '<tr><td>'+num(i)+' · '+k.name+((c?c.ed:k.edit)?' <span class="tag">Edited</span>':'')+'</td><td>'+k.par+'</td>'+cell(mine(c),1)+cell(c?.other,2)+'</tr>'}).join('')+'<tr><th>'+(r.m==='long'?'Longest':'Total')+'</th><th></th><th>'+total(0)+'</th><th>'+total(1)+'</th></tr></table>'
}
function table(){
 const r=roundData;
 if(r.seats)return pairTable();
 if(r.m==='ladder'||r.m==='rush'){
  const ladder=r.m==='ladder'
  return '<table><tr><th>'+(ladder?'Target':'Hole')+'</th><th>'+(ladder?'Miss':'Strokes')+'</th><th>Points</th></tr>'+r.ids.map((id,j)=>{
   const c=r.cards[j]
   return '<tr><td>'+(ladder?tourV.ladder[j]+' yd':entries[id].name+' · Par '+entries[id].par)+'</td><td>'+(c?(ladder?c.miss.toFixed(1)+' yd':c.n):'–')+'</td><td>'+(c?.pts??'–')+'</td></tr>'
  }).join('')+'</table><h3>'+eventScore()+' points</h3>'
 }

 return '<table><tr><th>Hole</th>'+(r.m==='long'||r.m==='pin'?'<th>Result</th>':'<th>Par</th><th>Score</th><th>+/−</th>')+'</tr>'+r.ids.map((i,j)=>{
  const c=r.cards[j],k=entries[i];return '<tr><td>'+num(i)+' · '+k.name+((c?c.ed:k.edit)?' <span class="tag">Edited</span>':'')+'</td>'+(r.m==='long'||r.m==='pin'?'<td>'+(c?(r.m==='pin'?measure(c.val):c.val+' yd'):'—')+'</td>':'<td>'+k.par+'</td><td>'+(c?.n??'—')+'</td><td>'+(c?sign(c.n-k.par):'—')+'</td>')+'</tr>'
 }).join('')+'</table>'
}
function advance(){
 const r=roundData;
 if(++r.idx<r.ids.length){r.player=0;r.ball={x:0,d:0};r.shots=0;if(r.seats){r.seats=freshSeats();takeSeat(r.honour)}tee();snapshot();return}
 let title='Round complete',body='',sum=r.cards.reduce((v,c)=>v+c.n,0),delta=sum-r.ids.reduce((v,i)=>v+entries[i].par,0);
 if(r.m==='ladder'||r.m==='rush'){
  const pts=eventScore(),best=stats[r.m]||0;stats[r.m]=max(pts,best)
  title=pts+' points';body=modeName(r.m)+' · '+(pts>best?'New personal best':'Personal best '+best)
 }else if(r.seats){
  const [p,o]=r.m==='long'?longest(r.cards):[],n=r.m==='long'?p-o:lead(r.m,r.cards),by=abs(n);title=by>1e-9?nameOf(n>0?0:1)+' wins':'All square';
  body=modeName(r.m)+(by<=1e-9?'':r.m==='match'?' · by '+by+(by===1?' hole':' holes'):r.m==='pin'?' · by '+measure(by):r.m==='long'?' · '+max(p,o)+' yd':' · by '+by+(by===1?' stroke':' strokes'))
 }else if(r.m==='long'){const best=max(...r.cards.map(c=>c.val));stats.long=max(stats.long||0,best);title=best+' yd';body='Longest drive · Personal best '+stats.long+' yd'}
 else if(r.m==='pin'){const sum=r.cards.reduce((v,c)=>v+c.val,0);stats.pin=min(stats.pin??Infinity,sum);title=measure(sum);body='Combined distance · Personal best '+measure(stats.pin)}
 else{
  body=sum+' strokes  ·  '+sign(delta)+' to par';
  if(r.m==='daily'){stats.daily={day,best:min(sum,stats.daily?.day===day?stats.daily.best:Infinity)};body+=' · Best today '+stats.daily.best}
  if(r.m==='career'){title=delta>0?'Try again':stats.level===3?'Tour champion':'Stage cleared';if(delta<=0){if(stats.level===3)stats.wins++;stats.level=(stats.level+1)%4}}
 }
 if(['match','front','back','full','career','rush','set'].includes(r.m)){stats.rounds++;if(!net.match){resume=null;save('round',null)}}
 if(net.match)net.end();save('stats',stats);box(title,'<p>'+body+'</p>'+table(),[['Clubhouse',home],['Play again',()=>net.match?playAgain():begin(r.m)]],true)
}
$('score').onclick=()=>box((h.course?.name||'The Pines')+' · '+modeName(roundData.m),table(),[['Continue']]);
$('replay').onclick=()=>{if(ready()&&lastShot)playFlight(true)};
const cancel=(low=false)=>{if(phase==='fill'){motor.cancel();held.clear();setPhase('ready');sync();message(low===true?'Swing Cancelled  ·  No Stroke Counted':'Swing Cancelled',1300)}};
$('abort').onclick=()=>cancel();addEventListener('blur',()=>{cancel();held.clear();if(phase==='drive')motor.steer(performance.now(),0,0)});
const dirs={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down'};
addEventListener('keydown',e=>{
 if(!playing()||$('modal').open||$('atlas').open||$('meeLab').open||e.ctrlKey||e.altKey||e.metaKey)return;
 if(phase==='explore'){
  if(e.key==='Escape'||e.code==='KeyG')$('returnTee').click();
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')angleAround+=e.key==='ArrowLeft'?-.07:.07;
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)$('orbitZoom').click()}
  return
 }
 if(!e.repeat&&ready()&&['Digit1','KeyP'].includes(e.code))return $(e.code==='KeyP'?'preview':'first').click();
 if(e.code==='KeyG'&&!e.repeat&&ready())return $('walk').click();
 if(e.key==='Escape')return !$('menu').hidden?openMenu(false):view===1&&ready()?toggleAir():cancel();
 const now=stamp(e),other=e.target!==$('swing')&&['BUTTON','SELECT','INPUT'].includes(e.target.tagName)&&!e.target.disabled;
 if(e.code==='Space'||e.key==='Enter'&&(swinging()||!other)){e.preventDefault();if(!e.repeat)press('main',now);return}
 if(swinging()){
  const back=['KeyB','KeyS','ShiftLeft','ShiftRight'].includes(e.code),d=dirs[e.code];if(d||back)e.preventDefault();if(e.repeat)return;
  if(back&&(phase==='fill'||motor.read(now).spinOpen))return press('alt',now);
  if(d){held.add(d);if(phase==='drive')steerNow(now)}
  return
 }
 if(!ready()||['INPUT','SELECT'].includes(e.target.tagName))return;
 if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();return setShare(share()+(e.shiftKey?.002:.01)*(e.code==='ArrowUp'?1:-1))}
 if(e.code==='KeyZ'||e.code==='KeyX')return bendShot(e.code==='KeyX'?.1:-.1,0);
 if(e.code==='KeyW'||e.code==='KeyS')return bendShot(0,e.code==='KeyW'?.1:-.1);
 if(view===1){if(['Equal','NumpadAdd'].includes(e.code))return zoomAir(.8);if(['Minus','NumpadSubtract'].includes(e.code))return zoomAir(1.25);if(['Digit0','Numpad0'].includes(e.code))return fitAir()}
 const d=dirs[e.code];if(d==='left'||d==='right'){e.preventDefault();adjust((e.shiftKey?.002:.009)*(d==='right'?1:-1))}
 if(e.code==='KeyQ'||e.code==='KeyE')shift(e.code==='KeyE'?1:-1);
 if(!e.repeat&&['KeyR','KeyV','KeyF','KeyC'].includes(e.code))$(({KeyR:'replay',KeyV:'mapwrap',KeyF:'fly',KeyC:'assist'})[e.code]).click()
});
addEventListener('keyup',e=>{
 const now=stamp(e);if(ctl.hold&&phase==='fill'&&(e.code==='Space'||e.key==='Enter'))letGo(now);
 const d=dirs[e.code];if(d&&held.delete(d)&&phase==='drive')steerNow(now)
});
const shift=n=>{if(ready())useClub((setup.club+n+clubs.length)%clubs.length)};
let chirpAt=0;
function nature(t){
 if(!sound.on||!playing()||!awake()||document.hidden||t<chirpAt)return;
 chirpAt=t+6+Math.random()*9;
 if(h.sky!=='rain'){tone(2310,.14,.012,1.4);setTimeout(()=>{if(playing())tone(2930,.19,.009,.71)},175)}
}
// Gamepad. Menus: d-pad or stick moves, A chooses, left and right change a list.
let down=[],padWait=0;
function menu(root,step,side){
 const all=[...root.querySelectorAll('button,select')].filter(e=>!e.disabled&&e.offsetParent!==null),i=all.indexOf(document.activeElement),el=all[i];
 if(side&&el?.tagName==='SELECT'){el.selectedIndex=clamp(el.selectedIndex+side,0,el.length-1);el.dispatchEvent(new Event('change'));return}
 all[i<0?0:(i+(step||side)+all.length)%all.length]?.focus()
}
function gamepad(now){
 const gp=navigator.getGamepads?.()[0];if(!gp)return;
 const was=down,hit=i=>gp.buttons[i]?.pressed&&!was[i],up=i=>!gp.buttons[i]?.pressed&&was[i],dead=v=>abs(v)>.2?v:0;down=gp.buttons.map(q=>q.pressed);
 const x=dead(gp.axes[0]||0)||(down[15]?1:0)-(down[14]?1:0),y=-dead(gp.axes[1]||0)||(down[12]?1:0)-(down[13]?1:0),at=gp.timestamp>now-50&&gp.timestamp<=now?gp.timestamp:now;
 if($('cinema').open){if(hit(1))$('endfilm').click();return}
 const open=$('meeLab').open?$('meeLab'):$('modal').open?$('modal'):$('atlas').open?$('atlas'):phase==='home'?$('start'):$('menu').hidden?null:$('menu');
 if(open){
  if((abs(x)>.5||abs(y)>.5)&&now>padWait){padWait=now+210;menu(open,abs(y)>.5?-Math.sign(y):0,abs(y)>.5?0:Math.sign(x))}else if(abs(x)<.3&&abs(y)<.3)padWait=0;
  if(hit(0)){const e=document.activeElement;if(open.contains(e)&&e.tagName==='BUTTON')e.click();else menu(open,1,0)}
  return
 }
 if(phase==='explore'){angleAround+=x*.03;if(hit(0))$('orbitZoom').click();if(hit(1))$('returnTee').click();return}
 if(hit(0))press('main',at);if(up(0)&&ctl.hold)letGo(at);if(hit(1))press('alt',at);if(hit(2))cancel();
 if(hit(3)&&ready())$('mapwrap').click();if(hit(4))shift(-1);if(hit(5))shift(1);if(hit(9)&&ready()){openMenu($('menu').hidden);if(!$('menu').hidden)$('score').focus()}
 late={pad:{x,y}};if(phase==='drive')steerNow(at);else if(ready()&&x)adjust(x*.009)
}
// near is pushed out in the aerial view, where the ground is hundreds of metres away and needs the depth precision.
function pose(p,look,fov=53,up,near=.025){
 camera.up.copy(up||UP);camera.position.copy(p);camera.lookAt(look);
 if(camera.fov!==fov||camera.near!==near){camera.fov=fov;camera.near=near;camera.updateProjectionMatrix()}camera.updateMatrixWorld()
}
const UP=V(0,1,0);let lastShadow=-Infinity;const lastCam=new T.Vector3(),lastRot=new T.Quaternion();
let drawn;const strayAt={key:-1,yd:0};
// The same power and shape as the tall gauge, inside the action box beside the button.
function drawBar(now){
 const g=gaugeData,q=motor.read(now),s=$('bar'),shape=phase==='drive'&&!g.putt;s.classList.toggle('bend',shape);
 $('barRisk').style.left=g.zone.clean*100+'%';$('barRisk').hidden=shape||g.zone.clean>=1||!g.zone.amp;
 $('barFill').style.width=shape?'0':(q.g||0)*100+'%';$('barMark').style.left=(shape?50+motor.shape*48:min(1,g.target)*100)+'%';
 if(shape){const w=shapeWords(motor.shape,motor.height);if(drawBar.was!==w)txt('stepTitle',drawBar.was=w)}else drawBar.was=''
}
// The player view: behind and above the golfer, looking down the target line.
function address(at,a,put){
 const away=put?1.18:1.25,p=point(at).add(V(-sin(a)*away,put?1.32:1.51,cos(a)*away))
 p.y=max(p.y,h.height(p.x,-p.z)+.75)
 return [p,p.clone().add(V(sin(a),-.485,-cos(a))),78]
}
function behind(at,aim,putt){
 const back=putt?3.1:4.5,p=point(at).add(V(-sin(aim)*back,putt?1.62:1.85,cos(aim)*back));p.y=max(p.y,h.height(p.x,-p.z)+1.1);
 return [p,p.clone().add(V(sin(aim),putt?-.3:-.17,-cos(aim)))]
}
function displayBall(pos,scale){
 ball.visible=shadow.visible=true
 ball.position.copy(point(pos,scale<1?.04*scale:.042));ball.scale.setScalar(scale);
 shadow.visible=!env.look.quality.shadow;shadow.position.copy(point({x:pos.x,d:pos.d},.023));shadow.scale.setScalar(scale);
}
// Keep the shot on screen if the player briefly switches tabs.
document.addEventListener('visibilitychange',()=>{
 if(!flight)return
 const now=performance.now()
 if(document.hidden)flight.hiddenAt=now
 else if(flight.hiddenAt!=null){
  flight.start+=now-flight.hiddenAt;clock=now;delete flight.hiddenAt
 }
})
function frame(){
 if(classicOpen||flight&&document.hidden)return requestAnimationFrame(frame)
 if(phase==='open'||(phase==='home'&&$('start').classList.contains('cover')&&!navigator.getGamepads?.()[0]))return requestAnimationFrame(frame);
 const now=performance.now();if(ctl.graphics==='auto'&&playing()&&!document.hidden){governor.frame(now-(frame.last??now),now);if(ready()&&quality!==governor.level){quality=governor.level;load(h.i);env.grass(b);message('Graphics Set To '+levelOf(quality).name,1800)}}frame.gap=min(100,now-(frame.last??now));frame.last=now;for(const g of golfers)g.root.visible=false;const t=now*.001;if(!classicOpen)gamepad(now);if(net.match)watchApart(now);
 if(window.__probe)window.__probe(now,phase,player,ball,at=>{b=roundData.ball=at;reset()});
 if(phase==='drive'){const q=motor.finish(now);if(q){held.clear();launch(q)}}
 if(teeKit.kit.children.length)teeKit.kit.children[0].visible=!eye()||!!flight;
 nature(t);if(!env)load(0);env.tick(t);$('target').hidden=true;
 if(phase==='home'){
  ball.visible=shadow.visible=guide.visible=grid.visible=false;
  const d=h.len-33;pose(V(h.pin.x-19+sin(t*.13)*5,h.height(0,d)+10,-d),point(h.pin,1),52)
 }else if(phase==='explore'){
  const r=zoomed?8:24,x=h.pin.x+sin(angleAround)*r,d=h.pin.d-cos(angleAround)*r;
  const camp=V(x,max(h.height(x,d)+2.5,h.height(h.pin.x,h.pin.d)+r*.37),-d);
  pose(camp,point(h.pin,.88),zoomed?43:54);ball.visible=shadow.visible=false;
 }else if(phase==='fly'){
  const u=clamp((now-flyStart)/(flyTime*1000),0,1),fraction=ease(u),d=fraction*(h.len-17)-7;
  const center=y=>(h.center(y-6)+h.center(y)*2+h.center(y+6))*.25;
  const x=center(d)+sin(PI*u)*sin(u*PI*2)*min(h.len*.08,19);
  const look=min(h.len,d+32+sin(PI*u)*32),sweep=sin(PI*u);
  const ground=(h.height(x,d-7)+2*h.height(x,d)+h.height(x,d+7))*.25;
  pose(V(x,ground+4+fraction*3+sweep*min(38,h.len*.14),-d),point({x:look===h.len?h.pin.x:center(look),d:look},1),55-9*fraction);ball.visible=shadow.visible=false;
  if(u>=1){setPhase('ready');sync()}
 }else if(flight){
  const f=flight,q=f.result,path=q.path,at=f.at,duration=at.at(-1)
  if(f.replay){if(!paused)replayTime+=max(0,now-clock)*.001*Number($('rate').value);clock=now;$('seek').value=1000*replayTime/max(.001,duration)}
  const sec=f.replay?replayTime:max(0,(now-f.start)/1000);
  while(f.j<path.length-1&&at[f.j]<sec)f.j++;
  const a=path[f.j-1],c=path[f.j],u=clamp((sec-at[f.j-1])/max(.00001,at[f.j]-at[f.j-1]),0,1),p={x:a.x+(c.x-a.x)*u,d:a.d+(c.d-a.d)*u,y:a.y+(c.y-a.y)*u};
  if(!f.replay)scars(f,sec,now);if(sec>0&&!ctl.reduced)spinBall(q,f,a,c,u);liveStats(f,p,a,c,u,sec);
  trace.geometry.setDrawRange(0,f.j+1);const put=q.club===13;
  const follow=put?1.9:4+min(10,sec*7),side=f.replay&&$('lens').value==='Side'?follow*.9:0;
  const elapsed=max(0,(now-f.start)*.001+(f.replay?0:HIT)),hold=eye()?.35:put?.6:.85,arc=f.replay||view===1?1:ctl.reduced?+(elapsed>hold):ease((elapsed-hold)/.6);
  if(!f.replay&&view!==1&&arc<.8)stand(now,elapsed,1-arc/.8);
  // Ease in on the landing, and closer still when the ball is running on or near the green.
  const settle=ctl.reduced||f.replay?0:ease((sec-f.land+1.1)/1.3),fov=50-(f.near?14:5)*settle;
  const cam=point(p).add(V(-follow*sin(q.aim)+side*cos(q.aim),put?1.3:follow*(.46+.16*settle),follow*cos(q.aim)+side*sin(q.aim)));
  cam.y=max(cam.y,h.height(cam.x,-cam.z)+1.2);
  if(f.replay&&$('lens').value==='Drone'){
   pose(point(p).add(V(-sin(q.aim)*3,put?6:27,cos(q.aim)*3)),point(p),54)
  }else if(arc<1){
   const [start,target]=eye()?address(b,q.aim,put):behind(b,q.aim,put);
   if(!ctl.reduced&&!put&&elapsed<.6){const k=.045*Math.exp(-elapsed*8);start.y+=k*sin(elapsed*75);start.x+=k*.6*sin(elapsed*61);target.y+=k*.7*sin(elapsed*83)}
   pose(start.lerp(cam,arc),target.lerp(point(p,.15),arc),(eye()?78:56)*(1-arc)+50*arc)
  }else pose(cam,point(p,.15),put?50:fov);
  // Smooth cut-in as the ball reaches the rim. Track the real path, including misses.
  const gap=distance(p,h.pin),high=p.y-h.height(p.x,p.d)
  const close=ctl.cupCam&&!ctl.reduced&&(!f.replay||$('lens').value!=='Drone')&&(put||sec>=f.land)&&high<.32
  const blend=close?ease((1.6-gap)/1.32):0
  if(blend>0){
   const dir=atan2(h.pin.x-f.result.path[0].x,h.pin.d-f.result.path[0].d)
   const pin=point(h.pin,.008)
   const near=pin.clone().add(V(-sin(dir)*.46+cos(dir)*.32,.48,cos(dir)*.46+sin(dir)*.32))
   const aim=pin.clone().lerp(point(p,.015),.36)
   const target=camera.getWorldDirection(V(0,0,0)).multiplyScalar(max(.5,camera.position.distanceTo(aim))).add(camera.position)
   pose(camera.position.clone().lerp(near,blend),target.lerp(aim,blend),camera.fov*(1-blend)+34*blend)
  }
  const normalScale=put?1:1.12+arc*1.13
  displayBall(p,normalScale*(1-blend)+.53375*blend)
  if(gap<.13||high<-.001)shadow.visible=false
  trace.visible=gap>.48
  if(!put&&!ctl.reduced&&sec<f.land)ribbon.draw(f,u,camera,ball)
  else ribbon.hide()
  if(high<-.09)ball.visible=false
  drawMap(p);if(sec>=duration+(q.holed?.52:.24))finishFlight();
 }else{
  const a=setup.aim,put=readLie()==='green',dist=distance(b,h.pin),pos=point(b);
  if(landingView&&estimate&&phase==='ready'){
   const dest=estimate.path.at(-1),z=setup.club===13?2.3:clamp(estimate.total*.12,8,31)
   const watch=point({x:dest.x,d:dest.d},.08)
   const camp=watch.clone().add(V(-sin(a)*z*.88,z*1.15,cos(a)*z*.88))
   pose(camp,watch,49)
  }else if(eye())pose(...address(b,a,put));
  else if(view===1){
   if(wanted&&ready()){aimAt(groundAt(wanted.x,wanted.y))}wanted=null;
   const near=1-Math.exp(-(frame.gap||16)/70);for(const k of ['x','d','span'])air[k]+=(air.to[k]-air[k])*near;
   const y=h.height(air.x,air.d),up=air.span/2/Math.tan(AIR_FOV*PI/360);pose(V(air.x,y+up,-air.d),V(air.x,y,-air.d),AIR_FOV,V(sin(air.yaw),0,-cos(air.yaw)),max(.025,up*.2))
  }
  else pose(...behind(b,a,put),56);
  displayBall(b,1.12);
  const aimGoal=goalSpot();const spot=point(aimGoal,roundData.m==='ladder'?4:2.55).project(camera);
  if((innerWidth>740||abs(spot.x)<.38)&&abs(spot.x)<.98&&abs(spot.y)<.75&&spot.z<1&&dist>5){
   const e=$('target');e.hidden=false;e.style.left=50*(1+spot.x)+'%';e.style.top=50*(1-spot.y)+'%';e.lastElementChild.textContent=measure(distance(b,aimGoal))
  }
  if(landingView&&phase==='ready'){
   ball.visible=shadow.visible=false
   const marker=$('target');marker.hidden=false;marker.classList.add('landingLabel');marker.style.left='50%';marker.style.top='47%'
   marker.lastElementChild.textContent=measure(estimate.total)+' · '+(estimate.penalty?'Penalty':estimate.holed?'Cup':h.lie(estimate.path.at(-1).x,estimate.path.at(-1).d))
  }else{
   $('target').classList.remove('landingLabel')
   if(view!==1&&(guide.visible||phase==='watch'))stand(now)
  }
  if(phase==='fill'){const q=motor.read(now);if(q.expired)cancel(true);else{const n=Math.floor(q.g*4);if(!q.falling&&n>crossed){crossed=n;tone(380+n*70,.04,.022,1)}}}
 }
 if(!$('gauge').hidden&&gaugeData&&(swinging()||drawn!==gaugeData||drawn.h!==$('gauge').clientHeight||drawn.hand!==ctl.hand)){
  drawn=swinging()?null:Object.assign(gaugeData,{h:$('gauge').clientHeight,hand:ctl.hand});
  const q=swinging()?{...motor.read(now),stage:phase}:{stage:'rest'};
  if(phase==='drive'){motor.settle(now);q.shape=motor.shape;q.height=motor.height;q.share=q.left/(motor.strikeAt-motor.setAt)}
  if(swinging()){q.key=round(q.g*50);if(q.key!==strayAt.key)Object.assign(strayAt,{key:q.key,yd:strayYards(gaugeData,q.g)});q.stray=strayAt.yd}
  $('gauge').dataset.stage=q.stage;$('gauge').dataset.g=q.g||0;drawGauge($('gauge'),gaugeData,{...q,left:hand()<0})
 }
 showMate();drawSight();if(swinging())drawBar(now);
 updateBreak(t);
 if(phase!=='home'||!$('start').classList.contains('cover')){const above=view===1&&(phase==='ready'||swinging());env.look.uniforms.hazeK.value=env.look.mood.haze*(above?.12:1);env.look.follow(camera,above?clamp(air.span*.62,30,250):phase==='fly'||phase==='home'?120:phase==='flight'||phase==='replay'?70:58);env.reflect(camera,above);
  const changing=phase!=='ready'||lastCam.distanceToSquared(camera.position)>.00001||Math.abs(lastRot.dot(camera.quaternion))<.9999999;
  if(changing||now-lastShadow>66||env.fresh!==true){renderer.shadowMap.needsUpdate=true;env.fresh=true;lastShadow=now;lastCam.copy(camera.position);lastRot.copy(camera.quaternion)}
  renderer.render(scene,camera)}
 requestAnimationFrame(frame)
}
async function init(){
 helper.start();
 const cover=new Image();cover.onload=()=>$('start').classList.add('cover');cover.src='pines-cover.png';
 try{
  const res=await fetch('atlas/relief.bin');if(!res.ok)throw Error('Missing terrain pack');readAtlas(await res.arrayBuffer());
  $('view').dataset.terrain='Blender 20';
 }catch(e){$('view').dataset.terrain='procedural';console.warn(e)}
 try{await Promise.all([loadCourses(),edits.start()]);courseList();describe()}catch(e){courses.length=0;courseList();console.warn(e);$('start').querySelector('footer span').textContent='The Glades did not load'}
 if(settings.custom)await customData(false).catch(e=>console.warn(e));
 openBook();if(!$('start').classList.contains('cover'))load(0);frame(performance.now());$('play').disabled=false;describe();if(web)net.connect().then(lobby);
 const id=edits.readId(new URLSearchParams(location.search).get('hole')||'');if(id&&edits.isMini(id))return web?openClassic(id):location.replace('classic.html?hole='+id);
 if(id){const i=[...entries.keys()].find(i=>entries[i]&&editId(i)===id);if(i!=null&&!entries[i].soon)goTo(i)}
}
init().catch(e=>{$('err').hidden=false;txt('err',e.message);console.error(e)});
