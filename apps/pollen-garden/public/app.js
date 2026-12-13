import { PLANTS, PLANT_BY_ID, LEVELS, plantScore, plantLevel, sneezeRisk, riskLabel, fetchPoint, reverseName, searchPlaces } from './api.js';
import { createGarden, ICONS } from './garden.js';
import { createMap, rampColor, fmt } from './map.js';
import { createAudio } from './audio.js';

const $ = (s) => document.querySelector(s);
const FALLBACK = { lat: 52.52, lon: 13.41, name: 'Berlin, DE' };
const MIN_DATE = '2022-01-01';

const store = {
  get(k) { try { return localStorage.getItem('pollen-garden:' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('pollen-garden:' + k, v); } catch { /* private mode */ } },
};

const state = {
  lat: null, lon: null, name: '', date: null, hour: null, live: true,
  view: 'garden', plant: null, data: null, offset: null, userPicked: false, fallback: false,
};

// ---------- dates (all in the garden location's local time) ----------
const pad = (n) => String(n).padStart(2, '0');
const localNow = () => new Date(Date.now() + (state.offset ?? -new Date().getTimezoneOffset() * 60) * 1000);
const todayStr = () => localNow().toISOString().slice(0, 10);
const nowHour = () => localNow().getUTCHours();
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const maxDate = () => addDays(todayStr(), 3);
const clampDate = (d) => (d < MIN_DATE ? MIN_DATE : d > maxDate() ? maxDate() : d);
function prettyDate(d) {
  const t = todayStr();
  if (d === t) return 'Today';
  if (d === addDays(t, 1)) return 'Tomorrow';
  if (d === addDays(t, -1)) return 'Yesterday';
  const dt = new Date(d + 'T12:00:00Z');
  const opts = { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' };
  if (d.slice(0, 4) !== t.slice(0, 4)) opts.year = 'numeric';
  return dt.toLocaleDateString('en-GB', opts);
}
// UTC hour at which the garden's local day starts, e.g. "2026-09-26T22:00" for a UTC+2 place.
function utcDayStart() {
  const [y, m, d] = state.date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) - (state.offset ?? 0) * 1000);
  return t.toISOString().slice(0, 13) + ':00';
}

// ---------- garden, map, audio ----------
const garden = createGarden($('#garden'), { onPick: (id) => setPlant(state.plant === id ? null : id) });
const audio = createAudio();
let mapCtl = null;
function ensureMap() {
  if (mapCtl || !window.L) return mapCtl;
  mapCtl = createMap($('#map'), {
    onOpenGarden: (lat, lon) => { state.userPicked = true; setLocation(lat, lon, null); setView('garden'); },
    onStatus: (s) => {
      document.body.classList.toggle('map-loading', s === 'loading');
      const el = $('#mapStatus');
      el.textContent = { loading: 'Gathering pollen…', limited: 'Open-Meteo asked us to slow down · retrying in a minute', error: 'Couldn’t load the map layer · retrying' }[s] || '';
      el.hidden = !el.textContent;
    },
  });
  if (state.lat != null) { mapCtl.setPin(state.lat, state.lon); mapCtl.focus(state.lat, state.lon); }
  mapCtl.setPlant(state.plant);
  if (state.date && state.hour != null && state.offset != null) mapCtl.setTime(utcDayStart(), state.hour);
  return mapCtl;
}

// ---------- UI construction ----------
const cardsEl = $('#cards'), chipsEl = $('#chips');
cardsEl.innerHTML = PLANTS.map((p, i) => `
  <button class="pcard dormant" type="button" data-plant="${p.id}" aria-pressed="false" style="--c:${p.color}" title="${p.name} · season ${p.season} (${i + 1})">
    <span class="ico">${ICONS[p.id]}</span>
    <span class="nm">${p.name}<kbd>${i + 1}</kbd></span>
    <span class="val"><b>–</b> grains/m³</span>
    <span class="lvl">–</span>
    <svg class="spark" viewBox="0 0 120 26" preserveAspectRatio="none" aria-hidden="true"></svg>
  </button>`).join('');
chipsEl.innerHTML = [`<button class="chip" role="radio" data-plant="all" aria-checked="true"><i class="all"></i>Sneeze risk</button>`]
  .concat(PLANTS.map((p) => `<button class="chip" role="radio" data-plant="${p.id}" aria-checked="false" style="--c:${p.color}"><i></i>${p.name}</button>`)).join('');
chipsEl.querySelector('.all').style.background = 'conic-gradient(#9dc55a,#e2c846,#f0964a,#d64c40,#7a2c5c)';

// Dial arcs.
{
  const g = $('#dialArcs');
  const segs = 24;
  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI + (i / segs) * Math.PI, a1 = Math.PI + ((i + 1) / segs) * Math.PI + 0.01;
    const R = 78, cx = 100, cy = 100;
    const [x0, y0, x1, y1] = [cx + R * Math.cos(a0), cy + R * Math.sin(a0), cx + R * Math.cos(a1), cy + R * Math.sin(a1)];
    const c = rampColor((i + 0.5) / segs * 100);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', `M${x0.toFixed(1)},${y0.toFixed(1)} A${R},${R} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}`);
    p.setAttribute('stroke', `rgb(${c[0]},${c[1]},${c[2]})`);
    p.setAttribute('opacity', i / segs < 0.05 ? 0.35 : 1);
    g.appendChild(p);
  }
}

// ---------- layout ----------
function relayout() {
  const dock = $('#dock').getBoundingClientRect();
  const mobile = innerWidth <= 760;
  const top = mobile ? $('.title-card').getBoundingClientRect().bottom + 8 : 30;
  const dockH = innerHeight - dock.top;
  document.documentElement.style.setProperty('--dock-h', `${Math.round(dockH + 6)}px`);
  garden.layout(dockH, top);
  placeTag();
}
addEventListener('resize', () => { relayout(); mapCtl?.invalidate(); });

// ---------- rendering ----------
let lastRisk = null;
function valuesAt(h) {
  const v = {};
  for (const p of PLANTS) v[p.id] = state.data?.series[p.id]?.[h] ?? null;
  return v;
}

function render() {
  const d = state.data;
  if (!d) return;
  const h = Math.min(state.hour, (d.series.birch?.length || 24) - 1);
  const v = valuesAt(h);
  const covered = d.covered;

  // garden
  const bloom = {};
  for (const p of PLANTS) bloom[p.id] = plantScore(p, v[p.id]) / 95;
  garden.setBloom(bloom);
  const isDay = d.wind?.isDay;
  let sunrise = 6.5, sunset = 19.5;
  if (isDay) {
    const first = isDay.indexOf(1), last = isDay.lastIndexOf(1);
    if (first >= 0) { sunrise = first - 0.5; sunset = last + 0.5; }
  }
  const day = garden.setSky(h + 0.5, sunrise, sunset);
  garden.setSeason(+state.date.slice(5, 7));
  garden.setWind(d.wind?.speed?.[h], d.wind?.dir?.[h]);
  const risk = covered ? Math.round(sneezeRisk(v)) : 0;
  garden.setHaze(risk);
  audio.set({ wind: d.wind?.speed?.[h] ?? 8, bloom: Math.min(1, Object.values(bloom).reduce((a, b) => a + b, 0) / 2), day });

  // dial
  $('#needle').style.transform = `rotate(${-90 + risk * 1.8}deg)`;
  $('#riskNum').textContent = covered ? risk : '–';
  const lbl = covered ? riskLabel(risk) : 'No data';
  const rl = $('#riskLabel');
  if (rl.textContent !== lbl) { rl.textContent = lbl; rl.classList.remove('pop'); void rl.offsetWidth; rl.classList.add('pop'); }
  $('#dial').setAttribute('aria-label', `Sneeze risk ${covered ? risk : 'unknown'} of 100: ${lbl}. Click to sneeze.`);
  lastRisk = risk;

  // cards
  for (const p of PLANTS) {
    const card = cardsEl.querySelector(`[data-plant="${p.id}"]`);
    const val = v[p.id], lvl = plantLevel(p, val);
    const valEl = card.querySelector('.val');
    const txt = fmt(val);
    if (valEl.firstChild.textContent !== txt) { valEl.firstChild.textContent = txt; valEl.classList.remove('pop'); void valEl.offsetWidth; valEl.classList.add('pop'); }
    const le = card.querySelector('.lvl');
    le.className = `lvl l${lvl}`;
    le.textContent = val == null ? 'No data' : LEVELS[lvl];
    card.classList.toggle('dormant', lvl === 0);
    card.querySelector('.spark').innerHTML = sparkline(d.series[p.id], h, p);
  }

  // notice + source
  $('#notice').hidden = covered || state.view !== 'garden';
  const t = todayStr();
  const dot = $('#srcDot');
  dot.className = 'dot' + (!covered ? ' err' : state.date < t ? ' past' : state.date > t ? ' future' : '');
  const kind = state.date < t ? 'Archived CAMS model data' : state.date > t ? 'CAMS forecast' : 'Live CAMS forecast';
  $('#source').textContent = `${kind} via Open-Meteo · ${pad(h)}:00 ${d.tz || ''}`.trim();

  placeTag();
  if (state.view === 'map') mapCtl?.setTime(utcDayStart(), h);
}

function sparkline(series, h, p) {
  if (!series || !series.length) return '';
  const max = Math.max(p.t[2], ...series.map((x) => x || 0));
  const n = series.length, W = 120, H = 24;
  const pts = series.map((x, i) => [i / (n - 1) * W, H + 1 - ((x || 0) / max) * (H - 3)]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const [hx, hy] = pts[Math.min(h, n - 1)];
  return `<path d="${line}L${W},26L0,26Z" fill="${p.color}" opacity=".35"/><path d="${line}" fill="none" stroke="${p.color}" stroke-width="1.6" vector-effect="non-scaling-stroke" style="filter:brightness(.8)"/><line x1="${hx}" x2="${hx}" y1="0" y2="26" stroke="#34401f" stroke-width="1" vector-effect="non-scaling-stroke" opacity=".5"/><circle cx="${hx}" cy="${hy}" r="2.4" fill="#34401f"/>`;
}

function placeTag() {
  const tag = $('#tag');
  if (!state.plant || state.view !== 'garden' || !state.data) { tag.hidden = true; return; }
  const p = PLANT_BY_ID[state.plant];
  const v = state.data.series[p.id]?.[state.hour];
  const [x, y] = garden.anchor(p.id);
  tag.hidden = false;
  tag.innerHTML = `${p.name} · <b>${fmt(v)}</b> grains/m³ · ${v == null ? 'no data' : LEVELS[plantLevel(p, v)].toLowerCase()}`;
  const w = tag.offsetWidth / 2 + 10;
  tag.style.left = `${Math.max(w, Math.min(innerWidth - w, x))}px`;
  const minY = $('.title-card').getBoundingClientRect().bottom + 44;
  tag.style.top = `${Math.max(minY, y - 8)}px`;
}

// ---------- state changes ----------
let loadId = 0;
async function load() {
  if (state.lat == null) return;
  const my = ++loadId;
  const reqDate = state.date;
  $('#source').textContent = 'Loading forecast…';
  try {
    const d = await fetchPoint(state.lat, state.lon, reqDate);
    if (my !== loadId) return;
    const firstOffset = state.offset == null;
    state.offset = d.offset;
    // Once we know the place's time zone, "today" and "now" refer to it.
    if (firstOffset && state.live) {
      state.date = todayStr(); state.hour = nowHour();
      if (state.date !== reqDate) return load();
    }
    state.data = d;
    syncControls();
    render();
  } catch (e) {
    if (my !== loadId) return;
    const busy = e.status === 429;
    $('#source').textContent = busy ? 'Open-Meteo is busy · retrying in 30 s' : `Couldn’t load the forecast (${e.message}) · retrying`;
    $('#srcDot').className = 'dot err';
    setTimeout(() => my === loadId && load(), busy ? 30000 : 5000);
  }
}

function setLocation(lat, lon, name, { fallback = false } = {}) {
  state.lat = lat; state.lon = lon; state.fallback = fallback;
  state.offset = null;
  if (state.live) { state.date = null; }
  state.date = state.date || todayStr();
  if (state.hour == null) state.hour = nowHour();
  $('#place').textContent = name || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
  $('#locate').classList.toggle('pulse', fallback);
  if (!name) reverseName(lat, lon).then((n) => { if (n && state.lat === lat && state.lon === lon) { $('#place').textContent = n; state.name = n; } });
  state.name = name || '';
  mapCtl?.setPin(lat, lon);
  if (state.view === 'map') mapCtl?.focus(lat, lon);
  writeHash();
  load();
}

function setDate(d, { live = false } = {}) {
  d = clampDate(d);
  state.live = live || (d === todayStr() && state.hour === nowHour());
  if (d === state.date && state.data) { render(); writeHash(); return; }
  state.date = d;
  syncControls();
  writeHash();
  load();
}

function setHour(h) {
  if (h < 0) { if (state.date > MIN_DATE) { state.hour = 23; setDate(addDays(state.date, -1)); } return; }
  if (h > 23) { if (state.date < maxDate()) { state.hour = 0; setDate(addDays(state.date, 1)); } return; }
  state.hour = h;
  state.live = state.date === todayStr() && h === nowHour();
  syncControls();
  render();
  writeHash();
}

function setPlant(id) {
  state.plant = id && id !== 'all' ? id : null;
  garden.setFocus(state.plant);
  cardsEl.querySelectorAll('.pcard').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.plant === state.plant)));
  chipsEl.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-checked', String(c.dataset.plant === (state.plant || 'all'))));
  mapCtl?.setPlant(state.plant);
  placeTag();
  writeHash();
}

function setView(v) {
  state.view = v;
  document.body.dataset.view = v;
  document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === v)));
  garden.pause(v !== 'garden');
  store.set('view', v);
  if (v === 'map') {
    const m = ensureMap();
    if (m) {
      m.invalidate();
      if (state.lat != null) m.focus(state.lat, state.lon);
      if (state.data && state.offset != null) m.setTime(utcDayStart(), state.hour);
    }
  }
  $('#notice').hidden = state.view !== 'garden' || !state.data || state.data.covered;
  requestAnimationFrame(relayout);
  writeHash();
}

function syncControls() {
  $('#dateLabel').textContent = prettyDate(state.date);
  const di = $('#dateInput');
  di.min = MIN_DATE; di.max = maxDate(); di.value = state.date;
  $('#prevDay').disabled = state.date <= MIN_DATE;
  $('#nextDay').disabled = state.date >= maxDate();
  $('#hour').value = state.hour;
  $('#hourLabel').textContent = `${pad(state.hour)}:00`;
  $('#today').disabled = state.date === todayStr() && state.hour === nowHour();
}

// ---------- URL hash:  #lat,lon/date|now/hour|now/view/plant ----------
function writeHash() {
  if (state.lat == null) return;
  const live = state.date === todayStr() && state.hour === nowHour();
  const parts = [`${state.lat.toFixed(2)},${state.lon.toFixed(2)}`, live ? 'now' : state.date, live ? 'now' : state.hour, state.view, state.plant || 'all'];
  try { history.replaceState(null, '', '#' + parts.join('/')); } catch { /* file:// */ }
}
function readHash() {
  const [ll, date, hour, view, plant] = decodeURIComponent(location.hash.slice(1)).split('/');
  const out = {};
  const m = ll && ll.match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
  if (m) { out.lat = +m[1]; out.lon = +m[2]; }
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) out.date = date;
  if (hour && /^\d{1,2}$/.test(hour) && +hour < 24) out.hour = +hour;
  if (view === 'map' || view === 'garden') out.view = view;
  if (plant && (plant === 'all' || PLANT_BY_ID[plant])) out.plant = plant;
  return out;
}

// ---------- geolocation ----------
function geolocate(manual) {
  if (!navigator.geolocation) { if (!manual) useFallback(); else flash('Location isn’t available in this browser'); return; }
  const btn = $('#locate');
  btn.classList.add('pulse');
  const give = setTimeout(() => { if (state.lat == null) useFallback(); }, 5000);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      clearTimeout(give);
      btn.classList.remove('pulse');
      if (!manual && state.userPicked) return;
      state.userPicked = manual || state.userPicked;
      setLocation(pos.coords.latitude, pos.coords.longitude, null);
    },
    () => {
      clearTimeout(give);
      if (manual) { btn.classList.remove('pulse'); flash('Location permission was denied'); }
      else if (state.lat == null) useFallback();
    },
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 30 * 60 * 1000 },
  );
}
function useFallback() {
  if (state.lat != null) return;
  setLocation(FALLBACK.lat, FALLBACK.lon, FALLBACK.name, { fallback: true });
}
function flash(msg) {
  const el = $('#place');
  const prev = el.textContent;
  el.textContent = msg;
  setTimeout(() => { if (el.textContent === msg) el.textContent = state.name || prev; }, 2600);
}

// ---------- search ----------
{
  const input = $('#search'), list = $('#results');
  let t = 0, results = [], sel = -1;
  const show = () => {
    list.hidden = !results.length;
    list.innerHTML = results.map((r, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}">${r.name}<small>${r.detail}</small></li>`).join('');
  };
  const pick = (r) => {
    input.value = ''; results = []; show(); input.blur();
    state.userPicked = true;
    setLocation(r.lat, r.lon, r.name);
  };
  input.addEventListener('input', () => {
    clearTimeout(t);
    const q = input.value.trim();
    if (q.length < 2) { results = []; show(); return; }
    t = setTimeout(async () => { try { results = await searchPlaces(q); sel = results.length ? 0 : -1; show(); } catch { /* ignore */ } }, 250);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length; show(); }
    if (e.key === 'Escape') { results = []; show(); input.blur(); }
  });
  $('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); if (results[sel]) pick(results[sel]); });
  list.addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); pick(results[+li.dataset.i]); } });
  input.addEventListener('blur', () => setTimeout(() => { results = []; show(); }, 150));
}

// ---------- controls ----------
$('#locate').addEventListener('click', () => geolocate(true));
document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
$('#prevDay').addEventListener('click', () => setDate(addDays(state.date, -1)));
$('#nextDay').addEventListener('click', () => setDate(addDays(state.date, 1)));
$('#today').addEventListener('click', goNow);
$('#dateInput').addEventListener('change', (e) => e.target.value && setDate(e.target.value));
$('.date-btn').addEventListener('click', (e) => { try { e.currentTarget.querySelector('input').showPicker(); e.preventDefault(); } catch { /* falls back to native */ } });
$('#peaks').addEventListener('change', (e) => {
  const md = e.target.value;
  e.target.value = '';
  if (!md) return;
  const t = todayStr();
  let d = `${t.slice(0, 4)}-${md}`;
  if (d > t) d = `${+t.slice(0, 4) - 1}-${md}`;
  state.hour = 13;
  setDate(d);
});
$('#hour').addEventListener('input', (e) => setHour(+e.target.value));
cardsEl.addEventListener('click', (e) => { const c = e.target.closest('.pcard'); if (c) setPlant(state.plant === c.dataset.plant ? null : c.dataset.plant); });
chipsEl.addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) setPlant(c.dataset.plant); });
$('#dial').addEventListener('click', () => {
  audio.start(); hideToast();
  const d = $('#dial'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
  audio.sneeze();
});
$('#notice [data-go-map]').addEventListener('click', () => setView('map'));
$('#notice [data-go-berlin]').addEventListener('click', () => { state.userPicked = true; setLocation(FALLBACK.lat, FALLBACK.lon, FALLBACK.name); });

function goNow() {
  state.live = true;
  state.hour = nowHour();
  setDate(todayStr(), { live: true });
  syncControls();
}

// sound
const soundBtn = $('#sound');
function setMuted(m) {
  audio.setMuted(m);
  soundBtn.setAttribute('aria-pressed', String(!m));
  soundBtn.setAttribute('aria-label', m ? 'Sound off' : 'Sound on');
  store.set('muted', m ? '1' : '0');
  if (m) hideToast();
}
soundBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.start(); setMuted(!audio.muted); });
const toast = $('#toast');
function hideToast() { toast.hidden = true; }
const wake = () => { if (!audio.muted) audio.start(); hideToast(); removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); };
addEventListener('pointerdown', wake, true);
addEventListener('keydown', wake, true);

// keyboard
addEventListener('keydown', (e) => {
  if (e.target.closest('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (k === 'g' || k === 'G') setView('garden');
  else if (k === 'm' || k === 'M') setView('map');
  else if (k === 'ArrowLeft' && state.view === 'garden') setDate(addDays(state.date, -1));
  else if (k === 'ArrowRight' && state.view === 'garden') setDate(addDays(state.date, 1));
  else if (k === ',' || k === '<') setHour(state.hour - 1);
  else if (k === '.' || k === '>') setHour(state.hour + 1);
  else if (k === 't' || k === 'T') goNow();
  else if (k === 'l' || k === 'L') geolocate(true);
  else if (k === 's' || k === 'S') { audio.start(); setMuted(!audio.muted); }
  else if (k === '0') setPlant(null);
  else if (/^[1-6]$/.test(k)) { const id = PLANTS[+k - 1].id; setPlant(state.plant === id ? null : id); }
  else if (k === 'Escape') setPlant(null);
  else return;
  e.preventDefault();
});

document.addEventListener('visibilitychange', () => {
  // Coming back after a while: roll "now" forward if we're following live time.
  if (!document.hidden && state.live && state.data && (state.date !== todayStr() || state.hour !== nowHour())) goNow();
});
setInterval(() => { if (state.live && !document.hidden && state.data && (state.hour !== nowHour() || state.date !== todayStr())) goNow(); }, 60 * 1000);

// ---------- boot ----------
(function boot() {
  const h = readHash();
  const muted = store.get('muted') === '1';
  setMuted(muted);
  if (!muted) toast.hidden = false;
  if (h.date) { state.date = h.date; state.live = false; }
  if (h.hour != null) { state.hour = h.hour; if (h.date) state.live = false; }
  if (h.plant) setPlant(h.plant);
  setView(h.view || store.get('view') || 'garden');
  relayout();
  garden.setSeason(new Date().getMonth() + 1);
  garden.setSky(new Date().getHours() + 0.5);
  if (h.lat != null) {
    state.userPicked = true;
    const keepDate = state.date, keepHour = state.hour, wasLive = state.live;
    setLocation(h.lat, h.lon, null);
    if (!wasLive) { state.date = keepDate; state.hour = keepHour; state.live = false; }
  } else {
    geolocate(false);
  }
  if (state.date) syncControls();
})();
