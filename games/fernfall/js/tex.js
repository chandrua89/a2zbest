// Every texture is painted here in code: no image files.
import * as THREE from 'three';
import {R,noise,fbm,clamp,lerp,smooth,seed} from './util.js';
const cv=(w,h=w)=>{ const c=document.createElement('canvas'); c.width=w;c.height=h; return [c,c.getContext('2d',{willReadFrequently:true})]; };
function data(d,w,h,srgb,rep=true){
  const t=new THREE.DataTexture(d,w,h,THREE.RGBAFormat); if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  t.wrapS=t.wrapT=rep?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping; t.generateMipmaps=true;
  t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=8; t.needsUpdate=true; return t;
}
function fromHeight(N,hf,cf,str){
  const H=new Float32Array(N*N), c=new Uint8Array(N*N*4), n=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)H[y*N+x]=hf(x/N,y/N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,h=H[i],q=cf(h,x/N,y/N); c.set([q[0],q[1],q[2],h*255],i*4);
    const dx=(H[y*N+(x+1)%N]-H[y*N+(x+N-1)%N])*str, dy=(H[((y+1)%N)*N+x]-H[((y+N-1)%N)*N+x])*str, l=1/Math.hypot(dx,dy,1);
    n.set([(-dx*l*.5+.5)*255,(-dy*l*.5+.5)*255,(l*.5+.5)*255,255],i*4);
  }
  return [data(c,N,N,true),data(n,N,N,false)];
}
export function rock(){
  const P=[]; seed(5); for(let i=0;i<34;i++)P.push([R(),R()]);
  return fromHeight(512,(u,v)=>{
    const wu=u+(fbm(u*6,v*6,3,6)-.5)*.12, wv=v+(fbm(u*6+9,v*6,3,6)-.5)*.12;
    let a=9,b=9; for(const p of P){ let dx=Math.abs(wu-p[0]),dy=Math.abs(wv-p[1]); dx=Math.abs(dx-Math.round(dx));dy=Math.abs(dy-Math.round(dy))*1.7; const d=dx*dx+dy*dy; if(d<a){b=a;a=d}else if(d<b)b=d; }
    const crack=smooth(0,.035,Math.sqrt(b)-Math.sqrt(a));
    return clamp((.62+.38*crack)*(.05+.95*fbm(u*8,v*8,6,8)+.55*(fbm(u*4,v*28,4,4)-.42))) ;
  },(h,u,v)=>{ const m=fbm(u*5+3,v*5,4,5), g=lerp(34,150,h)*(.85+.3*m); return [g*1.02,g*.97,g*(.84+.12*m)]; },5);
}
export function ground(){
  const N=512,[c,g]=cv(N); seed(8); g.fillStyle='#2a2216'; g.fillRect(0,0,N,N);
  const pal=['#4a3a22','#5c4526','#3a3018','#6b5230','#33401c','#4b5a26','#7a5a30','#2c2614'];
  for(let i=0;i<1500;i++){ const x=R(N),y=R(N),l=R(8,24),a=R(6.3),p=pal[R(8)|0];
    for(const ox of[0,-N,N])for(const oy of[0,-N,N]){ if(x+ox<-30||x+ox>N+30||y+oy<-30||y+oy>N+30)continue; g.save(); g.translate(x+ox,y+oy); g.rotate(a);
      g.globalAlpha=.9; g.fillStyle='rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(1.5,2,l/2,l/5,0,0,7); g.fill(); g.fillStyle=p; g.beginPath(); g.ellipse(0,0,l/2,l/5,0,0,7); g.fill();
      g.strokeStyle='rgba(20,14,6,.5)'; g.lineWidth=.8; g.beginPath(); g.moveTo(-l/2,0); g.lineTo(l/2,0); g.stroke(); g.restore(); } }
  const d=g.getImageData(0,0,N,N).data;
  return fromHeight(N,(u,v)=>{const i=((v*N|0)*N+(u*N|0))*4;return (d[i]+d[i+1]+d[i+2])/420},(h,u,v)=>{const i=((v*N|0)*N+(u*N|0))*4;return[d[i],d[i+1],d[i+2]]},3);
}
export function wood(){
  return fromHeight(512,(u,v)=>{ const g=fbm(u*3,v*70,4,0)*.6+.4*noise(u*2,v*200); const w=fbm(u*2,v*9,2); const crack=smooth(.0,.05,Math.abs(fbm(u*1.5,v*14,3)-.5)); return clamp(g*.75*(.35+.65*crack)+w*.25);
  },(h,u,v)=>{ const m=fbm(u*5+7,v*8,4), moss=smooth(.56,.72,m), l=lerp(38,150,h), b=[l*1.0,l*.88,l*.70]; return [lerp(b[0],58*h+22,moss*.75),lerp(b[1],88*h+30,moss*.75),lerp(b[2],26*h+8,moss*.75)]; },6);
}
export function bark(){
  return fromHeight(512,(u,v)=>{ const r=Math.abs(fbm(u*14,v*3,4,0+0)-.5)*3.2, e=Math.min(u,1-u); return clamp((.25+r*.8)*(.6+.5*fbm(u*8,v*8,3,8)));
  },(h,u,v)=>{ const m=smooth(.42,.66,fbm(u*4,v*4,4,4)),l=lerp(26,122,h); return [lerp(l,l*.52,m),lerp(l*.84,l*.86,m),lerp(l*.62,l*.22,m)]; },5);
}
export function rope(){
  return fromHeight(128,(u,v)=>{ const s=((u*4+v*1)%1+1)%1; return clamp(Math.sin(s*Math.PI)*.8+.25*noise(u*60,v*60)-.02); },(h,u,v)=>{ const l=lerp(44,176,h),m=fbm(u*4,v*4,3,4); return [l,l*lerp(.80,.9,m),l*lerp(.45,.62,m)]; },2.5);
}
export function noiseTex(){
  const N=256,d=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){ const u=x/N,v=y/N; d.set([fbm(u*8,v*8,5,8)*255,fbm(u*16+5,v*16,4,16)*255,fbm(u*32,v*32+3,3,32)*255,noise(u*64,v*64,64)*255],(y*N+x)*4); }
  const M=data(d,N,N,false); return M;
}
export function waterN(){
  return fromHeight(256,(u,v)=>{ const a=fbm(u*6,v*6,4,6), b=fbm(u*10+4,v*10,3,10); return 1-Math.abs(a-.5)*1.6-Math.abs(b-.5)*.8; },()=>[0,0,0],3)[1];
}
// ---- leaves
function leaf(g,x,y,l,w,a,hue,sat,lit,dew=0){
  g.save(); g.translate(x,y); g.rotate(a);
  const sh=(k)=>{ g.beginPath(); g.moveTo(0,0); g.bezierCurveTo(l*.18,-w*k,l*.65,-w*.8*k,l,0); g.bezierCurveTo(l*.65,w*.8*k,l*.18,w*k,0,0); g.closePath(); };
  g.shadowColor='rgba(0,14,0,.65)'; g.shadowBlur=l*.07; g.shadowOffsetY=l*.03;
  const gr=g.createLinearGradient(0,-w*.6,0,w*.6); gr.addColorStop(0,`hsl(${hue},${sat}%,${lit*1.18}%)`); gr.addColorStop(.49,`hsl(${hue},${sat}%,${lit*.92}%)`); gr.addColorStop(.51,`hsl(${hue+5},${sat}%,${lit*.72}%)`); gr.addColorStop(1,`hsl(${hue+6},${sat}%,${lit*.9}%)`);
  g.fillStyle=gr; sh(1); g.fill(); g.shadowColor='transparent'; g.save(); sh(1); g.clip();
  g.strokeStyle=`hsla(${hue-12},${sat}%,${lit*1.75}%,.7)`; g.lineWidth=Math.max(.8,l*.018); g.beginPath(); g.moveTo(0,0); g.lineTo(l,0); g.stroke();
  g.lineWidth=Math.max(.5,l*.008); g.globalAlpha=.55; for(let i=1;i<8;i++){ const p=l*i/9; g.beginPath(); g.moveTo(p,0); g.quadraticCurveTo(p+l*.08,-w*.3,p+l*.2,-w*.7); g.moveTo(p,0); g.quadraticCurveTo(p+l*.08,w*.3,p+l*.2,w*.7); g.stroke(); }
  g.globalAlpha=1; for(let i=0;i<dew;i++){ const px=R(l*.1,l*.9),py=R(-w*.4,w*.4),r=R(.6,1.5)*l*.012+.5; g.fillStyle='rgba(10,40,10,.35)'; g.beginPath(); g.arc(px+r*.3,py+r*.4,r*1.15,0,7); g.fill(); g.fillStyle='rgba(225,255,235,.95)'; g.beginPath(); g.arc(px,py,r*.75,0,7); g.fill(); }
  g.restore(); g.restore();
}
// Fill see-through pixels with leaf green, so edges never go black at a distance.
function cut(g,w,h,rgb,rep=false){
  const im=g.getImageData(0,0,w,h).data,o=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){ const i=(y*w+x)*4,j=((h-1-y)*w+x)*4,a=im[i+3]/255; for(let k=0;k<3;k++)o[j+k]=a>.02?lerp(rgb[k],im[i+k],Math.min(1,a*1.5)):rgb[k]; o[j+3]=im[i+3]; }
  const t=data(o,w,h,true,rep); return t;
}
export function ivy(){ const N=512,[,g]=cv(N); seed(21);
  for(let k=0;k<78;k++){ const t=k/78,a=R(6.283),r=Math.sqrt(R())*180*(1-t*.35),x=256+Math.cos(a)*r,y=250+Math.sin(a)*r*.95,l=R(52,84); leaf(g,x,y,l,l*R(.5,.68),a+R(-.8,.8)+.5*(1-Math.sin(a)),R(88,122),R(42,62),lerp(13,33,t)*R(.85,1.15),5); }
  return cut(g,N,N,[38,68,20]); }
export function canopy(){ const N=512,[,g]=cv(N); seed(33);
  g.strokeStyle='#2c2412'; for(let i=0;i<11;i++){ const a=i*.571; g.lineWidth=4; g.beginPath(); g.moveTo(256,256); g.lineTo(256+Math.cos(a)*190,256+Math.sin(a)*190); g.stroke(); }
  for(let k=0;k<210;k++){ const t=k/210,a=R(6.283),r=Math.pow(R(),.6)*212,l=R(30,52); leaf(g,256+Math.cos(a)*r*.86,256+Math.sin(a)*r*.86,l,l*R(.34,.48),a+R(-1,1),R(76,112),R(44,66),lerp(13,35,t)*R(.85,1.15),1); }
  return cut(g,N,N,[44,72,20]); }
export function fern(){ const w=256,h=512,[,g]=cv(w,h); seed(41);
  for(let i=0;i<34;i++){ const t=i/34,y=500-t*480,l=122*Math.sin(Math.PI*Math.pow(1-t,.75)*.86+.12)*(t<.08?.4:1);
    for(const sd of[-1,1]){ const a=sd>0?-.42-t*.3:Math.PI+.42+t*.3; for(let j=1;j<9;j++){ const q=j/9*l,px=128+Math.cos(a)*q,py=y+Math.sin(a)*q; const m=Math.max(3,(1-j/10)*17*(1-t*.5)); leaf(g,px,py,m,m*.5,a-.9,R(84,102),58,lerp(19,34,t)*R(.9,1.1)); leaf(g,px,py,m,m*.5,a+.9,R(84,102),58,lerp(17,31,t)); } g.strokeStyle='#4c6a22'; g.lineWidth=1.6; g.beginPath(); g.moveTo(128,y); g.lineTo(128+Math.cos(a)*l,y+Math.sin(a)*l); g.stroke(); } }
  g.strokeStyle='#5d6b28'; g.lineWidth=4; g.beginPath(); g.moveTo(128,512); g.lineTo(128,14); g.stroke();
  return cut(g,w,h,[48,82,22]); }
export function vine(){ const w=128,h=512,[,g]=cv(w,h); seed(52);
  g.strokeStyle='#3d3a1a'; for(const o of[0,9]){ g.lineWidth=4-o*.15; g.beginPath(); for(let y=-10;y<=522;y+=8)g.lineTo(64+Math.sin(y/512*6.283*2+o)*9,y); g.stroke(); }
  for(let k=0;k<30;k++){ const y=k/30*512+R(-5,5),sx=k%2?1:-1,l=R(24,52),x=64+Math.sin(y/512*12.566)*9,a=sx>0?R(.3,1.3):Math.PI-R(.3,1.3),H=R(86,116),L=R(17,33); for(const o of[0,-512,512])leaf(g,x,y+o,l,l*.6,a,H,54,L,3); }
  return cut(g,w,h,[40,70,20],true); }
export function grass(){ const N=256,[,g]=cv(N); seed(61);
  for(let k=0;k<46;k++){ const x=R(70,186),t=x/128-1,l=R(110,238); g.strokeStyle=`hsl(${R(72,104)},${R(42,60)}%,${lerp(14,36,k/46)}%)`; g.fillStyle=g.strokeStyle; const ex=x+t*90+R(-26,26),ey=256-l; g.beginPath(); g.moveTo(x-4,256); g.quadraticCurveTo(x-3+t*20,256-l*.6,ex,ey); g.quadraticCurveTo(x+4+t*20,256-l*.55,x+4,256); g.fill(); }
  return cut(g,N,N,[54,84,24]); }
export function broad(){ const w=256,h=512,[,g]=cv(w,h); seed(71);
  g.save(); g.beginPath(); g.moveTo(128,505); g.bezierCurveTo(-30,400,10,130,128,8); g.bezierCurveTo(246,130,286,400,128,505); g.clip();
  const gr=g.createLinearGradient(0,0,w,0); gr.addColorStop(0,'#2f6a1f'); gr.addColorStop(.49,'#4b8a2b'); gr.addColorStop(.51,'#2c611d'); gr.addColorStop(1,'#3c7a26'); g.fillStyle=gr; g.fillRect(0,0,w,h);
  for(let i=0;i<30;i++){ const y=500-i*17; for(const s of[-1,1]){ g.strokeStyle='rgba(150,195,90,.5)'; g.lineWidth=2; g.beginPath(); g.moveTo(128,y); g.quadraticCurveTo(128+s*60,y-20,128+s*130,y-66); g.stroke(); g.strokeStyle='rgba(10,40,8,.35)'; g.lineWidth=5; g.beginPath(); g.moveTo(128,y+6); g.quadraticCurveTo(128+s*60,y-14,128+s*130,y-60); g.stroke(); } }
  g.strokeStyle='#a9c868'; g.lineWidth=6; g.beginPath(); g.moveTo(128,512); g.lineTo(128,10); g.stroke();
  for(let i=0;i<90;i++){ const x=R(20,236),y=R(30,490),r=R(1.2,4.2); g.fillStyle='rgba(8,34,8,.45)'; g.beginPath(); g.arc(x+r*.3,y+r*.5,r*1.1,0,7); g.fill(); g.fillStyle='rgba(180,225,170,.55)'; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); g.fillStyle='#fff'; g.beginPath(); g.arc(x-r*.3,y-r*.3,r*.35,0,7); g.fill(); }
  g.restore(); g.globalCompositeOperation='destination-out'; for(const s of[-1,1])for(let i=0;i<6;i++){ const y=130+i*58+(s>0?20:0); g.beginPath(); g.moveTo(128+s*46,y+30); g.quadraticCurveTo(128+s*90,y+8,128+s*140,y-34); g.lineTo(128+s*140,y-14); g.quadraticCurveTo(128+s*90,y+24,128+s*46,y+30); g.fill(); }
  return cut(g,w,h,[52,104,34]); }
export function flower(){ const N=128,[,g]=cv(N); g.translate(64,64); for(let i=0;i<5;i++){ g.save(); g.rotate(i*1.2566); const q=g.createRadialGradient(0,-8,2,0,-30,34); q.addColorStop(0,'#c2185b'); q.addColorStop(.35,'#ff7fae'); q.addColorStop(1,'#ffe3ee'); g.fillStyle=q; g.beginPath(); g.ellipse(0,-31,19,29,0,0,7); g.fill(); g.restore(); } g.fillStyle='#ffc93c'; g.beginPath(); g.arc(0,0,9,0,7); g.fill(); return cut(g,N,N,[255,140,180]); }
export function wings(){ // four kinds side by side; each cell is one wing, hinge on its left edge
  const N=128,[,g]=cv(N*4,N); const K=[['#0b1c3a','#1f8bff','#7fe0ff'],['#2a1206','#ff7a1a','#ffc46b'],['#3a3208','#ffe04a','#fff7b8'],['#5a3300','#ffc21f','#fff0a0']];
  K.forEach((k,i)=>{ g.save(); g.translate(i*N,0); const sh=q=>{ g.beginPath(); g.moveTo(2,64); g.bezierCurveTo(16,14/q,84*q,-6/q,120*q,14/q); g.bezierCurveTo(124*q,44,92*q,62,66*q,68); g.bezierCurveTo(98*q,76,98*q,104*q,76*q,120*q); g.bezierCurveTo(44*q,124*q,14,96*q,2,64); g.closePath(); };
    g.fillStyle=k[0]; sh(1); g.fill(); g.save(); g.translate(4,6); g.scale(.86,.88); const q=g.createRadialGradient(10,64,4,40,64,100); q.addColorStop(0,k[2]); q.addColorStop(.5,k[1]); q.addColorStop(1,k[1]); g.fillStyle=q; sh(1); g.fill(); g.restore();
    g.strokeStyle=k[0]; g.lineWidth=2.4; for(const e of[[108,18],[90,40],[64,62],[86,84],[66,110],[34,104]]){ g.beginPath(); g.moveTo(2,64); g.lineTo(...e); g.stroke(); }
    g.fillStyle='#fff'; for(const e of[[110,16],[106,28],[98,39],[88,94],[82,106],[72,114]]){ g.beginPath(); g.arc(e[0],e[1],2.4,0,7); g.fill(); } g.restore(); });
  return cut(g,N*4,N,[30,30,30]); }
export function puff(){ const N=128,d=new Uint8Array(N*N*4); for(let y=0;y<N;y++)for(let x=0;x<N;x++){ const u=x/N*2-1,v=y/N*2-1,r=Math.hypot(u,v); const a=clamp(1-r)*clamp(1-r)*(3-2*clamp(1-r)); d.set([255,255,255,255*a*clamp(.25+1.25*fbm(x/20,y/20,4)-.1)],(y*N+x)*4); } return data(d,N,N,false,false); }

export function straw(){ const N=256,[,g]=cv(N); seed(88); for(let k=0;k<150;k++){ const x=R(6,250),l=R(170,254); g.strokeStyle=`hsl(${R(33,46)},${R(28,48)}%,${lerp(16,56,k/150)*R(.8,1.1)}%)`; g.lineWidth=R(2,5); g.beginPath(); g.moveTo(x,256); g.quadraticCurveTo(x+R(-10,10),256-l*.5,x+R(-22,22),256-l); g.stroke(); } return cut(g,N,N,[120,92,52]); }
