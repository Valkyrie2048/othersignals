// OTHER SIGNALS roadmap: send a signal (one vote per item, toggled), live signal board, keep-me-posted.
// Rank and share are real. Raw counts appear only once the threshold is reached. No dependencies.
(function () {
  var root = document.querySelector('.rm');
  if (!root) return;
  var api = root.dataset.api.replace(/\/$/, '');
  var threshold = parseInt(root.dataset.threshold, 10) || 100;
  var buttons = Array.prototype.slice.call(root.querySelectorAll('[data-vote]'));
  var ids = buttons.map(function (b) { return b.dataset.vote; });
  var totalEl = root.querySelector('[data-total]');
  var rankList = root.querySelector('[data-rank]');
  var mine = {}, busy = false;

  // One anonymous id per browser. It is the only thing the board knows about you.
  var KEY = 'os-voter', voter = '';
  try { voter = localStorage.getItem(KEY) || ''; } catch (e) {}
  if (!/^[a-z0-9-]{8,64}$/.test(voter)) {
    voter = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    try { localStorage.setItem(KEY, voter); } catch (e) {}
  }

  function pct(n, total) { return total ? Math.round(100 * n / total) : 0; }

  function render(t) {
    var items = t.items || {}, total = t.total || 0;
    mine = {};
    (t.mine || []).forEach(function (id) { mine[id] = true; });
    // Dense ranking: equal shares share a rank. Zero signals ranks last and shows no number.
    var sorted = ids.slice().sort(function (a, b) { return (items[b] || 0) - (items[a] || 0); });
    var rank = {}, pos = 0, last = -1;
    sorted.forEach(function (id) {
      var n = items[id] || 0;
      if (n !== last) { pos++; last = n; }
      rank[id] = n ? pos : 0;
    });
    ids.forEach(function (id) {
      var n = items[id] || 0, p = pct(n, total);
      var nodes = root.querySelectorAll('[data-item="' + id + '"], [data-rank-item="' + id + '"]');
      Array.prototype.forEach.call(nodes, function (el) {
        var posEl = el.querySelector('[data-pos]'), pctEl = el.querySelector('[data-pct]'), bar = el.querySelector('.rm-share i');
        if (posEl) posEl.textContent = rank[id] ? '#' + rank[id] : '–';
        if (pctEl) pctEl.textContent = total ? p + '%' : '–';
        if (bar) bar.style.width = p + '%';
        el.classList.toggle('rm-top', rank[id] === 1 && n > 0);
        el.classList.toggle('rm-mine', !!mine[id]);
      });
    });
    buttons.forEach(function (b) {
      var on = !!mine[b.dataset.vote];
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.querySelector('.rm-label').textContent = on ? 'Signal sent' : 'Send a signal';
      b.disabled = false;
    });
    if (rankList) sorted.forEach(function (id) {
      var li = rankList.querySelector('[data-rank-item="' + id + '"]');
      if (li) rankList.appendChild(li);
    });
    if (totalEl) {
      if (!total) totalEl.textContent = 'No signals yet. Yours would be the first.';
      else if (total < threshold) totalEl.textContent = 'Ranked by share of all signals received. Counts appear once ' + threshold + ' are in.';
      else totalEl.textContent = total.toLocaleString() + ' signals from ' + (t.voters || 0).toLocaleString() + ' visitors, ranked by share.';
    }
    root.classList.add('rm-live');
  }

  function offline(msg) {
    if (totalEl) totalEl.textContent = msg || 'The board is out of reach right now. Try again in a moment.';
    buttons.forEach(function (b) { b.disabled = true; });
  }

  function call(path, body) {
    return fetch(api + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw j; return j; }); });
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      var id = b.dataset.vote, on = !mine[id];
      b.disabled = true;
      call('/vote', { voter: voter, item: id, on: on }).then(render).catch(function (err) {
        b.disabled = false;
        if (err && err.error === 'too many') { if (totalEl) totalEl.textContent = 'That is enough new signals from this address for today.'; }
        else offline();
      }).then(function () { busy = false; });
    });
  });

  var form = root.querySelector('[data-notify]');
  if (form) form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var input = form.querySelector('input[type=email]');
    if (!input.checkValidity()) { input.reportValidity(); return; }
    var btn = form.querySelector('button');
    btn.disabled = true;
    call('/notify', { voter: voter, email: input.value }).then(function () {
      form.hidden = true;
      var done = root.querySelector('[data-done]');
      if (done) done.hidden = false;
    }).catch(function () { btn.disabled = false; btn.textContent = 'Try again'; });
  });

  call('/tally?voter=' + encodeURIComponent(voter)).then(render).catch(function () { offline(); });
})();
