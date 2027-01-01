// The ground: tee, fairway, rough, green, sand and water in one material, lit by the course sun.
import * as T from './three.module.js'
import {TRAPS} from './traps.js'
import {noiseGLSL,skyGLSL,finish} from './look.js'
const f4=n=>n.toFixed(4)
export function turfMaterial(h,look,{shadows,layout,zones}){
 const {x0,x1,d0,d1}=h.box,wide=x1-x0,long=d1-d0,own=zones.zoneMap,edge=h.mesh?.cell??1
 const point=(a,b)=>`vec2(${f4(a)},${f4(b)})`
 const dist=areas=>areas.reduce((out,a)=>`min(${out},(length((q-${point(a.x,a.d)})/${point(a.rx,a.rd)})-1.)*${f4(Math.min(a.rx,a.rd))})`,'1e4')
 // The wavy outlines of traps.js: metres to the edge, negative inside.
 const waves=areas=>areas.reduce((out,a)=>`min(${out},${a.wave?`wavy(q-${point(a.x,a.d)},${point(a.rx,a.rd)},vec3(${a.wave.map(f4)}),vec3(${a.turn.map(f4)}))`:dist([a])})`,'60.')
 return new T.ShaderMaterial({
  lights:true,side:T.DoubleSide,defines:look.quality.solid?{}:{LITE:1},
  uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...look.uniforms,treeShade:{value:shadows},layoutMap:{value:layout},...zones,
   mirrorMap:{value:null},mirrorAt:{value:new T.Matrix4()},mirrorY:{value:-1e4}},
  vertexShader:`
   #include <common>
   #include <shadowmap_pars_vertex>
   varying vec3 pos,slope;attribute vec2 hollow;varying vec2 pit;
   void main(){
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
    pos=position;slope=normal;pit=hollow;
   }`,
  fragmentShader:`
   #include <common>
   #include <packing>
   #include <lights_pars_begin>
   #include <shadowmap_pars_fragment>
   #include <shadowmask_pars_fragment>
   `+noiseGLSL+skyGLSL+`
   varying vec3 pos,slope;varying vec2 pit;
   float wavy(vec2 o,vec2 r,vec3 a,vec3 t){
    vec2 k=o/r;float l=max(length(k),.05);if(l>1.4)return max(3.,(l/1.18-1.)*min(r.x,r.y));
    float g=atan(k.y,k.x),w=1.+a.x*sin(2.*g+t.x)+a.y*sin(3.*g+t.y)+a.z*sin(5.*g+t.z);
    return max(-min(r.x,r.y),(l/w-1.)*l*w/length(k/r+1e-6));
   }
   uniform sampler2D treeShade,layoutMap,zoneMap,waterMap,mirrorMap;
   uniform mat4 mirrorAt;uniform float mirrorY;uniform vec2 gustv;
   // Slope of the noise, for small bumps in the light.
   vec2 bump(vec2 p,float e){return vec2(n(p+vec2(e,0.))-n(p-vec2(e,0.)),n(p+vec2(0.,e))-n(p-vec2(0.,e)));}
   void main(){
    vec2 q=pos.xz*vec2(1.,-1.),uv=(q-${point(x0,d0)})/${point(wide,long)};
    if(distance(q,${point(h.pin.x,h.pin.d)})<.054)discard;
    vec3 eye=cameraPosition-pos;float ds=length(eye);eye/=ds;
    float near=exp(-ds*.07),row=clamp(uv.y*1023.,0.,1022.999);int i=int(floor(row));
    vec2 strip=mix(texelFetch(layoutMap,ivec2(i,0),0).rg,texelFetch(layoutMap,ivec2(i+1,0),0).rg,fract(row));
    ${own?`vec2 cell=(q-${point(x0,d0)}+${f4(edge/2)})/${point(wide+edge,long+edge)};
    vec4 zoneAt=texture2D(zoneMap,cell);
    float fw=zoneAt.r,tee=zoneAt.g,green=zoneAt.b,sand=zoneAt.a,water=texture2D(waterMap,cell).r;`
    :`float fw=max(abs(q.x-strip.x)-strip.y,max(-q.y-5.,q.y-${f4(h.len+2)}));
    float tee=max(abs(q.x),abs(q.y))-5.;
    float green=${dist([h.green])};
    float sand=${waves(h.sand)};if(sand<8.){float a=sand,b=${f4(TRAPS.collar)}-green,m=clamp(.5+.5*(a-b)/${f4(TRAPS.round)},0.,1.);sand=mix(b,a,m)+${f4(TRAPS.round)}*m*(1.-m);}
    float water=${waves(h.water)};`}
    float fineSand=clamp(fwidth(sand),.012,.6);
    float blades=n(q*50.)-.5,fine=n(q*17.)-.5,mott=n(q*1.5)-.5,patches=fbm(q*.11)-.5,broad=fbm(q*.021)-.5;
    
    #ifdef LITE
     float micro=0.;
    #else
     float micro=(n(q*vec2(150.,64.))-.5)*near;
    #endif
    float ragged=mott*.25+blades*.14;
    // Rough first: clumped, darker at the roots, dry in places.
    float clump=n(q*3.1+mott)-.5;
    vec3 alb=vec3(.050,.121,.029)*(1.+.62*clump+1.0*blades*(.35+near)+.55*fine+.6*patches);
    alb=mix(alb,vec3(.150,.142,.056),clamp(.04+1.0*broad+.5*patches,0.,.28));
    float len=1.,sheen=0.;vec2 mow=vec2(0.);
    // First cut between rough and fairway.
    float cut=1.-smoothstep(1.7,2.0,fw+ragged);
    alb=mix(alb,vec3(.074,.142,.026)*(1.+.55*blades+.36*fine),cut);len=mix(len,.45,cut);
    float fair=1.-smoothstep(-.10,.10,fw+ragged*.37);
    float s1=smoothstep(-.10,.10,sin(dot(q,vec2(.265,.34))+.045*strip.x)),s2=smoothstep(-.12,.12,sin(dot(q,vec2(-.34,.265))));
    alb=mix(alb,vec3(.091,.200,.044)*(1.+.46*blades+.28*fine+.34*patches+.5*micro),fair);len=mix(len,.22,fair);
    mow=mix(mow,vec2(.79,-.61)*(s1*2.-1.)*.8+vec2(-.61,-.79)*(s2*2.-1.)*.4,fair);
    float isTee=1.-smoothstep(-.06,.06,tee);
    alb=mix(alb,vec3(.092,.192,.042)*(1.+.42*blades+.26*fine+.2*patches+.5*micro),isTee);len=mix(len,.16,isTee);
    mow=mix(mow,vec2(0.,smoothstep(-.09,.09,sin(q.y*2.7))*2.-1.)*.8,isTee);
    float fringe=1.-smoothstep(.92,1.08,green);
    alb=mix(alb,vec3(.078,.160,.030)*(1.+.4*blades+.2*fine),fringe);len=mix(len,.2,fringe);mow*=1.-fringe;
    // Mown band round every bunker, whatever grass it lies in.
    float band=sand<1.5?(1.-smoothstep(${f4(TRAPS.band-.07)},${f4(TRAPS.band+.07)},sand+ragged*.2))*(1.-.35*fair):0.;
    alb=mix(alb,vec3(.080,.166,.032)*(1.+.34*blades+.18*fine+.12*patches),band);len=mix(len,.18,band);mow*=1.-band;
    float putt=1.-smoothstep(-.05,.05,green);
    alb=mix(alb,vec3(.138,.269,.074)*(1.+.20*blades+.04*fine+.12*patches+.3*micro),putt);len=mix(len,.05,putt);
    mow=mix(mow,vec2(smoothstep(-.12,.12,sin(q.x*2.1))*2.-1.,0.)*.55,putt);
    vec3 N=normalize(slope);if(N.y<0.)N=-N;
    #ifdef LITE
     vec2 tilt=vec2(0.);
    #else
     vec2 tilt=bump(q*3.1,.6)*.55*len*(.3+near)+bump(q*22.,.5)*(.07+.75*len)*near;
    #endif
    float rough=1.,sandy=0.;
    if(sand<.7){
     // A clean, spade-cut lip, then raked sand.
     float wall=smoothstep(.12,.42,length(slope.xz)/max(.2,slope.y));
     float lip=(1.-smoothstep(.0,.05+fineSand,sand+blades*.035))*clamp(.08/fineSand,.25,1.)*(.42+.40*wall);
     alb=mix(alb,vec3(.074,.078,.030)*(1.+.5*blades),lip);
     sandy=1.-smoothstep(-fineSand,fineSand,sand+.045+blades*.03);
     // Rake lines: gently waving furrows that fade out before they get finer than a pixel.
     const vec2 rakeDir=vec2(.829,.559);
     float furrow=dot(q,rakeDir)*42.+16.*n(q*.33)+mott*1.2,seenRake=1.-smoothstep(.7,2.2,fwidth(furrow)),rake=sin(furrow)*seenRake;
     vec3 grainy=vec3(.71,.605,.425)*(1.+.13*blades+.10*fine+.10*mott)*(1.-.10*smoothstep(-.2,1.,rake)*near*1.6);
     // Damp, darker sand just under the lip and dry, pale sand on the floor.
     grainy*=mix(1.,.80+.22*smoothstep(.0,.9,-sand),.35+.65*wall);
     alb=mix(alb,grainy,sandy);len*=1.-sandy;
     tilt=mix(tilt,rakeDir*cos(furrow)*.20*near*seenRake+bump(q*4.,.6)*.35+bump(q*26.,.5)*.35*near,sandy);
     mow*=1.-sandy;
    }
    N=normalize(N+vec3(-tilt.x,0.,tilt.y));
    // Shade: live shadows close by, the drawn tree shade further out.
    float live=1.,share=0.;
    #ifdef USE_SHADOWMAP
     #if NUM_DIR_LIGHT_SHADOWS > 0
      vec3 sc=vDirectionalShadowCoord[0].xyz;vec2 e2=abs(sc.xy-.5);
      share=1.-smoothstep(.43,.49,max(e2.x,e2.y));live=mix(1.,getShadowMask(),share);
     #endif
    #endif
    // The hollow's shade belongs to the sand, not to the turf on its rim.
    float ao=1.,drawn=1.,dip=sand<1.5?mix(.3,1.,sandy):1.;
    if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){vec2 k=texture2D(treeShade,uv).rg;ao=k.r;drawn=k.g;}
    float sun=min(live,mix(drawn,1.,share))*(1.-.92*pit.y*dip);ao*=1.-pit.x*dip;
    #ifndef LITE
     sun*=mix(.74,1.,smoothstep(.36,.62,fbm(q*.006+drift*.6)));
    #endif
    sun=mix(sun,1.,wet*.4);
    float ndl=dot(N,sunDir),lam=max(0.,ndl);
    lam=mix(lam,max(0.,(ndl+.35)/1.35),len*.6);
    vec2 flat2=normalize(eye.xz*vec2(1.,-1.)+1e-4);
    // Mown grass leans: it looks light leaning away from the eye and dark leaning towards it.
    float lean=dot(flat2,mow);
    alb*=1.+(.079*(s1-.5)+.063*(s2-.5))*fair*(1.-putt)*(1.-isTee)*(1.-sandy);
    alb*=1.-.165*lean*(1.-wet*.4)*(.35+.65*(1.-abs(eye.y)));
    vec3 lightUp=mix(groundLight,skyLight,.5+.5*N.y)*mix(.42,1.,ao);
    alb*=1.-wet*(.30-.12*len);
    vec3 col=alb*(sunLight*sun*lam+lightUp);
    // Sun through the blades when looking towards it, and a soft gloss off the leaf tips.
    float to=max(0.,dot(-eye,sunDir));
    col+=alb*sunLight*sun*vec3(1.05,1.,.45)*(.55*len+.12)*pow(to,3.)*(1.-sandy);
    float fres=pow(1.-max(0.,dot(normalize(slope),eye)),5.);
    vec3 H=normalize(eye+sunDir);
    col+=(sunLight*sun*pow(max(0.,dot(N,H)),mix(18.,70.,wet))*(.035+.02*wet)+skyLight*fres*(.035+.035*wet))*(1.-.7*sandy)*(1.+blades);
    // Glinting grains of sand.
    #ifndef LITE
     col+=sandy*sunLight*sun*smoothstep(.93,.99,n(q*121.+floor(cameraPosition.xz*7.)))*.5*near*(1.-wet);
    #endif
    if(water<1.2){
     // Wet bank, then water.
     float shore=1.-smoothstep(-.05,.75,water+ragged*1.2);
     col=mix(col,vec3(.060,.052,.030)*(1.+.7*fine+.8*blades)*(sunLight*sun*max(.2,ndl)+lightUp),shore*.88);
     float in_=1.-smoothstep(-.05,.05,water+ragged*.35);
     if(in_>0.){
      float g=length(gustv),calm=1./(1.+ds*.03);
      vec2 w1=q*.55+clock*vec2(.21,-.16),w2=q*1.9+clock*vec2(-.33,.42),w3=q*6.1+clock*vec2(.9,.7);
      vec2 r=bump(w1,1.)*.9+bump(w2,1.)*.55;
      #ifndef LITE
       r+=bump(w3,1.)*.30*calm;
      #endif
      r*=(.020+.0085*g)*(.25+.75*calm)*smoothstep(0.,2.5,-water+.5);
      ${look.quality.rain>0?`if(wet>.5){vec2 cellp=q*2.6,id=floor(cellp);vec2 fp=fract(cellp)-.5;float ph=fract(clock*1.4+n(id*3.7+7.)),rr=length(fp);
       r+=normalize(fp+1e-4)*sin((rr-ph*.5)*46.)*exp(-abs(rr-ph*.5)*22.)*(1.-ph)*.22*near;}`:''}
      vec3 W=normalize(vec3(r.x,1.,-r.y));
      vec3 R=reflect(-eye,W);R.y=abs(R.y);
      float F=.02+.98*pow(1.-max(0.,dot(W,eye)),5.);
      // The bed slopes away from the bank. What is seen is the bed where the bent line of sight meets it, dimmed by the water in between.
      float shelf=-water,bed=2.6*(1.-exp(-max(0.,shelf)*.22));
      float way=bed*(1.+1./max(.35,eye.y+.3)*.7);vec3 floor_=vec3(.05,.06,.03);
      // Past nine metres from the bank the bed is too deep to see.
      if(shelf<9.){
      vec2 look2=-eye.xz*vec2(1.,-1.)/max(.35,eye.y+.35)*.6;
      vec2 under=q+look2*bed+r*3.*bed;
      float mud=n(under*1.1)-.5,stones=smoothstep(.62,.80,n(under*4.3));
      floor_=mix(vec3(.21,.165,.088),vec3(.075,.092,.040),smoothstep(.1,1.3,bed+mud*.8))*(1.+.7*mud+.35*(n(under*9.)-.5));
      floor_=mix(floor_,vec3(.25,.23,.18)*(.6+.8*n(under*2.7)),stones*(1.-smoothstep(.3,1.1,bed))*.6);
      #ifndef LITE
       // Light focused by the ripples runs over the shallow bed.
       float net=1.-abs(n(under*1.7+clock*vec2(.35,.2))+n(under*2.3-clock*vec2(.25,.3))-1.)*2.;
       floor_*=1.+1.1*pow(max(0.,net),6.)*sun*(1.-wet)*exp(-bed*.9)*(.3+.7*calm);
      #endif
       floor_=mix(floor_,vec3(.05,.06,.03),smoothstep(5.,9.,shelf));
      }
      vec3 through=exp(-way*vec3(1.35,.62,.72)),lit=sunLight*sun*sunDir.y*.8+skyLight;
      vec3 deep=(floor_*through+vec3(.012,.080,.092)*(1.-through))*lit*1.25;
      vec3 above=skyColor(normalize(R));
      // Without a live reflection, a dark band of trees stands along the far bank.
      float bank=1.-smoothstep(.03,.12,R.y+.05*(n(R.xz*60.)-.5));
      vec3 band=horizon*.30*vec3(.55,.8,.5);
      vec3 refl=mix(above,band,bank*.8);
      if(abs(pos.y-mirrorY)<.7){vec4 m=mirrorAt*vec4(pos,1.);vec2 mu=m.xy/m.w+r*vec2(.55,1.1);refl=texture2D(mirrorMap,clamp(mu,.002,.998)).rgb;}
      vec3 lake=mix(deep,refl,min(.98,.04+.045*smoothstep(0.,4.,shelf)+F));
      lake+=sunLight*sun*.07*pow(max(0.,dot(R,sunDir)),14.)*smoothstep(.46,.90,n(w3));
      lake+=sunLight*sun*(pow(max(0.,dot(R,sunDir)),900.)*9.+pow(max(0.,dot(R,sunDir)),90.)*.35);
      // Thin wet edge where the water laps the bank.
      lake=mix(lake,lake*.8+vec3(.036,.040,.030)*skyLight,1.-smoothstep(0.,.28,-water+.10*sin(clock*1.3+q.x*1.7+q.y*1.1)));
      col=mix(col,lake,in_);
     }
    }
    // Ground outside the course is under trees.
    float out_=max(max(-uv.x,uv.x-1.)*${f4(wide)},max(-uv.y,uv.y-1.)*${f4(long)});
    col*=1.-.42*smoothstep(0.,60.,out_)*${h.flat?'.4':'1.'};
    col=haze(col,pos);
    gl_FragColor=vec4(max(col,0.),1.);`+finish
 })
}
