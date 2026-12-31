// The way east: hollow branch, bear clearing, chase path, ravine, tree village. Pure maths, no drawing.
import {clamp,lerp,smooth,fbm,noise} from './util.js';
export const RT=[[27,0,30,5],[40,0,30,2.9],[51,1,30,2.5],[62,2,30,3.6],[70,7,29.8,9],[77,8,29.8,10],[89,2,29.9,6],[102,-11,30.4,4.4],[116,-15,31,4.4],[130,-7,31.2,4.6],[140,5,31,6],[146,8,31,7],[152,8,31,7],[182,8,31,32]];
// Second path, from the bear's clearing to the floating market, and the market itself (a long rectangle round the canal)
export const RT2=[[77,8,29.8,10],[79,-5,30,3.6],[81,-20,30.6,3.4],[85,-36,30.8,3.6],[94,-52,30.4,3.8],[106,-66,30.1,4],[114,-78,30,5],[116,-88,30,8]], MK={x0:88,x1:212,z0:-142,z1:-82,zs:-98,zn:-124,wy:28.6,bx:150};
export const LOG={x0:40,x1:62,r:2.15,y:30.16,zc:x=>(x-40)/11}, POND=[69.5,15.5], VC=[182,8,31], RAV=z=>146+2.2*Math.sin((z-8)*.09), BX0=141.6, BX1=150.4;
// Third path, from the tree village to the railway; the city street and the beach
export const RT3=[[182,8,31,32],[193,42,31,4.5],[198,58,31,4],[201,72,31,5],[204,82,31,8]], ST_={x0:172,x1:318,z0:80,z1:106}, TRZ=97, CITY={x0:362,x1:790,y:31,stop:640,shop:652}, BEACH={x:1250,z:0};
export const coast=x=>-6*Math.sin((x-1250)*.018)-3*Math.sin((x-1250)*.047+1)-26*smooth(95,150,Math.abs(x-1250));
export function beachH(x,z){ const s=z-coast(x); let y=s<0?Math.max(-7,s*.085):s<16?s*.075:1.2+(s-16)*.05+smooth(20,34,s)*1.1; y+=(fbm(x*.11,z*.11,3)-.5)*.9*smooth(14,30,s)+(fbm(x*.9,z*.9,2)-.5)*.05; const c=Math.abs(x-1250); y+=smooth(104,128,c)*(7+9*fbm(x*.05,z*.05,3))*smooth(-46,-20,z-coast(x)*.2); y+=smooth(58,84,s)*(9+7*fbm(x*.04,z*.04,3)); return y; }
const o={e:99,y:30,t:0};
export function route(x,z){ o.e=1e9; if(x>344){ o.e=-9; o.y=31; return o; } for(const L of x>66&&z<14?[RT,RT2]:x>150&&z>20?[RT,RT3]:[RT])for(let i=0;i<L.length-1;i++){ const a=L[i],b=L[i+1],ex=b[0]-a[0],ez=b[1]-a[1],t=clamp(((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez)),e=Math.hypot(x-a[0]-ex*t,z-a[1]-ez*t)-lerp(a[3],b[3],t); if(e<o.e){o.e=e;o.y=lerp(a[2],b[2],t);o.t=i+t} } if(z<-60){ const e=Math.max(MK.x0-x,x-MK.x1,MK.z0-z,z-MK.z1); if(e<o.e){o.e=e;o.y=30} } if(z>50&&x>150){ const e=Math.max(ST_.x0-x,x-ST_.x1,ST_.z0-z,z-ST_.z1); if(e<o.e){o.e=e;o.y=31} } return o; }
// ---- new lands
export const HILLS=[[2010,0,13,30],[2076,-8,12,22],[2124,6,11,24],[2184,-12,25,28],[2243,12,13,31.6]], FORT={x0:2996,x1:3194};
export const snowZ=x=>7*Math.sin((x-2500)*.028)*smooth(2530,2560,x)*(1-smooth(2670,2690,x));
export const snowY=x=>x<2600?36:lerp(36,13,smooth(2600,2682,x));
const snowW=x=>x<2548?19:x<2598?4.6:x<2680?9:x<2728?21:x<2738?6:16;
export function landH(x,z){ if(x<1900)return 0;
  if(x<2400){ let y=-34+(fbm(x*.03,z*.03,3)-.4)*18; for(const[a,b,r,t]of HILLS){ const d=Math.hypot(x-a,z-b)+(fbm(x*.14+a,z*.14,3)-.5)*5.5*smooth(r-3,r+6,Math.hypot(x-a,z-b)),e=d-r; const h=e<0?t+(fbm(x*.2,z*.2,3)-.5)*.5*smooth(0,-3,e):t-50*smooth(0,7,e)*(.78+.22*smooth(6,22,e)); if(h>y)y=h; } return y; }
  if(x<2900){ const c=Math.abs(z-snowZ(x))+(fbm(x*.1,z*.1,3)-.5)*3,w=snowW(x); let y=snowY(x)+(fbm(x*.16,z*.16,3)-.5)*.7*smooth(2548,2556,x); y+=smooth(w,w+9,c)*(17+9*fbm(x*.04,z*.04,3))+(fbm(x*.07,z*.07,3)-.4)*7*smooth(w+4,w+16,c); { const q=Math.hypot((x-2521)*.86,z); y-=3.4*smooth(17.5,15.5,q); } if(x>2752)y+=smooth(2752,2766,x)*24; if(x<2494)y+=smooth(2494,2482,x)*22; return y; }
  const dx=Math.max(FORT.x0-x,x-FORT.x1),dz=Math.abs(z)-34+(fbm(x*.06,3,3)-.5)*12,d=Math.max(dx,dz)+(fbm(x*.1,z*.1,3)-.5)*5; return lerp(6,-7,smooth(-1,13,d))+(x>3168?3.2*smooth(3168,3172,x)*(Math.abs(z)<18?1:smooth(26,18,Math.abs(z))):0); }
export function eastH(x,z,h){ if(x>1500)return landH(x,z); if(x>1000)return beachH(x,z); if(x>344)return 31; const w=smooth(31,40,x)*(z>0?lerp(1-smooth(52,64,z),1,smooth(140,155,x)):lerp(1,smooth(60,76,x),smooth(-48,-62,z))); if(w<=0)return h;
  const r=route(x,z),e=r.e+(fbm(x*.13,z*.13+9,2)-.5)*1.6*smooth(66,72,x); let y=r.y+(fbm(x*.35,z*.35,3)-.5)*.22;
  if(e>0)y+=8*smooth(0,5,e)+(fbm(x*.07+5,z*.07,3)-.3)*9*smooth(4,20,e);
  const p=Math.hypot(x-POND[0],(z-POND[1])*.9); y-=1.5*(1-smooth(2.6,5.2,p)); // fishing pool, fed by a brook from the bank
  if(z>POND[1]){ const c=Math.abs(x-(POND[0]+Math.sin(z*.22)*1.4)),k=1-smooth(.9,3.2,c); y=lerp(y,Math.min(y,r.y-1.0+Math.max(0,z-20)*.03),k); }
  const d=z<-70?99:Math.abs(x-RAV(z)); y-=11*(1-smooth(2.2,4.0,d+(noise(z*.7,3)-.5)*.8));
  if(z<-90&&z>-132){ const c=Math.min(MK.zs-z,z-MK.zn); if(c>-.5)y=lerp(y,26.3,smooth(-.12,.12,c)*smooth(62,68,x)); }
  if(z>84&&z<108&&x>170&&x<330)y=Math.max(y,0)*1; return lerp(h,y,w); }
