// Loads the supplied dinosaur models, finds their brick pieces (legs, arms, jaw, wings) and moves each one
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {U,PI,min,max,abs,rnd} from './kit.js';
globalThis.createImageBitmap=undefined;const GL=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/* aL: leg or arm piece = weight, step phase, hinge height, hinge depth.  aX: wing weight, jaw weight */
const DEF=`uniform float uP,uA,uK,uH,uT2,uB,uJ,uRr;uniform vec2 uJp;attribute vec4 aL;attribute vec2 aX;
vec3 rx(vec3 p,float a,float y0,float z0){float c=cos(a),s=sin(a);p.y-=y0;p.z-=z0;return vec3(p.x,p.y*c-p.z*s+y0,p.y*s+p.z*c+z0);}
vec3 dino(vec3 p){vec3 q=p;float body=1.-min(1.,aL.x*1.5);
if(aX.y>0.)q=rx(q,uJ*.5*aX.y,uJp.x,uJp.y);
if(uK<1.5){float amp=uK<.5?.62:.46;float a=uP+aL.y;q=rx(q,-sin(a)*uA*aL.x*amp,aL.z,aL.w);q.y+=max(0.,cos(a))*uA*step(.8,aL.x)*uH*.1;
 q.y+=body*(abs(sin(uP))*uA*uH*.035+sin(uT2*1.6)*.0035);q.x+=body*cos(uP)*uA*.012;}
if(aX.x>0.){float w=max(0.,abs(p.x)-.05);q.y+=aX.x*(w*sin(uP)*.8-w*w*.35);q.z-=aX.x*w*abs(cos(uP))*.1;}
if(uK>2.5&&uK<3.5)q.y-=sin(uP)*.03;
if(uK>3.5){q.x+=sin(uP-p.z*6.)*.08*(.55-p.z)*(1.-aX.x);}
else{float t=max(0.,-p.z-.1);float sw=(sin(uT2*1.5+p.z*5.)*.8+sin(uP+p.z*4.)*uA*.9);q.x+=sw*t*t*1.15;q.y+=sin(uT2*1.1+p.z*4.)*t*t*.35;
 float h=max(0.,p.z-.14)*(1.-step(.3,aL.x));q.x+=(sin(uT2*.7)*.75+sin(uT2*1.9)*.18)*h*h;q.y+=(sin(uT2*.9)*.45-sin(uP*2.)*uA*.12)*h*h;float hb=max(0.,p.z-.08)*(1.-step(.3,aL.x));q.y-=uB*hb*hb*3.*uH;q.z-=max(0.,uB)*hb*hb*.6;}
return q;}`;
/* ---------- find the pieces ---------- */
function pieces(P,I,ok){const n=P.length/3,r=new Int32Array(n);for(let i=0;i<n;i++)r[i]=i;const f=i=>{while(r[i]!=i)i=r[i]=r[r[i]];return i},m=new Map();for(let i=0;i<n;i++){const k=Math.round(P[i*3]*3000)*1e8+Math.round(P[i*3+1]*3000)*1e4+Math.round(P[i*3+2]*3000);if(m.has(k))r[f(i)]=f(m.get(k));else m.set(k,i)}
 for(let i=0;i<I.length;i+=3){const a=I[i],b=I[i+1],c=I[i+2];if(ok&&!(ok(a)&&ok(b)&&ok(c)))continue;r[f(a)]=f(b);r[f(b)]=f(c)}const C=new Map();for(let i=0;i<n;i++){if(ok&&!ok(i))continue;const k=f(i);let c=C.get(k);if(!c)C.set(k,c={v:[],a:[9,9,9],b:[-9,-9,-9]});c.v.push(i);for(let q=0;q<3;q++){const x=P[i*3+q];c.a[q]=min(c.a[q],x);c.b[q]=max(c.b[q],x)}}return[...C.values()]}
function rig(G,H,kind){const P=G.attributes.position.array,I=G.index.array,n=P.length/3,L=new Float32Array(n*4),X=new Float32Array(n*2),C=pieces(P,I);let jaw=[.3,.3],legs=0;const quad=kind=='q';
 const phase=(x,z)=>(x<0?PI:0)+(quad&&z>.06?PI:0),leg=(v,w,x,hy,hz,z)=>{L[v*4]=w;L[v*4+1]=phase(x,z);L[v*4+2]=hy;L[v*4+3]=hz};
 if(kind=='s'||kind=='f'){for(const c of C)if(max(abs(c.a[0]),c.b[0])>.18)for(const v of c.v)X[v*2]=1;if(kind=='f'&&C.length<3)for(let v=0;v<n;v++)X[v*2]=1}
 let head=null;for(const c of C)if((c.a[2]+c.b[2])/2>.28&&c.v.length>150&&(!head||c.b[1]>head.b[1]))head=c;
 for(const c of C){const cx=(c.a[0]+c.b[0])/2,cy=(c.a[1]+c.b[1])/2,cz=(c.a[2]+c.b[2])/2,dz=c.b[2]-c.a[2],dy=c.b[1]-c.a[1];
  if(head&&c!=head&&!X[c.v[0]*2]&&cz>.3&&dz>.07&&dy<.2&&cy<(head.a[1]+head.b[1])/2-.01&&c.a[1]>H*.35&&c.v.length>40&&abs(cx)<.03&&c.b[2]>.405){for(const v of c.v)X[v*2+1]=1;jaw=[c.b[1]-.01,c.a[2]+.015];continue}
  if(kind=='s'||X[c.v[0]*2])continue;
  if(c.a[1]<.045&&dy>.1&&dz<(quad?.2:.36)&&c.b[1]<H*.85){legs++;const pair=c.a[0]<-.03&&c.b[0]>.03&&abs(cx)<.05;for(const v of c.v){const x=pair?P[v*3]:cx;leg(v,1,x,c.b[1]-dy*.14,cz-.01,cz)}}
  else if(c.a[1]>.03&&dy<.26&&dz<.26&&cz>.12&&cz<.38&&c.b[1]<H*.72&&c.v.length>60&&(abs(cx)>.02||c.b[0]-c.a[0]>.13)&&!quad){for(const v of c.v)leg(v,.45,P[v*3]<0?1:-1,c.b[1]-.02,c.a[2]+.03,cz)}}
 // legs moulded into the body: cut below the belly, each foot found there becomes one leg
 if(!legs&&kind!='s'&&kind!='f'){let best=null,cut=0;for(const want of quad?[4,3,2]:[2]){for(let y=H*.55;y>H*.06;y-=H*.02){const s=pieces(P,I,i=>P[i*3+1]<y).filter(c=>c.a[1]<.06&&c.b[1]-c.a[1]>H*.05&&c.v.length>8&&max(abs(c.a[2]),abs(c.b[2]))<.42);if(s.length>=want){best=s;cut=y;break}}if(best)break}
  if(best){const bl=H*.13;for(const c of best){const cx=(c.a[0]+c.b[0])/2,cz=(c.a[2]+c.b[2])/2;for(const v of c.v){const y=P[v*3+1],w=min(1,max(0,(cut+bl*.2-y)/bl));leg(v,w*w*(3-2*w)*.85,cx,cut+bl*.3,cz,cz)}}legs=best.length}}
 // loose toes and claws follow the nearest leg
 const feet=[];for(let v=0;v<n;v++)if(L[v*4]>.8&&P[v*3+1]<.07)feet.push(v);if(feet.length&&kind!='f')for(const c of C)if(c.a[1]<.08&&c.b[1]-c.a[1]<=.1&&L[c.v[0]*4]==0){const x=(c.a[0]+c.b[0])/2,z=(c.a[2]+c.b[2])/2;let b=0,m=9;for(let i=0;i<feet.length;i+=3){const v=feet[i],q=(P[v*3]-x)**2+(P[v*3+2]-z)**2;if(q<m){m=q;b=v}}if(m<.02)for(const v of c.v)for(let j=0;j<4;j++)L[v*4+j]=L[b*4+j]}
 G.setAttribute('aL',new T.BufferAttribute(L,4));G.setAttribute('aX',new T.BufferAttribute(X,2));return{jaw,legs,rig:C.length}}
// lighter copy for far away
function coarse(G,s){const P=G.attributes.position.array,I=G.index.array,m=new Map(),r=new Uint32Array(P.length/3);for(let i=0;i<r.length;i++){const L=G.attributes.aL.array[i*4+1]|0,k=(Math.round(P[i*3]/s)+500)*1e7+(Math.round(P[i*3+1]/s)+500)*1e4+(Math.round(P[i*3+2]/s)+500)*8+L;if(m.has(k))r[i]=m.get(k);else{m.set(k,i);r[i]=i}}const o=[];for(let i=0;i<I.length;i+=3){const a=r[I[i]],b=r[I[i+1]],c=r[I[i+2]];if(a!=b&&b!=c&&a!=c)o.push(a,b,c)}const g=new T.BufferGeometry();for(const k in G.attributes)g.setAttribute(k,G.attributes[k]);g.setIndex(o);g.boundingSphere=G.boundingSphere;return g}
// models whose parts are named: each leg, arm, wing and jaw moves on its own hinge
function rigN(G,H,kind,R){const P=G.attributes.position.array,n=P.length/3,L=new Float32Array(n*4),X=new Float32Array(n*2);let jaw=[.3,.3],legs=0;const jb=[9,-9];
 for(const[t,a,b]of R){let x=0,y0=9,y1=-9,z0=9,z1=-9;for(let v=a;v<b;v++){x+=P[v*3]/(b-a);y0=min(y0,P[v*3+1]);y1=max(y1,P[v*3+1]);z0=min(z0,P[v*3+2]);z1=max(z1,P[v*3+2])}const cz=(z0+z1)/2;
  if(t=='leg'){legs++;const ph=(x<0?PI:0)+(kind=='q'&&cz>0?PI:0),hy=y1-(y1-y0)*.16;for(let v=a;v<b;v++){L[v*4]=1;L[v*4+1]=ph;L[v*4+2]=hy;L[v*4+3]=cz}}
  else if(t=='arm')for(let v=a;v<b;v++){L[v*4]=.45;L[v*4+1]=x<0?1:-1;L[v*4+2]=y1-.02;L[v*4+3]=z0+.03}
  else if(t=='wing')for(let v=a;v<b;v++)X[v*2]=1;
  else if(t=='jaw'){jb[0]=min(jb[0],z0);jb[1]=max(jb[1],y1);for(let v=a;v<b;v++)X[v*2+1]=1}}
 if(jb[0]<9)jaw=[jb[1]-.015,jb[0]+.02];G.setAttribute('aL',new T.BufferAttribute(L,4));G.setAttribute('aX',new T.BufferAttribute(X,2));return{jaw,legs,rig:R.length}}
export async function proto(d,b64){const g=await GL.parseAsync(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer,'');g.scene.updateMatrixWorld(true);const L=[],rot=new T.Matrix4().makeRotationY(d.yaw),v=new T.Vector3(),n=new T.Vector3(),M=new T.Matrix4(),NM=new T.Matrix3(),mats=[];
 g.scene.traverse(o=>{if(!o.isMesh)return;M.multiplyMatrices(rot,o.matrixWorld);NM.getNormalMatrix(M);const a=o.geometry.attributes,c=a.position.count,p=new Float32Array(c*3),q=new Float32Array(c*3),u=new Float32Array(c*2);for(let i=0;i<c;i++){v.fromBufferAttribute(a.position,i).applyMatrix4(M).toArray(p,i*3);if(a.normal)n.fromBufferAttribute(a.normal,i).applyMatrix3(NM).normalize().toArray(q,i*3);if(a.uv){u[i*2]=a.uv.getX(i);u[i*2+1]=a.uv.getY(i)}}
  const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(p,3));G.setAttribute('normal',new T.BufferAttribute(q,3));G.setAttribute('uv',new T.BufferAttribute(u,2));G.setIndex([...o.geometry.index.array]);let m=mats.indexOf(o.material);if(m<0)m=mats.push(o.material)-1;L.push([m,G,o.name.split('_')[0]])});
 L.sort((a,b)=>a[0]-b[0]);const all=mergeGeometries(L.map(l=>l[1]));all.computeBoundingBox();const H=all.boundingBox.max.y,r=(()=>{let o=0;const R=L.map(([,g,t])=>{const a=o;o+=g.attributes.position.count;return[t,a,o]}),named=/^new-/.test(d.f)&&R.some(q=>q[0]!='body');if(!named)return rig(all,H,d.kind);const N=rigN(all,H,d.kind,R);if(d.kind=='s'){const x=all.attributes.aX.array,k=x.slice(),j=N.jaw;rig(all,H,'s');const y=all.attributes.aX.array;for(let i=1;i<y.length;i+=2)y[i]=k[i];N.jaw=j}return N})();const sph=new T.Sphere(new T.Vector3(0,H/2,0),1.15),parts=[];
 // split the rigged whole back into one mesh per material
 let off=0;mats.forEach((m,k)=>{let c=0;for(const l of L)if(l[0]==k)c+=l[1].index.count;const G=new T.BufferGeometry();for(const q in all.attributes)G.setAttribute(q,all.attributes[q]);G.setIndex(Array.from(all.index.array.subarray(off,off+c)));G.boundingSphere=sph;off+=c;if(m.map)m.map.anisotropy=8;parts.push({G,lo:coarse(G,.02),m})});
 d.H0=H;d.parts=parts;d.jaw=r.jaw;d.legs=r.legs;return d}
export function spawn(P,S,{hue=0,sat=1,val=1,size=1}={}){const d={...P,proto:P,len:P.len*size,size,hue,U:{uP:{value:rnd(6)},uA:{value:0},uK:{value:{b:0,q:1,g:2,f:3,s:4}[P.kind]},uH:{value:P.H0},uT2:{value:rnd(9)},uB:{value:0},uJ:{value:0},uJp:{value:new T.Vector2(...P.jaw)}},mats:[]},u=d.U,b=new T.Group();d.hi=new T.Group();d.lo=new T.Group();b.add(d.hi,d.lo);
 const tint={uHu:{value:hue},uSa:{value:new T.Vector2(sat,val)},uHurt:d.hurtU={value:0}};
 for(const p of P.parts){const m=p.m,k=new T.MeshStandardMaterial({map:m.map,color:m.color,roughness:.3,side:2});if(!m.map&&m.color.r>.95&&m.color.g>.95)k.color.set(/spino/.test(d.f)?'#4b4644':/mutadon/.test(d.f)?'#9a7450':'#d8d2c2');
  if(/lux/.test(d.f)){k.emissive=new T.Color(1,1,1);k.emissiveMap=m.map;k.emissiveIntensity=0;d.lux=1}
  k.onBeforeCompile=s=>{Object.assign(s.uniforms,u,tint,{uWet:U.wet});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+DEF).replace('#include <begin_vertex>','vec3 transformed=dino(position);vOb=position;').replace('void main() {','varying vec3 vOb;\nvoid main() {');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uWet,uHu,uHurt;uniform vec2 uSa;varying vec3 vOb;').replace('#include <map_fragment>',`#include <map_fragment>
  {vec3 c=diffuseColor.rgb;float cs=cos(uHu),sn=sin(uHu);vec3 k=vec3(.57735);c=c*cs+cross(k,c)*sn+k*dot(k,c)*(1.-cs);c=mix(vec3(dot(c,vec3(.333))),c,uSa.x)*uSa.y;if(uHurt>.01){float a=sin(vOb.z*70.+sin(vOb.y*40.)*2.+vOb.y*30.);float n=sin(vOb.x*21.+3.)*sin(vOb.z*17.)*sin(vOb.y*23.+1.);c=mix(c,vec3(.36,.03,.025),smoothstep(.86,.95,a)*smoothstep(.12,.3,n)*uHurt);}diffuseColor.rgb=max(c,0.);}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.14,uWet);')};k.customProgramCacheKey=()=>'dino4';
  const z=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:2});z.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+DEF).replace('#include <begin_vertex>','vec3 transformed=dino(position);')};z.customProgramCacheKey=()=>'dino3D';
  for(const[G,o]of[[p.G,d.hi],[p.lo,d.lo]]){const q=new T.Mesh(G,k);q.castShadow=o==d.hi;q.receiveShadow=true;q.customDepthMaterial=z;o.add(q)}d.mats.push(k)}
 d.H=P.H0*d.len;b.scale.setScalar(d.len);d.body=b;d.g=new T.Group();d.g.add(b);d.lo.visible=false;S.add(d.g);return d}
