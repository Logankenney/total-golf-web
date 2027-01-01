// Bunkers and ponds with real depth. Runs once per hole, when its ground is first needed.
// The heights it returns are the ground: the ball, the lie, the picture and the caddie all use the same ones.
// Sand and water are distance grids in metres, negative inside. Nothing here moves an outline, a green or a tee.
const {min,max,abs,hypot,exp,sqrt,sin,cos,atan2,floor,PI}=Math
const clamp=(n,a=0,b=1)=>min(b,max(a,n)),smooth=n=>{n=clamp(n);return n*n*(3-2*n)}
// Rounded min and max, so a face runs into the floor without a crease.
const softMin=(a,b,k)=>{const h=clamp(.5+.5*(b-a)/k);return b+(a-b)*h-k*h*(1-h)},softMax=(a,b,k)=>-softMin(-a,-b,k)
export const TRAPS={
 depth:[.35,.2,.5,1.35], // bunker floor below the turf: base + share of its half width, least, most (m)
 near:1.12,far:.82,      // greenside bunkers are deeper, fairway bunkers shallower
 face:[.32,.68],         // rise per metre of the sand face: on the tee side, on the side towards the pin
 lip:[.03,.11],          // cut edge of turf above the sand, same two sides (m)
 mound:.2,               // turf raised round the far lip (m)
 waste:900,              // sand larger than this (m²) is a waste area: shallow, with long slopes
 bank:[.24,.5],          // rise per metre of a pond bank, from its gentlest to its steepest stretch
 below:.85,drop:[.06,.5], // water is lowered until the turf 2 m away stands this far above it, within these limits (m)
 collar:1.25,            // mown turf kept between a green and the sand (m)
 round:1.6,              // how round the corner is where the sand turns along that collar (m)
 band:.9,                // mown turf round every bunker (m)
}
// Sand stops short of the green, with a rounded corner where the two meet. The same formula is in turf.js.
export const collar=(sand,green)=>softMax(sand,TRAPS.collar-green,TRAPS.round)
// Smooth noise from 0 to 1 that depends on the place only.
const spot=(i,j,s)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(s,1274126177)|0;h=Math.imul(h^h>>>13,1103515245);return((h^h>>>16)>>>0)/4294967296}
function noise(x,y,s){const i=floor(x),j=floor(y),u=smooth(x-i),v=smooth(y-j);return (spot(i,j,s)*(1-u)+spot(i+1,j,s)*u)*(1-v)+(spot(i,j+1,s)*(1-u)+spot(i+1,j+1,s)*u)*v}

// ---------- drawn outlines (The Pines) ----------
// An ellipse with a wavy edge. The same formula is in turf.js, so the picture and the lie agree.
export const wavy=(q,seed,size)=>Object.assign(q,{wave:[.5,.32,.24].map(k=>k*size),turn:[0,1,2].map(k=>+(2*PI*spot(seed,k,77)).toFixed(3))})
export function edge(q,x,d){
 const a=(x-q.x)/q.rx,b=(d-q.d)/q.rd,r=hypot(a,b);if(r<.05)return -min(q.rx,q.rd)
 const t=atan2(b,a),w=q.wave?1+q.wave[0]*sin(2*t+q.turn[0])+q.wave[1]*sin(3*t+q.turn[1])+q.wave[2]*sin(5*t+q.turn[2]):1
 return max(-min(q.rx,q.rd),(r/w-1)*r*w/hypot(a/q.rx,b/q.rd))
}

// Separate stretches of a grid where the value is below zero.
function stretches(a,w){
 const seen=new Uint8Array(a.length),out=[]
 for(let s=0;s<a.length;s++){
  if(seen[s]||!(a[s]<0))continue;const list=[s];seen[s]=1
  for(let i=0;i<list.length;i++){const k=list[i],x=k%w;for(const j of [x<w-1?k+1:-1,x?k-1:-1,k+w,k-w])if(j>=0&&j<a.length&&!seen[j]&&a[j]<0){seen[j]=1;list.push(j)}}
  out.push(list)
 }
 return out
}
const middle=a=>a.length?a.sort((p,q)=>p-q)[a.length>>1]:NaN

// Distance to the nearest of some drawn outlines, over a whole grid. Only the ground within `reach` metres of one is worked out.
export function distances(list,{w,n,cell},x0,d0,reach){
 const out=new Float32Array(w*n).fill(60)
 for(const q of list){
  const X=q.rx*1.15+reach,D=q.rd*1.15+reach,a=max(0,floor((q.x-X-x0)/cell)),b=min(w-1,Math.ceil((q.x+X-x0)/cell)),c=max(0,floor((q.d-D-d0)/cell)),f=min(n-1,Math.ceil((q.d+D-d0)/cell))
  for(let y=c;y<=f;y++)for(let x=a;x<=b;x++){const k=y*w+x;out[k]=min(out[k],edge(q,x0+x*cell,d0+y*cell))}
 }
 return out
}

// g: {e heights, w, n, cell, x0, d0, sand, water, green, tee, pin}; own: {depth, slope} from the course register.
export function sculpt(g,own={}){
 const {w,n,cell,x0,d0,water,green,tee,pin}=g,e=Float32Array.from(g.e),N=w*n
 // Sand that reaches a pond is dug only to 0.8 m from the water, and runs down to it from there.
 const sand=g.sand.map((s,k)=>max(s,.8-water[k]))
 // Greens and tees keep their surface; the ground beside them eases in over two metres.
 const free=k=>smooth((min(green[k],tee[k])-.3)/2.2)
 const around=(list,reach,visit)=>{ // cells outside a stretch, ring by ring, each with the cell it was reached from
  const from=new Map();let ring=list
  for(const k of list)from.set(k,k)
  for(let r=0;r<reach/cell&&ring.length;r++){const next=[];for(const k of ring){const x=k%w;for(const j of [x<w-1?k+1:-1,x?k-1:-1,k+w,k-w])if(j>=0&&j<N&&!from.has(j)){from.set(j,from.get(k));next.push(j)}}ring=next}
  for(const [k,s] of from)if(k!==s)visit(k,s)
 }
 // ---------- water ----------
 for(const pool of stretches(water,w)){
  if(pool.length*cell*cell<4)continue
  const bank=[];around(pool,3.5,(k,s)=>{if(water[k]>1.4&&water[k]<2.6&&sand[k]>0)bank.push(e[k]-e[s])})
  const drop=clamp(TRAPS.below-(middle(bank)||0),...TRAPS.drop)
  for(const k of pool)e[k]-=drop
  // A pond under a hillside needs a longer cut, or the bank would end in a cliff.
  let reach=9;around(pool,9,(k,s)=>{if(water[k]>7&&e[k]-e[s]>3.5)reach=22})
  around(pool,reach,(k,s)=>{
   const t=max(0,water[k]);if(t>reach)return
   const x=k%w*cell,y=floor(k/w)*cell,m=TRAPS.bank[0]+(TRAPS.bank[1]-TRAPS.bank[0])*smooth(noise(x/13,y/13,3)*1.6-.3)
   // A soft toe at the water line, then the slope, rounded over at the top.
   const line=e[s]+.05+m*(t-.45*(1-exp(-t/.45)))+.04*t*t,cut=softMin(e[k],line,.3),up=max(cut,e[s]+.04+.05*min(t,2))
   e[k]+=(up-e[k])*free(k)*(1-smooth((t-reach*.75)/(reach*.25)))
  })
 }
 // ---------- sand ----------
 // Neighbours in the same row. A bunker cut by the side of the grid must not read the ground on the other side.
 const left=k=>k%w?k-1:k,right=k=>k%w<w-1?k+1:k
 const turf=Float32Array.from(e) // the ground before the sand is dug
 const rolled=new Set(),dug=[]
 for(const pit of stretches(sand,w)){
  if(pit.length<4)continue
  let half=0,mx=0,my=0;for(const k of pit){half=max(half,-sand[k]);mx+=k%w;my+=floor(k/w)}
  if(half<.5)continue
  mx=x0+mx/pit.length*cell;my=d0+my/pit.length*cell
  const waste=pit.length*cell*cell>TRAPS.waste,fromPin=hypot(pin.x-mx,pin.d-my),inPit=new Set(pit)
  // A big stretch of sand that runs down to the water is a beach. It keeps its surveyed shape.
  if(waste&&pit.some(k=>water[k]<3))continue
  for(const k of pit)rolled.add(k);around(pit,1.5,k=>rolled.add(k))
  // The turf that would lie over the bunker: its rim, carried smoothly across.
  let sum=0,count=0;for(const k of pit)for(const j of [right(k),left(k),k+w,k-w])if(j>=0&&j<N&&!inPit.has(j)){sum+=turf[j];count++}
  const rim=sum/count,over=new Map();for(const k of pit)over.set(k,rim)
  const at=j=>over.get(j)??turf[j]
  for(let r=0;r<(waste?30:70);r++){let most=0;for(const k of pit){const v=over.get(k),q=((at(right(k))??v)+(at(left(k))??v)+(at(k+w)??v)+(at(k-w)??v))/4-v;over.set(k,v+q*1.7);most=max(most,abs(q))}if(most<.0008)break}
  const [a,b,lo,hi]=TRAPS.depth,depth=min(own.depth??(waste?.55:clamp(a+b*half,lo,hi)*(fromPin<45?TRAPS.near:TRAPS.far)),half*.55+.12)
  const steep=(own.slope??TRAPS.face[1])/TRAPS.face[1]*(waste?.5:1)
  const toPin=k=>{ // 0 on the side towards the tee, 1 on the side towards the pin
   const x=k%w,y=floor(k/w),gx=sand[y*w+min(w-1,x+1)]-sand[y*w+max(0,x-1)],gd=sand[min(n-1,y+1)*w+x]-sand[max(0,y-1)*w+x],L=hypot(gx,gd)*(fromPin||1)||1
   return clamp(.5+.5*(gx*(pin.x-mx)+gd*(pin.d-my))/L)
  }
  for(const k of pit){
   const t=-sand[k],side=toPin(k),x=k%w*cell,y=floor(k/w)*cell,v=noise(x/3.1,y/3.1,9),top=over.get(k)
   const face=(TRAPS.face[0]+(TRAPS.face[1]-TRAPS.face[0])*side)*steep*(.82+.36*v),lip=TRAPS.lip[0]+(TRAPS.lip[1]-TRAPS.lip[0])*side
   // Floors are flatter than the hillside, so the uphill face is the taller one.
   const base=min(top+.6*(rim-top)-depth,top-.4*depth)+.07*(noise(x/2.3,y/2.3,5)-.5)
   let z=softMax(base,top-lip*smooth(t/.9+.1)-face*t,.28*min(1,depth))
   if(water[k]<6)z=max(z,min(turf[k],lowest(k)+.12-.25*max(0,water[k]-2))) // not below the pond next to it
   // A bunker that the survey already shows deeper stays that deep.
   e[k]=min(z,softMin(turf[k],z,.1),top)
  }
  dug.push(pit)
  if(!waste)around(pit,3.6,k=>{
   const t=max(0,sand[k]);if(water[k]<1.5)return
   e[k]+=TRAPS.mound*min(1,depth)*toPin(k)*t/.8*exp(1-t/.8)*free(k)
  })
 }
 // Rolled edges: the turf rounds over into the sand, so the lip is a clean line and not the steps of the grid.
 for(let r=0;r<2;r++){
  const was=Float32Array.from(e)
  for(let y=1;y<n-1;y++)for(let x=1;x<w-1;x++){
   const k=y*w+x;if(!rolled.has(k)||abs(sand[k])>.95||water[k]<1.2)continue
   const v=(4*was[k]+2*(was[k+1]+was[k-1]+was[k+w]+was[k-w])+was[k+w+1]+was[k+w-1]+was[k-w+1]+was[k-w-1])/16
   e[k]+=(v-was[k])*smooth((.95-abs(sand[k]))/.4)*free(k)
  }
 }
 // No wall of sand: where the survey drops sharply, the sand below is heaped up to a face of about 45 degrees.
 for(const pit of dug)for(let r=0;r<12;r++){let moved=0;const list=r%2?pit.slice().reverse():pit;for(const k of list)for(const j of [right(k),left(k),k+w,k-w]){const z=(e[j]??-1e9)-.95*cell;if(z>e[k]+.002){e[k]=z;moved++}}if(!moved)break}
 function lowest(k){let v=1e9;const r=Math.ceil(7/cell),x=k%w,y=floor(k/w);for(let j=max(0,y-r);j<=min(n-1,y+r);j+=2)for(let i=max(0,x-r);i<=min(w-1,x+r);i+=2)if(water[j*w+i]<0)v=min(v,e[j*w+i]);return v===1e9?-1e9:v}
 return e
}

// Half-metre heights from one-metre ones: a smooth curve through the same points.
export function finer(e,w,n){
 const W=w*2-1,M=n*2-1,out=new Float32Array(W*M),mid=(a,b,c,d)=>(9*(b+c)-a-d)/16
 for(let y=0;y<n;y++)for(let x=0;x<w;x++){const k=y*w+x,o=2*y*W+2*x;out[o]=e[k];if(x<w-1)out[o+1]=mid(e[k-(x>0)],e[k],e[k+1],e[k+1+(x<w-2)])}
 for(let y=0;y<n-1;y++)for(let x=0;x<W;x++){const o=(2*y+1)*W+x,s=2*W;out[o]=mid(out[y>0?o-W-s:o-W],out[o-W],out[o+W],out[y<n-2?o+W+s:o+W])}
 return {e:out,w:W,n:M,cell:.5}
}

// Darkness in the hollows for the picture, two values a grid point: sky hidden by the walls, sun hidden by the lip.
export function hollows(h,sun){
 const {e,w,n}=h.mesh,cell=h.mesh.cell??1,{sand,water}=h.fields??h.depths??{},out=new Float32Array(w*n*2);if(!sand)return out
 const flat=hypot(sun.x,sun.z)||1,sx=sun.x/flat,sd=-sun.z/flat,rise=sun.y/flat,near=[[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]]
 const at=(x,y)=>{x=clamp(x,0,w-1.001);y=clamp(y,0,n-1.001);const i=floor(x),j=floor(y),u=x-i,v=y-j,k=j*w+i;return (e[k]*(1-u)+e[k+1]*u)*(1-v)+(e[k+w]*(1-u)+e[k+w+1]*u)*v}
 for(let k=0;k<w*n;k++){
  if(sand[k]>1.5&&water[k]>5||water[k]<-8)continue
  const x=k%w,y=floor(k/w),z=e[k];let sky=0,dark=0
  for(const [i,j] of near){let up=0;for(const r of [.7,1.6,3.2])up=max(up,(at(x+i*r/cell,y+j*r/cell)-z)/r);sky+=up/sqrt(1+up*up)/8}
  for(let r=.35;r<9;r*=1.3)dark=max(dark,smooth((at(x+sx*r/cell,y+sd*r/cell)-z-r*rise)/(.05+.05*r)))
  out[2*k]=clamp(sky*1.5);out[2*k+1]=dark
 }
 return out
}
