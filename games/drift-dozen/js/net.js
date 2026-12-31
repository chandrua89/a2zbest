// Online play. Every player shares a small live state with the others in the same room code.
// The first player in is the host: host picks the track, starts the race and drives the computer cars.
// Two ways to connect: the claude.ai room (when opened there) or a Supabase Realtime project (own website / app, see js/online-config.js).
(() => {
let api = null;
// ---- own website: same room interface on top of Supabase Realtime broadcast ----
class WebRoom {
  constructor(o, name) { this.o = o; this.name = 'realtime:' + name; this.id = 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); this.me = {}; this.P = new Map(); this.fn = null; this.patch = {}; this.ref = 1; }
  open() { return new Promise((ok, no) => { const u = (this.o.ws || this.o.url.replace(/^http/, 'ws') + '/realtime/v1/websocket') + '?apikey=' + encodeURIComponent(this.o.key) + '&vsn=1.0.0', w = this.w = new WebSocket(u), t = setTimeout(() => { no(new Error('timeout')); w.close(); }, 9000); w.onopen = () => this.raw('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } }, true); w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.event === 'phx_reply' && !this.up && m.topic === this.name) { clearTimeout(t); if (m.payload && m.payload.status === 'ok') { this.up = 1; this.start(); ok(this); } else { no(new Error('refused')); w.close(); } } else if (m.event === 'broadcast' && m.payload && m.payload.event === 's') this.hear(m.payload.payload); }; w.onerror = () => { clearTimeout(t); no(new Error('offline')); }; w.onclose = () => { if (this.up && !this.done) this.err && this.err(); }; }); }
  raw(event, payload, join) { if (this.w.readyState === 1) this.w.send(JSON.stringify({ topic: this.name, event, payload, ref: String(this.ref++), join_ref: '1' })); }
  say(o) { this.raw('broadcast', { type: 'broadcast', event: 's', payload: Object.assign({ i: this.id }, o) }); }
  start() { this.say({ hi: 1 }); let n = 0; this.t1 = setInterval(() => { n++; if (n % 18 === 0) { this.say({ f: this.me }); this.patch = {}; } else if (Object.keys(this.patch).length) { this.say({ s: this.patch }); this.patch = {}; } }, 110); this.t2 = setInterval(() => this.w.readyState === 1 && this.w.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(this.ref++) })), 25000); this.t3 = setInterval(() => { const left = []; for (const [k, p] of this.P) if (performance.now() - p.t > 15000) { this.P.delete(k); left.push({ peer: k }); } if (left.length) this.tell(left); }, 1000); }
  hear(m) { if (!m || typeof m.i !== 'string' || m.i === this.id) return; if (m.bye) { if (this.P.delete(m.i)) this.tell([{ peer: m.i }]); return; } if (!this.P.has(m.i) && this.P.size > 40) return; const p = this.P.get(m.i) || { s: {} }; p.t = performance.now(); const o = m.f || m.s; if (o && typeof o === 'object') p.s = m.f ? o : Object.assign({}, p.s, o); this.P.set(m.i, p); if (m.hi) this.say({ f: this.me }); this.tell([]); }
  tell(left) { this.fn && this.fn({ left, joined: [], updated: [], peers: [{ peer: this.id, kind: 'viewer', sameTab: true, presence: this.me }, ...[...this.P].map(([k, p]) => ({ peer: k, kind: 'viewer', presence: p.s }))] }); }
  presence(o) { this.me = Object.assign({}, this.me, o); Object.assign(this.patch, o); this.tell([]); }
  onPeers(fn, err) { this.fn = fn; this.err = err; this.tell([]); return () => { this.fn = null; }; }
  leave() { this.done = 1; this.say({ bye: 1 }); for (const t of [this.t1, this.t2, this.t3]) clearInterval(t); setTimeout(() => this.w.close(), 60); }
}
const Net = {
  room: null, code: '', me: null, open: false, peers: [], state: {}, onChange: null,
  async ready() { if (api) return api; const c = window.DD_ONLINE; if (c && c.url && c.key) return api = { join: name => new WebRoom(c, name).open() }; const w = window.claude; if (!w || !w.use) return null; try { api = await Promise.race([w.use('room'), new Promise(r => setTimeout(() => r(null), 9000))]); } catch (e) { api = null; } return api; },
  async join(code, open) {
    const a = await Net.ready(); if (!a) throw new Error('offline'); await Net.leave(); const r = await a.join('dd4-' + code.toLowerCase()); Net.room = r; Net.code = code; Net.open = open; Net.t = Date.now(); Net.state = {}; Net.lost = false;
    Net.un = r.onPeers(c => { Net.peers = c.peers.filter(p => p.kind === 'viewer'); Net.me = Net.peers.find(p => p.sameTab) || Net.me; Net.onChange && Net.onChange(c); }, () => { Net.lost = true; Net.onChange && Net.onChange({ left: [], joined: [], updated: [], peers: [] }); }); return r;
  },
  set(o) { if (!Net.room) return; try { const p = Net.room.presence(o); p && p.catch && p.catch(() => {}); } catch (e) { } },
  // players sorted by when they arrived; index 0 is the host
  list() { return Net.peers.filter(p => p.presence && typeof p.presence.j === 'number').sort((a, b) => a.presence.j - b.presence.j || (a.peer < b.peer ? -1 : 1)).slice(0, 12); },
  host() { return Net.list()[0]; }, isHost() { const h = Net.host(); return !!h && !!Net.me && h.peer === Net.me.peer; },
  async leave() { const r = Net.room; Net.room = null; Net.peers = []; Net.me = null; if (Net.un) { try { Net.un(); } catch (e) { } Net.un = null; } if (r) try { await r.leave(); } catch (e) { } },
};
DD.net = Net;
})();
