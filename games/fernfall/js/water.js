// Lagoon and river with live reflections, ripples and foam; split waterfalls; drifting mist; light shafts.
import * as THREE from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {R,U,MIST,FALL,SUN,noise,clamp,smooth,seed} from './util.js';
import {H,cx,W} from './terrain.js';
export const ring=[...Array(10)].map(()=>new THREE.Vector4(0,0,-99,0)); let ri=0;
export const ripple=(x,z,a=1)=>ring[ri=(ri+1)%10].set(x,z,U.uT.value,a);
const falls=[], feet=[];
function sheet(x,z,dx,dz,w,y0,y1,sd){ // follow the rock down from the lip, always just clear of it
  const pts=[]; let r=0; const n=26; for(let i=0;i<=n;i++){ const y=y0+(y1-y0)*i/n; while(r<16&&Math.max(H(x+dx*r,z+dz*r),H(x+dz*w*.35+dx*r,z+dx*w*.35+dz*r),H(x-dz*w*.35+dx*r,z-dx*w*.35+dz*r))>y-.05)r+=.08; pts.push([x+dx*(r+.35+.5*Math.sqrt(i/n)),y,z+dz*(r+.35+.5*Math.sqrt(i/n)+w*.05)]); }
  pts.unshift([x-dx*1.6,y0+.12,z-dz*1.6],[x,y0+.1,z]); const P=[],A=[],I=[],m=8; let v=0;
  pts.forEach((p,i)=>{ if(i)v+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1],p[2]-pts[i-1][2]); const k=i/pts.length,ww=w*(.8+.45*k); for(let j=0;j<=m;j++){ const u=j/m,b=Math.sin(u*Math.PI)*(.15+w*.09)*Math.min(1,i/4); P.push(p[0]+dz*(u-.5)*ww+dx*b,p[1],p[2]+dx*(u-.5)*ww+dz*b); A.push(u*ww,v,u,sd+(i>=pts.length-1?0:0)); if(i&&j){ const a=(i-1)*(m+1)+j-1,c=a+m+1; I.push(a,c,a+1,a+1,c,c+1); } } });
  const len=v,L=[]; for(let i=0;i<P.length/3;i++)L.push(A[i*4+1]/len);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('aF',new THREE.Float32BufferAttribute(A,4)); g.setAttribute('aL',new THREE.Float32BufferAttribute(L,1)); g.setIndex(I); falls.push(g); const e=pts[pts.length-1]; if(y1<2)feet.push([e[0],e[2],w]); return e;
}
function lip(x,z,dx,dz,y){ for(let i=0;i<240;i++){ if(H(x,z)<y)return[x-dx*.1,z-dz*.1]; x+=dx*.08; z+=dz*.08; } return[x,z]; }
export function buildWater(scene,T,Q){
  const fg=(x,w,y0,y1,z0)=>{ const[l,m]=lip(x,z0,0,1,y0-.6); sheet(l,m,0,1,w,y0,y1,x*7.3); };
  for(const[x,w]of[[-6.6,.9],[-4.4,2.9],[-.4,5.0],[1.2,2.6],[4.0,2.0],[6.2,1.1]])fg(x,w,40.95,18.4,-85);
  for(const[x,w]of[[-11.4,1.0],[-9.2,2.6],[-6.0,1.6],[-2.6,4.8],[2.4,5.4],[6.6,1.3],[9.8,3.0]])fg(x,w,18.65,-.1,-75.5);
  for(const[z,s,w]of[[-42,-1,2.6],[-21,-1,1.7],[-31,1,2.1],[30,-1,2.2],[62,1,2.6]]){ const x0=cx(z)+s*(W(z)+13),[x,zz]=lip(x0,z,-s,0,28.6); sheet(x,zz,-s,0,w,29,-.1,z*3.1); }
  const fm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uT:U.uT,uD:U.uD,tN:{value:T.noise}},
    vertexShader:`attribute vec4 aF;attribute float aL;varying vec4 f;varying vec3 w;varying float l;void main(){f=aF;l=aL;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float uT;uniform sampler2D tN;varying vec4 f;varying vec3 w;varying float l;${MIST}
    void main(){ float sd=f.w; float v=pow(f.y+1.,.72);
      float a=texture2D(tN,vec2(f.x*.13+sd,v*.055-uT*.21)).r, b=texture2D(tN,vec2(f.x*.34+sd*1.7,v*.045-uT*.26)).g, c=texture2D(tN,vec2(f.x*.9+sd,v*.10-uT*.44)).b;
      float s=a*.45+b*.4+c*.3; float e=min(f.z,1.-f.z)*2.; float W_=f.x/max(f.z,.02); float thin=smoothstep(2.2,.8,W_); e+=(b-.5)*.7; float edge=smoothstep(0.,.75,e);
      float hole=smoothstep(.36,.62,texture2D(tN,vec2(f.x*.22+sd*3.,v*.03-uT*.16)).r+l*-.10+.10); float al=smoothstep(.42,.80,s*.85+edge*.36-.08-l*.06)*(.35+.65*hole)*mix(1.,.62,thin); al*=mix(1.,.86,l);
      float lum=.10+1.25*smoothstep(.40,.74,s)+.25*pow(c,3.);
      vec3 col=mix(vec3(.20,.36,.36),vec3(.93,1.0,.98),clamp(lum,0.,1.25)); col*=.62+.5*smoothstep(5.,40.,w.y)*(.7+.3*a);
      gl_FragColor=vec4(mist(col,w),al*.95); }`});
  const I=[],P=[],F=[],L=[]; let o=0; for(const g of falls){ P.push(...g.attributes.position.array);F.push(...g.attributes.aF.array);L.push(...g.attributes.aL.array); for(const i of g.index.array)I.push(i+o); o+=g.attributes.position.count; }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('aF',new THREE.Float32BufferAttribute(F,4)); g.setAttribute('aL',new THREE.Float32BufferAttribute(L,1)); g.setIndex(I); const fall=new THREE.Mesh(g,fm); fall.frustumCulled=false; fall.renderOrder=3; scene.add(fall);
  // small pools above
  const pm=new THREE.MeshStandardMaterial({color:0x35564e,roughness:.12,metalness:0,normalMap:T.waterN,transparent:true,opacity:.88}); pm.normalMap=T.waterN.clone(); pm.normalMap.repeat.set(5,8); pm.normalMap.needsUpdate=true;
  for(const[w,d,y,z]of[[15,40,41,-100.4],[25,6,18.55,-74.4]]){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),pm); m.rotation.x=-Math.PI/2; m.position.set(0,y,z); m.receiveShadow=true; scene.add(m); }
  // main water: a grid trimmed to the river bed, knowing its own depth and foam
  const ps=[],dp=[],id=[],map=new Map,st=1; const vtx=(x,z)=>{ const k=x+','+z; if(map.has(k))return map.get(k); const h=H(x,z); let f=0; for(const[a,b,w]of feet){ const d=Math.hypot(x-a,(z-b)); f+=Math.min(1.2,w*.55)*Math.exp(-d*d/(5+w*3.4)); } map.set(k,ps.length/3); ps.push(x,-z,0); dp.push(-h,Math.min(1,f)); return ps.length/3-1; };
  for(let z=-74;z<126;z+=st){ const c=Math.round(cx(z)); for(let x=c-24;x<c+24;x+=st){ if(Math.min(H(x,z),H(x+1,z),H(x,z+1),H(x+1,z+1))>.35)continue; const a=vtx(x,z),b=vtx(x,z+1),e=vtx(x+1,z),f=vtx(x+1,z+1); id.push(a,b,e,e,b,f); } }
  const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute(ps,3)); wg.setAttribute('aD',new THREE.Float32BufferAttribute(dp,2)); wg.setIndex(id);
  const sh={name:'lagoon',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},uT:{value:0},uD:{value:0},tN:{value:null},tW:{value:null},uR:{value:null},uK:{value:1}},
    vertexShader:`uniform mat4 textureMatrix;attribute vec2 aD;varying vec4 vU;varying vec3 w;varying vec2 d;void main(){d=aD;vU=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform sampler2D tDiffuse,tN,tW;uniform float uT,uK;uniform vec4 uR[10];varying vec4 vU;varying vec3 w;varying vec2 d;${MIST}
    vec2 nn(vec2 p){return texture2D(tW,p).xy*2.-1.;}
    void main(){ vec3 V=cameraPosition-w; float dist=length(V); V/=dist; vec2 p=w.xz;
      vec2 fl=vec2(0.,-uT); float calm=smoothstep(3.,50.,length(p-vec2(0.,-68.)));
      vec2 n=nn(p*.085+fl*.030)*.55+nn(p*.21+fl*.062+vec2(uT*.01,0.))*.5+nn(p.yx*.55+vec2(-uT*.07,uT*.02))*.32;
      n*=mix(1.5,.62,calm);
      float r0=length(p-vec2(0.,-69.)); vec2 rd=(p-vec2(0.,-69.))/max(r0,.1); n+=rd*cos(r0*2.3-uT*4.2+n.x*2.)*.42*exp(-r0*.055);
      float rf=0.; for(int i=0;i<10;i++){ vec4 q=uR[i]; float a=uT-q.z; if(a>5.)continue; vec2 e=p-q.xy; float r=length(e)+.001, R_=a*1.5; float k=exp(-pow((r-R_)*2.2,2.))*exp(-a*.75)*q.w; n+=e/r*cos((r-R_)*9.)*k*1.5; rf+=k*.10; }
      n*=mix(.42,.16,smoothstep(15.,90.,dist)); vec3 N=normalize(vec3(n.x,1.,n.y));
      float fr=.025+.975*pow(1.-max(dot(N,V),0.),5.);
      vec2 uv=vU.xy/vU.w+n*vec2(.16,.22)*min(1.,6./dist+.35); vec3 rfl=mix(vec3(.22,.32,.25),texture2D(tDiffuse,clamp(uv,.002,.998)).rgb,uK);
      float dep=max(d.x+n.x*.25,0.); vec3 body=mix(vec3(.085,.200,.140),vec3(.010,.070,.066),smoothstep(0.,2.3,dep));
      float ca=pow(1.-abs(texture2D(tN,p*.16+vec2(uT*.018,uT*.013)).r-texture2D(tN,p*.16-vec2(uT*.015,uT*.02)+.37).r)*3.2,5.); body+=vec3(.16,.22,.13)*max(ca,0.)*smoothstep(2.4,.2,dep);
      vec3 c=mix(body,rfl*1.05,clamp(fr*1.25+.13,0.,1.));
      vec3 Hh=normalize(V+SUND); vec3 Ns=normalize(vec3(n.x*1.8,1.,n.y*1.8)); float sp=pow(max(dot(Ns,Hh),0.),420.); c+=vec3(1.,.9,.68)*sp*9.;
      float f1=texture2D(tN,p*.19+vec2(0.,-uT*.035)).r,f2=texture2D(tN,p*.62+vec2(uT*.02,-uT*.055)).b; float fo=smoothstep(.52,.86,d.y*1.05+f1*.42+f2*.32-.10);
      fo+=smoothstep(.45,.0,d.x+(f2-.5)*.6)*smoothstep(.42,.62,f2)*.45; fo+=smoothstep(.60,.70,f1)*smoothstep(.5,.62,f2)*.30*(1.-calm*.6);
      c=mix(c,vec3(.72,.83,.79),clamp(fo+rf,0.,.94));
      float al=clamp(smoothstep(-.02,.95,d.x)*.80+fr*.6+fo,0.,1.)*smoothstep(-.10,.05,d.x);
      gl_FragColor=vec4(mist(c,w),al); }`};
  const water=new Reflector(wg,{textureWidth:640,textureHeight:400,clipBias:.02,multisample:0,shader:sh}); const u=water.material.uniforms; u.uT=U.uT; u.uD=U.uD; u.tN.value=T.noise; u.tW.value=T.waterN; u.uR.value=ring; water.material.transparent=true; water.material.depthWrite=false; water.rotation.x=-Math.PI/2; water.renderOrder=2; water.camera.layers.set(0); scene.add(water);
  // --- mist: soft cards that rise from the plunge pool, and slow banks lying in the gorge
  seed(929); const n=Math.round(120*Q),bg=new THREE.InstancedBufferGeometry(); const q=new THREE.PlaneGeometry(1,1); bg.index=q.index; bg.attributes.position=q.attributes.position; bg.attributes.uv=q.attributes.uv; const a=[],b=[];
  for(let i=0;i<n;i++){ const k=i/n; if(k<.52){ const f=feet[R(7)|0]; a.push(f[0]+R(-2.5,2.5),R(-.5,1),f[1]+R(0,3),R(5,11)); b.push(R(1),R(.05,.11),R(6,15),.30); } else if(k<.66){ a.push(R(-9,9),18.6,-73+R(1.5),R(3,6)); b.push(R(1),R(.09,.15),R(3,6),.22); } else { const z=R(-60,95); a.push(cx(z)+R(-15,15),R(2,24),z,R(16,34)); b.push(R(1),R(.008,.018),R(-2,2),.085); } }
  bg.setAttribute('a',new THREE.InstancedBufferAttribute(new Float32Array(a),4)); bg.setAttribute('b',new THREE.InstancedBufferAttribute(new Float32Array(b),4));
  const mm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:U.uT,uD:U.uD,tP:{value:T.puff}},vertexShader:`attribute vec4 a,b;uniform float uT;varying vec2 u;varying float o;varying vec3 w;void main(){ float t=fract(b.x+uT*b.y); float s=a.w*(.55+.75*t); vec3 c=a.xyz+vec3(sin(t*5.+b.x*40.)*1.6,b.z*t,(t*7.+uT*0.)*step(.2,b.w)); if(b.w<.1){c.x+=sin(uT*.05+b.x*30.)*7.;c.z+=(t-.5)*24.;} vec4 v=viewMatrix*vec4(c,1.); float r=b.x*6.28+uT*.03*(b.x-.5); vec2 q=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy; v.xy+=q*s; w=c; o=b.w*sin(t*3.1416)*smoothstep(9.,30.,-v.z); u=uv; gl_Position=projectionMatrix*v; }`,
    fragmentShader:`uniform sampler2D tP;varying vec2 u;varying float o;varying vec3 w;${MIST} void main(){ float a=texture2D(tP,u).a*o; vec3 v=normalize(w-cameraPosition); gl_FragColor=vec4(mistColor(v)*1.35+vec3(.10,.12,.11),a); }`});
  const mi=new THREE.Mesh(bg,mm); mi.frustumCulled=false; mi.renderOrder=5; mi.layers.set(1); scene.add(mi);
  // --- shafts of sun
  seed(939); const sg=[],su=[],si=[]; const D=SUN.clone().negate(); const sp=[[-15,-9,3],[-9,-20,3.4],[-3,-30,4.2],[4,-14,2.6],[8,-36,4],[13,-24,3],[-12,-46,4.5],[1,-52,4.4],[11,-50,3.6],[-17,14,3],[-5,22,3.6],[7,30,3.6],[17,-4,2.4],[-20,-34,3.6],[-8,2,2],[22,8,2.6]];
  sp.forEach(([x,z,w],i)=>{ const top=new THREE.Vector3(x,R(38,46),z).addScaledVector(SUN,2),len=R(38,56),bot=top.clone().addScaledVector(D,len); for(const an of[0,1.05,2.1]){ const sd=new THREE.Vector3(1,0,0).applyAxisAngle(new THREE.Vector3(0,1,0),an).cross(D).normalize(); const o=sg.length/3; for(const[p,k,wd]of[[top,0,w*.45],[bot,1,w*.9]])for(const s of[-1,1]){ const v=p.clone().addScaledVector(sd,s*wd); sg.push(v.x,v.y,v.z); su.push(s*.5+.5,k,i*.37+an); } si.push(o,o+2,o+1,o+1,o+2,o+3); } });
  const gg=new THREE.BufferGeometry(); gg.setAttribute('position',new THREE.Float32BufferAttribute(sg,3)); gg.setAttribute('s',new THREE.Float32BufferAttribute(su,3)); gg.setIndex(si);
  const sm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uT:U.uT,uD:U.uD,tN:{value:T.noise}},vertexShader:`attribute vec3 s;varying vec3 u;varying vec3 w;void main(){u=s;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float uT;uniform sampler2D tN;varying vec3 u,w;${MIST} void main(){ float e=smoothstep(0.,.5,u.x)*smoothstep(1.,.5,u.x); float n=texture2D(tN,vec2(u.x*.35+u.z,uT*.006)).r,m=texture2D(tN,w.xy*.03+vec2(uT*.008,-uT*.012)+u.z).r; float a=e*smoothstep(.34,.72,n)*(.45+1.1*m)*smoothstep(0.,.16,u.y)*smoothstep(1.,.45,u.y); float d=length(w-cameraPosition); a*=smoothstep(5.,18.,d)*(1.-min(uD,1.))*(.65+.35*sin(uT*.23+u.z*9.)); float s=max(dot(normalize(w-cameraPosition),SUND),0.); gl_FragColor=vec4(vec3(1.,.90,.62)*a*(.17+.38*s*s),1.); }`});
  const shafts=new THREE.Mesh(gg,sm); shafts.frustumCulled=false; shafts.renderOrder=6; shafts.layers.set(1); scene.add(shafts);
  // --- spray and dew: bright drops that fall
  const nd=Math.round(900*Q),da=[],db=[]; for(let i=0;i<nd;i++){ if(i<nd*.6){ const f=feet[R(7)|0]; da.push(f[0]+R(-1.4,1.4),0,f[1]+R(.4)); db.push(R(1),R(2.5,6),R(-1.6,1.6),0); } else { const z=R(-30,40),x=cx(z)+(R()<.5?-1:1)*(W(z)+R(0,9)); da.push(x,H(x,z)+R(3,14),z); db.push(R(1),R(5,12),0,1); } }
  const dg=new THREE.BufferGeometry(); dg.setAttribute('position',new THREE.Float32BufferAttribute(da,3)); dg.setAttribute('b',new THREE.Float32BufferAttribute(db,4));
  const dm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:U.uT,uD:U.uD},vertexShader:`attribute vec4 b;uniform float uT;varying float o;void main(){ vec3 p=position; float t; if(b.w<.5){ t=fract(b.x+uT*.75); p+=vec3(b.z*t,b.y*t*2.-b.y*2.*t*t,2.6*t*abs(b.z)); o=.7*(1.-t); } else { t=fract(b.x+uT*.22); float f=max(t-.5,0.)*2.; p.y-=b.y*f*f; o=smoothstep(0.,.3,t); } vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp((b.w<.5?55.:26.)/-v.z,1.2,7.); }`,
    fragmentShader:`varying float o;void main(){ float r=length(gl_PointCoord-.5); if(r>.5)discard; gl_FragColor=vec4(vec3(.95,1.05,1.),o*smoothstep(.5,.1,r)); }`});
  const drops=new THREE.Points(dg,dm); drops.frustumCulled=false; drops.renderOrder=4; drops.layers.set(1); scene.add(drops);
  return {water,fall,mist:mi,shafts,pool:pm.normalMap,still(geo){ const m=new THREE.Mesh(geo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{textureMatrix:{value:new THREE.Matrix4()},tDiffuse:{value:null},uT:U.uT,uD:U.uD,tN:{value:T.noise},tW:{value:T.waterN},uR:{value:ring},uK:{value:0}},vertexShader:sh.vertexShader,fragmentShader:sh.fragmentShader.replace('vec3(.22,.32,.25)','vec3(.30,.42,.34)')})); m.renderOrder=2; scene.add(m); return m; }};
}
