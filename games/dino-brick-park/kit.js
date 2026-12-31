// Shared helpers, materials and a small geometry builder
import * as T from 'three';import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export const {sin,cos,PI,hypot,min,max,abs,atan2,floor,sqrt,exp}=Math,rnd=(a=1,b=0)=>b+Math.random()*(a-b),cl=(v,a=0,b=1)=>min(b,max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
let seed=11;export const sr=()=>(seed=(seed*16807)%2147483647)/2147483647;
export const U={t:{value:0},wet:{value:0},wind:{value:1}};
const TL=new T.TextureLoader();
export const tex=(f,srgb=1,rep=1)=>{const t=TL.load(f);t.wrapS=t.wrapT=rep?T.RepeatWrapping:T.ClampToEdgeWrapping;if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
// noise comes from one small texture, which is much faster than computing it for every pixel
const nz=(()=>{const N=512,C=32,a=new Uint16Array(N*N*4),hv=(i,j,c)=>{const s=Math.sin(((i%c)+c)%c*127.1+((j%c)+c)%c*311.7+c)*43758.5453;return s-Math.floor(s)},v=(x,y,c)=>{const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);const p=hv(i,j,c)*(1-f)+hv(i+1,j,c)*f,q=hv(i,j+1,c)*(1-f)+hv(i+1,j+1,c)*f;return p*(1-g)+q*g};for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*C,w=y/N*C,k=(y*N+x)*4,b=v(u,w,C);a[k]=T.DataUtils.toHalfFloat(b);a[k+1]=T.DataUtils.toHalfFloat(b*.5+v(u*2,w*2,64)*.25+v(u*4,w*4,128)*.125+v(u*8,w*8,256)*.0625);a[k+3]=15360}const t=new T.DataTexture(a,N,N,T.RGBAFormat,T.HalfFloatType);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return{value:t}})();
U.nz=nz;
export const NOISE=`uniform sampler2D tNz;float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){return texture2D(tNz,p/32.).r;}float fbm(vec2 p){return texture2D(tNz,p/32.).g;}`;
// weathering: dirt near the ground, streaks, and a wet look in rain
function weather(m,grime=1){m.onBeforeCompile=s=>{s.uniforms.uWet=U.wet;s.uniforms.tNz=U.nz;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;').replace('#include <fog_vertex>','#include <fog_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;uniform float uWet;\n'+NOISE).replace('#include <color_fragment>',`#include <color_fragment>
 {float n=fbm(vWp.xz*.35+vWp.y*.5);float g=${grime.toFixed(2)}*(1.-smoothstep(0.,1.6+n*1.4,vWp.y));diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.4,.3),g*.75);
 float st=smoothstep(.52,.8,vn(vec2((vWp.x+vWp.z)*1.7,vWp.y*.12)));diffuseColor.rgb*=1.-st*.3*${grime.toFixed(2)};diffuseColor.rgb*=.86+.28*n;diffuseColor.rgb*=1.-uWet*.32;}`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.22,uWet*.75);')};m.customProgramCacheKey=()=>'w'+grime;return m}
export const M={};
export function materials(){const S=o=>new T.MeshStandardMaterial({vertexColors:true,...o});
 M.conc=weather(S({map:tex('concrete.jpg'),normalMap:tex('concrete_n.jpg',0),roughness:.88}));M.conc.uv=4;
 M.plain=weather(S({map:tex('concrete.jpg'),roughness:.8}),.5);M.plain.uv=9;
 M.metal=weather(S({map:tex('metal.jpg'),roughness:.48,metalness:.55}),.35);M.metal.uv=3;
 M.wood=weather(S({map:tex('planks.jpg'),roughness:.8}),.6);M.wood.uv=2.4;
 M.lamp=new T.MeshBasicMaterial({vertexColors:true});
 M.glass=new T.MeshStandardMaterial({color:0x9fc4c0,roughness:.05,metalness:0,transparent:true,opacity:.22,side:2,depthWrite:false,envMapIntensity:1.6});
 M.plastic=new T.MeshStandardMaterial({vertexColors:true,roughness:.27});
 M.rubber=S({roughness:.9});M.straw=weather(S({map:tex('dirt.jpg'),normalMap:tex('dirt_n.jpg',0),roughness:.95}),.3);M.straw.uv=1.6;M.clean=S({roughness:.32});M.straw.color.setRGB(2.3,2.1,1.7);M.rock=weather(S({map:tex('concrete.jpg'),normalMap:tex('dirt_n.jpg',0),roughness:.95}),.8);M.rock.uv=2.2;M.glow=new T.MeshStandardMaterial({color:0x2a7a3c,emissive:0x2fff6a,emissiveIntensity:.32,transparent:true,opacity:.26,roughness:.1,depthWrite:false});M.chrome=S({roughness:.18,metalness:1})}
/* geometry */
const C=new T.Color(),D=new T.Object3D();
export function norm(g,c='#fff'){if(g.index)g=g.toNonIndexed();const n=g.attributes.position.count;if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));for(const k in g.attributes)if(!['position','normal','uv','color'].includes(k))g.deleteAttribute(k);g.morphAttributes={};if(!g.attributes.color){C.set(c);const a=new Float32Array(n*3);for(let i=0;i<n;i++)C.toArray(a,i*3);g.setAttribute('color',new T.BufferAttribute(a,3))}return g}
function boxUV(g,s){const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){const x=abs(n.getX(i)),y=abs(n.getY(i)),z=abs(n.getZ(i));let a,b;if(y>x&&y>z){a=p.getX(i);b=p.getZ(i)}else if(x>z){a=p.getZ(i);b=p.getY(i)}else{a=p.getX(i);b=p.getY(i)}u.setXY(i,a/s,b/s)}}
export class Build{constructor(m){this.g=new Map();this.m=m||new T.Matrix4()}
 add(mat,g,c,x=0,y=0,z=0,ry=0,rx=0,rz=0){D.position.set(x,y,z);D.rotation.set(rx,ry,rz,'YXZ');D.scale.setScalar(1);D.updateMatrix();g=norm(g,c);g.applyMatrix4(D.matrix);g.applyMatrix4(this.m);(this.g.get(mat)||this.g.set(mat,[]).get(mat)).push(g);return this}
 box(mat,w,h,d,c,x=0,y=0,z=0,ry=0,rx=0,rz=0){return this.add(mat,new T.BoxGeometry(w,h,d).translate(0,h/2,0),c,x,y,z,ry,rx,rz)}
 rb(mat,w,h,d,c,x=0,y=0,z=0,r=.05,ry=0,rx=0,rz=0){return this.add(mat,new RoundedBoxGeometry(w,h,d,2,min(r,w/2.01,h/2.01,d/2.01)),c,x,y,z,ry,rx,rz)}
 cyl(mat,r,h,c,x=0,y=0,z=0,s=12,r2=r){return this.add(mat,new T.CylinderGeometry(r2,r,h,s).translate(0,h/2,0),c,x,y,z)}
 rod(mat,a,b,r,c,s=6){const A=new T.Vector3(...a),B=new T.Vector3(...b),L=A.distanceTo(B),g=new T.CylinderGeometry(r,r,L,s,1,true);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize()));return this.add(mat,g,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)}
 done(parent,shadow=1){const o=new T.Group();for(const[m,l]of this.g){const g=mergeGeometries(l);if(m.uv)boxUV(g,m.uv);const q=new T.Mesh(g,m);q.castShadow=!!shadow&&m!=M.glass&&m!=M.lamp;q.receiveShadow=m!=M.lamp;o.add(q)}parent?.add(o);return o}}
export function label(lines,w,h,{bg='#e8b417',fg='#14110a',border=1,px=512,stripes=0}={}){const c=document.createElement('canvas');c.width=px;c.height=px*h/w|0;const g=c.getContext('2d'),H=c.height;g.fillStyle=bg;g.fillRect(0,0,px,H);
 if(stripes){const s=H*.16;g.save();g.beginPath();g.rect(0,H-s,px,s);g.clip();g.fillStyle='#14110a';for(let x=-s;x<px+s;x+=s*2){g.beginPath();g.moveTo(x,H);g.lineTo(x+s,H-s);g.lineTo(x+s*2,H-s);g.lineTo(x+s,H);g.fill()}g.restore()}
 if(border){g.strokeStyle=fg;g.lineWidth=6;g.strokeRect(10,10,px-20,H-20)}g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';const k=stripes?.8:1,tot=lines.reduce((a,l)=>a+l[1],0);let y=H*k/2-tot*H*k*.5;for(const[t,s]of lines){let f=s*H*k*.86;g.font=`700 ${f}px "Barlow Condensed",sans-serif`;while(g.measureText(t).width>px*.9)g.font=`700 ${f-=3}px "Barlow Condensed",sans-serif`;g.fillText(t,px/2,y+s*H*k/2);y+=s*H*k}
 g.globalAlpha=.13;for(let i=0;i<260;i++){g.fillStyle=i%2?'#000':'#6b4a2a';g.fillRect(rnd(px),rnd(H),rnd(9,1),rnd(5,1))}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,roughness:.6,metalness:.1}));o.receiveShadow=true;return o}
