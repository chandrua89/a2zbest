// Film look: contact shadows, haze, glow, light shafts and colour grading
import * as T from 'three';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post{constructor(R,q){this.R=R;this.q=q;const f=(l,s)=>new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:s,depthBuffer:l,generateMipmaps:false});
 this.rt=f(true,q.msaa);this.rt.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);this.ao=f(false,0);this.b=[0,0,0,0].map(()=>f(false,0));
 this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1);this.quad=new T.Mesh(new T.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.s=new T.Scene();this.s.add(this.quad);
 const mk=(u,fs)=>new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:fs,depthTest:false,depthWrite:false});
 const D=`uniform sampler2D tD;uniform mat4 iP;varying vec2 v;vec3 vp(vec2 u){vec4 p=iP*vec4(vec3(u,texture2D(tD,u).x)*2.-1.,1.);return p.xyz/p.w;}`;
 this.iP={value:new T.Matrix4()};this.P={value:new T.Matrix4()};
 this.mAO=mk({tD:{value:this.rt.depthTexture},iP:this.iP,P:this.P},D+`uniform mat4 P;float h(vec2 p){return fract(52.98*fract(dot(p,vec2(.0671,.00584))));}
 void main(){if(texture2D(tD,v).x>.99999){gl_FragColor=vec4(1);return;}vec3 p=vp(v);vec2 px=1./vec2(textureSize(tD,0));vec3 a=vp(v+vec2(px.x,0))-p,a2=p-vp(v-vec2(px.x,0)),b=vp(v+vec2(0,px.y))-p,b2=p-vp(v-vec2(0,px.y));vec3 n=normalize(cross(abs(a.z)<abs(a2.z)?a:a2,abs(b.z)<abs(b2.z)?b:b2));
 float o=0.,r=1.1+.012*-p.z,k=h(gl_FragCoord.xy)*6.283;for(int i=0;i<8;i++){float f=(float(i)+.5)/8.,t=k+float(i)*2.4;vec3 d=vec3(cos(t)*sqrt(1.-f*f),sin(t)*sqrt(1.-f*f),f);vec3 s=normalize(abs(n.y)<.99?cross(n,vec3(0,1,0)):vec3(1,0,0));vec3 q=p+n*.03+(s*d.x+cross(n,s)*d.y+n*d.z)*r*(.15+.85*fract(f*7.3));vec4 c=P*vec4(q,1.);float z=vp(c.xy/c.w*.5+.5).z;float df=z-q.z;o+=step(.03,df)*smoothstep(r*2.2,0.,df);}
 gl_FragColor=vec4(vec3(1.-o/8.*1.2),1.);}`);
 this.mB=mk({t:{value:null},d:{value:new T.Vector2()},th:{value:0}},`uniform sampler2D t;uniform vec2 d;uniform float th;varying vec2 v;void main(){vec3 c=vec3(0);float w=0.;for(int i=-4;i<=4;i++){float k=exp(-float(i*i)/9.);vec3 s=min(texture2D(t,v+d*float(i)).rgb,vec3(24.));if(th>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(th,th*2.2,l);}c+=s*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`);
 this.u={tC:{value:this.rt.texture},tD:{value:this.rt.depthTexture},tA:{value:this.ao.texture},tB:{value:this.b[1].texture},tB2:{value:this.b[3].texture},iP:this.iP,iV:{value:new T.Matrix4()},cp:{value:new T.Vector3()},sun:{value:new T.Vector3()},ss:{value:new T.Vector3()},fc:{value:new T.Color()},gc:{value:new T.Color()},fd:{value:.002},ex:{value:1},t:{value:0},flash:{value:0},hurt:{value:0},fade:{value:0},sc:{value:0},sat:{value:1},aoOn:{value:q.ao?1:0},sh:{value:.3}};
 this.mC=mk(this.u,D+`uniform sampler2D tC,tA,tB,tB2;uniform mat4 iV;uniform vec3 cp,sun,ss,fc,gc;uniform float fd,ex,t,flash,hurt,fade,sc,sat,aoOn,sh;
 vec3 aces(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){vec3 c=texture2D(tC,v).rgb;{vec2 e=1./vec2(textureSize(tC,0));vec3 a=texture2D(tC,v+vec2(e.x,0)).rgb,b=texture2D(tC,v-vec2(e.x,0)).rgb,d=texture2D(tC,v+vec2(0,e.y)).rgb,g=texture2D(tC,v-vec2(0,e.y)).rgb;vec3 lo=min(c,min(min(a,b),min(d,g))),hi=max(c,max(max(a,b),max(d,g)));c=clamp(c+(c*4.-a-b-d-g)*sh,lo*.9,hi*1.1+.01);}float z=texture2D(tD,v).x;vec3 p=vp(v);
 if(aoOn>.5){vec2 q=1./vec2(textureSize(tA,0));float a=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)a+=texture2D(tA,v+(vec2(i,j)-1.5)*q).x;a/=16.;c*=mix(1.,a,.92*smoothstep(140.,40.,-p.z));}
 if(z<.99999){vec3 w=(iV*vec4(p,1.)).xyz-cp;float L=length(w);vec3 d=w/L;float hy=max(d.y,-.6);float k=.022;float f=fd*.55*exp(-max(cp.y,0.)*k)*(abs(hy)<.001?L:(1.-exp(-L*hy*k))/(hy*k));f=1.-exp(-f*(1.-.45*exp(-L*.018)));float s=pow(max(dot(d,sun),0.),6.);c=mix(c,mix(fc,gc,s*.35),clamp(f,0.,.97));}
 c+=texture2D(tB,v).rgb*.06+texture2D(tB2,v).rgb*.07;
 if(ss.z>.01){vec2 e=(ss.xy-v)/14.;vec2 q=v;vec3 g=vec3(0);float w=1.;for(int i=0;i<14;i++){q+=e*.8;g+=texture2D(tB,clamp(q,0.,1.)).rgb*w;w*=.9;}c+=g*.03*ss.z;}
 c*=ex*(1.+flash);c=aces(c);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,sat);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.28);
 vec2 q=v-.5;float vg=dot(q,q);c*=1.-vg*.38;if(sc>.5){float a=float(textureSize(tC,0).x)/float(textureSize(tC,0).y);vec2 s=q*vec2(a,1.);float l=min(length(s-vec2(.26,0)),length(s+vec2(.26,0)));c*=smoothstep(.47,.45,l);}
 c=mix(c,vec3(.45,.02,.01),hurt*smoothstep(.05,.45,vg));c*=1.-fade;gl_FragColor=vec4(c,1.);}`)}
 size(w,h){w=Math.max(8,w|0);h=Math.max(8,h|0);this.w=w;this.h=h;this.rt.setSize(w,h);this.ao.setSize(w>>1,h>>1);this.b[0].setSize(w>>2,h>>2);this.b[1].setSize(w>>2,h>>2);this.b[2].setSize(w>>4,h>>4);this.b[3].setSize(w>>4,h>>4)}
 pass(m,t){this.quad.material=m;this.R.setRenderTarget(t);this.R.render(this.s,this.cam)}
 blur(a,o,t,x,y,th){const u=this.mB.uniforms;u.t.value=a;u.d.value.set(x/t.width,y/t.height);u.th.value=th;this.pass(this.mB,t)}
 render(S,cam){const R=this.R;R.setRenderTarget(this.rt);R.render(S,cam);const am=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;this.iP.value.copy(cam.projectionMatrixInverse);this.P.value.copy(cam.projectionMatrix);this.u.iV.value.copy(cam.matrixWorld);this.u.cp.value.setFromMatrixPosition(cam.matrixWorld);
 if(this.q.ao)this.pass(this.mAO,this.ao);const b=this.b;this.blur(this.rt.texture,0,b[0],1,0,1.25);this.blur(b[0].texture,0,b[1],0,1,0);this.blur(b[1].texture,0,b[2],1,0,0);this.blur(b[2].texture,0,b[3],0,1,0);
 const s=this.u.sun.value.clone().multiplyScalar(500).add(this.u.cp.value).project(cam),f=s.z<1?Math.max(0,1-Math.max(Math.abs(s.x),Math.abs(s.y))*.6):0;this.u.ss.value.set(s.x*.5+.5,s.y*.5+.5,f*(this.shaft??1));this.pass(this.mC,null);R.shadowMap.autoUpdate=am}}
