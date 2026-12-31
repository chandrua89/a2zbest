// The wagon: a 6-degree-of-freedom rigid body on four sprung wheels, plus the knock-over props.
import * as THREE from 'three';
import { groundAt, normalAt, collidersNear, pushOut, clamp, lerp } from './world.js';
const V = () => new THREE.Vector3(), g0 = {}, MASS = 1500, I = new THREE.Vector3(2700, 2900, 820), COM = .56;
export const GRIP = { asphalt: 1.08, wet: .74, dirt: .74, gravel: .68, mud: .52, snow: .44, salt: .86 };
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), qi = new THREE.Quaternion();

export class CarBody {
  /** spec: wheels [[x,z,r]...], hw, front, rear, roof, power, grip */
  setSpec(p) { this.spec = p; p.wheels.forEach(([x, z, r], i) => Object.assign(this.wheels[i], { x, z, r, y: r, front: i < 2 })); const h = p.hw, f = p.front, b = p.rear, t = p.roof; this.pts = [[h * .92, .30, f - .05], [-h * .92, .30, f - .05], [h * .92, .32, b + .05], [-h * .92, .32, b + .05], [h * .8, t, .3], [-h * .8, t, .3], [h * .8, t, b + .6], [-h * .8, t, b + .6], [h * .95, 1, f * .4], [-h * .95, 1, f * .4], [h * .95, 1, b + .2], [-h * .95, 1, b + .2], [0, .24, 0]]; }
  constructor() {
    this.pos = V(); this.q = new THREE.Quaternion(); this.v = V(); this.w = V(); this.F = V(); this.T = V();
    this.up = V(); this.fwd = V(); this.left = V(); this.steer = 0; this.speed = 0; this.hits = []; this.acc = V(); this.lastV = V();
    this.wheels = [[.8, 1.45, true], [-.8, 1.45, true], [.8, -1.35, false], [-.8, -1.35, false]].map(([x, z, front]) => ({ x, z, front, comp: 0, y: .34, spin: 0, om: 0, slip: 0, ground: false, kind: 'asphalt', p: V(), load: 0 }));
    this.setSpec({ wheels: [[.8, 1.45, .34], [-.8, 1.45, .34], [.8, -1.35, .34], [-.8, -1.35, .34]], hw: .93, front: 2.4, rear: -2.4, roof: 1.6, power: 1, grip: 1 }); const unused = [[.86, .30, 2.36], [-.86, .30, 2.36], [.86, .32, -2.35], [-.86, .32, -2.35], [.74, 1.58, .3], [-.74, 1.58, .3], [.74, 1.6, -2.0], [-.74, 1.6, -2.0], [.5, 2.0, -.3], [-.5, 1.95, -1.6], [.9, 1.0, .9], [-.9, 1.0, .9], [.9, 1.0, -2.2], [-.9, 1.0, -2.2], [0, .26, 0]];
  }
  place(x, z, yaw) { this.q.setFromAxisAngle(a1.set(0, 1, 0), yaw); this.pos.set(x, groundAt(x, z, g0).h + COM + .04, z); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.lastV.set(0, 0, 0); this.steer = 0; this.axes(); }
  axes() { this.up.set(0, 1, 0).applyQuaternion(this.q); this.fwd.set(0, 0, 1).applyQuaternion(this.q); this.left.set(1, 0, 0).applyQuaternion(this.q); }
  toWorld(x, y, z, out) { return out.set(x, y - COM, z).applyQuaternion(this.q).add(this.pos); }
  velAt(p, out) { a5.copy(p).sub(this.pos); return out.crossVectors(this.w, a5).add(this.v); }
  addForce(f, p) { this.F.add(f); a5.copy(p).sub(this.pos).cross(f); this.T.add(a5); }
  invI(t) { qi.copy(this.q).conjugate(); return t.applyQuaternion(qi).divide(I).applyQuaternion(this.q); }
  effMass(p, n) { const r = V().copy(p).sub(this.pos), c = V().crossVectors(r, n); return 1 / (1 / MASS + this.invI(c).cross(r).dot(n)); }
  impulse(j, p) { this.v.addScaledVector(j, 1 / MASS); this.w.add(this.invI(V().copy(p).sub(this.pos).cross(j))); }
  /** c: throttle -1..1, brake 0..1, steer -1..1 (+ is left), hand bool, power 0..1 */
  step(dt, c) {
    this.axes(); this.F.set(0, -9.81 * MASS, 0); this.T.set(0, 0, 0); const sp = this.speed = this.v.dot(this.fwd), av = this.v.length();
    const lim = lerp(.60, .075, clamp(Math.abs(sp) / 42, 0, 1) ** .62), target = c.steer * lim; this.steer += clamp(target - this.steer, -dt * (1.1 + 1.6 * (c.steer === 0)), dt * (1.1 + 1.6 * (c.steer === 0)));
    const drive = c.throttle * (c.throttle > 0 ? Math.min(7800, 98000 / Math.max(6, Math.abs(sp))) * this.spec.power : 4200) * c.power, coast = c.throttle === 0 && c.brake === 0 ? MASS * 1.5 : 0;
    let n = 0;
    for (const w of this.wheels) {
      const top = this.toWorld(w.x, w.r + .40, w.z, a1), g = groundAt(top.x, top.z, g0); w.kind = g.kind; w.onRoad = g.road;
      const dist = this.up.y > .25 ? (top.y - g.h) / this.up.y : 9, full = .40 + w.r + .10; // hub travel + radius + droop
      w.ground = dist < full; w.slip *= .9; w.load = 0;
      if (!w.ground) { w.y = lerp(w.y, w.r - .10, .2); w.comp = 0; w.om *= .998; w.spin += w.om * dt; continue; }
      n++; const comp = Math.min(full - dist, .27), vel = (comp - w.comp) / dt; w.comp = comp; w.y = w.r - .10 + comp - (w.flat || 0);
      let N = 38500 * comp + clamp(vel, -3, 3) * 3900; if (full - dist > .27) N += (full - dist - .27) * 160000; N = Math.max(0, Math.min(N, 30000)); w.load = N;
      const cp = w.p.copy(top).addScaledVector(this.up, -dist), nr = normalAt(cp.x, cp.z, a2); this.addForce(a3.copy(nr).multiplyScalar(N), cp);
      const ang = w.front ? this.steer : 0, f = V().copy(this.fwd).multiplyScalar(Math.cos(ang)).addScaledVector(this.left, Math.sin(ang)); f.addScaledVector(nr, -f.dot(nr)).normalize(); const l = V().crossVectors(nr, f), vel3 = this.velAt(cp, a4), vf = vel3.dot(f), vl = vel3.dot(l);
      let mu = (GRIP[g.kind] || .7) * this.spec.grip * (w.flat ? .6 : 1) * (w.front ? .96 : 1.04); const cap = mu * N, lock = c.hand && !w.front;
      let Fl = -vl * MASS / 4 * (Math.abs(sp) < 3 ? 26 : 17), Ff = drive * (w.front ? .22 : .28) - Math.sign(vf) * Math.min(Math.abs(vf) * MASS / 4 / dt * .35, (c.brake * 15500 * (w.front ? .3 : .2)) + (coast + 160 + (g.road ? 0 : 420)) / 4 + (lock ? cap * .85 : 0));
      if (lock) Fl *= .28; const m = Math.hypot(Fl, Ff); if (m > cap) { w.slip = Math.max(w.slip, clamp((m / cap - 1) * .8, 0, 1) * clamp(av / 5, 0, 1)); Fl *= cap / m; Ff *= cap / m; } if (lock && Math.abs(vf) > 3) w.slip = 1;
      this.addForce(a3.copy(f).multiplyScalar(Ff).addScaledVector(l, Fl), V().copy(cp).addScaledVector(this.up, .27));
      w.om = lock ? 0 : vf / w.r + (drive && w.slip > .3 && !w.front ? 12 * Math.sign(drive) : 0); w.spin += w.om * dt;
    }
    this.grounded = n; this.F.addScaledVector(this.v, -.62 * av); if (!n) this.T.addScaledVector(this.w, -500);
    this.T.addScaledVector(this.up, -this.w.dot(this.up) * 900);
    this.v.addScaledVector(this.F, dt / MASS); this.w.add(this.invI(a1.copy(this.T)).multiplyScalar(dt)); if (this.w.length() > 9) this.w.setLength(9);
    if (av < .35 && c.throttle === 0 && n === 4) { this.v.multiplyScalar(.9); this.w.multiplyScalar(.9); }
    // body panels against the ground
    for (const p of this.pts) {
      const P = this.toWorld(...p, V()), h = groundAt(P.x, P.z, g0).h, pen = h - P.y; if (pen <= 0) continue; const nr = normalAt(P.x, P.z, V()), vv = this.velAt(P, V()), vn = vv.dot(nr); this.pos.y += pen * .25;
      if (vn < 0) { const j = -vn * 1.12 * this.effMass(P, nr) * .6; this.impulse(V().copy(nr).multiplyScalar(j), P); const t = vv.addScaledVector(nr, -vn), tl = t.length(); if (tl > .05) this.impulse(t.multiplyScalar(-Math.min(j * .5, tl * MASS * .12) / tl), P); if (tl > 5 || vn < -2.5) this.hits.push({ p: P, v: Math.max(-vn, tl * .3), scrape: tl > 5 }); }
    }
    this.pos.addScaledVector(this.v, dt); const wl = this.w.length(); if (wl > 1e-6) this.q.premultiply(qi.setFromAxisAngle(a1.copy(this.w).divideScalar(wl), wl * dt)).normalize();
    this.pos.x = clamp(this.pos.x, -2300, 2300); this.pos.z = clamp(this.pos.z, -2300, 2300);
  }
  /** circles along the body against posts, buildings and traffic */
  collide(traffic) {
    this.axes(); const near = collidersNear(this.pos.x, this.pos.z, 8);
    for (const z of [this.spec.front - .88, (this.spec.front + this.spec.rear) / 2, this.spec.rear + .88]) {
      const c = this.toWorld(0, .7, z, V());
      for (const k of near) { if (c.y - .4 > k.top) continue; const h = pushOut(k, c.x, c.z, .9); if (h) this.bump(c, h, null, .9); }
      for (const t of traffic) { if (Math.hypot(t.x - c.x, t.z - c.z) > t.hl + 2 || Math.abs(t.g.position.y - c.y) > 3) continue; const h = pushOut({ box: true, x: t.x, z: t.z, yaw: t.yaw, hx: t.hw, hz: t.hl }, c.x, c.z, .9); if (h) { if (this.bump(c, h, t, .9) > 1.5) t.stun = 5; } }
    }
  }
  bump(c, h, t, r) {
    const n = V().set(h.nx, 0, h.nz); this.pos.addScaledVector(n, h.pen * .8); const P = V().copy(c).addScaledVector(n, -r); P.y -= .12; const vv = this.velAt(P, V()); if (t) { vv.x -= Math.sin(t.yaw) * t.v; vv.z -= Math.cos(t.yaw) * t.v; }
    const vn = vv.dot(n); if (vn >= 0) return 0; const j = -vn * 1.22 * this.effMass(P, n); this.impulse(n.clone().multiplyScalar(j), P); const tg = vv.addScaledVector(n, -vn), tl = tg.length(); if (tl > .1) this.impulse(tg.multiplyScalar(-Math.min(j * .25, tl * 200) / tl), P);
    this.hits.push({ p: P, v: -vn, scrape: tl > 6 }); return -vn;
  }
}

const c1 = V(), c2 = V(), c3 = V(), ql = new THREE.Quaternion();
export function stepProps(W, car, dt, wind, onHit) {
  for (const b of W.props) {
    const dx = b.pos.x - car.pos.x, dz = b.pos.z - car.pos.z, d2 = dx * dx + dz * dz; if (d2 > 90000) continue;
    if (d2 < 16) { // car box against the prop's sphere
      ql.copy(car.q).conjugate(); const l = c1.copy(b.pos).sub(car.pos).applyQuaternion(ql); l.y += .56; const p = c2.set(clamp(l.x, -car.spec.hw, car.spec.hw), clamp(l.y, .25, 1.5), clamp(l.z, car.spec.rear, car.spec.front)), e = c3.copy(l).sub(p), d = e.length(), r = b.r * .8;
      if (d < r) {
        const n = (d > 1e-4 ? e.divideScalar(d) : e.set(0, 1, 0)).applyQuaternion(car.q), P = car.toWorld(p.x, p.y, p.z, V()), rv = V().copy(b.v).sub(car.velAt(P, V())), vn = rv.dot(n); b.pos.addScaledVector(n, r - d); b.awake = true; b.t = 0;
        if (vn < 0) { const j = -vn * 1.35 / (1 / b.m + 1 / 1500); b.v.addScaledVector(n, j / b.m); b.v.y += Math.min(3.2, -vn * .16); b.w.add(V().crossVectors(P.sub(b.pos), n).multiplyScalar(j / b.m / (b.r * b.r * .5))); if (b.w.length() > 14) b.w.setLength(14); car.v.addScaledVector(n, -j / 1500); if (-vn > 1.2) onHit(b, -vn); }
      }
    }
    if (b.roll) { b.awake = true; b.v.x += (wind.x - b.v.x) * dt * .5; b.v.z += (wind.z - b.v.z) * dt * .5; b.w.x += b.v.z * dt * 2; b.w.z -= b.v.x * dt * 2; if (Math.random() < dt * .35) b.v.y += 1.6; if (d2 > 160 * 160) { const s = Math.random() < .5 ? 1 : -1, x = car.pos.x - wind.x * 9 + car.v.x * 3.5 + s * Math.random() * 40, z = car.pos.z - wind.z * 9 + car.v.z * 3.5 + Math.random() * 40; b.pos.set(clamp(x, -2300, 2300), 0, clamp(z, -2300, 2300)); b.pos.y = groundAt(b.pos.x, b.pos.z, g0).h + 1; } }
    if (!b.awake) continue;
    b.v.y -= 9.81 * dt; let hit = 0; const inv = 1 / (b.r * b.r * .5);
    for (let k = 0; k < 8; k++) {
      const p = c1.set(k & 1 ? b.he.x : -b.he.x, k & 2 ? b.he.y : -b.he.y, k & 4 ? b.he.z : -b.he.z).applyQuaternion(b.q), h = groundAt(b.pos.x + p.x, b.pos.z + p.z, g0).h, pen = h - (b.pos.y + p.y); if (pen <= 0) continue; hit++; b.pos.y += pen * .5;
      const vv = c2.crossVectors(b.w, p).add(b.v); if (vv.y < 0) { const j = -vv.y * 1.25 / (1 + (p.x * p.x + p.z * p.z) * inv), fx = -vv.x * .18, fz = -vv.z * .18, J = c3.set(fx, j, fz); b.v.addScaledVector(J, .55); b.w.addScaledVector(p.cross(J), inv * .55); }
    }
    if (hit) { b.w.multiplyScalar(1 - dt * 2.2); b.v.x *= 1 - dt * 1.2; b.v.z *= 1 - dt * 1.2; }
    b.pos.addScaledVector(b.v, dt); const wl = b.w.length(); if (wl > 1e-5) b.q.premultiply(ql.setFromAxisAngle(c1.copy(b.w).divideScalar(wl), wl * dt)).normalize();
    if (hit && b.v.length() < .25 && wl < .5) { b.t = (b.t || 0) + dt; if (b.t > .6) { b.awake = false; b.v.set(0, 0, 0); b.w.set(0, 0, 0); } } else b.t = 0;
    b.mesh.position.copy(b.pos); b.mesh.quaternion.copy(b.q);
  }
}
