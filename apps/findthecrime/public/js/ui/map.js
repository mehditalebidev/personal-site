// SVG city map: scenery, lines, landmarks, pencil layer, highlights, pan/zoom, playback.

import { LANDMARKS } from './art.js';
import { fmt, describeTimetable } from '../engine/route.js';

const NS = 'http://www.w3.org/2000/svg';
const MODE_COLOR = {
  foot: '#6f7391', bike: '#a463d6', taxi: '#e3b21c', bus: '#f08a2c',
  metro: '#e84a5f', tram: '#2fae74', ferry: '#3a86d6', cable: '#25aeb0',
};
const MODE_NAME = {
  foot: 'on foot', bike: 'bike', taxi: 'taxi', bus: 'bus', metro: 'metro', tram: 'tram', ferry: 'ferry', cable: 'cable car',
};
export { MODE_COLOR, MODE_NAME };

const el = (tag, attrs = {}, html) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  if (html != null) n.innerHTML = html;
  return n;
};
const ptsToPath = (pts) => 'M' + pts.map((p) => p.map((v) => +v.toFixed(1)).join(' ')).join('L');

/** Polyline with rounded corners. */
function roundedPath(pts, r = 34) {
  if (pts.length < 3) return ptsToPath(pts);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const ax = x1 - ((x1 - x0) / l1) * rr, ay = y1 - ((y1 - y0) / l1) * rr;
    const bx = x1 + ((x2 - x1) / l2) * rr, by = y1 + ((y2 - y1) / l2) * rr;
    d += `L${ax.toFixed(1)} ${ay.toFixed(1)}Q${x1} ${y1} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${last[0]} ${last[1]}`;
}

/** Sample a polyline every `step` units: [[x, y, angle], ...]. */
function sample(pts, step = 6) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const a = Math.atan2(y1 - y0, x1 - x0);
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, a]);
  }
  const l = pts[pts.length - 1];
  out.push([l[0], l[1], out.length ? out[out.length - 1][2] : 0]);
  return out;
}

function polyLength(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
}

function pointAt(pts, t) {
  let target = polyLength(pts) * t;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const l = Math.hypot(x1 - x0, y1 - y0);
    if (target <= l || i === pts.length - 1) {
      const k = l ? Math.min(1, target / l) : 0;
      return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, Math.atan2(y1 - y0, x1 - x0)];
    }
    target -= l;
  }
  return [...pts[0], 0];
}

/**
 * @param opts.interactive  false = embedded map: taps work, but no wheel zoom, drag pan or pinch
 *                          (so the page around it keeps scrolling normally).
 */
export function createMap(svg, city, handlers, { interactive = true } = {}) {
  const places = new Map(city.places.map((p) => [p.id, p]));
  const lineById = new Map(city.lines.map((l) => [l.id, l]));
  const geom = new Map(city.lines.map((l) => {
    const a = places.get(l.a), b = places.get(l.b);
    return [l.id, [[a.x, a.y], ...(l.via ?? []), [b.x, b.y]]];
  }));
  const legPoints = (lineId, from) => {
    const pts = geom.get(lineId);
    return lineById.get(lineId).a === from ? pts : [...pts].reverse();
  };
  const tagPos = (l) => l.tag ?? pointAt(geom.get(l.id), l.tagAt ?? 0.5);

  let reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', (e) => (reduced = e.matches));

  // ---------- static layers ----------
  const blk = city.eixample?.block ?? 46;
  svg.innerHTML = '';
  svg.setAttribute('xmlns', NS);
  svg.classList.add('citymap');
  const defs = el('defs', {}, `
    <filter id="pencil" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="5"/>
    </filter>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <pattern id="eixample" width="${blk}" height="${blk}" patternUnits="userSpaceOnUse" patternTransform="rotate(${city.eixample?.angle ?? -45})">
      <path d="M8 3h${blk - 16}l5 5v${blk - 16}l-5 5H8l-5-5V8z" fill="#efdcb5" stroke="#e2c99a" stroke-width="1"/>
    </pattern>
    <pattern id="waves" width="60" height="26" patternUnits="userSpaceOnUse">
      <path d="M4 14q8-7 16 0t16 0" fill="none" stroke="#e8f4f8" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>
    </pattern>
    <radialGradient id="vignette" cx="50%" cy="45%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#5a3d1c" stop-opacity=".12"/></radialGradient>`);
  svg.append(defs);

  const world = el('g', { class: 'world' });
  svg.append(world);

  const scenery = el('g', { class: 'scenery', 'aria-hidden': 'true' });
  const pad = 2000;
  scenery.append(el('rect', { x: -pad, y: -pad, width: city.width + pad * 2, height: city.height + pad * 2, fill: city.paper }));
  const ex = city.eixample;
  if (ex) scenery.append(el('rect', { x: ex.x, y: ex.y, width: ex.w, height: ex.h, rx: 60, fill: 'url(#eixample)', opacity: '.9' }));
  for (const p of city.parks ?? []) scenery.append(el('path', { d: roundedPath([...p.points, p.points[0]], 40) + 'Z', fill: '#d4e2ae', stroke: '#c2d497', 'stroke-width': 3 }));
  for (const a of city.avenues ?? []) {
    scenery.append(el('path', { d: roundedPath(a, 60), fill: 'none', stroke: '#e6cfa1', 'stroke-width': 22, 'stroke-linecap': 'round' }));
    scenery.append(el('path', { d: roundedPath(a, 60), fill: 'none', stroke: '#fbf2dc', 'stroke-width': 14, 'stroke-linecap': 'round' }));
  }
  if (city.sea) {
    const seaD = roundedPath([...city.sea, city.sea[0]], 50) + 'Z';
    scenery.append(el('path', { d: seaD, fill: '#9fcde3' }));
    scenery.append(el('path', { d: seaD, fill: 'url(#waves)', class: 'sea-waves' }));
    if (city.port) scenery.append(el('path', { d: ptsToPath(city.port) + 'Z', fill: '#9fcde3' }));
    scenery.append(el('path', { d: roundedPath(city.sea.slice(0, -2), 50), fill: 'none', stroke: '#ecd59e', 'stroke-width': 10, 'stroke-linecap': 'round' }));
  }
  if (city.seaLabel) {
    const seaLabel = el('text', { x: city.seaLabel.x, y: city.seaLabel.y, class: 'sea-label' });
    seaLabel.textContent = city.seaLabel.text;
    scenery.append(seaLabel);
  }
  world.append(scenery);

  const linesG = el('g', { class: 'lines' });
  const placesG = el('g', { class: 'places' });
  const tagsG = el('g', { class: 'tags' });
  const pencilG = el('g', { class: 'pencil', filter: 'url(#pencil)', 'aria-hidden': 'true' });
  const stampsG = el('g', { class: 'stamps', 'aria-hidden': 'true' });
  const fxG = el('g', { class: 'fx', 'aria-hidden': 'true' });
  const ambientG = el('g', { class: 'ambient', 'aria-hidden': 'true' });
  world.append(linesG, ambientG, placesG, tagsG, pencilG, stampsG, fxG);

  for (const l of city.lines) {
    const pts = geom.get(l.id);
    const d = roundedPath(pts);
    const g = el('g', { class: `line mode-${l.mode}`, 'data-line': l.id });
    g.style.setProperty('--c', MODE_COLOR[l.mode]);
    let strokeD = d;
    if (l.mode === 'ferry') {
      strokeD = ptsToPath(sample(pts, 4).map(([x, y, a], i) => {
        const o = Math.sin(i / 3.2) * 5;
        return [x - Math.sin(a) * o, y + Math.cos(a) * o];
      }));
    }
    g.append(el('path', { d: strokeD, class: 'casing' }));
    g.append(el('path', { d: strokeD, class: 'stroke' }));
    if (l.mode === 'taxi' || l.mode === 'tram' || l.mode === 'cable') g.append(el('path', { d: strokeD, class: 'overlay' }));
    g.append(el('path', { d, class: 'hit' }));
    linesG.append(g);

    const [tx, ty] = tagPos(l);
    const tag = el('g', {
      class: `tag mode-${l.mode}`, 'data-line': l.id, transform: `translate(${tx.toFixed(1)} ${ty.toFixed(1)})`,
      tabindex: 0, role: 'button',
      'aria-label': `Line ${l.id}, ${MODE_NAME[l.mode]}, ${l.minutes} minutes, ${places.get(l.a).name} to ${places.get(l.b).name}${l.timetable ? ', ' + describeTimetable(l) : ''}`,
    });
    tag.style.setProperty('--c', MODE_COLOR[l.mode]);
    const scheduled = l.timetable ? `<circle class="sched" cx="47" cy="-12" r="5"/>` : '';
    tag.innerHTML = `<circle class="tag-bg" r="19"/><text class="tag-letter" y="7">${l.id}</text>
      <rect class="tag-min-bg" x="20" y="-12" width="${l.minutes >= 10 ? 46 : 36}" height="24" rx="12"/>
      <text class="tag-min" x="${l.minutes >= 10 ? 43 : 38}" y="6">${l.minutes}′</text>${scheduled}`;
    tagsG.append(tag);
  }

  // Ambient: a boat on the ferry line, a cabin on the cable car.
  const movers = city.lines
    .filter((l) => l.mode === 'ferry' || l.mode === 'cable')
    .map((l) => {
      const g = el('g', { class: `mover mover-${l.mode}` });
      g.innerHTML = l.mode === 'ferry'
        ? '<path d="M-14 0h28l-6 8h-16z" fill="#fbf6ea" stroke="#1f2547" stroke-width="2"/><path d="M-4 0v-12l10 10z" fill="#e84a5f"/>'
        : '<path d="M0 -14v6" stroke="#1f2547" stroke-width="2"/><rect x="-9" y="-8" width="18" height="15" rx="4" fill="#25aeb0" stroke="#1f2547" stroke-width="2"/><rect x="-5" y="-5" width="10" height="5" rx="1" fill="#fbf6ea"/>';
      ambientG.append(g);
      return { g, pts: geom.get(l.id), period: l.mode === 'ferry' ? 26000 : 18000, phase: Math.random() };
    });

  // ---------- per-case layers ----------
  const placeEls = new Map();
  let crimePlace = null;

  function renderPlaces(kase) {
    placesG.innerHTML = '';
    placeEls.clear();
    crimePlace = kase.crime.place;
    const cams = new Set(kase.clues.filter((c) => c.type === 'seen_at').map((c) => c.place));
    for (const p of city.places) {
      const crime = p.id === crimePlace;
      const g = el('g', {
        class: `place${crime ? ' crime' : ''}`, 'data-place': p.id, transform: `translate(${p.x} ${p.y})`,
        tabindex: 0, role: 'button', 'aria-label': p.name + (crime ? ', crime scene' : ''),
      });
      const dx = p.dx ?? 0;
      const bx0 = Math.min(-94, dx - 68), bx1 = Math.max(94, dx + 68);
      g.innerHTML = `
        ${crime ? `<rect class="crime-box" x="${bx0}" y="-152" width="${bx1 - bx0}" height="266" rx="14"/>` : ''}
        <circle class="raid-ring" r="66" cx="${dx / 2}" cy="-44"/>
        <g class="art" transform="translate(${dx - 60} -134)">${LANDMARKS[p.art]?.() ?? ''}</g>
        ${cams.has(p.id) ? `<g class="cam" transform="translate(${dx + 40} -150)"><path d="M0 6l20-5 3 9-20 5z" fill="#fbf6ea" stroke="#1f2547" stroke-width="2" stroke-linejoin="round"/><path d="M8 13l1 8h-7" fill="none" stroke="#1f2547" stroke-width="2" stroke-linecap="round"/><circle class="led" cx="5" cy="8" r="2.4" fill="#d7263d"/></g>` : ''}
        <circle class="dot" r="11"/>
        <g class="plate" transform="translate(0 22)"><rect class="plate-bg" y="0" height="32" rx="7"/><text class="plate-text" y="22">${p.name.toUpperCase()}</text></g>
        ${crime ? `<g class="tape" transform="translate(0 62)"><rect x="-88" y="0" width="176" height="18"/><text y="13.5">DO NOT CROSS</text></g>
          <g class="crime-plate" transform="translate(0 84)"><rect x="-70" y="0" width="140" height="24" rx="5"/><text y="17">CRIME SCENE</text></g>` : ''}
        <g class="mark-slot" transform="translate(${dx + 54} -128)"></g>
        <g class="cross-slot"></g>`;
      placesG.append(g);
      placeEls.set(p.id, g);
      const text = g.querySelector('.plate-text');
      const w = text.getComputedTextLength() + 28;
      const rect = g.querySelector('.plate-bg');
      rect.setAttribute('x', -w / 2);
      rect.setAttribute('width', w);
    }
  }

  // ---------- view: pan / zoom ----------
  const view = { x: 0, y: 0, w: city.width, h: city.height };
  let safe = null;
  // Framing: explicit city.bounds, or everything the places and line bends cover.
  const bounds = city.bounds ?? (() => {
    const xs = [], ys = [];
    for (const p of city.places) { const dx = p.dx ?? 0; xs.push(p.x - 95, p.x + 95, p.x + dx - 64, p.x + dx + 64); ys.push(p.y - 140, p.y + 60); }
    for (const l of city.lines) for (const [x, y] of l.via ?? []) { xs.push(x - 30, x + 30); ys.push(y - 30, y + 30); }
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
  })();
  const screen = () => ({ w: svg.clientWidth || innerWidth, h: svg.clientHeight || innerHeight });
  const scale = () => screen().w / view.w;
  const apply = () => svg.setAttribute('viewBox', `${view.x.toFixed(2)} ${view.y.toFixed(2)} ${view.w.toFixed(2)} ${view.h.toFixed(2)}`);

  // Screen-space boxes of every landmark + plate, for keeping them clear of the HUD cards.
  const placeBoxes = city.places.map((p) => {
    const dx = p.dx ?? 0;
    return { x0: Math.min(p.x - 90, p.x + dx - 60), x1: Math.max(p.x + 90, p.x + dx + 60), y0: p.y - 140, y1: p.y + 60 };
  });
  const hidden = (avoid, s, vx, vy) => placeBoxes.filter((b) => avoid.some((r) => {
    const x0 = (b.x0 - vx) * s, x1 = (b.x1 - vx) * s, y0 = (b.y0 - vy) * s, y1 = (b.y1 - vy) * s;
    return !(x1 < r.x || x0 > r.x + r.w || y1 < r.y || y0 > r.y + r.h);
  })).length;

  function fit(rect = safe, focus = null, avoid = []) {
    safe = rect;
    const { w: sw, h: sh } = screen();
    const r = rect ?? { x: 0, y: 0, w: sw, h: sh };
    const s0 = Math.min(r.w / bounds.w, r.h / bounds.h);
    const minReadable = 0.5;
    if (s0 < minReadable && focus) {
      const s = Math.min(minReadable, Math.max(r.w, r.h) / 900);
      const p = places.get(focus);
      view.w = sw / s; view.h = sh / s;
      view.x = p.x - (r.x + r.w / 2) / s;
      view.y = p.y - 60 - (r.y + r.h / 2) / s;
      // Keep the map filling the safe area instead of showing empty paper past its edges.
      const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
      view.x = clamp(view.x, bounds.x - r.x / s, bounds.x + bounds.w - (r.x + r.w) / s);
      view.y = clamp(view.y, bounds.y - r.y / s, bounds.y + bounds.h - (r.y + r.h) / s);
      apply();
      return;
    }
    // Largest scale (and smallest sideways shift) that keeps every landmark out from under the cards.
    // If nothing is fully clear (short screens), keep the candidate that hides the fewest landmarks.
    let best = null;
    let fallback = null;
    search: for (const f of [1, 0.96, 0.92, 0.88, 0.84, 0.8, 0.76, 0.72]) {
      const s = s0 * f;
      for (const shift of [0, 30, -30, 60, -60, 90, -90, 120, -120]) {
        for (const dropY of [0, 20, 40]) {
          const vx = bounds.x - (r.x + shift) / s - (r.w / s - bounds.w) / 2;
          const vy = bounds.y - (r.y + dropY) / s - (r.h / s - bounds.h) / 2;
          if (r.y + dropY + (r.h - bounds.h * s) / 2 + bounds.h * s > r.y + r.h + 1) continue;
          const n = hidden(avoid, s, vx, vy);
          if (n === 0) { best = { s, vx, vy }; break search; }
          if (!fallback || n < fallback.n || (n === fallback.n && s > fallback.s)) fallback = { s, vx, vy, n };
        }
      }
    }
    if (!best) best = fallback ?? { s: s0, vx: bounds.x - r.x / s0 - (r.w / s0 - bounds.w) / 2, vy: bounds.y - r.y / s0 - (r.h / s0 - bounds.h) / 2 };
    view.w = sw / best.s; view.h = sh / best.s;
    view.x = best.vx; view.y = best.vy;
    apply();
  }

  function zoomAt(factor, cx, cy) {
    const s0 = scale();
    const s = Math.min(2.6, Math.max(0.12, s0 * factor));
    const mx = view.x + cx / s0, my = view.y + cy / s0;
    const { w: sw, h: sh } = screen();
    view.w = sw / s; view.h = sh / s;
    view.x = mx - cx / s; view.y = my - cy / s;
    apply();
  }

  function onResize() {
    const s = scale();
    const cx = view.x + view.w / 2, cy = view.y + view.h / 2;
    const { w: sw, h: sh } = screen();
    view.w = sw / s; view.h = sh / s;
    view.x = cx - view.w / 2; view.y = cy - view.h / 2;
    apply();
  }

  // Pointer: drag to pan, pinch to zoom, tap to act.
  const pointers = new Map();
  let gesture = null;
  // Mouse/touch shouldn't move keyboard focus onto map items (Enter would then re-activate them).
  svg.addEventListener('mousedown', (e) => e.preventDefault());
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (interactive) {
      try { svg.setPointerCapture(e.pointerId); } catch { /* pointer already gone (fast taps, synthetic events) */ }
    }
    if (pointers.size === 1) {
      gesture = { kind: 'tap', x0: e.clientX, y0: e.clientY, vx: view.x, vy: view.y, target: e.target };
    } else if (pointers.size === 2 && interactive) {
      const [a, b] = [...pointers.values()];
      gesture = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), s0: scale() };
    }
  });
  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      handlers.onHover?.(hoverTarget(e.target), e.clientX, e.clientY);
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture) return;
    if (gesture.kind === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const target = gesture.s0 * (d / gesture.d0);
      zoomAt(target / scale(), (a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }
    const dx = e.clientX - gesture.x0, dy = e.clientY - gesture.y0;
    if (gesture.kind === 'tap' && Math.hypot(dx, dy) > 6) {
      if (!interactive) { gesture = null; return; } // the page is scrolling, not a tap
      gesture.kind = 'pan';
      svg.classList.add('panning');
      handlers.onHover?.(null);
    }
    if (gesture.kind === 'pan') {
      const s = scale();
      view.x = gesture.vx - dx / s;
      view.y = gesture.vy - dy / s;
      apply();
    }
  });
  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (gesture?.kind === 'tap' && e.type === 'pointerup') act(gesture.target);
    if (pointers.size === 0) { gesture = null; svg.classList.remove('panning'); }
    else if (gesture?.kind === 'pinch') gesture = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('pointerleave', () => handlers.onHover?.(null));
  if (interactive) {
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY);
    }, { passive: false });
  }
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const t = e.target.closest?.('[data-place],[data-line]');
    if (!t) return;
    e.preventDefault();
    act(t);
  });

  function hoverTarget(t) {
    const line = t?.closest?.('[data-line]');
    if (line) return { line: line.dataset.line };
    const place = t?.closest?.('[data-place]');
    if (place) return { place: place.dataset.place };
    return null;
  }
  function act(t) {
    const h = hoverTarget(t);
    if (h?.place) handlers.onPlace?.(h.place);
    else if (h?.line) handlers.onLine?.(h.line);
  }

  // ---------- pencil ----------
  function renderPencil(st, timed, opts = {}) {
    pencilG.innerHTML = '';
    stampsG.innerHTML = '';
    for (const [id, g] of placeEls) {
      g.classList.toggle('crossed', st.crossed.places.includes(id));
      g.classList.toggle('on-trace', timed.stops.some((s) => s.place === id));
      g.classList.toggle('raided', st.raids.includes(id) && id !== opts.hideout);
      const slot = g.querySelector('.mark-slot');
      const m = st.marks[id];
      slot.innerHTML = m ? `<circle r="17" class="mark-bg"/><text class="mark-text" y="7">${m}</text>` : '';
    }
    for (const g of linesG.children) g.classList.toggle('crossed', st.crossed.lines.includes(g.dataset.line));
    for (const g of tagsG.children) g.classList.toggle('crossed', st.crossed.lines.includes(g.dataset.line));

    // Traced legs.
    timed.legs.forEach((leg, i) => {
      const pts = legPoints(leg.line, leg.from);
      const p = el('path', { d: roundedPath(pts), class: 'pen-leg' });
      pencilG.append(p);
      if (opts.fresh && i === timed.legs.length - 1 && !reduced) {
        const len = polyLength(pts) + 40;
        p.style.strokeDasharray = `${len}`;
        p.style.strokeDashoffset = `${len}`;
        p.getBoundingClientRect();
        p.style.transition = 'stroke-dashoffset .55s cubic-bezier(.45,.05,.2,1)';
        p.style.strokeDashoffset = '0';
      }
      const [mx, my, a] = pointAt(pts, 0.32);
      pencilG.append(el('path', {
        d: 'M-9 -8L4 0L-9 8', class: 'pen-arrow',
        transform: `translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${(a * 180) / Math.PI})`,
      }));
    });

    // Crosses.
    for (const id of st.crossed.places) {
      const p = places.get(id);
      const cx = p.x + (p.dx ?? 0);
      pencilG.append(el('path', { class: 'pen-cross', d: `M${cx - 44} ${p.y - 120}L${cx + 44} ${p.y - 20}M${cx + 44} ${p.y - 120}L${cx - 44} ${p.y - 20}` }));
    }
    for (const id of st.crossed.lines) {
      const [x, y] = tagPos(lineById.get(id));
      pencilG.append(el('path', { class: 'pen-cross', d: `M${x - 26} ${y - 26}L${x + 26} ${y + 26}M${x + 26} ${y - 26}L${x - 26} ${y + 26}` }));
    }

    // Time stamps on every traced stop.
    timed.stops.forEach((s, i) => {
      const p = places.get(s.place);
      const waited = timed.legs[i]?.wait;
      const g = el('g', { class: 'stamp-time', transform: `translate(${p.x + 18} ${p.y - 6}) rotate(-4)` });
      const label = fmt(s.arrive) + (waited ? ` · ${waited}′ wait` : '');
      g.innerHTML = `<text>${label}</text>`;
      stampsG.append(g);
    });
  }

  // ---------- highlight ----------
  function highlight(refs) {
    // A clue that mentions no place or line (a clock, a journey count) leaves the map as it is.
    if (refs && !refs.places?.length && !refs.lines?.length) refs = null;
    svg.classList.toggle('focusing', !!refs);
    const ps = new Set(refs?.places ?? []);
    const ls = new Set(refs?.lines ?? []);
    for (const [id, g] of placeEls) g.classList.toggle('hl', ps.has(id));
    for (const g of linesG.children) g.classList.toggle('hl', ls.has(g.dataset.line));
    for (const g of tagsG.children) g.classList.toggle('hl', ls.has(g.dataset.line));
  }

  // ---------- true route & playback ----------
  // Clearing the effects layer also cancels any route playback in progress.
  let fxGen = 0;
  function clearFx() { fxGen++; fxG.innerHTML = ''; }

  function drawTrueRoute(legs) {
    clearFx();
    for (const leg of legs) {
      fxG.append(el('path', { d: roundedPath(legPoints(leg.line, leg.from)), class: 'true-leg' }));
    }
  }

  function playRoute(legs, onTick) {
    clearFx();
    const gen = fxGen;
    const token = el('g', { class: 'killer' });
    token.innerHTML = `<circle r="22" class="killer-halo"/><circle r="16" fill="#1f2547"/>
      <path d="M-8 9q0-9 8-9t8 9z" fill="#d7263d"/><circle cy="-5" r="5" fill="#fbf6ea"/><path d="M-9 -8h18l-3-6h-12z" fill="#1f2547" stroke="#fbf6ea" stroke-width="1.4"/>`;
    const trail = [];
    for (const leg of legs) {
      const path = el('path', { d: roundedPath(legPoints(leg.line, leg.from)), class: 'true-leg' });
      const len = polyLength(legPoints(leg.line, leg.from)) + 40;
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len}`;
      fxG.append(path);
      trail.push({ path, len });
    }
    fxG.append(token);
    const start = places.get(legs[0].from);
    token.setAttribute('transform', `translate(${start.x} ${start.y})`);

    if (reduced) {
      trail.forEach((t) => (t.path.style.strokeDashoffset = '0'));
      const last = legs[legs.length - 1];
      const p = places.get(last.to);
      token.setAttribute('transform', `translate(${p.x} ${p.y})`);
      onTick?.(last.arrive, legs.length - 1, true);
      return Promise.resolve(true);
    }

    const PER_MIN = 150;
    const timeline = [];
    let t = 0;
    legs.forEach((leg, i) => {
      if (leg.wait) { timeline.push({ kind: 'wait', i, t0: t, t1: t + Math.max(450, leg.wait * 70), leg }); t += Math.max(450, leg.wait * 70); }
      const dur = Math.max(650, (leg.arrive - leg.depart) * PER_MIN);
      timeline.push({ kind: 'move', i, t0: t, t1: t + dur, leg });
      t += dur;
    });
    const total = t;
    return new Promise((resolve) => {
      const t0 = performance.now();
      const frame = (now) => {
        if (gen !== fxGen) return resolve(false); // cancelled
        const el2 = now - t0;
        const seg = timeline.find((s) => el2 < s.t1) ?? timeline[timeline.length - 1];
        const k = Math.min(1, Math.max(0, (el2 - seg.t0) / (seg.t1 - seg.t0)));
        const { leg, i } = seg;
        if (seg.kind === 'wait') {
          const p = places.get(leg.from);
          token.setAttribute('transform', `translate(${p.x} ${p.y}) scale(${1 + Math.sin(el2 / 90) * 0.06})`);
          onTick?.(Math.round(leg.depart - leg.wait + leg.wait * k), i, false);
        } else {
          const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const [x, y] = pointAt(legPoints(leg.line, leg.from), e);
          token.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
          trail.forEach((tr, j) => { tr.path.style.strokeDashoffset = j < i ? '0' : j === i ? `${tr.len * (1 - e)}` : `${tr.len}`; });
          onTick?.(Math.round(leg.depart + (leg.arrive - leg.depart) * e), i, false);
        }
        if (el2 < total) requestAnimationFrame(frame);
        else {
          trail.forEach((tr) => (tr.path.style.strokeDashoffset = '0'));
          onTick?.(legs[legs.length - 1].arrive, legs.length - 1, true);
          resolve(true);
        }
      };
      requestAnimationFrame(frame);
    });
  }

  // ---------- ambient ----------
  let raf = 0;
  const placeMovers = (now) => {
    for (const m of movers) {
      const u = (now / m.period + m.phase) % 1;
      const k = u < 0.5 ? u * 2 : 2 - u * 2; // there and back
      const e = k * k * (3 - 2 * k);
      const [x, y] = pointAt(m.pts, 0.04 + e * 0.92);
      m.g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    }
  };
  const tick = (now) => { placeMovers(now); raf = requestAnimationFrame(tick); };
  const startAmbient = () => {
    cancelAnimationFrame(raf);
    if (reduced || document.hidden) placeMovers(4000);
    else raf = requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', startAmbient);
  startAmbient();

  return {
    setCase(kase) { renderPlaces(kase); clearFx(); },
    renderPencil,
    highlight,
    fit,
    zoomBy: (f) => { const { w, h } = screen(); zoomAt(f, (safe?.x ?? 0) + (safe?.w ?? w) / 2, (safe?.y ?? 0) + (safe?.h ?? h) / 2); },
    onResize,
    setRaidMode: (on) => svg.classList.toggle('raiding', on),
    drawTrueRoute,
    playRoute,
    clearFx,
    lineInfo: (id) => lineById.get(id),
  };
}
