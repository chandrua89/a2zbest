import * as THREE from 'three';
export const G = { t: 0, dt: 0, q: 1 };               // shared game state
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
export const TAU = Math.PI * 2;
export const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const dampA = (a, b, r, dt) => a + wrap(b - a) * (1 - Math.exp(-r * dt));
export const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const r2 = v => Math.round(v * 100) / 100;
export const r1 = v => Math.round(v * 10) / 10;
export const $ = id => document.getElementById(id);
export function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
export function tex(c, o = {}) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!o.data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Collects boxes and quads into one geometry with colour + uv.
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, col, uv = [0, 0, 1, 0, 1, 1, 0, 1], n) {
    const k = this.p.length / 3;
    if (!n) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l); }
    this.p.push(...a, ...b, ...c, ...d); this.n.push(...n, ...n, ...n, ...n); this.u.push(...uv);
    for (let j = 0; j < 4; j++) this.c.push(col[0], col[1], col[2]); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // box with sides mapped in metres / (su,sv); top flat
  box(x, y, z, w, h, d, col, su = 1, sv = 1, o = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2, uo = o.uo || 0, vo = o.vo || 0;
    const U = (l) => { const a = o.fit ? Math.max(1, Math.round(l / su)) : l / su; const v = o.fitv ? Math.max(1, Math.round(h / sv)) : h / sv; return [uo, vo, uo + a, vo, uo + a, vo + v, uo, vo + v]; };
    if (!o.noSides) {
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, U(w)); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, U(w));
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, U(d)); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, U(d));
    }
    if (!o.noTop) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], o.top || col, [0, 0, w / su, 0, w / su, d / su, 0, d / su]);
    if (o.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);
  }
  add(g, m, col) { // merge a BufferGeometry
    const q = g, P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv, k = this.p.length / 3, v = V3(), nm = m && new THREE.Matrix3().getNormalMatrix(m);
    for (let j = 0; j < P.count; j++) { v.fromBufferAttribute(P, j); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, j); if (m) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.u.push(U ? U.getX(j) : 0, U ? U.getY(j) : 0); this.c.push(...col); }
    if (q.index) for (let j = 0; j < q.index.count; j++) this.i.push(k + q.index.getX(j)); else for (let j = 0; j < P.count; j++) this.i.push(k + j);
    return this;
  }
  build() {
    const N = this.n; for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]); if (!(l > .01)) { N[k] = 0; N[k + 1] = 1; N[k + 2] = 0; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g;
  }
}
export const hex = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V3(sx, sy, sz));
