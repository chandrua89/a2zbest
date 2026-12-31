// Sky, weather, particles and tyre marks.
import * as THREE from 'three';
import { lerp, clamp, smooth, groundAt } from './world.js';
const col = h => new THREE.Color(h);

// ---- sky: keyed by sun height
const KEY = [ // sun height, zenith, horizon, sun colour, sun power, ambient sky, ambient ground, ambient power
  [-.35, '#0b1430', '#1c2a4d', '#8fa8e0', .8, '#5a74b4', '#38364c', 1.25],
  [-.08, '#27315f', '#c4627a', '#d98a8a', .7, '#8a80b8', '#5a4650', 1.1],
  [.06, '#4f74a8', '#ffb36b', '#ffb06a', 2.2, '#c9b4b8', '#9a6a4c', 1.5],
  [.30, '#4a9fcb', '#f6dcae', '#ffe0ae', 3.3, '#c9e0ee', '#c08a5c', 1.7],
  [1, '#3a94cc', '#dcebea', '#fff1d6', 3.7, '#d2e8f5', '#c89465', 1.8]].map(k => k.map((v, i) => typeof v === 'string' ? col(v) : v));
export class Sky {
  constructor(scene) {
    this.scene = scene; this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = c.bottom = -46; c.right = c.top = 46; c.near = 10; c.far = 420; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .03;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xc08a5c, 1.6); scene.add(this.sun, this.sun.target, this.hemi); scene.fog = new THREE.Fog(0xf6dcae, 250, 3300);
    this.u = { zen: { value: col('#4a9fcb') }, hor: { value: col('#f6dcae') }, sun: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: col('#fff') }, gc: { value: col('#54616f') }, night: { value: 0 }, gloom: { value: 0 }, time: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(4200, 40, 20), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 zen,hor,sun,sc,gc;uniform float night,gloom,time;
      float h3(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(hor,zen,1.-pow(1.-h,3.2));float s=max(dot(n,sun),0.);
      c+=sc*(pow(s,9.)*.22+pow(s,90.)*.35)*(1.-gloom);c=mix(c,vec3(1.,.96,.84)*1.6,smoothstep(.9993,.9995,s)*(1.-gloom)*step(-.02,sun.y));
      vec3 g=floor(n*210.);float st=step(.9972,h3(g))*smoothstep(.02,.3,n.y);c+=st*night*(.5+.5*sin(time*2.+h3(g+1.)*40.))*(1.-gloom);
      vec3 m=normalize(vec3(-sun.x,abs(sun.y)+.25,-sun.z));c=mix(c,vec3(.95,.95,.88),smoothstep(.9990,.9992,dot(n,m))*night*(1.-gloom));
      c=mix(c,mix(gc,gc*.2,night)*(1.+.25*h),gloom*.85);gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome); this.tmp = { a: col('#fff'), b: col('#fff') };
  }
  /** hour 0..24, gloom 0..1 */
  update(hour, gloom, focus, cam, time, dust = 0) {
    this.u.gc.value.set('#9aa3ad').lerp(this.tmp.a.set('#cf8f4c'), dust);
    const a = (hour - 6) / 12 * Math.PI, y = Math.sin(a), dir = new THREE.Vector3(Math.cos(a) * .85, y, .42).normalize(); this.h = y; let i = 0; while (i < KEY.length - 2 && y > KEY[i + 1][0]) i++; const A = KEY[i], B = KEY[i + 1], t = clamp((y - A[0]) / (B[0] - A[0]), 0, 1), m = (k, o) => o.copy(A[k]).lerp(B[k], t), u = this.u;
    m(1, u.zen.value); m(2, u.hor.value); m(3, u.sc.value); this.night = u.night.value = 1 - smooth(-.16, .04, y); u.sun.value.copy(dir); u.gloom.value = gloom; u.time.value = time;
    const lit = y > -.06 ? dir : new THREE.Vector3(-dir.x, Math.abs(dir.y) + .3, -dir.z).normalize(); m(3, this.sun.color); this.sun.intensity = lerp(A[4], B[4], t) * (1 - gloom * .82); m(5, this.hemi.color); m(6, this.hemi.groundColor); this.hemi.intensity = lerp(A[7], B[7], t) * (1 - gloom * .28); this.day = clamp((y + .2) / .5, .16, 1) * (1 - gloom * .25);
    const f = this.scene.fog; m(2, f.color).lerp(m(1, this.tmp.a), .22); this.tmp.b.set('#77828c').lerp(this.tmp.a.set('#c98a4a'), dust).multiplyScalar(lerp(1, .16, this.night)); f.color.lerp(this.tmp.b, gloom * .8); f.near = lerp(lerp(260, 60, gloom), 4, dust); f.far = lerp(lerp(3300, 900, gloom), 75, dust);
    this.sun.position.copy(focus).addScaledVector(lit, 200); this.sun.target.position.copy(focus); this.dome.position.copy(cam);
  }
}

// ---- particles: one instanced quad cloud. shapes: 0 soft hexagon puff, 1 angular chip, 2 dot
export class Particles {
  constructor(scene, n = 1100) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 })); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); for (const k of 'abc') { this[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, this[k]); }
    this.light = { value: 1 }; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { L: this.light }, vertexShader: `attribute vec4 a,b,c;varying vec2 v;varying vec4 k;varying float s;void main(){v=position.xy;k=b;s=c.y;float q=c.x,co=cos(q),si=sin(q);vec2 p=mat2(co,si,-si,co)*(position.xy*vec2(1.,c.z));vec4 w=viewMatrix*vec4(a.xyz,1.);w.xy+=p*a.w;gl_Position=projectionMatrix*w;}`,
      fragmentShader: `varying vec2 v;varying vec4 k;varying float s;uniform float L;void main(){float al=k.a;if(s<.5){vec2 q=abs(v);float h=max(q.x*.866+q.y*.5,q.y);if(h>.86)discard;al*=1.-smoothstep(.45,.86,h)*.65;}else if(s<1.5){if(abs(v.x)+abs(v.y)*.8>.9)discard;}else{if(dot(v,v)>1.)discard;}
      gl_FragColor=vec4(k.rgb*(s>2.5?1.:L),al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); g.instanceCount = n; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.q = col('#fff');
  }
  /** o: x,y,z, vx,vy,vz, life, size, grow, color, alpha, shape, g(gravity), drag, spin, asp, floor */
  add(o) { const p = this.p[this.i = (this.i + 1) % this.n]; Object.assign(p, { vx: 0, vy: 0, vz: 0, life: 1, size: .2, grow: 0, alpha: 1, shape: 0, g: 0, drag: 1, spin: 0, asp: 1, floor: false, rot: Math.random() * 6.28, lx: 0 }, o); p.max = p.life; this.q.set(o.color); p.r = this.q.r; p.gg = this.q.g; p.b = this.q.b; }
  update(dt) {
    const A = this.a.array, B = this.b.array, C = this.c.array;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i], k = i * 4; if (p.life <= 0) { A[k + 3] = 0; continue; } p.life -= dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt; p.size += p.grow * dt;
      if (p.floor && p.y < p.fy) { p.y = p.fy; p.vy *= -.25; p.vx *= .5; p.vz *= .5; p.spin *= .4; } const t = clamp(p.life / p.max, 0, 1);
      A[k] = p.x; A[k + 1] = p.y; A[k + 2] = p.z; A[k + 3] = Math.max(0, p.size); B[k] = p.r; B[k + 1] = p.gg; B[k + 2] = p.b; B[k + 3] = p.alpha * Math.min(1, t * 2) * Math.min(1, (1 - t) * 12); C[k] = p.rot; C[k + 1] = p.shape; C[k + 2] = p.asp;
    }
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}

// ---- rain streaks and snowfall: a box of drops that wraps round the camera, kept out of the cabin
export class Fall {
  constructor(scene, snow, n) {
    const L = snow ? 26 : 30, P = [], E = [], S = []; for (let i = 0; i < n; i++) { const x = Math.random() * L, y = Math.random() * L, z = Math.random() * L, s = Math.random(); for (let k = 0; k < (snow ? 1 : 2); k++) { P.push(x, y, z); E.push(k); S.push(s); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(E, 1)); g.setAttribute('s', new THREE.Float32BufferAttribute(S, 1));
    this.u = { off: { value: new THREE.Vector3() }, cam: { value: new THREE.Vector3() }, rel: { value: new THREE.Vector3() }, inv: { value: new THREE.Matrix4() }, al: { value: 0 }, t: { value: 0 }, px: { value: 500 }, c: { value: col(snow ? '#ffffff' : '#c4d3dd') } };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute float e,s;uniform vec3 off,cam,rel;uniform mat4 inv;uniform float t,px;varying float a;void main(){vec3 p=position+off;${snow ? 'p.x+=sin(t*1.3+s*40.)*.6;p.z+=cos(t+s*70.)*.6;' : ''}p=mod(p-cam,${L}.)-${(L / 2).toFixed(1)};a=1.-smoothstep(${(L * .3).toFixed(2)},${(L * .5).toFixed(2)},length(p));p+=cam;p+=rel*e*.028;vec3 q=(inv*vec4(p,1.)).xyz;if(abs(q.x)<.95&&q.y<1.65&&q.z<1.5&&q.z>-2.4)a=0.;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=px*(s>.7?.055:.028)/max(.5,-v.z);}`, fragmentShader: `uniform vec3 c;uniform float al;varying float a;void main(){${snow ? 'vec2 q=abs(gl_PointCoord-.5);if(q.x+q.y*.8>.48)discard;' : ''}gl_FragColor=vec4(c,a*al);
      #include <colorspace_fragment>
      }` }); this.o = snow ? new THREE.Points(g, m) : new THREE.LineSegments(g, m); this.o.frustumCulled = false; scene.add(this.o); this.L = L; this.snow = snow;
  }
  update(dt, cam, carV, carInv, amount, wind, light, px) {
    const u = this.u; this.o.visible = amount > .02; if (!this.o.visible) return; const f = this.snow ? [wind.x * .8, -1.7, wind.z * .8] : [wind.x * 1.4, -19, wind.z * 1.4]; u.off.value.x = (u.off.value.x + f[0] * dt) % this.L; u.off.value.y = (u.off.value.y + f[1] * dt) % this.L; u.off.value.z = (u.off.value.z + f[2] * dt) % this.L; u.cam.value.copy(cam); u.rel.value.set(f[0] - carV.x, f[1] - carV.y, f[2] - carV.z); u.inv.value.copy(carInv); u.al.value = amount * (this.snow ? .95 : .55) * lerp(.45, 1, light); u.t.value += dt; u.px.value = px;
  }
}

// ---- tyre tracks and skid marks
export class Tracks {
  constructor(scene, n = 1400) {
    this.n = n; this.i = 0; this.last = [null, null, null, null]; const g = this.g = new THREE.BufferGeometry(); this.P = new THREE.BufferAttribute(new Float32Array(n * 12), 3); this.C = new THREE.BufferAttribute(new Float32Array(n * 16), 4); g.setAttribute('position', this.P); g.setAttribute('color', this.C); const ix = []; for (let i = 0; i < n; i++) { const k = i * 4; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(ix);
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 1; scene.add(this.m);
  }
  mark(w, x, y, z, lx, lz, c, a) {
    const L = this.last[w]; if (a <= 0) { this.last[w] = null; return; } if (L && Math.hypot(L.x - x, L.z - z) < .34) return; const now = { x, y: y + .022, z, lx: lx * .1, lz: lz * .1 };
    if (L && Math.hypot(L.x - x, L.z - z) < 3) { const k = this.i * 12, q = this.i * 16, P = this.P.array, C = this.C.array; P.set([L.x + L.lx, L.y, L.z + L.lz, L.x - L.lx, L.y, L.z - L.lz, now.x + now.lx, now.y, now.z + now.lz, now.x - now.lx, now.y, now.z - now.lz], k); const s = this.i % 2 ? 1 : .72; for (let j = 0; j < 4; j++) C.set([c[0], c[1], c[2], a * s], q + j * 4); this.P.needsUpdate = this.C.needsUpdate = true; this.i = (this.i + 1) % this.n; }
    this.last[w] = now;
  }
}

// ---- windscreen: rain beads cleared by the wipers, and edge fog cleared by the defroster
export class Glass {
  constructor(parent) {
    const c = this.c = document.createElement('canvas'); c.width = 512; c.height = 256; this.x = c.getContext('2d'); this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.PlaneGeometry(1, 1, 8, 6), P = g.attributes.position, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const u = U.getX(i), v = U.getY(i), w = lerp(.79, .655, v), y = lerp(1.015, 1.54, v); P.setXYZ(i, lerp(w, -w, u), y + .006, .985 - (y - 1) * 1.235 + .008); }
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.t, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.m.renderOrder = 6; this.m.visible = false; parent.add(this.m); this.drops = document.createElement('canvas'); this.drops.width = 512; this.drops.height = 256; this.d = this.drops.getContext('2d'); this.wet = 0; this.fog = 0; this.k = 0;
  }
  update(dt, rain, cold, defrost, sweep, speed, light) {
    this.fog = clamp(this.fog + (cold && !defrost ? dt * .05 : -dt * (defrost ? .35 : .08)), 0, 1); this.wet = clamp(this.wet + (rain > .05 ? dt : -dt * .12), 0, 1); this.m.visible = this.wet > .01 || this.fog > .02; if (!this.m.visible) return; this.k += dt; if (this.k < .033) return; const st = this.k; this.k = 0; const d = this.d, W = 512, H = 256;
    if (rain > .05) for (let i = 0; i < rain * 26; i++) { const r = 1 + Math.random() * 2.6; d.fillStyle = `rgba(222,236,245,${.35 + Math.random() * .4})`; d.beginPath(); d.ellipse(Math.random() * W, Math.random() * H, r, r * (1.1 + speed * .03), 0, 0, 7); d.fill(); }
    d.globalCompositeOperation = 'destination-out'; d.fillStyle = `rgba(0,0,0,${rain > .05 ? .012 : .06})`; d.fillRect(0, 0, W, H);
    if (sweep != null) { d.lineWidth = 34; d.lineCap = 'round'; for (const px of [.52, -.12]) for (const a of [sweep, this.ls ?? sweep]) { d.beginPath(); const X = (.79 - px) / 1.58 * W, Y = H * .98; d.moveTo(X + Math.cos(a) * 14, Y - Math.sin(a) * 14); d.lineTo(X + Math.cos(a) * .62 / 1.58 * W, Y - Math.sin(a) * .62 / .86 * H); d.stroke(); } this.ls = sweep; } d.globalCompositeOperation = 'source-over';
    const x = this.x; x.clearRect(0, 0, W, H); if (this.fog > .02) { const g = x.createRadialGradient(W / 2, H * .55, 60 * (1.6 - this.fog), W / 2, H * .55, 300); g.addColorStop(0, 'rgba(230,240,246,0)'); g.addColorStop(1, `rgba(230,240,246,${.85 * this.fog})`); x.fillStyle = g; x.fillRect(0, 0, W, H); } x.drawImage(this.drops, 0, 0); this.m.material.color.setScalar(lerp(.35, 1, light)); this.t.needsUpdate = true;
  }
}
