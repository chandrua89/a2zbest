// Butterflies (common ones and ten golden ones to find), birds and drifting leaves.
import * as THREE from 'three';
import {R,U,clamp,lerp,seed} from './util.js';
import {H,cx,W,trail,TOP} from './terrain.js';
import {foliage} from './plants.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), M=new THREE.Matrix4(),Qt=new THREE.Quaternion(),E=new THREE.Euler();
export const GOLD=()=>{ const at=(i,s,h)=>{ const p=trail[i]; return V(p.x+s,p.y+h,p.z); }, g=(x,z,h)=>V(x,H(x,z)+h,z); return [V(1,29.2,-.4),g(-28.5,1.5,1.3),g(27.5,-3,1.4),at(48,.3,1.4),at(82,-.4,1.3),at(110,.3,1.3),at(150,-.4,1.2),at(178,0,1.3),at(205,-.6,1.2),at(237,-.5,1.4)]; };
export class Life{
  constructor(scene,T,bridge,Q){ this.b=bridge; seed(55);
    const w=(k)=>{ const g=new THREE.PlaneGeometry(1,1); g.translate(.5,0,0); g.rotateX(-Math.PI/2); if(k)g.scale(-1,1,1); g.setAttribute('aS',new THREE.Float32BufferAttribute([1,1,1,1].map(()=>k?-1:1),1)); return g; };
    const a=w(0),b=w(1),P=[...a.attributes.position.array,...b.attributes.position.array],uv=[...a.attributes.uv.array,...b.attributes.uv.array],S=[1,1,1,1,-1,-1,-1,-1]; const I=[0,2,1,2,3,1,4,6,5,6,7,5];
    for(let i=0;i<4;i++){ // slim body from two crossed quads, painted by a dark corner of the sheet
    } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3)); g.setAttribute('aS',new THREE.Float32BufferAttribute(S,1)); g.setIndex(I);
    const n=this.n=Math.round(90*Q)+10; this.G=GOLD(); this.L=[];
    const spots=[...[...Array(16)].map(()=>[R(-20,20),TOP-1,0,3]),...[...Array(14)].map(()=>{const s=R()<.5?-1:1;return[s*R(23,31),TOP+1,R(-9,9),3.5]}),...[...Array(24)].map(()=>{const p=trail[R(20,240)|0];return[p.x,p.y+1.2,p.z,3]}),...[...Array(12)].map(()=>[R(-14,14),R(1.5,6),R(-60,-20),5])];
    for(let i=0;i<n;i++){ const gold=i<10; if(gold)this.L.push({p:this.G[i].clone(),h:this.G[i],r:.35,k:3,s:.15,ph:R(99),gold,sp:.8,got:0}); else { const q=spots[R(spots.length)|0]; const h=V(q[0]+R(-3,3),q[1]+R(-.4,1.8),q[2]+R(-3,3)); this.L.push({p:h.clone(),h,r:q[3],k:R(3)|0,s:R(.075,.135),ph:R(99),sp:R(.5,1.1)}); } }
    g.setAttribute('aK',new THREE.InstancedBufferAttribute(new Float32Array(this.L.map(l=>l.k)),1)); this.fl=new THREE.InstancedBufferAttribute(new Float32Array(n),1); g.setAttribute('aA',this.fl);
    const m=new THREE.MeshStandardMaterial({map:T.wings,alphaTest:.4,side:THREE.DoubleSide,roughness:.5,emissiveMap:T.wings,emissive:0xffffff,emissiveIntensity:.32});
    m.onBeforeCompile=s=>{ s.vertexShader='attribute float aS,aK,aA;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nfloat cu=(uv.x*.98+.01+aK)*.25; vMapUv.x=cu; vEmissiveMapUv.x=cu;').replace('#include <begin_vertex>','vec3 transformed=position; { float c=cos(aA),s=sin(aA); transformed=vec3(position.x*c,abs(position.x)*s,position.z); }'); };
    this.m=new THREE.InstancedMesh(g,m,n); this.m.frustumCulled=false; this.m.layers.set(1); scene.add(this.m);
    const bg=new THREE.CapsuleGeometry(.035,.5,2,5); bg.rotateX(Math.PI/2); this.bd=new THREE.InstancedMesh(bg,new THREE.MeshStandardMaterial({color:0x1c140c,roughness:.8}),n); this.bd.frustumCulled=false; this.bd.layers.set(1); scene.add(this.bd);
    // soft halo so golden ones can be spotted from far off
    const hg=new THREE.BufferGeometry(); hg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(30),3)); hg.setAttribute('o',new THREE.BufferAttribute(new Float32Array(10).fill(1),1)); this.halo=new THREE.Points(hg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT:U.uT},vertexShader:'attribute float o;varying float a;uniform float uT;void main(){vec4 v=viewMatrix*vec4(position,1.);a=o*(.75+.25*sin(uT*2.4+position.x));gl_Position=projectionMatrix*v;gl_PointSize=clamp(900./-v.z,16.,170.);}',fragmentShader:'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float g=pow(max(1.-r,0.),2.5);gl_FragColor=vec4(vec3(1.,.72,.20)*g*a*.55,1.);}'})); this.halo.frustumCulled=false; this.halo.renderOrder=7; this.halo.layers.set(1); scene.add(this.halo);
    // birds
    const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.35, 0,0,.25, .55,.0,-.12, .55,0,-.12, 0,0,.25, 1.3,0,.22, 0,0,-.35, -.55,0,-.12, 0,0,.25, -.55,0,-.12, -1.3,0,.22, 0,0,.25, 0,0,-.62, .07,0,-.2, -.07,0,-.2, .06,0,.2, .13,0,.6, -.13,0,.6],3)); wg.computeVertexNormals();
    const bm=new THREE.MeshBasicMaterial({color:0x14201a,side:THREE.DoubleSide}); bm.onBeforeCompile=s=>{ s.uniforms.uT=U.uT; s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position; transformed.y+=abs(position.x)*abs(position.x)*.55*sin(uT*7.+float(gl_InstanceID)*1.7)*(.4+.6*step(0.,sin(uT*.6+float(gl_InstanceID))));'); };
    this.bi=new THREE.InstancedMesh(wg,bm,16); this.bi.frustumCulled=false; scene.add(this.bi);
    // falling leaves
    this.lf=[...Array(Math.round(70*Q))].map(()=>({p:V(R(-24,24),R(8,42),R(-45,40)),v:R(.5,1),a:R(9)})); const lg=new THREE.PlaneGeometry(.13,.2); this.lm=new THREE.InstancedMesh(lg,new THREE.MeshStandardMaterial({map:T.broad,alphaTest:.4,side:THREE.DoubleSide,emissiveMap:T.broad,emissive:0x887766}),this.lf.length); this.lf.forEach((l,i)=>this.lm.setColorAt(i,new THREE.Color([0xffd070,0xffa850,0xd0ff90][i%3]))); this.lm.frustumCulled=false; this.lm.layers.set(1); scene.add(this.lm);
  }
  update(dt,eye,onFind){ const t=U.uT.value,O=this.halo.geometry.attributes;
    this.L.forEach((l,i)=>{ const q=t*l.sp+l.ph; let x=l.h.x+l.r*(Math.sin(q*.7)+.5*Math.sin(q*1.7+1)),y=l.h.y+Math.min(l.r,1.6)*.45*Math.sin(q*1.1+2)+.10*Math.sin(t*9+l.ph),z=l.h.z+l.r*(Math.cos(q*.6)+.5*Math.sin(q*1.3));
      if(l.gold){ if(l.got){ l.got+=dt; const u=l.got; x=l.h.x+Math.sin(u*3)*(.3+u*.5); z=l.h.z+Math.cos(u*3)*(.3+u*.5); y=l.h.y+u*u*.8+Math.sin(u*9)*.1; } else if(eye&&Math.hypot(l.p.x-eye.x,l.p.z-eye.z)<2.7&&Math.abs(l.p.y-eye.y)<3){ l.got=.001; onFind(i); } O.position.setXYZ(i,x,y,z); O.o.setX(i,l.got?clamp(1-l.got/7):1); }
      const vx=x-l.p.x,vz=z-l.p.z; if(vx*vx+vz*vz>1e-7)l.a=Math.atan2(-vx,-vz); l.p.set(x,y,z); const glide=Math.sin(t*.9+l.ph*3)>.72; this.fl.setX(i,glide?.35+.1*Math.sin(t*3+l.ph):.35+1.0*Math.sin(t*(l.gold?13:17)+l.ph*7));
      const s=l.got>8?0:l.s; M.compose(l.p,Qt.setFromEuler(E.set(.25,l.a||0,Math.sin(q*2)*.25,'YXZ')),V(s,s,s*1.15)); this.m.setMatrixAt(i,M); this.bd.setMatrixAt(i,M); });
    O.position.needsUpdate=O.o.needsUpdate=true; this.fl.needsUpdate=this.m.instanceMatrix.needsUpdate=this.bd.instanceMatrix.needsUpdate=true;
    for(let i=0;i<16;i++){ const f=i%2,u=t*(f?.055:.045)+f*2.2,k=(i>>1),r=f?34:46,a=u+(k*.055),x=Math.cos(a)*r+(k%2?1:-1)*k*.55,z=-22+Math.sin(a)*r*1.1; M.compose(V(x,50+f*6+Math.sin(u*3+k)*1.5+k*.3,z),Qt.setFromEuler(E.set(0,-a+Math.PI,-.25,'YXZ')),V(.8,.8,.8)); this.bi.setMatrixAt(i,M); } this.bi.instanceMatrix.needsUpdate=true;
    this.lf.forEach((l,i)=>{ l.p.y-=l.v*dt; l.p.x+=Math.sin(t*1.3+l.a)*dt*.8; l.p.z+=Math.cos(t+l.a)*dt*.5+dt*.2; if(l.p.y<.1)l.p.set(R(-24,24),R(34,44),R(-45,40)); M.compose(l.p,Qt.setFromEuler(E.set(t*1.7+l.a,t+l.a,Math.sin(t*2+l.a),'XYZ')),V(1,1,1)); this.lm.setMatrixAt(i,M); }); this.lm.instanceMatrix.needsUpdate=true; }
}
