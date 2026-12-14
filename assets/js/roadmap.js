// OTHER SIGNALS roadmap: the voting board. One vote per project, toggled; the rows re-order by share as the tally comes in.
// Rank and share are real. Raw counts appear only once the threshold is reached. No dependencies.
(function () {
  var root = document.querySelector('.rm');
  if (!root) return;
  var api = root.dataset.api.replace(/\/$/, '');
  var threshold = parseInt(root.dataset.threshold, 10) || 100;
  var buttons = Array.prototype.slice.call(root.querySelectorAll('[data-vote]'));
  var ids = buttons.map(function (b) { return b.dataset.vote; });
  var totalEl = root.querySelector('[data-total]');
  var list = root.querySelector('[data-rank]');
  var mineCount = root.querySelector('[data-mine-count]');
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
    // Share is taken over the projects on this page; votes for anything retired from it do not count.
    var items = t.items || {}, total = ids.reduce(function (s, id) { return s + (items[id] || 0); }, 0);
    root.classList.toggle('rm-quiet', !total);
    mine = {};
    (t.mine || []).forEach(function (id) { mine[id] = true; });
    // Dense ranking: equal shares share a rank. Zero votes ranks last and shows no number.
    var sorted = ids.slice().sort(function (a, b) { return (items[b] || 0) - (items[a] || 0); });
    var rank = {}, pos = 0, last = -1;
    sorted.forEach(function (id) {
      var n = items[id] || 0;
      if (n !== last) { pos++; last = n; }
      rank[id] = n ? pos : 0;
    });
    ids.forEach(function (id) {
      var n = items[id] || 0, p = pct(n, total);
      var el = root.querySelector('[data-item="' + id + '"]');
      if (!el) return;
      var posEl = el.querySelector('[data-pos]'), pctEl = el.querySelector('[data-pct]'), bar = el.querySelector('.rm-share i');
      if (posEl) posEl.textContent = rank[id] ? '#' + rank[id] : '–';
      if (pctEl) pctEl.textContent = total ? p + '%' : '–';
      if (bar) bar.style.width = p + '%';
      el.classList.toggle('rm-mine', !!mine[id]);
      el.classList.toggle('rm-ranked', rank[id] > 0);
      el.classList.toggle('rm-r1', rank[id] === 1);
      el.classList.toggle('rm-r2', rank[id] === 2);
      el.classList.toggle('rm-r3', rank[id] === 3);
    });
    buttons.forEach(function (b) {
      var on = !!mine[b.dataset.vote];
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.querySelector('.rm-label').textContent = on ? (b.dataset.on || 'Voted') : (b.dataset.off || 'Vote');
      b.title = on ? 'Click again to take your vote back' : '';
      b.disabled = false;
    });
    if (mineCount) {
      var k = ids.filter(function (id) { return mine[id]; }).length; // votes for projects no longer on the board do not count
      mineCount.hidden = !k;
      mineCount.textContent = k ? 'You have voted for ' + k + ' of ' + ids.length + ' projects. Your picks are marked.' : '';
    }
    // The leaders rise to the top; ties and the unvoted keep the Survey's order.
    if (list) sorted.forEach(function (id) {
      var li = list.querySelector('[data-item="' + id + '"]');
      if (li) list.appendChild(li);
    });
    if (totalEl) {
      if (!total) totalEl.textContent = 'No votes on the board yet. The first vote sets the order.';
      else if (total < threshold) totalEl.textContent = 'Live. Ranked by share of all votes; vote counts show once ' + threshold + ' are in.';
      else totalEl.textContent = 'Live. ' + total.toLocaleString() + ' votes from ' + (t.voters || 0).toLocaleString() + ' visitors, ranked by share.';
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
        if (err && err.error === 'too many') { if (totalEl) totalEl.textContent = 'That is enough new votes from this address for today.'; }
        else offline();
      }).then(function () { busy = false; });
    });
  });

  // The confirmation card: the same letter the email carries, shown in place. A modal on wide screens, a sheet from the bottom on phones.
  var sheet = root.querySelector('[data-sheet]');
  function openSheet() {
    if (!sheet || !sheet.showModal) return;
    var picks = [].slice.call(root.querySelectorAll('.rm-item.rm-mine h3')).map(function (h) { return h.textContent.trim(); });
    var text = sheet.querySelector('[data-sheet-text]'), list = sheet.querySelector('[data-sheet-picks]');
    text.textContent = picks.length ? text.getAttribute('data-full') : text.getAttribute('data-empty');
    list.innerHTML = '';
    picks.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; list.appendChild(li); });
    list.hidden = !picks.length;
    sheet.showModal();
  }
  if (sheet) {
    sheet.querySelectorAll('[data-sheet-close]').forEach(function (b) { b.addEventListener('click', function () { sheet.close(); }); });
    sheet.addEventListener('click', function (ev) { if (ev.target === sheet) sheet.close(); });
    sheet.addEventListener('close', function () { var done = root.querySelector('[data-done]'); if (done) { done.setAttribute('tabindex', '-1'); done.focus(); } });
  }

  var form = root.querySelector('[data-notify]');
  if (form) form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var input = form.querySelector('input[type=email]');
    if (!input.checkValidity()) { input.reportValidity(); return; }
    var btn = form.querySelector('button');
    btn.disabled = true;
    var titles = {};
    buttons.forEach(function (b) { var row = b.closest('[data-item]'); var h = row && row.querySelector('h3'); var id = b.getAttribute('data-vote'); if (id && h) titles[id] = h.textContent.trim(); });
    call('/notify', { voter: voter, email: input.value, titles: titles }).then(function () {
      form.hidden = true;
      var done = root.querySelector('[data-done]');
      if (done) done.hidden = false;
      openSheet();
    }).catch(function () { btn.disabled = false; btn.textContent = 'Try again'; });
  });

  call('/tally?voter=' + encodeURIComponent(voter)).then(render).catch(function () { offline(); });
})();
