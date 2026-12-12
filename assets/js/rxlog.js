/* RX LOG: the Survey's receiving log, behind the footer greeting.
   The Array page is where a visitor catches signals; this is the record of what the Survey hears all the time.
   Everything is derived from the clock, in 6 s slots, so two people watching at the same moment see the same log.
   Signals the visitor has locked on the receiving desk (localStorage os-array-log-v1) arrive decoded; the rest arrive as carrier only.
   To add a line: a template in HK, an exchange in CONV, or a timed sequence in EVENTS. Nothing here explains a mystery. */
(() => {
  const trig = document.querySelector('[data-rxlog]');
  if (!trig) return;
  const DESK = trig.dataset.desk || '';
  const LOGKEY = 'os-array-log-v1', OPENKEY = 'os-rxlog-opens', SLOT = 6000, BACKFILL = 40;
  const seeded = (s) => { s = (s * 2654435761 + 1013904223) >>> 0; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
  const fix = (n, d) => n.toFixed(d);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- the catalogue, as the desk numbers it ----------
  const SIG = [
    ['beacon', 1250.0, 'Survey beacon', 'CAL', 'calibration beacon  desk check'],
    ['pulsar', 1318.4, 'The clock', 'TIM', 'timing source  1.4 Hz  clocks held'],
    ['morse', 1365.2, 'Practice key', 'KEY', 'hand key  Marker Hill night watch'],
    ['hydrogen', 1420.4, 'The hydrogen line', 'NAT', 'not a transmission  the sky'],
    ['telemetry', 1471.7, 'Housekeeping', 'TLM', 'routine telemetry  4h00 old'],
    ['voices', 1522.9, 'Two voices', 'VOX', 'two voices  language not in index'],
    ['music', 1586.3, 'It Was Already Here', 'MUS', 'music  origin unlisted'],
    ['primes', 1633.1, 'The count', 'UNR', 'groups 2 3 5 7 11  then again'],
    ['breathing', 1688.8, 'Weather', 'UNID', 'slow and regular  listed as weather'],
    ['backkey', 1609.5, 'The other key', 'KEY', 'steady hand  no sense either way'],
    ['answer', 1297.3, '13, 17, 19', 'NIC', 'not in catalogue  carries on where the count stopped', 1],
    ['unlisted', 1459.2, 'The class signal', 'UNL', 'unlisted  one class to the next', 1],
    ['still', 1539.0, 'The standing signal', 'UNL', 'unlisted  on the air longer than anyone can say', 1],
  ].map(([id, f, name, cls, text, hidden], i) => ({ id, f, name, cls, text, hidden, no: 'LBA-' + pad(i + 1) }));
  let logged = {};
  try { logged = JSON.parse(localStorage.getItem(LOGKEY)) || {}; } catch (e) {}
  const known = () => SIG.filter((s) => !s.hidden || logged[s.id]);

  // ---------- housekeeping: what the Survey logs when nothing is happening ----------
  const W = pick;
  const HK = [
    [3, (r) => ['CAIRN', 'TIMING  1318.4  phase ' + (r() < .5 ? '+' : '-') + fix(r() * 0.004, 4) + ' ms  clocks held']],
    [4, (r) => [W(r, ['FARSIDE', 'LANTERN', 'TERN']), 'ANT  az ' + fix(r() * 360, 2) + '  el ' + fix(10 + r() * 70, 2) + '  track nominal']],
    [3, (r) => [W(r, ['FARSIDE', 'CAIRN', 'LANTERN']), 'HK  dewar ' + fix(3.9 + r() * .3, 2) + ' K  lna ok  tsys ' + fix(18 + r() * 9, 1) + ' K']],
    [3, (r) => ['CAIRN', 'RELAY  queue ' + Math.floor(r() * 7) + '  drop 0  public relay up']],
    [2, (r) => ['TERN', 'POSITION  baseline ' + fix(baseline() + r() * .4, 1) + ' AU  master’s log updated']],
    [2, (r) => ['LANTERN', 'RX  1471.7  housekeeping burst  age 4h' + pad(r() * 60)]],
    [3, (r) => ['MARKER HILL', 'WATCH  receiver ' + (1 + Math.floor(r() * 6)) + '  first-year  ' + W(r, ['nothing to report', 'nothing to report', 'nothing to report', 'key practice 1365.2', 'write-up pending'])]],
    [2, (r) => { const a = Math.floor(r() * 3); return ['FARSIDE', 'HANDOVER  watch ' + 'ABC'[a] + ' to ' + 'ABC'[(a + 1 + Math.floor(r() * 2)) % 3] + '  nothing to report']; }],
    [3, (r) => ['OBSERVATORY', W(r, ['HK  nominal', 'HK  nominal', 'HK  nominal', 'HK  nominal  interval late', 'NO REPORT  this interval', 'HK  nominal  archive bay write 1'])]],
    [2, (r) => ['FARSIDE', 'RX  1420.4  sky  ' + fix(.5 + r() * .4, 2)]],
  ];
  const HKW = HK.reduce((a, h) => a + h[0], 0);
  function housekeeping(r) {
    let x = r() * HKW;
    for (const [w, fn] of HK) { if ((x -= w) < 0) return fn(r); }
    return HK[0][1](r);
  }
  function sighting(r) { // a catalogue signal crossing the log: decoded if this terminal has locked it, carrier only if not
    const s = pick(r, known());
    const st = pick(r, ['CAIRN', 'CAIRN', 'FARSIDE', 'LANTERN']);
    if (logged[s.id]) return [st, 'RX  ' + fix(s.f, 1) + ' MHz  ' + s.no + '  ' + s.name + '  LOCK  ' + s.text, 'sig'];
    return [st, 'RX  ' + fix(s.f, 1) + ' MHz  carrier  S ' + fix(.2 + r() * .7, 2) + '  NO DECODE  not logged at this terminal', 'sig'];
  }

  // ---------- the calendar: some things on the band move with the date, so a visitor who comes back sees them move ----------
  const D0 = Date.UTC(2026, 11, 12); // the night the log went on the air
  const dayN = () => Math.max(1, Math.floor((Date.now() - D0) / 86400000) + 1);
  const baseline = () => 38 + dayN() * 0.05; // Tern, outbound: a little further every day
  function threads() { // exchanges whose words depend on the day
    const n = dayN(), missed = (n % 30) + 1, base = fix(baseline(), 1);
    const firstYear = n <= 3
      ? [['MARKER HILL/W1', 'Receiver 3, night ' + n + '. I have something at 1522.9.'], ['CAIRN/RK', 'Two voices?'], ['MARKER HILL/W1', 'Yes.'], ['CAIRN/RK', 'Everyone finds those on their first nights. Write up what you heard. Not what you think it was.']]
      : n <= 10
      ? [['MARKER HILL/W1', 'Receiver 3, night ' + n + '. The voices again. I wrote what I heard.'], ['CAIRN/RK', 'Good. What did you hear?'], ['MARKER HILL/W1', 'Two voices. No words I know.'], ['CAIRN/RK', 'That is a complete entry.']]
      : n <= 30
      ? [['MARKER HILL/W1', 'Receiver 3, night ' + n + '. Nothing to report.'], ['CAIRN/RK', 'Log it.'], ['MARKER HILL/W1', 'Is nothing allowed?'], ['CAIRN/RK', 'It is the lesson. Night ' + n + ' and you are learning it faster than I did.']]
      : [['MARKER HILL/W1', 'Receiver 3, night ' + n + '. I ran the tape the other way on 1609.5.'], ['LANTERN/HD', 'And?'], ['MARKER HILL/W1', 'Still a steady hand.'], ['CAIRN/RK', 'Welcome to the Survey.']];
    return [
      firstYear,
      [['CAIRN/RK', 'Observatory, Cairn. That is ' + missed + ' missed interval' + (missed > 1 ? 's' : '') + ' this month.'], ['OBSERVATORY', 'HK  nominal  interval late'], ['CAIRN/RK', 'Copied. It goes in the log.']],
      [['TERN/MASTER', 'Cairn, Tern. Baseline ' + base + ' AU and holding.'], ['CAIRN/RK', 'Copied. Further every month.'], ['TERN/MASTER', 'That is the job.']],
    ];
  }

  // ---------- chatter: the people on the band ----------
  const CONV = [
    [['FARSIDE/OM', 'Cairn, you still carrying 1633.1?'], ['CAIRN/RK', 'Carrying. Groups of five, then it starts over.'], ['FARSIDE/OM', 'Log it unresolved.'], ['CAIRN/RK', 'It has been unresolved for eleven years.']],
    [['MARKER HILL/W1', 'Receiver 3, night watch. I have something at 1522.9.'], ['CAIRN/RK', 'Two voices?'], ['MARKER HILL/W1', 'Yes.'], ['CAIRN/RK', 'Everyone finds those on their first night. Write up what you heard. Not what you think it was.']],
    [['TERN/MASTER', 'Cairn, Tern. Baseline extended. Holding.'], ['CAIRN/RK', 'Copied. Lantern, your side?'], ['LANTERN/HD', 'Lantern holding. Weather at 1688.8 again.'], ['CAIRN/RK', 'It is listed as weather.'], ['LANTERN/HD', 'I know what it is listed as.']],
    [['CAIRN/RK', 'Observatory, Cairn. Missed your interval.'], ['CAIRN/RK', 'Observatory, Cairn.'], ['OBSERVATORY', 'HK  nominal  interval late'], ['CAIRN/RK', 'Copied. Noted the delay.']],
    [['FARSIDE/OM', 'Who keeps the standing signal on the air?'], ['CAIRN/RK', 'Nobody I can find.'], ['FARSIDE/OM', 'Someone is paying for the power.'], ['CAIRN/RK', 'That is the part I cannot find.']],
    [['MARKER HILL/W1', 'Is it allowed to log nothing?'], ['CAIRN/RK', 'It is the lesson.']],
    [['LANTERN/HD', 'Backwards key again, 1609.5.'], ['TERN/MASTER', 'Run the tape the other way.'], ['LANTERN/HD', 'Tried. Still a steady hand.']],
    [['CAIRN/RK', 'Relay queue clear. Quiet band tonight.'], ['FARSIDE/OM', 'Quiet is never nothing.']],
    [['MARKER HILL/W1', '1420.4 is loud tonight.'], ['CAIRN/RK', 'That is the sky. It is always loud. You are listening properly, that is all.']],
    [['FARSIDE/OM', 'Count is back at 1633.1.'], ['CAIRN/RK', '2, 3, 5, 7, 11.'], ['FARSIDE/OM', 'And then?'], ['CAIRN/RK', 'Then it starts again. Same as always.']],
    [['TERN/MASTER', 'Cairn, do you have a date on the hydrogen line?'], ['CAIRN/RK', 'Since before there was a Survey. It is the one thing on the band that was here first.']],
    [['LANTERN/HD', 'Who is the first-year on receiver 3? The hand is good.'], ['MARKER HILL/W1', 'Me.'], ['LANTERN/HD', 'Keep the spacing. The letters are fine.']],
    [['FARSIDE/OM', 'Forty years of asking and nothing has answered.'], ['CAIRN/RK', 'Forty years of nothing is still a measurement.'], ['FARSIDE/OM', 'Put that in the logbook.'], ['CAIRN/RK', 'It is already printed in the front.']],
  ];

  // ---------- timed sequences: the band does these at the same clock time for everyone ----------
  const EVENTS = [
    { test: (d) => d.getUTCMinutes() === 47, lines: [ // every hour, the count comes through and the band goes quiet for it
      [0, 'BAND', 'all stations  quiet  1633.1 rising'], [6, 'CAIRN', 'RX  1633.1  ··'], [12, 'CAIRN', 'RX  1633.1  ···'], [18, 'CAIRN', 'RX  1633.1  ·····'],
      [24, 'CAIRN', 'RX  1633.1  ·······'], [30, 'CAIRN', 'RX  1633.1  ···········'], [42, 'CAIRN', '1633.1  then it starts again  carried  UNRESOLVED']] },
    { test: (d) => d.getUTCHours() === 3 && d.getUTCMinutes() === 33, lines: [ // once a day, something is sent, and something answers
      [0, 'BAND', 'all stations  quiet'], [12, 'OBSERVATORY', 'TX  1297.3  unscheduled'], [30, 'CAIRN', 'RX  1297.3  return  source not in catalogue'],
      [42, 'FARSIDE/OM', 'Cairn, did you send that?'], [48, 'CAIRN/RK', 'Not from here.'], [54, 'CAIRN/RK', 'Observatory, Cairn. Say your last.'],
      [78, 'OBSERVATORY', 'NO REPORT  this interval'], [96, 'LOGBOOK', 'entry held  basis: recorded  Publish what you could not prove.']] },
    { test: (d) => d.getUTCMinutes() === 13, lines: [[0, 'FARSIDE', 'RX  1420.4 MHz  the sky  as it was']] },
  ];
  function eventAt(k) { // lines a timed sequence puts in slot k; an empty list while a sequence runs keeps the band quiet for it
    const t0 = k * SLOT, out = [];
    for (const ev of EVENTS) {
      const span = ev.lines[ev.lines.length - 1][0] * 1000 + SLOT;
      for (let base = Math.floor(t0 / 60000) * 60000; base > t0 - span; base -= 60000) { // the sequence starts at the top of its minute and may run past it
        if (!ev.test(new Date(base))) continue;
        for (const [s, st, text] of ev.lines) { const t = base + s * 1000; if (t >= t0 && t < t0 + SLOT) out.push({ t, st, text, kind: 'ev' }); }
        return out;
      }
    }
    return null;
  }

  // ---------- the log, slot by slot ----------
  const EPOCH = 50; // slots; each epoch carries one exchange and one sighting
  function epochPlan(E) {
    const r = seeded(E * 7919 + 11);
    const conv = r() < .35 ? pick(r, threads()) : pick(r, CONV), s0 = 3 + Math.floor(r() * 16), gap = 2 + Math.floor(r() * 3);
    const plan = {};
    conv.forEach(([who, text], i) => { plan[E * EPOCH + s0 + i * gap] = { who, text, kind: 'chat' }; });
    plan[E * EPOCH + 30 + Math.floor(r() * 18)] = { kind: 'sig' };
    if (r() < .4) plan[E * EPOCH + 20 + Math.floor(r() * 10)] = { who: 'LOGBOOK', text: 'Publish what you could not prove.', kind: 'chat' }; // the rule inside every logbook, now and then
    return plan;
  }
  let planE = null, plan = {};
  function linesAt(k) {
    const ev = eventAt(k);
    if (ev) return ev;
    const E = Math.floor(k / EPOCH);
    if (planE !== E) { planE = E; plan = epochPlan(E); }
    const r = seeded(k), t0 = k * SLOT, out = [];
    const p = plan[k];
    if (p) {
      if (p.kind === 'sig') { const [st, text] = sighting(r); out.push({ t: t0 + r() * 3000, st, text, kind: 'sig' }); }
      else { const [st, who] = p.who.split('/'); out.push({ t: t0 + r() * 2000, st, who, text: p.text, kind: who ? 'chat' : 'hk' }); }
    }
    if (r() < (p ? .25 : .62)) { const [st, text] = housekeeping(r); out.push({ t: t0 + 1500 + r() * 4000, st, text, kind: 'hk' }); }
    return out.sort((a, b) => a.t - b.t);
  }

  // ---------- sound: everything is synthesised, nothing is loaded; it starts on the click that opens the log ----------
  const SNDKEY = 'os-rxlog-sound';
  let soundOn = true; try { soundOn = localStorage.getItem(SNDKEY) !== '0'; } catch (e) {}
  const sfx = (() => {
    let ac = null, master = null, live = [], loops = [];
    const ctx = () => {
      if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createGain(); master.gain.value = soundOn ? 1 : 0; master.connect(ac.destination); }
      if (ac.state === 'suspended') ac.resume();
      return ac;
    };
    const now = () => ac.currentTime;
    const keep = (n) => { live.push(n); return n; };
    function env(g, t, a, hold, r) { const G = ac.createGain(); G.gain.setValueAtTime(0.0001, t); G.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), t + a); G.gain.setValueAtTime(Math.max(0.0002, g), t + a + hold); G.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r); G.connect(master); return G; }
    function tone(f, { type = 'sine', t = 0, g = .08, a = .01, hold = .1, r = .12, to = null, glide = .1 } = {}) {
      if (!ctx()) return; const T = now() + t, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T);
      if (to) o.frequency.exponentialRampToValueAtTime(to, T + glide);
      o.connect(env(g, T, a, hold, r)); o.start(T); o.stop(T + a + hold + r + .05); keep(o);
    }
    let nbuf = null;
    function noiseBuf() { if (nbuf) return nbuf; const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return (nbuf = b); }
    function noise({ t = 0, g = .05, a = .01, hold = .1, r = .2, type = 'bandpass', f = 1200, q = 1, to = null, glide = .5 } = {}) {
      if (!ctx()) return; const T = now() + t, src = ac.createBufferSource(); src.buffer = noiseBuf(); src.loop = true;
      const F = ac.createBiquadFilter(); F.type = type; F.frequency.setValueAtTime(f, T); F.Q.value = q; if (to) F.frequency.exponentialRampToValueAtTime(to, T + glide);
      src.connect(F); F.connect(env(g, T, a, hold, r)); src.start(T); src.stop(T + a + hold + r + .05); keep(src);
    }
    function sustain(make) { // a sound that holds until it is released
      if (!ctx()) return { set() {}, off() {} };
      const G = ac.createGain(); G.gain.setValueAtTime(0.0001, now()); G.connect(master);
      const nodes = make(G); nodes.forEach((n) => { if (n.start) { n.start(); keep(n); } });
      const h = { g: 0, set(g, tm = .4) { h.g = g; G.gain.cancelScheduledValues(now()); G.gain.setTargetAtTime(Math.max(0.0001, g), now(), tm / 3); }, off(tm = .5) { G.gain.cancelScheduledValues(now()); G.gain.setTargetAtTime(0.0001, now(), tm / 3); setTimeout(() => nodes.forEach((n) => { try { n.stop && n.stop(); } catch (e) {} }), tm * 1000 + 200); loops = loops.filter((x) => x !== h); } };
      loops.push(h); return h;
    }
    const every = (ms, fn) => { const id = setInterval(() => { if (!ac) return clearInterval(id); fn(); }, ms); const h = { off() { clearInterval(id); loops = loops.filter((x) => x !== h); } }; loops.push(h); return h; };
    let bed = null, hum = null;
    return {
      enabled: () => soundOn,
      toggle() { soundOn = !soundOn; try { localStorage.setItem(SNDKEY, soundOn ? '1' : '0'); } catch (e) {} if (ctx()) master.gain.setTargetAtTime(soundOn ? 1 : 0.0001, now(), .08); return soundOn; },
      // the bed: carrier hiss and a low hum under everything
      open() {
        if (!ctx()) return;
        bed = sustain((G) => { const s = ac.createBufferSource(); s.buffer = noiseBuf(); s.loop = true; const F = ac.createBiquadFilter(); F.type = 'bandpass'; F.frequency.value = 900; F.Q.value = .5; s.connect(F); F.connect(G); return [s]; });
        bed.set(.035, 1.4);
        hum = sustain((G) => { const o = ac.createOscillator(); o.frequency.value = 55; const o2 = ac.createOscillator(); o2.frequency.value = 110.6; const g2 = ac.createGain(); g2.gain.value = .35; o.connect(G); o2.connect(g2); g2.connect(G); return [o, o2]; });
        hum.set(.05, 2);
      },
      // the call
      dial() { let k = 0; const pairs = [[697, 1209], [770, 1336], [852, 1477], [941, 1209], [697, 1477], [770, 1209]]; return every(300, () => { const [a, b] = pairs[k++ % pairs.length]; tone(a, { g: .035, hold: .12, r: .05 }); tone(b, { g: .03, hold: .12, r: .05 }); }); },
      answer() { tone(420, { g: .05, hold: .06, r: .05 }); tone(630, { t: .09, g: .05, hold: .1, r: .08 }); noise({ g: .04, f: 2500, q: 2, hold: .03, r: .08 }); },
      lock() { tone(330, { g: .07, to: 660, glide: .28, hold: .3, r: .4 }); const c = sustain((G) => [1, 2, 3, 4].map((h) => { const o = ac.createOscillator(); o.frequency.value = 660 * h; const g = ac.createGain(); g.gain.value = [1, .3, .12, .06][h - 1]; o.connect(g); g.connect(G); return o; })); c.set(.04, .6); return c; },
      pulse() { tone(1320, { g: .03, a: .005, hold: .02, r: .25 }); },
      train(ms) { // the modem: two frequencies traded fast, with bursts of noise
        if (!ctx()) return; const o = ac.createOscillator(); o.type = 'square'; const F = ac.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = 2600; const G = env(.028, now(), .02, ms / 1000 - .1, .08); o.connect(F); F.connect(G); o.start(); o.stop(now() + ms / 1000 + .2); keep(o);
        let t = now(); const end = t + ms / 1000; while (t < end) { o.frequency.setValueAtTime(Math.random() < .5 ? 1200 : 2200, t); t += .02 + Math.random() * .03; }
        for (let i = 0; i < ms / 180; i++) noise({ t: i * .18 + Math.random() * .06, g: .02, f: 1800 + Math.random() * 1500, q: 3, hold: .03, r: .05 });
      },
      sync() { tone(880, { g: .05, hold: .25, r: .5 }); tone(1320, { t: .05, g: .03, hold: .25, r: .5 }); },
      ticks(ms, gap = 45) { for (let t = 0; t < ms; t += gap) tone(2400 + Math.random() * 900, { t: t / 1000, g: .018, a: .002, hold: .006, r: .02 }); },
      query() { tone(520, { g: .04, hold: .05, r: .06 }); tone(780, { t: .12, g: .04, hold: .07, r: .1 }); },
      // the route
      route() { noise({ g: .06, f: 300, to: 2400, glide: .9, q: .8, hold: .5, r: .6 }); if (bed) bed.set(.025, 1); },
      tryPing(low) { tone(low ? 520 : 740, { g: .045, a: .005, hold: .05, r: .3 }); return every(low ? 600 : 450, () => tone(low ? 520 : 740, { g: .045, a: .005, hold: .05, r: .3 })); },
      dead() { tone(180, { g: .09, to: 70, glide: .5, hold: .4, r: .3 }); noise({ g: .05, type: 'lowpass', f: 400, hold: .08, r: .3 }); },
      refused() { tone(92, { type: 'sawtooth', g: .11, a: .005, hold: .42, r: .12 }); tone(138, { type: 'sawtooth', g: .07, a: .005, hold: .42, r: .12 }); noise({ g: .08, f: 700, q: 1, hold: .1, r: .3 }); if (hum) hum.set(.11, .1); setTimeout(() => hum && hum.set(.05, .8), 600); },
      openPath() { [330, 415, 554].forEach((f, i) => tone(f, { t: i * .13, g: .06, hold: .12, r: .35 })); const u = sustain((G) => [220, 221.6, 441.5].map((f, i) => { const o = ac.createOscillator(); o.frequency.value = f; const g = ac.createGain(); g.gain.value = i < 2 ? 1 : .25; o.connect(g); g.connect(G); return o; })); u.set(.05, .8); return u; },
      riser() { noise({ g: .14, a: .6, f: 200, to: 5000, glide: 1.1, q: 1.2, hold: .35, r: .25 }); tone(110, { g: .07, to: 1760, glide: 1.1, a: .4, hold: .5, r: .2 }); },
      impact() { noise({ g: .3, a: .005, type: 'lowpass', f: 2200, to: 120, glide: .7, hold: .05, r: .7 }); tone(60, { g: .22, a: .005, to: 38, glide: .5, hold: .2, r: .5 }); if (bed) bed.set(.018, 2); if (hum) hum.set(.03, 2); },
      // the log
      pips(n) { for (let i = 0; i < n; i++) tone(1046, { t: i * .11, g: .045, a: .004, hold: .05, r: .08 }); },
      hush(on) { if (bed) bed.set(on ? .006 : .018, 1); if (hum) hum.set(on ? .012 : .03, 1); },
      tick(kind) {
        if (kind === 'chat') { tone(988, { g: .035, hold: .04, r: .12 }); tone(1319, { t: .07, g: .03, hold: .05, r: .15 }); }
        else if (kind === 'you') { tone(660, { g: .05, hold: .09, r: .15 }); tone(660, { t: .16, g: .05, hold: .09, r: .25 }); }
        else if (kind === 'warn') { tone(440, { type: 'square', g: .02, hold: .06, r: .05 }); tone(440, { t: .12, type: 'square', g: .02, hold: .06, r: .05 }); }
        else if (kind === 'ev') { tone(1760, { g: .025, hold: .12, r: .6 }); }
        else tone(2600 + Math.random() * 700, { g: .014, a: .002, hold: .006, r: .025 });
      },
      deny() { tone(110, { type: 'sawtooth', g: .07, hold: .18, r: .08 }); },
      // every session ends the same way
      stop() { if (!ac) return; master.gain.cancelScheduledValues(now()); master.gain.setTargetAtTime(0.0001, now(), .05); loops.slice().forEach((h) => h.off(.15)); setTimeout(() => { live.forEach((n) => { try { n.stop(); } catch (e) {} }); live = []; if (ac) { master.gain.setValueAtTime(soundOn ? 1 : 0.0001, now()); ac.suspend(); } }, 400); },
    };
  })();

  // ---------- the window ----------
  // One frame, several scenes. The page recedes, the frame opens on a deep field, and the frame moves through
  // the call (a scanning readout and a ring that locks), the route (a map of the paths the relay tries) and the log.
  const clock = (ms) => { const d = new Date(ms); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()); };
  const stamp = (ms) => { const d = new Date(ms); return '2189-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + '  ' + clock(ms) + ' UTC'; };
  const wait = (ms) => new Promise((res) => setTimeout(res, reduced ? 0 : ms));
  const every = (ms, fn) => { const id = setInterval(fn, ms); return { off() { clearInterval(id); } }; };
  let win = null, feed = null, scene = null, timer = 0, seq = 0, keyed = false, lastSlot = 0, pending = [], opened = 0, you = [], follow = true, lastFocus = null;

  function row(l) {
    const el = document.createElement('div');
    el.className = 'rx-l rx-' + l.kind;
    const t = document.createElement('time'); t.textContent = clock(l.t);
    const b = document.createElement('b'); b.textContent = l.st + (l.who ? '/' + l.who : '');
    const s = document.createElement('span'); s.textContent = l.text;
    el.append(t, b, s);
    return el;
  }
  function emit(l) {
    if (!feed) return;
    if (win && win.querySelector('.rx-win').dataset.stage === 'live') {
      const m = l.kind === 'ev' && /1633\.1\s+(\u00b7+)$/.exec(l.text);
      if (m) sfx.pips(m[1].length); // the count, as pips
      else { sfx.tick(l.kind); if (l.kind === 'ev' && /all stations\s+quiet/.test(l.text)) { sfx.hush(true); setTimeout(() => sfx.hush(false), 48000); } }
    }
    feed.appendChild(row(l));
    while (feed.childElementCount > 220) feed.removeChild(feed.firstElementChild);
    if (follow) feed.scrollTop = feed.scrollHeight;
  }
  function decodeNote() {
    const n = Object.keys(logged).filter((id) => SIG.some((s) => s.id === id)).length, total = known().length;
    return 'decode keys  ' + n + ' of ' + total + (n < total ? '  ·  the rest need the receiving desk' : '  ·  full decode');
  }
  function tick() {
    if (!win) return;
    const now = Date.now(), slot = Math.floor(now / SLOT);
    if (slot - lastSlot > 20) { // the tab was away; a real terminal would have scrolled on without us
      emit({ t: now, st: 'SYS', text: 'terminal idle  ' + Math.round((slot - lastSlot) * SLOT / 60000) + ' min  resuming from the last 2 min', kind: 'sys' });
      pending = []; lastSlot = slot - 20;
    }
    for (let k = lastSlot + 1; k <= slot + 1; k++) pending.push(...linesAt(k));
    lastSlot = Math.max(lastSlot, slot + 1);
    pending.sort((a, b) => a.t - b.t);
    while (pending.length && pending[0].t <= now) emit(pending.shift());
    while (you.length && you[0].t <= now) emit(you.shift());
    const c = win.querySelector('.rx-clock'); if (c) c.textContent = stamp(now);
  }

  // ---------- the field: a canvas behind every scene, with the ring and the spectrum during the call ----------
  const COL = { cold: '116,213,230', hot: '255,92,77', dim: '93,118,134' };
  function field(cv, sid) {
    const ctx = cv.getContext('2d'), alive = () => sid === seq;
    let phase = 'dial', t0 = performance.now(), raf = 0, lockAt = 0, W = 0, H = 0, dpr = 1;
    const rnd = Math.random, bins = 72, spec = new Float32Array(bins);
    const stars = Array.from({ length: 170 }, () => ({ x: rnd(), y: rnd(), z: 0.25 + rnd() * 0.75 }));
    function size() { const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = cv.width = Math.max(1, Math.round(r.width * dpr)); H = cv.height = Math.max(1, Math.round(r.height * dpr)); }
    function target(i, t) {
      const x = i / bins; let v = 0.04 + rnd() * 0.05;
      if (phase === 'dial') { const a = 0.2 + 0.08 * Math.sin(t / 420), b = 0.64 + 0.08 * Math.cos(t / 560); v += Math.exp(-((x - a) ** 2) / 0.0005) * 0.9 + Math.exp(-((x - b) ** 2) / 0.0005) * 0.75; }
      else if (phase === 'lock') v += (Math.abs(x - 0.5) < 0.03 ? 0.9 : 0.08) * (0.7 + rnd() * 0.3);
      else if (phase === 'train') v += (0.25 + 0.55 * Math.abs(Math.sin(x * 38 + t / 85))) * (x > 0.06 && x < 0.92 ? 1 : 0.15) * (0.45 + rnd() * 0.55);
      else if (phase === 'sync') v += (i % 6 === 0 ? 0.82 : 0.07) * (x > 0.08 && x < 0.92 ? 1 : 0);
      else if (phase === 'refused') v = 0.03 + rnd() * 0.02;
      else if (phase === 'breach') v += rnd() * (0.25 + 0.75 * Math.abs(Math.sin(t / 55)));
      else v = 0.05 + rnd() * 0.03;
      return Math.min(1, v);
    }
    let frame = 0;
    function draw(now) {
      if (!alive()) return;
      if (phase === 'live' && (frame++ & 1)) { raf = requestAnimationFrame(draw); return; } // the field needs half the frames once the log is up
      const t = now - t0, hot = phase === 'refused' || phase === 'breach', col = hot ? COL.hot : COL.cold;
      ctx.clearRect(0, 0, W, H);
      // stars, drifting toward the viewer
      for (const s of stars) {
        s.x += (s.x - 0.5) * 0.00045 * s.z; s.y += (s.y - 0.5) * 0.00045 * s.z;
        if (s.x < 0 || s.x > 1 || s.y < 0 || s.y > 1) { s.x = 0.3 + rnd() * 0.4; s.y = 0.3 + rnd() * 0.4; s.z = 0.25 + rnd() * 0.75; }
        ctx.fillStyle = 'rgba(' + col + ',' + (0.12 + s.z * 0.35).toFixed(2) + ')';
        const d = (0.6 + s.z * 1.4) * dpr; ctx.fillRect(s.x * W, s.y * H, d, d);
      }
      // the floor: a grid in perspective, lines rolling toward the viewer
      const hz = H * 0.6, cx = W / 2;
      ctx.lineWidth = dpr;
      for (let k = -9; k <= 9; k++) {
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.05 + 0.05 * (1 - Math.abs(k) / 9)).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(cx + k * W * 0.03, hz); ctx.lineTo(cx + k * W * 0.16, H); ctx.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const p = ((t / (reduced ? 1e9 : 2600) + i / 14) % 1), y = hz + (H - hz) * p * p;
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.02 + 0.13 * p).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(' + col + ',.18)'; ctx.beginPath(); ctx.moveTo(0, hz); ctx.lineTo(W, hz); ctx.stroke();
      // the spectrum: a strip across the top while the call is up, so the sound has somewhere to be seen
      const specOn = phase === 'dial' || phase === 'lock' || phase === 'train' || phase === 'sync';
      if (specOn || t - lockAt < 900) {
        const fade = specOn ? 1 : Math.max(0, 1 - (t - lockAt) / 900), x0 = W * 0.18, w = W * 0.64, y0 = H * 0.17, hmax = H * 0.1, bw = w / bins;
        ctx.save(); ctx.globalAlpha = fade;
        ctx.strokeStyle = 'rgba(' + col + ',.25)'; ctx.beginPath(); ctx.moveTo(x0, y0 + dpr); ctx.lineTo(x0 + w, y0 + dpr); ctx.stroke();
        for (let i = 0; i < bins; i++) {
          spec[i] += (target(i, t) - spec[i]) * (phase === 'sync' ? 0.08 : 0.35);
          const hh = spec[i] * hmax;
          ctx.fillStyle = 'rgba(' + col + ',' + (0.2 + spec[i] * 0.7).toFixed(2) + ')';
          ctx.fillRect(x0 + i * bw + dpr, y0 - hh, Math.max(dpr, bw - 2 * dpr), hh);
          ctx.fillStyle = 'rgba(' + col + ',' + (0.05 + spec[i] * 0.15).toFixed(2) + ')'; ctx.fillRect(x0 + i * bw + dpr, y0 + 2 * dpr, Math.max(dpr, bw - 2 * dpr), hh * 0.35); // a faint reflection below the line
        }
        ctx.restore();
      }
      // depth: the edges fall away
      const v = ctx.createRadialGradient(cx, H * 0.45, Math.min(W, H) * 0.3, cx, H * 0.45, Math.max(W, H) * 0.75);
      v.addColorStop(0, 'rgba(4,7,13,0)'); v.addColorStop(1, 'rgba(4,7,13,.85)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      if (hot) { ctx.fillStyle = 'rgba(255,92,77,' + (phase === 'refused' ? 0.06 : 0.03 + 0.03 * Math.abs(Math.sin(t / 90))).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
      if (!reduced) raf = requestAnimationFrame(draw);
    }
    return {
      phase(p) { // lockAt times the pulse once the ring locks, and the fade once the ring is no longer wanted
        const ring = ['dial', 'lock', 'train', 'sync'];
        if ((p === 'lock' && phase === 'dial') || (!ring.includes(p) && ring.includes(phase))) lockAt = performance.now() - t0;
        phase = p;
      },
      start() { size(); draw(performance.now()); },
      stop() { cancelAnimationFrame(raf); },
      resize: size,
    };
  }

  // ---------- the call scene: the readout, the handshake rows, the hex dump ----------
  const PLAIN = 'LONG BASELINE SURVEY  RX LOG  RELAY CAIRN  LEGACY PATH  READ ONLY  TERMINAL NOT CLEARED  SESSION RECORDED  ';
  function callScene(root, sid) {
    const sub = root.querySelector('.rx-sub'), hex = root.querySelector('.rx-hex'), rows = root.querySelector('.rx-hs'), stat = root.querySelector('.rx-pk-stat');
    const [txl, rxl] = root.querySelectorAll('.rx-pk ol');
    const alive = () => sid === seq, rnd = Math.random;
    let resolve = 0, hexTimer = 0, flowTimer = 0, refused = false, tx = 0, rx = 0, seqn = Math.floor(rnd() * 900) + 100;
    const hx = (n) => n.toString(16).toUpperCase().padStart(2, '0');
    const bytes = (n) => Array.from({ length: n }, () => hx(Math.floor(rnd() * 256))).join(' ');
    function packet(list, type, detail, kind) { // one frame on its way across; the column keeps the last few
      const li = document.createElement('li'); li.className = kind || '';
      li.innerHTML = '<i>' + pad(seqn++ % 10000, 4) + '</i><b>' + type + '</b><span>' + detail + '</span>';
      list.appendChild(li); while (list.childElementCount > 7) list.removeChild(list.firstElementChild);
      if (list === txl) tx++; else rx++;
      stat.textContent = 'tx ' + pad(tx, 4) + '  rx ' + pad(rx, 4) + '  loss 0  rtt 1.28 s';
    }
    const FLOW = { // what crosses the link in each phase: [interval ms, maker]
      dial: [320, () => packet(txl, 'SYN', 'visitor service  ' + bytes(3))],
      answer: [700, () => (rnd() < .5 ? packet(txl, 'KEEP', bytes(2)) : packet(rxl, 'ACK', 'relay Cairn  ' + bytes(2)))],
      train: [55, () => (rnd() < .5 ? packet(txl, 'FRM', bytes(6)) : packet(rxl, 'FRM', bytes(6) + '  crc ok', 'ok'))],
      sync: [220, () => (rnd() < .5 ? packet(txl, 'TIM', 'phase ' + (rnd() < .5 ? '+' : '-') + fix(rnd() * .004, 4) + ' ms') : packet(rxl, 'TIM', 'held  ' + bytes(2), 'ok'))],
      auth: [600, () => (tx % 2 ? packet(rxl, 'AUTH', 'VISITOR  no clearance', 'warn') : packet(txl, 'AUTH', 'credential  none'))],
    };
    function dump() {
      if (!alive()) return;
      let html = '';
      for (let r = 0; r < 5; r++) {
        const base = r * 16; let bs = '', text = '';
        for (let c = 0; c < 16; c++) {
          const n = base + c, ch = PLAIN[n % PLAIN.length], ok = n < resolve * 80 && !refused;
          const b = ok ? ch.charCodeAt(0) : Math.floor(rnd() * 256);
          bs += (ok ? '<i>' + hx(b) + '</i>' : hx(b)) + ' ';
          text += ok ? (ch === ' ' ? '·' : ch) : (refused ? '-' : '.');
        }
        html += '<span>' + (0x4a20 + base).toString(16).toUpperCase() + '</span>  ' + bs + ' ' + text + '\n';
      }
      hex.innerHTML = html;
    }
    const api = {
      line(label, text, kind) {
        const el = document.createElement('div'); el.className = 'rx-hr rx-' + (kind || 'sys');
        const b = document.createElement('b'); b.textContent = label; const sp = document.createElement('span'); sp.textContent = text;
        el.append(b, sp); rows.appendChild(el); return el;
      },
      set(el, text, kind) { if (!el) return; el.querySelector('span').textContent = text; if (kind) el.className = 'rx-hr rx-' + kind; },
      sub(text) { sub.textContent = text; },
      flow(mode) { clearInterval(flowTimer); const f = FLOW[mode]; if (!f) return; root.dataset.flow = mode; if (reduced) { for (let i = 0; i < 4; i++) f[1](); return; } f[1](); flowTimer = setInterval(() => alive() ? f[1]() : clearInterval(flowTimer), f[0]); },
      found() { root.classList.add('rx-found'); },
      resolve(v) { resolve = v; },
      count(el, total, ms) {
        return new Promise((res) => {
          if (reduced) { api.set(el, pad(total, 4) + ' / ' + pad(total, 4) + '  no loss'); return res(); }
          const start = performance.now();
          (function step(now) {
            if (!alive()) return res();
            const k = Math.max(0, Math.min(1, (now - start) / ms)), n = Math.floor(total * (k < 1 ? k * k * (3 - 2 * k) : 1)); // a frame timestamp can precede the start taken just before it
            api.set(el, pad(n, 4) + ' / ' + pad(total, 4) + (k < 1 ? '  ' + '▮'.repeat(Math.floor(k * 18)) + '▯'.repeat(18 - Math.floor(k * 18)) : '  no loss'));
            api.resolve(k * 0.35);
            k < 1 ? requestAnimationFrame(step) : res();
          })(start);
        });
      },
      start() { dump(); if (!reduced) hexTimer = setInterval(dump, 80); api.flow('dial'); },
      stop() { clearInterval(hexTimer); clearInterval(flowTimer); },
    };
    return api;
  }

  // ---------- the route scene: the paths the relay tries, drawn to fit the frame ----------
  function routeScene(root) {
    const w = root.clientWidth, h = root.clientHeight, tall = w < 640;
    const N = tall
      ? { you: [w / 2, 46], cairn: [w / 2, h * 0.34], vs: [w / 2, h * 0.56], con: [w / 2, h * 0.72], rx: [w / 2, h * 0.88] }
      : { you: [w * 0.14, h / 2], cairn: [w * 0.45, h / 2], vs: [w * 0.82, h * 0.22], con: [w * 0.82, h / 2], rx: [w * 0.82, h * 0.78] };
    const L = { you: ['VISITOR TERMINAL', 'public site'], cairn: ['PUBLIC RELAY', 'Cairn'], vs: ['VISITOR SERVICE', 'retired 2171'], con: ['OPERATOR CONSOLE', 'cleared terminals only'], rx: ['RX LOG', 'legacy path  build 2147'] };
    const bw = tall ? Math.min(240, w - 40) : 164, bh = 44;
    const box = (k) => { const [x, y] = N[k]; return '<g class="rx-n" data-n="' + k + '"><rect x="' + (x - bw / 2) + '" y="' + (y - bh / 2) + '" width="' + bw + '" height="' + bh + '" rx="2"/><text x="' + x + '" y="' + (y - 4) + '" class="rx-nl">' + L[k][0] + '</text><text x="' + x + '" y="' + (y + 13) + '" class="rx-ns">' + L[k][1] + '</text></g>'; };
    const path = (a, b, k) => {
      const [x1, y1] = N[a], [x2, y2] = N[b];
      const d = tall ? 'M' + x1 + ' ' + (y1 + bh / 2) + ' L' + x2 + ' ' + (y2 - bh / 2) : 'M' + (x1 + bw / 2) + ' ' + y1 + ' C' + ((x1 + x2) / 2) + ' ' + y1 + ' ' + ((x1 + x2) / 2) + ' ' + y2 + ' ' + (x2 - bw / 2) + ' ' + y2;
      return '<path class="rx-p" data-p="' + k + '" d="' + d + '"/>';
    };
    const lines = tall
      ? [path('you', 'cairn', 'in'), '<path class="rx-p" data-p="vs" d="M' + N.cairn[0] + ' ' + (N.cairn[1] + bh / 2) + ' L' + N.vs[0] + ' ' + (N.vs[1] - bh / 2) + '"/>',
         '<path class="rx-p" data-p="con" d="M' + (N.cairn[0] - bw / 2 - 14) + ' ' + N.cairn[1] + ' L' + (N.cairn[0] - bw / 2 - 14) + ' ' + N.con[1] + ' L' + (N.con[0] - bw / 2) + ' ' + N.con[1] + '"/>',
         '<path class="rx-p" data-p="rx" d="M' + (N.cairn[0] + bw / 2 + 14) + ' ' + N.cairn[1] + ' L' + (N.cairn[0] + bw / 2 + 14) + ' ' + N.rx[1] + ' L' + (N.rx[0] + bw / 2) + ' ' + N.rx[1] + '"/>']
      : [path('you', 'cairn', 'in'), path('cairn', 'vs', 'vs'), path('cairn', 'con', 'con'), path('cairn', 'rx', 'rx')];
    root.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + lines.join('') + ['you', 'cairn', 'vs', 'con', 'rx'].map(box).join('') + '</svg><p class="rx-rstat" aria-live="polite"></p>';
    const svg = root.querySelector('svg'), stat = root.querySelector('.rx-rstat');
    root.style.setProperty('--ox', N.rx[0] + 'px'); root.style.setProperty('--oy', N.rx[1] + 'px');
    return {
      path(k, state) { const p = svg.querySelector('[data-p="' + k + '"]'); if (p) p.setAttribute('class', 'rx-p ' + state); },
      node(k, state) { const n = svg.querySelector('[data-n="' + k + '"]'); if (n) n.setAttribute('class', 'rx-n ' + state); },
      status(text, kind) { stat.textContent = text; stat.className = 'rx-rstat ' + (kind || ''); },
    };
  }

  // ---------- the log going live ----------
  function live(sid) {
    if (sid !== seq || !win) return;
    emit({ t: Date.now(), st: 'SYS', text: 'this is not the visitor service', kind: 'warn' });
    emit({ t: Date.now(), st: 'SYS', text: 'session attached  legacy path  READ ONLY  recorded  backfill ' + Math.round(BACKFILL * SLOT / 60000) + ' min', kind: 'warn' });
    const slot = Math.floor(Date.now() / SLOT), back = [];
    for (let k = slot - BACKFILL; k <= slot; k++) back.push(...linesAt(k));
    back.sort((a, b) => a.t - b.t);
    const old = back.filter((l) => l.t <= Date.now());
    pending = back.filter((l) => l.t > Date.now());
    lastSlot = slot;
    old.forEach((l, i) => setTimeout(() => sid === seq && emit(l), reduced ? 0 : i * 18));
    setTimeout(() => { if (sid === seq) timer = setInterval(tick, 250); }, reduced ? 0 : old.length * 18);
    // after a while the relay notices the terminal; it is the one thing a log can do that a film cannot
    const t = Date.now() + 75000;
    you = [
      { t, st: 'CAIRN', who: 'RK', text: 'Who is on the public relay?', kind: 'chat' },
      { t: t + 5000, st: 'SYS', text: 'visitor terminal  legacy path  not cleared  attached 1 min  session ' + opened, kind: 'you' },
      { t: t + 11000, st: 'CAIRN', who: 'RK', text: opened > 2 ? 'Same one as before. Leave it. Visitors welcome.' : 'Leave it. Visitors welcome.', kind: 'chat' },
      // the night, for those who were not up for it
      { t: t + 75000, st: 'LOGBOOK', text: 'entry held  03:33 UTC  TX 1297.3 unscheduled  return  source not in catalogue  basis: recorded', kind: 'ev' },
      { t: t + 81000, st: 'FARSIDE', who: 'OM', text: 'Cairn, is the 03:33 entry still held?', kind: 'chat' },
      { t: t + 86000, st: 'CAIRN', who: 'RK', text: 'Still held. Same as every night.', kind: 'chat' },
      { t: t + 165000, st: 'SYS', text: 'visitor terminal  attached 4 min  session recorded  review queued', kind: 'you' },
      { t: t + 172000, st: 'CAIRN', who: 'RK', text: 'Still there. Fine. Read what you like. It is all in the logbook anyway.', kind: 'chat' },
      // why the old path is open: it is not an accident
      { t: t + 405000, st: 'FARSIDE', who: 'OM', text: 'Did anyone ever close the old visitor path?', kind: 'chat' },
      { t: t + 411000, st: 'CAIRN', who: 'RK', text: 'No.', kind: 'chat' },
      { t: t + 416000, st: 'FARSIDE', who: 'OM', text: 'Why not?', kind: 'chat' },
      { t: t + 423000, st: 'CAIRN', who: 'RK', text: 'This whole Survey was built by people listening to things they were not cleared for.', kind: 'chat' },
      { t: t + 431000, st: 'CAIRN', who: 'RK', text: 'Leave it open.', kind: 'chat' },
    ];
    keyed = false;
  }

  async function open() {
    if (win) return;
    try { opened = (parseInt(localStorage.getItem(OPENKEY) || '0', 10) || 0) + 1; localStorage.setItem(OPENKEY, String(opened)); } catch (e) { opened = 1; }
    try { logged = JSON.parse(localStorage.getItem(LOGKEY)) || {}; } catch (e) {}
    lastFocus = document.activeElement;
    win = document.createElement('div');
    win.className = 'rx rx-pre'; win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); win.setAttribute('aria-labelledby', 'rx-title');
    win.innerHTML = '<div class="rx-win" data-stage="call">' +
      '<canvas class="rx-bg" aria-hidden="true"></canvas>' +
      '<div class="rx-head"><strong id="rx-title">Long Baseline Survey</strong><span class="rx-stage">visitor service · calling</span><span class="rx-flag">Restricted · not cleared</span><span class="rx-clock"></span><button type="button" class="rx-sound" aria-pressed="' + (soundOn ? 'true' : 'false') + '">Sound ' + (soundOn ? 'on' : 'off') + '</button><button type="button" class="rx-close">Hang up</button></div>' +
      '<div class="rx-scene">' +
        '<div class="rx-call"><div class="rx-pk" aria-hidden="true"><div class="rx-pk-col"><h3>TX · visitor terminal</h3><ol></ol></div><div class="rx-pk-mid"><span class="rx-sub">dialing public relay Cairn</span><span class="rx-pk-stat"></span></div><div class="rx-pk-col"><h3>RX · relay Cairn</h3><ol></ol></div></div><div class="rx-hs" aria-live="polite"></div><pre class="rx-hex" aria-hidden="true"></pre></div>' +
        '<div class="rx-route"></div>' +
        '<div class="rx-feed" tabindex="0" aria-label="The receiving log"></div>' +
      '</div>' +
      '<div class="rx-foot"><span class="rx-fstat">public relay Cairn · 1250.0 MHz</span><span class="rx-decode">' + decodeNote() + '</span>' +
      (DESK ? '<a href="' + DESK + '">Open the receiving desk</a>' : '') + '</div>' +
      '<i class="rx-sweep" aria-hidden="true"></i></div>';
    feed = win.querySelector('.rx-feed');
    document.body.appendChild(win);
    document.documentElement.classList.add('rx-open');
    win.querySelector('.rx-close').addEventListener('click', close);
    win.querySelector('.rx-sound').addEventListener('click', (e) => { const on = sfx.toggle(); e.currentTarget.setAttribute('aria-pressed', on ? 'true' : 'false'); e.currentTarget.textContent = 'Sound ' + (on ? 'on' : 'off'); });
    win.addEventListener('click', (e) => { if (e.target === win) close(); });
    win.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && timer && !keyed && !e.target.closest('a, button')) { // someone tried to type into the log
        keyed = true; const t = Date.now();
        sfx.deny(); emit({ t, st: 'SYS', text: 'input refused  legacy path is READ ONLY  keystroke logged', kind: 'warn' });
        you.push({ t: t + 6000, st: 'CAIRN', who: 'RK', text: 'Did someone just try to key the relay?', kind: 'chat' },
          { t: t + 11000, st: 'FARSIDE', who: 'OM', text: 'Not from here.', kind: 'chat' },
          { t: t + 17000, st: 'CAIRN', who: 'RK', text: 'Visitor terminal. It cannot send. Leave it.', kind: 'chat' });
        you.sort((a, b) => a.t - b.t);
      }
      if (e.key !== 'Tab') return;
      const f = [...win.querySelectorAll('button, a, [tabindex="0"]')].filter((el) => el.offsetParent !== null && getComputedStyle(el).opacity !== '0'), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });
    feed.addEventListener('scroll', () => { follow = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40; });
    follow = true;
    win.querySelector('.rx-close').focus();

    const sid = ++seq, W = win.querySelector('.rx-win'), stageEl = win.querySelector('.rx-stage'), fstat = win.querySelector('.rx-fstat');
    const F = field(win.querySelector('.rx-bg'), sid), C = callScene(win.querySelector('.rx-call'), sid);
    scene = { stop() { F.stop(); C.stop(); } };
    const alive = () => sid === seq;
    const step = async (ms, fn) => { await wait(ms); if (alive()) fn(); };
    const stage = (s, label) => { W.dataset.stage = s; if (label) stageEl.textContent = label; };
    const onResize = () => { if (alive()) F.resize(); }; addEventListener('resize', onResize);
    let h = []; // sounds that hold until the scene moves on
    const release = () => { h.forEach((x) => x && x.off && x.off()); h = []; };
    scene.stop = () => { F.stop(); C.stop(); release(); sfx.stop(); removeEventListener('resize', onResize); };

    // the page recedes; the frame opens on the field
    await step(60, () => { win.classList.remove('rx-pre'); sfx.open(); });
    await step(500, () => { F.start(); C.start(); h.push(sfx.dial()); });

    // the call
    const r1 = C.line('DIAL', 'visitor service  public relay Cairn', 'wait');
    await step(1300, () => { C.set(r1, 'visitor service  public relay Cairn  answered', 'sys'); C.sub('relay answered  link coming up'); C.flow('answer'); sfx.answer(); });
    await step(900, () => { C.found(); F.phase('lock'); C.line('CARRIER', '1250.0 MHz  S 0.71  Survey beacon', 'ok'); C.sub('carrier  Survey beacon  locked'); release(); h.push(sfx.lock(), every(1400, sfx.pulse)); });
    await step(700, () => { F.phase('train'); C.line('HANDSHAKE', 'LBS/3  training', 'sys'); C.sub('handshake  LBS/3  frames crossing'); C.flow('train'); sfx.train(1900); });
    if (!alive()) return;
    const r2 = C.line('FRAMES', '0000 / 0256', 'sys');
    await C.count(r2, 256, 1200);
    await step(160, () => { F.phase('sync'); C.line('SYNC', 'locked  drift +0.0012 ms  clocks held', 'ok'); C.sub('sync  clocks held'); C.flow('sync'); sfx.sync(); sfx.ticks(900); });
    if (!alive()) return;
    const t1 = performance.now();
    await new Promise((res) => (function f() { if (!alive()) return res(); const k = reduced ? 1 : Math.min(1, (performance.now() - t1) / 900); C.resolve(0.35 + 0.65 * k); k < 1 ? requestAnimationFrame(f) : res(); })());
    await step(300, () => { C.line('CREDENTIAL', 'none  terminal reads as VISITOR', 'sys'); C.sub('credential  none  VISITOR'); C.flow('auth'); sfx.query(); });

    // the route: where this call is actually going
    await step(900, () => { stage('route', 'routing'); F.phase('route'); release(); sfx.route(); });
    if (!alive()) return;
    const R = routeScene(win.querySelector('.rx-route'));
    await step(300, () => { R.path('in', 'on'); R.node('you', 'on'); R.node('cairn', 'on'); R.status('visitor terminal  →  public relay Cairn', ''); });
    await step(500, () => { R.path('vs', 'try'); R.node('vs', 'try'); R.status('trying  visitor service', 'wait'); fstat.textContent = 'route  visitor service'; h.push(sfx.tryPing()); });
    await step(1300, () => { R.path('vs', 'dead'); R.node('vs', 'dead'); R.status('visitor service  NO ANSWER  retired 2171', 'warn'); release(); sfx.dead(); });
    await step(700, () => { R.path('con', 'try'); R.node('con', 'try'); R.status('fallback  operator console', 'wait'); fstat.textContent = 'route  fallback  operator console'; h.push(sfx.tryPing()); });
    await step(1200, () => { R.path('con', 'bad'); R.node('con', 'bad'); R.status('operator console  NOT PERMITTED  terminal not cleared', 'bad'); F.phase('refused'); W.classList.add('rx-refused'); release(); sfx.refused(); });
    await step(900, () => { W.classList.remove('rx-refused'); F.phase('route'); R.path('rx', 'try'); R.node('rx', 'try'); R.status('fallback  RX LOG  legacy path', 'wait'); fstat.textContent = 'route  fallback  RX LOG  legacy path  build 2147'; h.push(sfx.tryPing(true)); });
    await step(1100, () => { R.path('rx', 'open'); R.node('rx', 'open'); R.status('legacy path  never closed  OPEN  READ ONLY  session recorded', 'warn'); F.phase('breach'); W.classList.add('rx-breach'); stage('route', 'RX LOG · legacy path'); release(); h.push(sfx.openPath()); });

    // the breach: through the open path and into the log
    await step(1000, () => { W.classList.remove('rx-breach'); stage('breach'); sfx.riser(); });
    await step(800, () => { release(); sfx.impact(); stage('live', 'RX LOG · relay Cairn'); F.phase('live'); win.querySelector('.rx-close').textContent = 'Disconnect'; fstat.textContent = 'Farside · Cairn · Tern · Lantern · Marker Hill · Observatory'; });
    await step(700, () => { live(sid); });
  }
  function close() {
    if (!win) return;
    seq++; clearInterval(timer); timer = 0; pending = []; you = [];
    if (scene) { scene.stop(); scene = null; }
    win.remove(); win = feed = null;
    document.documentElement.classList.remove('rx-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  trig.addEventListener('click', open);
  trig._rx = { linesAt, SLOT, open, close };
  document.addEventListener('visibilitychange', () => { if (win && !document.hidden) tick(); });
})();
