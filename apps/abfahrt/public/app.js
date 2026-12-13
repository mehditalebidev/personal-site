// Abfahrt München: a "when do I leave" board for any stops and lines in the MVV area.

const TZ = 'Europe/Berlin';
const fmtHM = new Intl.DateTimeFormat('de-DE', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fmtHMS = new Intl.DateTimeFormat('de-DE', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const fmtDate = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
const fmtDay = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short' });
const hm = (ms) => fmtHM.format(ms);

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const setHTML = (el, html) => { if (el._html !== html) { el._html = html; el.innerHTML = html; } };
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const uniq = (arr) => [...new Set(arr)];
// "Moosach Bahnhof" and "Moosach Bf." are the same place.
const normDest = (s) => String(s || '').replace(/\bBahnhof\b/g, 'Bf.').replace(/(S|s)traße\b/g, '$1tr.').toLowerCase().trim();

/* ------------------------------------------------------------------ lines & colours */

const MODE = {
  SBAHN: { name: 'S-Bahn', order: 0, color: '#3f9a4a' },
  UBAHN: { name: 'U-Bahn', order: 1, color: '#0065ae' },
  TRAM: { name: 'Tram', order: 2, color: '#d6232b' },
  BUS: { name: 'Bus', order: 3, color: '#138397' },
  REGIONAL_BUS: { name: 'Regionalbus', order: 4, color: '#2f6f8f' },
  BAHN: { name: 'Zug', order: 5, color: '#5f6a75' },
  SCHIFF: { name: 'Schiff', order: 6, color: '#2a73b8' },
};
// Approximate MVV line colours.
const LINE_COLORS = {
  S1: '#16b4e3', S2: '#6db33f', S3: '#8a1d82', S4: '#e30613', S5: '#005f8c', S6: '#008d58', S7: '#963833', S8: ['#1f1f1f', '#f9c500'], S20: '#f05a73',
  U1: '#468c3c', U2: '#c20831', U3: '#ec6725', U4: '#00a984', U5: '#bc7a00', U6: '#0065ae', U7: '#468c3c', U8: '#c20831',
};

function lineStyle(line, type) {
  const bare = String(line).replace(/^SEV\s*/, '');
  let c = LINE_COLORS[bare];
  let fg = '#fff';
  if (Array.isArray(c)) [c, fg] = c;
  if (!c) {
    if (type === 'BUS' && /^X/.test(bare)) c = '#2b8a73';
    else if (type === 'BUS' && /^N/.test(bare)) c = '#3a4350';
    else if (type === 'BUS' && /^(5\d|6\d)$/.test(bare)) c = '#e0801c';
    else if (type === 'TRAM' && /^N/.test(bare)) c = '#8c1b20';
    else c = MODE[type]?.color || '#55606c';
  }
  return { bg: c, fg };
}

function badge(line, type, sm = false) {
  const { bg, fg } = lineStyle(line, type);
  const cls = type === 'SBAHN' ? ' sbahn' : type === 'UBAHN' ? ' ubahn' : '';
  return `<span class="badge${cls}${sm ? ' sm' : ''}" style="background:${bg};color:${fg}">${esc(line)}</span>`;
}

const natural = (a, b) => String(a).localeCompare(String(b), 'de', { numeric: true });

/* ------------------------------------------------------------------ board config */

const STORE_KEY = 'abfahrt-muc:v1';
const MARIENPLATZ = { id: 'de:09162:2', name: 'Marienplatz', place: 'München', lat: 48.1372, lon: 11.5754 };
const S_TRUNK = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'];

function exampleBoard() {
  return {
    name: 'Marienplatz',
    transfer: 2,
    cards: [
      { stop: MARIENPLATZ, sel: S_TRUNK.map((l) => `${l}:H`), types: ['SBAHN'], walk: 5, title: 'Ostbahnhof', auto: 'Ostbahnhof', via: -1 },
      { stop: MARIENPLATZ, sel: S_TRUNK.map((l) => `${l}:R`), types: ['SBAHN'], walk: 5, title: 'Pasing', auto: 'Pasing', via: -1 },
      { stop: MARIENPLATZ, sel: ['U3:H', 'U6:H'], types: ['UBAHN'], walk: 4, title: 'Sendlinger Tor', auto: 'Fürstenried West · Klinikum Großhadern', via: -1 },
      { stop: MARIENPLATZ, sel: ['U3:R', 'U6:R'], types: ['UBAHN'], walk: 4, title: 'Odeonsplatz', auto: 'Moosach · Garching, Forschungszentrum', via: -1 },
    ],
  };
}

// The board is stored compactly in the URL hash (#b=…) so a link reproduces it anywhere.
function encodeBoard(b) {
  const c = b.cards.map((k) => [k.stop.id, k.stop.name, k.stop.place || '', +(k.stop.lat || 0).toFixed(4), +(k.stop.lon || 0).toFixed(4),
    k.sel.join(' '), k.types.join('.'), k.walk, k.title || '', k.auto || '', k.via ?? -1]);
  const bytes = new TextEncoder().encode(JSON.stringify({ n: b.name, t: b.transfer, c }));
  let bin = '';
  bytes.forEach((x) => (bin += String.fromCharCode(x)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBoard(str) {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
  return sanitize({
    name: o.n,
    transfer: o.t,
    cards: (o.c || []).map((a) => ({
      stop: { id: a[0], name: a[1], place: a[2], lat: a[3], lon: a[4] },
      sel: String(a[5] || '').split(' ').filter(Boolean),
      types: String(a[6] || '').split('.').filter(Boolean),
      walk: a[7], title: a[8], auto: a[9], via: a[10],
    })),
  });
}

function sanitize(b) {
  const out = {
    name: String(b?.name || 'Abfahrt').slice(0, 40),
    transfer: clamp(Math.round(Number(b?.transfer ?? 2)) || 0, 0, 10),
    cards: [],
  };
  for (const k of (b?.cards || []).slice(0, 8)) {
    if (!/^de:\d{5}:\d{1,7}$/.test(k?.stop?.id) || !k.sel?.length) continue;
    out.cards.push({
      stop: { id: k.stop.id, name: String(k.stop.name || k.stop.id).slice(0, 60), place: String(k.stop.place || '').slice(0, 40), lat: Number(k.stop.lat) || null, lon: Number(k.stop.lon) || null },
      sel: k.sel.map(String).slice(0, 40),
      types: (k.types || []).filter((t) => MODE[t]),
      walk: clamp(Math.round(Number(k.walk) || 0), 0, 60),
      title: String(k.title || '').slice(0, 40),
      auto: String(k.auto || '').slice(0, 80),
      via: Number.isInteger(k.via) ? k.via : -1,
    });
  }
  out.cards.forEach((k, i) => { if (k.via === i || k.via >= out.cards.length) k.via = -1; });
  return out;
}

// Several boards per browser: { boards: [...], active }. Each board still has its own
// link (#b=…). Opening a link to a board that isn't in the list shows it as "shared"
// until you add it (or edit it, which adds it).
const STORE_KEY_V2 = 'abfahrt-muc:v2';
const MAX_BOARDS = 12;

function loadStore() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY_V2) || 'null');
    if (saved?.boards?.length) {
      const boards = saved.boards.slice(0, MAX_BOARDS).map(sanitize);
      return { boards, active: clamp(Number(saved.active) || 0, 0, boards.length - 1), fresh: false };
    }
  } catch {}
  try { // migrate the single board from v1
    const v1 = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (v1) return { boards: [sanitize(v1)], active: 0, fresh: false };
  } catch {}
  return { boards: [exampleBoard()], active: 0, fresh: true };
}

const store = loadStore();
let board = store.boards[store.active];
let viewingShared = false;

// Returns true when the hash selected or introduced a board.
function boardFromHash() {
  const m = location.hash.match(/[#&]b=([\w-]+)/);
  if (!m) return false;
  let linked;
  try { linked = decodeBoard(m[1]); } catch (err) { console.warn('bad board link', err); return false; }
  const code = encodeBoard(linked);
  const idx = store.boards.findIndex((b) => encodeBoard(b) === code);
  if (idx >= 0) {
    store.active = idx;
    board = store.boards[idx];
    viewingShared = false;
  } else if (store.fresh) {
    // first visit through a link (e.g. the wall tablet): just make it your board
    store.boards = [linked];
    store.active = 0;
    store.fresh = false;
    board = linked;
    viewingShared = false;
    persist();
  } else {
    board = linked;
    viewingShared = true;
  }
  return true;
}

function persist() {
  try {
    localStorage.setItem(STORE_KEY_V2, JSON.stringify({ boards: store.boards.map(sanitize), active: store.active }));
  } catch {}
}

function writeHash() {
  try { history.replaceState(null, '', `#b=${encodeBoard(board)}`); } catch {}
}

// Called after every edit. Editing a shared board adds it to your list.
function saveBoard() {
  if (viewingShared) addSharedBoard(false);
  else store.boards[store.active] = board;
  store.fresh = false;
  persist();
  writeHash();
}

function addSharedBoard(announce = true) {
  if (!viewingShared) return;
  if (store.boards.length >= MAX_BOARDS) { toast(`You can keep up to ${MAX_BOARDS} boards`); return; }
  store.boards.push(board);
  store.active = store.boards.length - 1;
  viewingShared = false;
  persist();
  renderSharedBar();
  renderBoardMenu();
  if (announce) toast(`Added “${board.name}” to your boards`);
}

function switchBoard(i) {
  if (i < 0 || i >= store.boards.length) return;
  if (!viewingShared && i === store.active) { closeBoardMenu(); return; }
  viewingShared = false;
  store.active = i;
  board = store.boards[i];
  persist();
  writeHash();
  closeBoardMenu();
  renderSharedBar();
  applyBoard({ save: false });
}

function newBoard() {
  if (store.boards.length >= MAX_BOARDS) { toast(`You can keep up to ${MAX_BOARDS} boards`); return; }
  const taken = new Set(store.boards.map((b) => b.name));
  let n = store.boards.length + 1;
  while (taken.has(`Board ${n}`)) n++;
  store.boards.push({ name: `Board ${n}`, transfer: 2, cards: [] });
  switchBoard(store.boards.length - 1);
  openEditor();
}

function duplicateBoard() {
  if (store.boards.length >= MAX_BOARDS) { toast(`You can keep up to ${MAX_BOARDS} boards`); return; }
  const copy = sanitize(board);
  copy.name = `${board.name} (copy)`.slice(0, 40);
  const at = viewingShared ? store.boards.length : store.active + 1;
  store.boards.splice(at, 0, copy);
  viewingShared = false;
  store.active = -1; // force switchBoard to apply
  switchBoard(at);
  toast(`Duplicated as “${copy.name}”`);
}

function deleteBoard() {
  if (viewingShared || store.boards.length < 2) return;
  if (!confirm(`Delete the board “${board.name}”? This can't be undone.`)) return;
  store.boards.splice(store.active, 1);
  const next = Math.min(store.active, store.boards.length - 1);
  store.active = -1;
  switchBoard(next);
  $('editor').close();
}

const cardTitle = (k) => k.title || k.auto || k.stop.name;
const cardLines = (k) => uniq(k.sel.map((s) => s.split(':')[0]));
const selMatch = (k, d) => k.sel.includes(`${d.line}:${d.dir}`) || k.sel.includes(`${d.line}:*`);
const lineType = (k, line) => state.typeOf[`${k.stop.id}|${line}`] || (k.types.length === 1 ? k.types[0] : 'BUS');

/* ------------------------------------------------------------------ data */

const state = { deps: {}, fetched: 0, ok: 0, error: false, notices: [], weather: null, typeOf: {} };

async function getJSON(url) {
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json();
}

// Request keys per stop: the modes its cards show, and separately the modes of any card
// that feeds into it (only needed to match the feeder's trips here). Kept apart because
// MVG returns at most 100 departures per request and busy stops would crowd out trains.
function stopQueries() {
  const own = new Map();
  const feed = new Map();
  const add = (m, id, types) => { const s = m.get(id) || new Set(); types.forEach((t) => s.add(t)); m.set(id, s); };
  board.cards.forEach((k) => {
    add(own, k.stop.id, k.types);
    const f = board.cards[k.via];
    if (f) add(feed, k.stop.id, f.types);
  });
  const qs = [];
  for (const [id, set] of own) qs.push({ id, key: `${id}~${[...set].sort().join('.')}` });
  for (const [id, set] of feed) {
    const extra = [...set].filter((t) => !own.get(id)?.has(t));
    if (extra.length) qs.push({ id, key: `${id}~${extra.sort().join('.')}` });
  }
  return qs;
}

async function loadDepartures() {
  const qs = stopQueries();
  if (!qs.length) { state.ok = Date.now(); tick(); return; }
  try {
    const d = await getJSON(`/api/departures?s=${encodeURIComponent(qs.map((q) => q.key).join(','))}`);
    const merged = {};
    for (const q of qs) {
      const list = d.stops?.[q.key];
      if (!list) continue;
      (merged[q.id] ||= []).push(...list);
      for (const x of list) state.typeOf[`${q.id}|${x.line}`] = x.type;
    }
    for (const [id, list] of Object.entries(merged)) state.deps[id] = list.sort((a, b) => a.time - b.time);
    state.fetched = d.fetched || Date.now();
    state.ok = Date.now();
    state.error = false;
  } catch (err) {
    console.warn('departures', err);
    state.error = true;
  }
  tick();
  renderNotices();
}

async function loadNotices() {
  const lines = uniq(board.cards.flatMap(cardLines));
  const stops = uniq(board.cards.map((k) => k.stop.id));
  if (!lines.length) { state.notices = []; renderNotices(); return; }
  try {
    state.notices = (await getJSON(`/api/notices?lines=${encodeURIComponent(lines.join(','))}&stops=${encodeURIComponent(stops.join(','))}`)).notices || [];
    renderNotices();
  } catch (err) { console.warn('notices', err); }
}

async function loadWeather() {
  const s = board.cards.find((k) => k.stop.lat)?.stop || MARIENPLATZ;
  try {
    state.weather = await getJSON(`/api/weather?lat=${s.lat}&lon=${s.lon}`);
    renderWeather();
  } catch (err) {
    console.warn('weather', err);
    if (!state.weather) $('wxNote').textContent = 'Weather unavailable';
  }
}

/* ------------------------------------------------------------------ planning */

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

// Departures of the feeder card that reach the target card's stop, with arrival times.
// Near-term trips are matched by tripId; later ones use the median ride time of their
// line+direction, but only towards destinations that were seen to pass the stop.
function feederRuns(feeder, target) {
  const at = new Map();
  for (const d of state.deps[target.stop.id] || []) if (d.tripId) at.set(d.tripId, d.time);
  const runs = (state.deps[feeder.stop.id] || []).filter((d) => selMatch(feeder, d) && !d.cancelled);
  const rides = {};
  const dests = {};
  for (const d of runs) {
    const t = d.tripId && at.get(d.tripId);
    if (t && t > d.time) {
      const key = `${d.line}:${d.dir}`;
      (rides[key] ||= []).push(t - d.time);
      (dests[key] ||= new Set()).add(d.dest);
    }
  }
  return runs
    .map((d) => {
      const key = `${d.line}:${d.dir}`;
      const t = d.tripId && at.get(d.tripId);
      if (t && t > d.time) return { ...d, arrive: t };
      if (rides[key] && dests[key].has(d.dest) && !d.tripId) return { ...d, arrive: d.time + median(rides[key]) };
      return null;
    })
    .filter(Boolean);
}

function plan(k, now) {
  const walk = k.walk * 60000;
  const transfer = board.transfer * 60000;
  const feeder = board.cards[k.via];
  const runs = feeder ? feederRuns(feeder, k) : [];
  const deps = (state.deps[k.stop.id] || [])
    .filter((d) => selMatch(k, d) && d.time > now - 30000)
    .map((d) => {
      if (!feeder) return { ...d, leave: d.time - walk, via: null };
      const walkOpt = { leave: d.time - walk, via: 'walk' };
      const bus = runs.filter((r) => r.arrive + transfer <= d.time).sort((a, b) => b.time - a.time)[0];
      const busOpt = bus && { leave: bus.time - feeder.walk * 60000, via: 'ride', ride: bus };
      const opts = [walkOpt, busOpt].filter(Boolean);
      const future = opts.filter((o) => o.leave >= now);
      return { ...d, ...(future.length ? future : opts).sort((a, b) => b.leave - a.leave)[0] };
    })
    .sort((a, b) => a.time - b.time);
  const pick = deps.find((d) => !d.cancelled && d.leave >= now);
  return { k, deps, pick, feeder, runLines: uniq(runs.map((r) => r.line)) };
}

/* ------------------------------------------------------------------ cards */

function layoutLanes() {
  const host = $('lanes');
  const n = board.cards.length;
  const w = innerWidth;
  const maxCols = w >= 1380 ? 4 : w >= 1000 ? 3 : 2;
  const rowsNeeded = Math.ceil(n / maxCols) || 1;
  const cols = n <= maxCols ? Math.max(1, n) : Math.ceil(n / rowsNeeded);
  const rows = Math.ceil(n / cols) || 1;
  host.style.setProperty('--cols', cols);
  host.style.setProperty('--rows', rows);
  host.classList.toggle('compact', rows >= 2);
}

function buildLanes() {
  const host = $('lanes');
  if (!board.cards.length) {
    host.innerHTML = `<div class="empty-board"><h2>Your board is empty</h2><div>Add the stops and lines you use.</div><div class="ctrl-row"><button class="pill primary" id="emptyAdd">Add a stop</button><button class="pill ghost" id="emptyExample">Use the Marienplatz example</button></div></div>`;
    $('emptyAdd').addEventListener('click', () => { openEditor(); showView('search'); });
    $('emptyExample').addEventListener('click', () => { board.cards = exampleBoard().cards; applyBoard(); });
    layoutLanes();
    return;
  }
  host.innerHTML = board.cards.map((k, i) => `
    <section class="lane" id="lane-${i}" data-state="idle" aria-label="${esc(cardTitle(k))}">
      <header class="lane-head">
        <div class="lane-kind" data-k="kind"></div>
        <h2 class="lane-title"><span class="arrow">→</span>${esc(cardTitle(k))}</h2>
        <div class="lane-sub" data-k="sub"></div>
      </header>
      <div class="lane-leave">
        <div class="micro leave-label" data-k="label">Leave in</div>
        <div class="big"><span class="n" data-k="n">–</span><span class="u" data-k="u"></span><span class="s" data-k="s"></span></div>
        <div class="lane-detail" data-k="detail"></div>
      </div>
      <div class="lane-summary" data-k="summary"></div>
      <svg class="timeline" data-k="tl" aria-hidden="true"></svg>
      <ol class="lane-list${cardLines(k).length === 1 ? ' single' : ''}" data-k="list"></ol>
    </section>`).join('');
  board.cards.forEach((k, i) => {
    const el = $(`lane-${i}`);
    k.el = el;
    k.ui = Object.fromEntries([...el.querySelectorAll('[data-k]')].map((n) => [n.dataset.k, n]));
  });
  layoutLanes();
}

const mins = (ms) => Math.floor(ms / 60000);
const dur = (ms) => { const m = Math.max(0, mins(ms)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}`; };
const leaveState = (ms) => (ms < 60000 ? 'go' : ms < 180000 ? 'soon' : 'calm');

function delayHtml(d) {
  if (d.cancelled) return ' <span class="dl late">fällt aus</span>';
  return d.delay > 0 ? `<span class="dl${d.delay >= 5 ? ' late' : ''}">+${d.delay}</span>` : '';
}

function renderCard({ k, deps, pick, feeder, runLines }, now) {
  const ui = k.ui;
  if (!ui) return;
  const lines = cardLines(k);
  const types = uniq(lines.map((l) => lineType(k, l))).sort((a, b) => MODE[a].order - MODE[b].order);
  const shown = lines.slice(0, 5);
  setHTML(ui.kind, `${shown.map((l) => badge(l, lineType(k, l))).join('')}${lines.length > shown.length ? `<span class="badge more">+${lines.length - shown.length}</span>` : ''}<span class="micro" style="margin-left:4px">${types.map((t) => MODE[t].name).join(' · ')}</span>`);

  const plats = uniq(deps.map((d) => d.platform).filter((p) => p != null));
  const rail = types.every((t) => t === 'SBAHN' || t === 'UBAHN' || t === 'BAHN');
  setText(ui.sub, `${k.stop.name}${rail && plats.length === 1 ? ` · Gleis ${plats[0]}` : ''} · ${k.walk} min walk${feeder && runLines.length ? ` or ${runLines.slice(0, 2).join('/')}` : ''}`);

  const multiDest = uniq(deps.map((d) => normDest(d.dest))).length > 1;
  const titleN = normDest(cardTitle(k));

  if (!pick) {
    k.el.dataset.state = 'none';
    setText(ui.label, state.ok ? 'Nothing soon' : 'Leave in');
    setText(ui.n, state.ok ? (state.deps[k.stop.id] ? 'No departures' : 'No data') : '–');
    setText(ui.u, '');
    setText(ui.s, '');
    setHTML(ui.detail, '');
  } else {
    const ms = pick.leave - now;
    const st = leaveState(ms);
    k.el.dataset.state = st;
    setText(ui.label, st === 'go' ? 'Leave now' : 'Leave in');
    const m = mins(ms);
    if (m >= 60) {
      setText(ui.n, `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}`);
      setText(ui.u, '');
      setText(ui.s, '');
    } else {
      setText(ui.n, String(m));
      setText(ui.u, 'min');
      setText(ui.s, m < 5 ? `${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}s` : '');
    }
    const where = normDest(pick.dest) !== titleN ? `<span>· ${esc(pick.dest)}</span>` : '';
    setHTML(ui.detail, pick.via === 'ride'
      ? `${badge(pick.line, pick.type)} <strong>${hm(pick.planned)}</strong>${delayHtml(pick)} · take ${badge(pick.ride.line, pick.ride.type, true)} at ${hm(pick.ride.time)}`
      : pick.via === 'walk'
        ? `${badge(pick.line, pick.type)} <strong>${hm(pick.planned)}</strong>${delayHtml(pick)} · walk, ${k.walk} min`
        : `${badge(pick.line, pick.type)} <strong>${hm(pick.planned)}</strong>${delayHtml(pick)} <span>· in ${dur(pick.time - now)}</span>${where}`);
  }

  // summary: next of each line when there are few, otherwise the next two departures
  let sum = '';
  const live = deps.filter((d) => !d.cancelled && d.time >= now);
  if (lines.length <= 3 && !feeder) {
    for (const line of lines) {
      const n = live.find((d) => d.line === line);
      sum += n
        ? `<span class="sum">${badge(line, n.type, true)}${n.time - now < 3600000 ? `next in <b>${dur(n.time - now)}</b>` : `next at <b>${hm(n.time)}</b>`}</span>`
        : `<span class="sum">${badge(line, lineType(k, line), true)}none soon</span>`;
    }
  } else {
    live.slice(0, 2).forEach((d, i) => {
      sum += `<span class="sum">${badge(d.line, d.type, true)}${i === 0 ? 'next' : 'then'} <b>${hm(d.planned)}</b>${delayHtml(d)}</span>`;
    });
  }
  setHTML(ui.summary, sum);

  renderTimeline(ui.tl, deps, now, k.walk);

  const rows = deps
    .filter((d) => d.leave >= now - 90000 || d.cancelled)
    .slice(0, 10)
    .map((d) => {
      const ms = d.leave - now;
      let leave, cls;
      if (d.cancelled) { leave = '—'; cls = 'x'; }
      else if (ms >= 60000) { leave = dur(ms); cls = leaveState(ms); }
      else if (ms >= 0) { leave = 'now'; cls = 'go'; }
      else { leave = 'run'; cls = 'run'; }
      const inMin = mins(d.time - now);
      const note = feeder
        ? (d.via === 'ride' ? `<span class="via">${badge(d.ride.line, d.ride.type, true)}${hm(d.ride.time)}</span>` : '<span class="via walk">walk</span>')
        : multiDest ? esc(d.dest) : '';
      return `<li class="${d === pick ? 'pick' : ''}${ms < 0 && !d.cancelled ? ' missed' : ''}${d.cancelled ? ' cancel' : ''}">
        <span>${badge(d.line, d.type)}</span><span class="t">${hm(d.planned)}${delayHtml(d)}</span><span class="d">${note}</span>
        <span class="i">${d.cancelled ? '' : inMin <= 0 ? 'now' : dur(d.time - now)}</span><span class="l ${cls}">${leave}</span></li>`;
    });
  const head = `<li class="head"><span></span><span>Departs</span><span>${feeder ? 'Get there' : multiDest ? 'To' : ''}</span><span class="r">In</span><span class="r">Leave</span></li>`;
  ui.list.classList.toggle('no-in', !feeder && multiDest && ui.list.clientWidth < 420);
  setHTML(ui.list, rows.length ? head + rows.join('') : `<li class="lane-empty">${state.ok ? 'No departures in the next hours' : 'Loading…'}</li>`);
  fitList(ui.list);
}

// Hide rows that would be cut off at the bottom of a card; drop the header if no row fits.
function fitList(ol) {
  if (innerWidth <= 760) return;
  const items = [...ol.children];
  items.forEach((li) => (li.style.visibility = ''));
  const limit = ol.clientHeight;
  let shown = 0;
  for (const li of items) {
    const fits = li.offsetTop + li.offsetHeight <= limit + 1;
    li.style.visibility = fits ? '' : 'hidden';
    if (fits && !li.classList.contains('head')) shown++;
  }
  if (!shown && items[0]?.classList.contains('head')) items[0].style.visibility = 'hidden';
}

function renderTimeline(svg, deps, now, walkMin) {
  const W = Math.max(120, Math.round(svg.clientWidth || 300));
  const H = 34;
  const SPAN = 60;
  const x = (m) => 6 + (clamp(m, 0, SPAN) / SPAN) * (W - 12);
  const y = 12;
  let out = `<rect class="walkzone" x="${x(0)}" y="${y - 9}" width="${x(walkMin) - x(0)}" height="18" rx="4"/>`;
  out += `<line class="axis" x1="${x(0)}" x2="${x(SPAN)}" y1="${y}" y2="${y}"/>`;
  if (walkMin > 0 && walkMin < SPAN) out += `<line class="walkedge" x1="${x(walkMin)}" x2="${x(walkMin)}" y1="${y - 9}" y2="${y + 9}"/>`;
  for (const t of [0, 15, 30, 45, 60]) {
    out += `<text class="tick" x="${x(t)}" y="${H - 1}" text-anchor="${t === 0 ? 'start' : t === 60 ? 'end' : 'middle'}">${t === 0 ? 'now' : t === 60 ? '60 min' : t}</text>`;
  }
  for (const d of deps) {
    const m = (d.time - now) / 60000;
    if (m > SPAN || d.cancelled) continue;
    out += `<circle class="dot${d.leave >= now ? '' : ' missed'}" cx="${x(m).toFixed(1)}" cy="${y}" r="5" fill="${lineStyle(d.line, d.type).bg}" stroke="var(--card)" stroke-width="2"/>`;
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = out;
}

/* ------------------------------------------------------------------ top: next out the door */

function renderNext(plans, now) {
  const picks = plans.filter((p) => p.pick).sort((a, b) => a.pick.leave - b.pick.leave);
  const el = $('next');
  if (!picks.length) {
    el.dataset.state = 'idle';
    setText($('nextLabel'), 'Next out the door');
    setHTML($('nextWhat'), !board.cards.length ? 'Add a stop to get started' : state.ok ? 'No departures soon' : state.error ? 'MVG is not answering, retrying…' : 'Connecting to MVG…');
    return;
  }
  const { k, pick } = picks[0];
  const ms = pick.leave - now;
  const st = leaveState(ms);
  el.dataset.state = st;
  setText($('nextLabel'), st === 'go' ? 'Leave now' : 'Next out the door');
  const when = ms < 60000 ? 'now' : `in ${dur(ms)}`;
  const how = pick.via === 'ride' ? ` via ${badge(pick.ride.line, pick.ride.type, true)} ${hm(pick.ride.time)}` : '';
  setHTML($('nextWhat'), `Leave <span class="when">${when}</span> for ${badge(pick.line, pick.type)} <strong>${esc(cardTitle(k))}</strong> at ${hm(pick.planned)}${how}`);
}

/* ------------------------------------------------------------------ notices */

const notices = { list: [], i: 0, sig: '' };

function renderNotices() {
  const now = Date.now();
  const live = [];
  const seen = new Set();
  for (const k of board.cards) {
    for (const d of state.deps[k.stop.id] || []) {
      if (!selMatch(k, d) || d.time < now - 60000) continue;
      for (const info of d.infos || []) {
        const key = `${d.line}|${info}`;
        if (seen.has(key)) continue;
        seen.add(key);
        live.push({ type: 'LIVE', lines: [d.line], title: info, when: `${d.line} ${hm(d.planned)} → ${d.dest}` });
      }
      if (d.cancelled && !seen.has(d.trip)) {
        seen.add(d.trip);
        live.push({ type: 'CANCEL', lines: [d.line], title: `${hm(d.planned)} to ${d.dest} is cancelled`, when: k.stop.name });
      }
    }
  }
  const list = [...live.slice(0, 6), ...state.notices];
  const sig = list.map((n) => n.title).join('|') + board.cards.length;
  if (sig === notices.sig) return;
  notices.sig = sig;
  notices.list = list;
  if (notices.i >= list.length) notices.i = 0;
  const bad = list.some((n) => n.type === 'INCIDENT' || n.type === 'CANCEL');
  $('noticeDot').className = `notice-dot${bad ? ' bad' : list.length ? ' warn' : ''}`;
  showNotice();
}

function showNotice() {
  const list = notices.list;
  $('noticePrev').disabled = $('noticeNext').disabled = list.length < 2;
  setText($('noticeCount'), list.length > 1 ? `${notices.i + 1} / ${list.length}` : '');
  if (!list.length) {
    const lines = uniq(board.cards.flatMap(cardLines));
    $('noticeBody').textContent = lines.length ? `Good service on ${lines.slice(0, 6).join(', ')}${lines.length > 6 ? ' and more' : ''}` : 'No lines on this board yet';
    return;
  }
  const n = list[notices.i];
  let when = n.when || '';
  if (!when && n.from && n.from > Date.now()) when = `from ${fmtDay.format(n.from)}`;
  else if (!when && n.to) when = `until ${fmtDay.format(n.to)}`;
  const typeFor = (l) => { const k = board.cards.find((c) => cardLines(c).includes(l)); return k ? lineType(k, l) : 'BUS'; };
  $('noticeBody').innerHTML = `<span class="notice">${(n.lines || []).slice(0, 4).map((l) => { const b = l.replace(/^SEV\s*/, ''); return badge(b, typeFor(b), true); }).join('')}<strong>${esc(n.title)}</strong><span class="when">${esc(when)}</span></span>`;
  $('noticeBody').title = n.text || n.title;
}

function stepNotice(dir) {
  if (notices.list.length < 2) return;
  notices.i = (notices.i + dir + notices.list.length) % notices.list.length;
  showNotice();
}

/* ------------------------------------------------------------------ weather */

const WMO = [
  [[0, 1], 'Clear', 'sun'], [[2], 'Partly cloudy', 'partly'], [[3], 'Overcast', 'cloud'], [[45, 48], 'Fog', 'fog'],
  [[51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82], 'Rain', 'rain'], [[71, 73, 75, 77, 85, 86], 'Snow', 'snow'],
  [[95, 96, 99], 'Thunderstorm', 'storm'],
];
const wmo = (code) => WMO.find(([c]) => c.includes(code)) || [[], '', 'cloud'];

function iconSvg(kind, day) {
  const sun = day
    ? `<g class="spin"><circle cx="32" cy="32" r="10" fill="#f6c453"/>${Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return `<line x1="${32 + Math.cos(a) * 15}" y1="${32 + Math.sin(a) * 15}" x2="${32 + Math.cos(a) * 20}" y2="${32 + Math.sin(a) * 20}" stroke="#f6c453" stroke-width="3" stroke-linecap="round"/>`;
      }).join('')}</g>`
    : `<path d="M40 16a17 17 0 1 0 8 30A14 14 0 0 1 40 16z" fill="#dfe4ea"/>`;
  const cloud = (fill, dx = 0, dy = 0) => `<path class="drift" transform="translate(${dx} ${dy})" d="M18 46h28a9 9 0 0 0 0-18 13 13 0 0 0-25-2 8 8 0 0 0-3 20z" fill="${fill}"/>`;
  const drops = [0, 1, 2].map((i) => `<line class="fall" style="animation-delay:${i * 0.35}s" x1="${24 + i * 8}" y1="50" x2="${22 + i * 8}" y2="56" stroke="#6fa8e0" stroke-width="2.5" stroke-linecap="round"/>`).join('');
  switch (kind) {
    case 'sun': return sun;
    case 'partly': return `<g transform="translate(-8 -8) scale(.85)">${sun}</g>${cloud('#c9d2dc', 4, 4)}`;
    case 'fog': return `${cloud('#8793a0', 0, -6)}<g stroke="#a3acb6" stroke-width="3" stroke-linecap="round"><line x1="12" y1="50" x2="46" y2="50"/><line x1="18" y1="57" x2="52" y2="57"/></g>`;
    case 'rain': return `${cloud('#9aa6b3', 0, -6)}${drops}`;
    case 'snow': return `${cloud('#c9d2dc', 0, -6)}${[0, 1, 2].map((i) => `<circle class="fall" style="animation-delay:${i * 0.4}s" cx="${24 + i * 8}" cy="53" r="2.4" fill="#fff"/>`).join('')}`;
    case 'storm': return `${cloud('#6b7682', 0, -6)}<path d="M33 44l-6 10h6l-3 8 9-12h-6l4-6z" fill="#f3b23c"/>`;
    default: return `${cloud('#8793a0', -6, -6)}${cloud('#c9d2dc', 2, 2)}`;
  }
}

function renderWeather() {
  const w = state.weather;
  if (!w?.current) return;
  const c = w.current;
  const [, label, kind] = wmo(c.weather_code);
  $('wxIcon').innerHTML = iconSvg(kind, !!c.is_day);
  setText($('wxTemp'), `${Math.round(c.temperature_2m)}°`);
  const wet = (w.rain15 || []).find((r) => r.mm >= 0.1);
  const hilo = w.max != null ? ` · ${Math.round(w.max)}° / ${Math.round(w.min)}°` : '';
  $('wxNote').innerHTML = wet ? `${label} · <b>rain from ${wet.t.slice(11)}</b>` : `${label} · dry next 2 h${hilo}`;
}

/* ------------------------------------------------------------------ clock, status, loop */

function renderClock(now) {
  setText($('clockTime'), hm(now));
  setText($('clockDate'), fmtDate.format(now));
}

function renderStatus(now) {
  let st, text;
  if (!state.ok) { st = state.error ? 'error' : 'loading'; text = state.error ? 'Offline' : 'Connecting'; }
  else if (now - state.ok > 90000 || state.error) { st = 'stale'; text = `Stale · last update ${hm(state.fetched)}`; }
  else { st = 'live'; text = `Live · MVG ${fmtHMS.format(state.fetched || now)}`; }
  $('status').dataset.state = st;
  setText($('statusText'), text);
}

function renderBrand() {
  setText($('boardName'), board.name || 'Abfahrt');
  const stops = uniq(board.cards.map((k) => k.stop.name));
  setText($('boardSub'), stops.length ? stops.slice(0, 3).join(' · ') + (stops.length > 3 ? ' …' : '') : 'München');
  document.title = `${board.name || 'Abfahrt'} · Abfahrt München`;
}

function tick() {
  const now = Date.now();
  renderClock(now);
  const plans = board.cards.map((k) => plan(k, now));
  plans.forEach((p) => renderCard(p, now));
  renderNext(plans, now);
  renderStatus(now);
}

function loop() {
  tick();
  setTimeout(loop, 1000 - (Date.now() % 1000) + 5);
}

function applyBoard({ reload = true, save = true } = {}) {
  if (save) saveBoard();
  renderBrand();
  renderBoardMenu();
  buildLanes();
  notices.sig = '';
  tick();
  if (reload) { loadDepartures(); loadNotices(); loadWeather(); }
}

/* ------------------------------------------------------------------ board switcher */

const stopsLabel = (b) => {
  const stops = uniq(b.cards.map((k) => k.stop.name));
  return stops.length ? stops.slice(0, 3).join(' · ') + (stops.length > 3 ? ' …' : '') : 'No stops yet';
};
const TICK_SVG = '<svg class="tick" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg>';

function renderBoardMenu() {
  const menu = $('boardMenu');
  let html = '<div class="micro bm-label">Your boards</div>';
  if (viewingShared) {
    html += `<button class="bm-item shared" role="menuitem" data-act="add"><span class="bm-txt"><b>${esc(board.name)}</b><small>Shared with you · tap to add</small></span></button>`;
  }
  html += store.boards.map((b, i) => `
    <button class="bm-item" role="menuitemradio" aria-checked="${!viewingShared && i === store.active}" data-i="${i}">
      <span class="bm-txt"><b>${esc(b.name)}</b><small>${esc(stopsLabel(b))}</small></span>
      ${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}${TICK_SVG}
    </button>`).join('');
  html += `<hr>
    <button class="bm-item act" role="menuitem" data-act="new"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg>New board</button>
    <button class="bm-item act" role="menuitem" data-act="dup"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="9" height="9" rx="2"/><path d="M4 13V5a1 1 0 011-1h8"/></svg>Duplicate this board</button>
    <button class="bm-item act" role="menuitem" data-act="edit"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13.5 3.5l3 3L7 16H4v-3z"/></svg>Edit this board <kbd style="margin-left:auto">E</kbd></button>`;
  menu.innerHTML = html;
}

function openBoardMenu() {
  renderBoardMenu();
  $('boardMenu').hidden = false;
  $('boardMenuBtn').setAttribute('aria-expanded', 'true');
  ($('boardMenu').querySelector('[aria-checked="true"]') || $('boardMenu').querySelector('.bm-item'))?.focus();
}

function closeBoardMenu() {
  if ($('boardMenu').hidden) return;
  $('boardMenu').hidden = true;
  $('boardMenuBtn').setAttribute('aria-expanded', 'false');
}

function renderSharedBar() {
  $('sharedBar').hidden = !viewingShared;
  if (viewingShared) $('sharedName').textContent = board.name;
}

/* ------------------------------------------------------------------ editor */

const ed = { view: 'board', draft: null, editing: -1, stopInfo: null, searchSeq: 0 };

function openEditor() {
  const dlg = $('editor');
  if (!dlg.open) dlg.showModal();
  showView('board');
}

function showView(view) {
  ed.view = view;
  document.querySelectorAll('.ed-view').forEach((v) => (v.hidden = v.dataset.view !== view));
  $('edBack').hidden = view === 'board';
  $('edTitle').textContent = view === 'board' ? 'Your board' : view === 'search' ? 'Add a stop' : ed.editing >= 0 ? 'Edit card' : 'New card';
  if (view === 'board') renderEdBoard();
  if (view === 'search') { $('edQuery').value = ''; $('edResults').innerHTML = ''; setTimeout(() => $('edQuery').focus(), 50); }
}

function renderEdBoard() {
  $('edName').value = board.name;
  $('edCount').textContent = `· ${board.cards.length} / 8`;
  $('edAdd').disabled = board.cards.length >= 8;
  $('edDeleteBoard').hidden = viewingShared || store.boards.length < 2;
  $('edDuplicate').hidden = viewingShared;
  setRange('edTransfer', board.transfer);
  $('edCards').innerHTML = board.cards.length
    ? board.cards.map((k, i) => `
      <li class="ed-card">
        <div class="badges">${cardLines(k).slice(0, 4).map((l) => badge(l, lineType(k, l), true)).join('')}${cardLines(k).length > 4 ? `<span class="badge sm more">+${cardLines(k).length - 4}</span>` : ''}</div>
        <div class="txt"><div class="t1">→ ${esc(cardTitle(k))}</div><div class="t2">${esc(k.stop.name)} · ${k.walk} min walk${board.cards[k.via] ? ` · via ${esc(cardTitle(board.cards[k.via]))}` : ''}</div></div>
        <div class="acts">
          <button class="icon-btn sm" data-act="up" data-i="${i}" aria-label="Move up" ${i === 0 ? 'disabled' : ''}><svg viewBox="0 0 20 20"><path d="M5 12l5-5 5 5"/></svg></button>
          <button class="icon-btn sm" data-act="down" data-i="${i}" aria-label="Move down" ${i === board.cards.length - 1 ? 'disabled' : ''}><svg viewBox="0 0 20 20"><path d="M5 8l5 5 5-5"/></svg></button>
          <button class="icon-btn sm" data-act="edit" data-i="${i}" aria-label="Edit card"><svg viewBox="0 0 20 20"><path d="M13.5 3.5l3 3L7 16H4v-3z"/></svg></button>
        </div>
      </li>`).join('')
    : '<li class="ed-empty">No cards yet. Add the stops you use.</li>';
}

function moveCard(i, delta) {
  const j = i + delta;
  if (j < 0 || j >= board.cards.length) return;
  // keep "via" references pointing at the same cards
  const order = board.cards.map((_, x) => x);
  [order[i], order[j]] = [order[j], order[i]];
  remapCards(order);
}

// order: new position → old index
function remapCards(order) {
  const oldToNew = new Map(order.map((old, pos) => [old, pos]));
  board.cards = order.map((old) => board.cards[old]);
  board.cards.forEach((k) => { k.via = oldToNew.has(k.via) ? oldToNew.get(k.via) : -1; });
  board.cards.forEach((k, i) => { if (k.via === i) k.via = -1; });
  applyBoard({ reload: false });
  renderEdBoard();
}

function setRange(id, v) {
  const el = $(id);
  el.value = v;
  el.style.setProperty('--p', `${(v / el.max) * 100}%`);
  const out = $(`${id}Out`);
  if (out) out.textContent = `${v} min`;
}

async function searchStops(q) {
  const seq = ++ed.searchSeq;
  const list = $('edResults');
  if (q.trim().length < 2) { list.innerHTML = ''; return; }
  list.innerHTML = '<li class="ed-empty">Searching…</li>';
  try {
    const { stops } = await getJSON(`/api/stops?q=${encodeURIComponent(q.trim())}`);
    if (seq !== ed.searchSeq) return;
    renderResults(stops);
  } catch {
    if (seq === ed.searchSeq) list.innerHTML = '<li class="ed-empty">Search failed, try again.</li>';
  }
}

function renderResults(stops) {
  ed.results = stops;
  $('edResults').innerHTML = stops.length
    ? stops.map((s, i) => `<li><button data-i="${i}"><div><div class="nm">${esc(s.name)}</div><div class="pl">${esc(s.place || '')}${s.dist != null ? ` · ${Math.round(s.dist)} m` : ''}</div></div>
        <span class="modes">${(s.types || []).sort((a, b) => (MODE[a]?.order ?? 9) - (MODE[b]?.order ?? 9)).map((t) => `<span class="mode" style="background:${MODE[t]?.color || '#555'}">${esc(MODE[t]?.name || t)}</span>`).join('')}</span></button></li>`).join('')
    : '<li class="ed-empty">No stops found.</li>';
}

function nearMe() {
  const list = $('edResults');
  if (!navigator.geolocation) { list.innerHTML = '<li class="ed-empty">Location is not available in this browser.</li>'; return; }
  list.innerHTML = '<li class="ed-empty">Finding stops near you…</li>';
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const { stops } = await getJSON(`/api/nearby?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
        renderResults(stops);
      } catch { list.innerHTML = '<li class="ed-empty">Could not load nearby stops.</li>'; }
    },
    () => { list.innerHTML = '<li class="ed-empty">Location permission was denied. Search by name instead.</li>'; },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
  );
}

async function openCard(stop, existing = -1) {
  ed.editing = existing;
  const k = existing >= 0 ? board.cards[existing] : null;
  ed.draft = {
    stop: { ...stop },
    sel: new Set(k ? k.sel : []),
    walk: k ? k.walk : 5,
    title: k ? k.title : '',
    via: k ? k.via : -1,
  };
  showView('card');
  $('edStop').innerHTML = `${esc(stop.name)} <span>${esc(stop.place || '')}</span>`;
  $('edLines').innerHTML = '<div class="ed-empty">Loading lines…</div>';
  setRange('edWalk', ed.draft.walk);
  $('edCardTitle').value = ed.draft.title;
  $('edDelete').hidden = existing < 0;
  renderViaSelect();
  try {
    ed.stopInfo = await getJSON(`/api/stop?id=${encodeURIComponent(stop.id)}`);
    renderLinePicker();
  } catch {
    $('edLines').innerHTML = '<div class="ed-empty">Could not load the lines for this stop.</div>';
  }
}

function dirLabel(d) {
  const top = d.dests.slice(0, 2);
  return `→ ${top.join(' · ')}`;
}

function renderLinePicker() {
  const info = ed.stopInfo;
  const lines = [...info.lines].sort((a, b) => (MODE[a.type]?.order ?? 9) - (MODE[b.type]?.order ?? 9) || natural(a.line, b.line));
  if (!lines.length) { $('edLines').innerHTML = '<div class="ed-empty">No lines found at this stop.</div>'; return; }
  $('edLines').innerHTML = lines.map((l) => {
    const dirs = l.dirs.filter((d) => d.dir !== '?').sort((a, b) => a.dir.localeCompare(b.dir));
    const buttons = dirs.length
      ? dirs.map((d) => `<button type="button" class="dir" data-sel="${esc(`${l.line}:${d.dir}`)}" aria-pressed="${ed.draft.sel.has(`${l.line}:${d.dir}`)}" title="${esc(d.dests.join(', '))}">${esc(dirLabel(d))}</button>`).join('')
      : `<button type="button" class="dir" data-sel="${esc(`${l.line}:*`)}" aria-pressed="${ed.draft.sel.has(`${l.line}:*`)}">Any direction <span class="n">· no departures right now</span></button>`;
    return `<div class="ed-line">${badge(l.line, l.type)}<div class="ed-dirs">${buttons}</div></div>`;
  }).join('');
  updateTitlePlaceholder();
}

function autoTitle() {
  const info = ed.stopInfo;
  if (!info) return '';
  const counts = {};
  for (const l of info.lines) {
    for (const d of l.dirs) {
      if (!ed.draft.sel.has(`${l.line}:${d.dir}`) && !ed.draft.sel.has(`${l.line}:*`)) continue;
      d.dests.forEach((name, i) => (counts[name] = (counts[name] || 0) + d.count / (i + 1)));
    }
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([n]) => n);
  return top.slice(0, 2).join(' · ');
}

function updateTitlePlaceholder() {
  $('edCardTitle').placeholder = autoTitle() || 'e.g. To work';
}

function renderViaSelect() {
  const sel = $('edVia');
  const opts = board.cards
    .map((k, i) => ({ k, i }))
    .filter(({ i }) => i !== ed.editing);
  sel.innerHTML = `<option value="-1">No, I walk</option>${opts.map(({ k, i }) => `<option value="${i}">${esc(cardLines(k).slice(0, 3).join('/'))} → ${esc(cardTitle(k))} (${esc(k.stop.name)})</option>`).join('')}`;
  sel.value = String(ed.draft.via);
  sel.disabled = !opts.length;
}

function saveCard() {
  const d = ed.draft;
  if (!d.sel.size) { toast('Pick at least one line and direction'); return; }
  const types = uniq([...d.sel].map((s) => ed.stopInfo?.lines.find((l) => l.line === s.split(':')[0])?.type).filter(Boolean));
  const card = {
    stop: { id: d.stop.id, name: d.stop.name, place: d.stop.place || '', lat: d.stop.lat, lon: d.stop.lon },
    sel: [...d.sel],
    types: types.length ? types : ['BUS'],
    walk: d.walk,
    title: d.title.trim(),
    auto: autoTitle(),
    via: d.via,
  };
  if (ed.editing >= 0) board.cards[ed.editing] = card;
  else board.cards.push(card);
  board = sanitize(board);
  applyBoard();
  showView('board');
  if (card.via >= 0) {
    // tell the user if the chosen feeder never reaches this stop
    setTimeout(() => {
      const k = board.cards[ed.editing >= 0 ? ed.editing : board.cards.length - 1];
      const f = board.cards[k?.via];
      if (k && f && state.deps[k.stop.id] && state.deps[f.stop.id] && !feederRuns(f, k).length) {
        toast(`${cardLines(f).join('/')} from ${f.stop.name} doesn't seem to reach ${k.stop.name}`);
      }
    }, 2500);
  }
}

function deleteCard() {
  if (ed.editing < 0) return;
  const order = board.cards.map((_, i) => i).filter((i) => i !== ed.editing);
  ed.editing = -1;
  remapCards(order);
  applyBoard();
  showView('board');
}

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 3200);
}

async function shareLink() {
  saveBoard();
  try {
    await navigator.clipboard.writeText(location.href);
    toast('Link to this board copied');
  } catch {
    prompt('Copy this link:', location.href);
  }
}

/* ------------------------------------------------------------------ UI wiring */

let wakeLock = null;
async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      wakeLock = await navigator.wakeLock?.request('screen');
    } else {
      await document.exitFullscreen();
      await wakeLock?.release();
      wakeLock = null;
    }
  } catch (err) { console.warn('fullscreen', err); }
}

function refreshAll() { loadDepartures(); loadNotices(); loadWeather(); }

function wireUI() {
  const dlg = $('editor');
  $('btnEdit').addEventListener('click', openEditor);
  $('btnShare').addEventListener('click', shareLink);
  $('btnFull').addEventListener('click', toggleFullscreen);
  $('noticePrev').addEventListener('click', () => { stepNotice(-1); restartNoticeTimer(); });
  $('noticeNext').addEventListener('click', () => { stepNotice(1); restartNoticeTimer(); });

  $('edClose').addEventListener('click', () => dlg.close());
  $('edDone').addEventListener('click', () => dlg.close());
  $('edBack').addEventListener('click', () => showView(ed.view === 'card' && ed.editing < 0 ? 'search' : 'board'));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('cancel', (e) => {
    if (ed.view !== 'board') { e.preventDefault(); showView(ed.view === 'card' && ed.editing < 0 ? 'search' : 'board'); }
  });

  $('edName').addEventListener('input', (e) => { board.name = e.target.value.slice(0, 40) || 'Abfahrt'; saveBoard(); renderBrand(); });
  $('edTransfer').addEventListener('input', (e) => { board.transfer = Number(e.target.value); setRange('edTransfer', board.transfer); saveBoard(); tick(); });
  $('edAdd').addEventListener('click', () => { ed.editing = -1; showView('search'); });
  $('edDuplicate').addEventListener('click', () => { duplicateBoard(); renderEdBoard(); });
  $('edDeleteBoard').addEventListener('click', deleteBoard);

  $('boardMenuBtn').addEventListener('click', () => ($('boardMenu').hidden ? openBoardMenu() : closeBoardMenu()));
  $('boardMenu').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.i != null) switchBoard(Number(b.dataset.i));
    else if (b.dataset.act === 'add') { addSharedBoard(); closeBoardMenu(); }
    else if (b.dataset.act === 'new') { closeBoardMenu(); newBoard(); }
    else if (b.dataset.act === 'dup') { closeBoardMenu(); duplicateBoard(); }
    else if (b.dataset.act === 'edit') { closeBoardMenu(); openEditor(); }
  });
  $('boardMenu').addEventListener('keydown', (e) => {
    const items = [...$('boardMenu').querySelectorAll('.bm-item')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { items[(i + 1) % items.length]?.focus(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { items[(i - 1 + items.length) % items.length]?.focus(); e.preventDefault(); }
    else if (e.key === 'Escape') { closeBoardMenu(); $('boardMenuBtn').focus(); e.stopPropagation(); }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#boardMenu, #boardMenuBtn')) closeBoardMenu();
  });
  $('sharedAdd').addEventListener('click', () => addSharedBoard());
  $('sharedClose').addEventListener('click', () => switchBoard(store.active));
  $('edCards').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const i = Number(b.dataset.i);
    if (b.dataset.act === 'up') moveCard(i, -1);
    else if (b.dataset.act === 'down') moveCard(i, 1);
    else if (b.dataset.act === 'edit') openCard(board.cards[i].stop, i);
  });

  let qTimer = 0;
  $('edQuery').addEventListener('input', (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => searchStops(e.target.value), 250); });
  $('edQuery').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('edResults').querySelector('button')?.click(); } });
  $('edNear').addEventListener('click', nearMe);
  $('edResults').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (b) openCard(ed.results[Number(b.dataset.i)]);
  });

  $('edLines').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sel]');
    if (!b) return;
    const key = b.dataset.sel;
    if (ed.draft.sel.has(key)) ed.draft.sel.delete(key);
    else ed.draft.sel.add(key);
    b.setAttribute('aria-pressed', String(ed.draft.sel.has(key)));
    updateTitlePlaceholder();
  });
  $('edWalk').addEventListener('input', (e) => { ed.draft.walk = Number(e.target.value); setRange('edWalk', ed.draft.walk); });
  $('edCardTitle').addEventListener('input', (e) => { ed.draft.title = e.target.value; });
  $('edVia').addEventListener('change', (e) => { ed.draft.via = Number(e.target.value); });
  $('edSave').addEventListener('click', saveCard);
  $('edDelete').addEventListener('click', deleteCard);

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (dlg.open || e.target.matches?.('input, select, textarea')) return;
    if (!$('boardMenu').hidden && e.target.closest?.('#boardMenu')) return;
    const k = e.key.toLowerCase();
    if (k === 'e') { closeBoardMenu(); openEditor(); e.preventDefault(); }
    else if (k === 'b') { $('boardMenu').hidden ? openBoardMenu() : closeBoardMenu(); e.preventDefault(); }
    else if (/^[1-9]$/.test(k)) switchBoard(Number(k) - 1);
    else if (k === 'escape') closeBoardMenu();
    else if (k === 'f') toggleFullscreen();
    else if (k === 'r') refreshAll();
    else if (k === 'arrowright') stepNotice(1);
    else if (k === 'arrowleft') stepNotice(-1);
  });
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { layoutLanes(); tick(); }, 100); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    loadDepartures();
    if (Date.now() - (state.weather?.fetched || 0) > 600000) loadWeather();
  });
  addEventListener('hashchange', () => {
    const m = location.hash.match(/[#&]b=([\w-]+)/);
    if (!m || m[1] === encodeBoard(board)) return;
    if (boardFromHash()) { renderSharedBar(); applyBoard({ save: false }); }
  });
  document.addEventListener('fullscreenchange', async () => {
    if (document.fullscreenElement && !wakeLock) {
      try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {}
    }
  });
}

let noticeTimer = 0;
function restartNoticeTimer() {
  clearInterval(noticeTimer);
  noticeTimer = setInterval(() => { if (!document.hidden) stepNotice(1); }, 10000);
}

wireUI();
if (!boardFromHash()) writeHash();
if (!store.fresh) persist();
renderSharedBar();
applyBoard({ reload: false, save: false });
loop();
refreshAll();
restartNoticeTimer();
setInterval(() => { if (!document.hidden) loadDepartures(); }, 30000);
setInterval(() => { if (!document.hidden) loadNotices(); }, 5 * 60000);
setInterval(() => { if (!document.hidden) loadWeather(); }, 10 * 60000);
