// Solid boxes (walls, crates, platforms) that feet, bullets and eyes all agree on.
import {H} from './terrain.js';
export const STAT=[], DYN=[]; // standing walls of a land; things that belong to the trap being played
export const box=(L,x0,x1,z0,z1,y0,y1,o={})=>{ const b={x0,x1,z0,z1,y0,y1,on:true,...o}; L.push(b); return b; };
export const each=f=>{ for(const L of[STAT,DYN])for(const b of L)if(b.on)f(b); };
export function floorBox(x,z,y,step=.62){ let h=-999,B=null; each(b=>{ if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&b.y1<=y+step&&b.y1>h&&!b.nofloor){h=b.y1;B=b} }); floorBox.b=B; return h; }
export function blockBox(x,z,px,pz,y,r=.34,ht=1.7){ let hit=null; each(b=>{ if(hit||b.y1<=y+.62||b.y0>=y+ht||b.pass)return; if(x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r){ const cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,ux=(b.x1-b.x0)/2+r,uz=(b.z1-b.z0)/2+r,now=Math.max(Math.abs(px-cx)-ux,Math.abs(pz-cz)-uz),nx=Math.max(Math.abs(x-cx)-ux,Math.abs(z-cz)-uz); if(nx<now-1e-5||now>=0)hit=b; } }); return hit; }
// how far a ray gets before a box stops it
export function rayBox(o,d,max=200){ let t=max,B=null,ax=0; each(b=>{ if(b.thin)return; let a=0,c=t,k=0; const f=(p,v,l,h,i)=>{ if(Math.abs(v)<1e-7)return p>l&&p<h; let u=(l-p)/v,w=(h-p)/v; if(u>w)[u,w]=[w,u]; if(u>a){a=u;k=i} if(w<c)c=w; return a<=c; }; if(f(o.x,d.x,b.x0,b.x1,1)&&f(o.y,d.y,b.y0,b.y1,2)&&f(o.z,d.z,b.z0,b.z1,3)&&a>0&&a<t){t=a;B=b;ax=k} }); rayBox.b=B; rayBox.ax=ax; return t; }
export function rayGround(o,d,max=200,ground=H){ let p=0; for(let t=.6;t<max;t+=Math.max(.5,t*.03)){ if(o.y+d.y*t<ground(o.x+d.x*t,o.z+d.z*t)){ let a=p,b=t; for(let i=0;i<6;i++){ const m=(a+b)/2; o.y+d.y*m<ground(o.x+d.x*m,o.z+d.z*m)?b=m:a=m; } return b; } p=t; } return max; }
