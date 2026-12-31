// Friendly people: tied villagers, boat rowers, Yuki and the cooks. Loaded only when a chapter needs them.
import * as THREE from 'three';
import {Person,someone} from './people.js';
import {H} from './terrain.js';
import {CITY} from './route.js';
import {tube} from './plants.js';
import {R} from './util.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export class Crowd{
  constructor(scene,T){ this.scene=scene; this.T=T; this.A=[]; }
  add(i,o,x,y,z,yaw=0){ const p=new Person(this.scene,this.T,someone(i,o)); p.pos.set(x,y,z); p.yaw=p.home=yaw; this.A.push(p); return p; }
  tied(q){ const i=this.A.length; const p=this.add(i*3+1,{mode:'sit',hat:false,name:'Villager'},q.x,q.y,q.z,Math.atan2(182-q.x,8-q.z)); const m=new THREE.Mesh(tube([...Array(37)].map((_,k)=>{ const a=k/12*6.2832; return V(Math.cos(a)*.23,.62+k*.006,Math.sin(a)*.19-.10); }),.017,90,5,30),new THREE.MeshStandardMaterial({color:0xb99a62,roughness:.95})); m.position.copy(p.pos); m.rotation.y=p.yaw; this.scene.add(m); q.end=()=>{ this.scene.remove(m); this.drop(p); }; return{free:()=>{ m.visible=false; p.mode=p.o.mode='talk'; p.o.seat=0; }}; }
  drop(p){ this.A=this.A.filter(q=>q!==p); for(const m of[...p.m,p.sh,p.hat])if(m)this.scene.remove(m); }
  market(mk){ let j=0; for(const b of mk.boats){ const p=this.add(60+j*7+(j%3),{hat:j%4!==3,mode:b.path?'row':'sit',sit:!b.path,kind:b.path?(j%2?0:2):[1,3,1,0][j%4]},0,.07,b.path?-2.0:-1.95); p.boat=b; p.parent=b.G.matrixWorld; j++; } }
  city(c){ const SX=CITY.shop,Y=31.17,z=c.lady[1]-.02; this.yuki=this.add(120,{name:'Yuki',mode:'eat',seat:.70,hat:false,kind:1,robe:0x8c2f3c,robe2:0xf6dcc8,obi:0x24395c,pat:4},c.lady[0],Y,z); this.add(131,{mode:'eat',seat:.70,hat:false,kind:2},SX+1.3,Y,z); this.add(125,{mode:'cook',hat:false,kind:0,robe:0xa8a49a,robe2:0x9aa2a8,obi:0x24395c,pat:0},SX+.2,Y,109.95,3.14); }
  beach(b){ for(const[i,q]of b.boats.entries()){ const p=this.add(200+i*3,{mode:'sit',hat:true},0,.07,-1.95); p.boat=q; p.parent=q.G.matrixWorld; } b.homes.forEach((h,i)=>{ if(i%2===0)this.add(173+i,{mode:i===2?'hold':'talk',hat:false,kind:[1,0,2,0,0][i]},h[0]+.9,h[4]+.03,h[1]-h[3]-1.0,3.14); }); }
  update(dt,cam,fwd){ for(const p of this.A){ if(!p.parent){ p.show=Math.hypot(p.pos.x-cam.x,p.pos.z-cam.z)<70; p.update(dt,cam,fwd); continue; } const b=p.boat,e=p.parent.elements,q=p.pos,o=V(e[0]*q.x+e[8]*q.z+e[12],e[13],e[2]*q.x+e[10]*q.z+e[14]); if(b.path&&b.lo&&p.mode==='row'){ p.row=(b.drive?1:-.2)*(b.s-.4); p.grip=[b.lo,b.hi].map(q=>V(q.x,q.y-.07,q.z+2.0).multiplyScalar(1/p.scale)); } const d=cam.distanceTo(o); p.show=b.G.visible&&d<75&&(d<3||(o.x-cam.x)*fwd.x+(o.y-cam.y)*fwd.y+(o.z-cam.z)*fwd.z>-1.5); p.update(dt,V().copy(q).add(cam).sub(o),{x:0,y:0,z:0}); } }
}
