// Realistic people and dogs (Microsoft Rocketbox, MIT) with our own light animation player, aiming and driving poses.
import * as THREE from 'three';
import { patch } from './mats.js';
import { G, clamp, lerp, damp, wrap, V3, Geo, hex, mat4, TAU, sstep } from './util.js';

export const CAST = [
  { id: 'm04', n: 'Ravi' }, { id: 'm12', n: 'Marcus' }, { id: 'f12', n: 'Zoya' }, { id: 'm17', n: 'Kiran' }, { id: 'f05', n: 'Elena' }, { id: 'm09', n: 'Leo' }, { id: 'f08', n: 'Maya' }, { id: 'deliv', n: 'Bruno' }, { id: 'bizm3', n: 'Mr. Vale' }, { id: 'bizf4', n: 'Nadia' }, { id: 'm06', n: 'Theo' }, { id: 'f03', n: 'Priya' }, { id: 'cop', n: 'Officer Dane' }
];
export const CIV = CAST.map(c => c.id).filter(i => i !== 'cop');
const female = id => id[0] === 'f' || id === 'bizf4';
const LIB = {}, CLIPS = {};
const un = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const base = new URL('../assets/', import.meta.url).href;
const texL = new THREE.TextureLoader();
async function one(id) {
  const [j, t] = await Promise.all([fetch(base + id + '.json').then(r => r.json()), texL.loadAsync(base + id + '.webp')]);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const g = new THREE.BufferGeometry(), p = un(j.p, Int16Array), f = new Float32Array(p.length); for (let i = 0; i < p.length; i++) f[i] = p[i] / 12000;
  g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(un(j.n, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(un(j.uv, Uint16Array), 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(un(j.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(un(j.sw, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(un(j.i, Uint16Array), 1));
  let g2 = g; if (j.i2) { g2 = new THREE.BufferGeometry(); for (const k in g.attributes) g2.setAttribute(k, g.attributes[k]); g2.setIndex(new THREE.BufferAttribute(un(j.i2, Uint16Array), 1)); }
  LIB[id] = { g, g2, bones: j.bones, h: j.h, m: patch(new THREE.MeshStandardMaterial({ map: t, roughness: .86, alphaTest: .2, side: THREE.DoubleSide, envMapIntensity: .55, normalScale: new THREE.Vector2(.9, .9) }), { spec: 1, skin: 1 }) };
}
// after the game has started: skin and cloth relief for everyone, and a sharper picture for the player
const loadT = async (n, srgb) => { const t = await texL.loadAsync(base + n); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export async function loadDetail() { for (const c of CAST) try { const t = await loadT(c.id + '_n.webp'), m = LIB[c.id].m; m.userData.nm = t; if (G.nm) { m.normalMap = t; m.needsUpdate = true; } } catch { } }
const HI = new Set(); export async function sharpen(id) { if (HI.has(id) || !LIB[id]) return; HI.add(id); try { const t = await loadT(id + '_h.webp', true), m = LIB[id].m, o = m.map; m.map = t; m.needsUpdate = true; o.dispose(); } catch { HI.delete(id); } }
export async function loadPeople(progress) {
  const ids = [...CAST.map(c => c.id), 'shepherd', 'beagle']; let n = 0; const tick = () => progress(++n / (ids.length + 1));
  const a = fetch(base + 'anims.json').then(r => r.json()).then(A => { for (const k in A) { const c = A[k]; const q = un(c.q, Int16Array), f = new Float32Array(q.length); for (let i = 0; i < q.length; i++) f[i] = q[i] / 32767; CLIPS[k] = { ...c, q: f }; } tick(); });
  await Promise.all([a, ...ids.map(i => one(i).then(tick))]);
}
const NB = 23; const poseA = new Float32Array(NB * 4), poseB = new Float32Array(NB * 4); let outY = 0;
function sample(c, t, out) { // clip pose at time t (looped)
  t = ((t % c.dur) + c.dur) % c.dur; const f = t / c.dur * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), k = f - i, w = c.b.length * 4, a = i * w, b = a + w, q = c.q;
  for (let j = 0; j < w; j += 4) { const d = q[a + j] * q[b + j] + q[a + j + 1] * q[b + j + 1] + q[a + j + 2] * q[b + j + 2] + q[a + j + 3] * q[b + j + 3], s = d < 0 ? -k : k; for (let e = 0; e < 4; e++) out[j + e] = q[a + j + e] * (1 - k) + q[b + j + e] * s; }
  return lerp(c.y[i], c.y[i + 1], k);
}
function mix(out, b, k) { for (let j = 0; j < NB * 4; j += 4) { const d = out[j] * b[j] + out[j + 1] * b[j + 1] + out[j + 2] * b[j + 2] + out[j + 3] * b[j + 3], s = d < 0 ? -k : k; for (let e = 0; e < 4; e++) out[j + e] = out[j + e] * (1 - k) + b[j + e] * s; } }
const v1 = V3(), v2 = V3(), v3 = V3(), v4 = V3(), v5 = V3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), UP = V3(0, 1, 0), RX = V3(1, 0, 0);
function rotW(b, q) { b.parent.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(q).multiply(q2); b.quaternion.premultiply(q3); b.updateWorldMatrix(false, true); }

export class Person {
  constructor(id, scene) {
    const L = LIB[id]; this.skin = id; this.f = female(id); this.h = L.h; this.g = new THREE.Group(); this.tilt = new THREE.Group(); this.g.add(this.tilt); this.bones = L.bones.map(b => { const o = new THREE.Bone(); o.position.fromArray(b.t); o.quaternion.fromArray(b.q); return o; }); this.B = {}; L.bones.forEach((b, i) => { this.B[b.n] = this.bones[i]; if (b.p >= 0) this.bones[b.p].add(this.bones[i]); });
    this.rest = L.bones[0].t[1]; this.mesh = new THREE.SkinnedMesh(L.g, L.m); this.tilt.add(this.bones[0], this.mesh); this.g.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones)); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(V3(0, 1, 0), 1.7); this.mesh.boundingBox = new THREE.Box3(V3(-1, -.5, -1), V3(1, 2.3, 1));
    this.map = CLIPS.idle.b.map(n => this.B[n.replace('Bip01', '') || n] || this.B[n] || this.bones[0]); scene && scene.add(this.g);
    this.F = {}; for (const h of ['L', 'R']) { this.F[h] = []; for (let f = 0; f < 5; f++) for (const e of ['', '1', '2']) { const b = this.B[`${h}_Finger${f}${e}`]; if (b) this.F[h].push({ b, q: b.quaternion.clone(), f, j: e === '' ? 0 : +e }); } } this.pose = { L: null, R: null }; this.hq = { L: this.B.L_Hand.quaternion.clone(), R: this.B.R_Hand.quaternion.clone() };
    this.ph = Math.random(); this.t = Math.random() * 10; this.speed = 0; this.act = 'loco'; this.actK = 0; this.aim = 0; this.aimT = 0; this.pitch = 0; this.dead = 0; this.dieDir = 1; this.hold = null; this.hipYaw = 0; this.side = 0; this.recoil = 0; this.reload = 0; this.crouch = 0; this.swim = 0; this.air = 0; this.frame = Math.random() * 4 | 0; this.rnd = Math.random();
  }
  setSkin(id) { if (id === this.skin) return this; const p = new Person(id, this.g.parent); p.g.position.copy(this.g.position); p.g.rotation.copy(this.g.rotation); this.dispose(); return p; }
  dispose() { this.g.removeFromParent(); this.mesh.skeleton.dispose(); }
  gun(o) { if (this.hold === o) return; if (this.hold) this.hold.obj.removeFromParent(); this.hold = o; if (o) this.g.add(o.obj); }
  fingers(h, k) { // k: name of a hand shape; joints bend only when the shape changes
    if (this.pose[h] === k) return; this.pose[h] = k; const P = SHAPE[k]; for (const o of this.F[h]) { const p = P[o.f], c = p[o.j]; o.b.quaternion.copy(o.q); if (o.j === 0 && p[3]) o.b.rotateY(h === 'R' ? -p[3] : p[3]); if (o.j === 0 && p[4]) o.b.rotateX(h === 'R' ? -p[4] : p[4]); o.b.rotateZ(c); }
  }
  // put the wrist exactly where the palm closes round the gun. at: grip centre, ax: hand axes, all in gun space
  gripTo(h, g, extra = 0) {
    const O = this.hold.obj; O.getWorldQuaternion(qg); qh.copy(g.q).premultiply(qg); v5.fromArray(g.at); if (extra) { v5.y -= extra * .24; v5.z -= extra * .1; } O.localToWorld(v5); v5.sub(v6.fromArray(g.off).applyQuaternion(qh)); this.ik(h, v5, true); this.wrist(h, qh); this.fingers(h, g.shape);
  }
  wrist(h, q) { // share the twist between forearm and wrist so the skin never pinches
    const f = this.B[h + '_Forearm'], w = this.B[h + '_Hand']; f.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(q); q1.copy(this.hq[h]).invert().premultiply(q3); let t = 2 * Math.atan2(q1.x, q1.w); t = wrap(t); f.rotateX(clamp(t, -2.2, 2.2) * .55); f.updateWorldMatrix(false, false); f.getWorldQuaternion(q2); w.quaternion.copy(q2.invert().multiply(q)); w.updateWorldMatrix(false, true);
  }
  update(dt, far = 0) {
    const F = this.f, C = CLIPS, sp = Math.abs(this.speed); this.t += dt; this.frame++;
    const steps = [[0, F ? C.fidle : C.idle], [F ? 1.3 : 1.4, F ? C.fwalk : C.walk], [3.1, F ? C.frun : C.run], [5.8, F ? C.fsprint : C.sprint]]; let i = 0; while (i < 2 && sp > steps[i + 1][0]) i++; const [s0, c0] = steps[i], [s1, c1] = steps[i + 1], k = clamp((sp - s0) / (s1 - s0), 0, 1); const st = lerp(i ? s0 * c0.dur : s1 * c1.dur * .8, s1 * c1.dur, k); this.ph = (this.ph + Math.sign(this.speed || 1) * sp / st * dt + 1) % 1;
    if (far > 1 && this.frame % 3 && !this.dead) return; if (far > 2) return;
    let y = i ? sample(c0, this.ph * c0.dur, poseA) : sample(c0, this.t * .9, poseA); if (k > .001) { const y1 = sample(c1, this.ph * c1.dur, poseB); mix(poseA, poseB, k); y = lerp(y, y1, k); }
    const act = this.act; if (act !== 'loco') { const c = act === 'sit' || act === 'bike' ? C.sit : C[act] || C.idle; this.actK = Math.min(1, this.actK + dt * 5); this.lastAct = c; } else this.actK = Math.max(0, this.actK - dt * 5); if (this.actK > 0 && this.lastAct) { const y1 = sample(this.lastAct, this.t, poseB); const e = this.actK * this.actK * (3 - 2 * this.actK); mix(poseA, poseB, e); y = lerp(y, y1, e); }
    if (this.crouch > .01) { const y1 = sample(C.crouch, this.t, poseB); const cw = this.crouch * (sp > .3 ? .55 : 1); mix(poseA, poseB, cw); y = lerp(y, y1, cw); }
    const m = this.map; for (let j = 0; j < NB; j++) { const b = m[j], o = j * 4; b.quaternion.set(poseA[o], poseA[o + 1], poseA[o + 2], poseA[o + 3]).normalize(); } this.bones[0].position.set(0, y / .895 * this.rest, 0);
    const B = this.B, T = this.tilt; T.rotation.set(0, 0, 0); T.position.set(0, 0, 0);
    if (this.dead > 0) { // fall over, limbs go loose
      this.dead += dt; const d = this.dead, e = d < .75 ? (d / .75) ** 2.1 : 1 - Math.abs(Math.sin((d - .75) * 9)) * .06 * Math.exp(-(d - .75) * 5), kn = Math.sin(clamp(d / .75, 0, 1) * Math.PI), r = this.rnd; T.rotation.x = -this.dieDir * e * 1.53; T.position.y = .16 * e - kn * .18; const l = Math.min(1, d * 2.2); B.R_UpperArm.rotateZ(-.9 * l * r); B.L_UpperArm.rotateZ(-.7 * l * (1 - r)); B.R_UpperArm.rotateY(1.1 * l * (.4 + r)); B.L_UpperArm.rotateY(-1.0 * l * (1.3 - r)); B.R_Calf.rotateZ(-(kn * .9 + l * .75 * r)); B.L_Calf.rotateZ(-(kn * .9 + l * .3)); B.L_Thigh.rotateY(.22 * l); B.R_Thigh.rotateY(-.25 * l); B.Head.rotateY((r - .5) * 1.2 * l); this.gunVis(false); return;
    }
    if (this.air > .05) { const a = Math.min(1, this.air * 4); B.R_Thigh.rotateZ(.55 * a); B.R_Calf.rotateZ(-.9 * a); B.L_Calf.rotateZ(-.5 * a); if (!this.hold) { B.R_UpperArm.rotateY(.5 * a); B.L_UpperArm.rotateY(-.5 * a); } }
    if (this.swim > .01) { T.rotation.x = 1.25 * this.swim; T.position.set(0, .9 * this.swim, -.9 * this.swim); }
    if (far) { this.gunVis(!!this.hold); if (this.hold) this.placeGun(0); return; }
    this.g.updateWorldMatrix(true, true);
    this.aim = damp(this.aim, this.aimT, 14, dt); this.recoil = damp(this.recoil, 0, 13, dt);
    if (act === 'sit' || act === 'bike') { if (act === 'bike') { this.g.getWorldQuaternion(q1); v1.copy(RX).applyQuaternion(q1); rotW(B.Spine, q1.setFromAxisAngle(v1, .62)); rotW(B.Head, q1.setFromAxisAngle(v1, -.45)); } if (this.wheel) { for (const s of ['L', 'R']) { const w = this.wheel[s]; v5.set(w[0], w[1], w[2]); this.g.localToWorld(v5); this.ik(s, v5); this.fingers(s, 'fist'); } } if (this.hold && this.aim > .1) { this.placeGun(this.aim, 1); this.gripTo('R', this.hold.def.gr); this.gunVis(true); } else this.gunVis(false); return; }
    if (this.hold) {
      this.gunVis(true); const a = this.aim; if (Math.abs(this.hipYaw) > .02) { rotW(this.bones[0], q1.setFromAxisAngle(UP, this.hipYaw)); rotW(B.Spine, q1.setFromAxisAngle(UP, -this.hipYaw)); } if (a > .02) { this.g.getWorldQuaternion(q1); v1.copy(RX).applyQuaternion(q1); rotW(B.Spine1, q1.setFromAxisAngle(v1, this.pitch * .45 * a - this.recoil * .1)); rotW(B.Spine, q1.setFromAxisAngle(UP, (this.hold.def.two ? .62 : .1) * a * -1)); rotW(B.Neck, q1.setFromAxisAngle(UP, (this.hold.def.two ? .56 : .08) * a)); }
      this.placeGun(a); this.gripTo('R', this.hold.def.gr); if (this.hold.def.two || a > .3) this.gripTo('L', this.hold.def.gl, this.reload > 0 ? Math.sin(clamp(this.reload, 0, 1) * Math.PI) : 0); else this.fingers('L', 'rest');
    } else { const k = sp > 2.2 || this.throwT > 0 || this.fists ? 'fist' : 'rest'; this.fingers('L', k); this.fingers('R', k); } if (this.throwT > 0 && !this.hold) { this.throwT -= dt * 2; this.g.getWorldQuaternion(q1); v1.copy(RX).applyQuaternion(q1); rotW(B.R_UpperArm, q1.setFromAxisAngle(v1, -2.6 * Math.sin(clamp(this.throwT, 0, 1) * Math.PI))); }
  }
  detail(near, shadow) { const L = LIB[this.skin]; const g = near ? L.g : L.g2; if (this.mesh.geometry !== g) this.mesh.geometry = g; this.mesh.castShadow = shadow; }
  gunVis(v) { if (this.hold) this.hold.obj.visible = v; }
  placeGun(a, seat = 0) { const d = this.hold.def, o = this.hold.obj, H = this.h / 1.82, c = this.crouch * .62; const p = this.pitch, two = d.two; const sy = (seat ? .98 : 1.53 * H) - c; const r = two ? .245 : .45, ax = two ? -.105 : -.07; const cy = Math.cos(p), s = Math.sin(p), re = this.recoil * (two ? .07 : .09); const X = ax, Y = sy - s * r + (two ? -.03 : .02), Z = .1 + cy * r - re; const lx = two ? -.19 : -.27, ly = (two ? 1.08 : .93) * H - c, lz = two ? .2 : .16, lp = two ? .55 : 1.0, lyaw = two ? .85 : .1; const bob = Math.sin(this.ph * TAU * 2) * .012 * Math.min(1, Math.abs(this.speed)); const reA = this.reload > 0 ? Math.sin(clamp(this.reload, 0, 1) * Math.PI) * .5 : 0; o.position.set(lerp(lx, X, a), lerp(ly, Y, a) + bob, lerp(lz, Z, a)); o.rotation.set(lerp(lp, p, a) - this.recoil * .16 + reA * .6, lerp(lyaw, 0, a), reA, 'YXZ'); o.updateWorldMatrix(false, true); }
  ik(s, t, exact) { // two-bone arm IK towards a world point
    const u = this.B[s + '_UpperArm'], f = this.B[s + '_Forearm'], h = this.B[s + '_Hand']; const A = u.getWorldPosition(v1), b = f.getWorldPosition(v2), c = h.getWorldPosition(v3); const l1 = A.distanceTo(b), l2 = b.distanceTo(c); this.g.getWorldQuaternion(q1); const back = v4.set(0, 0, 1).applyQuaternion(q1); const T = _t.copy(t).addScaledVector(back, exact ? 0 : s === 'L' ? -.1 : -.065); const D = _d.subVectors(T, A); let L = clamp(D.length(), .08, (l1 + l2) * .995); D.normalize(); const ca = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sa = Math.sqrt(1 - ca * ca); const pole = _p.set(s === 'R' ? -.62 : .62, -1, -.25).applyQuaternion(q1); pole.addScaledVector(D, -pole.dot(D)).normalize(); const E = _e.copy(A).addScaledVector(D, ca * l1).addScaledVector(pole, sa * l1);
    q1.setFromUnitVectors(_x.subVectors(b, A).normalize(), _y.subVectors(E, A).normalize()); rotW(u, q1); f.getWorldPosition(v2); h.getWorldPosition(v3); q1.setFromUnitVectors(_x.subVectors(v3, v2).normalize(), _y.subVectors(_x2.copy(A).addScaledVector(D, L), v2).normalize()); rotW(f, q1);
  }
  head(o) { return this.B.Head.getWorldPosition(o); }
}
const v6 = V3(), qg = new THREE.Quaternion(), qh = new THREE.Quaternion();
// bend of the three joints of thumb, index, middle, ring, little; then sideways spread and roll of the thumb
const SHAPE = {
  rest: [[.12, .1, .1], [.22, .28, .18], [.3, .36, .22], [.36, .4, .25], [.4, .42, .28]],
  fist: [[.25, .5, .6, .35, .5], [1.35, 1.6, .9], [1.4, 1.62, .95], [1.4, 1.6, .95], [1.35, 1.55, .95]],
  grip: [[.1, .25, .25, .32, .3], [.42, .78, .42], [1.12, 1.25, .75], [1.16, 1.28, .78], [1.18, 1.28, .8]],
  over: [[.0, .2, .2, .25, .2], [.98, 1.0, .5], [1.0, 1.02, .52], [1.02, 1.04, .55], [1.04, 1.04, .55]],
  fore: [[.05, .15, .2, .1, .2], [.72, .92, .5], [.78, .95, .52], [.8, .95, .52], [.8, .92, .5]]
};
const _t = V3(), _d = V3(), _p = V3(), _e = V3(), _x = V3(), _y = V3(), _x2 = V3();

// ---------- dogs and cats ----------
export class Pet {
  constructor(kind, scene, seed = 0) {
    this.kind = kind; this.g = new THREE.Group(); scene.add(this.g); this.ph = Math.random(); this.speed = 0; this.dead = 0; this.r = seed;
    if (kind === 'cat') { const col = [0xd98436, 0x2b2a2c, 0x8d8a86, 0xeee6d8][seed % 4], g = new Geo(), c = hex(col), l = c.map(v => Math.min(1, v * 1.5 + .06)), S = (x, y, z, a, b, d, k) => g.add(new THREE.SphereGeometry(1, 14, 10), mat4(x, y, z, 0, 0, 0, a, b, d), k); S(0, .235, 0, .062, .072, .16, c); S(0, .225, .1, .057, .068, .08, l); S(0, .235, -.11, .064, .074, .085, c); S(0, .34, .2, .055, .05, .055, c); S(0, .322, .245, .026, .02, .02, l); S(0, .29, .15, .04, .06, .05, c); for (const s of [-1, 1]) { g.add(new THREE.ConeGeometry(.02, .045, 4), mat4(s * .033, .395, .19, 0, .7, -s * .15), c); S(s * .022, .347, .247, .009, .011, .006, [.35, .8, .2]); S(s * .022, .347, .252, .003, .009, .003, [0, 0, 0]); }
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), b = new THREE.Mesh(g.build(), m); b.castShadow = true; this.g.add(b); this.legs = []; const lg = new Geo().add(new THREE.CylinderGeometry(.02, .015, .2, 7), mat4(0, -.1, 0), c).add(new THREE.SphereGeometry(.02, 8, 6), mat4(0, -.195, .012, 0, 0, 0, 1, .7, 1.4), l).build(); for (const [x, z] of [[.038, .11], [-.038, .11], [.042, -.12], [-.042, -.12]]) { const o = new THREE.Mesh(lg, m); o.position.set(x, .2, z); o.castShadow = true; this.g.add(o); this.legs.push(o); } this.tl = []; let p = this.g; const tg = new Geo().add(new THREE.CapsuleGeometry(.014, .07, 3, 7), mat4(0, .035, 0), c).build(); for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(tg, m); o.position.set(0, i ? .07 : .27, i ? 0 : -.19); o.rotation.x = i ? .3 : -1.1; p.add(o); p = o; this.tl.push(o); } this.h = .42; }
    else { const L = LIB[kind]; this.bones = L.bones.map(b => { const o = new THREE.Bone(); o.position.fromArray(b.t); o.quaternion.fromArray(b.q); return o; }); this.B = {}; this.q0 = {}; L.bones.forEach((b, i) => { this.B[b.n] = this.bones[i]; this.q0[b.n] = this.bones[i].quaternion.clone(); if (b.p >= 0) this.bones[b.p].add(this.bones[i]); }); const m = new THREE.SkinnedMesh(L.g, L.m); this.g.add(this.bones[0], m); this.g.updateMatrixWorld(true); m.bind(new THREE.Skeleton(this.bones)); m.castShadow = true; m.boundingSphere = new THREE.Sphere(V3(0, .4, 0), 1.1); this.h = L.h; }
  }
  update(dt) {
    const sp = this.speed; this.ph += dt * (this.kind === 'cat' ? 1.2 + sp * 1.5 : 1 + sp * .75); const p = this.ph * TAU, a = Math.min(1, sp / 2.2) * .62; if (this.dead) { this.g.rotation.z = damp(this.g.rotation.z, 1.5, 8, dt); return; } this.g.rotation.z = 0;
    if (this.kind === 'cat') { this.legs.forEach((l, i) => { l.rotation.x = Math.sin(p + [0, Math.PI, Math.PI * .8, -.2 * Math.PI][i]) * a * 1.2; }); this.tl.forEach((t, i) => { t.rotation.z = Math.sin(G.t * 2 + i * .7 + this.r) * .25; }); return; }
    const S = (n, r) => { const b = this.B[n]; if (b) { b.quaternion.copy(this.q0[n]); b.rotateZ(r); } }; const trot = [['L', 0], ['R', Math.PI]]; for (const [s, o] of trot) { const f = Math.sin(p + o), b = Math.sin(p + o + Math.PI * .9); S(s + '_UpperArm', f * a); S(s + '_Forearm', Math.max(0, -Math.cos(p + o)) * a * -1.1); S(s + '_Thigh', b * a); S(s + '_Calf', Math.max(0, -Math.cos(p + o + Math.PI * .9)) * a * -.8); } const t = this.B.Tail; if (t) { t.quaternion.copy(this.q0.Tail); t.rotateY(Math.sin(G.t * 9 + this.r) * .4); } S('Neck', Math.sin(G.t * .7 + this.r) * .12 - .05);
  }
}
