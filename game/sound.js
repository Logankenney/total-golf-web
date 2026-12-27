// Every sound is made here from tones and filtered noise; there are no sound files. Gamepad rumble lives here too.
export const sound={on:true}
let audio;
export function tone(hz,len=.1,vol=.1,ratio=.6){
 if(!sound.on||!window.AudioContext)return;
 audio??=new AudioContext();audio.resume();const osc=audio.createOscillator(),g=audio.createGain(),now=audio.currentTime;
 osc.connect(g);g.connect(audio.destination);osc.frequency.value=hz;osc.frequency.exponentialRampToValueAtTime(hz*ratio,now+len);
 g.gain.setValueAtTime(vol,now);g.gain.exponentialRampToValueAtTime(.0001,now+len);
 osc.start();osc.stop(now+len);
}
// A short burst of filtered noise: the click of a strike, turf or sand.
export function thud(len=.08,vol=.2,hz=2400){
 if(!sound.on||!window.AudioContext)return;audio??=new AudioContext();
 const n=Math.ceil(audio.sampleRate*len),buf=audio.createBuffer(1,n,audio.sampleRate),d=buf.getChannelData(0);for(let i=0;i<n;i++)d[i]=(2*Math.random()-1)*(1-i/n)**3;
 const src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();f.type='bandpass';f.frequency.value=hz;f.Q.value=.8;g.gain.value=vol;src.buffer=buf;src.connect(f);f.connect(g);g.connect(audio.destination);src.start();
}
export function rumble(ms,strong,weak=strong){navigator.getGamepads?.()[0]?.vibrationActuator?.playEffect?.('dual-rumble',{duration:ms,strongMagnitude:strong,weakMagnitude:weak}).catch(()=>{})}
export const ready=()=>!!audio;
