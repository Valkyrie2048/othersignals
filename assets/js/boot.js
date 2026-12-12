/* BOOT: an incoming transmission, once per browser session, on arrival at the home page; a reload replays it.
   Shaped on the Transmission teaser (Signal One Promos/Versions/build/transmission.py): a typed terminal over a trace that
   tears apart in a glitch, the receiving frame (HUD corners, snow, a reticle of rings steadying as the decode climbs), a lock,
   and the title fighting through the same glitch until it holds, before a scan line wipes to the hero.
   The glitch is the teaser's: red and blue channels rolled apart, random strips rolled sideways (some mirrored) and, when it is
   bad, the whole frame jumping vertically. Every scene is drawn to a frame canvas and composited through it, as the renders were.
   The page is already rendered underneath; the inline <head> script shows the overlay (html.boot) before boot.js runs so the
   hero never flashes. Any click, key, wheel or touch cuts to the reveal. Replay with #boot or ?boot. Nothing here explains a mystery. */
(() => {
  const root = document.documentElement, ob = document.querySelector('.ob');
  if (!ob || !root.classList.contains('boot')) { if (ob) ob.remove(); return; }
  try { sessionStorage.setItem('os-boot-v1', String(Date.now())); } catch (e) {}
  try { history.scrollRestoration = 'manual'; } catch (e) {}
  scrollTo(0, 0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = ob.querySelector('canvas'), ctx = cv.getContext('2d');
  const dec = ob.querySelector('.ob-dec'), tc = ob.querySelector('.ob-tc'), status = ob.querySelector('.ob-status');
  const rnd = Math.random, pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const frame = document.createElement('canvas'), fx = frame.getContext('2d');
  const tmp = document.createElement('canvas'), tx = tmp.getContext('2d');
  const chan = [0, 1, 2].map(() => document.createElement('canvas'));
  const snow = document.createElement('canvas'), sctx = snow.getContext('2d');
  const title = document.createElement('canvas');
  const stars = Array.from({ length: 140 }, () => [rnd(), rnd(), 0.3 + rnd() * 0.7]);
  const CYAN = '116,213,230', SANS = '"Avenir Next", Avenir, "Helvetica Neue", "Segoe UI", system-ui, sans-serif', MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  const LINES = ['> INCOMING TRANSMISSION', '> ORIGIN .......... UNKNOWN', '> CARRIER ......... 1318.5 Hz', '> SIGNAL STRENGTH . ██████░░░░', '> DECODING'];
  const STARTS = [0.15, 0.6, 1.05, 1.5, 1.95], CPS = 36, TERM_END = 2.35, TERM_GLITCH = 0.35;
  let phase = 'term', done = false, raf = 0, t0 = performance.now(), tune = 0, noise = 1, flare = 0, g = 0, W = 0, H = 0, dpr = 1;

  function size() {
    dpr = Math.min(1.5, devicePixelRatio || 1);
    W = Math.max(1, Math.round(innerWidth * dpr)); H = Math.max(1, Math.round(innerHeight * dpr));
    [cv, frame, tmp, ...chan].forEach((c) => { c.width = W; c.height = H; });
    snow.width = 320; snow.height = Math.max(1, Math.round(320 * H / W));
    drawTitle();
  }
  function drawTitle() { // OTHER SIGNALS as the hero sets it: the ringed O, then the letters, spaced wide
    title.width = W; title.height = H;
    const c = title.getContext('2d'), px = Math.min(Math.max(28.8, innerWidth * 0.063), 83.2) * dpr, sp = (innerWidth <= 640 ? 0.2 : 0.26) * px;
    c.clearRect(0, 0, W, H); c.font = '400 ' + px + 'px ' + SANS; c.textBaseline = 'middle'; c.fillStyle = '#e9edf5';
    const ring = 0.88 * px, gap = 0.42 * px, words = ['THER', 'SIGNALS'];
    const widths = words.map((w) => [...w].reduce((a, ch) => a + c.measureText(ch).width + sp, 0));
    const total = ring + 0.26 * px + widths[0] + gap + widths[1] - sp;
    let x = (W - total) / 2, y = H / 2;
    const r = ring / 2, cx = x + r;
    c.save(); c.lineWidth = 0.14 * px; c.strokeStyle = '#ff8a1e'; c.shadowColor = 'rgba(255,110,20,.9)'; c.shadowBlur = 0.4 * px;
    c.beginPath(); c.arc(cx, y, r * 0.78, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 0.08 * px; c.strokeStyle = '#ffe7a6'; c.shadowBlur = 0.12 * px; c.stroke();
    c.shadowColor = '#9fd0ff'; c.shadowBlur = 0.1 * px; c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, y, 0.045 * px, 0, Math.PI * 2); c.fill(); c.restore();
    x += ring + 0.26 * px;
    c.shadowColor = 'rgba(' + CYAN + ',.35)'; c.shadowBlur = 0.35 * px; c.fillStyle = '#e9edf5';
    words.forEach((w, i) => { for (const ch of w) { c.fillText(ch, x, y); x += c.measureText(ch).width + sp; } if (!i) x += gap - sp; });
  }
  function drawSnow(c, t) { // coarse noise scaled up without smoothing, a rolling bar and the odd tear, fading with the tune
    const img = sctx.createImageData(snow.width, snow.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = rnd() * 255; d[i] = v * 0.8; d[i + 1] = v * 0.92; d[i + 2] = v; d[i + 3] = 255; }
    sctx.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = false; c.globalAlpha = 0.06 + 0.36 * noise; c.drawImage(snow, 0, 0, W, H);
    c.globalAlpha = 0.05 + 0.1 * noise;
    const by = ((t / 2200) % 1) * (H + 200 * dpr) - 100 * dpr, gr = c.createLinearGradient(0, by - 90 * dpr, 0, by + 90 * dpr);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, by - 90 * dpr, W, 180 * dpr);
    c.globalAlpha = 1; c.imageSmoothingEnabled = true;
  }
  function drawStars(c, a) { c.fillStyle = 'rgba(214,232,240,' + a + ')'; for (const [x, y, s] of stars) c.fillRect(x * W, y * H, s * dpr, s * dpr); }
  function drawReticle(c, t) { // rings that wobble while searching and settle as the tune climbs, over a faint crosshair
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.3, wob = (1 - tune) * (1 - tune);
    c.lineWidth = dpr; c.strokeStyle = 'rgba(' + CYAN + ',' + (0.08 + 0.1 * tune) + ')';
    const jx = (rnd() - 0.5) * 30 * dpr * wob, jy = (rnd() - 0.5) * 30 * dpr * wob;
    c.beginPath(); c.moveTo(0, cy + jy); c.lineTo(W, cy + jy); c.moveTo(cx + jx, 0); c.lineTo(cx + jx, H); c.stroke();
    [[1, CYAN, 0.75], [0.64, '185,167,255', 0.55], [0.32, CYAN, 0.8]].forEach(([k, col, a], i) => {
      const r = R * k * (1 + (rnd() - 0.5) * 0.18 * wob + 0.015 * Math.sin(t / 300 + i)), ox = (rnd() - 0.5) * 16 * dpr * wob;
      c.lineWidth = (i === 1 ? 1.5 : 1) * dpr; c.strokeStyle = 'rgba(' + col + ',' + (a * (0.55 + 0.45 * tune)) + ')';
      c.beginPath(); c.arc(cx + ox, cy, Math.max(1, r), 0, Math.PI * 2); c.stroke();
      c.lineWidth = 8 * dpr; c.strokeStyle = 'rgba(' + col + ',' + (0.06 * tune) + ')'; c.stroke();
    });
    const p = (2 + 10 * tune + 90 * flare) * dpr, gr = c.createRadialGradient(cx, cy, 0, cx, cy, p);
    gr.addColorStop(0, 'rgba(255,255,255,' + (0.3 + 0.7 * tune) + ')'); gr.addColorStop(0.4, 'rgba(' + CYAN + ',' + (0.25 * tune + 0.5 * flare) + ')'); gr.addColorStop(1, 'rgba(' + CYAN + ',0)');
    c.fillStyle = gr; c.fillRect(cx - p, cy - p, 2 * p, 2 * p);
  }
  function drawTerminal(c, s) { // the teaser's intro: lines typed at a steady rate, a block cursor, and the trace underneath
    const px = Math.min(Math.max(12, innerWidth * 0.0115), 20) * dpr, x0 = Math.max(22 * dpr, W * 0.075), lh = px * 1.95;
    c.font = '500 ' + px + 'px ' + MONO; c.textBaseline = 'top'; c.fillStyle = 'rgb(' + CYAN + ')';
    c.shadowColor = 'rgba(' + CYAN + ',.55)'; c.shadowBlur = 0.6 * px;
    let y = H * 0.26;
    LINES.forEach((txt, i) => {
      if (s < STARTS[i]) return;
      const n = reduced ? txt.length : Math.min(txt.length, Math.floor((s - STARTS[i]) * CPS)); let shown = txt.slice(0, n);
      const last = i === LINES.length - 1;
      if (last && n === txt.length) shown += '.'.repeat(Math.floor((s - STARTS[i] - txt.length / CPS) * 4) % 4);
      c.fillText(shown, x0, y);
      if ((n < txt.length || last) && Math.floor(s * 3) % 2 === 0) c.fillRect(x0 + c.measureText(shown).width + 0.3 * px, y, 0.55 * px, px);
      y += lh;
    });
    c.shadowBlur = 0;
    const t = s * 1000, y0 = H * 0.66, amp = H * 0.07; c.lineWidth = dpr; c.strokeStyle = 'rgba(' + CYAN + ',.85)'; c.beginPath();
    for (let x = 0; x < W; x += 2 * dpr) {
      const u = x / W, burst = Math.exp(-((u - ((t / 1600) % 1.2)) ** 2) / 0.004) * 1.6 + Math.exp(-((u - 0.1) ** 2) / 0.002) * 0.9;
      const yy = y0 + (Math.sin(u * 140 + t / 30) * 0.5 + (rnd() - 0.5)) * amp * (0.25 + burst);
      x ? c.lineTo(x, yy) : c.moveTo(x, yy);
    }
    c.stroke();
  }
  function glitch(level) { // the teaser's glitch(): channels rolled apart, strips rolled sideways, the frame jumping when it is bad
    const dx = Math.round((2 + 22 * level) * dpr);
    chan.forEach((cc, i) => { const q = cc.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.drawImage(frame, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = ['#f00', '#0f0', '#00f'][i]; q.fillRect(0, 0, W, H); });
    tx.globalCompositeOperation = 'source-over'; tx.fillStyle = '#000'; tx.fillRect(0, 0, W, H); tx.globalCompositeOperation = 'lighter';
    tx.drawImage(chan[0], dx, 0); tx.drawImage(chan[0], dx - W, 0); tx.drawImage(chan[1], 0, 0); tx.drawImage(chan[2], -dx, 0); tx.drawImage(chan[2], W - dx, 0);
    tx.globalCompositeOperation = 'source-over';
    ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(tmp, 0, 0);
    const n = Math.floor(level * 12);
    for (let i = 0; i < n; i++) {
      const y = Math.floor(rnd() * (H - 60 * dpr)), h = Math.floor((3 + rnd() * 67) * dpr), s = Math.round(gauss() * 140 * level * dpr);
      if (rnd() < 0.25 * level) { ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(tmp, 0, y, W, h, -s, y, W, h); ctx.restore(); }
      else { ctx.drawImage(tmp, 0, y, W, h, s, y, W, h); ctx.drawImage(tmp, 0, y, W, h, s + (s > 0 ? -W : W), y, W, h); }
    }
    if (level > 0.6 && rnd() < 0.5) { tx.drawImage(cv, 0, 0); const dy = Math.round((rnd() * 240 - 120) * dpr); ctx.drawImage(tmp, 0, dy); ctx.drawImage(tmp, 0, dy + (dy > 0 ? -H : H)); }
    ctx.globalAlpha = 0.02 + 0.07 * level; ctx.imageSmoothingEnabled = false; ctx.drawImage(snow, 0, 0, W, H); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
  }
  function draw(now) {
    if (done) return;
    const t = now - t0, s = t / 1000;
    fx.globalAlpha = 1; fx.globalCompositeOperation = 'source-over'; fx.shadowBlur = 0; fx.fillStyle = '#04070d'; fx.fillRect(0, 0, W, H);
    if (phase === 'term') { drawTerminal(fx, s); g = s > TERM_END ? Math.min(1.2, (s - TERM_END) / TERM_GLITCH * 1.2) : 0; }
    else if (phase === 'tune' || phase === 'lock') { drawStars(fx, 0.9 * (1 - noise)); drawSnow(fx, t); drawReticle(fx, t); g = phase === 'tune' ? 0.3 * Math.exp(-s / 0.9) + 0.45 * Math.exp(-(((s - 0.75) / 0.09) ** 2)) + 0.3 * Math.exp(-(((s - 1.4) / 0.09) ** 2)) : 0; }
    else { drawStars(fx, 0.5); fx.drawImage(title, 0, 0); g = 1.1 * Math.exp(-s / 0.3) + 0.6 * Math.exp(-(((s - 0.5) / 0.11) ** 2)) + 0.45 * Math.exp(-(((s - 0.85) / 0.11) ** 2)) + 0.3 * Math.exp(-(((s - 1.1) / 0.1) ** 2)); if (s > 1.35) g = 0; }
    if (reduced) g = 0;
    if (g > 0.02) glitch(Math.min(g, 1.2)); else { ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(frame, 0, 0); }
    if (!reduced) raf = requestAnimationFrame(draw); else ctx.drawImage(frame, 0, 0);
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 100) : ms));
  const step = async (ms, fn) => { await wait(ms); if (!done) fn(); };
  const ramp = (ms, fn) => new Promise((res) => {
    if (reduced) { fn(1); return res(); }
    const s = performance.now(); (function f(now) { if (done) return res(); const k = Math.min(1, (now - s) / ms); fn(k); k < 1 ? requestAnimationFrame(f) : res(); })(s);
  });
  const bar = (k) => '▮'.repeat(Math.round(k * 10)) + '▯'.repeat(10 - Math.round(k * 10));
  const enter = (p) => { ob.dataset.phase = phase = p; t0 = performance.now(); if (reduced) draw(t0); };

  function reveal() {
    if (done) return; done = true;
    cancelAnimationFrame(raf);
    ['click', 'keydown', 'wheel', 'touchstart'].forEach((ev) => window.removeEventListener(ev, skip, true));
    scrollTo({ top: 0, left: 0, behavior: 'instant' });
    ob.classList.add('ob-out');
    root.classList.remove('boot');
    const end = () => { ob.remove(); scrollTo({ top: 0, left: 0, behavior: 'instant' }); };
    if (reduced) return setTimeout(end, 350);
    ob.addEventListener('animationend', (e) => { if (e.target === ob) end(); });
    setTimeout(end, 1600);
  }
  function skip(e) {
    if (e.type === 'keydown' && ['Tab', 'Shift', 'Meta', 'Alt', 'Control'].includes(e.key)) return;
    if (e.type === 'wheel' || (e.type === 'click' && e.target.closest && e.target.closest('.ob-skip'))) e.preventDefault();
    reveal();
  }

  async function run() {
    if (document.prerendering) await new Promise((r) => document.addEventListener('prerenderingchange', r, { once: true }));
    ['click', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, skip, true));
    window.addEventListener('wheel', skip, { capture: true, passive: false });
    ob.hidden = false;
    const btn = ob.querySelector('.ob-skip'); if (btn) btn.focus({ preventScroll: true });
    size(); addEventListener('resize', size); enter('term'); draw(performance.now());

    // the terminal types, then tears apart
    await wait((TERM_END + TERM_GLITCH) * 1000 + 40);
    if (done) return;
    enter('tune'); status.textContent = 'SEARCHING';

    // the receiving frame: snow and a wobbling reticle, tuning in
    const T = 1900, s0 = performance.now();
    await ramp(T, (k) => {
      tune = k * k * (3 - 2 * k); noise = 1 - tune * 0.92;
      const sec = (performance.now() - s0) / 1000; tc.textContent = 'T+' + pad(sec) + '.' + pad((sec % 1) * 100);
      dec.textContent = 'DECODE ' + bar(k) + ' ' + pad(k * 100, 3) + '%';
      if (k > 0.34 && status.textContent === 'SEARCHING') status.textContent = 'CARRIER FOUND';
      if (k > 0.62 && status.textContent === 'CARRIER FOUND') status.textContent = 'DECODING';
    });
    await step(40, () => { enter('lock'); status.textContent = 'OTHER SIGNALS DETECTED'; ob.classList.add('ob-locked'); });
    await ramp(460, (k) => { flare = k; noise = 0.08 * (1 - k); });
    if (done) return;

    // the title fights through the glitch until it holds
    await step(100, () => { enter('title'); ob.classList.add('ob-title'); });
    await step(reduced ? 800 : 1950, reveal);
  }
  run();
})();
