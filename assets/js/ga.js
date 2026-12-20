// OTHER SIGNALS: Google Analytics, loaded only on the live site. No ad features. ?nocount leaves a browser out (see count.js).
(function () {
  var ID = 'G-3Z990NSD9F', live = location.hostname === 'www.theothersignals.com' || window.OS_GA_TEST, quiet = false;
  try { quiet = !!localStorage.getItem('os-nocount'); } catch (e) {}
  if (!live || quiet || navigator.webdriver) return;
  var NAMES = { play: 'video_play', finish: 'video_finish', out: 'outbound_link', kit: 'press_download', array: 'array_start', signal: 'signal_found' };
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  gtag('js', new Date());
  gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID; document.head.appendChild(s);
  // count.js reports every play, click-out, download and Array event through this
  window.osGA = function (k, i) { if (NAMES[k]) gtag('event', NAMES[k], { label: String(i).slice(0, 80) }); };
})();
