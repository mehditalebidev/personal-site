// How to play — figures, practice case and links. Uses the game's own engine and map renderer.

import { practiceCity, practiceCase } from '../data/practice.js';
import barcelona from '../data/barcelona.js';
import cases from '../data/cases.js';
import { makeContext, timeRoute, lineBetween, fmt } from '../js/engine/route.js';
import { clueRefs, clueFamily, FAMILY_LABEL } from '../js/engine/clues.js';
import { createMap, MODE_COLOR } from '../js/ui/map.js';
import { CLUE_ICONS, ICONS, MODE_INFO, modeSample } from '../js/ui/art.js';

const $ = (s) => document.querySelector(s);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

for (const n of document.querySelectorAll('[data-icon]')) n.innerHTML = ICONS[n.dataset.icon] ?? '';
for (const n of document.querySelectorAll('[data-clue]')) n.innerHTML = CLUE_ICONS[n.dataset.clue] ?? '';

// ---------- hero: a night street map, like the book cover ----------
(function streets() {
  const svg = $('#streets');
  svg.setAttribute('viewBox', '0 0 1200 760');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cols = 16, rows = 10;
  const pts = [];
  for (let r = 0; r <= rows; r++) {
    pts.push([]);
    for (let c = 0; c <= cols; c++) pts[r].push([c * 80 + (rnd() - 0.5) * 50, r * 80 + (rnd() - 0.5) * 50]);
  }
  let d = '';
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const [x, y] = pts[r][c];
      if (c < cols && rnd() > 0.12) { const [x2, y2] = pts[r][c + 1]; d += `M${x.toFixed(0)} ${y.toFixed(0)}Q${((x + x2) / 2 + (rnd() - 0.5) * 20).toFixed(0)} ${((y + y2) / 2 + (rnd() - 0.5) * 20).toFixed(0)} ${x2.toFixed(0)} ${y2.toFixed(0)}`; }
      if (r < rows && rnd() > 0.12) { const [x2, y2] = pts[r + 1][c]; d += `M${x.toFixed(0)} ${y.toFixed(0)}L${x2.toFixed(0)} ${y2.toFixed(0)}`; }
      if (r < rows && c < cols && rnd() > 0.8) { const [x2, y2] = pts[r + 1][c + 1]; d += `M${x.toFixed(0)} ${y.toFixed(0)}L${x2.toFixed(0)} ${y2.toFixed(0)}`; }
    }
  }
  svg.innerHTML = `<path d="${d}" stroke-width="2"/>
    <path d="M-20 600Q300 520 620 560T1220 420" stroke-width="7" opacity=".7"/>
    <path d="M200 -20Q260 300 180 780" stroke-width="5" opacity=".6"/>`;
})();

// ---------- the map anatomy figure ----------
(function anatomy() {
  const city = {
    id: 'anatomy', paper: '#f6e7c8', width: 860, height: 430,
    bounds: { x: 30, y: 125, w: 800, h: 400 },
    places: [
      { id: 'sagrada', name: 'Sagrada Família', art: 'sagrada', x: 200, y: 300, dx: -60 },
      { id: 'batllo', name: 'Casa Batlló', art: 'batllo', x: 650, y: 300, dx: -60 },
    ],
    lines: [{ id: 'A', a: 'sagrada', b: 'batllo', mode: 'metro', minutes: 7, timetable: { first: '05:00', every: 6, last: '23:54' } }],
    eixample: { x: 300, y: 160, w: 280, h: 240, block: 46, angle: -45 },
  };
  const svg = $('#anatomy');
  const m = createMap(svg, city, {}, { interactive: false });
  m.setCase({ crime: { place: 'sagrada', time: '22:00' }, clues: [] });
  // A figure, not a control: take the map items out of the tab order.
  for (const n of svg.querySelectorAll('[tabindex]')) { n.removeAttribute('tabindex'); n.removeAttribute('role'); n.removeAttribute('aria-label'); }
  const nums = [[1, 548, 172], [2, 80, 158], [3, 372, 342], [4, 500, 262], [5, 692, 300]];
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.innerHTML = nums.map(([n, x, y]) => `<g class="num" transform="translate(${x} ${y})"><circle r="17"/><text y="7">${n}</text></g>`).join('');
  svg.append(g);
  const fit = () => m.fit({ x: 0, y: 0, w: svg.clientWidth, h: svg.clientHeight });
  fit();
  addEventListener('resize', fit);
})();

// ---------- transport key ----------
const MODE_NOTES = {
  foot: ['Always there. Leaves any time.', false],
  bike: ['Leaves any time.', false],
  taxi: ['Leaves any time.', false],
  bus: ['Runs on a timetable.', true],
  metro: ['Fast, runs on a timetable.', true],
  tram: ['Runs on a timetable.', true],
  ferry: ['Crosses water, on a timetable.', true],
  cable: ['Over the harbour, on a timetable.', true],
};
$('#modesGrid').innerHTML = Object.entries(MODE_NOTES).map(([m, [note, sched]]) =>
  `<li class="card"><svg viewBox="0 0 34 12" aria-hidden="true">${modeSample(m, MODE_COLOR[m])}</svg>
    <b>${MODE_INFO[m].name}${sched ? '<span class="sched">● scheduled</span>' : ''}</b><span>${note}</span></li>`).join('');

// ---------- timeline ticks ----------
$('.tl-ticks').innerHTML = Array.from({ length: 9 }, (_, i) => {
  const x = 40 + i * 5 * 17;
  const label = i % 2 === 0 ? `<text x="${x}" y="134">${fmt(22 * 60 + i * 5)}</text>` : '';
  return `<line x1="${x}" y1="104" x2="${x}" y2="116"/>${label}`;
}).join('');

// ---------- clue families ----------
const FAMILIES = [
  ['camera', 'Puts the killer at a place at an exact time, or shows a line they rode.', 'The camera above La Pedrera’s door caught the killer at 22:07.'],
  ['witness', 'What someone saw: a place visited or never visited, the order of places, a kind of transport used or never used.', 'He hates bicycles. He never learned to ride one.'],
  ['service', 'A line was closed or not running, so the killer couldn’t have used it.', 'Bus line R was out of service after 22:00.'],
  ['clock', 'When the killer reached the hideout, or how long the whole escape took.', 'His phone went dark inside the hideout at 22:27.'],
  ['trail', 'The shape of the route: how many journeys, never the same transport twice in a row.', 'His travel card shows exactly five journeys.'],
  ['evidence', 'Things found on him: tickets and receipts with lines, times and counts.', 'A ferry ticket for line M, stamped 22:20.'],
];
$('#clueGrid').innerHTML = FAMILIES.map(([fam, what, ex]) =>
  `<li class="card"><span class="ico">${CLUE_ICONS[fam]}</span><b>${FAMILY_LABEL[fam]}</b><span class="what">${what}</span><span class="ex">${ex}</span></li>`).join('');

// ---------- stars ----------
for (const n of document.querySelectorAll('.st')) {
  const k = Number(n.dataset.n);
  n.innerHTML = Array.from({ length: 3 }, (_, i) => `<span class="${i < k ? '' : 'off'}">${ICONS.star}</span>`).join('');
  n.setAttribute('aria-label', `${k} star${k > 1 ? 's' : ''}`);
  n.setAttribute('role', 'img');
}

// ---------- case links ----------
const nameOf = (id) => barcelona.places.find((p) => p.id === id)?.name ?? id;
$('#caseCards').innerHTML = cases.map((c, i) => `<li><a href="../#/barcelona/${i + 1}">
  <span class="num">Case ${i + 1} · ${c.id}</span>
  <span class="ttl">${c.title}</span>
  <span class="sk" aria-label="Difficulty ${c.skulls} of 5">${Array.from({ length: 5 }, (_, k) => `<span class="${k < c.skulls ? '' : 'off'}">${ICONS.skull}</span>`).join('')}</span>
  <span class="scene">Crime at ${nameOf(c.crime.place)}, ${c.crime.time}</span>
  <span class="pill small primary go">Open case ${i + 1} ${ICONS.next}</span></a></li>`).join('');

// ---------- table of contents: highlight the section in view ----------
(function toc() {
  const links = [...document.querySelectorAll('.toc a')];
  const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { links.forEach((a) => a.classList.remove('on')); byId.get(e.target.id)?.classList.add('on'); }
  }, { rootMargin: '-40% 0px -55% 0px' });
  for (const id of byId.keys()) { const s = document.getElementById(id); if (s) io.observe(s); }
})();

// ---------- practice case ----------
const ctx = makeContext(practiceCity, practiceCase);
const truth = timeRoute(ctx, practiceCase.solution.route);
const hideout = practiceCase.solution.hideout;
const nameP = (id) => ctx.places.get(id)?.name ?? id;
const p = { trace: [], raids: [], struck: [], raidMode: false, solved: false, step: 0 };
let timed = timeRoute(ctx, []);
let lastClock = '';
let hintTimer = 0;

const pmap = createMap($('#pmap'), practiceCity, {
  onPlace: (id) => onPlace(id),
  onLine: (id) => onLine(id),
}, { interactive: false });
pmap.setCase(practiceCase);
const fitPractice = () => { const s = $('#pmap'); pmap.fit({ x: 6, y: 6, w: s.clientWidth - 12, h: s.clientHeight - 12 }); };
fitPractice();
addEventListener('resize', fitPractice);

// Clue cards
$('#pClues').innerHTML = practiceCase.clues.map((c, i) => {
  const fam = clueFamily(c);
  return `<button type="button" class="pclue" role="listitem" data-i="${i}" aria-pressed="false">
    <span class="ico">${CLUE_ICONS[fam]}</span><span><span class="micro">${FAMILY_LABEL[fam]} · ${i + 1}</span><span class="t">${c.text}</span></span></button>`;
}).join('');
for (const b of $('#pClues').children) {
  const c = practiceCase.clues[Number(b.dataset.i)];
  const on = () => pmap.highlight(clueRefs(c, ctx));
  const off = () => pmap.highlight(null);
  b.addEventListener('pointerenter', on);
  b.addEventListener('pointerleave', off);
  b.addEventListener('focus', on);
  b.addEventListener('blur', off);
  b.addEventListener('click', () => {
    const i = Number(b.dataset.i);
    p.struck = p.struck.includes(i) ? p.struck.filter((x) => x !== i) : [...p.struck, i];
    b.classList.toggle('struck', p.struck.includes(i));
    b.setAttribute('aria-pressed', String(p.struck.includes(i)));
  });
}

function render(fresh = false) {
  timed = timeRoute(ctx, p.trace);
  const crossed = p.raids.filter((id) => id !== hideout);
  pmap.renderPencil({ trace: p.trace, crossed: { places: crossed, lines: [] }, marks: {}, raids: p.raids }, timed, { fresh, hideout: p.solved ? hideout : null });
  const end = timed.stops[timed.stops.length - 1];
  setClock(end.arrive);
  const legs = timed.legs.length;
  const last = timed.legs[legs - 1];
  $('#pClockSub').innerHTML = legs
    ? `<b>${nameP(end.place)}</b> · ${legs} leg${legs > 1 ? 's' : ''} · +${end.arrive - ctx.t0}′${last?.wait ? ` · waited ${last.wait}′` : ''}`
    : `At the crime scene, <b>${nameP(end.place)}</b>`;
  $('#pUndo').disabled = !legs || p.solved;
  $('#pRaid').disabled = p.solved;
  $('#pRaid').setAttribute('aria-pressed', String(p.raidMode));
  if (!hintTimer) hint();
}

function setClock(t) {
  const text = fmt(t);
  const el = $('#pClock');
  if (text === lastClock) return;
  el.textContent = text;
  $('#pClockMini').textContent = text;
  lastClock = text;
  if (!reduced()) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}

function hint(msg, warn = false) {
  const h = $('#pHint');
  clearTimeout(hintTimer);
  hintTimer = 0;
  h.classList.toggle('warn', warn);
  if (msg) {
    h.innerHTML = msg;
    if (warn) hintTimer = setTimeout(() => { hintTimer = 0; hint(); }, 2600);
    return;
  }
  const end = timed.stops[timed.stops.length - 1];
  h.innerHTML = p.solved
    ? 'Case solved. <b>Start over</b> to try it again.'
    : p.raidMode
      ? '<b>Raid mode:</b> tap the place where you think the killer is hiding.'
      : timed.legs.length
        ? `Your trace ends at <b>${nameP(end.place)}</b> at <b>${fmt(end.arrive)}</b>. Keep going, or press <b>Raid</b> when you’re sure.`
        : `Tap a place next to the crime scene (<b>${nameP(ctx.start)}</b>) to start the trace. Point at a clue to see what it refers to.`;
}

function onPlace(id) {
  if (p.raidMode) return raid(id);
  if (p.solved) return hint('This one’s solved. Press <b>Start over</b> to replay it.', true);
  const stops = timed.stops;
  const at = stops.findIndex((s) => s.place === id);
  if (at === stops.length - 1) return hint(p.trace.length ? 'That’s where your trace ends. Tap a neighbouring place to go on.' : 'The trace starts here. Tap a neighbouring place.', true);
  if (at >= 0) { p.trace = p.trace.slice(0, at); return render(); }
  const end = stops[stops.length - 1].place;
  const line = lineBetween(ctx, end, id);
  if (!line) return hint(`No line joins ${nameP(end)} and ${nameP(id)}. Trace from ${nameP(end)}.`, true);
  extend(line.id);
}

function onLine(id) {
  if (p.raidMode || p.solved) return;
  if (p.trace[p.trace.length - 1] === id) { p.trace = p.trace.slice(0, -1); return render(); }
  const end = timed.stops[timed.stops.length - 1].place;
  const l = ctx.lines.get(id);
  if (l.a !== end && l.b !== end) return hint(`Line ${id} doesn’t touch ${nameP(end)}, where your trace ends.`, true);
  extend(id);
}

function extend(lineId) {
  const res = timeRoute(ctx, [...p.trace, lineId]);
  if (res.error) return hint(res.error.message, true);
  p.trace = [...p.trace, lineId];
  render(true);
}

function setRaidMode(on) {
  p.raidMode = on;
  pmap.setRaidMode(on);
  render();
}

function result(kind, html) {
  const r = $('#pResult');
  r.className = `presult ${kind}`;
  r.innerHTML = html;
  r.hidden = false;
  r.style.animation = 'none'; void r.offsetWidth; r.style.animation = '';
}

async function raid(id) {
  setRaidMode(false);
  if (id === ctx.start) return result('info', 'That’s the crime scene. The killer left it at 22:00.');
  if (p.raids.includes(id)) return result('info', `${nameP(id)} was already searched. It was empty.`);
  p.raids = [...p.raids, id];
  if (id !== hideout) {
    render();
    return result('bad', `<span class="stampish">Empty room</span> Nobody at ${nameP(id)}. It’s crossed out now. In a real case that would cost one of your three raids. Try again!`);
  }
  p.solved = true;
  render();
  result('ok', `<span class="stampish">Solved</span> The killer was hiding at <b>${nameP(hideout)}</b>, arriving at ${fmt(truth.stops[truth.stops.length - 1].arrive)}. Watch the real route…`);
  await play();
}

async function play() {
  const finished = await pmap.playRoute(truth.legs, (t) => setClock(t));
  if (!finished) return; // reset while playing
  lastClock = '';
  setClock(truth.stops[truth.stops.length - 1].arrive);
  $('#pClockSub').innerHTML = `<b>${nameP(hideout)}</b> · the hideout`;
}

function revealNext() {
  const steps = practiceCase.solution.steps;
  if (p.step >= steps.length) return;
  const s = steps[p.step];
  const li = document.createElement('li');
  li.textContent = s.text;
  const refs = { places: s.places ?? [], lines: s.lines ?? [] };
  li.addEventListener('pointerenter', () => pmap.highlight(refs));
  li.addEventListener('pointerleave', () => pmap.highlight(null));
  $('#pSteps').append(li);
  $('#pSteps').hidden = false;
  pmap.highlight(refs);
  p.step++;
  const done = p.step >= steps.length;
  $('#pNext').hidden = done;
  if (done) {
    pmap.highlight(null);
    p.solved = true;
    render();
    result('ok', `<span class="stampish">Solved</span> Route <b>A → C → E</b>: the killer is hiding at <b>${nameP(hideout)}</b>.`);
    play();
  }
}

$('#pUndo').addEventListener('click', () => { p.trace = p.trace.slice(0, -1); render(); });
$('#pReset').addEventListener('click', () => {
  Object.assign(p, { trace: [], raids: [], raidMode: false, solved: false, step: 0 });
  pmap.setRaidMode(false);
  pmap.clearFx();
  pmap.highlight(null);
  $('#pResult').hidden = true;
  $('#pSteps').innerHTML = '';
  $('#pSteps').hidden = true;
  $('#pNext').hidden = true;
  $('#pReveal').hidden = false;
  lastClock = '';
  render();
});
$('#pRaid').addEventListener('click', () => setRaidMode(!p.raidMode));
$('#pReveal').addEventListener('click', () => { $('#pReveal').hidden = true; revealNext(); });
$('#pNext').addEventListener('click', revealNext);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && p.raidMode) setRaidMode(false); });

render();

// Exposed for automated checks.
window.practice = { get state() { return p; }, get clock() { return $('#pClock').textContent; } };
