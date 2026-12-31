// Trees grown by space colonisation: twigs reach for free light, branches thicken towards the root,
// bark is pushed in and out of the real mesh, and leaf cards sit on the thin wood.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {R,fbm,noise,clamp,lerp,smooth,seed} from './util.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export function grow({sd,h,trunk,rx,ry,r0,n=420,step=.6,di=5,dk=1.1,lean=1}){
  seed(sd); const N=[],A=[]; let p=V(),d=V(R(-.16,.16)*lean,1,R(-.16,.16)*lean).normalize(),par=-1; p.y=-1;
  while(p.y<trunk){ N.push({p:p.clone(),par,k:[]}); par=N.length-1; d.add(V(R(-.12,.12)*lean,.10,R(-.12,.12)*lean)).normalize(); p.addScaledVector(d,step); }
  const c=V(p.x,h-ry,p.z); for(let i=0;i<n;i++){ const q=V(R(-1,1),R(-1,1),R(-1,1)); if(q.lengthSq()>1){i--;continue} q.multiplyScalar(Math.pow(q.length(),-.45)); if(q.lengthSq()>1)q.normalize(); if(q.y<-.55)q.y*=.6; A.push({p:V(c.x+q.x*rx,c.y+q.y*ry,c.z+q.z*rx),b:0,d:1e9}); }
  const near=(a,i)=>{ const e=a.p.distanceTo(N[i].p); if(e<a.d){a.d=e;a.b=i} }; for(const a of A)for(let i=trunk*.55/step|0;i<N.length;i++)near(a,i);
  for(let it=0;it<70&&A.length>8;it++){ const G=new Map; for(const a of A){ if(a.d>di&&it>6)continue; const g=G.get(a.b)||G.set(a.b,V()).get(a.b); g.add(a.p.clone().sub(N[a.b].p).normalize()); }
    if(!G.size)break; const s=N.length; for(const[i,g]of G){ if(N[i].k.length>3)continue; const q=N[i].p.clone().addScaledVector(g.normalize().add(V(0,.08,0)).normalize(),step); if(N[i].k.some(c=>N[c].p.distanceTo(q)<step*.35))continue; N[i].k.push(N.length); N.push({p:q,par:i,k:[]}); }
    if(N.length===s)break; for(const a of A)for(let i=s;i<N.length;i++)near(a,i); for(let j=A.length-1;j>=0;j--)if(A[j].d<dk)A.splice(j,1); }
  for(const q of N)q.k=[]; N.forEach((q,i)=>{ if(q.par>=0)N[q.par].k.push(i); }); for(let i=N.length-1;i>=0;i--)N[i].c=N[i].k.reduce((a,b)=>a+N[b].c,0)||1; const tot=N[0].c; for(const q of N)q.r=Math.max(.018,r0*Math.pow(q.c/tot,.52)*(1-.25*clamp(q.p.y/h))); return {N,h,top:c}; }
export function woodGeo(T,{min=.03,q=1,butt=1.4,disp=.10,sd=1}={}){
  const {N}=T,G=[]; const run=(from,i)=>{ const ch=[]; if(from>=0)ch.push({p:N[from].p,r:Math.min(N[from].r,N[i].r*1.25)}); let c=i; const side=[]; while(c!==undefined){ ch.push({p:N[c].p,r:N[c].r}); const k=[...N[c].k].sort((a,b)=>N[b].c-N[a].c); for(const s of k.slice(1))side.push([c,s]); c=k[0]; if(c!==undefined&&N[c].r<min&&ch.length>2){ ch.push({p:N[c].p,r:.004}); break; } }
      if(ch.length>1){ const root=from<0,cv=new THREE.CatmullRomCurve3(ch.map(a=>a.p),false,'centripetal'),fat=ch[0].r,S=Math.max(3,Math.round((root?22:fat>.3?13:fat>.1?7:4)*q)),L=Math.max(2,Math.round((ch.length-1)*(root?1.7*q:fat>.12?1*q:.6*q))); const P=[],uv=[],I=[]; let nx=V(1,0,0); const rep=Math.max(1,Math.round(fat*5)); let len=0,prev=null; for(let a=0;a<=L;a++){ const t=a/L,f=t*(ch.length-1),j=Math.min(ch.length-2,f|0),pp=cv.getPoint(t),tt=cv.getTangent(t),r=lerp(ch[j].r,ch[j+1].r,f-j); nx.addScaledVector(tt,-nx.dot(tt)).normalize(); const bi=V().crossVectors(tt,nx); if(prev)len+=pp.distanceTo(prev); prev=pp;
          for(let s=0;s<=S;s++){ const an=s/S*6.28318,ca=Math.cos(an),sa=Math.sin(an); let rr=r; if(r>.09){ const rg=1-Math.abs(noise(ca*3.2+sd*9+sa*1.3,sa*3.2+len*.55)*2-1); rr*=1+disp*(rg*1.5-.7)+disp*.8*(fbm(ca*1.4+len*.25+sd,sa*1.4+4,3)-.5)*2; } if(root&&butt){ const y=Math.max(0,pp.y); rr+=r*Math.exp(-y/(r*1.15))*(.35+butt*Math.pow(Math.abs(Math.sin(an*2.5+sd)),4)); }
            P.push(pp.x+(nx.x*ca+bi.x*sa)*rr,pp.y+(nx.y*ca+bi.y*sa)*rr,pp.z+(nx.z*ca+bi.z*sa)*rr); uv.push(s/S*rep,len/2.6); if(a&&s){ const v=a*(S+1)+s; I.push(v-S-2,v-S-1,v-1,v-1,v-S-1,v); } } }
        const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(I); g.computeVertexNormals();
        const nn=g.attributes.normal; for(let a=0;a<=L;a++){ const u=a*(S+1),w=u+S; const m=V().fromBufferAttribute(nn,u).add(V().fromBufferAttribute(nn,w)).normalize(); nn.setXYZ(u,m.x,m.y,m.z); nn.setXYZ(w,m.x,m.y,m.z); } G.push(g); }
      for(const[a,b]of side)if(N[b].r>=min)run(a,b); }; run(-1,0); return mergeGeometries(G); }
export function leafGeo(T,{n=90,s0=1.9,s1=2.9,climb=22}={}){
  const {N,top}=T,G=[]; const thin=N.filter(q=>q.c<=3); const card=(c,rx,ry,rz,s,nn,ao)=>{ const g=new THREE.PlaneGeometry(s,s); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz))); g.translate(c.x,c.y,c.z); const a=new Float32Array(12).fill(ao); for(let i=0;i<4;i++)g.attributes.normal.setXYZ(i,nn.x,nn.y,nn.z); g.setAttribute('color',new THREE.BufferAttribute(a,3)); G.push(g); };
  for(let i=0;i<n;i++){ const q=thin[(i*.6180339*thin.length|0)%thin.length],c=q.p.clone().add(V(R(-.5,.5),R(-.3,.5),R(-.5,.5))),nn=c.clone().sub(top).setY((c.y-top.y)*1.4).normalize().add(V(0,.5,0)).normalize(); card(c,R(-1.45,-.35),R(6.3),R(6.3),R(s0,s1),nn,clamp(.62+.12*(c.y-top.y)+.045*Math.hypot(c.x-top.x,c.z-top.z),.38,1.15)); }
  const tr=N.filter(q=>q.c===N[0].c&&q.p.y>.3); for(let i=0;i<climb;i++){ const q=tr[R(tr.length*.8)|0],a=R(6.3),nn=V(Math.sin(a),.2,Math.cos(a)).normalize(); card(q.p.clone().add(V(Math.sin(a)*q.r*1.12,R(.5),Math.cos(a)*q.r*1.12)),0,a,R(6.3),R(.8,1.6)*Math.min(1.2,.6+q.r),nn,.72); }
  return mergeGeometries(G); }
