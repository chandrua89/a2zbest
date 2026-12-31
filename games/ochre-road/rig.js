// Turns the Blender wagon into a light runtime rig: fixed panels are merged, everything hinged stays a separate node.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp, clamp } from './world.js';
const KEEP = /^(Hood|Door[FR][LR]|Window[FR][LR]|Hatch|ParkSticker\d|Wiper(L|R|Rear)|FuelDoor|Wheel(FL|FR|RL|RR)|Strut..|SteeringWheel|Needle\w+|GearSelector|ParkingBrake|ArmrestLid|GloveBox|SunVisor[LR]|AirFreshener|Stalk[LR]|Pedal\w+|BenchBack[LR]|CoolerLid|CargoFloor|TentBag|SleepingBag\d|FoldingChairs|CargoBox|RadioKnob.|ClimateDial\d|(Driver|Navigator|RearPassenger)(_\w+)?)$/;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
export const WHEEL_AXIS = new THREE.Vector3(0, .475, -.88).normalize(), WN = new THREE.Vector3(0, 1.235, 1).normalize(), RN = new THREE.Vector3(0, .44, -1).normalize(), GN = new THREE.Vector3(0, .34, -.94).normalize();
// name: [axis, open angle, label, group, sound]
export const PARTS = {
  Hood: [X, -.95, 'Hood', 'Outside'], Hatch: [X, 1.38, 'Rear hatch', 'Outside'], DoorFL: [Y, -1.12, 'Driver door', 'Outside'], DoorFR: [Y, 1.12, 'Front right door', 'Outside'], DoorRL: [Y, -1.12, 'Rear left door', 'Outside'], DoorRR: [Y, 1.12, 'Rear right door', 'Outside'], FuelDoor: [Y, 1.9, 'Fuel door', 'Outside'],
  WindowFL: ['win', .03, 'Driver window', 'Windows'], WindowFR: ['win', .03, 'Front right', 'Windows'], WindowRL: ['win', .03, 'Rear left', 'Windows'], WindowRR: ['win', .03, 'Rear right', 'Windows'],
  GloveBox: [X, -1.25, 'Glove box', 'Cabin'], ArmrestLid: [X, -1.35, 'Armrest bin', 'Cabin'], SunVisorL: [X, -1.35, 'Left visor', 'Cabin'], SunVisorR: [X, -1.35, 'Right visor', 'Cabin'], ParkingBrake: [X, -.5, 'Parking brake', 'Cabin'], BenchBackL: [X, 1.3, 'Fold wide seat', 'Cabin'], BenchBackR: [X, 1.3, 'Fold narrow seat', 'Cabin'],
  CoolerLid: [X, 1.5, 'Cooler lid', 'Trunk'], CargoFloor: [X, .85, 'Cargo floor', 'Trunk'],
};
export function buildRig(src, env) {
  const root = src.getObjectByName('Wagon'), mats = {}, nodes = {}, lamps = {}; root.updateWorldMatrix(true, true);
  const std = (r, m, e) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: m, envMap: env, envMapIntensity: e, side: THREE.DoubleSide });
  mats.matte = std(.85, 0, .35); mats.paint = std(.3, .08, .9); mats.metal = std(.3, .8, 1); mats.glass = new THREE.MeshStandardMaterial({ color: '#9fb6c4', roughness: .04, metalness: .2, transparent: true, opacity: .2, envMap: env, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide });
  const clean = (g, m4) => { g = g.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); const c = g.attributes.color, a = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { a[i * 3] = c.getX(i); a[i * 3 + 1] = c.getY(i); a[i * 3 + 2] = c.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.applyMatrix4(m4); };
  const make = (node, parent) => {
    const g = new THREE.Group(); g.name = node.name; nodes[node.name] = g; if (parent) { g.position.setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(parent.src.matrixWorld.clone().invert(), node.matrixWorld)); new THREE.Matrix4().multiplyMatrices(parent.src.matrixWorld.clone().invert(), node.matrixWorld).decompose(g.position, g.quaternion, g.scale); parent.g.add(g); }
    const inv = node.matrixWorld.clone().invert(), bins = {}, me = { g, src: node };
    const walk = o => { for (const ch of o.children) { if (KEEP.test(ch.name)) make(ch, me); else walk(ch); }
      if (o.isMesh) { const m = o.material.name, k = m.startsWith('lamp') ? m + '|' + (o.name.replace(/_\d+$/, '')) : m; (bins[k] = bins[k] || []).push(clean(o.geometry, inv.clone().multiply(o.matrixWorld))); } };
    walk(node); if (node.isMesh === undefined) { /* groups are handled by walk */ }
    for (const [k, l] of Object.entries(bins)) { const [m, own] = k.split('|'); let mt = mats[m]; if (!mt) { mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, emissive: '#fff', emissiveIntensity: 0, side: THREE.DoubleSide }); mt.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb;'); }; lamps[own] = mt; } const mesh = new THREE.Mesh(mergeGeometries(l), mt); mesh.name = own || k; mesh.kind = m; mesh.castShadow = m !== 'glass'; mesh.receiveShadow = m !== 'glass'; if (m === 'glass') mesh.renderOrder = 4; g.add(mesh); }
  };
  make(root, null); const rig = { root: nodes.Wagon, nodes, lamps, mats, state: {}, open: {}, rest: {} };
  for (const n in nodes) rig.rest[n] = { q: nodes[n].quaternion.clone(), p: nodes[n].position.clone() }; for (const n in PARTS) { rig.state[n] = 0; rig.open[n] = 0; } return rig;
}
const q = new THREE.Quaternion();
export function turn(rig, n, axis, a) { const o = rig.nodes[n]; if (o) o.quaternion.copy(rig.rest[n].q).premultiply(q.setFromAxisAngle(axis, a)); }
export function animateParts(rig, dt) { for (const n in PARTS) { const s = rig.state[n], t = rig.open[n]; if (s === t && rig.once) continue; const v = rig.state[n] = Math.abs(t - s) < .004 ? t : lerp(s, t, 1 - Math.exp(-dt * 7)), [ax, a] = PARTS[n]; if (ax === 'win') { rig.nodes[n].scale.y = lerp(1, a, v); rig.nodes[n].visible = v < .97; } else turn(rig, n, ax, a * v); } rig.once = true; }

// ---- limbs
const A = new THREE.Vector3(), T = new THREE.Vector3(), D = new THREE.Vector3(), Pv = new THREE.Vector3(), E = new THREE.Vector3(), mx = new THREE.Matrix4(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3();
function aim(d, f, out) { ay.copy(d).negate().normalize(); az.copy(f).addScaledVector(ay, -f.dot(ay)).normalize(); ax.crossVectors(ay, az); return out.setFromRotationMatrix(mx.makeBasis(ax, ay, az)); }
const qp = new THREE.Quaternion(), qu = new THREE.Quaternion(), qlw = new THREE.Quaternion();
/** two-bone reach in the frame of `space` (an ancestor object) */
export function reach(nodes, who, L, target, space, l = .27 * .93) {
  const up = nodes[`${who}_UpArm${L}`], lo = nodes[`${who}_ForeArm${L}`], s = L === 'L' ? 1 : -1; let o = up.parent; qp.copy(o.quaternion); A.copy(up.position); mx.identity(); while (true) { A.multiply(o.scale).applyQuaternion(o.quaternion).add(o.position); o = o.parent; if (!o || o === space) break; qp.premultiply(o.quaternion); }
  D.copy(target).sub(A); const d = Math.min(D.length(), 2 * l - .004); D.normalize(); Pv.set(.5 * s, -1, -.2); Pv.addScaledVector(D, -Pv.dot(D)).normalize(); const a = Math.acos(clamp(d / (2 * l), -1, 1)); E.copy(D).multiplyScalar(Math.cos(a) * l).addScaledVector(Pv, Math.sin(a) * l); T.copy(D).multiplyScalar(d).sub(E); const f = new THREE.Vector3(0, 0, 1); if (Math.abs(D.z) > .8) f.set(0, 1, 0);
  aim(E, f, qu); aim(T, f, qlw); up.quaternion.copy(qp.invert()).multiply(qu); lo.quaternion.copy(qu.invert()).multiply(qlw);
}
export function pose(n, who, o) { for (const k in o) { const j = n[`${who}_${k}`]; if (j) j.rotation.set(o[k][0] || 0, o[k][1] || 0, o[k][2] || 0); } }
