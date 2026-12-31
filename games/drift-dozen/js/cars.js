// The garage: every car, its price and strength, plus the shared car paint shader.
// Models load one at a time from models/c/<id>.js (and the first eight from models/cars.js), only when needed.
(() => {
// stat: [engine, grip, drift, nitro]
const N = (id, name, price, stat, o = {}) => Object.assign({ id, name, price, stat }, o);
const CARS = [
  N('dengo', 'Dengo 77', 1000, [.5, .62, .72, .5], { old: 4 }), N('tanuki', 'Tanuki Turbo', 1500, [.58, .72, .68, .55], { old: 5 }), N('kaze', 'Kaze GT', 2200, [.6, .66, .82, .55], { old: 0 }),
  N('skoda', 'Bohemia 71', 2600, [.6, .68, .8, .52]), N('pack', 'Classic Flat Six', 3200, [.64, .72, .74, .55]), N('t2', 'Dome Coupe', 3800, [.66, .8, .64, .58]),
  N('mazda5', 'Hiro Sedan', 4800, [.69, .78, .7, .62]), N('civic', 'Hatch R', 5600, [.72, .84, .66, .64]),
  N('tempo', 'Tempo S', 6800, [.76, .76, .76, .65], { old: 7 }), N('comet', 'Comet RX', 7400, [.76, .74, .84, .68], { old: 2 }),
  N('mwhite', 'Fastback 67', 7800, [.78, .7, .84, .66], { wheels: 'camaro' }), N('stanced', 'Stance Muscle', 8600, [.79, .72, .9, .7]), N('ronin', 'Ronin Z', 9200, [.8, .78, .84, .68], { old: 1 }),
  N('audi', 'Ringo Five', 9800, [.8, .9, .66, .7]), N('baron', 'Baron V8', 10500, [.84, .72, .82, .7], { old: 3 }), N('camaro', 'Ridge V8', 12000, [.85, .76, .82, .72]),
  N('chall', 'Rebel 08', 12500, [.86, .74, .85, .74]), N('mustang', 'Stallion GT', 13500, [.86, .78, .84, .74]), N('m3', 'Bavaria 3', 15500, [.88, .86, .84, .76]),
  N('m4', 'Bavaria 4 Coupe', 17000, [.89, .87, .85, .77]), N('v38', 'Horizon 27', 18500, [.9, .9, .8, .8]), N('r34', 'Horizon R', 21000, [.92, .92, .88, .82], { wheels: 'gtr' }),
  N('pana', 'Turbo Saloon', 22000, [.92, .92, .74, .84]), N('bmwz', 'Bavaria Race', 24000, [.93, .93, .84, .84]), N('gtr', 'Kaiju 35', 26000, [.95, .95, .82, .86]),
  N('mantis', 'Mantis', 27000, [.96, .88, .78, .86], { old: 6 }), N('ford', 'Endurance 40', 30000, [.97, .86, .84, .86]), N('br20', 'Rosso 20', 33000, [.98, .9, .82, .88]),
  N('f599', 'Rosso 599', 35000, [.99, .9, .84, .88]), N('sports', 'Wedge One', 36000, [1, .9, .78, .9]), N('glrdo', 'Toro G', 0, [1.01, .94, .86, .92], { first: 1 }),
  N('lambo', 'Toro LP', 41000, [1.02, .94, .82, .92]), N('super', 'Toro SV', 46000, [1.05, .94, .8, .95], { wheels: 'lambo' }), N('sport3', 'Papaya One', 52000, [1.08, .97, .84, 1]),
  N('rx7s', 'Rotary Seven 93', 65000, [1.02, .97, 1, 1], { gift: 1 }),
];
CARS.forEach((c, i) => { c.i = i; });
const MAXUP = 5, UPS = [['Engine', .035], ['Tyres', .03], ['Drift kit', .03], ['Nitro', .05]];
const upCost = (car, lvl) => Math.round((400 + (CARS[car].price || 20000) * .05) * (1 + lvl * .75) / 50) * 50;
const statOf = (car, up) => CARS[car].stat.map((v, i) => v + UPS[i][1] * Math.min(MAXUP, Math.max(0, (up && up[i]) | 0)));

const un = (b, T) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new T(u.buffer); };
const white = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1); t.needsUpdate = true; return t; };
const NOTEX = white(), script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s); });
const texture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), c.width, c.height); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; ok(t); }; i.onerror = no; i.src = src; });

/* kinds: 0 paint, 1 plastic (own colour), 2 glass, 3 metal, 4 head light, 5 tail light, 6 rubber, 7 texture over paint, 8 accent stripe */
function geometry(o) {
  const P = un(o.p, Int16Array), Q = un(o.n, Int8Array), C = un(o.c, Uint8Array), K = un(o.k, Uint8Array), n = K.length, g = new THREE.BufferGeometry(), c = new Float32Array(n * 3), t = new THREE.Color();
  for (let v = 0; v < n; v++) { t.setRGB(C[v * 3] / 255, C[v * 3 + 1] / 255, C[v * 3 + 2] / 255, THREE.SRGBColorSpace); c[v * 3] = t.r; c[v * 3 + 1] = t.g; c[v * 3 + 2] = t.b; }
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P, v => v / 4096), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(Q, v => v / 127), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aK', new THREE.BufferAttribute(Float32Array.from(K), 1));
  g.setAttribute('uv', new THREE.BufferAttribute(o.u ? Float32Array.from(un(o.u, Int16Array), v => v / 8192) : new Float32Array(n * 2), 2)); g.setIndex(new THREE.BufferAttribute(un(o.i, Uint16Array), 1)); g.computeBoundingSphere(); g.userData.keep = 1; return g;
}
const legacyKind = [7, 1, 2, 1, 3, 4, 5, 1], legacyCol = [0xffffff, 0x1b1a22, 0, 0x1b1a22, 0, 0, 0, 0xf4f1e6];
function legacy(m) { // the first eight cars use their own packing
  const SC = .97, LOW = .045, P = un(m.p, Int16Array), Q = un(m.n, Int8Array), U = un(m.u, Int16Array), K = un(m.k, Uint8Array), n = K.length, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3), t = new THREE.Color();
  for (let v = 0; v < n; v++) { for (let q = 0; q < 3; q++) p[v * 3 + q] = P[v * 3 + q] / 4096 * SC - (q === 1 ? LOW : 0); t.set(legacyCol[K[v]] || 0); c[v * 3] = t.r; c[v * 3 + 1] = t.g; c[v * 3 + 2] = t.b; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(Q, v => v / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(U, v => v / 8192), 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aK', new THREE.BufferAttribute(Float32Array.from(K, v => legacyKind[v]), 1)); g.setIndex(new THREE.BufferAttribute(un(m.i, Uint16Array), 1)); g.computeBoundingSphere();
  const wp = un(m.wp, Int16Array), w = new THREE.BufferGeometry(), N2 = wp.length / 3; w.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(wp, (v, i) => v / 4096 * SC * (i % 3 ? 1.04 : 1.2)), 3)); w.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(un(m.wn, Int8Array), v => v / 127), 3)); w.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(un(m.wu, Int16Array), v => v / 8192), 2)); w.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N2 * 3).fill(1), 3)); w.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(N2).fill(9), 1)); w.setIndex(new THREE.BufferAttribute(un(m.wi, Uint16Array), 1)); w.computeBoundingSphere();
  const R = m.w[0][1] * SC * 1.04; return { g, w: [w, w], wh: m.w.map(q => [q[0] * SC + Math.sign(q[0]) * .035, R, q[2] * SC]), sym: 1, R: [R, R] };
}
const cache = [], wait = [];
function loadCar(i) {
  if (cache[i]) return Promise.resolve(cache[i]); if (wait[i]) return wait[i]; const S = CARS[i];
  return wait[i] = (async () => {
    let M, raw; if (S.old !== undefined) { if (!window.DD_MODELS || !Array.isArray(DD_MODELS)) await (loadCar.base || (loadCar.base = (async () => { const keep = window.DD_MODELS; await script('models/cars.js'); loadCar.arr = window.DD_MODELS; window.DD_MODELS = keep || {}; })())); raw = loadCar.arr[S.old]; M = legacy(raw); M.tex = await texture(raw.t); M.tex.old = 1; M.wtex = await texture(raw.wt); }
    else {
      window.DD_MODELS = window.DD_MODELS || {}; if (!DD_MODELS[S.id]) await script('models/c/' + S.id + '.js'); raw = DD_MODELS[S.id]; M = { g: geometry(raw.b) }; const wp = raw.wp; let W = raw.w, scale = [1, 1];
      if (S.wheels) { if (!DD_MODELS[S.wheels]) await script('models/c/' + S.wheels + '.js'); const D = DD_MODELS[S.wheels]; W = D.w; scale = wp.map((q, a) => q[1] / D.wp[a][1]); }
      const gs = W.map(geometry); M.w = [gs[0], gs[1] || gs[0]].map((g, a) => { const k = scale[a]; if (Math.abs(k - 1) < .01) return g; g = g.clone(); g.userData = { keep: 1 }; g.scale(k, k, k); return g; }); M.wh = [[wp[0][0], wp[0][1], wp[0][2]], [-wp[0][0], wp[0][1], wp[0][2]], [wp[1][0], wp[1][1], wp[1][2]], [-wp[1][0], wp[1][1], wp[1][2]]]; M.R = [wp[0][1], wp[1][1]]; M.tex = raw.tex ? await texture(raw.tex) : null; delete DD_MODELS[S.id];
      if (S.wheels) M.keep = 1;
    }
    M.g.userData.keep = M.w[0].userData.keep = M.w[1].userData.keep = 1; M.g.computeBoundingBox(); const b = M.g.boundingBox; S.front = b.max.z; S.back = b.min.z; S.top = b.max.y; S.L = b.max.z - b.min.z; S.W = b.max.x - b.min.x; S.wb = M.wh[0][2] - M.wh[2][2]; S.zo = (M.wh[0][2] + M.wh[2][2]) / 2; S.tw = Math.abs(M.wh[2][0]); return cache[i] = M;
  })();
}
const ensure = list => Promise.all([...new Set(list)].map(loadCar)), model = i => cache[i];

const PATTERN = { plain: 0, racing: 1, slash: 2, fade: 3, wave: 4, number: 5, hood: 6, stripe: 7 };
const VERT = ['#include <common>\nattribute float aK;varying float vK;varying vec3 vP;varying vec3 vO;varying vec2 vU;', '#include <begin_vertex>\nvK=aK;vP=position;vO=normal;vU=uv;'];
const FRAG = `#include <common>
varying float vK;varying vec3 vP;varying vec3 vO;varying vec2 vU;uniform vec3 uPaint,uAcc,uRim;uniform float uPat,uBrake,uLamp,uCut,uDirt,uOld;uniform sampler2D uTex;float kR,kM;vec3 kE;`;
const BODY = `
if(uCut>.5&&(vP.z<.92||vP.y>1.02))discard;
{int k=int(vK+.5);kR=.5;kM=0.;kE=vec3(0.);vec3 c=diffuseColor.rgb;vec3 n=normalize(vO);
vec3 paint=uPaint;float gloss=.36,met=.12;int q=int(uPat+.5);float up=step(.45,n.y),side=step(.55,abs(n.x));
if(q==1){float s=step(abs(abs(vP.x)-.24),.13)*step(.3,n.y+step(vP.y,.75)*step(.6,abs(n.z)));paint=mix(paint,uAcc,s);}
else if(q==2){paint=mix(paint,uAcc,step(vP.z+vP.y*1.5,.35));paint=mix(paint,vec3(.9),step(abs(vP.z+vP.y*1.5-.4),.05));}
else if(q==3){paint=mix(uAcc,paint,smoothstep(-1.5,1.1,vP.z));}
else if(q==4){paint=mix(paint,uAcc,step(vP.y,.52+.09*sin(vP.z*3.6)));}
else if(q==5){paint=mix(paint,uAcc,step(.86,vP.y));}
else if(q==6){float h=up*step(.55,vP.z);paint=mix(paint,vec3(.018),h);gloss=mix(gloss,.42,h);}
else if(q==7){paint=mix(paint,uAcc,side*step(abs(vP.y-.44),.035));}
if(k==0){c=paint;kR=gloss;kM=met;}
else if(k==1){kR=.62;c=min(c,vec3(.75))+.008;}
else if(k==2){c=vec3(.05,.06,.085);kR=.12;kM=.6;}
else if(k==3){c=vec3(.78,.79,.82)*uRim;kR=.24;kM=.92;}
else if(k==4){c=max(c,vec3(.75));kR=.12;kE=vec3(1.,.95,.84)*(.35+uLamp*2.6);}
else if(k==5){c=vec3(.55,.012,.02);kR=.18;kE=vec3(1.,.03,.03)*(.12+uLamp*.5+uBrake*3.2);}
else if(k==6){c=vec3(.022,.022,.025);kR=.88;}
else if(k==7){vec4 t=texture2D(uTex,vU);float a=uOld>.5?t.a:smoothstep(.22,.75,t.a);c=mix(paint*(uOld>.5?1.:mix(1.,dot(t.rgb,vec3(.33))*1.5,step(.1,t.a)*step(t.a,.5))),t.rgb,a);kR=mix(gloss,.3,a);kM=mix(met,.05,a);}
else if(k==8){c=uAcc;kR=.26;kM=.35;}
else if(k==9){vec4 t=texture2D(uTex,vU);float r=step(vU.x,.5);c=t.rgb*mix(vec3(.45),uRim*1.15,r);kR=mix(.85,.3,r);kM=.55*r;}
float d=uDirt*smoothstep(.75,.12,vP.y);if(k!=9&&k!=6){c=mix(c,vec3(.23,.19,.15),d*.55);kR=mix(kR,.85,d);}
diffuseColor.rgb=c;}`;
function material(look, tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: o.env || .75 }), u = m.userData.u = { uPaint: { value: new THREE.Color(look.paint) }, uAcc: { value: new THREE.Color(look.accent) }, uRim: { value: new THREE.Color(o.wheel ? look.rim : 0xffffff) }, uPat: { value: PATTERN[look.pattern] || 0 }, uBrake: { value: 0 }, uLamp: { value: DD.lamp || 0 }, uCut: { value: 0 }, uDirt: { value: 0 }, uTex: { value: tex || NOTEX }, uOld: { value: tex && tex.old ? 1 : 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', VERT[0]).replace('#include <begin_vertex>', VERT[1]); s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG).replace('#include <color_fragment>', '#include <color_fragment>' + BODY).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=kR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=kM;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=kE;'); };
  m.customProgramCacheKey = () => 'ddcar'; return m;
}
Object.assign(DD, { CARS, UPS, MAXUP, upCost, statOf, ensure, model, carMaterial: material, unpack: un, carIndex: id => CARS.findIndex(c => c.id === id) });
})();
