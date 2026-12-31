// One shape for every connection: each player keeps publishing one small state object, everyone else reads it.
// Inside Claude it uses the page's live room. On your own website it uses PeerJS (WebRTC, no server to run).
const Q = new URLSearchParams(location.search);
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 5 }, () => CODE[Math.random() * CODE.length | 0]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const later = ms => new Promise(r => setTimeout(r, ms));
const withTime = (p, ms) => Promise.race([p, later(ms).then(() => null)]);

export const Net = {
  kind: null, me: 'me', on: false, onState() { }, onLeave() { }, onDown() { }, code: null,
  async init() {
    if (this.kind) return this.kind;
    if (Q.get('net') === 'bc') { this.kind = 'bc'; return this.kind; }
    if (window.claude && window.claude.use) { const r = await withTime(window.claude.use('room').catch(() => null), 20000); if (r) { this.room = r; this.kind = 'claude'; return this.kind; } return null; }
    if (!window.RTCPeerConnection) return null;
    if (!window.Peer) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/games/lib/peerjs-1.5.5/peerjs.min.js'; s.onload = ok; s.onerror = () => no(new Error('offline')); document.head.append(s); }).catch(() => null);
    return this.kind = window.Peer ? 'peer' : null;
  },
  async create(code, pub) {
    if (!await this.init()) throw new Error('offline'); this.host = true;
    if (this.kind === 'peer') { const names = pub ? [1, 2, 3, 4, 5, 6].map(i => 'OPEN' + i) : [code]; for (const n of names) if (await this.openPeer(PRE + n)) { this.code = n; this.on = true; this.hostPeer(); return n; } throw new Error(pub ? 'full' : 'offline'); }
    await this.enter(code); return code;
  },
  async join(code) {
    if (!await this.init()) throw new Error('offline'); this.host = false;
    if (this.kind === 'peer') { if (!await this.openPeer()) throw new Error('offline'); const c = this.peer.connect(PRE + code, { reliable: false, serialization: 'json' }); const ok = await new Promise(r => { c.on('open', () => r(true)); this.peer.on('error', () => r(false)); setTimeout(() => r(false), 9000); }); if (!ok) { this.leave(); throw new Error('noroom'); } this.link = c; this.code = code; this.on = true; c.on('data', d => { if (d.gone) this.onLeave(d.gone); else if (d.f && d.f !== this.me) this.onState(d.f, d.s); }); c.on('close', () => { if (this.on) this.onDown(); }); return; }
    await this.enter(code);
  },
  async enter(code) {
    this.code = code; const nm = 'rdc-' + code.toLowerCase();
    if (this.kind === 'claude') { const n = this.named = await withTime(this.room.join(nm), 12000); if (!n) throw new Error('offline'); this.me = null; this.on = true; const seen = new Map(); n.onPeers(ch => { for (const p of ch.peers) { if (p.sameTab) { this.me = p.peer; continue; } const s = p.presence && p.presence.s; if (s && seen.get(p.peer) !== s) { seen.set(p.peer, s); this.onState(p.peer, s); } } for (const p of ch.left) { seen.delete(p.peer); this.onLeave(p.peer); } }, () => { if (this.on) this.onDown(); }); for (let i = 0; i < 40 && !this.me; i++) await later(100); this.me = this.me || 'p' + Math.random().toString(36).slice(2, 8); return; }
    const id = this.me = 'b' + Math.random().toString(36).slice(2, 8), c = this.bc = new BroadcastChannel(nm); this.on = true; const seen = this.seen = new Map(); c.onmessage = e => { const m = e.data; if (m.gone) { seen.delete(m.gone); this.onLeave(m.gone); return; } seen.set(m.f, Date.now()); this.onState(m.f, m.s); }; this.bcT = setInterval(() => { for (const [k, t] of seen) if (Date.now() - t > 6000) { seen.delete(k); this.onLeave(k); } }, 1000); addEventListener('pagehide', () => c.postMessage({ gone: id }));
  },
  openPeer(id) { return new Promise(ok => { const h = Q.get('peer'), o = h ? { host: h.split(':')[0], port: +h.split(':')[1], path: '/', secure: false } : {}; const p = id ? new window.Peer(id, o) : new window.Peer(o); let done = false; p.on('open', i => { done = true; this.me = i; this.peer = p; ok(true); }); p.on('error', () => { if (!done) { done = true; p.destroy(); ok(false); } }); setTimeout(() => { if (!done) { done = true; p.destroy(); ok(false); } }, 9000); }); },
  hostPeer() { this.conns = new Map(); this.peer.on('connection', c => { if (c.metadata && c.metadata.probe) { c.on('open', () => { c.send({ info: this.pub || null }); setTimeout(() => c.close(), 800); }); return; } c.on('open', () => this.conns.set(c.peer, c)); c.on('data', d => { if (!d || !d.s) return; this.onState(c.peer, d.s); for (const [k, o] of this.conns) if (k !== c.peer && o.open) o.send({ f: c.peer, s: d.s }); }); c.on('close', () => { this.conns.delete(c.peer); this.onLeave(c.peer); for (const o of this.conns.values()) if (o.open) o.send({ gone: c.peer }); }); }); },
  send(s) {
    if (!this.on) return; if (this.kind === 'claude') this.named.presence({ s }).catch(() => { }); else if (this.kind === 'bc') this.bc.postMessage({ f: this.me, s }); else if (this.host) { for (const o of this.conns.values()) if (o.open) o.send({ f: this.me, s }); } else if (this.link && this.link.open) this.link.send({ s });
  },
  setPublic(info) { // advertise (or hide) a public room
    this.pub = info; if (this.kind === 'claude') this.room.presence({ pub: info }).catch(() => { }); else if (this.kind === 'bc') { try { if (info) localStorage.setItem('rdc-pub-' + info.code, JSON.stringify({ ...info, t: Date.now() })); else if (this.code) localStorage.removeItem('rdc-pub-' + this.code); } catch { } }
  },
  async list() {
    const k = await this.init(); if (!k) throw new Error('offline'); if (k === 'claude') return this.room.peers().filter(p => !p.sameTab && p.presence && p.presence.pub && p.presence.pub.code).map(p => p.presence.pub);
    if (k === 'bc') { const o = []; try { for (let i = 0; i < localStorage.length; i++) { const n = localStorage.key(i); if (n.startsWith('rdc-pub-')) { const v = JSON.parse(localStorage.getItem(n)); if (Date.now() - v.t < 9000) o.push(v); } } } catch { } return o; }
    if (!this.probe) { if (!await this.openPeer()) throw new Error('offline'); this.probe = this.peer; } const P = this.probe; return (await Promise.all([1, 2, 3, 4, 5, 6].map(i => new Promise(r => { const c = P.connect(PRE + 'OPEN' + i, { metadata: { probe: 1 }, serialization: 'json' }); c.on('data', d => { r(d.info); }); setTimeout(() => r(null), 3500); })))).filter(Boolean);
  },
  leave() { this.on = false; this.setPublicSafe(); if (this.named) { this.named.leave().catch(() => { }); this.named = null; } if (this.bc) { this.bc.postMessage({ gone: this.me }); this.bc.close(); this.bc = null; clearInterval(this.bcT); } if (this.peer) { this.peer.destroy(); this.peer = this.probe = this.link = null; } this.host = false; this.code = null; },
  setPublicSafe() { if (this.pub) try { this.setPublic(null); } catch { } }
};
const PRE = 'reddotcity1-';
