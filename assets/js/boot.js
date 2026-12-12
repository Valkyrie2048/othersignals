/* BOOT: an incoming transmission, once per browser session, on arrival at the home page.
   Shaped on the Transmission teaser: a typed terminal over a trace, a glitch, then the receiving frame (HUD corners, snow,
   a reticle of rings steadying as it tunes), a lock, and the title glitching in before a scan line wipes to the hero.
   The page is already rendered underneath; the inline <head> script shows the overlay (html.boot) before boot.js runs so the
   hero never flashes. Any click, key, wheel or touch cuts to the reveal. Replay with #boot or ?boot. Nothing here explains a mystery. */
(() => {
  const root = document.documentElement, ob = document.querySelector('.ob');
  if (!ob || !root.classList.contains('boot')) { if (ob) ob.remove(); return; }
  try { sessionStorage.setItem('os-boot-v1', String(Date.now())); } catch (e) {}
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = ob.querySelector('canvas'), ctx = cv.getContext('2d');
  const term = ob.querySelector('.ob-term'), dec = ob.querySelector('.ob-dec'), tc = ob.querySelector('.ob-tc'), status = ob.querySelector('.ob-status');
  const rnd = Math.random, pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
  const snow = document.createElement('canvas'), sctx = snow.getContext('2d');
  const stars = Array.from({ length: 140 }, () => [rnd(), rnd(), 0.3 + rnd() * 0.7]);
  let phase = 'term', done = false, raf = 0, t0 = performance.now(), tune = 0, noise = 1, flare = 0, W = 0, H = 0, dpr = 1;

  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.width = Math.max(1, Math.round(innerWidth * dpr)); H = cv.height = Math.max(1, Math.round(innerHeight * dpr));
    snow.width = 192; snow.height = Math.max(1, Math.round(192 * H / W));
  }
  function drawSnow(t) { // coarse noise scaled up without smoothing, a rolling bar and the odd tear, all fading with the tune
    const img = sctx.createImageData(snow.width, snow.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = rnd() * 255; d[i] = v * 0.8; d[i + 1] = v * 0.92; d[i + 2] = v; d[i + 3] = 255; }
    sctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 0.08 + 0.5 * noise;
    ctx.drawImage(snow, 0, 0, W, H);
    if (noise > 0.2 && rnd() < noise * 0.5) { const y = rnd() * H, h = (6 + rnd() * 40) * dpr, dx = (rnd() - 0.5) * W * 0.12 * noise; ctx.drawImage(cv, 0, y, W, h, dx, y, W, h); }
    ctx.globalAlpha = 0.05 + 0.1 * noise;
    const by = ((t / 2200) % 1) * (H + 200 * dpr) - 100 * dpr, g = ctx.createLinearGradient(0, by - 90 * dpr, 0, by + 90 * dpr);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, by - 90 * dpr, W, 180 * dpr);
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
  }
  function drawStars(a) { ctx.fillStyle = 'rgba(214,232,240,' + a + ')'; for (const [x, y, s] of stars) ctx.fillRect(x * W, y * H, s * dpr, s * dpr); }
  function drawReticle(t) { // rings that wobble while searching and settle as the tune climbs, over a faint crosshair
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.3, wob = (1 - tune) * (1 - tune);
    ctx.lineWidth = dpr;
    ctx.strokeStyle = 'rgba(116,213,230,' + (0.08 + 0.1 * tune) + ')';
    const jx = (rnd() - 0.5) * 30 * dpr * wob, jy = (rnd() - 0.5) * 30 * dpr * wob;
    ctx.beginPath(); ctx.moveTo(0, cy + jy); ctx.lineTo(W, cy + jy); ctx.moveTo(cx + jx, 0); ctx.lineTo(cx + jx, H); ctx.stroke();
    [[1, '116,213,230', 0.75], [0.64, '185,167,255', 0.55], [0.32, '116,213,230', 0.8]].forEach(([k, col, a], i) => {
      const r = R * k * (1 + (rnd() - 0.5) * 0.18 * wob + 0.015 * Math.sin(t / 300 + i)), ox = (rnd() - 0.5) * 16 * dpr * wob;
      ctx.lineWidth = (i === 1 ? 1.5 : 1) * dpr; ctx.strokeStyle = 'rgba(' + col + ',' + (a * (0.35 + 0.65 * tune)) + ')';
      ctx.beginPath(); ctx.arc(cx + ox, cy, Math.max(1, r), 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 8 * dpr; ctx.strokeStyle = 'rgba(' + col + ',' + (0.06 * tune) + ')'; ctx.stroke();
    });
    const p = (2 + 10 * tune + 90 * flare) * dpr, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, p);
    g.addColorStop(0, 'rgba(255,255,255,' + (0.3 + 0.7 * tune) + ')'); g.addColorStop(0.4, 'rgba(116,213,230,' + (0.25 * tune + 0.5 * flare) + ')'); g.addColorStop(1, 'rgba(116,213,230,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - p, cy - p, 2 * p, 2 * p);
  }
  function drawTrace(t) { // the teaser's oscilloscope line under the terminal: quiet, with bursts
    const y0 = H * 0.66, amp = H * 0.07; ctx.lineWidth = dpr; ctx.strokeStyle = 'rgba(116,213,230,.85)'; ctx.beginPath();
    for (let x = 0; x < W; x += 2 * dpr) {
      const u = x / W, burst = Math.exp(-((u - ((t / 1600) % 1.2)) ** 2) / 0.004) * 1.6 + Math.exp(-((u - 0.1) ** 2) / 0.002) * 0.9;
      const y = y0 + (Math.sin(u * 140 + t / 30) * 0.5 + (rnd() - 0.5)) * amp * (0.25 + burst);
      x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  function draw(now) {
    if (done) return;
    const t = now - t0;
    ctx.globalAlpha = 1; ctx.fillStyle = '#04070d'; ctx.fillRect(0, 0, W, H);
    if (phase === 'term') drawTrace(t);
    else if (phase === 'tune' || phase === 'lock') { drawStars(0.9 * (1 - noise)); drawSnow(t); drawReticle(t); }
    else drawStars(0.5);
    if (!reduced) raf = requestAnimationFrame(draw);
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 100) : ms));
  const step = async (ms, fn) => { await wait(ms); if (!done) fn(); };
  const type = async (line, ms) => { // one terminal line typed in place
    const el = document.createElement('span'); term.appendChild(el);
    if (reduced) { el.textContent = line; return; }
    const n = line.length, per = Math.max(12, ms / n);
    for (let i = 1; i <= n && !done; i++) { el.textContent = line.slice(0, i); await wait(per); }
  };
  const ramp = (ms, fn) => new Promise((res) => { // a value driven from 0 to 1 over ms
    if (reduced) { fn(1); return res(); }
    const s = performance.now(); (function f(now) { if (done) return res(); const k = Math.min(1, (now - s) / ms); fn(k); k < 1 ? requestAnimationFrame(f) : res(); })(s);
  });
  const bar = (k) => '▮'.repeat(Math.round(k * 10)) + '▯'.repeat(10 - Math.round(k * 10));

  function reveal() {
    if (done) return; done = true;
    cancelAnimationFrame(raf);
    ['click', 'keydown', 'wheel', 'touchstart'].forEach((ev) => window.removeEventListener(ev, skip, true));
    ob.classList.add('ob-out');
    root.classList.remove('boot');
    const end = () => ob.remove();
    if (reduced) return setTimeout(end, 350);
    ob.addEventListener('animationend', (e) => { if (e.target === ob) end(); });
    setTimeout(end, 1600);
  }
  function skip(e) {
    if (e.type === 'keydown' && ['Tab', 'Shift', 'Meta', 'Alt', 'Control'].includes(e.key)) return;
    if (e.type === 'click' && e.target.closest && e.target.closest('.ob-skip')) e.preventDefault();
    reveal();
  }

  async function run() {
    if (document.prerendering) await new Promise((r) => document.addEventListener('prerenderingchange', r, { once: true }));
    ['click', 'keydown', 'wheel', 'touchstart'].forEach((ev) => window.addEventListener(ev, skip, true));
    ob.hidden = false;
    const btn = ob.querySelector('.ob-skip'); if (btn) btn.focus({ preventScroll: true });
    size(); addEventListener('resize', size); draw(performance.now());

    // the terminal
    await type('> INCOMING TRANSMISSION', 320);
    await type('> ORIGIN .......... UNKNOWN', 300);
    await type('> CARRIER ......... 1318.5 Hz', 300);
    await type('> SIGNAL STRENGTH   ' + bar(0.3), 180);
    await type('> DECODING', 160);
    if (done) return;
    term.classList.add('ob-blink');
    await step(420, () => { ob.classList.add('ob-glitch'); });
    await step(260, () => { ob.classList.remove('ob-glitch'); ob.dataset.phase = phase = 'tune'; t0 = performance.now(); status.textContent = 'SEARCHING'; });
    if (done) return;

    // the receiving frame: snow and a wobbling reticle, tuning in over two seconds
    const T = 2100, s0 = performance.now();
    await ramp(T, (k) => {
      tune = k * k * (3 - 2 * k); noise = 1 - tune * 0.92;
      const sec = (performance.now() - s0) / 1000; tc.textContent = 'T+' + pad(sec) + '.' + pad((sec % 1) * 100);
      dec.textContent = 'DECODE ' + bar(k) + ' ' + pad(k * 100, 3) + '%';
      if (k > 0.34 && status.textContent === 'SEARCHING') status.textContent = 'CARRIER FOUND';
      if (k > 0.62 && status.textContent === 'CARRIER FOUND') status.textContent = 'DECODING';
    });
    await step(60, () => { ob.dataset.phase = phase = 'lock'; status.textContent = 'OTHER SIGNALS DETECTED'; ob.classList.add('ob-locked'); });
    await ramp(500, (k) => { flare = k; noise = 0.08 * (1 - k); });
    if (done) return;

    // the title
    await step(120, () => { ob.dataset.phase = phase = 'title'; ob.classList.add('ob-title'); });
    await step(reduced ? 700 : 1500, reveal);
  }
  run();
})();
