(() => {
  'use strict';

  const SCENARIOS = [
    { key: 'offline_fast_hashing_1e10_per_second', name: 'Stolen database, weak hash', rate: '10 billion guesses/sec', per: 1e10 },
    { key: 'offline_slow_hashing_1e4_per_second', name: 'Stolen database, strong hash', rate: '10,000 guesses/sec', per: 1e4 },
    { key: 'online_no_throttling_10_per_second', name: 'Login page, no limits', rate: '10 guesses/sec', per: 10 },
    { key: 'online_throttling_100_per_hour', name: 'Login page with lockouts', rate: '100 guesses/hour', per: 100 / 3600 },
  ];

  const MIN = 60;
  const HOUR = 3600;
  const DAY = 86400;
  const YEAR = 31557600;
  const UNIVERSE = 4.35e17; // age of the universe in seconds

  // Timeline is log10(seconds) from 0.1s to the age of the universe.
  const LOG_MIN = -1;
  const LOG_MAX = Math.log10(UNIVERSE);
  const LANDMARKS = [
    { s: 0.1, label: 'Instant' },
    { s: MIN, label: '1 min', minor: true },
    { s: DAY, label: '1 day' },
    { s: YEAR, label: '1 year' },
    { s: 80 * YEAR, label: 'A lifetime', minor: true },
    { s: 1e6 * YEAR, label: '1M years', minor: true },
    { s: UNIVERSE, label: 'Age of the\nuniverse' },
  ];

  const SCRAMBLE = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*?';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (id) => document.getElementById(id);
  const pw = $('pw');
  const toggle = $('toggle');
  const resultEl = $('result');
  const glyphsEl = $('glyphs');
  const stampEl = $('stamp');
  const timeEl = $('readout-time');
  const subEl = $('readout-sub');
  const labelEl = $('readout-label');
  const fillEl = $('fill');
  const markerEl = $('marker');
  const scenariosEl = $('scenarios');
  const whyEl = $('why');
  const breakdownEl = $('breakdown');
  const adviceEl = $('advice');

  let scenario = SCENARIOS[0];
  let result = null;
  let shownLog = LOG_MIN; // what the readout currently displays, for smooth animation
  let readoutAnim = 0;
  let vault = null;

  // ---------- formatting ----------

  function plural(n, unit) { return `${n} ${unit}${n === 1 ? '' : 's'}`; }

  function bigNumber(n) {
    const names = [[1e15, 'quadrillion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
    for (const [v, name] of names) {
      if (n >= v) {
        const x = n / v;
        return `${x < 10 ? x.toFixed(1).replace(/\.0$/, '') : Math.round(x)} ${name}`;
      }
    }
    return String(Math.round(n));
  }

  function superscript(n) {
    const map = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
    return String(n).replace(/./g, (c) => map[c] || c);
  }

  function humanTime(s) {
    if (s < 1) return 'Instantly';
    if (s < MIN) return plural(Math.round(s), 'second');
    if (s < HOUR) return plural(Math.round(s / MIN), 'minute');
    if (s < DAY) return plural(Math.round(s / HOUR), 'hour');
    if (s < 31 * DAY) return plural(Math.round(s / DAY), 'day');
    if (s < YEAR) return plural(Math.round(s / (YEAR / 12)), 'month');
    const y = s / YEAR;
    if (y < 1000) return plural(Math.round(y), 'year');
    if (y < 1e18) return `${bigNumber(y)} years`;
    return `10${superscript(Math.floor(Math.log10(y)))} years`;
  }

  function compactCount(n) {
    if (n < 1e4) return Math.round(n).toLocaleString();
    if (n < 1e18) return bigNumber(n);
    return `10${superscript(Math.floor(Math.log10(n)))}`;
  }

  // Colour by how long the password survives under the chosen scenario.
  function tierForSeconds(s) {
    if (s < HOUR) return 0;
    if (s < 30 * DAY) return 1;
    if (s < 100 * YEAR) return 2;
    if (s < 1e6 * YEAR) return 3;
    return 4;
  }

  function pct(log) {
    return Math.max(0, Math.min(1, (log - LOG_MIN) / (LOG_MAX - LOG_MIN))) * 100;
  }

  function secondsFor(res, sc) {
    return res.crack_times_seconds[sc.key];
  }

  const isMasked = () => pw.type === 'password';
  const mask = (s) => (isMasked() ? '•'.repeat([...s].length) : s);

  // ---------- timeline ----------

  function buildLandmarks() {
    const ol = $('landmarks');
    ol.innerHTML = '';
    for (const lm of LANDMARKS) {
      const li = document.createElement('li');
      li.style.left = pct(Math.log10(lm.s)) + '%';
      li.textContent = lm.label;
      if (lm.minor) li.className = 'minor';
      ol.appendChild(li);
    }
    const track = document.querySelector('.track');
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--track-w', track.clientWidth + 'px');
    }).observe(track);
  }

  function setScoreColor(tier) {
    document.documentElement.style.setProperty('--score', tier == null ? 'var(--faint)' : `var(--s${tier})`);
  }

  function drawReadout(log) {
    const p = pct(log);
    fillEl.style.width = p + '%';
    markerEl.style.left = p + '%';
    timeEl.textContent = humanTime(Math.pow(10, log));
  }

  function animateReadout(targetLog) {
    cancelAnimationFrame(readoutAnim);
    const from = shownLog;
    const clampedTarget = Math.min(targetLog, LOG_MAX + 3);
    if (reduceMotion) {
      shownLog = clampedTarget;
      drawReadout(targetLog);
      return;
    }
    const dur = 700 + Math.min(600, Math.abs(clampedTarget - from) * 40);
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      shownLog = from + (clampedTarget - from) * e;
      drawReadout(t === 1 ? targetLog : shownLog);
      if (t < 1) readoutAnim = requestAnimationFrame(step);
    };
    readoutAnim = requestAnimationFrame(step);
  }

  // ---------- vault (scramble animation) ----------

  function randomGlyph() { return SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0]; }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function stopVault() {
    if (vault) cancelAnimationFrame(vault.raf);
    vault = null;
  }

  function idleVault() {
    stopVault();
    glyphsEl.innerHTML = '<span class="idle">••••••••</span>';
    stampEl.className = 'stamp';
    stampEl.textContent = '';
  }

  // Characters "lock in" as the attacker finds them. Weak passwords lock fast and
  // get stamped CRACKED; strong ones only partly lock and keep scrambling.
  function runVault(password, seconds) {
    stopVault();
    const chars = [...password];
    const target = chars.map((c) => (isMasked() ? '•' : c));
    glyphsEl.innerHTML = '';
    const spans = target.map(() => {
      const s = document.createElement('span');
      s.className = 'g';
      glyphsEl.appendChild(s);
      return s;
    });

    const log = Math.log10(Math.max(seconds, 1e-3));
    const frac = pct(log) / 100;
    const cracked = seconds < YEAR;
    const order = shuffle(chars.map((_, i) => i));
    const lockCount = cracked ? chars.length : Math.floor(chars.length * Math.max(0, 0.7 - frac * 0.7));
    const lockDur = cracked ? 250 + frac * 2400 : 1600;

    stampEl.className = 'stamp';
    stampEl.textContent = cracked ? 'Cracked' : 'Still guessing';

    const locked = new Array(chars.length).fill(false);
    const t0 = performance.now();
    let lastTick = 0;
    const state = { raf: 0 };
    vault = state;

    const finish = () => {
      stampEl.classList.add('show');
    };

    if (reduceMotion) {
      spans.forEach((s, i) => {
        const on = order.indexOf(i) < lockCount;
        s.textContent = on ? target[i] : '?';
        s.classList.toggle('locked', on);
      });
      finish();
      return;
    }

    const frame = (now) => {
      if (vault !== state) return;
      const t = Math.min(1, (now - t0) / lockDur);
      const n = Math.floor(lockCount * t);
      for (let k = 0; k < n; k++) {
        const i = order[k];
        if (!locked[i]) {
          locked[i] = true;
          spans[i].textContent = target[i];
          spans[i].classList.add('locked');
        }
      }
      if (now - lastTick > 55) {
        lastTick = now;
        spans.forEach((s, i) => { if (!locked[i]) s.textContent = randomGlyph(); });
      }
      if (t === 1 && !stampEl.classList.contains('show')) finish();
      // Cracked passwords stop when done; strong ones keep the attacker busy.
      if (t < 1 || locked.some((l) => !l)) state.raf = requestAnimationFrame(frame);
    };
    state.raf = requestAnimationFrame(frame);
  }

  // ---------- scenarios ----------

  function buildScenarios() {
    scenariosEl.innerHTML = '';
    SCENARIOS.forEach((sc, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'scenario';
      b.setAttribute('role', 'radio');
      b.dataset.idx = idx;
      b.innerHTML = `<span class="name"></span><span class="rate"></span><span class="t">—</span>`;
      b.querySelector('.name').textContent = sc.name;
      b.querySelector('.rate').textContent = sc.rate;
      b.addEventListener('click', () => selectScenario(idx, false));
      b.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        selectScenario((idx + d + SCENARIOS.length) % SCENARIOS.length, true);
      });
      scenariosEl.appendChild(b);
    });
    syncScenarioButtons();
  }

  function syncScenarioButtons() {
    [...scenariosEl.children].forEach((b, i) => {
      const on = SCENARIOS[i] === scenario;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
      b.querySelector('.t').textContent = result ? humanTime(secondsFor(result, SCENARIOS[i])) : '—';
    });
  }

  function selectScenario(idx, focus) {
    scenario = SCENARIOS[idx];
    syncScenarioButtons();
    if (focus) scenariosEl.children[idx].focus();
    if (result) render(false);
  }

  // ---------- breakdown ----------

  const DICT_LABELS = {
    passwords: 'common password',
    english_wikipedia: 'common English word',
    female_names: 'common name',
    male_names: 'common name',
    surnames: 'common surname',
    us_tv_and_film: 'word from TV & film',
    user_inputs: 'personal info',
  };

  function describe(m) {
    switch (m.pattern) {
      case 'dictionary': {
        let s = DICT_LABELS[m.dictionary_name] || 'dictionary word';
        if (m.dictionary_name === 'passwords' && m.rank) s = `#${m.rank.toLocaleString()} most common password`;
        if (m.reversed) s += ', reversed';
        if (m.l33t) {
          const subs = Object.entries(m.sub || {}).map(([k, v]) => `${v}→${k}`).join(' ');
          s += `, with l33t swaps (${subs})`;
        }
        return s;
      }
      case 'spatial': return m.graph === 'keypad' || m.graph === 'mac_keypad' ? 'number-pad pattern' : 'keyboard pattern';
      case 'repeat': return 'repeated characters';
      case 'sequence': return 'predictable sequence';
      case 'regex': return m.regex_name === 'recent_year' ? 'recent year' : 'predictable pattern';
      case 'date': return 'looks like a date';
      case 'bruteforce':
        if (!m.token.trim()) return 'separator';
        return tierForGuesses(m.guesses) >= 3 ? 'random characters (good)' : 'random characters, but short';
      default: return m.pattern;
    }
  }

  function tierForGuesses(g) {
    const l = Math.log10(g);
    if (l < 3) return 0;
    if (l < 5) return 1;
    if (l < 7) return 2;
    if (l < 9) return 3;
    return 4;
  }

  function renderBreakdown(res) {
    breakdownEl.innerHTML = '';
    res.sequence.forEach((m, i) => {
      const d = document.createElement('div');
      d.className = 'chunk';
      d.style.setProperty('--c', m.token.trim() ? `var(--s${tierForGuesses(m.guesses)})` : 'var(--faint)');
      d.style.animationDelay = i * 70 + 'ms';
      const tok = document.createElement('span');
      tok.className = 'tok';
      tok.textContent = mask(m.token).replace(/ /g, '␣');
      const lbl = document.createElement('span');
      lbl.className = 'lbl';
      lbl.textContent = describe(m);
      const g = document.createElement('span');
      g.className = 'guesses';
      g.textContent = `~${compactCount(m.guesses)} guesses`;
      d.append(tok, lbl, g);
      breakdownEl.appendChild(d);
    });

    adviceEl.innerHTML = '';
    const add = (cls, text) => {
      const li = document.createElement('li');
      li.className = cls;
      li.textContent = text;
      adviceEl.appendChild(li);
    };
    const fb = res.feedback || {};
    if (fb.warning) add('warn', fb.warning);
    (fb.suggestions || []).forEach((s) => add('tip', s));
    if (!fb.warning && !(fb.suggestions || []).length) {
      // Judge by the worst case (a leaked, fast-hashed database), not zxcvbn's score alone.
      const worst = secondsFor(res, SCENARIOS[0]);
      add(worst >= 1e6 * YEAR ? 'good' : 'tip', worst >= 1e6 * YEAR
        ? "Strong. Now make sure you don't use it on any other site."
        : worst >= 100 * YEAR
          ? "No obvious patterns, and it holds up well. A couple more random words would make it rock solid."
          : "No obvious patterns, but it's too short to survive a leaked database. Add a few random words.");
    }
  }

  // ---------- main render ----------

  function render(recompute) {
    const value = pw.value;
    if (!value) {
      result = null;
      resultEl.dataset.state = 'empty';
      setScoreColor(null);
      cancelAnimationFrame(readoutAnim);
      shownLog = LOG_MIN;
      drawReadout(LOG_MIN);
      timeEl.textContent = '—';
      labelEl.textContent = 'Time to crack';
      subEl.textContent = 'Start typing to see the estimate.';
      whyEl.hidden = true;
      idleVault();
      syncScenarioButtons();
      return;
    }

    if (recompute || !result) result = window.zxcvbn(value);
    const seconds = secondsFor(result, scenario);
    const tier = tierForSeconds(seconds);
    resultEl.dataset.state = 'scored';
    setScoreColor(tier);
    labelEl.textContent = seconds < 1 ? 'Time to crack' : 'Time to crack: about';
    animateReadout(Math.log10(Math.max(seconds, 1e-3)));

    const guesses = `~${compactCount(result.guesses)} guesses needed`;
    subEl.textContent = seconds > UNIVERSE
      ? `${guesses}. That's longer than the universe has existed.`
      : `${guesses}, at ${scenario.rate}.`;

    whyEl.hidden = false;
    renderBreakdown(result);
    syncScenarioButtons();
    runVault(value, seconds);
  }

  // ---------- wiring ----------

  let pending = 0;
  pw.addEventListener('input', () => {
    clearTimeout(pending);
    pending = setTimeout(() => render(true), 90);
  });

  toggle.addEventListener('click', () => {
    const show = isMasked();
    pw.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    if (pw.value) render(true);
  });

  document.querySelectorAll('[data-try]').forEach((b) => {
    b.addEventListener('click', () => {
      pw.value = b.dataset.try;
      if (isMasked()) toggle.click(); // examples aren't secret, so show them
      else render(true);
      pw.focus();
    });
  });

  buildLandmarks();
  buildScenarios();
  idleVault();
  if (pw.value) render(true); // browser may restore the field on reload
})();
