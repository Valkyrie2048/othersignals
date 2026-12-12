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
    [2, (r) => ['TERN', 'POSITION  baseline ' + fix(38 + r() * 6, 1) + ' AU  master’s log updated']],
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

  // ---------- chatter: the people on the band ----------
  const CONV = [
    [['FARSIDE/OM', 'Cairn, you still carrying 1633.1?'], ['CAIRN/RK', 'Carrying. Groups of five, then it starts over.'], ['FARSIDE/OM', 'Log it unresolved.'], ['CAIRN/RK', 'It has been unresolved for eleven years.']],
    [['MARKER HILL/W1', 'Receiver 3, night watch. I have something at 1522.9.'], ['CAIRN/RK', 'Two voices?'], ['MARKER HILL/W1', 'Yes.'], ['CAIRN/RK', 'Everyone finds those on their first night. Write up what you heard. Not what you think it was.']],
    [['TERN/MASTER', 'Cairn, Tern. Baseline extended to 41 AU. Holding.'], ['CAIRN/RK', 'Copied. Lantern, your side?'], ['LANTERN/HD', 'Lantern holding. Weather at 1688.8 again.'], ['CAIRN/RK', 'It is listed as weather.'], ['LANTERN/HD', 'I know what it is listed as.']],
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
    const conv = pick(r, CONV), s0 = 3 + Math.floor(r() * 16), gap = 2 + Math.floor(r() * 3);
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

  // ---------- the window ----------
  const clock = (ms) => { const d = new Date(ms); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()); };
  const stamp = (ms) => { const d = new Date(ms); return '2189-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + '  ' + clock(ms) + ' UTC'; };
  let win = null, feed = null, timer = 0, seq = 0, lastSlot = 0, pending = [], opened = 0, you = [], follow = true, lastFocus = null;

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
    for (let k = lastSlot + 1; k <= slot + 1; k++) pending.push(...linesAt(k));
    lastSlot = Math.max(lastSlot, slot + 1);
    pending.sort((a, b) => a.t - b.t);
    while (pending.length && pending[0].t <= now) emit(pending.shift());
    while (you.length && you[0].t <= now) emit(you.shift());
    const c = win.querySelector('.rx-clock'); if (c) c.textContent = stamp(now);
  }
  function open() {
    if (win) return;
    try { opened = (parseInt(localStorage.getItem(OPENKEY) || '0', 10) || 0) + 1; localStorage.setItem(OPENKEY, String(opened)); } catch (e) { opened = 1; }
    try { logged = JSON.parse(localStorage.getItem(LOGKEY)) || {}; } catch (e) {}
    lastFocus = document.activeElement;
    win = document.createElement('div');
    win.className = 'rx'; win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); win.setAttribute('aria-labelledby', 'rx-title');
    win.innerHTML = '<div class="rx-win rx-boot">' +
      '<div class="rx-head"><strong id="rx-title">Long Baseline Survey · RX LOG</strong><span>relay Cairn</span><span class="rx-flag">Restricted · terminal not cleared</span><span class="rx-clock"></span><button type="button" class="rx-close">Disconnect</button></div>' +
      '<div class="rx-feed" tabindex="0" aria-label="The receiving log"></div>' +
      '<div class="rx-foot"><span>Farside · Cairn · Tern · Lantern · Marker Hill · Observatory</span><span class="rx-decode">' + decodeNote() + '</span>' +
      (DESK ? '<a href="' + DESK + '">Open the receiving desk</a>' : '') + '</div></div>';
    feed = win.querySelector('.rx-feed');
    document.body.appendChild(win);
    document.documentElement.classList.add('rx-open');
    win.querySelector('.rx-close').addEventListener('click', close);
    win.addEventListener('click', (e) => { if (e.target === win) close(); });
    win.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      const f = [...win.querySelectorAll('button, a, [tabindex="0"]')], i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });
    feed.addEventListener('scroll', () => { follow = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40; });
    follow = true;
    win.querySelector('.rx-close').focus();

    // access: the terminal asks for the operator console, is refused, and finds an old path into the log that nobody closed
    const now = Date.now(), sid = ++seq; // timers from this session stop mattering once it is disconnected
    const boot = [
      [0, 'LONG BASELINE SURVEY  relay Cairn  operator console'],
      [260, 'credential  none  terminal reads as VISITOR'],
      [260, 'route  public site \u2192 operator console  checking'],
      [1100, 'route  public site \u2192 operator console  NOT PERMITTED', 'warn'],
      [420, 'route  public site \u2192 RX LOG  legacy path  never closed  open', 'warn'],
      [700, 'this terminal is not cleared for the receiving log', 'warn'],
      [420, 'access on legacy path  READ ONLY  session recorded', 'warn'],
      [500, 'stream open  backfill ' + Math.round(BACKFILL * SLOT / 60000) + ' min'],
    ];
    let at = 0; const times = boot.map(([d]) => (at += reduced ? 0 : d));
    boot.forEach(([, text, kind], i) => setTimeout(() => sid === seq && emit({ t: Date.now(), st: 'SYS', text, kind: kind || 'sys' }), times[i]));
    setTimeout(() => {
      if (sid !== seq) return;
      const w = win && win.querySelector('.rx-win'); if (w) w.classList.remove('rx-boot');
      const slot = Math.floor(Date.now() / SLOT), back = [];
      for (let k = slot - BACKFILL; k <= slot; k++) back.push(...linesAt(k));
      back.sort((a, b) => a.t - b.t);
      const old = back.filter((l) => l.t <= Date.now());
      pending = back.filter((l) => l.t > Date.now());
      lastSlot = slot;
      old.forEach((l, i) => setTimeout(() => sid === seq && emit(l), reduced ? 0 : i * 22));
      setTimeout(() => { if (sid === seq) timer = setInterval(tick, 250); }, reduced ? 0 : old.length * 22);
    }, times[times.length - 1] + 300);

    // after a while the relay notices the terminal; it is the one thing a log can do that a film cannot
    const t = now + 75000;
    you = [
      { t, st: 'CAIRN', who: 'RK', text: 'Who is on the public relay?', kind: 'chat' },
      { t: t + 5000, st: 'SYS', text: 'visitor terminal  legacy path  not cleared  attached 1 min  session ' + opened, kind: 'you' },
      { t: t + 11000, st: 'CAIRN', who: 'RK', text: opened > 2 ? 'Same one as before. Leave it. Visitors welcome.' : 'Leave it. Visitors welcome.', kind: 'chat' },
    ];
  }
  function close() {
    if (!win) return;
    seq++; clearInterval(timer); timer = 0; pending = []; you = [];
    win.remove(); win = feed = null;
    document.documentElement.classList.remove('rx-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  trig.addEventListener('click', open);
  trig._rx = { linesAt, SLOT, open, close };
  document.addEventListener('visibilitychange', () => { if (win && !document.hidden) tick(); });
})();
