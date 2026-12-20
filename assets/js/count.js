// OTHER SIGNALS: anonymous totals for the production. No cookies, no visitor id: each message only says "add one to this".
// Open any page with ?nocount to leave this browser out of the totals, or ?count to put it back.
(function () {
  var api = window.OS_COUNT_API || (location.hostname === 'www.theothersignals.com' ? 'https://othersignals-votes.pages.dev' : '');
  try {
    if (/[?&]nocount\b/.test(location.search)) localStorage.setItem('os-nocount', '1');
    if (/[?&]count\b/.test(location.search)) localStorage.removeItem('os-nocount');
    if (localStorage.getItem('os-nocount')) api = '';
  } catch (e) {}
  if (!api || navigator.webdriver) return;
  function add(k, i) {
    i = String(i).toLowerCase().replace(/[^a-z0-9\/._-]+/g, '-').slice(0, 80);
    if (i) try { fetch(api + '/count', { method: 'POST', body: JSON.stringify({ k: k, i: i }), keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(function () {}); } catch (e) {}
    if (i && window.osGA) window.osGA(k, i); // the same event, to Google Analytics when it is on (assets/js/ga.js)
  }
  function view() {
    add('view', document.querySelector('[data-notfound]') ? 'not-found' : location.pathname);
    // a tagged outreach link (?utm_source=instagram&utm_campaign=...) names its channel as link-<source>[-<campaign>]; it stands in for the referrer
    var q = new URLSearchParams(location.search), us = q.get('utm_source'), uc = q.get('utm_campaign');
    if (us) { add('from', 'link-' + us + (uc ? '-' + uc : '')); return; }
    try { var h = document.referrer && new URL(document.referrer).hostname.replace(/^www\./, ''); if (h && h !== 'theothersignals.com') add('from', h); } catch (e) {}
  }
  // links are preloaded before anyone clicks them; only a page that is really shown counts
  if (document.prerendering) document.addEventListener('prerenderingchange', view, { once: true }); else view();

  document.querySelectorAll('.player video').forEach(function (v) {
    var s = v.querySelector('source'), name = ((s && s.src) || v.currentSrc || '').split('?')[0].split('/').pop().replace(/\.\w+$/, ''), played, done;
    v.addEventListener('play', function () { if (!played) { played = 1; add('play', name); } });
    v.addEventListener('timeupdate', function () { if (!done && v.duration && v.currentTime / v.duration > 0.9) { done = 1; add('finish', name); } });
  });

  var OUT = { 'play.theothersignals.com': 'game', 'patreon.com': 'patreon', 'ko-fi.com': 'ko-fi', 'instagram.com': 'instagram', 'facebook.com': 'facebook', 'soundcloud.com': 'soundcloud' };
  function click(ev) {
    if (ev.type === 'auxclick' && ev.button !== 1) return;
    var a = ev.target.closest && ev.target.closest('a[href]');
    if (!a || !/^http/.test(a.protocol)) return;
    if (a.hasAttribute('download')) add('kit', a.pathname.split('/').pop());
    else if (a.hostname !== location.hostname) { var h = a.hostname.replace(/^www\./, ''); add('out', OUT[h] || h); }
  }
  document.addEventListener('click', click, true);
  document.addEventListener('auxclick', click, true);

  document.addEventListener('os-count', function (ev) { add(ev.detail[0], ev.detail[1]); }); // the Array reports through this
})();
