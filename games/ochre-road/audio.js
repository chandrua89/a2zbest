// All sound is synthesised here: engine, tyres, weather, clicks and three radio stations.
export const STATIONS = [{ n: 'OFF', f: '' }, { n: 'DUST FM', f: '88.1' }, { n: 'NEON MILE', f: '96.6' }, { n: 'SLOW LANE', f: '101.5' }];
export class Sound {
  constructor() { this.on = true; this.st = 0; }
  start() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }; this.master = g(.8, c.destination); this.music = g(.5, this.master);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = nb;
    const noise = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const n = g(0, this.master); s.connect(b).connect(n); s.start(); return { f: b.frequency, g: n.gain }; };
    this.wind = noise('bandpass', 420, .5); this.roll = noise('lowpass', 240, .4); this.rain = noise('highpass', 2600, .3); this.skid = noise('bandpass', 1500, 5); this.fire = noise('bandpass', 700, 1);
    this.eg = g(0, this.master); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.connect(this.eg); this.elp = lp; this.os = [['sawtooth', 1, .4], ['square', .5, .3], ['triangle', 2, .22]].map(([t, m, v]) => { const o = c.createOscillator(); o.type = t; o.connect(g(v, lp)); o.start(); return { o, m }; });
    this.hg = g(0, this.master); for (const f of [392, 494]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 1500; o.connect(b).connect(this.hg); o.start(); } this.next = c.currentTime; this.beat = 0;
  }
  set(k, v, t = .08) { if (this.c) k.setTargetAtTime(v, this.c.currentTime, t); }
  mute(m) { this.on = !m; if (this.c) this.set(this.master.gain, m ? 0 : .8); }
  horn(on) { if (this.c) this.set(this.hg.gain, on ? .13 : 0, .015); }
  hit(f, dur, vol, type = 'lowpass') { const c = this.c; if (!c) return; const s = c.createBufferSource(); s.buffer = this.nb; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; const g = c.createGain(), t = c.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + dur); }
  tone(f, dur, vol, type = 'sine', t = 0, to = this.master) { const c = this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(), a = c.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + .006); g.gain.exponentialRampToValueAtTime(.0008, a + dur); o.connect(g).connect(to); o.start(a); o.stop(a + dur + .05); }
  click() { this.hit(3200, .03, .25, 'highpass'); } thunk() { this.hit(190, .22, .9); this.hit(900, .06, .3); } crash(v) { this.hit(700, .35, Math.min(1, v * .09)); this.hit(2600, .18, Math.min(.5, v * .04), 'bandpass'); }
  laugh() { for (let i = 0; i < 9; i++) this.tone(300 + Math.random() * 160 - i * 9, .11, .07, 'triangle', i * .13); }
  clap() { this.hit(1700, .09, .5, 'bandpass'); } ding() { this.tone(880, .25, .14, 'sine'); this.tone(1320, .3, .09, 'sine', .07); } bad() { this.tone(196, .3, .14, 'sawtooth'); } beep(hi) { this.tone(hi ? 1040 : 520, hi ? .7 : .2, .2, 'square'); } shutter() { this.hit(4200, .04, .5, 'highpass'); this.hit(1800, .06, .4, 'bandpass'); }
  stamp() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .5, .16, 'triangle', i * .09)); }
  update(s) {
    if (!this.c || this.c.state !== 'running') return; const f = 24 + s.rpm * 92; for (const { o, m } of this.os) this.set(o.frequency, f * m * 2, .04); this.set(this.elp.frequency, 260 + s.rpm * 900 + s.load * 700); this.set(this.eg.gain, s.engine ? (.05 + s.load * .07 + s.rpm * .03) * (s.inside ? .75 : 1) : 0);
    const v = Math.abs(s.speed); this.set(this.wind.g, Math.min(.16, v * v * .00012)); this.set(this.wind.f, 300 + v * 14); this.set(this.roll.g, Math.min(s.rough ? .32 : .12, v * (s.rough ? .02 : .006))); this.set(this.roll.f, s.rough ? 330 : 210); this.set(this.rain.g, s.rain * (s.inside ? .05 : .09)); this.set(this.skid.g, s.skid * .16, .03); this.set(this.fire.g, s.fire * .12);
    this.set(this.music.gain, s.incar ? .5 : .1); this.sched();
  }
  sched() { // step sequencer, a few notes ahead
    const c = this.c, st = this.st; if (!st) { this.next = c.currentTime; return; } const T = [0, .19, .135, .24][st];
    while (this.next < c.currentTime + .12) {
      const t = this.next - c.currentTime, b = this.beat++, bar = Math.floor(b / 16), k = b % 16, n = (m, d, v, ty) => this.tone(440 * 2 ** ((m - 69) / 12), d, v, ty, Math.max(0, t), this.music);
      const drum = (fr, d, v, ty) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), a = c.currentTime + Math.max(0, t); s.buffer = this.nb; f.type = ty; f.frequency.value = fr; g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(.001, a + d); s.connect(f).connect(g).connect(this.music); s.start(a, Math.random()); s.stop(a + d); };
      if (st === 1) { const r = [40, 40, 45, 40, 43, 45, 40, 47][bar % 8], pent = [0, 3, 5, 7, 10, 12]; if (k % 8 === 0) n(r, 1.1, .3, 'triangle'); if (k % 8 === 5) n(r + 7, .6, .16, 'triangle'); if ([0, 3, 6, 8, 11, 14].includes(k) && Math.random() < .75) { const m = r + 24 + pent[Math.random() * 6 | 0]; n(m, 1.3, .14, 'sawtooth'); n(m * 1 + .06, 1.1, .08, 'triangle'); } if (k === 4 || k === 12) drum(1800, .09, .1, 'bandpass'); }
      if (st === 2) { const r = [45, 41, 36, 43][(bar >> 1) % 4], ch = [0, 7, 12, 15, 19, 24]; if (k % 2 === 0) n(r - 12 + (k % 4 === 2 ? 12 : 0), .16, .24, 'sawtooth'); n(r + 12 + ch[(b * 5) % 6], .2, .075, 'square'); if (k === 0) [12, 16 - (r === 45 ? 1 : 0), 19].forEach(i => n(r + i, 2.2, .06, 'sawtooth')); if (k % 8 === 0) { n(28, .22, .6, 'sine'); } if (k % 8 === 4) drum(1500, .16, .28, 'highpass'); if (k % 2) drum(7000, .04, .09, 'highpass'); }
      if (st === 3) { const r = [50, 55, 48, 53][bar % 4], q = [[0, 3, 7, 10, 14], [0, 4, 7, 10, 14], [0, 4, 7, 11, 14], [0, 4, 7, 11, 16]][bar % 4]; if (k === 0 || k === 10) q.forEach((i, j) => n(r + i, 2.4, .085, 'sine')); if (k === 0 || k === 7) n(r - 12, .9, .3, 'triangle'); if ([4, 9, 13].includes(k) && Math.random() < .5) n(r + 12 + q[Math.random() * 5 | 0], 1.2, .09, 'triangle'); if (k === 0 || k === 10) n(33, .2, .5, 'sine'); if (k === 4 || k === 12) drum(1200, .12, .18, 'bandpass'); if (k % 2 === 0) drum(6000, .03, .05, 'highpass'); }
      this.next += T * (st === 3 && b % 2 ? .88 : st === 3 ? 1.12 : 1);
    }
  }
}
