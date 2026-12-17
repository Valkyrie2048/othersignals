/* The Long Baseline Array: a receiving desk. Sweep the band, bring a signal in, hold it until it locks.
   Every signal is a looping buffer; the desk only changes how much of each one gets through.
   To add a signal: one entry in SIGNALS with a make() that returns samples, or a url to an audio file. */
(() => {
  const root = document.getElementById('array');
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const F0 = 1200, F1 = 1700, SR = 22050, KEY = 'os-array-log-v1', MONO = 'ui-monospace, Menlo, monospace', FALL_HZ = 6000, FALL_POW = 0.6;
  const seeded = (s) => () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

  // ---------- synthesis helpers ----------
  const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
  function tone(b, t0, dur, f, amp = 1) {
    const i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR), ramp = Math.min(0.006 * SR, n / 2);
    for (let i = 0; i < n && i0 + i < b.length; i++) {
      const env = Math.min(1, i / ramp, (n - i) / ramp);
      b[i0 + i] += Math.sin(2 * Math.PI * f * i / SR) * env * amp;
    }
  }
  function norm(b, peak = 0.8) {
    let m = 0; for (let i = 0; i < b.length; i++) m = Math.max(m, Math.abs(b[i]));
    if (m) for (let i = 0; i < b.length; i++) b[i] *= peak / m;
    return b;
  }
  function pips(groups, f, f2) {
    const step = 0.17, gap = 1.1; let t = 0.3;
    const b = buf(groups.reduce((a, g) => a + g * step + gap, 0.6));
    for (const g of groups) { for (let k = 0; k < g; k++) { tone(b, t, 0.075, f); if (f2) tone(b, t, 0.075, f2, 0.6); t += step; } t += gap; }
    return norm(b);
  }
  const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-' };

  function key(text, f) { // a hand key
    const u = 0.075, b = buf(40); let t = 0.4;
    for (const ch of text) {
      if (ch === ' ') { t += u * 7; continue; }
      for (const c of MORSE[ch]) { const d = c === '.' ? u : u * 3; tone(b, t, d, f); t += d + u; }
      t += u * 2;
    }
    return norm(b.subarray(0, Math.ceil((t + 2) * SR)));
  }
  function words(txt) { // words drawn in the spectrum: noise to the ear, a sentence on the waterfall
      const H = 22, font = 'bold 19px ' + MONO, c = document.createElement('canvas'); let g = c.getContext('2d');
      g.font = font; const W = Math.ceil(g.measureText(txt).width) + 16; c.width = W; c.height = H;
      g = c.getContext('2d'); g.font = font; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(txt, 8, H / 2 + 1);
      return paint(c);
    }
  function paint(c) { // anything drawn on a canvas, sent one column at a time
      const W = c.width, H = c.height, g = c.getContext('2d');
      const px = g.getImageData(0, 0, W, H).data, dt = 0.038, n = Math.floor(dt * SR), b = buf(W * dt + 2.4);
      for (let y = 0; y < H; y++) {
        const w = 2 * Math.PI * FALL_HZ * (0.85 - y / (H - 1) * 0.43) ** (1 / FALL_POW) / SR; // spaced so the rows land evenly on the waterfall
        for (let x = 0; x < W; x++) {
          const a = px[(y * W + x) * 4 + 3] / 255; if (a < 0.2) continue; const i0 = x * n;
          for (let i = 0; i < n; i++) b[i0 + i] += a * Math.sin(w * (i0 + i)) * Math.min(1, i / 60, (n - i) / 60);
        }
      }
      return norm(b, 0.7);
    }

  const make = {
    beacon() { const b = buf(2); tone(b, 0.05, 0.14, 1000); tone(b, 1.05, 0.05, 500, 0.5); return norm(b, 0.7); },
    pulsar() {
      const P = 0.714, b = buf(P * 14), r = seeded(3);
      for (let k = 0; k < 14; k++) for (const [off, a] of [[0, 1], [P / 2, 0.22]]) {
        const i0 = Math.floor((k * P + off) * SR);
        for (let i = 0; i < 0.03 * SR && i0 + i < b.length; i++) b[i0 + i] += (r() * 2 - 1) * Math.exp(-i / (0.004 * SR)) * a;
      }
      return norm(b);
    },
    morse: () => key('FIRST LISTEN 1459.2', 800), // the number at the end is where the first unlisted signal sits
    backkey: () => key('1539 ANGLE IS OUR AGE', 700).reverse(), // sent backwards: it only reads with the tape reversed
    unlisted: () => words('WELCOME TO THE WATCH'),
    still: () => words('STILL LISTENING'),
    hydrogen() {
      const L = 12, b = buf(L);
      for (let i = 0; i < b.length; i++) {
        const t = i / SR;
        b[i] = Math.sin(2 * Math.PI * 220 * t) + Math.sin(2 * Math.PI * 221.25 * t) + 0.5 * Math.sin(2 * Math.PI * 330.5 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * t / L));
      }
      return norm(b, 0.6);
    },
    telemetry() {
      // housekeeping data, with the antenna angle in the middle of each burst as three counted groups (1, 3, 5):
      // far too fast to count at full speed, easy at one-eighth
      const b = buf(10.4), r = seeded(11); let t = 0.2;
      const data = (n) => { for (let k = 0; k < n; k++) { tone(b, t, 0.032, 900 + Math.floor(r() * 8) * 140, 0.8); t += 0.035; } };
      for (let c = 0; c < 3; c++) {
        data(26); t += 0.07;
        for (const n of [1, 3, 5]) { for (let k = 0; k < n; k++) { tone(b, t, 0.012, 3200); t += 0.022; } t += 0.09; }
        data(26); t += 0.9;
      }
      return norm(b.subarray(0, Math.ceil(t * SR)), 0.7);
    },
    voices() {
      const b = buf(16), r = seeded(7); let t = 0.3, who = 0;
      const res = (f, bw) => { const q = Math.exp(-Math.PI * bw / SR); return { a1: -2 * q * Math.cos(2 * Math.PI * f / SR), a2: q * q, b0: 1 - q, y1: 0, y2: 0 }; };
      while (t < 14.5) {
        const base = who ? 186 : 112, syl = 3 + Math.floor(r() * 6);
        for (let s = 0; s < syl; s++) {
          const d = 0.11 + r() * 0.17, R = [res(300 + r() * 500, 80), res(900 + r() * 1400, 110)], p = base * (0.88 + r() * 0.26);
          const i0 = Math.floor(t * SR), n = Math.floor(d * SR); let ph = 0;
          for (let i = 0; i < n && i0 + i < b.length; i++) {
            ph += p * (1 + 0.02 * Math.sin(i / SR * 31)) / SR; ph -= Math.floor(ph);
            const src = (2 * ph - 1) * Math.sin(Math.PI * i / n); let y = 0;
            for (const q of R) { const o = q.b0 * src - q.a1 * q.y1 - q.a2 * q.y2; q.y2 = q.y1; q.y1 = o; y += o; }
            b[i0 + i] += y;
          }
          t += d + 0.02 + r() * 0.05;
        }
        t += 0.5 + r() * 0.8; who = 1 - who;
      }
      return norm(b);
    },
    time() { // one tick a second, a long tone every ten
      const b = buf(10);
      for (let k = 0; k < 10; k++) { if (k) tone(b, k, 0.012, 1000); else tone(b, 0, 0.6, 1000, 0.8); }
      return norm(b, 0.7);
    },
    whistlers() { // lightning, stretched into falling notes
      const b = buf(13), r = seeded(21);
      for (const t0 of [0.4, 2.9, 3.5, 6.8, 9.1, 9.5, 10.2]) {
        const i0 = Math.floor(t0 * SR), d = 0.9 + r() * 0.9, n = Math.floor(d * SR), top = 4200 + r() * 1200, a = 0.5 + r() * 0.5; let ph = 0;
        for (let i = 0; i < 0.004 * SR; i++) b[i0 + i] += (r() * 2 - 1) * 0.5 * a; // the stroke itself
        for (let i = 0; i < n && i0 + i < b.length; i++) {
          const x = i / n; ph += (500 + (top - 500) * Math.exp(-x * 3.2)) / SR;
          b[i0 + i] += Math.sin(2 * Math.PI * ph) * a * Math.min(1, x * 30) * (1 - x) ** 1.5;
        }
      }
      return norm(b, 0.7);
    },
    picture() { // the test card: a ringed world, three stars and corner marks
      const W = 150, H = 32, c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 2;
      for (const [x, y] of [[4, 2], [W - 12, 2], [4, H - 4], [W - 12, H - 4]]) g.fillRect(x, y, 8, 2);
      g.save(); g.translate(W / 2, H / 2); g.scale(0.68, 1); // a column is wider than a row on the waterfall
      g.beginPath(); g.arc(0, 0, 9, 0, 7); g.stroke();
      g.rotate(-0.3); g.beginPath(); g.ellipse(0, 0, 22, 4.5, 0, 0.35, Math.PI - 0.35); g.stroke();
      g.beginPath(); g.ellipse(0, 0, 22, 4.5, 0, Math.PI + 0.9, Math.PI * 2 - 0.9); g.stroke(); g.restore();
      for (const [x, y] of [[28, 8], [44, 23], [118, 7]]) g.fillRect(x, y, 3, 3);
      const b = paint(c), out = buf(b.length / SR + 1.2); out.set(b); tone(out, b.length / SR - 2.2, 0.25, 1200, 0.25); return out;
    },
    storm() { // radio storms on a gas giant: slow swells of hiss
      const L = 14, b = buf(L), r = seeded(17); let lp = 0, lp2 = 0;
      const swell = [[0.5, 2.2, 1], [3.4, 1.4, 0.6], [5.6, 3, 0.9], [9.3, 1.1, 0.5], [10.8, 2.6, 1]];
      for (let i = 0; i < b.length; i++) {
        const t = i / SR; let env = 0.04;
        for (const [a, d, v] of swell) if (t > a && t < a + d) env += v * Math.sin(Math.PI * (t - a) / d) ** 2 * (0.75 + 0.25 * Math.sin(t * 23));
        const w = r() * 2 - 1; lp += 0.25 * (w - lp); lp2 += 0.02 * (w - lp2); b[i] = (lp - lp2) * env;
      }
      return norm(b, 0.75);
    },
    ranging() { // a sweep goes out; a moment later, fainter, it comes back
      const L = 4, b = buf(L);
      for (const [t0, a] of [[0.2, 1], [1.55, 0.28]]) {
        const i0 = Math.floor(t0 * SR), n = Math.floor(0.45 * SR); let ph = 0;
        for (let i = 0; i < n; i++) { const x = i / n; ph += (600 + 3000 * x) / SR; b[i0 + i] += Math.sin(2 * Math.PI * ph) * a * Math.min(1, x * 40, (1 - x) * 40); }
      }
      return norm(b, 0.7);
    },
    carrier() { // a bare carrier, wavering and fading; the loop closes on a whole number of cycles
      const L = 8, b = buf(L);
      for (let i = 0; i < b.length; i++) {
        const t = i / SR, w = 2 * Math.PI * t / L;
        b[i] = Math.sin(2 * Math.PI * 520 * t - 6 * L * Math.cos(w)) * (0.55 + 0.45 * Math.cos(w * 2 + 1));
      }
      return norm(b, 0.6);
    },
    primes: () => pips([2, 3, 5, 7, 11], 440),
    answer: () => pips([13, 17, 19], 330, 495),
    breathing() {
      const L = 5.2, b = buf(L * 3), r = seeded(5); let lp = 0;
      for (let i = 0; i < b.length; i++) {
        const t = (i / SR) % L; let env = 0, a = 0.05;
        if (t < 2) { env = Math.sin(Math.PI * t / 2) ** 2; a = 0.09; }
        else if (t > 2.4 && t < 4.8) { env = 0.8 * Math.sin(Math.PI * (t - 2.4) / 2.4) ** 2; a = 0.035; }
        lp += a * ((r() * 2 - 1) - lp); b[i] = lp * env;
      }
      return norm(b, 0.75);
    },
  };

  // ---------- the band ----------
  const SIGNALS = [
    { id: 'beacon', f: 1250.0, pol: 90, peak: 1, cls: 'Calibration', name: 'Survey beacon', note: 'The Survey’s own calibration beacon. If you can hear this, the desk works.' },
    { id: 'pulsar', f: 1318.4, pol: 40, peak: .7, cls: 'Timing source', name: 'The clock', note: 'A dead star turning 1.4 times a second. The Survey sets its clocks by it.' },
    { id: 'morse', f: 1365.2, pol: 120, peak: .6, cls: 'Hand key', name: 'Practice key', note: 'A first-year at Marker Hill, practising by hand on the night watch. The message ends with a number. <a href="key-card/">Open the key card</a>.' },
    { id: 'hydrogen', f: 1420.4, pol: null, peak: .85, w: .7, cls: 'Natural', name: 'The hydrogen line', note: '1420.4 MHz. Not a transmission. The sound the sky makes on its own.' },
    { id: 'telemetry', f: 1471.7, pol: 10, peak: .55, cls: 'Telemetry', name: 'Housekeeping', note: 'Routine telemetry from a Survey observatory, four hours old when it arrives. Each burst carries an antenna angle as three counts, too fast to follow at full speed.' },
    { id: 'voices', f: 1522.9, pol: 150, peak: .4, cls: 'Voice', name: 'Two voices', note: 'Two voices, taking turns. The language is not in the Survey’s index.' },
    { id: 'music', f: 1586.3, pol: 65, peak: .5, cls: 'Music', name: 'It Was Already Here', note: 'Music, origin unlisted. The Phase Field Orchestra.', url: root.dataset.music },
    { id: 'primes', f: 1633.1, pol: 100, peak: .35, cls: 'Unresolved', name: 'The count', note: 'Pulses in groups: 2, 3, 5, 7, 11. Then it starts again. Source unresolved.' },
    { id: 'breathing', f: 1688.8, pol: 25, peak: .3, cls: 'Unidentified', name: 'Weather', note: 'Slow and regular. No carrier, no identifier. The Survey lists it as weather.' },
    { id: 'backkey', f: 1609.5, pol: 80, peak: .45, cls: 'Hand key', name: 'The other key', note: 'A steady hand, but nothing it sends makes sense. The recorder can run a tape backwards.' },
    { id: 'answer', f: 1297.3, pol: 170, peak: .3, cls: 'Not in catalogue', name: '13, 17, 19', note: 'This channel was empty until you had logged the others. It carries on where the count stopped.', after: true },
    { id: 'unlisted', f: 1459.2, pol: 135, peak: .5, w: .25, cls: 'Unlisted', name: 'The class signal', note: 'Not in the catalogue. Every class at Marker Hill hides one signal on the band for the class after it. Read it on the waterfall.', hidden: true },
    { id: 'still', f: 1539.0, pol: 165, peak: .5, w: .25, cls: 'Unlisted', name: 'The standing signal', note: 'Not in the catalogue. The Survey has kept this one on the air longer than anyone can say why. Read it on the waterfall.', hidden: true },
    { id: 'time', f: 1222.0, pol: 60, peak: .6, cls: 'Time service', name: 'The hour', note: 'The Survey’s time service. One tick a second and a long tone every ten, for every ship and station that keeps Survey time.' },
    { id: 'whistlers', f: 1341.6, pol: null, peak: .45, w: .5, cls: 'Natural', name: 'Whistlers', note: 'Lightning on the far side of a world, drawn out into falling notes on the way here. The waterfall shows them falling.' },
    { id: 'picture', f: 1396.8, pol: 30, peak: .45, cls: 'Picture', name: 'The test card', note: 'A picture, sent one line at a time. The same one every night, to prove the line is good. The ear hears a warble. The waterfall draws it.' },
    { id: 'storm', f: 1498.3, pol: 145, peak: .4, cls: 'Natural', name: 'Storm surf', note: 'Radio storms on a gas giant, breaking like surf on a beach nobody will ever stand on.' },
    { id: 'ranging', f: 1561.4, pol: 110, peak: .5, cls: 'Ranging', name: 'The long way round', note: 'The Survey measuring the distance to a far relay. The sweep goes out. A moment later, fainter, it comes back.' },
    { id: 'carrier', f: 1661.7, pol: 75, peak: .3, cls: 'Carrier only', name: 'The old carrier', note: 'A bare carrier, wavering a little. Whatever it once carried stopped long ago, and nobody has switched it off.' },
  ];
  SIGNALS.forEach((s, i) => { s.no = 'LBA-' + String(i + 1).padStart(2, '0'); s.w = s.w || 0.35; });
  let logged = {};
  try { logged = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const base = SIGNALS.filter((s) => !s.after && !s.hidden);
  const open = (s) => (s.hidden ? !!logged[s.id] : !s.after || base.every((b) => logged[b.id])); // has a memory light
  const live = (s) => s.hidden || open(s); // is on the air; a hidden signal shows no peak until the antenna angle is right

  // ---------- controls and state ----------
  // Nothing is laid over the photograph except light. The display draws only what glows, blended onto the real glass;
  // the lamp, the screen and the pad in the picture are the controls.
  const T = { f: F0, pol: 90 };
  const el = { cap: $('.lba-cap'), status: $('.lba-status'), scopeC: $('#lba-scope'), room: $('.lba-room'), plate: $('.lba-plate'), lamp: $('.lba-lamp'), touch: $('.lba-touch') };
  let ctx = null, master, analyser, staticG, on = false, starting = false, hold = 0, t0 = 0, wave = null, spec = null, used = false, drag = null, view = 'trace', speed = 1, rev = false;
  const ui = { strength: 0, clarity: 0, text: 'Desk off', got: false, hold: 0 };
  const tune = (v) => { T.f = Math.min(F1, Math.max(F0, Math.round(v * 100) / 100)); };
  const angleOut = root.querySelector('[data-angle]');
  const turn = (v) => { T.pol = ((Math.round(v) % 180) + 180) % 180; if (angleOut) angleOut.textContent = String(T.pol).padStart(3, '0') + '\u00B0'; };
  // The recorder: a second way of looking (the waterfall) and a tape speed.
  const SPEEDS = { 1: '1×', 0.5: '½', 0.25: '¼', 0.125: '⅛' };
  const keys = () => root.querySelectorAll('.lba-keys [data-key]').forEach((b) => {
    const k = b.dataset.key;
    b.textContent = k === 'view' ? (view === 'fall' ? 'Trace' : 'Waterfall') : k === 'speed' ? 'Speed ' + SPEEDS[speed] : rev ? 'Reversed' : 'Reverse';
    b.setAttribute('aria-pressed', k === 'view' ? view === 'fall' : k === 'speed' ? speed !== 1 : rev);
  });
  const setView = (v) => { view = v === 'fall' ? 'fall' : 'trace'; keys(); };
  const setSpeed = (v) => { speed = SPEEDS[v] ? v : 1; if (ctx) for (const s of SIGNALS) if (s.src) s.src.playbackRate.setTargetAtTime(speed, ctx.currentTime, 0.05); keys(); };
  const setRev = (v) => { // run every tape the other way: swap each source for one playing a reversed copy
    rev = !!v;
    if (ctx) for (const s of SIGNALS) if (s.src) {
      if (rev && !s.rab) { s.rab = ctx.createBuffer(1, s.ab.length, s.ab.sampleRate); s.rab.getChannelData(0).set(Float32Array.from(s.ab.getChannelData(0)).reverse()); }
      try { s.src.stop(); } catch (e) {}
      const n = ctx.createBufferSource(); n.buffer = rev ? s.rab : s.ab; n.loop = true; n.playbackRate.value = speed; n.connect(s.lp); n.start(); s.src = n;
    }
    keys();
  };
  const press = (k) => { if (!on) return; used = true; k === 'view' ? setView(view === 'fall' ? 'trace' : 'fall') : k === 'speed' ? setSpeed(speed > 0.125 ? speed / 2 : 1) : setRev(!rev); };
  let shown = null;
  function caption(s) {
    if (s === shown) return; shown = s;
    el.cap.classList.toggle('show', !!s);
    if (s) el.cap.innerHTML = `<span>${s.k || `${s.no} · ${s.f.toFixed(1)} MHz · ${s.cls}`}</span><strong>${s.name}</strong><p>${(flat && s.m) || s.note}</p>`;
  }
  // What to do next, said plainly, and which object in the room it means.
  const GUIDE = {
    wake: { cue: 'lamp', k: 'To begin', name: 'Wake the receiver', note: 'Press the glowing amber lamp on the front of the receiver.', m: 'Press the amber Power button.' },
    find: { cue: 'screen', k: 'Tuning', name: 'Find a signal', note: 'Roll the mouse wheel over the screen, or drag it, to move along the band. Every peak on the top line is a signal: bring one under the amber marker, or click a peak to jump to it.', m: 'Drag the dial under the screen to move along the band. Every peak on the top line is a signal: tap one to jump to it.' },
    near: { cue: 'screen', k: 'Tuning', name: 'Nearly there', note: 'A little further, slowly. Pause on it and the receiver pulls itself onto the signal.' },
    pad: { cue: 'pad', k: 'Sharpening', name: 'Something is here', note: 'It is smeared. Press and hold − or + on the pad to turn the antenna until the sound clears.', m: 'It is smeared. Press and hold − or + to turn the antenna until the sound clears.' },
    rec: { cue: '', k: 'The recorder', name: 'Three more keys', note: 'VIEW shows a signal as a picture. TAPE runs it backwards. SPEED slows it down. Some signals only make sense that way.', m: 'Waterfall shows a signal as a picture. Reverse runs it backwards. Speed slows it down. Some signals only make sense that way.' },
    hold: { cue: '', k: 'Locking', name: 'Hold it there', note: 'Keep still while the receiver locks on.' },
  };
  let cue = '';
  // The level: remembered between visits. M mutes; [ and ] step it.
  let vol = 0.75, muted = false;
  try { const v = JSON.parse(localStorage.getItem('os-array-vol')); if (v) { vol = Math.min(1, Math.max(0, +v.vol || 0)); if (vol < 0.05) vol = 0.75; } } catch (e) {} // the level is remembered, a mute is not: every visit starts with sound on
  const applyVol = () => {
    if (ctx && master) master.gain.setTargetAtTime(on && !muted ? vol : 0, ctx.currentTime, 0.08);
    const m = root.querySelector('.lba-mute'), r = root.querySelector('.lba-level');
    if (m) m.setAttribute('aria-pressed', muted);
    if (r) { r.value = Math.round(vol * 100); r.style.setProperty('--lv', Math.round(vol * 100) + '%'); }
    try { localStorage.setItem('os-array-vol', JSON.stringify({ vol, muted })); } catch (e) {}
  };
  applyVol();
  root.querySelector('.lba-level')?.addEventListener('input', (e) => { vol = e.target.value / 100; if (vol > 0) muted = false; applyVol(); });
  root.querySelector('.lba-mute')?.addEventListener('click', () => { muted = !muted; applyVol(); });

  async function start() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; analyser = ctx.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.15; analyser.minDecibels = -82; analyser.maxDecibels = -28;
    master.connect(analyser); master.connect(ctx.destination);
    wave = new Uint8Array(analyser.fftSize); spec = new Uint8Array(analyser.frequencyBinCount);
    const nb = ctx.createBuffer(1, SR * 3, SR), nd = nb.getChannelData(0), r = seeded(1);
    for (let i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
    staticG = ctx.createGain(); staticG.gain.value = 0;
    ns.connect(hp); hp.connect(staticG); staticG.connect(master); ns.start();
    for (const [f, g] of [[55, 0.05], [110, 0.018]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = f; og.gain.value = g; o.connect(og); og.connect(master); o.start(); }
    const air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 180; const ag = ctx.createGain(); ag.gain.value = 0.25;
    ns.connect(air); air.connect(ag); ag.connect(master);
    for (const s of SIGNALS) {
      let ab = null;
      try {
        if (s.url) ab = await ctx.decodeAudioData(await (await fetch(s.url)).arrayBuffer());
        else { const d = make[s.id](); ab = ctx.createBuffer(1, d.length, SR); ab.getChannelData(0).set(d); }
      } catch (e) { continue; }
      const src = ctx.createBufferSource(); src.buffer = ab; src.loop = true;
      s.lp = ctx.createBiquadFilter(); s.lp.type = 'lowpass'; s.lp.frequency.value = 500;
      s.g = ctx.createGain(); s.g.gain.value = 0;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 7 + (s.f % 5); s.trem = ctx.createGain(); s.trem.gain.value = 0;
      lfo.connect(s.trem); s.trem.connect(s.g.gain); lfo.start();
      src.connect(s.lp); s.lp.connect(s.g); s.g.connect(master); src.start(); s.src = src; s.ab = ab;
    }
  }

  const tell = (k, i) => document.dispatchEvent(new CustomEvent('os-count', { detail: [k, i] })); // anonymous totals, see count.js
  async function power() {
    if (starting) return;
    approach();
    if (!ctx) { tell('array', 'start'); starting = true; await start(); starting = false; }
    on = !on;
    if (on) await ctx.resume();
    applyVol();
    root.querySelectorAll('.lba-lamp, .lba-power').forEach((b) => b.setAttribute('aria-pressed', on)); root.classList.toggle('on', on);
  }

  function state() {
    let best = null;
    for (const s of SIGNALS) {
      s.prox = 0; s.clar = 0; s.pm = 1;
      if (!live(s)) continue;
      s.prox = Math.exp(-(((T.f - s.f) / s.w) ** 2));
      s.pm = s.pol === null ? 1 : Math.cos((T.pol - s.pol) * Math.PI / 180) ** 2;
      if (s.hidden) { s.pm **= 4; s.prox *= s.pm; }
      s.clar = s.prox * (0.15 + 0.85 * s.pm);
      if (!best || s.clar > best.clar) best = s;
    }
    return { f: T.f, best };
  }

  function frame() {
    requestAnimationFrame(frame);
    const { f, best } = state();
    ui.strength = on ? Math.max(...SIGNALS.map((s) => s.prox)) : 0; ui.clarity = on ? best.clar : 0;
    let text = 'Desk off'; ui.got = false; ui.hold = 0;
    if (on && ctx) {
      const t = ctx.currentTime;
      staticG.gain.setTargetAtTime(0.3 * (1 - 0.9 * ui.clarity), t, 0.06);
      for (const s of SIGNALS) if (s.g) {
        const g = s.prox * (0.3 + 0.7 * s.pm) * 0.9;
        s.g.gain.setTargetAtTime(g, t, 0.06); s.trem.gain.setTargetAtTime(g * (1 - s.pm) * 0.8, t, 0.06);
        s.lp.frequency.setTargetAtTime(500 + s.clar * s.clar * 9000, t, 0.06);
      }
      if (ui.clarity > 0.86 && best.g) {
        if (!t0) t0 = performance.now(); hold = (performance.now() - t0) / 1000;
        if (!logged[best.id] && hold > 2.5) { logged[best.id] = 1; tell('signal', best.id); try { localStorage.setItem(KEY, JSON.stringify(logged)); } catch (e) {} }
      } else { hold = 0; t0 = 0; }
      ui.got = ui.clarity > 0.86 && !!logged[best.id];
      ui.hold = ui.got ? 1 : Math.min(1, hold / 2.5);
      text = ui.got ? 'LOCKED' : ui.clarity > 0.86 ? 'HOLDING' : ui.strength > 0.25 ? 'SIGNAL' : 'NOISE';
    }
    if (text !== ui.text) { ui.text = text; el.status.textContent = ui.got ? `Locked: ${best.name}` : text; }
    let step = null;
    if (!on) step = GUIDE.wake;
    else if (ui.got) step = best;
    else if (ui.clarity > 0.86) step = GUIDE.hold;
    else if (Object.keys(logged).length < 3) {
      const near = SIGNALS.reduce((a, s) => (s.prox > a.prox ? s : a));
      step = near.prox < 0.3 ? (Object.keys(logged).length ? GUIDE.rec : GUIDE.find) : near.pm < 0.75 ? GUIDE.pad : GUIDE.near;
    }
    caption(step);
    const c = step && step.cue || '';
    if (c !== cue) { cue = c; root.dataset.cue = c; }
    draw(f);
  }

  // ---------- the display ----------
  // Two layouts of the same display: wide, projected onto the glass in the photograph; flat, a taller screen for phones.
  let CW, CH, BAND, MAIN, PIP, BARS, KEYS, WH, flat = null;
  const wf = document.createElement('canvas');
  function geom(f) {
    flat = f;
    if (flat) { CW = 440; CH = 300; BAND = [74, 104]; MAIN = [118, 276]; PIP = { x: 22, y: 52, w: 9, h: 8, gap: 4 }; BARS = { x: 290, y: 54, w: 38, step: 44 }; }
    else { CW = 880; CH = 250; BAND = [48, 84]; MAIN = [96, 226]; PIP = { x: 392, y: 22, w: 10, h: 8, gap: 4 }; BARS = { x: 670, y: 34, w: 58, step: 64 }; }
    KEYS = { view: [12, 178], rev: [CW - 268, CW - 150], speed: [CW - 138, CW - 12] }; WH = MAIN[1] - MAIN[0];
    wf.width = CW; wf.height = WH; el.scopeC.width = CW * 2; el.scopeC.height = CH * 2; shown = null;
  }
  function trace(g, y0, y1, lo, hi, sigma, lw) {
    g.strokeStyle = '#8fe6f4'; g.lineWidth = lw; g.shadowColor = '#4fd0e6'; g.shadowBlur = lw * 5; g.beginPath();
    for (let x = 0; x <= CW; x += 2) {
      const fx = lo + x / CW * (hi - lo); let y = 0.04 + Math.random() * 0.05;
      for (const s of SIGNALS) if (live(s) && s.g) y += s.peak * (s.hidden ? s.pm : 1) * (0.55 + 0.45 * s.pm) * Math.exp(-(((fx - s.f) / (sigma || s.w)) ** 2)) * 0.8;
      const py = y1 - Math.min(1, y) * (y1 - y0);
      x ? g.lineTo(x, py) : g.moveTo(x, py);
    }
    g.stroke(); g.shadowBlur = 0;
  }
  let wfT = 0, wfAcc = 0;
  function fallStep() { // one new strip of spectrum on the right; time runs left to right, about twelve seconds across
    const now = performance.now(); wfAcc += wfT ? (now - wfT) * 0.073 * CW / 880 : 0; wfT = now;
    const dx = Math.min(CW, Math.floor(wfAcc)); if (!dx) return; wfAcc -= dx;
    const w = wf.getContext('2d'); w.globalCompositeOperation = 'copy'; w.drawImage(wf, -dx, 0); w.globalCompositeOperation = 'source-over';
    analyser.getByteFrequencyData(spec); const top = ctx.sampleRate / 2;
    for (let y = 0; y < WH; y++) {
      const v = spec[Math.min(spec.length - 1, Math.round(FALL_HZ * (1 - y / WH) ** (1 / FALL_POW) / top * spec.length))] / 255;
      if (v < 0.08) continue; w.fillStyle = `rgba(150,232,246,${(v ** 2.2).toFixed(3)})`; w.fillRect(CW - dx, y, dx, 1);
    }
  }
  function softKey(g, x0, x1, label, lit) {
    g.strokeStyle = lit ? '#ffb35c' : 'rgba(150,200,220,.55)'; g.lineWidth = 1; g.strokeRect(x0 + .5, MAIN[1] + 3.5, x1 - x0, 18);
    g.fillStyle = lit ? '#ffb35c' : 'rgba(190,225,238,.9)'; g.font = '13px ' + MONO; g.textAlign = 'center'; g.fillText(label, (x0 + x1) / 2, MAIN[1] + 17);
  }
  function draw(f) {
    const g = el.scopeC.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, CW, CH); g.textAlign = 'left';
    if (!on) { g.fillStyle = 'rgba(116,213,230,.5)'; g.font = '16px ' + MONO; g.fillText('STANDBY', 24, 36); return; }
    g.fillStyle = '#ffb35c'; g.shadowColor = '#f2a54a'; g.shadowBlur = 10; g.font = '600 32px ' + MONO; g.fillText(f.toFixed(2), 22, 38); g.shadowBlur = 0;
    g.fillStyle = 'rgba(170,215,230,.85)'; g.font = '13px ' + MONO; g.fillText('MHz', 186, 38); g.fillText('ANGLE ' + String(T.pol).padStart(3, '0') + '°', 250, 38);
    const list = SIGNALS.filter(open);
    list.forEach((s, i) => { const x = PIP.x + i * (PIP.w + PIP.gap);
      if (logged[s.id]) { g.fillStyle = '#ffb35c'; g.shadowColor = '#f2a54a'; g.shadowBlur = 8; g.fillRect(x, PIP.y, PIP.w, PIP.h); g.shadowBlur = 0; }
      else { g.strokeStyle = 'rgba(150,200,220,.45)'; g.lineWidth = 1; g.strokeRect(x + .5, PIP.y + .5, PIP.w - 1, PIP.h - 1); } });
    g.textAlign = 'right'; g.fillStyle = ui.got ? '#ffb35c' : '#8fe6f4'; g.font = '14px ' + MONO; g.fillText(ui.text, CW - 24, 26);
    [[ui.strength, '#8fe6f4'], [ui.clarity, '#8fe6f4'], [ui.hold, '#ffb35c']].forEach(([v, c], i) => {
      const bx = BARS.x + i * BARS.step; g.fillStyle = 'rgba(150,200,220,.22)'; g.fillRect(bx, BARS.y, BARS.w, 4); g.fillStyle = c; g.fillRect(bx, BARS.y, BARS.w * v, 4); });
    // the whole band, small
    trace(g, BAND[0], BAND[1], F0, F1, 2.2, 1.1);
    const mx = (f - F0) / (F1 - F0) * CW;
    g.fillStyle = '#ffb35c'; g.fillRect(mx - 1, BAND[0] - 2, 2, BAND[1] - BAND[0] + 4);
    for (const s of SIGNALS) if (logged[s.id]) g.fillRect((s.f - F0) / (F1 - F0) * CW - 1, BAND[1] + 2, 2, 3);
    g.fillStyle = 'rgba(150,200,220,.18)'; g.fillRect(0, BAND[1] + 7, CW, 1);
    // close view, eight megahertz wide
    if (analyser) fallStep();
    if (!flat) { softKey(g, KEYS.view[0], KEYS.view[1], view === 'fall' ? 'VIEW · WATERFALL' : 'VIEW · TRACE', view === 'fall');
      softKey(g, KEYS.rev[0], KEYS.rev[1], rev ? 'TAPE · REV' : 'TAPE · FWD', rev);
      softKey(g, KEYS.speed[0], KEYS.speed[1], 'SPEED · ' + SPEEDS[speed], speed !== 1); }
    if (view === 'fall') {
      g.drawImage(wf, 0, MAIN[0], CW, WH);
      g.fillStyle = 'rgba(170,215,230,.6)'; g.font = '11px ' + MONO; g.textAlign = 'center'; g.fillText('TIME  \u2192', CW / 2, CH - 8);
    } else {
    g.strokeStyle = 'rgba(150,200,220,.16)'; g.lineWidth = 1; g.fillStyle = 'rgba(170,215,230,.7)'; g.font = '11px ' + MONO; g.textAlign = 'center'; g.beginPath();
    for (let m = Math.ceil(f - 4); m < f + 4; m++) { const x = (m - (f - 4)) / 8 * CW; g.moveTo(x, MAIN[0]); g.lineTo(x, MAIN[1]); if (flat ? x > 14 && x < CW - 14 : x > KEYS.view[1] + 16 && x < KEYS.rev[0] - 16) g.fillText(m, x, CH - 8); }
    g.stroke();
    if (analyser) {
      analyser.getByteTimeDomainData(wave);
      g.strokeStyle = 'rgba(220,240,250,.45)'; g.lineWidth = 1.1; g.beginPath();
      for (let i = 0; i < wave.length; i += 2) { const px = i / wave.length * CW, py = MAIN[0] + 26 + (wave[i] - 128) / 128 * 34; i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke();
    }
    trace(g, MAIN[0] + 44, MAIN[1], f - 4, f + 4, 0, 2.2);
    g.fillStyle = 'rgba(255,179,92,.9)'; g.fillRect(CW / 2 - .75, MAIN[0], 1.5, MAIN[1] - MAIN[0]);
    }
    if ((cue === 'screen' || cue === 'pad') && !drag) {
      const a = 0.68 + 0.3 * Math.sin(performance.now() / 380);
      g.textAlign = 'center'; g.fillStyle = `rgba(170,215,230,${a.toFixed(2)})`; g.font = '600 15px ' + MONO;
      g.fillText(cue === 'pad' ? (flat ? 'HOLD  \u2212  OR  +' : 'HOLD  \u2212  OR  +  ON THE PAD') : flat ? '\u25C0   DRAG THE DIAL   \u25B6' : '\u25C0   SCROLL OR DRAG TO TUNE   \u25B6', CW / 2, MAIN[0] + 78);
    }
  }

  // ---------- the room ----------
  const IMG = { w: 1672, h: 941 }, QUAD = [[464, 407], [1019, 388], [1028, 537], [476, 561]], PAD = [[750, 699], [989, 661], [1140, 732], [877, 776]];
  const face = root.querySelector('.lba-face');
  function homography(w, h, quad) { // maps a w-by-h rectangle onto four corners in the photograph
    const src = [[0, 0], [w, 0], [w, h], [0, h]], A = [], B = [];
    for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = quad[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(u, v); }
    for (let c = 0; c < 8; c++) {
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
      for (let r = 0; r < 8; r++) if (r !== c) { const m = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= m * A[c][k]; B[r] -= m * B[c]; }
    }
    const m = B.map((b, i) => b / A[i][i]);
    return `matrix3d(${m[0]},${m[3]},0,${m[6]},${m[1]},${m[4]},0,${m[7]},0,0,1,0,${m[2]},${m[5]},0,1)`;
  }
  function project() { // the glass onto the lit area, the pad face onto the keypad
    el.scopeC.style.transform = homography(CW, CH, QUAD);
    if (face) face.style.transform = homography(400, 400, PAD);
  }
  let near = false; root.classList.add('far');
  const wideEl = $('.lba-wide'), WIDE = { k: 0.19, x: 337, y: 466 };
  function approach() { if (near) return; near = true; root.classList.add('zoom'); root.classList.remove('far'); layout(); setTimeout(() => root.classList.remove('zoom'), 5200); }
  function layout() {
    const narrow = root.clientWidth < 860; if (narrow !== flat) geom(narrow);
    if (flat) { el.plate.style.transform = ''; el.plate.style.clipPath = ''; el.scopeC.style.transform = ''; if (face) face.style.transform = ''; return; }
    project();
    const W = el.room.clientWidth, wide = W >= 860, H = wide ? el.room.clientHeight : W * 0.625, fx = !near ? [0, IMG.w, 0, IMG.h] : wide ? [230, 1380, 200, 800] : [395, 1165, 330, 800]; // the whole room until the desk is woken, then the camera moves in
    const s = Math.max(Math.min(W / (fx[1] - fx[0]), H / (fx[3] - fx[2])), W / IMG.w, H / IMG.h);
    const tx = Math.min(0, Math.max(W - IMG.w * s, W / 2 - (fx[0] + fx[1]) / 2 * s)), ty = Math.min(0, Math.max(H - IMG.h * s, H / 2 - (fx[2] + fx[3]) / 2 * s));
    // Two photographs of the same receiver, treated as one camera move: WIDE maps a point on the close photograph
    // to where the same point sits in the wide one, so both layers travel together and can dissolve mid-move.
    if (!near) {
      const s0 = Math.max(W / IMG.w, H / IMG.h), x0 = (W - IMG.w * s0) / 2, y0 = (H - IMG.h * s0) / 2;
      if (wideEl) wideEl.style.transform = `translate(${x0}px,${y0}px) scale(${s0})`;
      el.plate.style.transform = `translate(${x0 + s0 * WIDE.x}px,${y0 + s0 * WIDE.y}px) scale(${s0 * WIDE.k})`; el.plate.style.clipPath = ''; return;
    }
    if (wideEl) wideEl.style.transform = `translate(${tx - s / WIDE.k * WIDE.x}px,${ty - s / WIDE.k * WIDE.y}px) scale(${s / WIDE.k})`;
    el.plate.style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
    el.plate.style.clipPath = wide ? '' : `inset(0 0 ${Math.max(0, IMG.h - (H - ty) / s)}px 0)`;
  }

  // ---------- hands ----------
  root.querySelectorAll('.lba-lamp, .lba-power').forEach((b) => b.addEventListener('click', power));
  const beginB = $('.lba-begin button'); if (beginB) beginB.addEventListener('click', () => { if (!on) power(); });
  el.room.addEventListener('click', (e) => { if (!near && !flat && !on && !e.target.closest('.lba-lamp, canvas, button, input, a')) power(); }); // from across the room, anywhere wakes the desk
  const at = (e) => { const r = el.scopeC.getBoundingClientRect(), c = el.scopeC; return { x: e.offsetX * CW / c.clientWidth, y: e.offsetY * CH / c.clientHeight, k: CW / r.width }; };
  el.scopeC.addEventListener('pointerdown', (e) => {
    if (!on) { power(); return; }
    const p = at(e); used = true;
    const list = SIGNALS.filter(open), i = Math.floor((p.x - PIP.x + PIP.gap / 2) / (PIP.w + PIP.gap));
    if (Math.abs(p.y - PIP.y - 4) < 18 && i >= 0 && i < list.length && p.x >= PIP.x - 4) { const s = list[i]; if (logged[s.id]) { tune(s.f); if (s.pol !== null) turn(s.pol); } return; }
    if (!flat && p.y > MAIN[1] + 2) { if (p.x < KEYS.view[1] + 10) press('view'); else if (p.x > KEYS.speed[0] - 6) press('speed'); else if (p.x > KEYS.rev[0] - 6) press('rev'); return; }
    el.scopeC.setPointerCapture(e.pointerId);
    drag = p.y < BAND[1] + 8 ? { coarse: true } : { x: e.clientX, f: T.f, k: p.k };
    if (drag.coarse) tune(Math.round((F0 + p.x / CW * (F1 - F0)) * 2) / 2);
  });
  el.scopeC.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (drag.coarse) tune(Math.round((F0 + at(e).x / CW * (F1 - F0)) * 2) / 2);
    else tune(drag.f - (e.clientX - drag.x) * drag.k / CW * 8); // pull the trace under the marker, like a chart
  });
  const drop = () => { if (drag) rest(); drag = null; };
  el.scopeC.addEventListener('pointerup', drop); el.scopeC.addEventListener('pointercancel', drop);
  // The wheel tunes: a slow roll is fine, a fast one covers the band. When the hand stops near a signal the receiver pulls onto it.
  let acc = 0, settle = null, glide = null, vel = 0, velT = 0;
  const pull = () => {
    let s = null; for (const x of SIGNALS) if (live(x) && Math.abs(x.f - T.f) < 0.3 && (!x.hidden || x.prox > 0.3) && (!s || Math.abs(x.f - T.f) < Math.abs(s.f - T.f))) s = x;
    if (!s) return;
    glide = setInterval(() => { const d = s.f - T.f; if (drag || Math.abs(d) < 0.03) { if (!drag) tune(s.f); clearInterval(glide); glide = null; } else tune(T.f + d * 0.4); }, 40);
  };
  const rest = () => { clearTimeout(settle); if (glide) { clearInterval(glide); glide = null; } settle = setTimeout(pull, 350); };
  el.scopeC.addEventListener('wheel', (e) => {
    if (!on) return; e.preventDefault(); used = true;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const px = e.deltaMode ? d * 33 : d, now = performance.now();
    vel = vel * Math.exp(-(now - velT) / 200) + Math.abs(px); velT = now; // keep rolling and it speeds up
    acc += px * (e.shiftKey ? 0.0003 : 0.0015 * (1 + Math.min(40, (vel / 150) ** 2)));
    const step = Math.round(acc * 100) / 100; if (step) { tune(T.f + step); acc -= step; }
    rest();
  }, { passive: false });
  root.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === ' ' || k === 'Enter') { if (e.target === el.scopeC) { e.preventDefault(); power(); } return; }
    if (!on) return;
    if (k === 'w' || k === 's' || k === 'r') { press(k === 'w' ? 'view' : k === 's' ? 'speed' : 'rev'); return; }
    if (k === 'm') { muted = !muted; applyVol(); return; }
    if (k === '[' || k === ']') { vol = Math.min(1, Math.max(0, Math.round((vol + (k === ']' ? 0.05 : -0.05)) * 20) / 20)); muted = false; applyVol(); e.preventDefault(); return; }
    const big = e.shiftKey ? 20 : 1;
    if (k === 'ArrowLeft') tune(T.f - 0.05 * big); else if (k === 'ArrowRight') tune(T.f + 0.05 * big);
    else if (k === 'ArrowUp') turn(T.pol + 2); else if (k === 'ArrowDown') turn(T.pol - 2); else return;
    e.preventDefault(); used = true;
  });
  root.querySelectorAll('[data-turn]').forEach((b) => {
    let timer = null; const dir = +b.dataset.turn;
    const stop = () => { clearInterval(timer); timer = null; el.touch.classList.remove('show'); };
    b.addEventListener('pointerdown', (e) => {
      if (!on) { power(); return; }
      used = true; turn(T.pol + dir); timer = setInterval(() => turn(T.pol + dir), 45);
      const r = el.plate.getBoundingClientRect(), k = IMG.w / r.width;
      el.touch.style.left = (e.clientX - r.left) * k + 'px'; el.touch.style.top = (e.clientY - r.top) * k + 'px'; el.touch.classList.add('show');
    });
    b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
    b.addEventListener('click', (e) => { if (e.detail === 0 && on) turn(T.pol + dir * 5); }); // keyboard press
    b.addEventListener('wheel', (e) => { if (!on) return; e.preventDefault(); used = true; turn(T.pol - Math.sign(e.deltaY) * 2); }, { passive: false });
  });
  const jog = $('.lba-jog');
  if (jog) { // the phone's tuning dial: drag it, or flick it and let it coast
    let j = null, coast = null;
    jog.addEventListener('pointerdown', (e) => {
      if (!on) { power(); return; }
      used = true; clearInterval(coast); jog.setPointerCapture(e.pointerId); j = { x: e.clientX, f: T.f, v: 0, lx: e.clientX, lt: performance.now() }; drag = { jog: true };
    });
    jog.addEventListener('pointermove', (e) => {
      if (!j) return; const now = performance.now();
      if (now > j.lt) { j.v = 0.6 * j.v + 0.4 * (e.clientX - j.lx) / (now - j.lt); j.lx = e.clientX; j.lt = now; }
      tune(j.f - (e.clientX - j.x) * 0.03);
    });
    const up = () => {
      if (!j) return; let v = performance.now() - j.lt < 80 ? j.v : 0; j = null;
      if (Math.abs(v) < 0.4) { drop(); return; }
      coast = setInterval(() => { tune(T.f - v * 16 * 0.08); v *= 0.95; if (Math.abs(v) < 0.05) { clearInterval(coast); drop(); } }, 16);
    };
    jog.addEventListener('pointerup', up); jog.addEventListener('pointercancel', up);
    setInterval(() => { if (flat) jog.style.backgroundPositionX = (-(T.f / 0.03) % 100) + 'px'; }, 33);
  }
  document.addEventListener('visibilitychange', () => { if (ctx && on) document.hidden ? ctx.suspend() : ctx.resume(); });
  window.addEventListener('resize', layout);
  root.querySelectorAll('.lba-keys [data-key]').forEach((b) => b.addEventListener('click', () => press(b.dataset.key))); keys();
  root._lba = { SIGNALS, make, state, tune, turn, power, setView, setSpeed, setRev, get logged() { return logged; } };
  layout(); requestAnimationFrame(frame);
})();
