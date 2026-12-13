// FindTheCrime — case screen controller.

import city from '../data/barcelona.js';
import cases from '../data/cases.js';
import { makeContext, timeRoute, lineBetween, fmt, describeTimetable, departureMarksShort, toMin } from './engine/route.js';
import { clueRefs, clueFamily, FAMILY_LABEL } from './engine/clues.js';
import { createMap, MODE_COLOR, MODE_NAME } from './ui/map.js';
import { CLUE_ICONS, ICONS, MODE_INFO, modeSample } from './ui/art.js';
import * as store from './ui/store.js';

const $ = (s) => document.querySelector(s);
const MAX_RAIDS = 3;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

for (const n of document.querySelectorAll('[data-icon]')) n.innerHTML = ICONS[n.dataset.icon] ?? '';

// ---------- state ----------
let index = 0;
let kase = null;
let ctx = null;
let st = store.freshState();
let timed = null;
let truth = null; // timed authored solution
let undoStack = [];
let redoStack = [];
let tool = 'trace';
let raidMode = false;
let pendingRaid = null;
let playing = false;
let lastClock = '';
let pinnedStep = null;

const placeName = (id) => ctx.places.get(id)?.name ?? id;

// ---------- map ----------
const map = createMap($('#map'), city, {
  onPlace: (id) => handlePlace(id),
  onLine: (id) => handleLine(id),
  onHover: (target, x, y) => showTip(target, x, y),
});

// ---------- key (legend) ----------
(function renderKey() {
  const modes = [...new Set(city.lines.map((l) => l.mode))];
  $('#modes').innerHTML = modes.map((m) => {
    const sample = modeSample(m, MODE_COLOR[m]);
    return `<li><svg viewBox="0 0 34 12" aria-hidden="true">${sample}</svg>${MODE_INFO[m].name}</li>`;
  }).join('');
  $('#timetables').innerHTML = city.lines.filter((l) => l.timetable).map((l) =>
    `<li style="--c:${MODE_COLOR[l.mode]}" title="Line ${l.id}: ${describeTimetable(l)}"><span class="chip-l">${l.id}</span><span class="tt"><b>every ${l.timetable.every}′</b><br>${departureMarksShort(l, 3)}</span></li>`,
  ).join('');
  $('#keyDetails').open = keyOpenByDefault();
})();
function keyOpenByDefault() { return innerWidth >= 1280 && innerHeight >= 820; }

// ---------- layout / fit ----------
function measureDock() {
  const dock = $('#dock').getBoundingClientRect();
  document.documentElement.style.setProperty('--dock-h', `${Math.round(innerHeight - dock.top)}px`);
  return dock;
}
function safeRect() {
  const dock = measureDock();
  const vw = innerWidth;
  let top = 16;
  if (vw <= 720) {
    top = Math.max($('#caseCard').getBoundingClientRect().bottom, $('.clock-card').getBoundingClientRect().bottom) + 8;
  }
  return { x: 12, y: top, w: vw - 24, h: Math.max(120, dock.top - 8 - top) };
}
const fitMap = (focusCrime = false) => {
  const avoid = innerWidth > 720
    ? [$('#caseCard'), $('.right-col')].map((n) => {
      const r = n.getBoundingClientRect();
      // The right column's height depends on the key; use the cards actually shown.
      const bottom = n.classList.contains('right-col')
        ? Math.max(...[...n.children].filter((c) => !c.hidden).map((c) => c.getBoundingClientRect().bottom))
        : r.bottom;
      return { x: r.x - 6, y: r.y - 6, w: r.width + 12, h: bottom - r.y + 12 };
    })
    : [];
  // Phones start zoomed in on the crime scene; larger screens show the whole map.
  map.fit(safeRect(), focusCrime && innerWidth <= 720 ? kase?.crime.place : null, avoid);
};
let lastWidth = innerWidth;
addEventListener('resize', () => {
  map.onResize();
  // Phones fire resize when the address bar slides; only refit when the width really changes.
  if (innerWidth !== lastWidth) { lastWidth = innerWidth; fitMap(true); } else measureDock();
});

// ---------- open a case ----------
function caseFromHash() {
  const m = /#\/barcelona\/(\d+)/.exec(location.hash);
  if (m) return Math.min(cases.length - 1, Math.max(0, Number(m[1]) - 1));
  return Math.min(cases.length - 1, Math.max(0, store.getPref('lastCase', 0)));
}

function openCase(i) {
  closeTransient();
  index = (i + cases.length) % cases.length;
  kase = cases[index];
  ctx = makeContext(city, kase);
  st = store.load(kase.id);
  undoStack = [];
  redoStack = [];
  pinnedStep = null;
  truth = timeRoute(ctx, kase.solution.route);
  // Drop any stored trace that no longer times correctly (e.g. data changed).
  const t = timeRoute(ctx, st.trace);
  if (t.error) st.trace = st.trace.slice(0, t.error.index);

  try { history.replaceState(null, '', `#/barcelona/${index + 1}`); } catch { /* file:// */ }
  store.setPref('lastCase', index);

  map.setCase(kase);
  renderCaseCard();
  renderClues();
  render();
  if (st.outcome) { map.drawTrueRoute(truth.legs); showSolution(); } else hideSolution();
  requestAnimationFrame(() => fitMap(true));
}

addEventListener('hashchange', () => {
  const i = caseFromHash();
  if (i !== index) openCase(i);
});

function renderCaseCard() {
  $('#caseNum').textContent = `${index + 1} / ${cases.length}`;
  $('#caseTitle').textContent = kase.title;
  $('#brief').textContent = kase.brief;
  $('#rulesBrief').textContent = kase.brief;
  $('#rulesCase').textContent = `Case ${index + 1} · ${kase.title}`;
  $('#crimeScene').textContent = placeName(kase.crime.place);
  $('#crimeTime').textContent = kase.crime.time;
  $('#skulls').innerHTML = Array.from({ length: 5 }, (_, i) => `<span class="${i < kase.skulls ? '' : 'off'}">${ICONS.skull}</span>`).join('');
  $('#skulls').setAttribute('aria-label', `Difficulty ${kase.skulls} of 5`);
  $('#skulls').setAttribute('role', 'img');
  document.title = `${kase.title} · FindTheCrime`;
}

function renderClues() {
  const wrap = $('#clues');
  wrap.innerHTML = '';
  kase.clues.forEach((c, i) => {
    const fam = clueFamily(c);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'clue';
    b.setAttribute('role', 'listitem');
    b.dataset.i = i;
    b.innerHTML = `<span class="clue-ico">${CLUE_ICONS[fam]}</span>
      <span><span class="micro clue-fam">${FAMILY_LABEL[fam]} · ${i + 1}</span><span class="clue-text">${c.text}</span></span>`;
    b.setAttribute('aria-label', `Clue ${i + 1}, ${FAMILY_LABEL[fam]}: ${c.text}`);
    const focus = () => { if (!playing) map.highlight(clueRefs(c, ctx)); };
    const blur = () => { if (!playing) map.highlight(pinnedStep); };
    b.addEventListener('pointerenter', focus);
    b.addEventListener('pointerleave', blur);
    b.addEventListener('focus', focus);
    b.addEventListener('blur', blur);
    b.addEventListener('click', () => commit(() => {
      st.struck = st.struck.includes(i) ? st.struck.filter((x) => x !== i) : [...st.struck, i];
    }));
    wrap.append(b);
  });
}

// ---------- render ----------
function render(opts = {}) {
  timed = timeRoute(ctx, st.trace);
  map.renderPencil(st, timed, { fresh: opts.fresh, hideout: st.outcome ? kase.solution.hideout : null });
  if (!playing) renderClock();
  // Clue cards
  for (const b of $('#clues').children) {
    const struck = st.struck.includes(Number(b.dataset.i));
    b.classList.toggle('struck', struck);
    b.setAttribute('aria-pressed', String(struck));
  }
  // Raids
  const used = st.raids.length;
  $('#raids').innerHTML = Array.from({ length: MAX_RAIDS }, (_, i) =>
    `<span class="badge${i < used ? ' used' : ''}" title="${i < used ? 'Raid used' : 'Raid left'}">${ICONS.badge}</span>`).join('');
  $('#raids').setAttribute('aria-label', `${MAX_RAIDS - used} raids left`);
  $('#raidCount').textContent = st.outcome ? '–' : MAX_RAIDS - used;
  $('#raidBtn').disabled = !!st.outcome;
  // Tools & history
  for (const b of document.querySelectorAll('.seg button')) b.setAttribute('aria-checked', String(b.dataset.tool === tool));
  $('#undo').disabled = undoStack.length === 0;
  $('#redo').disabled = redoStack.length === 0;
  $('#timer').textContent = fmtElapsed(st.elapsed);
}

function renderClock(override) {
  const end = timed.stops[timed.stops.length - 1];
  const t = override?.time ?? end.arrive;
  const text = fmt(t);
  const clock = $('#clock');
  if (text !== lastClock) {
    clock.textContent = text;
    if (!override && !reducedMotion()) { clock.classList.remove('pop'); void clock.offsetWidth; clock.classList.add('pop'); }
    lastClock = text;
  }
  if (override) { $('#clockSub').innerHTML = override.sub; return; }
  const legs = timed.legs.length;
  if (!legs) {
    $('#clockSub').innerHTML = `At the crime scene, <b>${placeName(end.place)}</b>`;
    return;
  }
  const last = timed.legs[legs - 1];
  const since = end.arrive - ctx.t0;
  const wait = last.wait ? ` · waited ${last.wait}′ for ${last.line}` : '';
  $('#clockSub').innerHTML = `<b>${placeName(end.place)}</b> · ${legs} leg${legs > 1 ? 's' : ''} · +${since}′${wait}`;
}

// ---------- undoable pencil actions ----------
const snapshot = () => JSON.stringify({ trace: st.trace, crossed: st.crossed, marks: st.marks, struck: st.struck });
const restore = (s) => Object.assign(st, JSON.parse(s));

function commit(mutate, opts = {}) {
  const before = snapshot();
  mutate();
  if (snapshot() === before) return;
  undoStack.push(before);
  if (undoStack.length > 200) undoStack.shift();
  redoStack = [];
  store.save(kase.id, st);
  render(opts);
}
function undo() {
  if (!undoStack.length) return;
  redoStack.push(snapshot());
  restore(undoStack.pop());
  store.save(kase.id, st);
  render();
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push(snapshot());
  restore(redoStack.pop());
  store.save(kase.id, st);
  render();
}

// ---------- tools ----------
function setTool(t) {
  tool = t;
  render();
}

function handlePlace(id) {
  if (playing) return;
  if (raidMode) return askRaid(id);
  if (st.outcome) return toast('This case is closed. Reset it to play again.');
  if (tool === 'trace') return traceTo(id);
  if (tool === 'cross') {
    return commit(() => {
      const c = st.crossed.places;
      st.crossed.places = c.includes(id) ? c.filter((x) => x !== id) : [...c, id];
    });
  }
  if (tool === 'mark') {
    const order = [undefined, '?', '✓', '★'];
    return commit(() => {
      const next = order[(order.indexOf(st.marks[id]) + 1) % order.length];
      st.marks = { ...st.marks };
      if (next) st.marks[id] = next; else delete st.marks[id];
    });
  }
}

function handleLine(id) {
  if (playing || raidMode) return;
  if (st.outcome) return toast('This case is closed. Reset it to play again.');
  if (tool === 'cross') {
    return commit(() => {
      const c = st.crossed.lines;
      st.crossed.lines = c.includes(id) ? c.filter((x) => x !== id) : [...c, id];
    });
  }
  if (tool === 'mark') return toast('Marks go on places. Use Cross out for lines.');
  // trace
  if (st.trace[st.trace.length - 1] === id) return commit(() => { st.trace = st.trace.slice(0, -1); });
  const end = timed.stops[timed.stops.length - 1].place;
  const line = ctx.lines.get(id);
  if (line.a !== end && line.b !== end) return toast(`Line ${id} doesn’t touch ${placeName(end)}, where your trace ends.`);
  extend(id);
}

function traceTo(id) {
  const stops = timed.stops;
  const at = stops.findIndex((s) => s.place === id);
  if (at === stops.length - 1) {
    if (!st.trace.length) toast('The trace starts here. Tap a neighbouring place to follow the killer.');
    return;
  }
  if (at >= 0) return commit(() => { st.trace = st.trace.slice(0, at); });
  const end = stops[stops.length - 1].place;
  const line = lineBetween(ctx, end, id);
  if (!line) return toast(`No line joins ${placeName(end)} and ${placeName(id)}. Trace from ${placeName(end)}.`);
  extend(line.id);
}

function extend(lineId) {
  const res = timeRoute(ctx, [...st.trace, lineId]);
  if (res.error) return toast(res.error.message);
  commit(() => { st.trace = [...st.trace, lineId]; }, { fresh: true });
}

function removeLastLeg() {
  if (st.outcome || !st.trace.length) return;
  commit(() => { st.trace = st.trace.slice(0, -1); });
}

// ---------- raids ----------
function enterRaidMode() {
  if (st.outcome || playing) return;
  raidMode = true;
  map.setRaidMode(true);
  map.highlight(null);
  $('#raidBar').hidden = false;
  $('#confirm').hidden = true;
}
function exitRaidMode() {
  raidMode = false;
  pendingRaid = null;
  map.setRaidMode(false);
  $('#raidBar').hidden = true;
  $('#confirm').hidden = true;
}
function askRaid(id) {
  if (id === kase.crime.place) return toast('That’s the crime scene. The killer left it at the time of the crime.');
  if (st.raids.includes(id)) return toast(`${placeName(id)} was already searched. It was empty.`);
  pendingRaid = id;
  const left = MAX_RAIDS - st.raids.length;
  $('#confirmText').innerHTML = `Raid ${placeName(id)}?<small>${left} raid${left > 1 ? 's' : ''} left${left === 1 ? ': this is your last one' : ''}.</small>`;
  $('#confirm').hidden = false;
  $('#confirmYes').focus();
}

async function doRaid(id) {
  exitRaidMode();
  st.raids = [...st.raids, id];
  const ok = id === kase.solution.hideout;
  if (ok) st.outcome = 'solved';
  else if (st.raids.length >= MAX_RAIDS) st.outcome = 'cold';
  else if (!st.crossed.places.includes(id)) st.crossed = { ...st.crossed, places: [...st.crossed.places, id] };
  store.save(kase.id, st);
  render();

  await siren();
  if (ok) showResult('solved');
  else if (st.outcome === 'cold') showResult('cold', id);
  else showResult('empty', id);
}

function siren() {
  if (reducedMotion()) return Promise.resolve();
  const s = $('#siren');
  s.classList.remove('on');
  void s.offsetWidth;
  s.classList.add('on');
  return new Promise((r) => setTimeout(r, 1300));
}

function starsFor() { return Math.max(1, MAX_RAIDS + 1 - st.raids.length); }

function showResult(kind, id) {
  const r = $('#result');
  $('#toast').hidden = true;
  const stamp = $('#stamp');
  stamp.className = `stamp${kind === 'empty' ? ' empty' : kind === 'cold' ? ' cold' : ''}`;
  stamp.style.animation = 'none'; void stamp.offsetWidth; stamp.style.animation = '';
  $('#stampText').textContent = kind === 'solved' ? 'Solved' : kind === 'cold' ? 'Cold case' : 'Empty room';
  $('#stampSub').textContent = kind === 'empty' ? placeName(id).toUpperCase() : `CASE ${kase.id}`;
  const hide = placeName(kase.solution.hideout);
  const arrive = fmt(truth.stops[truth.stops.length - 1].arrive);
  $('#stars').innerHTML = kind === 'solved'
    ? Array.from({ length: 3 }, (_, i) => `<span class="star${i < starsFor() ? '' : ' off'}" style="animation-delay:${0.45 + i * 0.15}s">${ICONS.star}</span>`).join('')
    : '';
  const left = MAX_RAIDS - st.raids.length;
  $('#resultLine').innerHTML = kind === 'solved'
    ? `The killer was hiding at <b>${hide}</b> and got there at ${arrive}. Solved in ${fmtElapsed(st.elapsed)} with ${st.raids.length} raid${st.raids.length > 1 ? 's' : ''}.`
    : kind === 'cold'
      ? `Three empty rooms. The killer slipped away from <b>${hide}</b>, where they’d been hiding since ${arrive}.`
      : `Nobody at ${placeName(id)}. ${left} raid${left > 1 ? 's' : ''} left.`;
  $('#resultEpilogue').textContent = kind !== 'empty' ? kase.epilogue ?? '' : '';
  $('#resultEpilogue').hidden = kind === 'empty' || !kase.epilogue;
  $('#resultActions').hidden = kind === 'empty';
  $('#resultNext').textContent = index === cases.length - 1 ? 'Back to case 1' : 'Next case';
  r.classList.toggle('shake', kind !== 'solved');
  r.hidden = false;
  if (kind === 'empty') {
    setTimeout(() => { r.hidden = true; toast(`${left} raid${left > 1 ? 's' : ''} left. ${placeName(id)} is crossed out.`); }, reducedMotion() ? 1400 : 1900);
  } else {
    $('#resultWatch').focus();
  }
}

async function watchRoute() {
  $('#result').hidden = true;
  if (playing) return;
  playing = true;
  map.highlight(null);
  $('#solutionCard').hidden = true;
  const caseId = kase.id;
  const finished = await map.playRoute(truth.legs, (t, i, done) => {
    const leg = truth.legs[i];
    renderClock({
      time: t,
      sub: done ? `<b>${placeName(kase.solution.hideout)}</b> · the hideout` : `Line ${leg.line} → <b>${placeName(leg.to)}</b>`,
    });
  });
  playing = false;
  lastClock = '';
  if (!finished || kase.id !== caseId) { renderClock(); return; } // case changed mid-playback
  showSolution();
}

function showSolution() {
  const steps = kase.solution.steps;
  $('#steps').innerHTML = steps.map((s, i) => `<li><button type="button" data-step="${i}" aria-pressed="false">${s.text}</button></li>`).join('');
  for (const b of $('#steps').querySelectorAll('button')) {
    const s = steps[Number(b.dataset.step)];
    const refs = { places: s.places ?? [], lines: s.lines ?? [] };
    b.addEventListener('pointerenter', () => map.highlight(refs));
    b.addEventListener('pointerleave', () => map.highlight(pinnedStep));
    b.addEventListener('focus', () => map.highlight(refs));
    b.addEventListener('blur', () => map.highlight(pinnedStep));
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      for (const o of $('#steps').querySelectorAll('button')) o.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-pressed', String(on));
      pinnedStep = on ? refs : null;
      map.highlight(pinnedStep);
    });
  }
  $('#solOutcome').innerHTML = st.outcome === 'solved'
    ? Array.from({ length: 3 }, (_, i) => `<span class="${i < starsFor() ? '' : 'off'}">${ICONS.star}</span>`).join('')
    : 'Cold case';
  $('#solNext').textContent = index === cases.length - 1 ? 'Case 1' : 'Next case';
  $('#solEpilogue').textContent = kase.epilogue ?? '';
  $('#solEpilogue').hidden = !kase.epilogue;
  $('#solutionCard').hidden = false;
  $('#keyDetails').open = false;
  map.drawTrueRoute(truth.legs);
}
function hideSolution() {
  $('#solutionCard').hidden = true;
  pinnedStep = null;
  map.highlight(null);
  $('#keyDetails').open = keyOpenByDefault();
}

function resetCase() {
  store.clear(kase.id);
  openCase(index);
  toast('Case reset. Fresh pencil, three raids.');
}

// ---------- tooltip / toast ----------
function showTip(target, x, y) {
  const tip = $('#tip');
  if (!target?.line || raidMode || matchMedia('(pointer: coarse)').matches) { tip.hidden = true; return; }
  const l = ctx?.lines.get(target.line);
  if (!l) { tip.hidden = true; return; }
  tip.innerHTML = `<b>Line ${l.id}</b> · ${MODE_NAME[l.mode]} · ${l.minutes}′ · <span class="mono">${describeTimetable(l)}</span>`;
  tip.hidden = false;
  const w = tip.offsetWidth;
  tip.style.transform = `translate(${Math.min(innerWidth - w - 8, x + 14)}px, ${y + 16}px)`;
}

let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2800);
}

function closeTransient() {
  exitRaidMode();
  $('#result').hidden = true;
  $('#rules').hidden = true;
  $('#tip').hidden = true;
}

// ---------- timer ----------
const fmtElapsed = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
setInterval(() => {
  if (!kase || document.hidden || st.outcome) return;
  st.elapsed += 1;
  $('#timer').textContent = fmtElapsed(st.elapsed);
  if (st.elapsed % 5 === 0) store.save(kase.id, st);
}, 1000);

// ---------- wiring ----------
for (const b of document.querySelectorAll('.seg button')) b.addEventListener('click', () => setTool(b.dataset.tool));
$('#undo').addEventListener('click', undo);
$('#redo').addEventListener('click', redo);
$('#raidBtn').addEventListener('click', () => (raidMode ? exitRaidMode() : enterRaidMode()));
$('#raidCancel').addEventListener('click', exitRaidMode);
$('#confirmNo').addEventListener('click', () => { pendingRaid = null; $('#confirm').hidden = true; });
$('#confirmYes').addEventListener('click', () => pendingRaid && doRaid(pendingRaid));
$('#prevCase').addEventListener('click', () => openCase(index - 1));
$('#nextCase').addEventListener('click', () => openCase(index + 1));
$('#rulesBtn').addEventListener('click', () => openRules());
$('#rulesClose').addEventListener('click', () => ($('#rules').hidden = true));
$('#rules').addEventListener('click', (e) => { if (e.target.id === 'rules') $('#rules').hidden = true; });
function askReset() {
  if (!st.trace.length && !st.raids.length && !st.crossed.places.length && !st.crossed.lines.length && !Object.keys(st.marks).length && !st.struck.length) return toast('Nothing to reset yet.');
  if (confirm('Reset this case? Your pencil marks and raids will be cleared.')) resetCase();
}
const openRules = () => { $('#rules').hidden = false; $('#rulesClose').focus(); };
$('#resetBtn').addEventListener('click', askReset);
$('#rulesReset').addEventListener('click', () => { $('#rules').hidden = true; askReset(); });
$('#rulesBtnM').addEventListener('click', openRules);
$('#zoomIn').addEventListener('click', () => map.zoomBy(1.25));
$('#zoomOut').addEventListener('click', () => map.zoomBy(0.8));
$('#fitBtn').addEventListener('click', () => fitMap());
$('#resultWatch').addEventListener('click', watchRoute);
$('#resultNext').addEventListener('click', () => openCase(index + 1));
$('#solNext').addEventListener('click', () => openCase(index + 1));
$('#solClose').addEventListener('click', hideSolution);
$('#replayBtn').addEventListener('click', watchRoute);
$('#keyDetails').addEventListener('toggle', () => requestAnimationFrame(measureDock));

addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey && e.key !== 'z' || e.ctrlKey && e.key !== 'z') return;
  const k = e.key;
  const onButton = e.target.closest?.('button, [role="button"], summary');
  if (!$('#welcome').hidden) {
    if (k === 'Escape') { markWelcomed(); $('#welcome').hidden = true; }
    return;
  }
  if (k === 'Escape') {
    if (!$('#rules').hidden) $('#rules').hidden = true;
    else if (!$('#result').hidden && !$('#resultActions').hidden) $('#result').hidden = true;
    else if (raidMode) exitRaidMode();
    else { pinnedStep = null; map.highlight(null); }
    return;
  }
  if (!$('#rules').hidden || !$('#result').hidden) return;
  if (k === '1') setTool('trace');
  else if (k === '2') setTool('cross');
  else if (k === '3') setTool('mark');
  else if ((k === 'z' || k === 'Z') && e.shiftKey) { e.preventDefault(); redo(); }
  else if (k === 'z') { e.preventDefault(); undo(); }
  else if (k === 'y') redo();
  else if (k === 'Backspace') { e.preventDefault(); removeLastLeg(); }
  else if (k === 'Enter' && !onButton) { e.preventDefault(); raidMode ? exitRaidMode() : enterRaidMode(); }
  else if (k === 'f' || k === 'F') fitMap();
  else if (k === '+' || k === '=') map.zoomBy(1.25);
  else if (k === '-' || k === '_') map.zoomBy(0.8);
  else if (k === 'r' || k === 'R') { $('#rules').hidden = false; $('#rulesClose').focus(); }
  else if (k === '[') openCase(index - 1);
  else if (k === ']') openCase(index + 1);
});

// ---------- first visit ----------
let welcomedThisLoad = false;
function maybeWelcome() {
  if (welcomedThisLoad || store.getPref('welcomed', false)) return;
  welcomedThisLoad = true;
  $('#welcome').hidden = false;
  $('#welcomeGuide').focus();
}
const markWelcomed = () => { welcomedThisLoad = true; store.setPref('welcomed', true); };
$('#welcomeGuide').addEventListener('click', markWelcomed);
$('#welcomeStart').addEventListener('click', () => { markWelcomed(); $('#welcome').hidden = true; });

// ---------- go ----------
openCase(caseFromHash());
maybeWelcome();

// Exposed for automated checks and curious detectives.
window.ftc = {
  get state() { return st; },
  get timed() { return timed; },
  get case() { return kase; },
  toMin,
};
