/* Shared by every game on a2zbest.com/games/.
   1) Adds an "All games" link to the game's own start menu.
   2) Counts plays. No names, emails or IP addresses: only a random number per browser.
   Use: <script src="/games/play.js" data-game="ochre-road" data-menu="#start" data-start="#play" defer></script> */
(function () {
  var el = document.currentScript, d = el.dataset, game = d.game, live = location.hostname === 'a2zbest.com';
  var API = 'https://isifajsinifvazeqworw.supabase.co/rest/v1/rpc/game_ping';
  var KEY = 'sb_publishable_pgkUW6wFu7zpKr1XV6pZgA_uIzaL3BP'; // public key, safe in the browser

  function menu() {
    var m = d.menu && document.querySelector(d.menu);
    if (!m) return;
    var a = document.createElement('a');
    a.href = '/games/'; a.textContent = 'All games';
    a.style.cssText = 'display:inline-block;align-self:flex-start;padding:12px 4px;margin-top:6px;color:inherit;font:inherit;font-weight:700;text-decoration:underline;text-underline-offset:4px';
    m.appendChild(a);
  }

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    var h = Array.from(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function player() {
    try { var p = localStorage.getItem('a2z_player'); if (!p) { p = uuid(); localStorage.setItem('a2z_player', p); } return p; } catch (e) { return uuid(); }
  }
  function source() {
    var s = new URLSearchParams(location.search).get('utm_source') || '';
    if (!s && document.referrer) { try { var h = new URL(document.referrer).hostname; if (h !== location.hostname) s = h.replace(/^(www|l|m|lm)\./, '').replace(/\.com$/, ''); } catch (e) {} }
    s = s.toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40);
    return s || 'direct';
  }

  var id, who, secs = 0, last = 0;
  function ping() {
    if (!live) return;
    fetch(API, { method: 'POST', keepalive: true, headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_id: id, p_game: game, p_player: who, p_device: matchMedia('(pointer:coarse)').matches ? 'phone' : 'computer', p_source: source(), p_seconds: secs })
    }).catch(function () {});
  }
  function begin() {
    if (id) return;
    id = uuid(); who = player();
    if (window.gtag && live) window.gtag('event', 'game_start', { game: game });
    ping();
    setInterval(function () { if (!document.hidden) { secs += 5; if (secs - last >= 60) { last = secs; ping(); } } }, 5000);
    document.addEventListener('visibilitychange', function () { if (document.hidden && secs > last) { last = secs; ping(); } });
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest(d.start || 'button')) begin();
  }, true);

  menu();
})();
