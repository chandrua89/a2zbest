// Terrain, roads, stops, scenery and traffic for the Sunset Pass road trip.
// Axes: +Y up, a vehicle with zero yaw faces +Z and its left side is +X.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- value noise
function hash(i, j) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
}
const fbm = (x, z) => noise(x, z) * .6 + noise(x * 2.1 + 9, z * 2.1) * .28 + noise(x * 4.3, z * 4.3 + 5) * .12;

// ---- biomes: soft circles on the map
const blob = (x, z, cx, cz, r0, r1) => 1 - smooth(r0, r1, Math.hypot(x - cx, z - cz));
export const biome = {
  wet: (x, z) => blob(x, z, 1240, 1330, 150, 330),
  grass: (x, z) => Math.max(blob(x, z, 1000, -1640, 170, 400), blob(x, z, 620, 1620, 60, 210)),
  salt: (x, z) => blob(x, z, -1780, -480, 330, 620),
  gravel: (x, z) => blob(x, z, 1590, 660, 220, 290),
  high: (x, z) => blob(x, z, -950, 1650, 300, 900),
};
const macro = (x, z) => {
  const salt = biome.salt(x, z), up = Math.exp(-((x + 950) ** 2 + (z - 1720) ** 2) / (2 * 470 ** 2)), flat = Math.max(salt, blob(x, z, -300, 900, 260, 420), blob(x, z, 1000, -1640, 150, 330));
  const edge = smooth(1950, 2380, Math.max(Math.abs(x), Math.abs(z)));
  return lerp(fbm(x / 520, z / 520) * 26 + 14, salt > .5 ? 6 : 12, flat) + up * 118 + edge * (90 + 50 * noise(x / 160, z / 160));
};

// ---- the road: one closed loop
const CP = [[0, -1500], [560, -1580], [1080, -1470], [1500, -1080], [1600, -560], [1330, -130], [1360, 330], [1640, 700], [1470, 1200], [1010, 1430], [560, 1500], [120, 1280], [-330, 1330], [-760, 1560], [-1240, 1420], [-1600, 1030], [-1640, 560], [-1370, 180], [-1420, -190], [-1640, -560], [-1480, -1010], [-1050, -1290], [-520, -1360]];
const RC = 40, rk = (i, j) => (i + 200) * 1000 + j + 200;
function mkRoad(CP, half, level) {
  const curve = new THREE.CatmullRomCurve3(CP.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal'); curve.arcLengthDivisions = 3000;
  const LEN = curve.getLength(), N = Math.round(LEN / 4), STEP = LEN / N, o = { N, STEP, LEN, half }; for (const k of ['x', 'y', 'z', 'tx', 'tz', 'k']) o[k] = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N); o.x[i] = p.x; o.z[i] = p.z; o.tx[i] = t.x; o.tz[i] = t.z; }
  let h = Array.from({ length: N }, (_, i) => level ?? macro(o.x[i], o.z[i]));
  for (let pass = 0; pass < 3; pass++) { const w = 22, out = new Array(N); let sum = 0; for (let k = -w; k <= w; k++) sum += h[(k + N * 9) % N]; for (let i = 0; i < N; i++) { out[i] = sum / (2 * w + 1); sum += h[(i + w + 1) % N] - h[(i - w + N * 9) % N]; } h = out; }
  for (let i = 0; i < N; i++) { o.y[i] = h[i]; const j = (i + 3) % N; o.k[i] = Math.atan2(o.tz[i] * o.tx[j] - o.tx[i] * o.tz[j], o.tx[i] * o.tx[j] + o.tz[i] * o.tz[j]) / (3 * STEP); }
  const H = new Map(); for (let i = 0; i < N; i++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const k = rk(Math.floor(o.x[i] / RC) + a, Math.floor(o.z[i] / RC) + b); (H.get(k) || H.set(k, []).get(k)).push(i); }
  /** nearest point: s (metres along), d (signed, + is left), y. null when nowhere near */
  o.at = (x, z, out = {}) => { const c = H.get(rk(Math.floor(x / RC), Math.floor(z / RC))); if (!c) return null; let best = 1e9, bi = 0; for (const i of c) { const q = (o.x[i] - x) ** 2 + (o.z[i] - z) ** 2; if (q < best) { best = q; bi = i; } }
    const dx = x - o.x[bi], dz = z - o.z[bi], al = dx * o.tx[bi] + dz * o.tz[bi], j = (bi + (al > 0 ? 1 : N - 1)) % N, t = Math.min(1, Math.abs(al) / STEP); out.i = bi; out.s = ((bi * STEP + al) + LEN) % LEN; out.d = dx * o.tz[bi] - dz * o.tx[bi]; out.y = lerp(o.y[bi], o.y[j], t); return out; };
  o.point = (s, d, v = new THREE.Vector3()) => { s = ((s % LEN) + LEN) % LEN; const i = Math.floor(s / STEP) % N, j = (i + 1) % N, t = s / STEP - Math.floor(s / STEP), tx = lerp(o.tx[i], o.tx[j], t), tz = lerp(o.tz[i], o.tz[j], t); v.set(lerp(o.x[i], o.x[j], t) + tz * d, lerp(o.y[i], o.y[j], t), lerp(o.z[i], o.z[j], t) - tx * d); v.yaw = Math.atan2(tx, tz); return v; };
  return o;
}
export const road = mkRoad(CP, 4.6), roadAt = road.at, roadPoint = road.point, LEN = road.LEN;
// the closed circuit at Red Rock Loop
export const track = mkRoad([[-300, 1130], [-170, 1090], [-110, 980], [-180, 880], [-130, 760], [-230, 690], [-350, 740], [-380, 860], [-480, 900], [-520, 1010], [-430, 1100]], 5.2, 12.4);
export const sOf = (x, z) => { let b = 1e12, k = 0; for (let i = 0; i < road.N; i++) { const q = (road.x[i] - x) ** 2 + (road.z[i] - z) ** 2; if (q < b) { b = q; k = i; } } return k * road.STEP; };

// ---- stops. r = flat ground radius, off = metres from the road centre to the model origin
export const stops = [
  { id: 'home', name: 'Home Garage', at: [0, -1500], side: 1, off: 17, r: 22, garage: true },
  { id: 'gas', name: 'Cactus Junction', at: [760, -1560], side: -1, off: 14, r: 24, fuel: true },
  { id: 'store', name: 'General Store', at: [835, -1540], side: -1, off: 13, r: 20 },
  { id: 'shop', name: 'Tess Auto', at: [905, -1522], side: -1, off: 14, r: 20, garage: true },
  { id: 'giant', name: 'Forked Giant', at: [1540, -960], side: 1, off: 26, r: 20 },
  { id: 'wash', name: 'Dry Wash', at: [1560, 560], side: 1, off: 13, r: 20 },
  { id: 'picnic', name: 'Mesquite Rest', at: [640, 1490], side: 1, off: 17, r: 24, fuel: false },
  { id: 'race', name: 'Red Rock Loop', at: [-250, 1310], side: 1, off: 16, r: 22, fuel: true },
  { id: 'ridge', name: 'Echo Ridge', at: [-900, 1555], side: -1, off: 14, r: 20 },
  { id: 'diner', name: 'Amber Flats Diner', at: [-1640, -560], side: -1, off: 15, r: 26, fuel: true },
  { id: 'motel', name: 'Starlite Motel', at: [-1380, -1110], side: 1, off: 13, r: 24, sleep: true, garage: true },
  { id: 'sunset', name: 'Sunset Pass', at: [-760, -1340], side: 1, off: 22, r: 34 },
];
for (const s of stops) {
  s.s = sOf(...s.at); const p = roadPoint(s.s, 0); s.yaw = p.yaw; s.y = p.y;
  const out = s.side > 0 ? p.yaw + Math.PI / 2 : p.yaw - Math.PI / 2; s.out = out; s.face = out + Math.PI; // models look back at the road
  s.x = p.x + Math.sin(out) * s.off; s.z = p.z + Math.cos(out) * s.off; s.cx = s.x; s.cz = s.z;
  /** a point in the stop's own frame: a = to the model's left, b = towards the road */
  s.local = (a, b) => ({ x: s.x + Math.cos(s.face) * a + Math.sin(s.face) * b, z: s.z - Math.sin(s.face) * a + Math.cos(s.face) * b });
}
export const stopOf = id => stops.find(s => s.id === id);
stops.sort((a, b) => a.s - b.s);
export const startS = stopOf('home').s;

// ---- terrain height grid
const SIZE = 4840, CELLS = 440, CS = SIZE / CELLS, G = CELLS + 1, H = new Float32Array(G * G);
{
  const r = {};
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const x = i * CS - SIZE / 2, z = j * CS - SIZE / 2; let h = macro(x, z); const calm = 1 - Math.max(biome.salt(x, z) * .98, blob(x, z, -300, 900, 260, 420), biome.grass(x, z) * .8);
    const th = track.at(x, z, r), td = th ? Math.abs(r.d) : 999, ty = r.y;
    const hit = roadAt(x, z, r), d = hit ? Math.abs(r.d) : 999; const far = smooth(20, 140, d);
    h += (noise(x / 38, z / 38) * 2.6 + noise(x / 90, z / 90) * 6) * calm * lerp(.35, 1, far);
    if (hit) h = lerp(r.y - .36, h, smooth(15, 85, d));
    for (const s of stops) { const q = Math.hypot(x - s.cx, z - s.cz); if (q < s.r + 50) h = lerp(s.y - .16, h, smooth(s.r + 2, s.r + 48, q)); }
    if (hit && d < 15) h = Math.min(h, r.y - (d < 13 ? .40 : .2));
    if (th) h = lerp(ty - .38, h, smooth(15, 60, td));
    H[j * G + i] = h;
  }
}
export function terrainAt(x, z) {
  const u = clamp((x + SIZE / 2) / CS, 0, CELLS - .001), v = clamp((z + SIZE / 2) / CS, 0, CELLS - .001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * G + i;
  return a + b < 1 ? H[k] + a * (H[k + 1] - H[k]) + b * (H[k + G] - H[k]) : H[k + G + 1] + (1 - a) * (H[k + G] - H[k + G + 1]) + (1 - b) * (H[k + 1] - H[k + G + 1]);
}
const tmp = {};
export const puddles = [];
/** ground height and what it is made of */
export function groundAt(x, z, g = {}) {
  let h = terrainAt(x, z); g.kind = 'dirt'; g.road = false; const r = roadAt(x, z, tmp); let near = false;
  if (r) { const d = Math.abs(r.d); if (d < 7.2) { near = true; const y = r.y - Math.max(0, d - 4.6) / 2.6 * .42; if (y > h) { h = y; if (d < 4.8) { g.road = true; g.kind = 'asphalt'; } } } }
  const t = track.at(x, z, tmp); if (t) { const d = Math.abs(t.d); if (d < 7.8) { near = true; const y = t.y - Math.max(0, d - 5.2) / 2.6 * .42; if (y > h) { h = y; if (d < 5.4) { g.road = true; g.kind = 'asphalt'; } } } }
  if (biome.gravel(x, z) > .5) g.kind = 'gravel';
  const w = biome.wet(x, z); if (w > .35) g.kind = g.road ? 'wet' : 'mud'; else if (!g.road && biome.salt(x, z) > .5) g.kind = 'salt';
  if (g.kind === 'dirt' && near) g.kind = 'gravel'; g.h = h; return g;
}
const n1 = {}, n2 = {}, n3 = {};
export function normalAt(x, z, v) { const e = .6, a = groundAt(x - e, z, n1).h, b = groundAt(x + e, z, n2).h, c = groundAt(x, z - e, n3).h, d = groundAt(x, z + e, n1).h; return v.set(a - b, 2 * e, c - d).normalize(); }

// ---- static colliders in a hash grid: {x,z,r,top} circles or {box:true,x,z,yaw,hx,hz,top}
const CG = new Map(), ck = (i, j) => (i + 200) * 1000 + j + 200;
export function addCollider(c) { const R = c.r || Math.hypot(c.hx, c.hz); for (let i = Math.floor((c.x - R) / 40); i <= Math.floor((c.x + R) / 40); i++) for (let j = Math.floor((c.z - R) / 40); j <= Math.floor((c.z + R) / 40); j++) { const k = ck(i, j); (CG.get(k) || CG.set(k, []).get(k)).push(c); } return c; }
export function collidersNear(x, z, R = 6) { const s = new Set(); for (let i = Math.floor((x - R) / 40); i <= Math.floor((x + R) / 40); i++) for (let j = Math.floor((z - R) / 40); j <= Math.floor((z + R) / 40); j++) for (const c of CG.get(ck(i, j)) || []) s.add(c); return s; }
/** push a circle out of a collider; returns {nx,nz,pen} or null */
export function pushOut(c, x, z, r) {
  if (c.box) {
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z, lx = dx * k - dz * s, lz = dx * s + dz * k, qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), pen;
    if (d < 1e-5) { const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz); if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; pen = px + r; } else { ex = 0; ez = Math.sign(lz) || 1; pen = pz + r; } }
    else { if (d > r) return null; ex /= d; ez /= d; pen = r - d; }
    return { nx: ex * k + ez * s, nz: -ex * s + ez * k, pen };
  }
  const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), R = r + c.r; return d < R ? { nx: dx / (d || 1), nz: dz / (d || 1), pen: R - d } : null;
}


const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const swayT = { value: 0 };
export function buildWorld(scene, kit, NPC) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), glow = new THREE.MeshBasicMaterial({ vertexColors: true }), glassM = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: .35, depthWrite: false });
  const W = { mat, glow, birds: [], roofs: [], spin: [], glowT: swayT, tiles: [], photos: [], mesas: [], leafPiles: [], sway: swayT };
  // terrain tiles
  const col = { a: rgb('#dca064'), b: rgb('#c9824d'), c: rgb('#e6b47a'), rock: rgb('#a9532f'), salt: rgb('#e6c48e'), wet: rgb('#8a7048'), gold: rgb('#b98d3e'), grey: rgb('#b09a80'), alp: rgb('#a8735a') };
  const mix3 = (o, c, t) => { o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; }, T = 10, TC = CELLS / T, tmat = mat;
  for (let tj = 0; tj < T; tj++) for (let ti = 0; ti < T; ti++) {
    const n = TC + 1, pos = new Float32Array(n * n * 3), c = new Float32Array(n * n * 3), idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const gi = ti * TC + i, gj = tj * TC + j, x = gi * CS - SIZE / 2, z = gj * CS - SIZE / 2, k = j * n + i, h = H[gj * G + gi]; pos.set([x, h, z], k * 3);
      const hx = H[gj * G + Math.min(gi + 1, CELLS)] - H[gj * G + Math.max(gi - 1, 0)], hz = H[Math.min(gj + 1, CELLS) * G + gi] - H[Math.max(gj - 1, 0) * G + gi], slope = Math.hypot(hx, hz) / (2 * CS), o = [...col.a];
      mix3(o, col.b, smooth(-.1, .7, noise(x / 120, z / 120))); mix3(o, col.c, smooth(.1, .8, noise(x / 60 + 7, z / 60)) * .8); mix3(o, col.gold, biome.grass(x, z) * .85); mix3(o, col.grey, biome.gravel(x, z) * .55); mix3(o, col.wet, biome.wet(x, z) * .8); mix3(o, col.salt, smooth(.35, .75, biome.salt(x, z))); mix3(o, col.alp, biome.high(x, z) * .55); mix3(o, col.rock, smooth(.22, .55, slope) * .85);
      const v = 1 + (hash(gi, gj) - .5) * .08; c.set([o[0] * v, o[1] * v, o[2] * v], k * 3); if (i < TC && j < TC) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, tmat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
  }
  const plain = new THREE.Mesh(new THREE.CircleGeometry(16000, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d29a63' })); plain.position.y = -14; scene.add(plain);
  // road ribbons with the paint built in
  const C = { as: rgb('#55545a'), as2: rgb('#5e5c60'), wet: rgb('#34363d'), gr: rgb('#b39a78'), sh: rgb('#b98f62'), white: rgb('#f1e8d2'), och: rgb('#e2a032'), mud: rgb('#8a7350'), red: rgb('#d2483a') };
  const ribbon = (o, race) => { const h = o.half, cols = [-h - 2.6, -h, -h + .3, -h + .48, -2.2, -.09, .09, 2.2, h - .48, h - .3, h, h + 2.6], N = o.N, per = 90;
    for (let a = 0; a < N; a += per) { const pos = [], c = [], ix = [];
      for (let i = a; i < Math.min(a + per, N); i++) { const j = (i + 1) % N, x = o.x[i], z = o.z[i], gr = !race && biome.gravel(x, z) > .5, wt = biome.wet(x, z);
        for (let q = 0; q < cols.length - 1; q++) { const base = pos.length / 3; for (const k of [i, j]) for (const d of [cols[q], cols[q + 1]]) pos.push(o.x[k] + o.tz[k] * d, o.y[k] - Math.max(0, Math.abs(d) - h) / 2.6 * .42, o.z[k] - o.tx[k] * d);
          let v; const edge = q === 0 || q === cols.length - 2; if (edge) { v = [...C.sh]; mix3(v, C.mud, wt); mix3(v, C.gr, gr ? .7 : 0); } else if (gr) v = [...C.gr].map(t => t * (.92 + hash(i, q) * .12)); else { v = [...(hash(i >> 2, q) > .5 ? C.as : C.as2)]; mix3(v, C.wet, wt * .9); if (q === 2 || q === 8 || (race && (q === 1 || q === 9))) v = race ? [...(i % 2 ? C.red : C.white)] : [...C.white]; if (!race && q === 5 && i % 4 < 2) v = [...C.och]; }
          for (let k = 0; k < 4; k++) c.push(...v); ix.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, W.rmat || (W.rmat = new THREE.MeshLambertMaterial({ vertexColors: true }))); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.setIndex(ix); g.computeVertexNormals(); } m.receiveShadow = true; scene.add(m); } };
  ribbon(road); ribbon(track, true);
  { const R = rng(5), s0 = sOf(1390, 1240), s1 = sOf(1090, 1400), g = []; for (let s = s0; s < s1; s += 22 + R() * 30) { const p = roadPoint(s, (R() - .5) * 6), r = 1.1 + R() * 1.5; puddles.push({ x: p.x, z: p.z, r }); g.push(new THREE.CircleGeometry(r, 9).rotateX(-Math.PI / 2).translate(p.x, p.y + .025, p.z)); }
    if (g.length) scene.add(new THREE.Mesh(mergeGeometries(g), new THREE.MeshStandardMaterial({ color: '#8fa6b5', roughness: .05, metalness: .6, transparent: true, opacity: .75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); }

  // ---- instanced scenery, split in map squares so off-screen parts are skipped
  const buckets = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), geo = n => kit.geo(n);
  W.geo = geo; const put = W.put = (n, x, z, yaw = 0, sc = 1, y = terrainAt(x, z)) => { const k = n + '|' + Math.floor((x + 2500) / 600) + '|' + Math.floor((z + 2500) / 600); (buckets.get(k) || buckets.set(k, []).get(k)).push(M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(UP, yaw), new THREE.Vector3(sc, sc, sc)).clone()); };
  const R = rng(42), clear = (x, z, r) => { let q = roadAt(x, z, {}); if (q && Math.abs(q.d) < r) return false; q = track.at(x, z, {}); if (q && Math.abs(q.d) < r + 1) return false; for (const s of stops) if (Math.hypot(x - s.cx, z - s.cz) < s.r + 3) return false; return true; };
  const solid = (n, x, z, sc, r, top) => { put(n, x, z, R() * 6.28, sc); addCollider({ x, z, r: r * sc, top: terrainAt(x, z) + top * sc }); };
  const MS = [['Sandstone_mesas', 44, 1.5], ['Tall_mesa', 26, 1.7], ['Wide_mesa', 66, 1.5]];
  for (let i = 0, n = 0; i < 900 && n < 48; i++) {
    const x = (R() - .5) * 4500, z = (R() - .5) * 4500, big = R(), t = MS[big < .4 ? 0 : big < .75 ? 1 : 2], sc = t[2] * (.6 + R() * .7), B = t[1] * sc; let ok = biome.salt(x, z) < .02 && Math.hypot(x + 300, z - 900) > 380 + B && biome.grass(x, z) < .02 && !stops.some(s => Math.hypot(x - s.cx, z - s.cz) < B + 70) && !W.mesas.some(c => Math.hypot(c.x - x, c.z - z) < (c.r + B) * .9); if (!ok) continue;
    for (let a = 0; a < 6.28; a += .5) for (const f of [1, .5]) { const w = roadAt(x + Math.cos(a) * B * f, z + Math.sin(a) * B * f, {}); if (w && Math.abs(w.d) < 28) ok = false; } const w = roadAt(x, z, {}); if (w && Math.abs(w.d) < B + 28) ok = false; if (!ok) continue;
    W.mesas.push({ x, z, r: B }); let y = 1e9; for (let a = 0; a < 6.28; a += .7) y = Math.min(y, terrainAt(x + Math.cos(a) * B * .7, z + Math.sin(a) * B * .7)); put(t[0], x, z, R() * 6.28, sc, y + 1); addCollider({ x, z, r: B * .68, top: 999 }); n++;
  }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + .3; put('Desert_mountains', Math.cos(a) * 3300, Math.sin(a) * 3300, -a - Math.PI / 2, 3.6, -20); }
  // the arch and its canyon
  const arch = { s: sOf(1470, -340) }; for (let k = -8; k <= 8; k++) for (const sd of [1, -1]) { if (!k) continue; const p = roadPoint(arch.s + k * 26 + R() * 10, sd * (24 + R() * 26)); solid('Single_spire', p.x, p.z, .7 + R() * .9, 3.4, 12); }
  { const p = roadPoint(arch.s, 0); put('Natural_arch', p.x, p.z, p.yaw, 1.45, p.y); for (const sd of [1, -1]) { const q = roadPoint(arch.s, sd * 17.2); addCollider({ x: q.x, z: q.z, r: 4.4, top: 99 }); } }
  const tree = (n, x, z, sc) => solid(n, x, z, sc, .3, 3);
  const plant = (x, z) => {
    if (Math.abs(x) > 2350 || Math.abs(z) > 2350) return; const sa = biome.salt(x, z), gs = biome.grass(x, z), r = R(), sc = .75 + R() * .6; if (W.mesas.some(m => Math.hypot(m.x - x, m.z - z) < m.r * .95)) return;
    if (sa > .3) { if (r < .05) put('Boulder_3', x, z, r * 90, sc * .7); return; } if (gs > .25 && r < .7) return;
    if (r < .13) solid(['Saguaro_straight', 'Saguaro_forked', 'Saguaro_three_arm_landmark'][R() * 3 | 0], x, z, sc * (R() < .3 ? .8 : 1), .38, 4); else if (r < .2) put('Prickly_pear', x, z, r * 90, sc); else if (r < .27) put('Barrel_cactus', x, z, r * 90, sc); else if (r < .32) tree('Cholla_cactus', x, z, sc * 1.1); else if (r < .5) put('Creosote_bush', x, z, r * 90, sc * 1.2); else if (r < .68) put('Dry_grass', x, z, r * 90, sc * 1.5); else if (r < .74) put('Yucca', x, z, r * 80, sc); else if (r < .79) put('Ocotillo', x, z, r * 80, sc); else if (r < .84) solid('Boulder_1', x, z, sc, .75, .8); else if (r < .88) solid('Boulder_2', x, z, sc, 1.25, 1.3); else if (r < .94) put('Boulder_3', x, z, r * 90, sc); else if (r < .97) tree('Palo_verde_tree', x, z, sc * 1.1); else tree('Mesquite_tree', x, z, sc * 1.1);
  };
  for (let i = 0; i < 3200; i++) { const d = (R() < .5 ? 1 : -1) * (10.5 + R() * R() * 130), p = roadPoint(R() * LEN, d); if (clear(p.x, p.z, 9.5)) plant(p.x, p.z); }
  for (let i = 0; i < 2000; i++) { const x = (R() - .5) * 4600, z = (R() - .5) * 4600; if (clear(x, z, 11)) plant(x, z); }
  for (let i = 0; i < 9500; i++) { const f = R() < .8 ? [1000, -1640, 330] : [620, 1620, 170], a = R() * 6.28, d = Math.sqrt(R()) * f[2], x = f[0] + Math.cos(a) * d, z = f[1] + Math.sin(a) * d; if (R() < biome.grass(x, z) * 1.2 && clear(x, z, 8.2)) put(R() < .5 ? 'Golden_grass_clump_9_blades' : 'Golden_grass_clump_7_blades', x, z, R() * 6.28, .7 + R() * .5); }
  // poles, posts, signs, mileposts, billboard
  { const wire = [], seg = [[sOf(120, -1510), sOf(700, -1580), -13], [sOf(980, -1505), sOf(1560, -760), -13], [sOf(-1640, -300), sOf(-1400, -1080), 13]]; for (const [a, b, sd] of seg) { let prev; for (let s = a; s < b; s += 46) { const p = roadPoint(s, sd); if (stops.some(q => Math.hypot(p.x - q.cx, p.z - q.cz) < q.r + 6)) { prev = null; continue; } const y = terrainAt(p.x, p.z); put('Power_pole', p.x, p.z, p.yaw, 1, y); addCollider({ x: p.x, z: p.z, r: .2, top: y + 8 }); const top = [-1.1, -.5, .5, 1.1].map(o => new THREE.Vector3(p.x + Math.cos(p.yaw) * o, y + 8.25, p.z - Math.sin(p.yaw) * o)); if (prev) top.forEach((t, i) => { let l = prev[i]; for (let k = 1; k <= 6; k++) { const m = prev[i].clone().lerp(t, k / 6); m.y -= Math.sin(k / 6 * Math.PI) * .9; wire.push(l, m); l = m; } }); prev = top; } } scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: '#2b3036' }))); }
  const post = (n, s, d, turn = Math.PI) => { const p = roadPoint(s, d); if (stops.some(q => Math.hypot(p.x - q.cx, p.z - q.cz) < q.r - 6 && Math.abs(d) > 9)) return; put(n, p.x, p.z, p.yaw + turn, 1, groundAt(p.x, p.z).h - .05); };
  for (let s = 0, last = -99; s < LEN; s += 12) { const k = road.k[Math.floor(s / road.STEP)]; if (Math.abs(k) > .0045 && s - last > 34) { post(k > 0 ? 'Chevron_sign_left' : 'Chevron_sign_right', s, k > 0 ? -7.9 : 7.9); last = s; } }
  { const a = sOf(-560, 1480), b = sOf(-1330, 1370); for (let s = a; s < b; s += 4) { const p = roadPoint(s, 6.6); if (!stops.some(q => Math.hypot(p.x - q.cx, p.z - q.cz) < q.r + 2)) { put('Guardrail', p.x, p.z, p.yaw, 1, p.y - .3); addCollider({ box: true, x: p.x, z: p.z, yaw: p.yaw, hx: .12, hz: 2, top: p.y + .7 }); } } }
  post('Speed_sign_50', stopOf('gas').s - 150, -8); post('Speed_sign_80', stopOf('shop').s + 120, -8); post('Speed_sign_30', stopOf('race').s - 100, -8); post('Milepost_9', startS + 90, -8); post('Milepost_6', sOf(1500, 300), -8); post('Milepost_3', sOf(-1500, 1250), -8); post('Milepost_1', stopOf('motel').s + 160, -8); post('Billboard', sOf(-1470, -80), -15, Math.PI - .3);
  for (let s = stopOf('motel').s + 60, i = 0; i < 40; i++, s += 4) { const p = roadPoint(s, -14); put('Fence', p.x, p.z, p.yaw); }

  // ---- stops: at(model, a, b, extra turn) in the stop's frame, box() adds a wall you cannot pass
  const at = (s, n, a, b, yaw = 0, sc = 1, y = s.y - .16) => { const p = s.local(a, b); put(n, p.x, p.z, s.face + yaw, sc, y); return p; };
  const box = (s, a, b, hx, hz, top = 5, yaw = 0) => { const p = s.local(a, b); addCollider({ box: true, x: p.x, z: p.z, yaw: s.face + yaw, hx, hz, top: s.y + top }); };
  const walls = (s, a, b, WW, L, d, dw) => { box(s, a, b - L / 2, WW / 2, .15); for (const k of [1, -1]) box(s, a + k * WW / 2, b, .15, L / 2); const l = d - dw / 2 + WW / 2, r = WW / 2 - d - dw / 2; if (l > .1) box(s, a - WW / 2 + l / 2, b + L / 2, l / 2, .15); if (r > .1) box(s, a + WW / 2 - r / 2, b + L / 2, r / 2, .15); };
  /** a whole building kept as its own object, with a roof that hides when you walk in */
  const whole = (s, n, a, b, yaw = 0, inside) => { const p = s.local(a, b), g = kit.build(n, W); g.position.set(p.x, s.y - .16, p.z); g.rotation.y = s.face + yaw; scene.add(g); if (inside) W.roofs.push({ x: p.x, z: p.z, yaw: s.face + yaw, hx: inside[0], hz: inside[1], roof: ['Roof', 'Awning', 'Shaded_Walkway_Roof', 'Shade_Roof'].map(k => g.parts[k]).filter(Boolean) }); return g; };
  const S = Object.fromEntries(stops.map(s => [s.id, s]));
  whole(S.home, 'Home_garage', 9, -3, 0, [3.2, 3.5]); walls(S.home, 9, -3, 6.4, 7, 0, 5); at(S.home, 'Two_story_house', -4, -4); box(S.home, -4, -4, 3.5, 2.8); at(S.home, 'Mesquite_tree', -11, 3); at(S.home, 'Garden_wall', -6.5, 6); at(S.home, 'Garden_wall', -9.5, 6);
  { const g = whole(S.gas, 'Petrol_station_complete', 0, 0); W.canopy = g; box(S.gas, 0, -4.6, 5, 1.6); for (const x of [-4.6, 4.6]) for (const z of [-1.6, 2.6]) box(S.gas, x, z, .2, .2); for (const x of [-1.5, 1.5]) box(S.gas, x, .5, .4, .3, 2); box(S.gas, -8, 5.2, .2, .2); at(S.gas, 'Air_point', 7.6, 1); }
  whole(S.store, 'General_store', 0, 0, 0, [4.5, 3.5]); walls(S.store, 0, 0, 9, 7, 0, 1.6); box(S.store, 2.7, -.6, .45, 1.45, 1.2); box(S.store, -2.9, -.4, .4, 1.8, 2); box(S.store, -1.1, -.4, .4, 1.8, 2);
  whole(S.shop, 'Workshop_garage', 0, 0, 0, [5.2, 4.2]); walls(S.shop, 0, 0, 10.4, 8.4, -.9, 5.8); at(S.shop, 'Tool_chest', 4.2, -2.2, -1.57); at(S.shop, 'Tire_rack', -7, 1.5, 1.57); at(S.shop, 'Air_compressor', 4, 1.4);
  // the village behind the petrol station
  const vs = S.store, V = (n, a, b, yaw = 0, hx = 3.2, hz = 2.8) => { const p = vs.local(a, b), y = terrainAt(p.x, p.z) - .1; put(n, p.x, p.z, vs.face + yaw, 1, y); addCollider({ box: true, x: p.x, z: p.z, yaw: vs.face + yaw, hx, hz, top: y + 6 }); };
  V('Gabled_house', -26, -40, .2); V('Two_story_house', -10, -46, 0, 3.5, 2.8); V('Adobe_cottage', 10, -42, -.1, 3, 2.5); V('Gabled_house', 28, -44, -.3); V('Adobe_cottage', 44, -34, -.6, 3, 2.5); V('Adobe_cottage', -44, -34, .5, 3, 2.5); V('Village_water_tower', 20, -66, 0, 2, 2); V('Village_square', 2, -24, 0, .8, .8); V('Market_stall', 16, -22, -.5, 1.5, 1); V('Bus_shelter', -20, 1, 0, 1.8, .8); V('Market_stall', -13, -24, .5, 1.5, 1);
  { const p = vs.local(70, -118); W.light = { x: p.x, z: p.z }; const y = terrainAt(p.x, p.z) - .4; put('Inland_hill', p.x, p.z, 0, 1, y); addCollider({ x: p.x, z: p.z, r: 20, top: y + 30 }); const g = kit.build('Lighthouse', W); g.position.set(p.x, y + 9, p.z); g.rotation.y = vs.face; scene.add(g); W.spin.push(g.parts.Beacon_Sweep); W.beam = g.parts.Beacon_Sweep; put('Keeper_cottage', p.x + 4.4, p.z + 1.6, vs.face, .85, y + 8.7); }
  { const p = S.giant.local(0, -6); put('Saguaro_three_arm_landmark', p.x, p.z, S.giant.face, 2.1, S.giant.y - .2); addCollider({ x: p.x, z: p.z, r: .8, top: 99 }); W.giant = new THREE.Vector3(p.x, S.giant.y + 7, p.z); at(S.giant, 'Photo_stop_marker', 4, 9, .3); at(S.giant, 'Prickly_pear', -5, -3); at(S.giant, 'Barrel_cactus', 3.5, -4); at(S.giant, 'Boulder_1', -8, -8); }
  at(S.wash, 'Boulder_2', -13, -7); at(S.wash, 'Boulder_1', 12, -9); at(S.wash, 'Wheel_chocks', 0, 5); at(S.wash, 'Palo_verde_tree', 9, -5); { const p = S.wash.local(-2, -16); }
  whole(S.picnic, 'Picnic_shelter', 0, -2, 0, [3.5, 2.5]); for (const x of [-3, 3]) for (const z of [-4, 0]) box(S.picnic, x, z, .15, .15); for (const x of [-1.6, 1.6]) box(S.picnic, x, -2, .9, 1.2, 1); at(S.picnic, 'Mesquite_tree', -8, -5, 0, 1.4); at(S.picnic, 'Mesquite_tree', 8, -7, 1, 1.3); at(S.picnic, 'Picnic_basket', -1.6, -2, 0, 1, S.picnic.y + .74);
  // circuit furniture
  { const T0 = track.point(0, 0), y = T0.y; W.gantry = kit.build('Start_gantry', W); W.gantry.position.copy(T0); W.gantry.rotation.y = T0.yaw + Math.PI; W.gantry.scale.setScalar(1.35); scene.add(W.gantry); put('Finish_stripe', T0.x, T0.z, T0.yaw, 1.3, y + .02); let p = track.point(-14, 13.5); put('Grandstand', p.x, p.z, p.yaw - Math.PI / 2, 1, terrainAt(p.x, p.z)); W.stand = p.clone(); addCollider({ box: true, x: p.x + Math.cos(p.yaw) * 2.2, z: p.z - Math.sin(p.yaw) * 2.2, yaw: p.yaw - Math.PI / 2, hx: 6, hz: 2.6, top: y + 6 }); p = track.point(12, 11); put('Podium', p.x, p.z, p.yaw - Math.PI / 2, 1, terrainAt(p.x, p.z)); W.podium = p.clone();
    W.gates = []; for (let i = 1; i <= 6; i++) { const q = track.point(track.LEN * i / 7, 0), g = kit.build('Checkpoint_arch', W); g.position.copy(q); g.rotation.y = q.yaw + Math.PI; g.scale.setScalar(1.45); g.parts.Arch_Passed.visible = false; scene.add(g); W.gates.push({ g, s: track.LEN * i / 7 }); }
    for (let s = 0; s < track.LEN; s += 3.1) { const k = track.k[Math.floor(s / track.STEP) % track.N]; if (Math.abs(k) > .013) { const q = track.point(s, k > 0 ? -8.6 : 8.6); put('Tire_barrier', q.x, q.z, q.yaw + Math.PI / 2, 1, terrainAt(q.x, q.z)); addCollider({ x: q.x, z: q.z, r: 1.2, top: q.y + 1 }); } } }
  at(S.race, 'Podium', 11, -4); at(S.race, 'Checkered_flag', -7, 7); at(S.race, 'Fuel_can', 6.2, -2); 
  whole(S.ridge, 'Observation_deck', 0, -5, Math.PI); at(S.ridge, 'Boulder_1', -10, -8); at(S.ridge, 'Boulder_2', 11, -9);
  whole(S.diner, 'Diner', 0, 0, 0, [6.5, 3.5]); walls(S.diner, 0, 0, 13, 7, 0, 1.5); box(S.diner, 0, -1.5, 4.6, .5, 1.3); { const p = at(S.diner, 'Price_sign', -12, 8) || S.diner.local(-12, 8); }
  whole(S.motel, 'Motel', 0, 0, 0); box(S.motel, 0, -.6, 11.5, 2.2);
  { const s = S.sunset; whole(s, 'Reunion_courtyard', 0, 0); box(s, 0, -6.4, 4, 1.6, 1.2); for (const k of [1, -1]) { box(s, k * 5.8, 6.8, 3, .25, 1.1); box(s, k * 8.8, 0, .25, 6.8, 1.1); box(s, k * 2.4, 6.8, .4, .4); } const d = whole(s, 'Dance_floor', 0, -.6); for (const k in d.parts) if (/^Tile/.test(k)) W.tiles.push(d.parts[k]); d.position.y += .02; whole(s, 'Speaker_pair', 0, -4.2).scale.x = 2.2; const w = whole(s, 'Photo_wall', 6.6, .5, -Math.PI / 2); for (let i = 1; i <= 9; i++) W.photos.push(w.parts['Photo_' + i]); at(s, 'Cake_table', -6.4, -2.4); at(s, 'Photo_booth', -6.4, 3.2, 1.1); for (const [a, b, y] of [[-3, 5, 0], [3, 5, 0], [-3, -4.4, 0], [3, -4.4, 0]]) { const q = whole(s, 'String_lights', a, b, y); q.position.y += .6; } for (const k of [1, -1]) { const q = whole(s, 'Bunting', k * 6, 2, Math.PI / 2); q.position.y += .4; } const p = s.local(0, -46), y = terrainAt(p.x, p.z); put('Wide_mesa', p.x, p.z, s.face, 1, y - 1); addCollider({ x: p.x, z: p.z, r: 26, top: 99 }); }

  const small = /bush|grass|Barrel|Prickly|Boulder_3|Yucca|Ocotillo|Fence|Guardrail|Chevron|Tire_barrier/i; W.small = [];
  W.gmat = mat.clone(); W.gmat.side = THREE.DoubleSide; W.gmat.onBeforeCompile = sh => { sh.uniforms.wt = swayT; sh.vertexShader = 'uniform float wt;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec3 wp=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float b=transformed.y*transformed.y*.16;transformed.x+=b*(sin(wt*1.7+wp.x*.22+wp.z*.13)+.4*sin(wt*4.1+wp.x));transformed.z+=b*.5*cos(wt*1.3+wp.z*.3);`); };
  for (const [k, list] of buckets) { const n = k.split('|')[0], grass = /grass/i.test(n), m = new THREE.InstancedMesh(geo(n), grass ? W.gmat : mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere(); m.castShadow = !/mesa|mountains|grass/i.test(n) && !(small.test(n) && matchMedia('(pointer:coarse)').matches); m.receiveShadow = !small.test(n); scene.add(m); if (small.test(n)) { m.far = grass ? 420 : 850; W.small.push(m); } }

  // clouds, hawks, a roadrunner, dust storm
  W.clouds = []; const cg = mergeGeometries([[0, 0, 0, 9], [8, 1, -1, 6.5], [-8, -1, -1, 7], [3, 2, 3, 6], [14, 0, -2, 4], [-14, 0, -2, 4]].map(([x, z, y, r]) => new THREE.IcosahedronGeometry(1, 1).scale(r, r * .5, r * .8).translate(x, y * .5, z))); W.cloudMat = new THREE.MeshLambertMaterial({ color: '#fff3e6', transparent: true, opacity: .92, fog: false, flatShading: true });
  for (let i = 0; i < 24; i++) { const c = new THREE.Mesh(cg, W.cloudMat), a = R() * 6.28, r = 500 + R() * 2600; c.position.set(Math.cos(a) * r, 330 + R() * 190, Math.sin(a) * r); c.scale.setScalar(2.4 + R() * 3.4); c.rotation.y = R() * 6; scene.add(c); W.clouds.push(c); }
  for (let i = 0; i < 6; i++) { const g = kit.build('Hawk', W); g.scale.setScalar(1.7); scene.add(g); W.birds.push({ g, l: g.parts.Wing_L, r: g.parts.Wing_R, a: R() * 6, rad: 18 + R() * 40, h: 26 + R() * 26, sp: .12 + R() * .1 }); }
  { W.runner = kit.build('Roadrunner', W); W.runner.scale.setScalar(1.3); scene.add(W.runner); W.runner.u = { x: 0, z: 0, yaw: 0, t: 0 }; }
  { const g = kit.geo('Dust_wall'); W.dust = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: .9 })); W.dust.scale.set(9, 6, 5); W.dust.visible = false; scene.add(W.dust); }
  W.devils = []; for (let i = 0; i < 3; i++) { const g = new THREE.Mesh(kit.geo('Dust_devil'), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: .55 })); g.scale.set(1.6, 2.4, 1.6); scene.add(g); W.devils.push({ g, x: -1700 + i * 60, z: -300 - i * 140, a: i * 2 }); }

  // ---- things you can knock over
  W.props = []; const kinds = { Traffic_cone: [.21, .35, .21, 4, .35], Tumbleweed: [.42, .42, .42, 1.5, .45], Fuel_can: [.16, .22, .1, 6, .22], Can_pyramid: [.2, .26, .1, 5, .26] };
  const drop = (n, x, z, y0 = 0, yaw = R() * 6) => { const [hx, hy, hz, m, off] = kinds[n], mesh = new THREE.Group(), i = new THREE.Mesh(geo(n), mat); i.position.y = -off; i.castShadow = true; mesh.add(i); scene.add(mesh); const p = { n, mesh, m, he: new THREE.Vector3(hx, hy, hz), r: Math.max(hx, hy, hz), pos: new THREE.Vector3(x, groundAt(x, z).h + hy + y0, z), q: new THREE.Quaternion().setFromAxisAngle(UP, yaw), v: new THREE.Vector3(), w: new THREE.Vector3(), awake: n === 'Tumbleweed' }; mesh.position.copy(p.pos); mesh.quaternion.copy(p.q); W.props.push(p); return p; };
  const line = (n, s, d, k, gap) => { for (let i = 0; i < k; i++) { const p = roadPoint(s + i * gap, d); drop(n, p.x, p.z); } }; line('Traffic_cone', S.gas.s - 260, 3.8, 8, 5); line('Traffic_cone', S.wash.s - 200, -4.1, 8, 5); line('Traffic_cone', S.race.s - 60, 5.2, 7, 3);
  for (let i = 0; i < 7; i++) { const p = track.point(track.LEN * .5 + i * 7, (i % 2 ? 4.6 : -4.6)); drop('Traffic_cone', p.x, p.z); }
  for (let i = 0; i < 14; i++) { const p = roadPoint(R() * LEN, (R() - .5) * 60); drop('Tumbleweed', p.x, p.z).roll = true; }

  // ---- traffic, right-hand lanes
  W.traffic = []; const names = ['Compact_hatchback', 'Family_sedan', 'Pickup_truck', 'Minivan', 'Camper_van', 'City_compact', 'Family_SUV', 'Delivery_van', 'Old_station_wagon', 'Double_cab_pickup', 'Boxy_sedan', 'Small_crossover', 'Full_size_sedan', 'Road_coupe'];
  names.forEach((n, i) => { const g = kit.build(n, W, true), wheels = ['FL', 'FR', 'RL', 'RR'].map(k => g.parts['Wheel_' + k]), b = kit.box(n); scene.add(g); W.traffic.push({ n, g, wheels, r: wheels[0].position.y, hl: (b.max.z - b.min.z) / 2, hw: Math.min(1, (b.max.x - b.min.x) / 2 - .1), dir: i % 2 ? 1 : -1, s: (startS + 260 + i / 14 * (LEN - 400)) % LEN, v: 0, base: 20 + R() * 7, stun: 0, x: 0, z: 0, yaw: 0, spin: 0 }); });
  W.drop = drop; W.S = S; return W;
}
