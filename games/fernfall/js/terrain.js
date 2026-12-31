// The gorge: height function (also used for walking), visible mesh, rocks.
import * as THREE from 'three';
import {eastH,LOG,VC,RAV,RT2,RT3,ST_,MK} from './route.js';
import {R,noise,fbm,clamp,lerp,smooth,seed} from './util.js';
export const TOP=30, HL=22, TW=8;
export const cx=z=>z>15?.0045*(z-15)**2:0;
export const W=z=>12+9*Math.exp(-(((z+47)/20)**2))+2.2*(noise(z*.12,3)-.5)*smooth(4,14,Math.abs(z));
// Trail down the east wall: [z, offset from the water's edge, height]
const T=[[2,14,30],[9,8.4,29.6],[20,6.7,25],[32,6.5,20.2],[43,6.2,16.4],[49.5,4.2,14.4],[45,1.6,12.6],[32,1.3,8.6],[18,.9,5.2],[4,.5,2.8],[-10,0,1.8],[-25,-.7,1.3],[-40,-1.4,1.1],[-55,-2,.9]];
const curve=new THREE.CatmullRomCurve3(T.map(([z,d,y])=>new THREE.Vector3(cx(z)+W(z)+d,y,z)),false,'centripetal');
export const trail=curve.getSpacedPoints(240);
const tr={r:99,y:0};
export function toTrail(x,z){ tr.r=1e9; if(x<4){tr.r=99;return tr}
  let bi=0; for(let i=0;i<trail.length;i++){ const p=trail[i],d=(p.x-x)**2+(p.z-z)**2; if(d<tr.r){tr.r=d;bi=i} }
  const a=trail[Math.max(0,bi-1)],b=trail[Math.min(240,bi+1)],ex=b.x-a.x,ez=b.z-a.z,t=clamp(((x-a.x)*ex+(z-a.z)*ez)/(ex*ex+ez*ez)); tr.y=lerp(a.y,b.y,t); tr.r=Math.sqrt(tr.r); return tr; }
export const wallD=(x,z)=>Math.abs(x-cx(z))-W(z);
export function H(x,z){ return x>30?eastH(x,z,x>105?31:H0(x,z)):H0(x,z); }
function H0(x,z){
  let d=wallD(x,z); const q=smooth(3,10,Math.abs(z)); d+=(fbm(x*.16+40,z*.16,3)-.5)*4.4*q;
  let h;
  if(d<0) h=1.35*smooth(-4.5,0,d)-2.9*smooth(-2.4,-9,d)+(fbm(x*.5,z*.5,2)-.5)*.5;
  else if(d<TW){ const t=d/TW; h=1.35+(TOP-1.35)*(t+.045*Math.sin(t*18.85)); }
  else h=TOP+smooth(8,46,d-TW)*15*q+(fbm(x*.09,z*.09,3)-.45)*3.2*smooth(2,12,d-TW)*q;
  // the waterfall wall: two steps with a ledge between them
  const s=-z-70+(noise(x*.35,8)-.5)*2.6+(noise(x*.9,3)-.5)*.9, ly=(noise(x*.42,51)-.5)*2.6; if(s>0){
    let n=s<1.8?-2.9+(21+ly)*(s/1.8):s<7?18.1+ly*(1-smooth(2,5,s))+.25*noise(x,z):s<9.5?18.1+24*((s-7)/2.5):42.1+(fbm(x*.08,z*.08,3)-.3)*6*smooth(9,20,Math.abs(x));
    if(s>8) n-=1.9*(1-smooth(5.6,8.2,Math.abs(x)));
    h=Math.max(h,n);
  }
  const p=toTrail(x,z); if(p.r<3.4) h=lerp(h,p.y+(noise(x*2,z*2)-.5)*.12,1-smooth(1.45,3.3,p.r));
  return h;
}
export function buildTerrain(){
  const zs=[]; for(let z=-128;z<=128;){ zs.push(z); z+=(z>-83&&z<-68)?.36:z>60||z<-90?1.7:.8; }
  const off=[]; for(let d=-4;d<10;d+=.42)off.push(d); for(let d=10,s=.7;d<78;d+=s,s*=1.17)off.push(d);
  const nc=9,half=nc+off.length,cols=half*2,P=[],A=[];
  for(const z of zs)for(let c=0;c<cols;c++){
    const side=c<half?-1:1,k=c<half?half-1-c:c-half,w=W(z); let a=k<nc?(w-4)*k/nc:w+off[k-nc]; let x=cx(z)+side*a,zz=z,y=H(x,z);
    const p=toTrail(x,z),pw=1-smooth(1.6,3.6,p.r), d=wallD(x,z);
    const wall=smooth(.5,2.5,d)*(1-smooth(6.5,8.6,d))*(1-pw)*smooth(1.5,6,Math.abs(z));
    x+=side*-1*(fbm(y*.28+z*.05,z*.22,4)-.42)*4.2*wall;
    if(z<-69&&Math.abs(x)>13) zz+=(fbm(x*.25,y*.3,3)-.4)*3*smooth(13,18,Math.abs(x))*(z>-81?1:0);
    P.push(x,y,zz); A.push(pw);
  }
  const I=[],J=[]; for(let r=0;r<zs.length-1;r++)for(let c=0;c<cols-1;c++){ const a=r*cols+c,b=a+1,e=a+cols,f=e+1; if((r+c)&1)I.push(a,e,b,b,e,f); else I.push(a,e,f,a,f,b); }
  for(let i=I.length-3;i>=0;i-=3){ let k=true; for(let j=0;j<3;j++){ const v=I[i+j]*3; if(!((P[v]>46.6&&Math.abs(P[v+2])<65)||(P[v]>79.5&&P[v+2]<-63.5)))k=false; } if(k)I[i]=-1; }
  for(let i=0,n=I.length;i<n;i+=3)if(I[i]>=0)J.push(I[i],I[i+1],I[i+2]);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('aPath',new THREE.Float32BufferAttribute(A,1)); g.setIndex(J); g.computeVertexNormals(); return g;
}
export function buildEast(){ // finer ground for the second half of the level
  const xs=[],zs=[]; for(let x=45;x<232;x+=(x>140&&x<152)?.6:1)xs.push(x); for(let z=-66;z<=66;z+=Math.abs(z)<38?1:1.6)zs.push(z);
  const P=[],A=[],I=[],n=xs.length; for(const z of zs)for(const x of xs){ const y=H(x,z); let q=0; q=pathW(x,z); P.push(x,y,z); A.push(q); }
  for(let r=0;r<zs.length-1;r++)for(let c=0;c<n-1;c++){ const a=r*n+c,e=a+n; if((r+c)&1)I.push(a,e,a+1,a+1,e,e+1); else I.push(a,e,e+1,a,e+1,a+1); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('aPath',new THREE.Float32BufferAttribute(A,1)); g.setIndex(I); g.computeVertexNormals(); return g; }
export function buildMarketGround(){ const xs=[],zs=[]; for(let x=78;x<252;x+=x>214?2:1.1)xs.push(x); for(let z=-65;z>-184;){ zs.push(z); z-=(z<=-97&&z>-99)||(z<=-123&&z>-125.4)?.1:z<-144?2:1; } zs.reverse();
  const P=[],A=[],I=[],n=xs.length; for(const z of zs)for(const x of xs){ P.push(x,H(x,z),z); A.push(pathW(x,z)); } for(let r=0;r<zs.length-1;r++)for(let c=0;c<n-1;c++){ const a=r*n+c,e=a+n; I.push(a,e,a+1,a+1,e,e+1); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('aPath',new THREE.Float32BufferAttribute(A,1)); g.setIndex(I); g.computeVertexNormals(); return g; }
const patch=(xs,zs,keep)=>{ const P=[],A=[],I=[],n=xs.length; for(const z of zs)for(const x of xs){ P.push(x,H(x,z),z); A.push(x>1000?(x>1900&&x<2400&&H(x,z)>20?.72:0):pathW(x,z)); } for(let r=0;r<zs.length-1;r++)for(let c=0;c<n-1;c++){ const a=r*n+c,e=a+n; if(keep&&!keep(xs[c],zs[r]))continue; I.push(a,e,a+1,a+1,e,e+1); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('aPath',new THREE.Float32BufferAttribute(A,1)); g.setIndex(I); g.computeVertexNormals(); return g; };
const rng=(a,b,s)=>{ const r=[]; for(let v=a;v<=b+1e-6;v+=s)r.push(v); return r; };
export const buildStationGround=()=>[patch(rng(150,232,1),rng(65,142,1)),patch(rng(231,344,1.4),rng(46,144,1.4),(x,z)=>!(x>315&&Math.abs(z+.7-97)<2.9))];
export const buildHills=()=>patch(rng(1960,2290,1.5),rng(-90,95,1.5)), buildSnow=()=>patch(rng(2476,2776,1.25),rng(-46,46,1.15)), buildFort=()=>patch([...rng(2960,3166,1.6),...rng(3166.6,3174,.6),...rng(3175,3236,1.6)],rng(-62,62,1.4));
export const buildBeachGround=()=>patch(rng(1090,1410,1.25),[...rng(-62,34,.8),...rng(35.5,120,1.7)]);
const pathW=(x,z)=>{ const v=Math.hypot(x-VC[0],z-VC[1]); let m=0; if(z<-3&&x<130){ for(let i=0;i<RT2.length-1;i++){ const a=RT2[i],b=RT2[i+1],ex=b[0]-a[0],ez=b[1]-a[1],t=clamp(((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez)); m=Math.max(m,1-smooth(1.3,2.8,Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t))); } } if(x>MK.x0-1&&x<MK.x1+1&&z<MK.z1&&z>MK.z0)m=1; const L=[[62,2],[74,5],[89,2],[102,-11],[116,-15],[130,-7],[140,5],[146,8],[160,8]]; let d=9; for(let i=0;i<L.length-1;i++){ const a=L[i],b=L[i+1],ex=b[0]-a[0],ez=b[1]-a[1],t=clamp(((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez)); d=Math.min(d,Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t)); } if(x>180&&z>30)for(let i=0;i<RT3.length-1;i++){ const a=RT3[i],b=RT3[i+1],ex=b[0]-a[0],ez=b[1]-a[1],t=clamp(((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez)); m=Math.max(m,1-smooth(1.3,2.8,Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t))); } if(z>82&&x>170&&x<322)m=Math.max(m,.8); m=Math.max(m,1-smooth(1.2,2.8,d)); return Math.max(m,1-smooth(12,19,v)); };
export function rockMat(T,inst){
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9});
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,{tR:{value:T.rock[0]},tRn:{value:T.rock[1]},tG:{value:T.ground[0]},tGn:{value:T.ground[1]},tN:{value:T.noise}});
    s.vertexShader='varying vec3 vWp,vWn;varying float vPath;'+(inst?'\n':'attribute float aPath;\n')+s.vertexShader.replace('#include <fog_vertex>',`#include <fog_vertex>
      vec4 wp0=vec4(transformed,1.); vec3 wn0=normal;
      #ifdef USE_INSTANCING
      wp0=instanceMatrix*wp0; wn0=mat3(instanceMatrix)*wn0;
      #endif
      vWp=wp0.xyz; vWn=normalize(wn0); vPath=${inst?'0.':'aPath'};`);
    s.fragmentShader='float ice_=0.;varying vec3 vWp,vWn;varying float vPath;uniform sampler2D tR,tRn,tG,tGn,tN;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 wn=normalize(vWn), bw=pow(abs(wn),vec3(4.)); bw/=bw.x+bw.y+bw.z; vec3 q=vWp*.17;
      vec4 r=texture2D(tR,q.zy)*bw.x+texture2D(tR,q.xz)*bw.y+texture2D(tR,q.xy)*bw.z;
      vec3 far=(texture2D(tR,q.zy*.23)*bw.x+texture2D(tR,q.xz*.23)*bw.y+texture2D(tR,q.xy*.23)*bw.z).rgb;
      float nd=smoothstep(26.,3.,length(vViewPosition)); float dt=(texture2D(tR,q.zy*4.3).a*bw.x+texture2D(tR,q.xz*4.3).a*bw.y+texture2D(tR,q.xy*4.3).a*bw.z); r.rgb*=mix(1.,.45+1.5*dt,nd); vec3 rk=r.rgb*(.40+3.4*far.g);
      float mn=texture2D(tN,vWp.xz*.035+vWp.y*.021).r, mf=texture2D(tN,vWp.zx*.31+vWp.y*.17).g;
      float strata=texture2D(tN,vec2(vWp.y*.09,mn*.3)).g; rk*=mix(vec3(.74,.72,.70),vec3(1.22,1.12,.96),smoothstep(.35,.65,strata));
      float streak=smoothstep(.55,.75,texture2D(tN,vec2((vWp.x+vWp.z)*.11,vWp.y*.006)).r)*(1.-wn.y); rk*=1.-.5*streak;
      vec3 moss=mix(vec3(.030,.058,.010),vec3(.115,.180,.026),mf*mf*1.7)*(.55+.9*r.a);
      float mA=smoothstep(.42,.60,mn*.62+mf*.30+wn.y*.42-.05); 
      vec4 gr=texture2D(tG,vWp.xz*.62); gr.rgb*=mix(1.,.55+1.1*texture2D(tG,vWp.zx*2.1).a,nd); float flat_=smoothstep(.62,.86,wn.y+(mf-.5)*.25);
      vec3 col=mix(rk,moss,mA*.9); float leafy=flat_*smoothstep(.40,.56,mn+.1*mf);
      col=mix(col,mix(gr.rgb*1.8+vec3(.012,.010,.004),moss*1.25,smoothstep(.36,.74,mf*.7+mn*.3)*.62),flat_*.9);
      float pw=smoothstep(.62,.97,vPath+(mf-.5)*.35)*smoothstep(.45,.8,wn.y); col=mix(col,gr.rgb*vec3(1.45,1.2,.9)+vec3(.025,.017,.008),pw*.85);
      if(vWp.z<-86.&&vWp.x>87.&&vWp.x<213.){ vec2 pq=vWp.xz*vec2(.95,1.55); pq.x+=mod(floor(pq.y),2.)*.5+.13*sin(floor(pq.y)*7.); vec2 id=floor(pq),f=fract(pq); f+=(texture2D(tN,vWp.xz*.5).rg-.5)*.10; float h=fract(sin(dot(id,vec2(41.3,289.1)))*43758.5),j=smoothstep(.0,.07,min(min(f.x,1.-f.x)*1.05,min(f.y,1.-f.y)*.65)); vec3 st=vec3(.185,.18,.17)*(.62+.6*h)*(.65+.7*texture2D(tR,vWp.xz*.55).a); st=mix(vec3(.035,.045,.02),st,j); st=mix(st,moss*.8,smoothstep(.60,.75,mf)*.5); col=mix(col,st,smoothstep(-86.5,-88.5,vWp.z)*smoothstep(.5,.8,wn.y)); }
      float nk_=1.; bool sand_=vWp.x>1000.&&vWp.x<1500.; if(vWp.x>2400.&&vWp.x<2900.){ float sn=smoothstep(.42,.72,wn.y+(mf-.5)*.35+(mn-.5)*.2); float gl=texture2D(tN,vWp.xz*1.9).a; vec3 ic=rk*vec3(.75,.95,1.25)+vec3(.02,.04,.07); col=mix(ic,vec3(.66,.73,.82)*(.90+.14*mn+.10*gl),sn); float lake=step(vWp.x,2546.)*smoothstep(19.5,17.,length((vWp.xz-vec2(2521.,0.))*vec2(.78,1.)))*step(vWp.y,37.2); vec3 ice=mix(vec3(.16,.34,.44),vec3(.50,.66,.74),smoothstep(.45,.62,mn*.6+mf*.4)); ice=mix(ice,vec3(.75,.85,.92),smoothstep(.035,.0,abs(texture2D(tN,vWp.xz*.05).r-.5))*.8); col=mix(col,ice,lake); nk_=mix(.95,.20,max(sn,lake)); flat_=0.; ice_=lake; } if(vWp.x>2900.){ vec2 pq=vWp.xz*vec2(.42,.42); vec2 id=floor(pq),f=fract(pq); float h=fract(sin(dot(id,vec2(41.3,289.1)))*43758.5),j=smoothstep(.0,.035,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); vec3 st=vec3(.17,.165,.16)*(.7+.5*h)*(.65+.7*texture2D(tR,vWp.xz*.35).a); st=mix(vec3(.03,.035,.025),st,j); float in_=smoothstep(.8,.92,wn.y)*step(5.,vWp.y)*smoothstep(31.,28.,abs(vWp.z)); col=mix(col,mix(st,moss,smoothstep(.62,.78,mf)*.5),in_*.95); } if(sand_){ float g1=texture2D(tN,vWp.xz*1.7).a,g2=texture2D(tN,vWp.xz*.12).r; float rp=sin(vWp.z*7.+sin(vWp.x*.7)*2.+g2*9.)*.5+.5; vec3 sd=mix(vec3(.46,.36,.235),vec3(.60,.49,.33),g1*.6+rp*.25*smoothstep(1.,2.,vWp.y)); float grass=smoothstep(2.9,4.2,vWp.y+(mn-.5)*3.); sd=mix(sd,moss*1.5,grass); float isR=${inst?'1.':'smoothstep(.80,.62,wn.y)'}; col=mix(sd,rk*1.25,isR); flat_=0.; nk_=mix(.10,1.,isR); }
      float wet=max((1.-smoothstep(.3,2.6,vWp.y+(mn-.5)*3.))*(vWp.x>1500.&&vWp.x<1900.?.55:1.),(1.-smoothstep(28.9,29.6,vWp.y))*step(60.,vWp.x)*step(vWp.x,1000.)); if(sand_)wet=1.-smoothstep(.12,${inst?'2.1':'.80'},vWp.y+(mn-.5)*.5); col*=mix(1.,.42,wet);
      if(vWp.y<.0&&!sand_) col=mix(col,rk*vec3(.5,.7,.5),.7);
      if(vWp.x>1500.){ col=mix(col,col*vec3(1.),0.); } diffuseColor.rgb*=col;`).replace('#include <normal_fragment_maps>',`
      vec3 nx=texture2D(tRn,q.zy).xyz*2.-1., ny=mix(texture2D(tRn,q.xz).xyz,texture2D(tGn,vWp.xz*.62).xyz,flat_)*2.-1., nz=texture2D(tRn,q.xy).xyz*2.-1.;
      vec3 pn=normalize(wn+(vec3(0.,nx.y,nx.x)*bw.x+vec3(ny.x,0.,ny.y)*bw.y+vec3(nz.xy,0.)*bw.z)*1.15*nk_);
      normal=normalize((viewMatrix*vec4(pn,0.)).xyz);`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(mix(.88,.42,streak*(1.-mA)),.24,wet),.10,ice_);');
  }; m.customProgramCacheKey=()=>'rock'+inst; return m;
}
export function rockGeo(sd,det=3){
  let g=new THREE.IcosahedronGeometry(1,det*2); const p=g.attributes.position,v=new THREE.Vector3(),n=new THREE.Vector3(); seed(sd);
  const cuts=[...Array(13)].map(()=>[new THREE.Vector3(R(-1,1),R(-1,1),R(-1,1)).normalize(),R(.52,.86)]);
  const N=new Float32Array(p.count*3), f=u=>{ v.copy(u); for(const[c,k]of cuts){ const d=v.dot(c); if(d>k)v.addScaledVector(c,(k-d)*.92); } const q=1+(fbm(u.x*3+u.z*2+sd,u.y*3+u.z,4)-.5)*.22; return v.clone().multiplyScalar(q); };
  const t1=new THREE.Vector3(),t2=new THREE.Vector3();
  for(let i=0;i<p.count;i++){ n.fromBufferAttribute(p,i).normalize(); t1.set(n.y,n.z,-n.x).cross(n); if(t1.lengthSq()<.01)t1.set(.3,1,.2).cross(n); t1.normalize(); t2.crossVectors(n,t1); const a=f(n.clone()),b=f(n.clone().addScaledVector(t1,.05).normalize()),c=f(n.clone().addScaledVector(t2,.05).normalize()); const m=b.sub(a).cross(c.sub(a)).normalize(); if(m.dot(n)<0)m.negate(); p.setXYZ(i,a.x,a.y,a.z); N.set([m.x,m.y,m.z],i*3); }
  g.setAttribute('normal',new THREE.BufferAttribute(N,3)); return g;
}
// Random points on the real surface, spread evenly by area.
export function sampler(g){
  const p=g.attributes.position.array,ix=g.index.array,n=ix.length/3,C=new Float32Array(n); let s=0; const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  const get=i=>{ a.fromArray(p,ix[i*3]*3); b.fromArray(p,ix[i*3+1]*3); c.fromArray(p,ix[i*3+2]*3); };
  for(let i=0;i<n;i++){ get(i); const o=a.clone(); s+=b.sub(o).cross(c.sub(o)).length()*.5*(Math.abs(o.z)>85?.25:1); C[i]=s; }
  return()=>{ const r=R(s); let l=0,h=n-1; while(l<h){ const m=l+h>>1; C[m]<r?l=m+1:h=m; } get(l); let u=R(),v=R(); if(u+v>1){u=1-u;v=1-v} const e=b.clone().sub(a),f=c.clone().sub(a); return {p:a.clone().addScaledVector(e,u).addScaledVector(f,v),n:e.cross(f).normalize()}; };
}
