// The meadow: an SVG scene whose plants bloom with the pollen data, plus a canvas of drifting pollen motes.
import { PLANTS, PLANT_BY_ID } from './api.js';

const NS = 'http://www.w3.org/2000/svg';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f1 = (n) => Math.round(n * 10) / 10;

// Where each plant's label sits (scene units).
const ANCHORS = {
  birch: [440, 400], alder: [1085, 380], grass: [245, 745], mugwort: [705, 660], ragweed: [930, 690], olive: [1235, 470],
};

// ---------- drawing helpers (return SVG markup, bloom elements collected in `bl`) ----------

function birch(bx, by, H, seed, bl) {
  const r = rng(seed);
  let s = `<path class="trunk-birch" d="M${bx - 9},${by} C${bx - 7},${by - H * 0.5} ${bx - 4},${by - H * 0.8} ${bx - 1.5},${by - H} L${bx + 1.5},${by - H} C${bx + 4},${by - H * 0.8} ${bx + 7},${by - H * 0.5} ${bx + 9},${by} Z"/>`;
  for (let i = 0; i < 14; i++) {
    const y = by - 12 - r() * H * 0.85, w = 4 + r() * 7, x = bx - 6 + r() * 7;
    s += `<rect class="lenticel" x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(1.6 + r() * 1.6)}" rx="1"/>`;
  }
  let canopy = '', branches = '', cats = '';
  for (let k = 0; k < 11; k++) {
    const t = k / 10, sy = by - H * (0.32 + 0.62 * t), side = k % 2 ? 1 : -1;
    const reach = (1 - t * 0.7) * H * (0.22 + r() * 0.08) * side;
    const ex = bx + reach, ey = sy + 18 + r() * 26;
    branches += `<path d="M${bx},${f1(sy)} Q${f1(bx + reach * 0.5)},${f1(sy - 22)} ${f1(ex)},${f1(ey)}"/>`;
    for (let j = 0; j < 7; j++) {
      const u = 0.3 + j / 9, lx = bx + reach * u + (r() - 0.5) * 18, ly = sy - 14 * Math.sin(u * 3) + (ey - sy) * u * u + (r() - 0.5) * 16;
      canopy += `<ellipse cx="${f1(lx)}" cy="${f1(ly)}" rx="${f1(7 + r() * 7)}" ry="${f1(5 + r() * 5)}" transform="rotate(${Math.round(r() * 60 - 30)} ${f1(lx)} ${f1(ly)})"/>`;
    }
    for (let j = 0; j < 4; j++) {
      const u = 0.45 + j * 0.17 + r() * 0.05;
      const cx = bx + reach * u, cy = sy - 12 * Math.sin(u * 3) + (ey - sy) * u * u + 2;
      const len = 13 + r() * 9, rot = (r() - 0.5) * 24;
      cats += `<g class="bl" data-i="${bl.length}" style="--d:${bl.length % 17}"><path class="catkin" d="M${f1(cx - 2.2)},${f1(cy)} q2.2,${f1(len)} 4.4,0 z" transform="rotate(${f1(rot)} ${f1(cx)} ${f1(cy)})"/></g>`;
      bl.push([cx, cy + len * 0.6]);
    }
  }
  return `<g class="birch-tree">${s}<g class="branch">${branches}</g><g class="canopy canopy-birch">${canopy}</g>${cats}</g>`;
}

function alder(bx, by, H, seed, bl) {
  const r = rng(seed);
  let s = `<path class="trunk-alder" d="M${bx - 11},${by} C${bx - 8},${by - H * 0.4} ${bx - 5},${by - H * 0.6} ${bx - 3},${by - H * 0.72} L${bx + 3},${by - H * 0.72} C${bx + 5},${by - H * 0.6} ${bx + 8},${by - H * 0.4} ${bx + 11},${by} Z"/>`;
  s += `<path class="branch-alder" d="M${bx},${by - H * 0.45} q-40,-30 -70,-40 M${bx},${by - H * 0.55} q45,-25 72,-30 M${bx},${by - H * 0.68} q-20,-40 -30,-70"/>`;
  let canopy = '', cats = '', cones = '';
  const cy0 = by - H * 0.72, rx = H * 0.36, ry = H * 0.3;
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = bx + Math.cos(a) * rx * d, y = cy0 + Math.sin(a) * ry * d;
    canopy += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(12 + r() * 12)}"/>`;
  }
  for (let i = 0; i < 34; i++) {
    const a = Math.PI * (0.05 + 0.9 * r()), d = 0.55 + r() * 0.5;
    const x = bx + Math.cos(a) * rx * d * (r() < 0.5 ? -1 : 1), y = cy0 + Math.sin(a) * ry * d * 0.9 - 6;
    const len = 12 + r() * 8;
    cats += `<g class="bl" data-i="${bl.length}" style="--d:${bl.length % 17}"><path class="catkin-alder" d="M${f1(x - 2.4)},${f1(y)} q2.4,${f1(len)} 4.8,0 z" transform="rotate(${f1((r() - 0.5) * 30)} ${f1(x)} ${f1(y)})"/></g>`;
    bl.push([x, y + len * 0.6]);
  }
  for (let i = 0; i < 12; i++) {
    const a = r() * Math.PI * 2, d = 0.4 + r() * 0.6;
    cones += `<ellipse cx="${f1(bx + Math.cos(a) * rx * d)}" cy="${f1(cy0 + Math.sin(a) * ry * d)}" rx="3.2" ry="4.6"/>`;
  }
  return `<g class="alder-tree">${s}<g class="canopy canopy-alder">${canopy}</g><g class="cones">${cones}</g>${cats}</g>`;
}

function olive(bx, by, k, seed, bl) {
  const r = rng(seed);
  const T = (x, y) => `${f1(bx + x * k)},${f1(by + y * k)}`;
  let s = `<path class="trunk-olive" d="M${T(-16, 0)} C${T(-10, -30)} ${T(-24, -55)} ${T(-8, -80)} L${T(4, -84)} C${T(-4, -60)} ${T(14, -40)} ${T(4, -20)} C${T(8, -10)} ${T(12, -4)} ${T(18, 0)} Z"/>`;
  s += `<path class="trunk-olive" d="M${T(0, -40)} C${T(20, -60)} ${T(30, -70)} ${T(40, -95)} L${T(46, -92)} C${T(36, -66)} ${T(22, -50)} ${T(6, -30)} Z"/>`;
  let canopy = '', fl = '';
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = 10 + Math.cos(a) * 78 * d, y = -118 + Math.sin(a) * 42 * d;
    canopy += `<ellipse cx="${T(x, y).split(',')[0]}" cy="${T(x, y).split(',')[1]}" rx="${f1((9 + r() * 8) * k)}" ry="${f1((5 + r() * 4) * k)}" class="${r() < 0.4 ? 'hi' : ''}"/>`;
  }
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2, d = 0.3 + r() * 0.7;
    const x = bx + (10 + Math.cos(a) * 74 * d) * k, y = by + (-118 + Math.sin(a) * 40 * d) * k;
    fl += `<g class="bl" data-i="${bl.length}" style="--d:${bl.length % 17}"><circle class="olive-flower" cx="${f1(x)}" cy="${f1(y)}" r="${f1(2.6 * k + 0.6)}"/></g>`;
    bl.push([x, y]);
  }
  return `<g class="olive-tree">${s}<g class="canopy canopy-olive">${canopy}</g>${fl}</g>`;
}

function grassTuft(x, y, k, r, bl, heads) {
  let blades = '';
  const n = 7 + Math.floor(r() * 5);
  for (let i = 0; i < n; i++) {
    const off = (r() - 0.5) * 22 * k, h = (26 + r() * 34) * k, lean = (r() - 0.5) * 34 * k;
    blades += `<path d="M${f1(x + off)},${f1(y)} Q${f1(x + off + lean * 0.2)},${f1(y - h * 0.6)} ${f1(x + off + lean)},${f1(y - h)}"/>`;
  }
  let hs = '';
  for (let i = 0; i < heads; i++) {
    const off = (r() - 0.5) * 16 * k, h = (62 + r() * 38) * k, lean = (r() - 0.5) * 30 * k;
    const tx = x + off + lean, ty = y - h;
    let pan = `<path class="stem" d="M${f1(x + off)},${f1(y)} Q${f1(x + off + lean * 0.3)},${f1(y - h * 0.6)} ${f1(tx)},${f1(ty)}"/>`;
    for (let j = 0; j < 5; j++) {
      const py = ty + j * 5 * k, px = tx + lean * 0.02 * j, w = (3.5 - j * 0.3) * k;
      pan += `<ellipse class="spikelet" cx="${f1(px - w)}" cy="${f1(py + 2)}" rx="${f1(w)}" ry="${f1(2 * k)}" transform="rotate(-35 ${f1(px - w)} ${f1(py + 2)})"/><ellipse class="spikelet" cx="${f1(px + w)}" cy="${f1(py + 2)}" rx="${f1(w)}" ry="${f1(2 * k)}" transform="rotate(35 ${f1(px + w)} ${f1(py + 2)})"/>`;
    }
    hs += `<g class="bl" data-i="${bl.length}" style="--d:${bl.length % 17}">${pan}</g>`;
    bl.push([tx, ty + 8 * k]);
  }
  return `<g class="sway tuft" style="--delay:${f1(-r() * 6)}s">${hs}<g class="blades">${blades}</g></g>`;
}

function mugwort(x, y, h, r, bl) {
  const lean = (r() - 0.5) * 20;
  let s = `<path class="stem-mug" d="M${x},${y} Q${f1(x + lean * 0.3)},${f1(y - h * 0.5)} ${f1(x + lean)},${f1(y - h)}"/>`;
  let leaves = '', fl = '';
  for (let i = 0; i < 7; i++) {
    const t = 0.15 + i * 0.1, px = x + lean * t * t, py = y - h * t, side = i % 2 ? 1 : -1, L = (26 - i * 2.5);
    leaves += `<path d="M${f1(px)},${f1(py)} c${side * L * 0.4},-8 ${side * L * 0.8},-6 ${side * L},-2 c${-side * 6},2 ${-side * 4},5 ${-side * 10},4 c${side * 2},4 ${-side * 4},6 ${-side * (L - 14)},0 z"/>`;
  }
  for (let i = 0; i < 12; i++) {
    const t = 0.55 + i * 0.04, px = x + lean * t * t, py = y - h * t, side = i % 2 ? 1 : -1;
    const ex = px + side * (6 + (1 - t) * 18), ey = py - 4;
    s += `<path class="stem-mug thin" d="M${f1(px)},${f1(py)} L${f1(ex)},${f1(ey)}"/>`;
    fl += `<g class="bl" data-i="${bl.length}" style="--d:${bl.length % 17}"><circle class="mug-head" cx="${f1(ex)}" cy="${f1(ey)}" r="2.4"/><circle class="mug-head" cx="${f1((px + ex) / 2)}" cy="${f1((py + ey) / 2 + 1)}" r="2"/></g>`;
    bl.push([ex, ey]);
  }
  return `<g class="sway mug" style="--delay:${f1(-r() * 6)}s">${s}<g class="leaf-mug">${leaves}</g>${fl}</g>`;
}

function ragweed(x, y, h, r, bl) {
  const lean = (r() - 0.5) * 16;
  let s = `<path class="stem-rag" d="M${x},${y} Q${f1(x + lean * 0.4)},${f1(y - h * 0.5)} ${f1(x + lean)},${f1(y - h)}"/>`;
  let leaves = '', fl = '';
  for (let i = 0; i < 5; i++) {
    const t = 0.12 + i * 0.13, px = x + lean * t, py = y - h * t, side = i % 2 ? 1 : -1, L = 30 - i * 3;
    // deeply lobed, fern-like leaf
    let d = `M${f1(px)},${f1(py)}`;
    for (let j = 1; j <= 4; j++) d += ` l${f1(side * L / 4)},${j % 2 ? -7 : 5}`;
    d += ` l${f1(-side * L / 3)},6 l${f1(-side * L / 3)},-4 z`;
    leaves += `<path d="${d}"/>`;
  }
  for (let b = 0; b < 3; b++) {
    const t = 0.7 + b * 0.15, px = x + lean * t, py = y - h * t, side = b === 2 ? 0 : (b ? 1 : -1);
    const ex = px + side * 14, ey = py - 26;
    s += `<path class="stem-rag thin" d="M${f1(px)},${f1(py)} Q${f1(ex)},${f1(py - 8)} ${f1(ex)},${f1(ey)}"/>`;
    for (let j = 0; j < 4; j++) {
      const hy = ey + j * 6;
      fl += `<g class="bl" data-i="${bl.length}" style="--d:${bl.length % 17}"><ellipse class="rag-head" cx="${f1(ex)}" cy="${f1(hy)}" rx="3.4" ry="2.2"/></g>`;
      bl.push([ex, hy]);
    }
  }
  return `<g class="sway rag" style="--delay:${f1(-r() * 6)}s">${s}<g class="leaf-rag">${leaves}</g>${fl}</g>`;
}

function cloud(x, y, k, i) {
  return `<g class="cloud" style="--cd:${70 + i * 23}s;--cdelay:${-i * 31}s"><g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="0" rx="70" ry="22"/><circle cx="-30" cy="-12" r="26"/><circle cx="8" cy="-24" r="32"/><circle cx="42" cy="-8" r="22"/></g></g>`;
}

// ---------- the scene ----------

export function createGarden(root, { onPick }) {
  const svg = document.createElementNS(NS, 'svg');
  svg.id = 'scene';
  svg.setAttribute('aria-hidden', 'true');
  const bloom = Object.fromEntries(PLANTS.map((p) => [p.id, []]));
  const rr = rng(7);

  const stars = Array.from({ length: 70 }, () => `<circle cx="${Math.round(rr() * 3200 - 800)}" cy="${Math.round(rr() * 1400 - 900)}" r="${f1(0.6 + rr() * 1.4)}" style="--tw:${f1(2 + rr() * 4)}s"/>`).join('');

  // decorative wildflowers (seasonal, not pollen data)
  let flowers = '';
  const fr = rng(55);
  for (let i = 0; i < 90; i++) {
    const x = -700 + fr() * 3000, y = 752 + fr() * 120, k = 0.6 + (y - 752) / 120 * 0.8;
    const c = ['#fffaf0', '#f5d34f', '#e9a6c1', '#b9b2e8'][Math.floor(fr() * 4)];
    flowers += `<g transform="translate(${f1(x)} ${f1(y)}) scale(${f1(k)})"><circle r="3.4" cx="-3" fill="${c}"/><circle r="3.4" cx="3" fill="${c}"/><circle r="3.4" cy="-3" fill="${c}"/><circle r="3.4" cy="3" fill="${c}"/><circle r="2.2" fill="#e0a33a"/></g>`;
  }
  let grass = '';
  const gr = rng(21);
  // back row of tufts on the meadow
  for (let x = -700; x < 2300; x += 70 + gr() * 50) grass += grassTuft(x, 772 + gr() * 18, 0.8, gr, bloom.grass, gr() < 0.5 ? 1 : 2);
  let mug = '', rag = '';
  const mr = rng(33);
  for (const [x, hh] of [[640, 128], [668, 150], [700, 118], [728, 142], [760, 110], [1420, 120], [1450, 138]]) mug += mugwort(x, 800 + mr() * 8, hh, mr, bloom.mugwort);
  for (const [x, hh] of [[890, 104], [918, 124], [948, 98], [975, 116], [150, 100], [178, 118]]) rag += ragweed(x, 808 + mr() * 8, hh, mr, bloom.ragweed);
  let front = '';
  // front row: bigger tufts
  for (let x = -760; x < 2400; x += 60 + gr() * 60) front += grassTuft(x, 872 + gr() * 22, 1.25, gr, bloom.grass, gr() < 0.6 ? 2 : 1);

  svg.innerHTML = `
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop id="skyTop" offset="0" stop-color="#8ec3df"/><stop id="skyBot" offset="1" stop-color="#e8f0dc"/>
    </linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#fff6d6" stop-opacity=".9"/><stop offset="1" stop-color="#fff6d6" stop-opacity="0"/></radialGradient>
    <linearGradient id="meadowGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--meadow)"/><stop offset=".5" stop-color="var(--meadow-deep)"/></linearGradient>
    <linearGradient id="hazeGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4d774" stop-opacity="0"/><stop offset=".6" stop-color="#f4d774" stop-opacity=".8"/><stop offset="1" stop-color="#f4d774" stop-opacity="0"/></linearGradient>
    <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .25  0 0 0 0 .1  0 0 0 .07 0"/></filter>
  </defs>
  <rect x="-3000" y="-4000" width="7600" height="5000" fill="url(#sky)"/>
  <g id="sunG"><circle r="120" fill="url(#glow)"/><circle id="sunDisc" r="34" fill="#fff4cf"/></g>
  <g id="clouds">${cloud(200, 300, 1, 0)}${cloud(900, 240, 0.8, 1)}${cloud(1400, 330, 1.1, 2)}${cloud(-200, -150, 1.3, 3)}${cloud(700, -420, 1, 4)}${cloud(1200, 20, 0.9, 5)}</g>
  <rect id="haze" x="-3000" y="380" width="7600" height="260" fill="url(#hazeGrad)" opacity="0"/>
  <path class="hill-far" d="M-2000,600 C-900,560 -500,520 150,548 S700,592 1000,548 S1500,500 1800,538 S2600,590 3600,560 V3000 H-2000Z"/>
  <g class="poplars">
    <path d="M60,552 q10,-70 14,-96 q6,26 14,96z"/><path d="M92,549 q8,-52 11,-72 q5,20 11,72z"/><path d="M1540,524 q10,-70 14,-96 q6,26 14,96z"/><path d="M1572,527 q8,-50 11,-66 q5,20 11,66z"/>
  </g>
  <g data-plant="olive" class="plant">${olive(1235, 552, 0.62, 5, bloom.olive)}</g>
  <path class="hill-mid" d="M-2000,690 C-800,640 -100,628 400,662 S900,702 1300,662 S2000,636 3600,672 V3000 H-2000Z"/>
  <g data-plant="birch" class="plant">${birch(330, 668, 250, 12, bloom.birch)}${birch(560, 674, 300, 13, bloom.birch)}${birch(440, 672, 382, 11, bloom.birch)}</g>
  <g data-plant="alder" class="plant">${alder(1085, 672, 330, 9, bloom.alder)}</g>
  <path class="meadow" d="M-2000,770 C-700,745 200,728 700,756 S1400,784 3600,745 V3000 H-2000Z" fill="url(#meadowGrad)"/>
  <g class="wildflowers">${flowers}</g>
  <g data-plant="grass" class="plant">${grass}</g>
  <g data-plant="mugwort" class="plant">${mug}</g>
  <g data-plant="ragweed" class="plant">${rag}</g>
  <g data-plant="grass" class="plant front">${front}</g>
  <rect id="nightVeil" x="-3000" y="-4000" width="7600" height="8000" fill="#141a3c" opacity="0" pointer-events="none"/>
  <rect id="warmVeil" x="-3000" y="-4000" width="7600" height="8000" fill="#ff9a5a" opacity="0" pointer-events="none"/>
  <g id="stars" opacity="0">${stars}</g>
  <g id="moonG" opacity="0"><circle r="90" fill="url(#glow)" opacity=".35"/><circle r="24" fill="#f3f0dc"/><circle cx="9" cy="-6" r="20" fill="#20284c" opacity=".9" id="moonShade"/></g>
  <rect x="-3000" y="-4000" width="7600" height="8000" filter="url(#grain)" pointer-events="none" opacity=".9"/>
  `;
  root.appendChild(svg);

  const canvas = document.createElement('canvas');
  canvas.id = 'motes';
  root.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // Bloom elements per plant, revealed in a shuffled order so blooms spread across the plant.
  const blEls = {};
  for (const p of PLANTS) {
    const els = [...svg.querySelectorAll(`[data-plant="${p.id}"] .bl`)];
    const r = rng(p.id.length * 97);
    for (let i = els.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [els[i], els[j]] = [els[j], els[i]]; }
    blEls[p.id] = els.map((el) => ({ el, pt: bloom[p.id][+el.dataset.i] }));
  }

  svg.addEventListener('click', (e) => {
    const g = e.target.closest('[data-plant]');
    if (g) onPick?.(g.dataset.plant);
  });

  const state = { bloom: {}, wind: { speed: 8, dir: 250 }, vb: { x: 0, y: 0, s: 1 }, emit: {} };
  for (const p of PLANTS) state.bloom[p.id] = 0;

  function layout(dockPx, topPx) {
    const vw = innerWidth, vh = innerHeight;
    const narrow = vw < 700;
    const minW = narrow ? 820 : 1150;
    // how much of the dock the scene's ground line may hide behind (cards float over the front grass on desktop)
    const ground = vh - dockPx * (narrow ? 0.8 : 0.55);
    const avail = Math.max(200, ground - topPx);
    const s = Math.max(minW / vw, 700 / avail);
    const W = vw * s, H = vh * s;
    const x0 = 800 - W / 2, y0 = 900 - ground * s;
    svg.setAttribute('viewBox', `${f1(x0)} ${f1(y0)} ${f1(W)} ${f1(H)}`);
    state.vb = { x: x0, y: y0, s, W, H };
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = vw * dpr; canvas.height = vh * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    setSkyGeometry();
  }
  const toScreen = (x, y) => [(x - state.vb.x) / state.vb.s, (y - state.vb.y) / state.vb.s];

  function setBloom(values01) {
    for (const p of PLANTS) {
      const b = Math.max(0, Math.min(1, values01[p.id] || 0));
      state.bloom[p.id] = b;
      const list = blEls[p.id];
      let n = Math.round(list.length * b);
      if (b > 0.02 && n < 2) n = 2;
      list.forEach((o, i) => o.el.classList.toggle('on', i < n));
      state.emit[p.id] = list.slice(0, n).map((o) => o.pt);
      svg.querySelector(`[data-plant="${p.id}"]`).dataset.bloom = b > 0.66 ? 'high' : b > 0.3 ? 'mid' : b > 0.02 ? 'low' : 'none';
    }
  }

  function setFocus(id) {
    svg.dataset.focus = id || '';
  }

  // ----- sky -----
  let sky = { h: 12, sunrise: 6.5, sunset: 19.5 };
  const lerp = (a, b, t) => a + (b - a) * t;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; };
  const mixRGB = (a, b, t) => { const A = a.match(/\d+/g).map(Number), B = hex(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; };
  const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

  function setSky(h, sunrise = 6.5, sunset = 19.5) {
    sky = { h, sunrise, sunset };
    const day = smooth(sunrise - 0.8, sunrise + 1.2, h) * (1 - smooth(sunset - 1.2, sunset + 0.8, h));
    const gold = Math.max(Math.exp(-(((h - sunrise - 0.2) / 0.9) ** 2)), Math.exp(-(((h - sunset + 0.2) / 0.9) ** 2)));
    const top = mixRGB(mix('#1c2546', '#86bddb', day), '#8a86c0', gold * 0.35);
    const bot = mixRGB(mix('#3b4675', '#eaf1dc', day), '#f7b889', gold * 0.6);
    svg.getElementById('skyTop').setAttribute('stop-color', top);
    svg.getElementById('skyBot').setAttribute('stop-color', bot);
    svg.getElementById('nightVeil').setAttribute('opacity', f1((1 - day) * 0.55 * 100) / 100);
    svg.getElementById('warmVeil').setAttribute('opacity', f1(gold * 0.12 * 100) / 100);
    svg.getElementById('stars').setAttribute('opacity', f1((1 - day) * 100) / 100);
    state.day = day;
    setSkyGeometry();
    return day;
  }

  function setSkyGeometry() {
    const { h, sunrise, sunset } = sky;
    const { x, y, W } = state.vb;
    if (W == null) return;
    const horizon = 560, top = Math.max(y + 90, 120);
    const arc = (f) => [x + W * (0.14 + 0.72 * f), horizon - Math.sin(Math.PI * f) * (horizon - top)];
    const f = (h - sunrise) / (sunset - sunrise);
    const sun = svg.getElementById('sunG');
    if (f > -0.08 && f < 1.08) {
      const [sx, sy] = arc(Math.max(0, Math.min(1, f)));
      sun.setAttribute('transform', `translate(${f1(sx)} ${f1(sy + (f < 0 ? -f * 400 : f > 1 ? (f - 1) * 400 : 0))})`);
      sun.setAttribute('opacity', '1');
    } else sun.setAttribute('opacity', '0');
    const nightLen = 24 - (sunset - sunrise);
    const g = ((h - sunset + 24) % 24) / nightLen;
    const moon = svg.getElementById('moonG');
    if (g >= 0 && g <= 1) {
      const [mx, my] = arc(g);
      moon.setAttribute('transform', `translate(${f1(mx)} ${f1(my)})`);
      moon.setAttribute('opacity', f1(Math.min(1, Math.sin(Math.PI * g) * 3)));
    } else moon.setAttribute('opacity', '0');
  }

  function setSeason(month) {
    // month 1–12 → foliage colors
    const M = {
      1: ['#8a7d6a', 0.08, '#9aa06a'], 2: ['#8a7d6a', 0.1, '#9aa46a'], 3: ['#c9d98a', 0.35, '#9fbb5c'], 4: ['#b5d36f', 0.75, '#94bf55'],
      5: ['#8fbf55', 0.95, '#86b54a'], 6: ['#7cae48', 1, '#88ae4a'], 7: ['#76a445', 1, '#a2ab52'], 8: ['#7f9f46', 1, '#b0aa5a'],
      9: ['#b7b04a', 0.9, '#a6a656'], 10: ['#d7a040', 0.7, '#9f9a58'], 11: ['#b07c45', 0.3, '#948f5c'], 12: ['#8a7d6a', 0.08, '#949a66'],
    }[month];
    svg.style.setProperty('--leaf', M[0]);
    svg.style.setProperty('--leaf-op', M[1]);
    svg.style.setProperty('--blade', M[2]);
    svg.style.setProperty('--flower-op', [0, 0, 0, 0.35, 0.9, 1, 1, 0.8, 0.45, 0.2, 0, 0, 0][month]);
  }

  function setWind(speed, dir) {
    state.wind = { speed: speed ?? 8, dir: dir ?? 250 };
    svg.style.setProperty('--sway', f1(1.2 + Math.min(40, state.wind.speed) / 7));
  }

  function setHaze(risk) {
    svg.getElementById('haze').setAttribute('opacity', f1(Math.max(0, risk - 30) / 70 * 0.35 * 100) / 100);
  }

  function anchor(id) { return toScreen(...ANCHORS[id]); }

  // ----- pollen motes -----
  const motes = [];
  let last = performance.now(), raf = 0;
  const acc = {};
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (document.hidden) return;
    const vw = innerWidth, vh = innerHeight;
    ctx.clearRect(0, 0, vw, vh);
    if (reduceMotion.matches) return;
    // Wind "from" direction → screen drift: easterly winds push motes left.
    const wx = -Math.sin(state.wind.dir * Math.PI / 180) * (6 + state.wind.speed * 2.2);
    const night = 1 - (state.day ?? 1);
    for (const p of PLANTS) {
      const pts = state.emit[p.id];
      if (!pts || !pts.length) continue;
      const rate = 3 + 55 * state.bloom[p.id] ** 1.4;
      acc[p.id] = (acc[p.id] || 0) + rate * dt;
      while (acc[p.id] >= 1 && motes.length < 700) {
        acc[p.id] -= 1;
        const [sx, sy] = toScreen(...pts[Math.floor(Math.random() * pts.length)]);
        motes.push({ x: sx, y: sy, vx: wx * (0.5 + Math.random()), vy: -4 - Math.random() * 10, t: 0, life: 4 + Math.random() * 5, r: 0.9 + Math.random() * 1.8, c: p.color, ph: Math.random() * 6.28 });
      }
      if (acc[p.id] > 1) acc[p.id] = 0;
    }
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.t += dt;
      if (m.t > m.life || m.x < -20 || m.x > vw + 20 || m.y < -20) { motes.splice(i, 1); continue; }
      m.x += (m.vx + Math.sin(m.t * 1.7 + m.ph) * 8) * dt;
      m.y += (m.vy + Math.cos(m.t * 1.3 + m.ph) * 6) * dt;
      const a = Math.min(1, m.t * 2, (m.life - m.t) * 0.8) * (0.85 - night * 0.35);
      ctx.globalAlpha = a;
      ctx.fillStyle = m.c;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
      if (m.r > 2) { ctx.globalAlpha = a * 0.25; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 2.6, 0, 6.283); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  raf = requestAnimationFrame(tick);

  return { layout, setBloom, setFocus, setSky, setSeason, setWind, setHaze, anchor, svg, pause: (p) => { svg.classList.toggle('paused', p); } };
}

// Small card icons per plant.
export const ICONS = {
  birch: `<svg viewBox="0 0 40 40"><path d="M19 38 L20 6 L21 38Z" fill="#f4f0e6" stroke="#b9ad97"/><path d="M20 12 q-8 2 -12 10 M20 18 q8 1 12 9 M20 24 q-7 1 -10 8" stroke="#6b5a4a" fill="none" stroke-width="1.2"/><path d="M8 22 q1 7 2 0z M11 28 q1 6 2 0z M32 27 q1 7 2 0z M28 22 q1 6 2 0z" fill="#e2b93b" stroke="#a88422" stroke-width=".6"/><rect x="18.6" y="26" width="3" height="1" fill="#333"/><rect x="19" y="16" width="2.4" height="1" fill="#333"/></svg>`,
  alder: `<svg viewBox="0 0 40 40"><rect x="18.5" y="22" width="3" height="16" rx="1" fill="#6b5446"/><circle cx="20" cy="16" r="12" fill="#5f8a44"/><circle cx="14" cy="14" r="6" fill="#6f9a50"/><path d="M11 20 q1.5 8 3 0z M18 23 q1.5 8 3 0z M26 20 q1.5 8 3 0z" fill="#c47a3c" stroke="#8a5a2c" stroke-width=".6"/><ellipse cx="24" cy="12" rx="1.8" ry="2.6" fill="#4a3a2e"/></svg>`,
  grass: `<svg viewBox="0 0 40 40"><g stroke="#88ae4a" stroke-width="2" fill="none" stroke-linecap="round"><path d="M20 38 q-2 -12 -8 -18"/><path d="M20 38 q1 -12 7 -16"/><path d="M20 38 q0 -10 -2 -14"/></g><path d="M22 38 q-1 -18 2 -30" stroke="#8a8a45" fill="none" stroke-width="1.2"/><g fill="#cdb54a"><ellipse cx="22" cy="10" rx="2.4" ry="1.4" transform="rotate(-35 22 10)"/><ellipse cx="26" cy="10" rx="2.4" ry="1.4" transform="rotate(35 26 10)"/><ellipse cx="22" cy="14" rx="2.2" ry="1.3" transform="rotate(-35 22 14)"/><ellipse cx="26.5" cy="14" rx="2.2" ry="1.3" transform="rotate(35 26.5 14)"/><ellipse cx="22.5" cy="18" rx="2" ry="1.2" transform="rotate(-35 22.5 18)"/><ellipse cx="26" cy="18" rx="2" ry="1.2" transform="rotate(35 26 18)"/></g></svg>`,
  mugwort: `<svg viewBox="0 0 40 40"><path d="M20 38 L21 6" stroke="#8c6a55" stroke-width="1.6"/><g fill="#aab6a2"><path d="M20 32 c-6 -3 -10 -2 -12 0 c4 1 8 2 12 0z"/><path d="M20.3 26 c6 -3 10 -2 12 0 c-4 1 -8 2 -12 0z"/><path d="M20.5 20 c-5 -3 -8 -2 -10 0 c3 1 7 2 10 0z"/></g><g fill="#c6a95a"><circle cx="21" cy="7" r="1.6"/><circle cx="24" cy="10" r="1.6"/><circle cx="18" cy="11" r="1.6"/><circle cx="24.5" cy="14" r="1.5"/><circle cx="17.5" cy="15" r="1.5"/></g></svg>`,
  ragweed: `<svg viewBox="0 0 40 40"><path d="M20 38 L20 10" stroke="#6f8f3a" stroke-width="1.6"/><g fill="#7aa04a"><path d="M20 32 l-4 -4 l-3 3 l-3 -4 l-3 3 l6 3z"/><path d="M20 25 l4 -4 l3 3 l3 -4 l3 3 l-6 3z"/></g><g fill="#b9c24a"><ellipse cx="20" cy="8" rx="2.6" ry="1.7"/><ellipse cx="20" cy="12" rx="2.6" ry="1.7"/><ellipse cx="20" cy="16" rx="2.6" ry="1.7"/><ellipse cx="14" cy="15" rx="2.2" ry="1.4"/><ellipse cx="26" cy="15" rx="2.2" ry="1.4"/></g></svg>`,
  olive: `<svg viewBox="0 0 40 40"><path d="M17 38 c2 -8 -3 -12 2 -18 l3 1 c-3 5 2 10 1 17z" fill="#7a6a58"/><ellipse cx="20" cy="15" rx="14" ry="8" fill="#9aa57a"/><ellipse cx="14" cy="13" rx="6" ry="3" fill="#b6bd98"/><ellipse cx="26" cy="17" rx="5" ry="2.6" fill="#b6bd98"/><g fill="#f4efcf"><circle cx="12" cy="17" r="1.5"/><circle cx="19" cy="11" r="1.5"/><circle cx="27" cy="12" r="1.5"/><circle cx="23" cy="19" r="1.5"/></g></svg>`,
};
export { PLANT_BY_ID };
