// Geometry helpers. Everything is flat-shaded triangles with vertex colours.
(() => {
const C = {};
const col = h => { if (typeof h !== 'number') return h; return C[h] || (C[h] = new THREE.Color(h)); };
const mix = (a, b, t) => col(a).clone().lerp(col(b), t);

class Geo {
  constructor(uv) { this.p = []; this.c = []; this.uv = uv ? [] : null; }
  tri(a, b, d, c) {
    const k = col(c);
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]);
    this.c.push(k.r, k.g, k.b, k.r, k.g, k.b, k.r, k.g, k.b);
    if (this.uv) this.uv.push(0, 0, 0, 0, 0, 0);
  }
  quad(a, b, c, d, k, uv) {
    this.tri(a, b, c, k); this.tri(a, c, d, k);
    if (this.uv && uv) { const n = this.uv.length - 12, [u0, v0, u1, v1] = uv;
      const q = [u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1]; for (let i = 0; i < 12; i++) this.uv[n + i] = q[i]; }
  }
  poly(pts, k) { for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], k); }
  // box centred in x/z, standing on y
  box(x, y, z, sx, sy, sz, k, rot = 0, top, taper = 1) {
    const c = Math.cos(rot), s = Math.sin(rot), a = sx / 2, b = sz / 2;
    const P = (u, v, h, t) => [x + (u * c + v * s) * t, y + h, z + (-u * s + v * c) * t];
    const p = [P(-a, -b, 0, 1), P(a, -b, 0, 1), P(a, b, 0, 1), P(-a, b, 0, 1), P(-a, -b, sy, taper), P(a, -b, sy, taper), P(a, b, sy, taper), P(-a, b, sy, taper)];
    this.quad(p[3], p[2], p[6], p[7], k); this.quad(p[1], p[0], p[4], p[5], k);
    this.quad(p[2], p[1], p[5], p[6], k); this.quad(p[0], p[3], p[7], p[4], k);
    this.quad(p[7], p[6], p[5], p[4], top === undefined ? k : top);
  }
  cyl(x, y, z, r0, r1, h, n, k, cap = true, rot = 0) {
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832 + rot, b = (i + 1) / n * 6.2832 + rot, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)];
      const p = (d, r, yy) => [x + d[0] * r, yy, z + d[1] * r];
      if (r1 > 0) this.quad(p(A, r0, y), p(B, r0, y), p(B, r1, y + h), p(A, r1, y + h), k);
      else this.tri(p(A, r0, y), p(B, r0, y), [x, y + h, z], k);
      if (cap && r1 > 0) this.tri(p(A, r1, y + h), p(B, r1, y + h), [x, y + h, z], k);
    }
  }
  // beam between two points
  beam(a, b, w, k) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1; d.forEach((v, i) => d[i] = v / L);
    let u = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], l = Math.hypot(...s); s = s.map(v => v / l * w / 2);
    let t = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
    const P = (o, i, j) => [o[0] + s[0] * i + t[0] * j, o[1] + s[1] * i + t[1] * j, o[2] + s[2] * i + t[2] * j];
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const m = q[i], n = q[(i + 1) % 4]; this.quad(P(a, ...n), P(a, ...m), P(b, ...m), P(b, ...n), k); }
  }
  blob(x, y, z, rx, ry, rz, k, seed = 1, jit = .18, dark) {
    const g = Geo.ico || (Geo.ico = (() => { const a = new THREE.IcosahedronGeometry(1, 1).attributes.position.array; return Array.from(a); })());
    const h = (a, b, c) => { const v = Math.sin(a * 12.9 + b * 78.2 + c * 37.7 + seed * 4.1) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i < g.length; i += 9) {
      const q = []; let my = 0;
      for (let j = 0; j < 9; j += 3) { const X = g[i + j], Y = g[i + j + 1], Z = g[i + j + 2], r = 1 - jit + jit * 2 * h(Math.round(X * 9), Math.round(Y * 9), Math.round(Z * 9));
        q.push([x + X * rx * r, y + Y * ry * r, z + Z * rz * r]); my += Y / 3; }
      this.tri(q[0], q[1], q[2], dark === undefined ? k : mix(dark, k, Math.min(1, Math.max(0, my * .7 + .6))));
    }
  }
  get count() { return this.p.length / 3; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}

window.DD = { Geo, col, mix };
})();
