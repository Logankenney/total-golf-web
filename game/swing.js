// The two-press swing. Press 1 starts the gauge, press 2 sets power and spin, then the ball is struck by itself.
// Pure logic on real time in milliseconds: no drawing, no frame counting, no third press.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const TUNE={
 fill:1600,        // ms from empty to full at normal speed (measured from the reference clip)
 speed:{slow:1.45,normal:1,fast:.75},
 debounce:90,      // ms in which a second press is taken as key bounce
 double:250,       // ms for a double press
 pause:400,        // ms between setting power and the strike pulse
 pulse:.95,        // strike pulse time as a share of the fill time to the set power
 shape:650,        // ms of holding a direction for full shape
 snap:{relaxed:.03,standard:.012,tour:0}, // help onto the target mark, as a share of the gauge
 clean:{tee:.9,fairway:.86,rough:.7,sand:.58,green:1}, // share of the gauge with no stray
 amp:{tee:.4,fairway:.5,rough:.85,sand:1,green:.15},   // stray at the very top; 1 is a fully missed strike
 power:1.6,        // how the stray grows through the risk zone
 difficulty:{relaxed:{clean:.05,amp:.65},standard:{clean:0,amp:1},tour:{clean:-.06,amp:1.35}}
}
export const KINDS=['standard','top','back','super']
// Where the risk zone starts and how far a shot can stray at the top. span: gauge top as a share of the full club.
export function risk({club=0,lie='tee',difficulty='standard',span=1,feet=0}={}){
 const d=TUNE.difficulty[difficulty]??TUNE.difficulty.standard
 if(club===13){ // no risk zone on short putts
  const clean=feet>40?40/feet:1;return {clean,amp:clean<1?TUNE.amp.green*d.amp:0}
 }
 const l=TUNE.clean[lie]?lie==='green'?'fairway':lie:'rough'
 const long=l==='tee'?0:club<4?-.08:club>=9?.05:0
 return {clean:clamp(TUNE.clean[l]+long+d.clean,.2,.97),amp:TUNE.amp[l]*d.amp*(club>=9?.8:1)*Math.sqrt(span)}
}
export const stray=(r,g)=>g<=r.clean||r.amp<=0?0:Math.min(1,r.amp*((Math.min(1,g)-r.clean)/(1-r.clean))**TUNE.power)
// The strike error for this swing, from -1 (closed face, left) to 1 (open face, right). Zero below the risk zone.
export const strikeError=(r,g,random=Math.random)=>stray(r,g)*(2*random()-1)
// Highest gauge setting whose stray stays small. The caddie plans up to here.
export const safe=(r,limit=.15)=>r.amp<=limit?1:r.clean+(1-r.clean)*(limit/r.amp)**(1/TUNE.power)

export class Swing{
 constructor(){this.cancel()}
 cancel(){this.stage='ready';this.g=0;this.kind='standard';this.shape=0;this.height=0;this.ix=0;this.iy=0;this.hold=false}
 // shape and height: the shot chosen before the swing. Holding a direction during the pulse adds to it.
 start(now,{club=0,target=0,speed='normal',difficulty='standard',hold=false,shape=0,height=0}={}){
  this.cancel();this.stage='fill';this.started=now;this.club=club;this.putt=club===13;this.target=target;this.hold=hold
  if(!this.putt){this.shape=clamp(shape,-1,1);this.height=clamp(height,-1,1)}
  this.up=TUNE.fill*(TUNE.speed[speed]??1);this.snap=TUNE.snap[difficulty]??0
 }
 // g is the marker, falling is true once it has topped out, pulse runs up the bar before the strike.
 read(now){
  const ms=Math.max(0,now-this.started)
  if(this.stage==='fill'){const u=ms/this.up;return {g:u<=1?u:clamp(2-u),falling:u>1,expired:u>=2}}
  if(this.stage==='drive'){const t=now-this.setAt;return {g:this.g,pulse:clamp((t-this.wait)/(this.strikeAt-this.setAt-this.wait))*this.g,t,left:Math.max(0,this.strikeAt-now),spinOpen:t<=TUNE.double,due:now>=this.strikeAt}}
  return {g:0}
 }
 // which: main (standard, again for topspin) or alt (backspin, again for super backspin)
 press(now,which='main'){
  if(this.stage==='fill'){
   const q=this.read(now)
   if(q.expired){this.cancel();return 'cancel'}
   if(now-this.started<TUNE.debounce)return 'wait'
   this.set(now,q.g,which==='alt'?'back':'standard');return 'set'
  }
  if(this.stage==='drive'&&now-this.pressed<=TUNE.double&&now-this.pressed>=30&&this.presses<2){
   this.presses++;this.kind=which==='alt'?this.kind==='back'?'super':'back':this.kind==='standard'?'top':this.kind;return 'spin'
  }
  return 'wait'
 }
 // Hold-to-charge: letting go sets power. A tap during the pause then picks the spin.
 release(now){
  if(!this.hold||this.stage!=='fill')return 'wait'
  if(now-this.started<TUNE.debounce){this.cancel();return 'cancel'}
  const out=this.press(now);if(out==='set')this.presses=0;return out
 }
 set(now,g,kind){
  if(Math.abs(g-this.target)<=this.snap)g=this.target
  this.g=clamp(g,.005,1);this.kind=kind;this.stage='drive';this.setAt=this.pressed=this.last=now;this.presses=1
  this.wait=this.putt?TUNE.double+20:TUNE.pause
  this.strikeAt=now+this.wait+clamp(this.up*this.g*TUNE.pulse*(this.putt?.5:1),260,1600)
 }
 // Held direction: x -1 left to 1 right, y -1 low to 1 high. Counted in real time, so slow frames change nothing.
 steer(now,x,y){this.settle(now);this.ix=clamp(x,-1,1);this.iy=clamp(y,-1,1)}
 nudge(dx,dy){if(this.stage==='drive'&&!this.putt){this.shape=clamp(this.shape+dx,-1,1);this.height=clamp(this.height+dy,-1,1)}}
 settle(now){
  if(this.stage!=='drive')return
  const end=Math.min(now,this.strikeAt),dt=Math.max(0,end-this.last)/TUNE.shape;this.last=Math.max(this.last,end)
  this.nudge(this.ix*dt,this.iy*dt)
 }
 // The finished swing once its time has come, otherwise null.
 finish(now){
  if(this.stage!=='drive'||now<this.strikeAt)return null
  this.settle(now);const out={g:this.g,kind:this.putt?'standard':this.kind,shape:this.shape,height:this.height,at:this.strikeAt}
  this.cancel();return out
 }
}
// Words for what happened, taken from the shot itself. hand: 1 right-handed, -1 left-handed.
// A shot curving left is a draw for a right-hander and a fade for a left-hander.
export const shapeName=(shape,hand=1)=>Math.abs(shape)<=.2?'':shape*hand>0?'Fade':'Draw'
export function strikeWord({club,timing,stray,hand=1}){
 if(club===13)return ''
 if(Math.abs(timing)>=.16)return (timing*hand>0?'Pushed ':'Pulled ')+(timing>0?'Right':'Left')
 return stray>.1?'Got Away With It':'Nice Shot'
}
export function resultWord(r,{club,end,left,toPin}){
 const run=r.total-r.carry
 if(r.holed)return club===13?'In The Hole':'Holed Out'
 if(r.pinHits)return 'Hit The Flagstick'
 if(r.penalty)return end==='water'?'In The Water':'Out Of Bounds'
 if(club===13)return r.lips?'Lipped Out':left<.6?'Tap-In Left':r.total<toPin?'Came Up Short':'Ran Past'
 if(r.hits)return 'Caught A Tree'
 if(end==='green')return run<-.3?'Spun Back':r.carry>35&&run<1.5?'Checked Up':'On The Green'
 return end==='sand'?'In The Sand':end==='rough'?'In The Rough':run>18?'Big Run':end==='fairway'?'On The Fairway':''
}
