// Car physics (two-axle tyre model with a drift assist), AI drivers, wall and car contact.
(() => {
const { clamp } = DD, G = 9.8;
const GRIP = .9, SLIDE = .86; // every car grips and slides the same; only engine and nitro differ
class Car {
  constructor(track, o = {}) { this.track = track; this.spec = DD.CARS[o.car || 0]; const up = o.stat; delete o.stat; Object.assign(this, { x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, vy: 0, r: 0, st: {}, steer: 0, thr: 0, brk: 0, hb: 0, boost: 40, boosting: 0, drift: 0, driftT: 0, score: 0, chain: 0, combo: 1, dist: 0, lap: 1, fin: 0, slipF: 0, slipR: 0, beta: 0, air: 0, roll: 0, pitch: 0, wheel: 0, hit: 0, hitV: 0, stuck: 0, on: 1, snow: 0, draft: 0, u: 0 }, o); this.stat = up || this.spec.stat; }
  place(i) { const g = this.track.gridPos(i); Object.assign(this, { x: g.x, y: g.y, z: g.z, h: g.h, vx: 0, vz: 0, vy: 0, r: 0, st: {} }); const L = this.track.locate(this.x, this.z, this.st, g.y); this.loc = L; this.dist = L.prog - this.track.len; this.lastP = L.prog; this.lap = 1; this.fin = 0; }
  step(dt, muS = 1) {
    const T = this.track, S = this.stat, sh = Math.sin(this.h), ch = Math.cos(this.h), rx = -ch, rz = sh;
    let u = this.vx * sh + this.vz * ch, w = this.vx * rx + this.vz * rz; const sp = Math.hypot(this.vx, this.vz), au = Math.abs(u);
    const off = this.loc && Math.abs(this.loc.lat) > this.loc.hw + 1.1; this.on = !off;
    this.knock = Math.max(0, (this.knock || 0) - dt * 1.25); const kn = this.knock;
    const mu = (4.5 + .62 * (GRIP - .7)) * muS * (off ? .72 : 1);
    const beta = sp > 1.5 ? Math.atan2(w, u) : 0; this.beta = beta; this.u = u;
    // steering: speed sensitive, front wheels self-align with the slide
    const dm = .56 / (1 + au * au / 520) + .055, aid = sp > 5 && u > 0 ? clamp(Math.abs(beta) / .16 - .5, 0, 1) : 0;
    let delta = clamp(this.steer * dm * (1 + aid * .55) + clamp(beta, -.85, .85) * aid * (.9 - Math.min(.6, kn)), -.82, .82); this.delta = delta;
    // a slide only starts with the drift button (or a big knock); otherwise the car grips and straightens itself
    if ((this.hb || this.td) && sp > 7 && Math.abs(this.steer) > .12) { this.sliding = 1; this.relax = 0; } else if (this.sliding) { const into = this.steer * -Math.sign(beta); this.relax = into > .25 ? 0 : (this.relax || 0) + dt; if (this.relax > .14 || (Math.abs(beta) < .1 && !this.hb && this.relax > .12)) this.sliding = 0; }
    const D = this.sliding || kn > .04;
    // engine + brakes
    const top = 50 + 20 * S[0] + (this.boosting ? 8 + 5 * S[3] : 0) + this.draft * 3, acc = (12.5 + 8.5 * S[0]) * (.55 + .45 * muS);
    let ax = 0; if (this.thr > 0) ax += this.thr * acc * (1 - .8 * Math.min(1, Math.abs(this.lat || 0) / (mu * G * .85)) * clamp((sp - 12) / 14, 0, 1)) * clamp(1.05 - Math.pow(Math.max(0, sp) / top, 2.2), -.5, 1); if (this.boosting) ax += 7.5 + 3 * S[3]; ax += this.draft * 2;
    if (this.brk > 0) ax += u > .8 ? -this.brk * 26 * Math.min(1, muS + .1) : (sp < 9 ? -this.brk * 7 : 0);
    if (this.hb && u > 1) ax -= 1.5; ax -= u * .018 + Math.sign(u) * Math.min(1, au) * (off ? 4.2 + sp * .09 : .55);
    // tyres
    const N = mu * G * .5, tyre = (a, D) => -D * Math.sin(1.42 * Math.atan(7.5 * a)); let fy, ry, ar = 1.28, br = 1.22;
    const vf = w + ar * this.r, vr = w - br * this.r, den = Math.max(3.2, au), af = Math.atan2(vf, den) * 1 - delta * (u < -1 ? -1 : 1), arr = Math.atan2(vr, den);
    const sliding = clamp((Math.abs(beta) - .14) / .2, 0, 1), rg = kn > .04 ? 1 - Math.min(.7, .32 + kn * .6) : ((this.hb || this.td) && Math.abs(beta) < .32) && D ? .46 : D ? 1 - .2 * sliding * this.thr : 1.3;
    fy = tyre(af, N * 1.03); ry = tyre(arr, N * rg * 1.04); this.slipF = Math.abs(af); this.slipR = Math.abs(arr);
    let rd = (ar * fy * Math.cos(delta) - br * ry) / 1.55; const lat = fy * Math.cos(delta) + ry;
    // drift assist: hold a stable angle set by the stick
    if (sp > 7 && Math.abs(beta) > .15 && Math.abs(beta) < 2.1 && u > -6) {
      const dir = -Math.sign(beta), into = this.steer * dir, want = !D ? 0 : clamp((into > 0 ? .1 + into * .62 : .1 * (1 + into)) + (this.hb ? .13 : 0), 0, .86), wv = (lat * Math.cos(beta) - ax * Math.sin(beta) * .0) / sp;
      const k = Math.min(1, (Math.abs(beta) - .15) / .15) * (1 - Math.min(.92, kn * 1.5)); rd += k * dir * ((want - Math.abs(beta)) * (D ? 17 : 24)) - k * (this.r - wv) * 4.6;
    } else rd -= this.r * 1.6;
    if (sp < 5) { const kin = u * Math.tan(delta) / 2.5, t = 1 - sp / 5; this.r += (kin - this.r) * Math.min(1, dt * 14 * t); w *= 1 - Math.min(1, dt * 7 * t); }
    this.r = clamp(this.r + rd * dt, -4.6, 4.6);
    // the slide keeps most of its speed, so drifting is worth it
    const cs = Math.cos(beta), dr = sliding * (u > 0 ? 1 : 0); let axu = ax, lt = lat, add = 0; 
    if (dr > 0 && sp > 1) { const vxn = this.vx / sp, vzn = this.vz / sp, keep = Math.max(0, -(lt * Math.sin(beta))) * .72 * dr * Math.max(this.thr, .25), push = this.thr * acc * .3 * dr * Math.max(0, 1 - sp / top); add = keep + push; this.vx += vxn * (keep + push) * dt; this.vz += vzn * (keep + push) * dt; }
    if (sp > 6 && u > 0 && this.brk <= 0 && kn < .05 && dr < .5) { const eat = Math.max(0, -(lt * (rx * this.vx + rz * this.vz)) / sp) * .92 * (1 - dr); this.vx += this.vx / sp * eat * dt; this.vz += this.vz / sp * eat * dt; }
    if (!this.thr && !this.boosting && sp < 1.5) { const f = Math.exp(-9 * dt); this.vx *= f; this.vz *= f; ax = 0; }
    const slope = this.loc && (sp > 1.5 || this.thr) ? (this.slopeA || 0) : 0; axu -= slope * G * .7;
    if (this.air > .12) { axu *= .1; lt *= .1; }
    let Ax = sh * axu + rx * lt, Az = ch * axu + rz * lt;
    // a held slide still follows the corner as tightly as a gripping car, so you can drift right round it
    if (D && this.sliding && kn < .1 && u > 0 && sp > 7 && Math.abs(beta) > .1) { const dir = -Math.sign(beta), into = this.steer * dir, nx = -this.vz / sp, nz = this.vx / sp, an = Ax * nx + Az * nz, need = dir * mu * G * clamp(into, 0, 1) * (this.hb ? 1.08 : .96) - an; if (need * dir > 0) { const f = need * Math.min(1, (Math.abs(beta) - .1) / .2); Ax += nx * f; Az += nz * f; } const hx = this.vx / sp, hz = this.vz / sp, go = this.thr * acc * .42 * Math.max(0, 1 - sp / (top * .93)), at = Ax * hx + Az * hz + add; if (this.thr > .5 && !this.brk && at < go) { Ax += hx * (go - at); Az += hz * (go - at); } }
    this.vx += Ax * dt; this.vz += Az * dt; this.h -= this.r * dt;
    this.x += this.vx * dt; this.z += this.vz * dt;
    // road position, height, small jumps over crests
    const L = T.locate(this.x, this.z, this.st, this.y); this.loc = L; let dp = L.prog - this.lastP; if (dp > T.len / 2) dp -= T.len; else if (dp < -T.len / 2) dp += T.len; this.dist += dp; this.lastP = L.prog;
    const p = L.path, j = p.at(L.i + 1), jj = p.at(L.i - 1), g = (p.y[j] - p.y[jj]) / 6; this.slopeA = g * (L.tx * Math.sin(this.h) + L.tz * Math.cos(this.h)); this.grade = g;
    this.vy -= 22 * dt; this.y += this.vy * dt; if (this.y <= L.y) { const vg = g * (this.vx * L.tx + this.vz * L.tz); this.air = 0; this.y = L.y; this.vy = Math.max(-2, Math.min(vg, 6)); } else if (this.y - L.y > .03) this.air += dt; if (this.y > L.y + 1.2) this.y = L.y + 1.2;
    this.wall(L);
    // meters
    const ang = Math.abs(beta), slide = sp > 8 && ang > .2 && ang < 2.4 && this.on; if (slide) { this.driftT += dt; this.drift = Math.min(1, this.drift + dt * 5); const pts = dt * sp * Math.min(ang, 1.2) * 34; this.chain += pts; this.score += pts; if (this.driftT > .15) this.boost = Math.min(100, this.boost + dt * (7 + 24 * Math.min(ang, 1) * SLIDE)); this.calm = 0; } else { this.drift = Math.max(0, this.drift - dt * 4); this.calm = (this.calm || 0) + dt; if (this.calm > .55) { if (this.chain > 0) { this.lastChain = this.chain; this.chainEnd = (this.chainEnd || 0) + 1; } this.chain = 0; this.driftT = 0; } }
    this.boost = Math.min(100, this.boost + dt * 1.2); if (this.boosting) { this.boost -= dt * (44 - 14 * S[3]); if (this.boost <= 0) { this.boost = 0; this.boosting = 0; } }
    const al = clamp(-lat * .0052, -.09, .09); this.roll += (al - this.roll) * Math.min(1, dt * 8); this.pitch += (clamp(-ax * .0032, -.035, .05) - this.pitch) * Math.min(1, dt * 7); this.wheel += u * dt / .33; this.lat = lat; this.hit = Math.max(0, this.hit - dt);
  }
  wall(L) {
    const p = L.path, k = p.k[L.i]; let lim = L.hw + this.track.run; if (k * L.lat > 0) lim = Math.min(lim, .8 / Math.abs(k));
    const rel = this.h - Math.atan2(L.tx, L.tz), ext = Math.abs(Math.sin(rel)) * 2 + Math.abs(Math.cos(rel)) * .85, over = Math.abs(L.lat) + ext - lim; if (over <= 0) return;
    const s = Math.sign(L.lat), nx = -L.tz * s, nz = L.tx * s, vn = this.vx * nx + this.vz * nz; this.x -= nx * over; this.z -= nz * over;
    if (vn > 0) { this.vx -= nx * vn * 1.06; this.vz -= nz * vn * 1.06; const f = 1 - clamp((vn - 4) * .006, 0, .12), h0 = vn > 1.2; this.vx *= f; this.vz *= f; if (h0) { if (vn > 24) this.knock = Math.max(this.knock || 0, .25); this.hit = .3; this.hitV = vn; this.hitN = (this.hitN || 0) + 1; this.hitS = s; }
      // the barrier guides the car: the nose swings back along the road instead of spinning round
      { const along = this.vx * L.tx + this.vz * L.tz, want = Math.atan2(L.tx, L.tz) + (along < -3 ? Math.PI : 0) ; let d = want - this.h; while (d > Math.PI) d -= 6.28319; while (d < -Math.PI) d += 6.28319; this.h += d * Math.min(.35, .08 + vn * .03) * (this.knock > .5 ? .6 : 1); this.r *= .5; this.sliding = 0; } }
  }
  rescue() { const L = this.loc, p = L.path, i = L.i, q = p.pt(i, 0); this.x = q[0]; this.z = q[2]; this.y = q[1] + .4; this.h = Math.atan2(p.tx[i], p.tz[i]); this.vx = p.tx[i] * 6; this.vz = p.tz[i] * 6; this.r = 0; this.knock = 0; this.sliding = 0; this.stuck = 0; }
}
// Solid cars: two rotated boxes, one real push at the point where they touch. It moves AND turns both cars.
// A light touch only nudges, a medium knock breaks the tyres loose into a slide, a hard one can spin the car round.
const HL = 2.12, HW = .92, INER = 1.75, corners = (c, s, k) => [[HL, HW], [HL, -HW], [-HL, -HW], [-HL, HW]].map(([f, r]) => [c.x + s * f + k * r, c.z + k * f - s * r]);
function contact(a, b, moveB = true) {
  let dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz > 22 || Math.abs(a.y - b.y) > 2) return 0;
  const as = Math.sin(a.h), ac = Math.cos(a.h), bs = Math.sin(b.h), bc = Math.cos(b.h); let best = 1e9, nx = 0, nz = 0;
  for (const [x, z] of [[as, ac], [ac, -as], [bs, bc], [bc, -bs]]) { const ra = HL * Math.abs(as * x + ac * z) + HW * Math.abs(ac * x - as * z), rb = HL * Math.abs(bs * x + bc * z) + HW * Math.abs(bc * x - bs * z), d = dx * x + dz * z, o = ra + rb - Math.abs(d); if (o <= 0) return 0; if (o < best) { best = o; const g = d < 0 ? -1 : 1; nx = x * g; nz = z * g; } }
  // touching point: corners of one box that are inside the other
  let px = 0, pz = 0, n = 0; const inside = (q, c, s, k) => { const X = q[0] - c.x, Z = q[1] - c.z; return Math.abs(X * s + Z * k) < HL + .03 && Math.abs(X * k - Z * s) < HW + .03; };
  for (const q of corners(a, as, ac)) if (inside(q, b, bs, bc)) { px += q[0]; pz += q[1]; n++; } for (const q of corners(b, bs, bc)) if (inside(q, a, as, ac)) { px += q[0]; pz += q[1]; n++; } if (n) { px /= n; pz /= n; } else { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2; }
  const m = moveB ? .5 : .7; a.x += nx * best * m; a.z += nz * best * m; if (moveB) { b.x -= nx * best * m; b.z -= nz * best * m; }
  const ax = px - a.x, az = pz - a.z, bx = px - b.x, bz = pz - b.z, wa = -a.r, wb = -b.r, vx = a.vx + wa * az - b.vx - wb * bz, vz = a.vz - wa * ax - b.vz + wb * bx, vn = vx * nx + vz * nz; if (vn >= 0) return 0;
  const ta = az * nx - ax * nz, tb = bz * nx - bx * nz, J = -(1 + (vn < -3 ? .28 : .05)) * vn / (2 + (ta * ta + tb * tb) / INER), tx = -nz, tz = nx, vt = vx * tx + vz * tz, sa = az * tx - ax * tz, sb = bz * tx - bx * tz, F = clamp(-vt / (2 + (sa * sa + sb * sb) / INER), -J * .3, J * .3), Jx = nx * J + tx * F, Jz = nz * J + tz * F;
  const hit = -vn, soft = c => { const f = (px - c.x) * Math.sin(c.h) + (pz - c.z) * Math.cos(c.h); return f > HL - .5 ? .4 : 1; }; // the one who rams with the nose stays steadier
  const shove = (c, s, X, Z) => { c.vx += Jx * s; c.vz += Jz * s; const q = soft(c), tw = -s * (Z * Jx - X * Jz) / INER; c.r = clamp(c.r + tw * (hit > 1.8 && q === 1 ? 1.9 : 1), -4.6, 4.6); if (hit > 1.8) { c.knock = Math.max(c.knock || 0, clamp((hit - .8) * .17, .16, 1.2) * q); if (hit > 3 && q === 1 && Math.abs(c.r) < .5 + hit * .11) c.r = (Math.sign(tw) || 1) * Math.min(2.1, .5 + hit * .11); } };
  shove(a, 1, ax, az); if (moveB) shove(b, -1, bx, bz); a.bx = px; a.bz = pz; return hit;
}
// target speed for every sample, with braking distance
function speedPlan(tr, grip, centre) { return tr.paths.map((p, pi) => { const k = centre ? p.k.map((_, i) => (p.k[p.at(i - 2)] + p.k[i] + p.k[p.at(i + 2)]) / 3) : tr.line[pi].k, n = p.n, v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = Math.min(82, Math.sqrt(grip / Math.max(.0035, Math.abs(k[i])))); for (let r = 0; r < 2; r++) for (let q = n - 1; q >= 0; q--) { const j = p.at(q + 1); v[q] = Math.min(v[q], Math.sqrt(v[j] * v[j] + 2 * 15 * 3)); } return v; }); }
class AI {
  constructor(car, skill, rand) { this.c = car; this.skill = skill; this.r = rand; this.bias = (rand() - .5) * 5; this.style = rand(); this.t = 0; this.hb = 0; this.cool = 1; this.branch = rand() < .5 ? 1 : 0; this.wob = rand() * 9; }
  drive(dt, plan, cars, lead) {
    const c = this.c, T = c.track, L = c.loc, sp = Math.hypot(c.vx, c.vz); this.t += dt; this.cool -= dt;
    let pi = L.pi, p = L.path, i = L.i; const f = T.fork, look = 6 + sp * .42;
    let tp, tl, idx; const adv = Math.round(look / 3);
    if (pi === 0 && f && this.branch && i > f.a - 1 && i + adv > f.a + 2 && i < f.a + 14) { const q = Math.min(f.n - 1, i + adv - f.a); p = f; pi = 1; idx = q; } else if (pi === 1 && i + adv > f.n - 1) { idx = T.main.at(f.b + (i + adv - f.n + 1)); p = T.main; pi = 0; } else idx = p.at(i + adv);
    tl = T.line[pi].lat[idx] * .86 + this.bias * .7 + Math.sin(this.t * .5 + this.wob) * .3;
    // overtake: slide sideways around a slower car just ahead
    let dodge = 0; for (const o of cars) { if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z, fwd = dx * Math.sin(c.h) + dz * Math.cos(c.h), side = -dx * Math.cos(c.h) + dz * Math.sin(c.h); if (fwd > .5 && fwd < 6 + sp * .28 && Math.abs(side) < 2.3) dodge += (side > 0 ? -1 : 1) * (2.6 - Math.abs(side)) * 1.2; }
    this.dg = (this.dg || 0) + (clamp(dodge, -5, 5) - (this.dg || 0)) * Math.min(1, dt * 3); tl = clamp(tl + this.dg, -(p.w[idx] - 2), p.w[idx] - 2); tp = p.pt(idx, tl);
    let e = c.h - Math.atan2(tp[0] - c.x, tp[2] - c.z); while (e > Math.PI) e -= 6.28319; while (e < -Math.PI) e += 6.28319; // + = target is to the right
    const slide = Math.abs(c.beta) > .2 && sp > 7; let ev = e; if (slide) { ev = Math.atan2(c.vx, c.vz) - Math.atan2(tp[0] - c.x, tp[2] - c.z); while (ev > Math.PI) ev -= 6.28319; while (ev < -Math.PI) ev += 6.28319; }
    c.steer += (clamp(slide ? ev * 2.3 : e * 2.7, -1, 1) - c.steer) * Math.min(1, dt * 12);
    const ii = L.i, V = plan[L.pi], near = V[L.path.at(ii + 1)] * this.skill * (this.rubber || 1); const over = sp - near;
    c.thr = over < 0 ? 1 - Math.max(0, 1 - (this.rubber || 1)) * 3.2 : over < 1.5 ? .45 : 0; c.brk = over > 2.5 ? clamp((over - 2.5) / 5, .2, 1) : 0; if (slide) { c.thr = Math.max(c.thr, .7); c.brk = 0; }
    // throw it sideways into proper corners
    const kk = L.path.k[L.path.at(ii + 3 + (sp * .12 | 0))]; if (this.cool < 0 && Math.abs(kk) > .013 && sp > 14 && Math.sign(kk) === Math.sign(c.steer) && Math.abs(c.steer) > .25) { this.hb = .16 + this.style * .16; this.cool = 2 + this.r() * 2.4; }
    if (this.hb > 0) { this.hb -= dt; c.hb = 1; c.steer = Math.sign(kk || c.steer) * Math.max(.8, Math.abs(c.steer)); } else c.hb = 0;
    c.boosting = c.boosting ? (c.boost > 0 && over < 6 ? 1 : 0) : (c.boost > 55 && over < -9 && Math.abs(c.steer) < .25 ? 1 : 0);
    if (sp < 2.5) c.stuck += dt; else c.stuck = 0; const dot = Math.sin(c.h) * L.tx + Math.cos(c.h) * L.tz; if (dot < -.2) c.stuck += dt * 1.2; if (c.stuck > 2.4) { c.rescue(); this.branch = this.r() < .5 ? 1 : 0; } if (f && pi === 0 && i > f.b) this.branch = this.r() < .5 ? 1 : 0;
  }
}
Object.assign(DD, { Car, AI, contact, speedPlan });
})();
