// The small hole map: fairway, hazards, trees, the aim line and the last shot.
const {min}=Math;
let zoneArt,cachedHole,backdrop;
function zonePicture(h){
 if(zoneArt?.of===h.fields)return zoneArt.c;
 const {w,n}=h.mesh,c=document.createElement('canvas'),ctx=c.getContext('2d'),img=new ImageData(w,n),f=h.fields;c.width=w;c.height=n;
 for(let y=0;y<n;y++)for(let x=0;x<w;x++){const k=y*w+x,rgb=f.water[k]<0?[80,149,172]:f.sand[k]<0?[240,217,170]:f.green[k]<0?[180,213,140]:f.tee[k]<0||f.fair[k]<0?[135,185,106]:[46,84,58];img.data.set([...rgb,255],((n-1-y)*w+x)*4)}
 ctx.putImageData(img,0,0);zoneArt={of:f,c};return c
}
// ball: where the next shot starts. pos: where the ball is drawn. aim: the planned shot {path, land, spot} while aiming.
export function drawHoleMap(canvas,{h,goal,ball:b,pos,aim,path:trail,trailCount,forecast,tint,mate}){
 let ctx=canvas.getContext('2d');const target=ctx,f=h.fields,z=440/h.len,w=h.i===19?7:f?min(1.46,300/(h.box.x1-h.box.x0)):1.46,mid=f?(h.box.x0+h.box.x1)/2:0;
 const X=x=>160+(x-mid)*w,Y=d=>484-d*z;
 ctx.clearRect(0,0,320,520);
 function dot(q,color,rx,ry=rx){ctx.beginPath();ctx.ellipse(X(q.x),Y(q.d),rx,ry,0,0,7);ctx.fillStyle=color;ctx.fill()}
 function path(pts,color,width,dashed=false,count=pts.length){ctx.beginPath();ctx.setLineDash(dashed?[9,8]:[]);const step=Math.max(1,Math.ceil(count/250));for(let i=0;i<count;i+=step)ctx.lineTo(X(pts[i].x),Y(pts[i].d));if(count)ctx.lineTo(X(pts[count-1].x),Y(pts[count-1].d));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 if(cachedHole!==h){
 backdrop=document.createElement('canvas');backdrop.width=320;backdrop.height=520
 ctx=backdrop.getContext('2d')
 const pts=Array.from({length:101},(_,n)=>{const d=h.len*n/100;return {d,x:h.center(d)}});
 if(f)ctx.drawImage(zonePicture(h),X(h.box.x0),Y(h.box.d1),(h.box.x1-h.box.x0)*w,(h.box.d1-h.box.d0)*z);else{path(pts,'#376142',79);path(pts,'#87b96a',52)}
 for(let q of h.trees)dot(q,'#4a7755',3);
 // The same wavy outlines as the ground (traps.js).
 const blob=(q,color)=>{const {wave:a=[0,0,0],turn:t=[0,0,0]}=q;ctx.beginPath();for(let k=0;k<64;k++){const g=k/64*2*Math.PI,r=1+a[0]*Math.sin(2*g+t[0])+a[1]*Math.sin(3*g+t[1])+a[2]*Math.sin(5*g+t[2]);ctx.lineTo(X(q.x+q.rx*r*Math.cos(g)),Y(q.d+q.rd*r*Math.sin(g)))}ctx.fillStyle=color;ctx.fill()};
 for(let q of h.water)blob(q,'#5095ac');
 for(let q of h.sand)blob(q,'#f0d9aa');
 if(!f)dot(h.pin,'#b4d58c',23,20)
 cachedHole=h
 }
 ctx=target;ctx.drawImage(backdrop,0,0)
 if(goal){for(const [r,color] of [[20,'#154463'],[12,'#09b4ad'],[7,'#fbf3cf'],[3,'#ffb439']])dot(goal,color,r*w*.9144,r*z*.9144)}else dot(h.pin,'#ec4b39',7);
 if(aim&&!forecast){path([b,...aim.path.slice(0,aim.land+1)],'#ffe9a4',3,true);dot(aim.spot,'#ffd469',6)}
 if(trail)path(trail,'#f1b247',3,false,trailCount)
 if(forecast){
   const dest=forecast.path.at(-1),carry=forecast.path.find(p=>p.t>=forecast.flightTime)||dest
   path(forecast.path,'#042a2b',8);path(forecast.path,'#75ffee',4)
   dot(carry,'#102921',7);dot(carry,'#fffce0',4)
   dot(dest,'#092522',11);dot(dest,forecast.penalty?'#ff745c':'#76ffe6',8);dot(dest,'#092522',4)
 }
 if(mate){dot(mate.ball,'#102921',10);dot(mate.ball,mate.color,7)}
 dot(pos,'#102921',11);dot(pos,tint||'white',8)
}
