import {hole} from './links.js';
import {courses,here as grounded,ready} from './survey.js';
import {holeId,edit,active,refused,useOriginal,importText,commit,SOURCE} from './edits.js';
const lists={pines:Array.from({length:20},(_,i)=>hole(i).name),glades:['Egret Walk', 'Cypress Crossing', 'The Levee', 'Live Oak Bend', 'Lily Pad', 'Blackwater', 'Kingfisher', 'Spanish Moss', 'Turtle Turn', 'High And Dry', 'Osprey Landing', 'Marsh Rabbit', 'Dragonfly', 'Right Bank', 'Deep Breath', 'Hard Bargain', 'Still Water', 'Long Way Home'],home:["Lakeside Opener","Palm Alley","Heron Point","Long Lagoon","Gator Bend","Trap Door","Bear's Den","The Jaws","Home Stretch"],legends:["Church Pews","The Plunge","Creekside","Golden Carry","Azalea Bend","Land's End","The Chasm","The Island","Bayside Finale"],...{"tour":["Opening Lane","Bank Shot","The Window","Pyramids","Double Waves","Middle Hill","Volcano","Lightning","Windmill","The Rods","Labyrinth","Plateau","The Bridge","The Pipe","Links Green","Lighthouse","Water Wheel","Grand Finale"],"garden":["Warm-Up","Dogleg","Bunker","The Spinner","Bridge","The Ridge","Gatekeeper","Zigzag","Grand Finale","Hourglass","Ice Rink","The Island","Downhill Run","Twin Streams","The Funnel","Double Gate","Switchback","The Gauntlet"]}};
// changed: called after the player switches or imports a hole. free: false while a ball is moving.
export function book(location,start,changed=()=>{},free=()=>true,classic=()=>{}){
 const $=id=>document.getElementById(id),series=$('series'),page=$('page'),atlas=$('atlas'),label=n=>String(n+1).padStart(2,'0');
 const more=courses.filter(c=>!lists[c.id]);for(const c of more)lists[c.id]=c.holes.map(h=>h.name);
 for(const [k,name] of Object.entries({pines:'The Pines + practice',glades:'The Glades',...Object.fromEntries(more.map(c=>[c.id,c.name])),home:'Home Course',legends:'Legends Tour',tour:'Tour 18',garden:'Arcade Garden'}))series.add(new Option(name,k));
 $('layouts').textContent=Object.values(lists).reduce((n,l)=>n+l.length,0)+' Layouts';
 function show(){
  const k=series.value,i=+page.value,far=courses.find(c=>c.id===k),alpine=k==='pines',home=!$('start').hidden;
  $('plate').src='atlas/'+k+'-'+label(i)+'.jpg';$('plate').alt=lists[k][i];$('plate').title='Open full resolution';
  $('playHere').hidden=!home||k==='glades'&&!far;
  $('playHere').textContent=far?'Play This Hole':alpine?(i>17?'Start practice':'Play this hole'):'Play this hole';
  $('folio').textContent='BLENDER  /  '+label(i)+' OF '+lists[k].length+(far?'  /  '+far.credit:k==='glades'?'  /  Map Data © OpenStreetMap Contributors':'');
  $('elevation').replaceChildren();saved(k,i);
  const at=far&&far.first+i;if(far&&!grounded(at)){$('elevation').textContent='Reading The Ground';ready(at).then(()=>{if(series.value===k&&+page.value===i)show()},()=>$('elevation').replaceChildren());return}
  if(alpine||far&&!far.holes[i].soon&&far.holes[i].data){
   const a=hole(alpine?i:far.first+i),line=Array.from({length:151},(_,j)=>{const d=a.len*j/150;return a.height(a.center(d),d)});
   const lo=Math.min(...line),hi=Math.max(...line),span=Math.max(1,hi-lo),dy=Math.round((line.at(-1)-line[0])*3.281);
   const coords=line.map((z,j)=>j*5+','+(42-36*(z-lo)/span)).join(' ');
   $('elevation').innerHTML='<svg viewBox="0 0 750 48" preserveAspectRatio="none"><polygon points="0,48 '+coords+' 750,48" fill="#89c89d33"/><polyline points="'+coords+'" stroke="#f5cf79" stroke-width="1.8" fill="none"/></svg> Tee to pin &nbsp; · &nbsp; '+Math.round(Math.hypot(a.pin.x,a.len)/.9144)+' yd &nbsp; · &nbsp; '+(dy>0?'+':'')+dy+' ft elevation &nbsp; · &nbsp; '+Math.round((hi-lo)*3.281)+' ft vertical range'
  }
 }
 function fill(i=0){page.replaceChildren(...lists[series.value].map((name,j)=>new Option(label(j)+'   '+name,j)));page.value=i;show()}
 const here=()=>holeId(series.value,+page.value+1);
 function saved(k,i){
  const id=here(),e=edit(id),on=active(id),bad=refused(id);$('editRow').hidden=!e;$('editNote').hidden=!bad.length;
  $('editNote').textContent=bad.map(n=>SOURCE[n.source]+' Edit Not Used: '+n.why).join('  ·  ')+(bad.length&&!on?'. Playing The Original':'');
  if(!e)return;$('editTag').textContent=on?'Edited':'Original';$('editInfo').textContent=SOURCE[e.source]+'  ·  '+(e.updated?new Date(e.updated).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):'No Date')+'  ·  The Aerial Shows The Original';
  $('playEdited').setAttribute('aria-pressed',!!on);$('playOriginal').setAttribute('aria-pressed',!on);$('playEdited').disabled=$('playOriginal').disabled=!free();
 }
 for(const [b,v] of [['playEdited',false],['playOriginal',true]])$(b).onclick=()=>{const id=here();if(!!active(id)===!v)return;useOriginal(id,v);commit();changed();show()};
 $('importEdit').onclick=()=>{if(free())$('editFile').click()};
 $('editFile').onchange=async()=>{
  const f=$('editFile').files[0];$('editFile').value='';if(!f)return;const r=await importText(f.size>4e7?'':await f.text());
  if(r.ok){const [k,n]=r.id.split('-');changed();series.value=k;fill(+n-1)}else{$('editNote').hidden=false;$('editNote').textContent='Edit Not Used: '+r.why}
 };
 series.onchange=()=>fill();page.onchange=show;
 for(let [id,v] of [['prev',-1],['next',1]])$(id).onclick=()=>{page.selectedIndex=(page.selectedIndex+v+page.length)%page.length;show()};
 $('book').onclick=$('yardage').onclick=()=>{$('importEdit').disabled=!free();const at=location(),far=courses.find(c=>at>=c.first&&at<c.first+100);series.value=far?far.id:'pines';fill(far?at-far.first:at);atlas.showModal()};
 $('plate').onclick=()=>atlas.classList.toggle('expanded');
 atlas.addEventListener('close',()=>atlas.classList.remove('expanded'));
 $('closeBook').onclick=()=>atlas.close();
 $('playHere').onclick=()=>{atlas.close();const far=courses.find(c=>c.id===series.value);if(far)start(far.first+ +page.value);else if(series.value==='pines')start(+page.value);else classic(here())}
}
