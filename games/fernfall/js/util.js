// Shared maths, noise, uniforms and the misty-air model used by every material.
import * as THREE from 'three';
export const U = { uT:{value:0}, uD:{value:0} }; // time, dusk (0 day .. 1 evening under the village trees)
export const SUN = new THREE.Vector3(-0.50,0.74,-0.52).normalize();
export const FALL = new THREE.Vector3(0,0,-68);
let s=1337; export const seed=v=>{s=v};
export const R=(a=1,b)=>{ s=(s*1664525+1013904223)>>>0; const r=s/4294967296; return b===undefined?r*a:a+r*(b-a); };
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{ const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const h2=(x,y)=>{ let n=Math.imul(x,374761393)+Math.imul(y,668265263); n=Math.imul(n^(n>>>13),1274126177); return ((n^(n>>>16))>>>0)/4294967296; };
export function noise(x,y=0,per=0){
  const xi=Math.floor(x), yi=Math.floor(y); let fx=x-xi, fy=y-yi;
  fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy);
  const w=per?(v=>((v%per)+per)%per):(v=>v), x0=w(xi),x1=w(xi+1),y0=w(yi),y1=w(yi+1);
  return lerp(lerp(h2(x0,y0),h2(x1,y0),fx),lerp(h2(x0,y1),h2(x1,y1),fx),fy);
}
export function fbm(x,y,o=4,per=0){ let a=.5,v=0,t=0; for(let i=0;i<o;i++){ v+=a*noise(x+i*17,y+i*31,per); t+=a; a*=.5; x*=2; y*=2; per*=2; } return v/t; }
const f3=v=>`vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;
const lampF=(L,g)=>L.map(([x,y,z,k],i)=>`{vec3 l=vec3(${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)})-w;float d2=dot(l,l);s+=${g(i)?'vec3(.25,1.,.65)':'vec3(1.,.50,.17)*(.2+.8*min(dusk,1.))'}*${k.toFixed(1)}*max(dot(n,l)/sqrt(d2)*.75+.25,0.)/(1.+d2)*smoothstep(${g(i)?'60.,20.':'420.,120.'},d2);}`).join('\n');
// Lamps of the tree village and the glowing fungi in the hollow branch: x, y, z, strength
export const LAMPS=[[182,31.9,8,40],...[30,90,150,210,270,330].map(a=>[182+Math.cos(a*Math.PI/180)*18.6,41.0,8+Math.sin(a*Math.PI/180)*18.6,26]),[45.5,30.7,-.9,7],[54,30.8,2.6,7],[77.9,31.8,-3.5,13],[83.2,32.2,-13,13],[80.5,32.4,-24,13]];
// and of the floating market
export const LAMPS2=[[89.0,32.4,-37,12],[103,32,-60,12],[116,32.6,-90,17],[104,32.4,-97,16],[128,32.4,-97,16],[139,32.4,-97,16],[150,34.6,-111,20],[165,32.4,-97,16],[184,32.4,-97,17],[104,32.4,-125,16],[124,32.4,-125,17],[141,32.4,-125,16],[164,32.4,-125,17],[190,32.4,-125,17]];
export const LAMPS3=[[191,35.4,88.6,16],[203,35.4,88.6,18],[215,35.4,88.6,16],[227,35.4,88.6,16],[194.6,33,46,10],[199.6,33,60,10],[203,33,73,10],[246,35,103,12]], LAMPSB=[[1222,5.4,31,14],[1246,5.4,30,16],[1272,5.4,31,14],[1300,5.4,31,14]];
// new lands (x>1500): the mine has a lamp every 14 m, the others have short lists
export const mineZ=x=>5*Math.sin((x-1600)*.035);
export const LAMPSH=[[2012,33,-7,15],[2180,31.6,-22,20],[2193,31.6,-4,20],[2204,31.6,-17,18],[2243,35.6,14,16]], LAMPSS=[[2690,16.6,-9,20],[2703,16.6,8,20],[2715,16.6,-7,20],[2561,41,4,14],[2583,40,-3,14]], LAMPSF=[[3012,9.4,-8,16],[3012,9.4,8,16],[3056,9.4,-4.6,14],[3080,9.4,4.6,14],[3092,9.4,-8,16],[3122,9.4,8,16],[3140,9.8,-13,22],[3140,9.8,13,22],[3178,12.6,-9,20],[3178,12.6,9,20]];
const lampSum=`if(w.x>1500.){ if(w.x<1900.){ for(int i=0;i<2;i++){ float x0=(floor(w.x/14.+(i==0?0.:1.)))*14.; vec3 l=vec3(x0,3.1,5.*sin((x0-1600.)*.035)+(mod(x0/14.,2.)<.5?-2.6:2.6))-w; float d2=dot(l,l); s+=vec3(1.,.56,.22)*17.*max(dot(n,l)/sqrt(d2)*.7+.3,0.)/(1.+d2)*smoothstep(420.,90.,d2); } } else if(w.x<2400.){ ${lampF(LAMPSH,()=>false)} } else if(w.x<2900.){ ${lampF(LAMPSS,()=>false)} } else { ${lampF(LAMPSF,()=>false)} } } else if(w.x>1000.){ ${lampF(LAMPSB,()=>false)} } else if(w.x>344.){ float x0=floor(w.x/24.+.5)*24.; for(int i=0;i<2;i++){ vec3 l=vec3(i==0?x0:floor((w.x-12.)/24.+.5)*24.+12.,35.6,i==0?105.2:88.8)-w; float d2=dot(l,l); s+=vec3(1.,.62,.30)*19.*max(dot(n,l)/sqrt(d2)*.75+.25,0.)/(1.+d2)*smoothstep(420.,120.,d2); } { vec3 l=vec3(${652},33.4,105.6)-w; float d2=dot(l,l); s+=vec3(1.,.42,.13)*9.*shopOn*max(dot(n,l)/sqrt(d2)*.7+.3,0.)/(1.2+d2)*smoothstep(300.,60.,d2); } { vec3 l=vec3(${652},33.6,109.4)-w; float d2=dot(l,l); s+=vec3(1.,.66,.36)*4.*shopOn*max(dot(n,l)/sqrt(d2)*.7+.3,0.)/(1.+d2)*smoothstep(200.,40.,d2); } float hc=floor(w.x/9.); vec3 l=vec3(hc*9.+4.5,34.2,w.z>97.?106.2:87.8)-w; float d2=dot(l,l),q=fract(sin(hc*12.9+step(97.,w.z)*3.)*43758.5); s+=(q<.3?vec3(1.,.12,.30):q<.55?vec3(.10,.65,1.):q<.8?vec3(1.,.55,.12):vec3(.2,1.,.45))*7.*max(dot(n,l)/sqrt(d2)*.7+.3,0.)/(1.+d2)*smoothstep(90.,20.,d2); } else if(w.z>42.&&w.x>150.){ ${lampF(LAMPS3,()=>false)} } else if(w.z<-58.){ ${lampF(LAMPS2,()=>false)} } else { ${lampF(LAMPS,i=>i>6&&i<9)} }`;
// Light cookie: sunlight broken into moving leaf-shaped patches, stronger under closed canopy.
export const LIGHTFX=`
float cookie(vec3 w,float t){ vec2 p=w.xz-SUND.xz/SUND.y*w.y; p+=.25*vec2(sin(t*.6+p.y*.4),cos(t*.5+p.x*.35)); float a=sin(p.x*1.7+sin(p.y*1.3)*1.6)*sin(p.y*1.9+sin(p.x*1.1+1.)*1.7),b=sin(p.x*4.3+sin(p.y*3.1)*1.5+t*.3)*sin(p.y*3.9+sin(p.x*2.7)*1.4); float c=smoothstep(-.25,.45,a*.7+b*.4+.12); return mix(1.,.34+.85*c,mix(.18,.62,smoothstep(24.,40.,w.x)*step(w.x,344.))); }
vec3 lamps(vec3 w,vec3 n,float dusk,float t){ vec3 s=vec3(0.); float shopOn=1.; ${lampSum} return s*(.93+.07*sin(t*9.+w.x*.3)*sin(t*5.3)); }`;
// Humid air: thicker near the water and round the falls, glowing towards the sun, and a low ground fog in the forest.
export const MISTFN=`
const vec3 SUND=${f3(SUN)};
vec3 mistC(vec3 v,float dusk){ float s=max(dot(v,SUND),0.); vec3 c=mix(vec3(.22,.36,.36),vec3(1.0,.88,.58),pow(s,5.)*.75)+vec3(1.,.8,.45)*pow(s,40.)*.6; c=mix(c,c*vec3(.30,.36,.56)+vec3(.035,.02,.03),min(dusk,1.)); return mix(c,vec3(.030,.066,.150)+vec3(.10,.05,.02)*pow(1.-abs(v.y),8.),max(dusk-1.,0.)); }
vec3 mistD(vec3 c, vec3 w,float dusk){
  vec3 v=w-cameraPosition; float d=length(v); v/=max(d,.001);
  float y=mix(cameraPosition.y,w.y,.6);
  float k=.0022+.0046*exp(-max(y,0.)/9.)+smoothstep(34.,60.,w.x)*mix(1.,.30,smoothstep(-56.,-84.,w.z))*(.0045+.010*exp(-max(w.y-30.5,0.)/2.2));
  float f=length((w-vec3(0.,4.,-68.))*vec3(1.,.8,1.));
  float a=1.-exp(-max(d-5.,0.)*k-smoothstep(12.,60.,d)*1.0*exp(-f/15.));
  if(w.x>1500.){ if(w.x<1900.)a=1.-exp(-max(d-9.,0.)*.018); else if(w.x<2400.)a=1.-exp(-max(d-16.,0.)*(.0026+.05*exp(-max(w.y-2.,0.)/6.))); else if(w.x<2900.)a=1.-exp(-max(d-12.,0.)*.0062); else a=1.-exp(-d*.0016); } else if(w.x>1000.)a=1.-exp(-d*.0009); else if(w.x>344.)a=1.-exp(-max(d-10.,0.)*.0052);
  a=max(a,w.x>1900.&&w.x<2900.?smoothstep(200.,340.,d):w.x>1000.?smoothstep(380.,720.,d):w.x>344.?smoothstep(150.,300.,d):smoothstep(125.,220.,d));
  vec3 mc=mistC(v,dusk); if(w.x>1900.&&w.x<2400.)mc=mix(mc,vec3(.62,.66,.66)*mix(1.,.35,min(dusk,1.)),.55); else if(w.x>2400.&&w.x<2900.)mc=mix(vec3(.62,.72,.82)*mix(1.,.40,min(dusk,1.)),mc,max(dusk-1.,0.)); return mix(c,mc,a);
}`;
export const MIST='uniform float uD;\n'+MISTFN+'\nvec3 mist(vec3 c,vec3 w){return mistD(c,w,uD);}\nvec3 mistColor(vec3 v){return mistC(v,uD);}\n';
const C=THREE.ShaderChunk;
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
C.fog_vertex='#ifdef USE_FOG\nvFogW=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
// scene.fog.near carries the clock and scene.fog.far the dusk amount into every built-in material
C.fog_pars_fragment='#ifdef USE_FOG\nvarying vec3 vFogW;uniform float fogNear,fogFar;\n'+MISTFN+LIGHTFX+'\n#endif';
C.fog_fragment='#ifdef USE_FOG\ngl_FragColor.rgb=mistD(gl_FragColor.rgb,vFogW,fogFar);\n#endif';
{ const a=C.lights_fragment_begin, i=a.indexOf('NUM_DIR_LIGHTS > 0'), j=a.indexOf('RE_Direct( directLight',i); C.lights_fragment_begin=a.slice(0,j)+'\n#ifdef USE_FOG\ndirectLight.color*=cookie(vFogW,fogNear);\n#endif\n'+a.slice(j); }
C.lights_fragment_end+=`\n#ifdef USE_FOG
if(vFogW.x>38.){ reflectedLight.directDiffuse+=BRDF_Lambert(material.diffuseColor)*lamps(vFogW,normalize((vec4(geometryNormal,0.)*viewMatrix).xyz),fogFar,fogNear)*3.; }
#endif\n`;
