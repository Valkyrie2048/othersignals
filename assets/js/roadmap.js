// OTHER SIGNALS roadmap: vote for a project (one vote per item, toggled), the board, keep-me-posted.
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
  var lead = root.querySelector('[data-lead]');
  var leadImg = lead && lead.querySelector('img');
  var leadDefault = leadImg && { src: leadImg.src, srcset: leadImg.srcset, alt: leadImg.alt };
  var leadTitle = root.querySelector('[data-lead-title]'), leadPct = root.querySelector('[data-lead-pct]');
  var leadSub = root.querySelector('[data-lead-sub]'), leadLink = root.querySelector('[data-lead-link]');
  var emptyLead = leadTitle ? leadTitle.textContent : '';
  var mineCount = root.querySelector('[data-mine-count]');
  var mine = {}, busy = false, leadId = null;

  // One anonymous id per browser. It is the only thing the board knows about you.
  var KEY = 'os-voter', voter = '';
  try { voter = localStorage.getItem(KEY) || ''; } catch (e) {}
  if (!/^[a-z0-9-]{8,64}$/.test(voter)) {
    voter = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    try { localStorage.setItem(KEY, voter); } catch (e) {}
  }

  function pct(n, total) { return total ? Math.round(100 * n / total) : 0; }

  function setLead(id, p, total) {
    if (!lead) return;
    var card = id && document.getElementById('rm-' + id);
    var title = card && card.querySelector('h3');
    leadTitle.textContent = title ? title.textContent : emptyLead;
    leadPct.textContent = id ? p + '%' : '–';
    leadSub.textContent = id ? 'of the vote' : '';
    if (leadPct.parentNode) leadPct.parentNode.hidden = !id;
    if (leadLink) { leadLink.hidden = !id; if (id) leadLink.href = '#rm-' + id; }
    if (id === leadId || !leadImg) return;
    leadId = id;
    var pic = card && card.querySelector('.rm-pic');
    var next = pic ? { src: pic.currentSrc || pic.src, srcset: pic.srcset, alt: pic.alt } : leadDefault;
    leadImg.style.opacity = '0';
    setTimeout(function () {
      leadImg.srcset = next.srcset; leadImg.src = next.src; leadImg.alt = next.alt;
      leadImg.style.opacity = '';
    }, 250);
  }

  function render(t) {
    // Share is taken over the projects on this page; votes for anything retired from it do not count.
    var items = t.items || {}, total = ids.reduce(function (s, id) { return s + (items[id] || 0); }, 0);
    root.classList.toggle('rm-quiet', !total);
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
        el.classList.toggle('rm-ranked', rank[id] > 0);
        el.classList.toggle('rm-r1', rank[id] === 1);
        el.classList.toggle('rm-r2', rank[id] === 2);
        el.classList.toggle('rm-r3', rank[id] === 3);
      });
    });
    buttons.forEach(function (b) {
      var on = !!mine[b.dataset.vote];
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.querySelector('.rm-label').textContent = on ? (b.dataset.on || 'Voted') : (b.dataset.off || 'Vote for this');
      b.title = on ? 'Click again to take your vote back' : '';
      b.disabled = false;
    });
    if (mineCount) {
      var k = ids.filter(function (id) { return mine[id]; }).length; // votes for projects no longer on the board do not count
      mineCount.hidden = !k;
      mineCount.textContent = k ? 'You have voted for ' + k + ' of ' + ids.length + ' projects. Your picks are marked.' : '';
    }
    if (rankList) sorted.forEach(function (id) {
      var li = rankList.querySelector('[data-rank-item="' + id + '"]');
      if (li) rankList.appendChild(li);
    });
    var top = sorted[0];
    setLead(items[top] ? top : null, pct(items[top] || 0, total), total);
    if (totalEl) {
      if (!total) totalEl.textContent = 'The board opens in the Survey\'s own order. Votes move it.';
      else if (total < threshold) totalEl.textContent = 'Ranked by share of all votes. Counts appear once ' + threshold + ' are in.';
      else totalEl.textContent = total.toLocaleString() + ' votes from ' + (t.voters || 0).toLocaleString() + ' visitors, ranked by share.';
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
