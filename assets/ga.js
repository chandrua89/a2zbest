/* Google Analytics 4 for a2zbest.com — measurement only, no ads.
   No names, emails or form values are ever sent. */
(function () {
  var ID = 'G-VPNSQFRDX3';
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  gtag('js', new Date());
  // No advertising features until ads are approved and a consent setup exists.
  gtag('set', 'allow_google_signals', false);
  gtag('set', 'allow_ad_personalization_signals', false);
  gtag('config', ID);

  // Calculator used (which tool only — never the numbers typed in).
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('button, a');
    if (!el) return;
    var text = (el.textContent || '').trim();
    if (el.tagName === 'BUTTON' && /compare|calculate/i.test(text) && location.pathname.indexOf('/tools/') === 0) {
      gtag('event', 'calculator_run', { tool: location.pathname });
    }
    // Affiliate / shop clicks (store name only).
    if (el.tagName === 'A' && el.hostname && el.hostname !== location.hostname && /amazon\.|amzn\.|flipkart\./i.test(el.hostname)) {
      gtag('event', 'affiliate_click', { store: el.hostname.replace(/^www\./, ''), page: location.pathname });
    }
    // Clicks into the games section.
    if (el.tagName === 'A' && el.hostname === location.hostname && el.pathname.indexOf('/games/') === 0) {
      gtag('event', 'game_link_click', { game: el.pathname, from: location.pathname });
    }
  }, true);
})();
