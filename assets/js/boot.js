/* BOOT: the Survey acquiring the carrier, once per browser session, on arrival at the home page.
   The page is already rendered underneath; this is an overlay the inline <head> script holds up (html.boot) so the hero never flashes first.
   Sweep: scan, carrier, lock, frames, sync, the hex resolving into the title, the title, then a scan line wipes the overlay away
   and the hero's own entrance plays. Any click, key, wheel or touch cuts to the reveal. Replay with #boot or ?boot.
   The footer RX LOG is the Survey receiving; this is the Survey acquiring. Same palette, same instruments. Nothing here explains a mystery. */
(() => {
  const root = document.documentElement, ob = document.querySelector('.ob');
  if (!ob || !root.classList.contains('boot')) { if (ob) ob.remove(); return; }
  const SEEN = 'os-boot-v1';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { sessionStorage.setItem(SEEN, String(Date.now())); } catch (e) {}

  const cv = ob.querySelector('canvas'), ctx = cv.getContext('2d'), hex = ob.querySelector('.rx-hex'), rows = ob.querySelector('.rx-hs'), ph = ob.querySelector('.rx-phase');
  const PLAIN = 'OTHER SIGNALS  SEASON ONE  NOT EVERY RELATIONSHIP BEGINS ON EARTH  SOME BEGIN WITH A SIGNAL  ';
  const COL = { cold: '116,213,230', hot: '255,92,77' };
  const pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
  const rnd = Math.random, bins = 72, spec = new Float32Array(bins);
  let phase = 'dial', t0 = performance.now(), resolve = 0, raf = 0, hexTimer = 0, done = false;

  function size() { const r = cv.getBoundingClientRect(); cv.width = Math.max(1, Math.round(r.width * devicePixelRatio)); cv.height = Math.max(1, Math.round(r.height * devicePixelRatio)); }
  function target(i, t) {
    const x = i / bins; let v = 0.05 + rnd() * 0.05;
    if (phase === 'dial') { const a = 0.2 + 0.08 * Math.sin(t / 420), b = 0.64 + 0.08 * Math.cos(t / 560); v += Math.exp(-((x - a) ** 2) / 0.0005) * 0.9 + Math.exp(-((x - b) ** 2) / 0.0005) * 0.75; }
    else if (phase === 'scan') { const s = ((t / 1400) % 1); v += Math.exp(-((x - s) ** 2) / 0.002) * 0.9 + Math.exp(-((x - 0.55) ** 2) / 0.0004) * 0.5; }
    else if (phase === 'train') v += (0.25 + 0.55 * Math.abs(Math.sin(x * 38 + t / 85))) * (x > 0.06 && x < 0.92 ? 1 : 0.15) * (0.45 + rnd() * 0.55);
    else if (phase === 'sync') v += (i % 6 === 0 ? 0.82 : 0.07) * (x > 0.08 && x < 0.92 ? 1 : 0);
    else if (phase === 'answer') v += Math.exp(-((x - 0.55) ** 2) / 0.0003) * (0.6 + 0.4 * Math.abs(Math.sin(t / 140)));
    return Math.min(1, v);
  }
  function draw(now) {
    if (done) return;
    const t = now - t0, W = cv.width, H = cv.height, dpr = devicePixelRatio, col = phase === 'answer' ? COL.hot : COL.cold;
    ctx.clearRect(0, 0, W, H);
    const bw = W / bins, top = H * 0.6;
    for (let i = 0; i < bins; i++) {
      spec[i] += (target(i, t) - spec[i]) * (phase === 'sync' ? 0.08 : 0.35);
      const h = spec[i] * top;
      ctx.fillStyle = 'rgba(' + col + ',' + (0.22 + spec[i] * 0.7).toFixed(2) + ')';
      ctx.fillRect(i * bw + dpr, top - h, Math.max(dpr, bw - 2 * dpr), h);
    }
    ctx.beginPath(); ctx.strokeStyle = 'rgba(' + col + ',.6)'; ctx.lineWidth = dpr;
    const y0 = H * 0.83, amp = H * 0.1;
    for (let x = 0; x < W; x += 2 * dpr) {
      const u = x / W; let y = Math.sin(u * 60 + t / 45) * amp * (phase === 'dial' || phase === 'scan' ? 0.6 : 1);
      if (phase === 'train') y += (rnd() - 0.5) * amp * 1.6;
      if (phase === 'sync') y = Math.sign(Math.sin(u * 60 + t / 45)) * amp * 0.8;
      if (phase === 'answer') y = Math.sin(u * 18 + t / 90) * amp * 1.1;
      x ? ctx.lineTo(x, y0 + y) : ctx.moveTo(x, y0 + y);
    }
    ctx.stroke();
    if (!reduced) raf = requestAnimationFrame(draw);
  }
  function dump() {
    if (done) return;
    let html = '';
    for (let r = 0; r < 5; r++) {
      const base = r * 16; let bytes = '', text = '';
      for (let c = 0; c < 16; c++) {
        const n = base + c, ch = PLAIN[n % PLAIN.length], ok = n < resolve * 80;
        const b = ok ? ch.charCodeAt(0) : Math.floor(rnd() * 256);
        const hx = b.toString(16).toUpperCase().padStart(2, '0');
        bytes += (ok ? '<i>' + hx + '</i>' : hx) + ' ';
        text += ok ? (ch === ' ' ? '·' : ch) : '.';
      }
      html += '<span>' + (0x2189 * 16 + base).toString(16).toUpperCase() + '</span>  ' + bytes + ' ' + text + '\n';
    }
    hex.innerHTML = html;
  }
  function line(label, text, kind) {
    const el = document.createElement('div'); el.className = 'rx-hr rx-' + (kind || 'sys');
    const b = document.createElement('b'); b.textContent = label; const s = document.createElement('span'); s.textContent = text;
    el.append(b, s); rows.appendChild(el); return el;
  }
  function set(el, text, kind) { if (!el) return; el.querySelector('span').textContent = text; if (kind) el.className = 'rx-hr rx-' + kind; }
  function setPhase(p, label) { phase = p; ph.textContent = label || p; ob.dataset.phase = p; }
  function count(el, total, ms) {
    return new Promise((res) => {
      if (reduced) { set(el, pad(total, 4) + ' / ' + pad(total, 4) + '  no loss'); resolve = 0.35; return res(); }
      const start = performance.now();
      (function step(now) {
        if (done) return res();
        const k = Math.min(1, (now - start) / ms), n = Math.floor(total * (k < 1 ? k * k * (3 - 2 * k) : 1));
        set(el, pad(n, 4) + ' / ' + pad(total, 4) + (k < 1 ? '  ' + '▮'.repeat(Math.floor(k * 18)) + '▯'.repeat(18 - Math.floor(k * 18)) : '  no loss'));
        resolve = k * 0.35;
        k < 1 ? requestAnimationFrame(step) : res();
      })(start);
    });
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 120) : ms));
  const step = async (ms, fn) => { await wait(ms); if (!done) fn(); };

  // the reveal: the scan line wipes the overlay, the hero's held entrance plays, the overlay leaves the document
  function reveal() {
    if (done) return; done = true;
    cancelAnimationFrame(raf); clearInterval(hexTimer);
    ['click', 'keydown', 'wheel', 'touchstart'].forEach((ev) => window.removeEventListener(ev, skip, true));
    ob.classList.add('ob-out');
    root.classList.remove('boot');
    const end = () => { ob.remove(); };
    if (reduced) return setTimeout(end, 350);
    ob.addEventListener('animationend', (e) => { if (e.target === ob) end(); });
    setTimeout(end, 1600); // in case animationend never arrives
  }
  function skip(e) {
    if (e.type === 'keydown' && (e.key === 'Tab' || e.key === 'Shift' || e.key === 'Meta' || e.key === 'Alt' || e.key === 'Control')) return;
    if (e.type === 'click' && e.target.closest && e.target.closest('.ob-skip')) e.preventDefault();
    reveal();
  }

  async function run() {
    if (document.prerendering) await new Promise((r) => document.addEventListener('prerenderingchange', r, { once: true }));
    ['click', 'keydown', 'wheel', 'touchstart'].forEach((ev) => window.addEventListener(ev, skip, true));
    ob.hidden = false;
    const btn = ob.querySelector('.ob-skip'); if (btn) btn.focus({ preventScroll: true });
    size(); draw(performance.now()); dump(); if (!reduced) hexTimer = setInterval(dump, 80);
    addEventListener('resize', size);

    setPhase('scan', 'acquire');
    const r1 = line('SCAN', 'L band  1200 to 1600 MHz  sweeping', 'sys');
    await step(620, () => line('CARRIER', '1420.4 MHz  S 0.42  not a transmission  the sky', 'sys'));
    await step(520, () => { set(r1, 'L band  1200 to 1600 MHz  swept'); line('CARRIER', '1250.0 MHz  S 0.71  Survey beacon', 'ok'); });
    await step(460, () => { setPhase('train', 'lock'); line('LOCK', 'LBS/3  training', 'sys'); });
    if (done) return;
    const r2 = line('FRAMES', '0000 / 0128', 'sys');
    await count(r2, 128, 900);
    await step(140, () => { setPhase('sync', 'sync'); line('SYNC', 'locked  drift +0.0012 ms  clocks held', 'ok'); });
    if (done) return;
    const t1 = performance.now(); // the dump resolves into plain text while the link holds
    await new Promise((res) => (function f() { if (done) return res(); const k = reduced ? 1 : Math.min(1, (performance.now() - t1) / 800); resolve = 0.35 + 0.65 * k; k < 1 ? requestAnimationFrame(f) : res(); })());
    await step(260, () => { setPhase('answer', 'source'); line('SOURCE', 'second carrier  direction unresolved  something answers', 'warn'); });
    await step(900, () => { ob.classList.add('ob-title'); setPhase('answer', 'received'); });
    await step(reduced ? 600 : 1500, reveal);
  }
  run();
})();
