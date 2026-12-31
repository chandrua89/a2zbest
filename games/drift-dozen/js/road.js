// Roads. Every map is one closed road drawn as a smooth curve through [x, z, height] points.
// It opens up in the corners, climbs, dips, and may cross over itself on a bridge.
(() => {
const { mix } = DD, DS = 3, TAU = Math.PI * 2;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
class Path {
  constructor(pts, base, wide) {
    // centripetal curve through the points, then even 3 m steps
    const n = pts.length, raw = []; for (let i = 0; i < n; i++) { const P = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]], t = [0]; for (let q = 1; q < 4; q++) t.push(t[q - 1] + Math.sqrt(Math.hypot(P[q][0] - P[q - 1][0], P[q][1] - P[q - 1][1]))); const L = Math.ceil(Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1])); for (let s = 0; s < L; s++) { const u = t[1] + (t[2] - t[1]) * s / L, v = [0, 1, 2].map(k => { const f = (a, b, A, B) => (A[k] || 0) * ((t[b] - u) / (t[b] - t[a])) + (B[k] || 0) * ((u - t[a]) / (t[b] - t[a])), a1 = f(0, 1, P[0], P[1]), a2 = f(1, 2, P[1], P[2]), a3 = f(2, 3, P[2], P[3]), b1 = a1 * (t[2] - u) / (t[2] - t[0]) + a2 * (u - t[0]) / (t[2] - t[0]), b2 = a2 * (t[3] - u) / (t[3] - t[1]) + a3 * (u - t[1]) / (t[3] - t[1]); return b1 * (t[2] - u) / (t[2] - t[1]) + b2 * (u - t[1]) / (t[2] - t[1]); }); raw.push(v); } }
    const seg = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; seg.push(seg[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const len = seg[raw.length], N = this.n = Math.round(len / DS), F = () => new Float32Array(N); Object.assign(this, { closed: true, x: F(), y: F(), z: F(), tx: F(), tz: F(), k: F(), w: F() });
    for (let i = 0, j = 0; i < N; i++) { const s = i / N * len; while (seg[j + 1] < s) j++; const u = (s - seg[j]) / (seg[j + 1] - seg[j] || 1), a = raw[j], b = raw[(j + 1) % raw.length]; this.x[i] = a[0] + (b[0] - a[0]) * u; this.z[i] = a[1] + (b[1] - a[1]) * u; this.y[i] = a[2] + (b[2] - a[2]) * u; }
    const relax = (a, it) => { for (let q = 0; q < it; q++) { const b = a.slice(); for (let i = 0; i < N; i++) a[i] = b[i] * .5 + (b[(i + N - 1) % N] + b[(i + 1) % N]) * .25; } }; this.relax = relax; relax(this.x, 14); relax(this.z, 14); relax(this.y, 30); this.finish(); const k2 = this.k.slice(); relax(k2, 10); for (let i = 0; i < N; i++) this.w[i] = base + wide * ss((Math.abs(k2[i]) - .004) / .02); relax(this.w, 14);
  }
  finish() { const { x, z, n } = this; this.s = new Float32Array(n + 1); let L = 0; for (let i = 0; i < n; i++) { this.s[i] = L; const j = (i + 1) % n; L += Math.hypot(x[j] - x[i], z[j] - z[i]); } this.s[n] = this.len = L; for (let i = 0; i < n; i++) { const a = this.at(i - 1), b = this.at(i + 1), dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1; this.tx[i] = dx / l; this.tz[i] = dz / l; } for (let i = 0; i < n; i++) { const a = this.at(i - 1), b = this.at(i + 1); this.k[i] = -wrap(Math.atan2(this.tx[b], this.tz[b]) - Math.atan2(this.tx[a], this.tz[a])) / (2 * DS); } }
  at(i) { return ((i % this.n) + this.n) % this.n; }
  pt(i, l, dy = 0) { i = this.at(i); const k = this.k[i]; if (k * l > 0 && Math.abs(l) > .86 / Math.abs(k)) l = Math.sign(l) * .86 / Math.abs(k); return [this.x[i] - this.tz[i] * l, this.y[i] + dy, this.z[i] + this.tx[i] * l]; }
  near(x, z, hint, y) {
    let bi = 0, bd = 1e9; const n = this.n, all = () => { bd = 1e9; for (let i = 0; i < n; i++) { const e = y === undefined ? 0 : (this.y[i] - y) * 4, d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2 + e * e; if (d < bd) { bd = d; bi = i; } } };
    if (hint === undefined) all(); else { for (let q = hint - 8; q <= hint + 8; q++) { const i = this.at(q), d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } if (bd > 1600) all(); }
    const dx = x - this.x[bi], dz = z - this.z[bi], a = dx * this.tx[bi] + dz * this.tz[bi], j = this.at(bi + (a > 0 ? 1 : -1)), t = clamp(Math.abs(a) / DS, 0, 1), L = (A, c) => A[bi] + (A[c] - A[bi]) * t, tx = L(this.tx, j), tz = L(this.tz, j);
    return { i: bi, s: this.s[bi] + a, lat: -(x - L(this.x, j)) * tz + (z - L(this.z, j)) * tx, y: L(this.y, j), tx, tz, k: this.k[bi], hw: L(this.w, j) };
  }
}
class Track {
  constructor(def) {
    this.def = def; const S = def.scale || 1.55, p = this.main = new Path(def.pts.map(q => [q[0] * S, q[1] * S, (q[2] || 0) * (def.rise || 1.15)]), def.hw || 7.6, def.wide || 4.6);
    // the start line sits near the end of the first straight
    const A = def.pts[0], B = def.pts[1], f = def.start || .72, i0 = p.near((A[0] + (B[0] - A[0]) * f) * S, (A[1] + (B[1] - A[1]) * f) * S).i, rot = a => a.map((_, i) => a[(i + i0) % a.length]); for (const k of ['x', 'y', 'z', 'w']) p[k] = rot(p[k]); p.finish();
    this.paths = [p]; this.len = p.len; this.run = def.run || 2.2; this.hash = new Map(); for (let i = 0; i < p.n; i++) { const k = (p.x[i] >> 4) + ',' + (p.z[i] >> 4); (this.hash.get(k) || this.hash.set(k, []).get(k)).push(i); }
    // where does the road pass over itself? those parts are bridges
    const br = this.bridge = new Uint8Array(p.n), under = this.under = new Uint8Array(p.n); for (let i = 0; i < p.n; i++) for (let j = 0; j < p.n; j += 1) { if (p.y[i] - p.y[j] > 4.5 && Math.hypot(p.x[i] - p.x[j], p.z[i] - p.z[j]) < p.w[i] + p.w[j] + 5) { for (let q = -7; q <= 7; q++) br[p.at(i + q)] = 1; under[j] = 1; } } for (const [a, b] of def.bridges || []) { const q0 = p.near(a[0] * S, a[1] * S).i, q1 = p.near(b[0] * S, b[1] * S).i; const N = p.at(q1 - q0), rev = N > p.n / 2; for (let q = 0; q <= (rev ? p.n - N : N); q++) br[p.at((rev ? q1 : q0) + q)] = 1; }
    this.zones = this.findZones();
  }
  get line() { return this._l || (this._l = [this.raceLine()]); }
  lim(i) { return this.main.w[this.main.at(i)] + this.run; }
  // free space to the nearest road edge (any level)
  clear(x, z, skipBridge) { let b = 60; const p = this.main, X = x >> 4, Z = z >> 4; for (let a = -4; a <= 4; a++) for (let c = -4; c <= 4; c++) { const L = this.hash.get((X + a) + ',' + (Z + c)); if (L) for (const i of L) { if (skipBridge && this.bridge[i]) continue; const d = Math.hypot(p.x[i] - x, p.z[i] - z) - p.w[i] - this.run; if (d < b) b = d; } } return b; }
  locate(x, z, st, y) { const L = this.main.near(x, z, st.im, y); st.im = L.i; L.path = this.main; L.pi = 0; L.prog = L.s; return L; }
  gridPos(i) { const p = this.main, s = p.len - 9 - i * 6.4, j = p.at(Math.floor(s / p.len * p.n)), q = p.pt(j, i % 2 ? 3.3 : -3.3); return { x: q[0], y: q[1], z: q[2], h: Math.atan2(p.tx[j], p.tz[j]) }; }
  findZones() { const p = this.main, W = Math.round(240 / DS), out = [], sc = i => { let t = 0; for (let q = 0; q < W; q++) t += Math.min(.035, Math.abs(p.k[p.at(i + q)])); return t; }, S = []; for (let i = 24; i < p.n - W - 18; i++) S.push([sc(i), i]); S.sort((a, b) => b[0] - a[0]); for (const [, i] of S) { if (out.length >= 4) break; if (out.every(q => Math.abs(q[0] - i) > W + 14)) out.push([i, i + W]); } return out.sort((a, b) => a[0] - b[0]); }
  zoneAt(i) { for (let q = 0; q < this.zones.length; q++) if (i >= this.zones[q][0] && i <= this.zones[q][1]) return q; return -1; }
  raceLine() { const p = this.main, n = p.n, lat = new Float32Array(n), X = i => p.x[i] - p.tz[i] * lat[i], Z = i => p.z[i] + p.tx[i] * lat[i]; for (let it = 0; it < 400; it++) for (let i = 0; i < n; i++) { const m = p.w[i] - 2.4, a = p.at(i - 2), b = p.at(i + 2), l = -((X(a) + X(b)) / 2 - p.x[i]) * p.tz[i] + ((Z(a) + Z(b)) / 2 - p.z[i]) * p.tx[i]; lat[i] = clamp(lat[i] + (l - lat[i]) * .5, -m, m); } const k = new Float32Array(n); for (let i = 0; i < n; i++) { const a = p.at(i - 3), b = p.at(i + 3), x1 = X(i) - X(a), z1 = Z(i) - Z(a), x2 = X(b) - X(i), z2 = Z(b) - Z(i); k[i] = -wrap(Math.atan2(x2, z2) - Math.atan2(x1, z1)) / ((Math.hypot(x1, z1) + Math.hypot(x2, z2)) / 2 || 1); } return { lat, k }; }
}
/* ---- the nine maps ---- */
const TRACKS = [
  { id: 'ward', name: 'Lantern Ward', biome: 'Neon city at dusk', theme: 'city', run: 1.6, pts: [[-175, -84], [-60, -92], [70, -92], [150, -74], [178, -5, 1], [140, 58, 4], [50, 66, 7.5], [-14, 34, 8.6], [-24, -30, 8.8], [-22, -92, 8.8], [-26, -150, 8], [-76, -190, 5.5], [-146, -170, 3], [-222, -146, 1], [-236, -100]] },
  { id: 'steps', name: 'Snow Steps', biome: 'Frozen mountain hairpins', theme: 'snow', snow: 1, run: 2, pts: [[-150, -128, 0], [-40, -136, 1], [70, -134, 3], [136, -112, 5], [128, -74, 8], [40, -70, 11], [-60, -74, 14], [-108, -46, 16.5], [-78, -12, 19], [20, -12, 22], [100, -16, 25], [142, 16, 27.5], [112, 52, 29], [20, 46, 29], [-60, 52, 27], [-134, 74, 22], [-196, 44, 15], [-212, -30, 8], [-200, -100, 2]] },
  { id: 'bloom', name: 'Blossom Cascade', biome: 'Pink hills & red bridges', theme: 'bloom', run: 1.8, pts: [[-170, -66, 2], [-76, -104, 3.5], [16, -84, 5], [66, -22, 7], [38, 36, 9.5], [-26, 66, 12], [-24, 126, 14], [56, 152, 15.5], [136, 120, 16], [172, 44, 16.5], [160, -38, 17], [102, -66, 17], [36, -46, 16.5], [-28, -18, 14], [-92, 12, 9.5], [-146, 16, 6], [-196, -18, 3]] },
  { id: 'launch', name: 'Launch Bay', biome: 'Beach & rocket pad', theme: 'beach', run: 3, pts: [[-174, -74, 2], [-80, -100, 2], [24, -100, 3], [106, -84, 4], [156, -34, 5], [128, 22, 6], [70, 24, 6], [34, 66, 5], [68, 118, 4], [46, 164, 3], [-16, 162, 3], [-54, 118, 3], [-40, 62, 4], [-76, 24, 5], [-126, 42, 4], [-154, 96, 3], [-208, 84, 2], [-222, 8, 2]] },
  { id: 'dam', name: 'Red Dam', biome: 'Canyon, dam & rock tunnel', theme: 'canyon', run: 2, pts: [[-184, -92, 12], [-90, -98, 12], [4, -98, 12], [96, -92, 12], [156, -58, 13], [166, 6, 15.5], [118, 46, 17], [58, 32, 18], [14, 66, 16], [38, 122, 12.5], [-6, 160, 10], [-70, 142, 9], [-86, 86, 9], [-64, 36, 10], [-104, 4, 11], [-164, 26, 12], [-220, -4, 12], [-232, -62, 12]], tunnels: [[[156, -58], [166, 6]]] },
  { id: 'bay', name: 'Midnight Bay', biome: 'Night tunnel & spiral ramp', theme: 'bay', run: 1.6, pts: [[-176, -92, 3], [-76, -104, 2], [30, -104, 2], [116, -92, 3], [166, -50, 5], [170, 16, 7.5], [122, 62, 9.5], [74, 16, 11.5], [120, -30, 13.5], [168, 14, 15.5], [184, 84, 16], [132, 134, 14.5], [50, 134, 12], [-34, 104, 9], [-108, 112, 6.5], [-184, 72, 4.5], [-214, -10, 3.5]], tunnels: [[[-76, -104], [96, -96]]] },
  { id: 'temple', name: 'Tiger Temple', biome: 'Deep jungle ruins', theme: 'jungle', run: 2, pts: [[-176, -62, 6], [-92, -92, 7], [-4, -82, 9], [58, -46, 11.5], [50, 14, 14], [-14, 44, 16], [-24, 102, 17], [40, 144, 17], [122, 128, 16], [170, 62, 15], [160, -14, 14.5], [148, -92, 13], [92, -148, 10.5], [0, -164, 8.5], [-94, -166, 7], [-184, -146, 6], [-226, -100, 6]], bridges: [[[164, 20], [152, -70]]] },
  { id: 'plains', name: 'Golden Plains', biome: 'Savanna & wild animals', theme: 'savanna', run: 3, pts: [[-184, -64, 3], [-92, -106, 4], [22, -114, 4], [114, -82, 5.5], [134, -16, 7.5], [80, 26, 8.5], [8, 10, 8], [-34, 54, 7], [6, 106, 6], [92, 98, 5], [166, 128, 4], [146, 184, 3], [42, 192, 3], [-64, 170, 4], [-136, 124, 5], [-138, 48, 5], [-206, 20, 4]] },
  { id: 'farm', name: 'Green Valley', biome: 'Hills, lake & farms', theme: 'valley', run: 2.4, pts: [[-164, -106, 3], [-52, -122, 4], [62, -116, 6.5], [146, -82, 10], [156, -8, 13.5], [92, 26, 15.5], [18, 4, 16], [-44, 28, 14.5], [-52, 88, 12], [12, 118, 10], [92, 104, 8], [156, 136, 6], [114, 186, 5], [0, 194, 4], [-106, 176, 3], [-156, 104, 3], [-216, 42, 3], [-222, -54, 3]], bridges: [[[-30, 14], [-52, 80]]] },
];
const ROUTES = ['Forward', 'Reverse'];
const routeDef = (i, r) => { const d = TRACKS[i]; return Object.assign({}, d, { ti: i, route: r ? 1 : 0 }, r ? { pts: [d.pts[1], d.pts[0], ...d.pts.slice(2).reverse()], start: .9 } : {}); };
Object.assign(DD, { rng, clamp, ss, wrap, Path, Track, TRACKS, ROUTES, routeDef, DS });
})();
