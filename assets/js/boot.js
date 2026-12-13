/* BOOT: an incoming transmission, once per browser session, on arrival at the home page; a reload replays it.
   Shaped on the Transmission teaser (Signal One Promos/Versions/build/transmission.py): a typed terminal over a trace that
   tears apart in a glitch, the receiving frame (HUD corners, snow, a reticle of rings steadying as the decode climbs), a lock,
   and the title fighting through the same glitch until it holds, before a scan line wipes to the hero.
   The glitch is the teaser's: red and blue channels rolled apart, random strips rolled sideways (some mirrored) and, when it is
   bad, the whole frame jumping vertically. Every scene is drawn to a frame canvas and composited through it, as the renders were.
   Sound is synthesised in the RX LOG's voice (bed, hum, modem, lock chord) and shares its on/off preference. Browsers refuse
   sound on load until the visitor has tapped, so it starts if allowed and otherwise waits behind the Sound button.
   The page is already rendered underneath; the inline <head> script shows the overlay (html.boot) before boot.js runs so the
   hero never flashes. Any click, key, wheel or touch cuts to the reveal. Replay with #boot or ?boot. Nothing here explains a mystery. */
(() => {
  const root = document.documentElement, ob = document.querySelector('.ob');
  if (!ob || !root.classList.contains('boot')) { if (ob) ob.remove(); return; }
  try { sessionStorage.setItem('os-boot-v1', String(Date.now())); } catch (e) {}
  try { history.scrollRestoration = 'manual'; } catch (e) {}
  scrollTo(0, 0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SLOW = 1.5; // the whole sequence, half as slow again as the teaser's clock
  const cv = ob.querySelector('canvas'), ctx = cv.getContext('2d');
  const dec = ob.querySelector('.ob-dec'), tc = ob.querySelector('.ob-tc'), status = ob.querySelector('.ob-status'), sndBtn = ob.querySelector('.ob-sound');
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
  let phase = 'term', done = false, raf = 0, t0 = performance.now(), tune = 0, noise = 1, flare = 0, g = 0, W = 0, H = 0, dpr = 1, typed = 0, burstOn = false, armed = false, held = false, heldT = 0, release = null; // armed: the browser held the sound back until a touch; held: the opening waits for one

  // ---------- sound: synthesised in the RX LOG's voice; nothing is loaded ----------
  const SNDKEY = 'os-rxlog-sound';
  let soundOn = true; try { soundOn = localStorage.getItem(SNDKEY) !== '0'; } catch (e) {}
  let ac = null, master = null, nbuf = null, bed = null, hum = null, modem = null, chord = null, pad2 = null;
  const now = () => ac.currentTime, ok = () => !!ac && ac.state === 'running' && soundOn;
  function noiseBuf() { if (nbuf) return nbuf; const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return (nbuf = b); }
  function env(peak, T, a, hold, r) { const G = ac.createGain(); G.gain.setValueAtTime(0.0001, T); G.gain.linearRampToValueAtTime(peak, T + a); G.gain.setValueAtTime(peak, T + a + hold); G.gain.exponentialRampToValueAtTime(0.0001, T + a + hold + r); G.connect(master); return G; }
  function tone(f, { type = 'sine', t = 0, g = .08, a = .01, hold = .1, r = .12, to = null, glide = .1 } = {}) {
    if (!ok()) return; const T = now() + t, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T); if (to) o.frequency.exponentialRampToValueAtTime(to, T + glide);
    o.connect(env(g, T, a, hold, r)); o.start(T); o.stop(T + a + hold + r + .05);
  }
  function hiss({ t = 0, g = .05, a = .01, hold = .1, r = .2, type = 'bandpass', f = 1200, q = 1, to = null, glide = .5 } = {}) {
    if (!ok()) return; const T = now() + t, s = ac.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const F = ac.createBiquadFilter(); F.type = type; F.frequency.setValueAtTime(f, T); if (to) F.frequency.exponentialRampToValueAtTime(to, T + glide); F.Q.value = q;
    s.connect(F); F.connect(env(g, T, a, hold, r)); s.start(T); s.stop(T + a + hold + r + .05);
  }
  function sustain(make) { // a sound that holds until it is released
    const G = ac.createGain(); G.gain.value = 0.0001; G.connect(master); const nodes = make(G); nodes.forEach((n) => n.start());
    return { set(v, tc) { G.gain.setTargetAtTime(Math.max(v, 0.0001), now(), tc || .2); }, off(tc) { G.gain.setTargetAtTime(0.0001, now(), tc || .2); setTimeout(() => nodes.forEach((n) => { try { n.stop(); } catch (e) {} }), (tc || .2) * 5000); }, nodes };
  }
  function sceneSound() { // the beds for whatever scene is up, so sound can join late
    if (!ok()) return;
    if (!bed) bed = sustain((G) => { const s = ac.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const F = ac.createBiquadFilter(); F.type = 'bandpass'; F.frequency.value = 900; F.Q.value = .5; s.connect(F); F.connect(G); return [s]; });
    if (!hum) hum = sustain((G) => { const o = ac.createOscillator(); o.frequency.value = 55; const o2 = ac.createOscillator(); o2.frequency.value = 110.6; const g2 = ac.createGain(); g2.gain.value = .35; o.connect(G); o2.connect(g2); g2.connect(G); return [o, o2]; });
    if (phase === 'term') { bed.set(.012, .6); hum.set(.035, .6); }
    else if (phase === 'tune') { bed.set(.02 + .05 * noise, .3); hum.set(.04, .3); if (!modem) { modem = sustain((G) => { const o = ac.createOscillator(); o.type = 'square'; const F = ac.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = 2600; o.connect(F); F.connect(G); return [o]; }); modem.set(.02, .2); } }
    else if (phase === 'lock') { bed.set(.01, .4); hum.set(.05, .4); }
    else { bed.set(.006, .6); hum.set(.03, .6); }
  }
  function startAudio() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return Promise.resolve(false); ac = new A(); master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination); }
    return ac.resume().then(() => { sceneSound(); label(); return ac.state === 'running'; }, () => false);
  }
  function label() { if (!sndBtn) return; const on = ok(); if (on) armed = false; sndBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); sndBtn.textContent = !soundOn ? 'Sound off' : on ? 'Sound on' : 'Tap for sound'; ob.classList.toggle('ob-armed', armed && !on); }
  function stopAudio(fast) { if (!ac) return; const tc = fast ? .25 : 1.3; master.gain.setTargetAtTime(0.0001, now(), tc); setTimeout(() => { [bed, hum, modem, chord, pad2].forEach((h) => h && h.off(.1)); setTimeout(() => ac.close().catch(() => {}), 600); }, tc * 4000); }
  if (sndBtn) {
    label();
    sndBtn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (soundOn && ok()) { soundOn = false; master.gain.setTargetAtTime(0.0001, now(), .08); }
      else { soundOn = true; if (ac && master) master.gain.setTargetAtTime(.9, ac.currentTime, .08); startAudio(); }
      try { localStorage.setItem(SNDKEY, soundOn ? '1' : '0'); } catch (e2) {}
      label();
    });
  }

  // ---------- picture ----------
  function size() {
    dpr = Math.min(1.5, devicePixelRatio || 1);
    W = Math.max(1, Math.round(innerWidth * dpr)); H = Math.max(1, Math.round(innerHeight * dpr));
    [cv, frame, tmp, ...chan].forEach((c) => { c.width = W; c.height = H; });
    snow.width = 320; snow.height = Math.max(1, Math.round(320 * H / W));
    drawTitle();
  }
  function drawTitle() { // the measured title when it can be drawn, else the centred one: the words must appear whatever the browser makes of the measurement
    title.width = W; title.height = H;
    const c = title.getContext('2d');
    try { drawTitleMeasured(c); } catch (e) { drawTitleCentred(c); return; }
    if (!painted(c)) drawTitleCentred(c);
  }
  function painted(c) { // any opaque pixel in the middle band of the canvas means the title is there
    try { const d = c.getImageData(0, Math.floor(H * 0.3), W, Math.max(1, Math.floor(H * 0.4))).data; for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 40) return true; } catch (e) { return true; }
    return false;
  }
  function drawTitleMeasured(c) { // OTHER SIGNALS exactly where the hero sets it: measured from the page underneath, so the wipe lands on itself
    const h1 = document.querySelector('.hero h1 > span'), ring = h1 && h1.querySelector('.o-ring');
    if (!h1 || !ring) throw new Error('no hero');
    root.classList.add('ob-measure'); // the hero's entrance is paused at its first frame; measure it at rest
    const cs = getComputedStyle(h1), px = parseFloat(cs.fontSize), ls = parseFloat(cs.letterSpacing) || 0;
    const font = cs.fontWeight + ' ' + (px * dpr) + 'px ' + cs.fontFamily, color = cs.color, rr = ring.getBoundingClientRect(), words = [];
    h1.childNodes.forEach((n) => { if (n.nodeType === 3 && n.textContent.trim()) { const r = document.createRange(); r.selectNodeContents(n); words.push([n.textContent, r.getBoundingClientRect()]); } });
    root.classList.remove('ob-measure');
    if (!rr.width || !words.length || words.some(([, r]) => !r.width)) throw new Error('no title box');
    c.clearRect(0, 0, W, H);
    // the ring, as the SVG draws it (viewBox 40: r 15.6, strokes 5.6 and 3.5, dot 1.7), with its drop-shadow glow
    const k = rr.width / 40 * dpr, cx = (rr.left + rr.width / 2) * dpr, cy = (rr.top + rr.height / 2) * dpr;
    c.save(); c.lineWidth = 5.6 * k; c.strokeStyle = '#ff8a1e'; c.shadowColor = 'rgba(255,110,20,.6)'; c.shadowBlur = 0.42 * px * dpr;
    c.beginPath(); c.arc(cx, cy, 15.6 * k, 0, Math.PI * 2); c.stroke(); c.shadowColor = 'rgba(255,138,30,.95)'; c.shadowBlur = 0.1 * px * dpr; c.stroke();
    c.lineWidth = 3.5 * k; c.strokeStyle = '#ffe7a6'; c.shadowBlur = 0; c.stroke();
    c.shadowColor = '#9fd0ff'; c.shadowBlur = 0.05 * px * dpr; c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, 1.7 * k, 0, Math.PI * 2); c.fill(); c.restore();
    // the words at their own boxes; the baseline sits where line-height 1 puts it
    c.font = font; if (Math.abs(parseFloat(c.font) - px * dpr) > 1) c.font = cs.fontWeight + ' ' + (px * dpr) + 'px ' + SANS; c.fillStyle = color; c.textBaseline = 'alphabetic';
    const m = c.measureText('H'), A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent;
    const spaced = 'letterSpacing' in c; if (spaced) c.letterSpacing = (ls * dpr) + 'px';
    words.forEach(([txt, r]) => {
      const y = (A != null && D != null) ? r.top * dpr + (r.height * dpr - (A + D)) / 2 + A : (r.top + r.height * 0.72) * dpr;
      let x = r.left * dpr;
      if (spaced) c.fillText(txt, x, y); else for (const ch of txt) { c.fillText(ch, x, y); x += c.measureText(ch).width + ls * dpr; }
    });
  }
  function drawTitleCentred(c) { // the title on its own, for a page without the hero
    const px = Math.min(Math.max(28.8, innerWidth * 0.063), 83.2) * dpr, sp = (innerWidth <= 640 ? 0.2 : 0.26) * px;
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
    x += ring + 0.26 * px; c.fillStyle = '#e9edf5';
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
    let y = H * 0.26, count = 0;
    LINES.forEach((txt, i) => {
      if (s < STARTS[i]) return;
      const n = reduced ? txt.length : Math.min(txt.length, Math.floor((s - STARTS[i]) * CPS)); let shown = txt.slice(0, n); count += n;
      const last = i === LINES.length - 1;
      if (last && n === txt.length) shown += '.'.repeat(Math.floor((s - STARTS[i] - txt.length / CPS) * 4) % 4);
      c.fillText(shown, x0, y);
      if ((n < txt.length || last) && Math.floor(performance.now() / 333) % 2 === 0) c.fillRect(x0 + c.measureText(shown).width + 0.3 * px, y, 0.55 * px, px);
      y += lh;
    });
    if (held) { // waiting for the touch that lets the sound through
      c.globalAlpha = 0.55 + 0.45 * Math.sin(performance.now() / 260); c.fillText(matchMedia('(hover: none)').matches ? '> TAP TO RECEIVE' : '> PRESS ANY KEY TO RECEIVE', x0, y + lh * 0.6); c.globalAlpha = 1;
    }
    if (count > typed) { if (count - typed < 4) tone(1700 + rnd() * 500, { type: 'square', g: .018, a: .002, hold: .012, r: .03 }); typed = count; } // the key clicks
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
  function draw(now) { if (done) return; try { drawFrame(now); } catch (e) { reveal(true); } } // a drawing error ends the boot at once: the page is underneath
  function drawFrame(now) {
    const t = held ? heldT : now - t0, s = t / 1000 / SLOW; // s: scene seconds on the slowed clock; frozen while held
    fx.globalAlpha = 1; fx.globalCompositeOperation = 'source-over'; fx.shadowBlur = 0; fx.fillStyle = '#04070d'; fx.fillRect(0, 0, W, H);
    if (phase === 'term') { drawTerminal(fx, s); g = s > TERM_END ? Math.min(1.2, (s - TERM_END) / TERM_GLITCH * 1.2) : 0; }
    else if (phase === 'tune' || phase === 'lock') { drawStars(fx, 0.9 * (1 - noise)); drawSnow(fx, t); drawReticle(fx, t); g = phase === 'tune' ? 0.3 * Math.exp(-s / 0.9) + 0.45 * Math.exp(-(((s - 0.75) / 0.09) ** 2)) + 0.3 * Math.exp(-(((s - 1.4) / 0.09) ** 2)) : 0; }
    else { drawStars(fx, 0.5); fx.drawImage(title, 0, 0); g = 1.1 * Math.exp(-s / 0.3) + 0.6 * Math.exp(-(((s - 0.5) / 0.11) ** 2)) + 0.45 * Math.exp(-(((s - 0.85) / 0.11) ** 2)) + 0.3 * Math.exp(-(((s - 1.1) / 0.1) ** 2)); if (s > 1.35) g = 0; }
    if (reduced) g = 0;
    if (g > 0.45 && !burstOn) { burstOn = true; hiss({ g: .07, f: 2400, q: 2, hold: .04, r: .12 }); tone(92, { type: 'sawtooth', g: .05, a: .003, hold: .06, r: .08 }); } else if (g < 0.2) burstOn = false; // the glitch crackles
    if (g > 0.02) glitch(Math.min(g, 1.2)); else { ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(frame, 0, 0); }
    if (!reduced) raf = requestAnimationFrame(draw); else ctx.drawImage(frame, 0, 0);
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 100) : ms * SLOW));
  const step = async (ms, fn) => { await wait(ms); if (!done) fn(); };
  const ramp = (ms, fn) => new Promise((res) => {
    if (reduced) { fn(1); return res(); }
    const s = performance.now(); (function f(now) { if (done) return res(); const k = Math.min(1, (now - s) / (ms * SLOW)); fn(k); k < 1 ? requestAnimationFrame(f) : res(); })(s);
  });
  const bar = (k) => '▮'.repeat(Math.round(k * 10)) + '▯'.repeat(10 - Math.round(k * 10));
  const enter = (p) => { ob.dataset.phase = phase = p; t0 = performance.now(); burstOn = false; sceneSound(); if (reduced) draw(t0); };

  function hold() { // the opening waits on its first line for a touch, which lets the sound through; it gives up after a while and goes on in silence
    return new Promise((res) => {
      held = true; heldT = performance.now() - t0;
      release = () => { if (!held) return; held = false; release = null; t0 = performance.now() - heldT; res(); };
      setTimeout(release, 7000);
    });
  }
  function reveal(fast) {
    if (done) return; done = true;
    if (release) release();
    cancelAnimationFrame(raf);
    ['click', 'keydown', 'wheel', 'touchstart'].forEach((ev) => window.removeEventListener(ev, skip, true));
    stopAudio(fast);
    scrollTo({ top: 0, left: 0, behavior: 'instant' });
    ob.classList.add('ob-out'); if (fast) ob.classList.add('ob-fast');
    root.classList.add('booted'); root.classList.remove('boot'); // booted: the hero title is already in place under the wipe
    const end = () => { ob.remove(); scrollTo({ top: 0, left: 0, behavior: 'instant' }); };
    if (reduced) return setTimeout(end, 350);
    ob.addEventListener('animationend', (e) => { if (e.target === ob) end(); });
    setTimeout(end, fast ? 1600 : 4400);
  }
  function skip(e) {
    if (e.target && e.target.closest && e.target.closest('.ob-sound')) return; // the sound toggle is not a skip
    if (e.type === 'keydown' && ['Tab', 'Shift', 'Meta', 'Alt', 'Control'].includes(e.key)) return;
    const onSkip = e.type === 'click' && e.target.closest && e.target.closest('.ob-skip');
    if (armed && !onSkip && e.type !== 'wheel' && e.key !== 'Escape') { // the browser held the sound back: the first touch turns it on instead of skipping
      if (e.type === 'touchstart') return; // the click that follows does it
      armed = false; e.preventDefault(); startAudio(); if (release) release(); return;
    }
    if (e.type === 'wheel' || onSkip) e.preventDefault();
    reveal(true);
  }

  async function run() {
    if (document.prerendering) await new Promise((r) => document.addEventListener('prerenderingchange', r, { once: true }));
    ['click', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, skip, true));
    window.addEventListener('wheel', skip, { capture: true, passive: false });
    ob.hidden = false;
    const btn = ob.querySelector('.ob-skip'); if (btn) btn.focus({ preventScroll: true });
    size(); addEventListener('resize', size); enter('term'); draw(performance.now());
    // sound on by default; where the browser holds it back (resume() then hangs rather than failing), the opening holds on its first line for the touch that frees it
    const termMs = (TERM_END + TERM_GLITCH) * 1000 + 40, firstLine = 900;
    if (soundOn && !reduced) {
      startAudio(); await wait(firstLine);
      if (!ok() && !done && soundOn) { armed = true; label(); await hold(); }
      if (done) return;
      await wait(termMs - firstLine);
    } else await wait(termMs);

    // the terminal types, then tears apart
    if (done) return;
    enter('tune'); status.textContent = 'SEARCHING';
    hiss({ g: .06, f: 300, to: 2400, glide: .9, q: .8, hold: .5, r: .6 });

    // the receiving frame: snow and a wobbling reticle, tuning in; the modem trades two tones underneath
    const T = 1900, s0 = performance.now();
    let said = 'SEARCHING';
    await ramp(T, (k) => {
      tune = k * k * (3 - 2 * k); noise = 1 - tune * 0.92;
      const sec = (performance.now() - s0) / 1000; tc.textContent = 'T+' + pad(sec) + '.' + pad((sec % 1) * 100);
      dec.textContent = 'DECODE ' + bar(k) + ' ' + pad(k * 100, 3) + '%';
      if (ok()) { if (bed) bed.set(.02 + .05 * noise, .15); if (modem) { modem.nodes[0].frequency.setValueAtTime(Math.floor(sec / 0.09) % 2 ? 2200 : 1200, now()); modem.set(.02 * (1 - k), .1); } }
      if (k > 0.34 && said === 'SEARCHING') { said = status.textContent = 'CARRIER FOUND'; tone(420, { g: .05, hold: .06, r: .05 }); tone(630, { t: .09, g: .05, hold: .1, r: .08 }); }
      if (k > 0.62 && said === 'CARRIER FOUND') { said = status.textContent = 'DECODING'; hiss({ g: .03, f: 1800, q: 3, hold: .05, r: .1 }); }
    });
    await step(40, () => {
      enter('lock'); status.textContent = 'OTHER SIGNALS DETECTED'; ob.classList.add('ob-locked');
      if (modem) { modem.off(.1); modem = null; }
      tone(330, { g: .07, to: 660, glide: .28, hold: .3, r: .4 });
      if (ok()) { chord = sustain((G) => [1, 2, 3, 4].map((h) => { const o = ac.createOscillator(); o.frequency.value = 660 * h; const gg = ac.createGain(); gg.gain.value = [1, .3, .12, .06][h - 1]; o.connect(gg); gg.connect(G); return o; })); chord.set(.04, .6); }
    });
    await ramp(460, (k) => { flare = k; noise = 0.08 * (1 - k); });
    if (done) return;

    // the title fights through the glitch until it holds
    await step(100, () => {
      enter('title'); ob.classList.add('ob-title');
      hiss({ g: .13, a: .03, type: 'lowpass', f: 1600, to: 120, glide: .7, hold: .05, r: .8 }); tone(60, { g: .12, a: .03, to: 38, glide: .5, hold: .2, r: .6 }); // the impact under the title, kept soft so it does not startle
      if (chord) { chord.off(.8); chord = null; }
      if (ok()) { pad2 = sustain((G) => [110, 165, 220.5].map((f, i) => { const o = ac.createOscillator(); o.frequency.value = f; const gg = ac.createGain(); gg.gain.value = i ? .5 : 1; o.connect(gg); gg.connect(G); return o; })); setTimeout(() => pad2 && pad2.set(.05, 1.2), 1300 * SLOW); }
    });
    await step(reduced ? 800 : 1950, () => reveal(false));
  }
  run().catch(() => reveal(true)); // and so does any error in the sequence
  setTimeout(() => reveal(true), 40000); // whatever happens, the page is shown within forty seconds
})();
