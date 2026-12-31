// Rainforest: ivy, moss vines, ferns, broad leaves, trees, lianas. All instanced, all moving in the wind.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {R,U,fbm,noise,clamp,lerp,smooth,seed} from './util.js';
import {grow,woodGeo,leafGeo} from './trees.js';
import {route,LOG,POND,VC,RAV,MK} from './route.js';
import {H,HL,TW,TOP,cx,W,wallD,toTrail,trail,sampler,rockGeo} from './terrain.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), UP=V(0,1,0);
// sway: GLSL for how far each vertex moves (metres)
export function foliage(map,sway,{dew=0,rough=.55,trans=1,vc=false}={}){
  const m=new THREE.MeshStandardMaterial({map,alphaTest:.42,side:THREE.DoubleSide,roughness:rough,vertexColors:vc});
  m.onBeforeCompile=s=>{ s.uniforms.uT=U.uT;
    s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      { vec3 o=vec3(0.);
      #ifdef USE_INSTANCING
      o=instanceMatrix[3].xyz;
      #endif
      float k=${sway}; float ph=o.x*.31+o.z*.27; float gust=.55+.45*sin(uT*.37+o.x*.05+o.z*.04);
      transformed.x+=k*gust*(sin(uT*1.15+ph+position.y*.4)+.35*sin(uT*3.7+ph*3.+position.x*2.));
      transformed.z+=k*gust*(.7*cos(uT*.93+ph*1.3+position.y*.3)+.3*sin(uT*4.3+ph*2.+position.y*2.)); }`);
    s.fragmentShader='uniform float uT;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'))
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      { vec3 L=directLight.direction; reflectedLight.directSpecular*=.22; reflectedLight.indirectSpecular*=.45; float back=pow(saturate(dot(-geometryViewDir,L)),3.)*1.1+.30;
      reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.15,1.2,.45)*back*${(trans*.36).toFixed(3)};
      ${dew?`vec2 c=vMapUv*${dew.toFixed(1)}; vec2 id=floor(c); vec2 f=fract(c)-.5; float h=fract(sin(dot(id,vec2(41.3,289.1)))*43758.5);
      vec2 j=vec2(h,fract(h*57.))*.5-.25; float tw=pow(.5+.5*sin(uT*(1.+h*2.)+h*90.+vViewPosition.x*3.),6.);
      reflectedLight.directSpecular+=directLight.color*step(.90,h)*smoothstep(.17,.03,length(f-j))*(.12+1.6*tw)*smoothstep(30.,4.,length(vViewPosition));`:''} }`); };
  m.customProgramCacheKey=()=>'fol'+sway+dew+trans; return m;
}
const card=(w,h,m,nrm)=>{ const g=new THREE.PlaneGeometry(w,h); if(m)g.applyMatrix4(m); if(nrm){ const n=g.attributes.normal; for(let i=0;i<4;i++)n.setXYZ(i,nrm.x,nrm.y,nrm.z); } return g; };
const mat4=(p,e,s=V(1,1,1))=>new THREE.Matrix4().compose(p,new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)),s);
function strip(w,h,seg,fn){ const g=new THREE.PlaneGeometry(w,h,1,seg),p=g.attributes.position; for(let i=0;i<p.count;i++){ const v=V().fromBufferAttribute(p,i); fn(v,g.attributes.uv.getY(i)); p.setXYZ(i,v.x,v.y,v.z); } return g; }
const colors=(g,f)=>{ const p=g.attributes.position,a=new Float32Array(p.count*3); for(let i=0;i<p.count;i++){ const c=f(p.getX(i),p.getY(i),p.getZ(i)); a.set([c,c,c],i*3); } g.setAttribute('color',new THREE.BufferAttribute(a,3)); return g; };
// Copies are gathered, then split into blocks of forest. Each block swaps to a lighter model far away
// (cluster level of detail) and tiny plants stop being drawn where you could not see them.
export const CLUSTERS=[];
export class Batch{
  constructor(geo,mat,{shadow=true,layer=0,chunk=32,low=null,near=34,far=185}={}){ Object.assign(this,{geo,mat,shadow,layer,chunk,low,near,far,L:new Map}); }
  add(m,c){ const k=Math.floor(m.elements[14]/this.chunk)*1000+Math.floor(m.elements[12]/this.chunk); (this.L.get(k)||this.L.set(k,[]).get(k)).push([m,c]); }
  build(sc){ for(const l of this.L.values()){ const mk=g=>{ const im=new THREE.InstancedMesh(g,this.mat,l.length); im.castShadow=this.shadow; im.receiveShadow=true; im.layers.set(this.layer); sc.add(im); return im; }; const hi=mk(this.geo); l.forEach(([m,c],i)=>{ hi.setMatrixAt(i,m); hi.setColorAt(i,c||WHITE); }); hi.computeBoundingSphere(); hi.boundingSphere.radius+=1.5; let lo=null; if(this.low){ lo=mk(this.low); lo.instanceMatrix=hi.instanceMatrix; lo.instanceColor=hi.instanceColor; lo.boundingSphere=hi.boundingSphere; lo.visible=false; } CLUSTERS.push({hi,lo,b:hi.boundingSphere,near:this.near,far:this.far}); } }
}
export function lod(eye,k=1){ for(const c of CLUSTERS){ const d=Math.max(0,c.b.center.distanceTo(eye)-c.b.radius*.75); const on=d<c.far*k,h=!c.lo||d<c.near*k; c.hi.visible=on&&h; if(c.lo)c.lo.visible=on&&!h; } }
const WHITE=new THREE.Color(1,1,1);
const tint=(a=.7,b=1.25)=>{ const l=R(a,b); return new THREE.Color(l*R(.85,1.15),l,l*R(.75,1.05)); };
const facing=(p,n,roll,sc)=>{ const z=n.clone(); let y=UP.clone().addScaledVector(z,-z.y); if(y.lengthSq()<.02)y.set(R(-1,1),0,R(-1,1)).addScaledVector(z,0); y.normalize().applyAxisAngle(z,roll); const x=V().crossVectors(y,z).normalize(); y.crossVectors(z,x); return new THREE.Matrix4().makeBasis(x,y,z).scale(V(sc,sc,sc)).setPosition(p); };
const upright=(p,s,ry=R(6.283),tilt=.12)=>mat4(p,[R(-tilt,tilt),ry,R(-tilt,tilt)],V(s,s,s));
export function tube(pts,r,seg,rad=6,rep=1){ const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),seg,1,rad,false),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv; for(let i=0;i<p.count;i++){ const t=uv.getX(i),k=(typeof r==='function'?r(t,Math.atan2(n.getZ(i),n.getX(i))):r)-1; p.setXYZ(i,p.getX(i)+n.getX(i)*k,p.getY(i)+n.getY(i)*k,p.getZ(i)+n.getZ(i)*k); const u=uv.getY(i); uv.setXY(i,u,t*rep); } g.computeVertexNormals(); return g; }
export function plant(scene,T,quality){
  const Q=quality, onBridge=(x,z,m=2)=>(Math.abs(z)<m&&Math.abs(x)<HL+13)||(x>26&&(x>46||route(x,z).e<m*.6-1.4)), solids=[];
  const S=n=>Math.round(n*Q);
  // --- ivy carpet on the cliffs
  const iv=mergeGeometries([card(1.5,1.5,mat4(V(0,0,.10),[0,0,0]),V(0,.25,1).normalize()),card(1.4,1.4,mat4(V(.1,-.1,.22),[-.55,.3,1.2]),V(.15,.45,.9).normalize()),card(1.4,1.4,mat4(V(-.12,.1,.26),[.35,-.62,2.4]),V(-.3,.3,.9).normalize())]);
  const mIvy=foliage(T.ivy,'.035*(1.+position.z*2.)',{dew:46}), bIvy=new Batch(iv,mIvy,{low:card(1.75,1.75,mat4(V(0,0,.16),[0,0,0]),V(0,.3,.95)),near:26});
  // --- hanging vines
  const vg=l=>{ const g=mergeGeometries([0,1.5].map(a=>{ const s=new THREE.PlaneGeometry(.62,l,1,Math.ceil(l*1.3)); s.translate(0,-l/2,0); s.rotateY(a); const n=s.attributes.normal; for(let i=0;i<n.count;i++)n.setXYZ(i,Math.sin(a)*.5,.5,Math.cos(a)*.7); const u=s.attributes.uv; for(let i=0;i<u.count;i++)u.setY(i,u.getY(i)*l/3); return s; })); return g; };
  const mVine=foliage(T.vine,'.035*-position.y',{dew:30}), bV=[4,7,11].map(l=>new Batch(vg(l),mVine));
  const hang=(p,l=R(3)|0,s=R(.8,1.25))=>bV[l].add(mat4(p,[0,R(6.3),0],V(s,s,s)),tint(.7,1.3));
  // --- ferns
  const fr=[]; for(let i=0;i<9;i++){ const a=i*.698+(i%2)*.2,L=i%2?1.05:1.3,out=i%2?.55:.95; const g=strip(.5,1,6,(v,t)=>{ const r=t*L*out,y=L*(t*.95-.75*t*t)*(1.5-out*.45); v.set(v.x*(1-.1*t),y,r); }); g.rotateY(a); const n=g.attributes.normal; for(let j=0;j<n.count;j++)n.setXYZ(j,Math.sin(a)*.35,.88,Math.cos(a)*.35); fr.push(g); }
  const bF=new Batch(mergeGeometries(fr),foliage(T.fern,'.05*length(position.xz)',{dew:40}),{layer:1,near:16,far:62,low:mergeGeometries(fr.filter((_,i)=>i%2===0).map(g=>{const q=new THREE.PlaneGeometry(.62,1.25);q.rotateX(-.95);q.translate(0,.42,.5);const a=Math.atan2(g.attributes.normal.getX(0),g.attributes.normal.getZ(0));q.rotateY(a);for(let i=0;i<4;i++)q.attributes.normal.setXYZ(i,Math.sin(a)*.35,.88,Math.cos(a)*.35);return q}))});
  // --- big wet leaves
  const br=[]; for(let i=0;i<8;i++){ const a=i*.785+R(.3),L=R(1.0,1.6); const g=strip(L*.46,1,6,(v,t)=>{ const st=.25; const r=(st+t*.8)*L*.8,y=L*(.35+t*.75-.85*t*t); v.set(v.x,y-Math.abs(v.x)*.25,r); }); g.rotateY(a); const n=g.attributes.normal; for(let j=0;j<n.count;j++)n.setXYZ(j,Math.sin(a)*.4,.85,Math.cos(a)*.4); br.push(g); }
  const bB=new Batch(mergeGeometries(br),foliage(T.broad,'.045*length(position.xz)',{dew:34,rough:.3}),{layer:1,far:80});
  // --- undergrowth
  const gr=mergeGeometries([0,1.05,2.1].map(a=>{ const g=new THREE.PlaneGeometry(1.1,.8); g.translate(0,.36,0); g.rotateY(a); const n=g.attributes.normal; for(let i=0;i<4;i++)n.setXYZ(i,0,1,0); return g; }));
  const bG=new Batch(gr,foliage(T.grass,'.09*max(position.y,0.)',{dew:40}),{shadow:false,layer:1,far:44});
  const fl=mergeGeometries([[0,0,0],[.22,.1,.1],[-.18,.16,.08],[.05,.26,-.12]].map(([x,y,z],i)=>card(.13,.13,mat4(V(x*.7,y*.8+.5,z),[-.7+i*.2,i*1.7,0]),V(0,.7,.7))));
  const bO=new Batch(fl,foliage(T.flower,'.05*position.y',{trans:.6}),{shadow:false,layer:1,far:60});
  // --- shrubs that fill the forest floor
  const bs=mergeGeometries([...Array(9)].map((_,i)=>{ const a=i*2.4,r=i?.55:0,c=V(Math.cos(a)*r,.55+(i%3)*.28,Math.sin(a)*r); return colors(card(1.5,1.5,mat4(c,[-.6-(i%3)*.3,a,i])  ,V(c.x*.6,.8,c.z*.6).normalize()),(x,y)=>clamp(.45+y*.45,.35,1.1)); }));
  const bS=new Batch(bs,foliage(T.canopy,'.05*max(position.y,0.)',{vc:true,dew:36}),{far:150});
  // --- trees
  const mBark=new THREE.MeshStandardMaterial({map:T.bark[0],normalMap:T.bark[1],roughness:.92}), mCan=foliage(T.canopy,'.03+.05*smoothstep(6.,20.,position.y)',{vc:true});
  const kinds=[{sd:1,h:17,trunk:9,rx:4.8,ry:3.9,r0:.46},{sd:2,h:22,trunk:12.5,rx:5.6,ry:4.2,r0:.58},{sd:3,h:14,trunk:7,rx:4.3,ry:3.4,r0:.38}].map(o=>{ const g=grow(o); return {t:new Batch(woodGeo(g,{sd:o.sd}),mBark,{low:woodGeo(g,{sd:o.sd,q:.45,min:.09}),near:30}),l:new Batch(leafGeo(g,{n:112}),mCan,{low:leafGeo(g,{n:46,s0:3.1,s1:4.1,climb:7}),near:38}),top:g.top}; });
  const spots=[]; const putTree=(x,z,k,s,ry=R(6.3))=>{ const y=Math.min(H(x,z),H(x+.9,z),H(x-.9,z),H(x,z+.9),H(x,z-.9)); const m=mat4(V(x,y-.2,z),[0,ry,0],V(s,s,s)); kinds[k].t.add(m); kinds[k].l.add(m,tint(.75,1.2)); solids.push([x,z,.75*s]); spots.push(kinds[k].top.clone().applyMatrix4(m)); };
  // vines falling out of the crowns, lianas looping tree to tree
  const li=[];
  const part={
  gorge(terrainGeo){
   let take=sampler(terrainGeo);
   seed(101);
  for(let i=0,n=0;i<S(46000)&&n<S(11500);i++){ const s=take(),{p,n:q}=s; if(q.y>.72||p.y<.7||Math.abs(p.z)>118)continue; const w=toTrail(p.x,p.z); if(w.r<1.7&&Math.abs(p.y-w.y)<2.6)continue;
    const fall=p.z<-68&&Math.abs(p.x)<13; const d=fbm(p.z*.13+p.x*.09,p.y*.13+4,3); if(d<(fall?.58:Math.abs(p.z)<14?.30:.39)+R(.1))continue; n++;
    const f=q.clone().add(V(0,.25,0)).normalize(); bIvy.add(facing(p.clone().addScaledVector(q,-.05),f,R(-.7,.7),R(.75,1.75)),tint(.55,1.25)); }
   seed(202);
  for(let i=0,n=0;i<S(9000)&&n<S(520);i++){ const {p,n:q}=take(); if(p.y<9||q.y>.8||q.y<-.2||Math.abs(p.z)>100)continue; const w=toTrail(p.x,p.z); if(w.r<2.6)continue; if(p.y<26&&R()<.7)continue; if(Math.abs(p.z)<2.5&&p.y>25)continue; n++; const o=V(q.x,0,q.z).normalize().multiplyScalar(R(.5,1.2)); hang(p.add(o).add(V(0,.5,0)),p.y<13?0:R(3)|0); }
   seed(303);
  for(let i=0,n=0;i<S(30000)&&n<S(2300);i++){ const {p,n:q}=take(); if(p.y<.5||q.y<.35||Math.abs(p.z)>90)continue; const w=toTrail(p.x,p.z); if(w.r<1.75||onBridge(p.x,p.z,1.6))continue; const near=w.r<5||wallD(p.x,p.z)<TW+7; if(!near&&R()<.7)continue; n++; bF.add(facing(p,V(0,0,1),0,1).identity().multiply(upright(p,R(.7,1.6),R(6.3),q.y<.7?.45:.15)),tint(.7,1.3)); }
   seed(404);
  for(let i=0,n=0;i<S(9000)&&n<S(620);i++){ const {p,n:q}=take(); if(p.y<1||q.y<.5||Math.abs(p.z)>80)continue; const w=toTrail(p.x,p.z); if(w.r<2.2||onBridge(p.x,p.z,2.3))continue; if(w.r>7&&wallD(p.x,p.z)>TW+9&&R()<.75)continue; n++; bB.add(upright(p,R(.7,1.55)),tint(.75,1.3)); }
   seed(505);
  for(let i=0,n=0;i<S(30000)&&n<S(4200);i++){ const {p,n:q}=take(); if(p.y<.25||q.y<.6||Math.abs(p.z)>75)continue; const w=toTrail(p.x,p.z); if(w.r<1.25||onBridge(p.x,p.z,1.1))continue; if(w.r>8&&wallD(p.x,p.z)>TW+14)continue; n++; p.y-=.09; bG.add(upright(p,R(.55,1.25)),tint(.7,1.25)); }
   seed(515);
  for(let i=0,n=0;i<9000&&n<S(330);i++){ const {p,n:q}=take(); if(p.y<1||q.y<.45||Math.abs(p.z)>66)continue; const w=toTrail(p.x,p.z); if(w.r<1.5||onBridge(p.x,p.z,2.6))continue; if(w.r>6&&wallD(p.x,p.z)>TW+8)continue; n++; const c=[0xffffff,0xffc0d8,0xffe9a8,0xe6c8ff][R(4)|0]; bO.add(upright(p,R(.8,1.5)),new THREE.Color(c)); }
   seed(525);
  for(let i=0,n=0;i<S(9000)&&n<S(900);i++){ const {p,n:q}=take(); if(p.y<28||q.y<.55||Math.abs(p.z)>115||onBridge(p.x,p.z,3))continue; if(toTrail(p.x,p.z).r<3.4||(Math.abs(p.x)<9&&p.z<-70))continue; n++; bS.add(upright(p,R(.7,2.1)),tint(.6,1.15)); }
  seed(616); putTree(-27.5,-6.5,0,.95,1); putTree(-26,8,1,.85,2); putTree(29,-7,1,.8,3.4); putTree(33,14,0,1,.6); putTree(-33,-1.5+5,2,1.1);
  for(let i=0,n=0;i<6000&&n<S(170);i++){ const z=R(-112,112),sd=R()<.5?-1:1,d=TW+1.6+Math.pow(R(),1.7)*42,x=cx(z)+sd*(W(z)+d); if(Math.abs(z)<5.5&&Math.abs(x)<HL+16)continue; if(z<-68&&Math.abs(x)<12)continue; if(toTrail(x,z).r<4)continue; const e=.8; if(Math.abs(H(x+e,z)-H(x-e,z))+Math.abs(H(x,z+e)-H(x,z-e))>2.6)continue; const g=d<16?4.6:3.6; if(x>24&&route(x,z).e<1.6)continue; if(solids.some(s=>(s[0]-x)**2+(s[1]-z)**2<g*g))continue; putTree(x,z,R(3)|0,R(.75,1.3)); n++; }
  seed(717); for(const p of spots)if(Math.abs(p.z)<85&&wallD(p.x,p.z)<TW+16)for(let i=0;i<4;i++){ const q=p.clone().add(V(R(-4,4),R(-1.5,.5),R(-4,4))); if(Math.abs(q.z)<2.2)q.z+=q.z<0?-2:2; hang(q,R()<.6?1:2); }
  li.length=0; for(let i=0;i<spots.length;i++)for(let j=i+1;j<spots.length&&li.length<34;j++){ const a=spots[i],b=spots[j],d=a.distanceTo(b); if(d>13||Math.abs(a.z)>75||wallD(a.x,a.z)>TW+14)continue; const m=a.clone().lerp(b,.5); m.y-=R(3,6.5); m.x+=R(-1,1); const q=t=>a.clone().lerp(b,t).setY(lerp(a.y,b.y,t)-Math.sin(t*Math.PI)*(a.y/2+b.y/2-m.y)); li.push(tube([0,.2,.4,.6,.8,1].map(q),t=>.05+.018*Math.sin(t*60),26,5,14)); for(let k=1;k<4;k++)if(R()<.6)hang(q(k/4),0,.8); }
  },
  east(eastGeo){
  const tk=sampler(eastGeo), clear=(x,z)=>(x>38&&x<64&&Math.abs(z-LOG.zc(x))<3.3)||Math.hypot(x-POND[0],z-POND[1])<4.6||Math.abs(x-RAV(z))<4.6||(x>137&&x<156&&Math.abs(z-8)<3.6), vil=(x,z)=>Math.hypot(x-VC[0],z-VC[1]);
    seed(1101); const E=[]; for(let i=0,n=0;i<9000&&n<S(235);i++){ const x=R(47,228),z=R(-52,64),e=route(x,z).e; if(e<1.9||e>34||R()<(e-6)/42||clear(x,z))continue; if(E.some(q=>(q[0]-x)**2+(q[1]-z)**2<15))continue; E.push([x,z]); putTree(x,z,R(3)|0,R(.85,1.4)); n++; }
    seed(1102); for(let i=0,n=0;i<40000&&n<S(1500);i++){ const {p,n:q}=tk(),e=route(p.x,p.z).e; if(e<-1.5||e>12||q.y<.35||clear(p.x,p.z)||(e<0&&R()<.6))continue; n++; bF.add(upright(p,R(.75,1.7),R(6.3),q.y<.7?.45:.15),tint(.7,1.3)); }
    seed(1103); for(let i=0,n=0;i<30000&&n<S(420);i++){ const {p,n:q}=tk(),e=route(p.x,p.z).e; if(e<-.6||e>9||q.y<.4||clear(p.x,p.z))continue; n++; bB.add(upright(p,R(.8,1.8)),tint(.75,1.3)); }
    seed(1104); for(let i=0,n=0;i<50000&&n<S(3600);i++){ const {p,n:q}=tk(),e=route(p.x,p.z).e; if(e>5||q.y<.5||clear(p.x,p.z)||R()<(-e-1.4)/3||(vil(p.x,p.z)<24&&R()<.8))continue; n++; p.y-=.09; bG.add(upright(p,R(.5,1.15)),tint(.7,1.25)); }
    seed(1105); for(let i=0,n=0;i<30000&&n<S(700);i++){ const {p,n:q}=tk(),e=route(p.x,p.z).e; if(e<.8||e>30||q.y<.4||clear(p.x,p.z))continue; n++; bS.add(upright(p,R(.8,2.2)),tint(.6,1.15)); }
    seed(1106); for(let i=0,n=0;i<30000&&n<S(260);i++){ const {p,n:q}=tk(),e=route(p.x,p.z).e; if(e<-1.4||e>4||q.y<.5||clear(p.x,p.z))continue; n++; bO.add(upright(p,R(.8,1.5)),new THREE.Color([0xffffff,0xffc0d8,0xffe9a8,0xe6c8ff][R(4)|0])); }
    seed(1107); for(let i=0,n=0;i<40000&&n<S(2300);i++){ const {p,n:q}=tk(),e=route(p.x,p.z).e; if(q.y>.74||(e<.5&&Math.abs(p.x-RAV(p.z))>6)||p.y<21)continue; if(fbm(p.z*.15,p.x*.15,3)<.40)continue; n++; bIvy.add(facing(p,q.clone().add(V(0,.35,0)).normalize(),R(-.7,.7),R(.8,1.8)),tint(.55,1.25)); }
    for(let i=0,n=0;i<900&&n<300;i++){ const x=R(39.5,62.4),a=R(-1.45,1.45),r=LOG.r+.95; n++; const nn=V(R(-.3,.3),Math.cos(a),Math.sin(a)).normalize(); bIvy.add(facing(V(x,LOG.y+1.75+Math.cos(a)*r*.93,LOG.zc(x)+Math.sin(a)*r),nn,R(-.7,.7),R(.6,1.3)),tint(.6,1.2)); if(R()<.18)bF.add(upright(V(x,LOG.y+1.75+Math.cos(a*.5)*r*.95,LOG.zc(x)+Math.sin(a*.5)*r),R(.5,.9)),tint()); }
    seed(1108); for(const p of spots)if(p.x>46&&route(p.x,p.z).e<9)for(let i=0;i<4;i++){ const q=p.clone().add(V(R(-4,4),R(-1.5,.5),R(-4,4))); if(route(q.x,q.z).e>-.6)hang(q,R()<.6?1:2); }
    for(let i=0;i<26;i++){ const s=i%2?1:-1,x=s>0?62.6:39.4; hang(V(x+R(-.2,.2),LOG.y+4.3+R(-.4,.3),LOG.zc(x)+R(-2.4,2.4)),0,R(.3,.62)); }
  },
  market(mkGeo){
    { const tk=sampler(mkGeo),canal=z=>z<MK.zs+1.2&&z>MK.zn-1.2,go=(sd,n,tries,f)=>{ seed(sd); for(let i=0,c=0;i<tries&&c<S(n);i++){ const {p,n:q}=tk(),e=route(p.x,p.z).e; if(canal(p.z)||p.y<29)continue; if(f(p,q,e))c++; } };
      seed(1201); const E2=[]; for(let i=0,n=0;i<9000&&n<S(185);i++){ const x=R(70,250),z=R(-182,-24),e=route(x,z).e; if(e<2||e>36||R()<(e-7)/40||canal(z)||(z>-60&&x>118))continue; if(E2.some(q=>(q[0]-x)**2+(q[1]-z)**2<17))continue; E2.push([x,z]); putTree(x,z,R(3)|0,R(.85,1.35)); n++; }
      go(1202,850,30000,(p,q,e)=>{ if(e<-1.2||e>11||q.y<.35||(p.z<MK.z1&&e<.6))return 0; bF.add(upright(p,R(.75,1.7),R(6.3),q.y<.7?.45:.15),tint(.7,1.3)); return 1; });
      go(1203,230,20000,(p,q,e)=>{ if(e<-.4||e>9||q.y<.4||(p.z<MK.z1&&e<.6))return 0; bB.add(upright(p,R(.8,1.7)),tint(.75,1.3)); return 1; });
      go(1204,1500,40000,(p,q,e)=>{ if(e>5||e<-2.4||q.y<.5||(p.z<MK.z1&&e<.3))return 0; p.y-=.09; bG.add(upright(p,R(.5,1.15)),tint(.7,1.25)); return 1; });
      go(1205,520,20000,(p,q,e)=>{ if(e<.9||e>30||q.y<.4)return 0; bS.add(upright(p,R(.8,2.2)),tint(.6,1.15)); return 1; });
      go(1207,1300,30000,(p,q,e)=>{ if(q.y>.76||e<.4||fbm(p.z*.15,p.x*.15,3)<.40)return 0; bIvy.add(facing(p,q.clone().add(V(0,.35,0)).normalize(),R(-.7,.7),R(.8,1.8)),tint(.55,1.25)); return 1; }); }
  },
  beach(bcGeo){
    { const tk=sampler(bcGeo); seed(1401); for(let i=0,n=0;i<20000&&n<S(620);i++){ const {p,n:q}=tk(); if(p.y<4.6||q.y<.5)continue; n++; bS.add(upright(p,R(.8,2.3)),tint(.7,1.25)); } for(let i=0,n=0;i<20000&&n<S(700);i++){ const {p,n:q}=tk(); if(p.y<2.7||p.y>9||q.y<.5)continue; n++; p.y-=.09; bG.add(upright(p,R(.6,1.2)),tint(.8,1.3)); } const E4=[]; for(let i=0,n=0;i<4000&&n<S(60);i++){ const x=R(1100,1400),z=R(40,116); if(H(x,z)<6.5||E4.some(q=>(q[0]-x)**2+(q[1]-z)**2<26))continue; E4.push([x,z]); putTree(x,z,R(3)|0,R(.6,1.0)); n++; } }
  },
  rail(stGeo){
    for(const[gi,geo]of stGeo.entries()){ const tk=sampler(geo),rail=z=>z>78&&z<107.5; const go=(sd,n,tries,f)=>{ seed(sd+gi*50); for(let i=0,c=0;i<tries&&c<S(n);i++){ const {p,n:q}=tk(),e=route(p.x,p.z).e; if(p.x>312&&Math.abs(p.z-97)<8)continue; if(f(p,q,e))c++; } }, E3=[];
      seed(1301+gi); for(let i=0,n=0;i<6000&&n<S(75);i++){ const x=R(152,342),z=R(44,140); if((x<232)!==(gi===0)||(gi===0&&z<62))continue; const e=route(x,z).e; if(e<2||e>30||R()<(e-8)/36)continue; if(E3.some(q=>(q[0]-x)**2+(q[1]-z)**2<18)||(x>312&&Math.abs(z-97)<9))continue; E3.push([x,z]); putTree(x,z,R(3)|0,R(.85,1.3)); n++; }
      go(1302,380,20000,(p,q,e)=>{ if(e<-1||e>10||q.y<.35||(rail(p.z)&&e<.5))return 0; bF.add(upright(p,R(.75,1.6),R(6.3),q.y<.7?.45:.15),tint(.7,1.3)); return 1; });
      go(1304,700,30000,(p,q,e)=>{ if(e>5||e<-2.6||q.y<.5||(rail(p.z)&&e<.3))return 0; p.y-=.09; bG.add(upright(p,R(.5,1.1)),tint(.7,1.25)); return 1; });
      go(1305,260,20000,(p,q,e)=>{ if(e<.9||e>28||q.y<.4)return 0; bS.add(upright(p,R(.8,2.1)),tint(.6,1.15)); return 1; });
      go(1307,650,20000,(p,q,e)=>{ if(q.y>.76||e<.4||fbm(p.z*.15,p.x*.15,3)<.42)return 0; bIvy.add(facing(p,q.clone().add(V(0,.35,0)).normalize(),R(-.7,.7),R(.8,1.8)),tint(.55,1.25)); return 1; }); }
  },
  // ---- new lands: hills, snow, fort. land(k) gives how many of each plant and where they may stand
  land(geo,o){ const tk=sampler(geo),run=(sd,n,f)=>{ seed(sd); for(let i=0,c=0;i<n*22&&c<S(n);i++){ const {p,n:q}=tk(); if(o.keep&&!o.keep(p.x,p.z,p.y,q.y))continue; if(f(p,q))c++; } }; const E=[];
    if(o.trees){ seed(o.sd+1); for(let i=0,n=0;i<o.trees*40&&n<S(o.trees);i++){ const {p,n:q}=tk(); if(q.y<.72||(o.tree&&!o.tree(p.x,p.z,p.y))||E.some(e=>(e[0]-p.x)**2+(e[1]-p.z)**2<(o.gap||16)))continue; E.push([p.x,p.z]); putTree(p.x,p.z,R(3)|0,R(.55,.95)); n++; } }
    if(o.fern)run(o.sd+2,o.fern,(p,q)=>{ if(q.y<.6)return 0; bF.add(upright(p,R(.7,1.5)),tint(.8,1.3)); return 1; }); if(o.grass)run(o.sd+3,o.grass,(p,q)=>{ if(q.y<.62)return 0; p.y-=.09; bG.add(upright(p,R(.55,1.25)),tint(.8,1.35)); return 1; });
    if(o.bush)run(o.sd+4,o.bush,(p,q)=>{ if(q.y<.5||(o.keepB&&!o.keepB(p.x,p.z)))return 0; bS.add(upright(p,R(.7,1.7)),tint(.7,1.2)); return 1; }); if(o.ivy)run(o.sd+5,o.ivy,(p,q)=>{ if(q.y>.7||fbm(p.z*.15,p.x*.15,3)<.42)return 0; bIvy.add(facing(p,q.clone().add(V(0,.35,0)).normalize(),R(-.7,.7),R(1,2.1)),tint(.6,1.25)); return 1; }); if(o.flower)run(o.sd+6,o.flower,(p,q)=>{ if(q.y<.6)return 0; bO.add(upright(p,R(.8,1.5)),new THREE.Color([0xffffff,0xffc0d8,0xffe9a8,0xe6c8ff][R(4)|0])); return 1; }); }
  };
  const all=[...kinds.flatMap(k=>[k.t,k.l]),bIvy,bS,...bV,bF,bB,bG,bO];
  return {solids,mBark,mCan,mVine,mIvy,vineGeo:vg,into(s){scene=s},
    bush(sc,at){ const g=new THREE.InstancedMesh(bs,bS.mat,at.length*3),f=new THREE.InstancedMesh(bF.geo,bF.mat,at.length*4); let a=0,b=0; for(const[x,y,z,r]of at){ for(let i=0;i<3;i++){ g.setMatrixAt(a,upright(V(x+Math.cos(i*2.1)*r*.42,y-.15,z+Math.sin(i*2.1)*r*.42),r*R(.55,.70))); g.setColorAt(a++,tint(.8,1.2)); } for(let i=0;i<4;i++){ f.setMatrixAt(b,upright(V(x+Math.cos(i*1.6+.5)*r*.8,y,z+Math.sin(i*1.6+.5)*r*.8),R(.8,1.2))); f.setColorAt(b++,tint(.9,1.3)); } } for(const m of[g,f]){ m.frustumCulled=false; m.receiveShadow=true; sc.add(m); } return [g,f]; },
    grow(name,...a){ for(const b of all)b.L=new Map; spots.length=0; li.length=0; part[name](...a); if(li.length){ const m=new THREE.Mesh(mergeGeometries(li),mBark); m.castShadow=m.receiveShadow=true; scene.add(m); } all.forEach(b=>b.build(scene)); }};
}
export function rocks(scene,mat,geoT,Q){ const take=sampler(geoT); seed(818);
  const G=[rockGeo(1),rockGeo(2),rockGeo(3)].map((g,i)=>new Batch(g,mat,{low:rockGeo(i+1,1),near:16})), solids=[];
  const put=(p,s,e)=>G[R(3)|0].add(mat4(p,e,s));
  for(let i=0,n=0;i<20000&&n<150;i++){ const {p,n:q}=take(); if(q.y>.55||p.y<2||p.y>40||Math.abs(p.z)>95)continue; if(toTrail(p.x,p.z).r<4.6||(Math.abs(p.z)<4&&p.y>22)||(p.z<-66&&Math.abs(p.x)<14))continue; n++; const s=R(1.2,3.2); put(p.addScaledVector(q,-s*.35),V(s*R(.7,1.1),s*R(.9,1.7),s*R(.7,1.2)),[R(-.3,.3),R(6.3),R(-.3,.3)]); }
  for(let i=0,n=0;i<20000&&n<190;i++){ const {p,n:q}=take(); if(p.y>1.3||p.y<-1.9||Math.abs(p.z)>100)continue; if(toTrail(p.x,p.z).r<2.6)continue; n++; const s=Math.pow(R(),2)*1.5+.3; put(p.add(V(0,s*.05,0)),V(s*R(.9,1.4),s*R(.6,.9),s*R(.9,1.4)),[R(-.3,.3),R(6.3),R(-.3,.3)]); if(s>.7)solids.push([p.x,p.z,s*.9,p.y+s*.7]); }
  // boulders that split the falls: on the lip, on the ledge and in the plunge pool
  for(const[x,y,z,s]of[[-2.75,40.35,-80.3,.95],[1.9,40.35,-80.4,.9],[-5.6,40.35,-80.4,.8],[5.2,40.35,-80.4,.8],[-8.2,18.3,-73,1.1],[-4.2,18.3,-72.6,1.0],[-.55,18.3,-72.6,1.05],[4.85,18.3,-72.8,.95],[8.1,18.3,-73,1.15],[-7.5,0,-66.5,1.5],[-3.8,-.3,-65,1.2],[4.9,-.2,-65.5,1.5],[8.6,0,-67,1.7],[-11.5,.2,-66,1.9],[12.4,.3,-66.5,2],[.2,-.5,-63,.9]]){ put(V(x,y,z),V(s*1.1,s*.95,s),[R(-.2,.2),R(6.3),R(-.2,.2)]); solids.push([x,z,s,y+s]); }
  for(let i=0;i<22;i++){ const a=i/22*6.283+R(.2),r=R(4.6,5.6),x=POND[0]+Math.cos(a)*r,z=POND[1]+Math.sin(a)*r,s=R(.25,.8); if(Math.abs(x-71.2)<2&&z<14)continue; put(V(x,H(x,z)+s*.05,z),V(s*1.2,s*.8,s),[0,R(6.3),0]); if(s>.45)solids.push([x,z,s,H(x,z)+s*.8]); }
  for(let i=0;i<60;i++){ const x=R(64,152),z=R(-24,24),e=route(x,z).e; if(e<.6||e>4||Math.abs(x-RAV(z))<5)continue; const s=R(.6,1.7); put(V(x,H(x,z)-.1,z),V(s*1.2,s,s),[R(-.3,.3),R(6.3),0]); solids.push([x,z,s,99]); }
  G.forEach(b=>b.build(scene)); return solids; }
