// OTHER SIGNALS: spoiler controls, canon search, type filters, copy link. No dependencies.
(function () {
  var KEY = 'signal-one-watched';
  var watched = 0;
  try { watched = parseInt(localStorage.getItem(KEY) || '0', 10) || 0; } catch (e) {}

  var gates = Array.prototype.slice.call(document.querySelectorAll('details.spoiler'));
  function applyWatched() {
    gates.forEach(function (d) {
      var clear = parseInt(d.dataset.spoiler, 10) <= watched;
      d.classList.toggle('cleared', clear);
      if (clear) d.open = true;
      else if (!d.dataset.userOpened) d.open = false;
    });
    document.querySelectorAll('.watched-select').forEach(function (s) { s.value = String(watched); });
    runSearch();
  }
  gates.forEach(function (d) {
    d.addEventListener('toggle', function () { if (d.open) d.dataset.userOpened = '1'; else delete d.dataset.userOpened; });
  });
  document.querySelectorAll('.watched-select').forEach(function (s) {
    s.addEventListener('change', function () {
      watched = parseInt(s.value, 10) || 0;
      try { localStorage.setItem(KEY, String(watched)); } catch (e) {}
      gates.forEach(function (d) { delete d.dataset.userOpened; });
      applyWatched();
    });
  });

  // Canon search: only matches text at or below the viewer's spoiler level.
  var q = document.getElementById('q');
  var results = document.getElementById('results');
  var indexEl = document.getElementById('canon-index');
  var index = indexEl ? JSON.parse(indexEl.textContent) : [];
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function runSearch() {
    if (!q) return;
    var term = q.value.trim().toLowerCase();
    var list = document.getElementById('entries');
    if (term.length < 2) { results.hidden = true; list.hidden = false; return; }
    var hits = [], held = 0;
    index.forEach(function (it) {
      var titleHit = it.spoiler <= watched && it.title.toLowerCase().indexOf(term) >= 0;
      var snip = null;
      it.text.forEach(function (t) {
        var at = t[1].toLowerCase().indexOf(term);
        if (at < 0) return;
        if (t[0] > watched) { held++; return; }
        if (!snip) snip = esc(t[1].slice(0, at)) + '<mark>' + esc(t[1].slice(at, at + term.length)) + '</mark>' + esc(t[1].slice(at + term.length));
      });
      if (titleHit || snip) hits.push('<li><a href="' + it.href + '"><strong>' + esc(it.title) + '</strong></a> <span class="muted">' + esc(it.kind) + '</span>' + (snip ? '<span class="snip">' + snip + '</span>' : '') + '</li>');
    });
    var note = held ? '<p class="muted">' + held + ' more match' + (held > 1 ? 'es are' : ' is') + ' held back as spoilers for episodes you have not marked as watched.</p>' : '';
    results.innerHTML = '<p class="kicker">' + hits.length + ' result' + (hits.length === 1 ? '' : 's') + '</p><ul>' + hits.join('') + '</ul>' + note;
    results.hidden = false; list.hidden = true;
  }
  if (q) q.addEventListener('input', runSearch);

  // Type filter chips (Clips & Extras)
  var chips = document.querySelectorAll('.chip');
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      document.querySelectorAll('.x-grid > li[data-type]').forEach(function (li) { li.hidden = !!c.dataset.type && li.dataset.type !== c.dataset.type; });
    });
  });

  // Copy link
  document.querySelectorAll('.copy-link').forEach(function (b) {
    if (!navigator.clipboard) return;
    b.hidden = false;
    var label = b.textContent;
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(location.href).then(function () { b.textContent = 'Link copied'; setTimeout(function () { b.textContent = label; }, 2000); });
    });
  });

  // Close the mobile menu after choosing a link or pressing Escape
  var menu = document.querySelector('.menu');
  if (menu) document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu.open = false; });

  // Image viewer: opens art and stills in place, with arrow keys and Escape
  var links = [].slice.call(document.querySelectorAll('a[href$=".jpg"]')).filter(function (a) { return a.querySelector('img') && !a.hasAttribute('download'); });
  if (links.length && window.HTMLDialogElement) {
    var dlg = document.createElement('dialog');
    dlg.className = 'viewer';
    dlg.setAttribute('aria-label', 'Image viewer');
    dlg.innerHTML = '<div class="viewer-inner"><div class="viewer-bar"><span class="viewer-count" aria-live="polite"></span><button type="button" class="viewer-close">Close</button></div>' +
      '<div class="viewer-stage"><button type="button" class="viewer-nav prev" aria-label="Previous image">&larr;</button><img alt=""><button type="button" class="viewer-nav next" aria-label="Next image">&rarr;</button></div>' +
      '<p class="viewer-cap"></p></div>';
    document.body.appendChild(dlg);
    var vImg = dlg.querySelector('img'), vCap = dlg.querySelector('.viewer-cap'), vCount = dlg.querySelector('.viewer-count');
    var set = [], at = 0;
    function reachable(a) { for (var d = a.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) { if (!d.open) return false; } return !a.closest('[hidden]'); }
    function show(i) {
      at = (i + set.length) % set.length;
      var a = set[at], im = a.querySelector('img'), fig = a.closest('figure, li');
      var cap = fig && fig.querySelector('figcaption, h2, h3');
      vImg.src = a.href; vImg.alt = im.alt;
      vCap.textContent = cap ? cap.textContent : im.alt;
      vCount.textContent = (at + 1) + ' / ' + set.length;
      dlg.querySelectorAll('.viewer-nav').forEach(function (b) { b.hidden = set.length < 2; });
    }
    links.forEach(function (a) {
      a.addEventListener('click', function (ev) {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
        ev.preventDefault();
        set = links.filter(reachable);
        show(set.indexOf(a));
        dlg.showModal();
      });
    });
    dlg.querySelector('.viewer-close').addEventListener('click', function () { dlg.close(); });
    dlg.querySelector('.prev').addEventListener('click', function () { show(at - 1); });
    dlg.querySelector('.next').addEventListener('click', function () { show(at + 1); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg || ev.target.classList.contains('viewer-stage')) dlg.close(); });
    dlg.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowLeft') show(at - 1); if (ev.key === 'ArrowRight') show(at + 1); });
    dlg.addEventListener('close', function () { vImg.removeAttribute('src'); if (set[at]) set[at].focus(); });
  }

  // Poster play button: keeps the thumbnail clear until the viewer chooses to play
  document.querySelectorAll('.player video').forEach(function (v) {
    var frame = document.createElement('div');
    frame.className = 'player-frame';
    v.parentNode.insertBefore(frame, v);
    frame.appendChild(v);
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'play-cover';
    b.setAttribute('aria-label', 'Play ' + (v.getAttribute('aria-label') || 'video'));
    b.innerHTML = '<span class="play-ring" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span>';
    frame.appendChild(b);
    v.controls = false;
    b.addEventListener('click', function () {
      v.controls = true;
      b.remove();
      v.focus();
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
    });
  });

  // Header: solid once the page has scrolled (home)
  var head = document.querySelector('.home .site-head');
  if (head) {
    var onScroll = function () { head.classList.toggle('scrolled', window.scrollY > 40); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Scroll reveal
  if ('IntersectionObserver' in window) {
    var targets = document.querySelectorAll('.home main > section:not(.hero), .cards > li, .canon-rows > li, .ep-list > li, .gallery li, .mk');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    targets.forEach(function (t, i) {
      t.classList.add('reveal');
      if (t.matches('li')) t.style.setProperty('--d', (Math.min(i % 6, 5) * 0.06) + 's');
      io.observe(t);
    });
  }

  // Share: the system share sheet where there is one, otherwise copy the link
  var canShare = navigator.share || (navigator.clipboard && navigator.clipboard.writeText);
  document.querySelectorAll('[data-share]').forEach(function (share) {
    if (!canShare) return;
    var label = share.textContent;
    share.hidden = false;
    share.addEventListener('click', function () {
      var c = document.querySelector('link[rel=canonical]');
      var to = share.getAttribute('data-share-url');
      var url = to ? new URL(to, location.href).href : (c ? c.href : location.href.split('#')[0]);
      var title = share.getAttribute('data-share-title') || document.title;
      if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
      navigator.clipboard.writeText(url).then(function () {
        share.textContent = 'Link copied';
        setTimeout(function () { share.textContent = label; }, 2200);
      });
    });
  });

  applyWatched();

  // Background footage on title cards: hold on the still frame for visitors who ask for less motion.
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('video.slate-bg').forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); });
  }
})();
