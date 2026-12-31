// Rope-and-plank bridge. Its deck is a real spring chain: it dips, bounces and sways under your steps.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {R,U,fbm,clamp,lerp,smooth,seed} from './util.js';
import {HL,TOP,H} from './terrain.js';
import {foliage,tube} from './plants.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const N=104, SP=2*HL/N, HW=.86, GAP=new Set([31,58,59,83]), LOAD=36;
export class Bridge{
  constructor(scene,T,F){
    this.y=new Float32Array(N+1); this.v=new Float32Array(N+1); this.sw=0; this.sv=0; this.ro=0; this.rv=0; this.scene=scene;
    const mw=new THREE.MeshStandardMaterial({map:T.wood[0],normalMap:T.wood[1],normalScale:new THREE.Vector2(1.6,1.6),roughness:.72,color:0xe2d6c4});
    const mr=new THREE.MeshStandardMaterial({map:T.rope[0],normalMap:T.rope[1],roughness:.9}); this.mr=mr;
    // four plank shapes, chipped ends and warped edges
    seed(91); const G=[0,1,2,3].map(k=>{ const g=new THREE.BoxGeometry(1.86,.055,.36,16,1,5),p=g.attributes.position,u=g.attributes.uv; for(let i=0;i<p.count;i++){ let x=p.getX(i),y=p.getY(i),z=p.getZ(i); const e=Math.abs(z)>.15?1:0; z+=e*Math.sign(z)*(fbm(x*3.4+k*9+Math.sign(z)*5,k,3)-.55)*.085; if(Math.abs(x)>.9)x+=Math.sign(x)*(fbm(z*16+k*7,x,2)-.5)*.14; y+=(fbm(x*1.6+k*4,z*3,2)-.5)*.03; p.setXYZ(i,x,y,z); u.setXY(i,(x+1)*.5,(z+(y>0?0:.4))*.42+k*.27); } g.computeVertexNormals(); return g; });
    this.pl=G.map(g=>{ const m=new THREE.InstancedMesh(g,mw,N); m.receiveShadow=true; m.frustumCulled=false; scene.add(m); return m; });
    this.sh=new THREE.InstancedMesh(new THREE.BoxGeometry(1.8,.05,.3),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),N); this.sh.castShadow=true; this.sh.frustumCulled=false; scene.add(this.sh);
    this.P=[]; const cnt=[0,0,0,0]; for(let i=0;i<N;i++){ if(GAP.has(i))continue; const k=R(4)|0; const c=R(.55,1.12); this.pl[k].setColorAt(cnt[k],new THREE.Color(c,c*R(.93,1),c*R(.82,.98))); this.P.push({i,k,n:cnt[k]++,ry:Math.PI/2+R(-.035,.035),rz:R(-.02,.02),dz:R(-.06,.06),dy:R(-.008,.008)}); }
    this.pl.forEach((m,k)=>m.count=cnt[k]); this.sh.count=this.P.length;
    // ropes, rebuilt every frame from the deck: 2 under the planks, 2 mid, 2 handrails
    this.ropes=[[-HW+.1,-.05,.036],[HW-.1,-.05,.036],[-HW-.06,.55,.02],[HW+.06,.55,.02],[-HW-.1,1.08,.034],[HW+.1,1.08,.034]].map(([z,h,r])=>{ const S=7,g=new THREE.BufferGeometry(),n=(N+1)*(S+1),I=[],uv=[]; for(let i=0;i<=N;i++)for(let j=0;j<=S;j++){ uv.push(j/S,i*SP*(.12/r)); if(i<N&&j<S){ const a=i*(S+1)+j,b=a+S+1; I.push(a,a+1,b,b,a+1,b+1); } } g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3)); g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*3),3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(I); const m=new THREE.Mesh(g,mr); m.castShadow=m.receiveShadow=true; m.frustumCulled=false; scene.add(m); return {z,h,r,S,m}; });
    const nS=53*2; this.sus=new THREE.InstancedMesh(new THREE.CylinderGeometry(.013,.013,1,5),mr,nS*2); this.sus.castShadow=true; this.sus.frustumCulled=false; scene.add(this.sus);
    this.knot=new THREE.InstancedMesh(new THREE.TorusGeometry(.036,.012,5,9),mr,nS+N*2); this.knot.frustumCulled=false; scene.add(this.knot);
    // leaves growing along the handrails and trailing under the deck
    seed(92); this.gr=[]; const mv=foliage(T.vine,'.03*-position.y',{dew:30}),vg=mergeGeometries([0,1.57].map(a=>{ const s=new THREE.PlaneGeometry(.42,1.5,1,4); s.translate(0,-.75,0); s.rotateY(a); const u=s.attributes.uv; for(let i=0;i<u.count;i++)u.setY(i,u.getY(i)*.75); const n=s.attributes.normal; for(let i=0;i<n.count;i++)n.setXYZ(i,.2,.8,.4); return s; }));
    for(let i=0;i<150;i++){ const e=R(),t=R()<.6?(R()<.5?e*e*.3:1-e*e*.3):e,rail=R()<.62; this.gr.push({t,z:(R()<.5?-1:1)*(rail?HW+.1:HW-.05),h:rail?1.1:-.05,s:rail?R(.25,.6):R(.5,1.5),ry:R(6.3)}); }
    this.vm=new THREE.InstancedMesh(vg,mv,this.gr.length); this.gr.forEach((g,i)=>{const c=R(.7,1.3);this.vm.setColorAt(i,new THREE.Color(c,c,c*.9))}); this.vm.frustumCulled=false; this.vm.receiveShadow=true; scene.add(this.vm);
    const mi=foliage(T.ivy,'.02'), ig=new THREE.PlaneGeometry(.55,.55); this.im=new THREE.InstancedMesh(ig,mi,170); this.im.frustumCulled=false; this.im.receiveShadow=true; this.iv=[]; for(let i=0;i<170;i++){ const e=R(),t=R()<.7?(R()<.5?e*e*.34:1-e*e*.34):e; this.iv.push({t,z:(R()<.5?-1:1)*(HW+.1),dy:R(-.16,.1),s:R(.5,1.1),r:[R(-.6,.6),R(6.3),R(6.3)]}); const c=R(.7,1.25); this.im.setColorAt(i,new THREE.Color(c,c,c*.9)); } scene.add(this.im);
    // anchor posts, lashings and tie-back ropes
    const mp=new THREE.MeshStandardMaterial({map:T.bark[0],normalMap:T.bark[1],roughness:.9,color:0xd8c8b0}), post=[],lash=[];
    for(const s of[-1,1])for(const z of[-1,1]){ const x=s*(HL+.35),zz=z*(HW+.24); post.push(tube([V(x,TOP-1.2,zz),V(x+s*.03,TOP+.6,zz),V(x+s*.08,TOP+1.75,zz+z*.04)],(t,a)=>.155*(1+.1*Math.sin(a*3)+.06*Math.sin(t*30))*(t>.98?.2:1),14,10,2)); for(const h of[0,1.1])for(let i=0;i<6;i++){ const g=new THREE.TorusGeometry(.18,.024,6,18); g.rotateX(Math.PI/2+R(-.12,.12)); g.translate(x+s*.03,TOP+h-.06+i*.042,zz); lash.push(g); } const e=V(s*(HL+4.2),0,z*1.9); e.y=H(e.x,e.z)-.1; lash.push(tube([V(x,TOP+1.15,zz),V(x+s*1.8,TOP+.55,zz+z*.4),e],.034,12,6,40)); post.push(tube([e.clone().add(V(-s*.1,-.4,0)),e.clone().add(V(0,.1,0)),e.clone().add(V(s*.15,.5,0))],.09,4,7,1)); }
    for(const s of[-1,1])post.push((()=>{const g=new THREE.CylinderGeometry(.15,.17,2.5,10);g.rotateX(Math.PI/2);g.translate(s*(HL+.12),TOP-.08,0);return g})());
    for(const[g,m]of[[post.map(g=>g.index?g.toNonIndexed():g),mp],[lash.map(g=>g.index?g.toNonIndexed():g),mr]]){ const q=new THREE.Mesh(mergeGeometries(g),m); q.castShadow=q.receiveShadow=true; scene.add(q); }
    this.update(0,null);
  }
  // planks that have broken away: a moving front, and fixed holes
  gone(x){ if(this.holes)for(const[a,c]of this.holes)if(x>a&&x<c)return 9; return this.front===undefined?0:Math.max(0,this.front-x); }
  sag(x){ const q=x/HL; return TOP-.02-2.3*(1-q*q); }
  at(x){ const f=clamp((x+HL)/SP,0,N-.001),i=f|0; return this.sag(x)+lerp(this.y[i],this.y[i+1],f-i); }
  offZ(x){ return this.sw*Math.cos(x/HL*Math.PI/2); }
  roll(x){ return this.ro*Math.cos(x/HL*Math.PI/2); }
  step(x,p){ const i=clamp(Math.round((x+HL)/SP),1,N-1); for(let k=-2;k<=2;k++)if(i+k>0&&i+k<N)this.v[i+k]-=p*(1-Math.abs(k)*.25); this.sv+=(R()-.5)*p*.5; }
  update(dt,pl){ // pl: {x,z} while you stand on the deck
    const t=U.uT.value,n=Math.min(6,Math.ceil(dt*120)),h=n?dt/n:0,{y,v}=this;
    for(let s=0;s<n;s++){ if(pl){ const f=clamp((pl.x+HL)/SP,1,N-1),i=f|0; const F=LOAD; v[i]-=F*(1-f+i)*h; v[Math.min(N-1,i+1)]-=F*(f-i)*h; }
      for(let i=1;i<N;i++)v[i]+=(1100*(y[i-1]+y[i+1]-2*y[i])-5*y[i]-1.5*v[i]+.05*Math.sin(t*1.1+i*.09))*h; for(let i=1;i<N;i++)y[i]+=v[i]*h;
      this.sv+=(-3.2*this.sw-.7*this.sv+.16*Math.sin(t*.8)+.09*Math.sin(t*1.9))*h; this.sw+=this.sv*h; this.rv+=(-14*(this.ro-(pl?(pl.z-this.offZ(pl.x))*-.06:0)-this.sw*.25)-1.8*this.rv)*h; this.ro+=this.rv*h; }
    const M=D.m,q=D.q,e=D.e,p=D.p,S=D.s; const at=(x,z,hh,o)=>{ const r=this.roll(x),c=Math.cos(r),s=Math.sin(r); return o.set(x,this.at(x)+z*-s+hh*c,this.offZ(x)+z*c+hh*s); };
    this.P.forEach((b,i)=>{ const x=-HL+(b.i+.5)*SP; const fd=this.gone(x); at(x,b.dz,b.dy,p); const sl=Math.atan2(this.at(x+.2)-this.at(x-.2),.4); e.set(this.roll(x)+b.rz,0,sl); q.setFromEuler(e); D.q2.setFromAxisAngle(UPV,b.ry); q.multiply(D.q2); if(fd>0){ p.y-=fd*fd*2.2; } M.compose(p,q,S.set(1,1,1)); this.pl[b.k].setMatrixAt(b.n,M); p.y-=.7; M.setPosition(p); this.sh.setMatrixAt(i,M); });
    this.pl.forEach(m=>m.instanceMatrix.needsUpdate=true); this.sh.instanceMatrix.needsUpdate=true;
    for(const r of this.ropes){ const P=r.m.geometry.attributes.position,Nn=r.m.geometry.attributes.normal; for(let i=0;i<=N;i++){ const x=-HL+i*SP; const loose=r.h>.3?Math.sin(i*Math.PI/3)**2*-.018:0; at(x,r.z,r.h+loose+(r.h>1?smooth(HL-3,HL,Math.abs(x))*.08:0),p); for(let j=0;j<=r.S;j++){ const a=j/r.S*6.2832,c=Math.cos(a),s=Math.sin(a),k=i*(r.S+1)+j; P.setXYZ(k,p.x,p.y+c*r.r,p.z+s*r.r); Nn.setXYZ(k,0,c,s); } } P.needsUpdate=Nn.needsUpdate=true; }
    let c=0,kn=0; const link=(a,b)=>{ D.d.subVectors(b,a); const l=D.d.length(); q.setFromUnitVectors(UPV,D.d.multiplyScalar(1/l)); p.addVectors(a,b).multiplyScalar(.5); M.compose(p,q,S.set(1,l,1)); this.sus.setMatrixAt(c++,M); };
    for(let i=0;i<53;i++)for(const s of[-1,1]){ const x=-HL+i*SP*2*.98+.2; at(x,s*(HW-.1),-.05,D.a); at(x,s*(HW+.1),1.08,D.b); link(D.a,D.b); M.compose(D.b,q.setFromAxisAngle(UPV,Math.PI/2),S.set(1.2,1.2,2.4)); this.knot.setMatrixAt(kn++,M); if(i<52){ at(x+SP*2,s*(HW+.06),.55,D.b); link(D.a,D.b); } }
    for(const b of this.P)for(const s of[-1,1]){ const x=-HL+(b.i+.5)*SP; at(x,s*(HW-.1),.0,p); M.compose(p,q.setFromAxisAngle(UPV,Math.PI/2+.5),S.set(1.1,1.0,1.6)); this.knot.setMatrixAt(kn++,M); }
    this.sus.count=c; this.knot.count=kn; this.sus.instanceMatrix.needsUpdate=this.knot.instanceMatrix.needsUpdate=true;
    this.gr.forEach((g,i)=>{ at(-HL+g.t*2*HL,g.z,g.h,p); M.compose(p,q.setFromAxisAngle(UPV,g.ry),S.set(1,g.s,1)); this.vm.setMatrixAt(i,M); }); this.vm.instanceMatrix.needsUpdate=true;
    this.iv.forEach((g,i)=>{ at(-HL+g.t*2*HL,g.z,1.08+g.dy,p); M.compose(p,q.setFromEuler(e.set(...g.r)),S.setScalar(g.s)); this.im.setMatrixAt(i,M); }); this.im.instanceMatrix.needsUpdate=true;
  }
}
const UPV=V(0,1,0), D={m:new THREE.Matrix4(),q:new THREE.Quaternion(),q2:new THREE.Quaternion(),e:new THREE.Euler(),p:V(),s:V(),a:V(),b:V(),d:V()};
