// Europe pollen map: Leaflet basemap + a smooth heat overlay interpolated from a fixed lat/lon lattice.
// Lattice points are fetched once per local day (all 24 h) and cached, so panning back and scrubbing hours is free.
import { PLANTS, PLANT_BY_ID, fetchGrid, plantScore, sneezeRisk, riskLabel, LEVELS, plantLevel } from './api.js';

const DOMAIN = { s: 30, n: 71.5, w: -25, e: 45 }; // CAMS European pollen domain (approx.)
const STEPS = [0.1, 0.15, 0.25, 0.4, 0.6, 1, 1.5, 2, 3, 4, 6];
const MAX_POINTS = 420, CHUNK = 220;

// 0–100 → RGBA along the meadow heat ramp.
const RAMP = [
  [0, [157, 197, 90, 0]], [8, [157, 197, 90, 110]], [30, [226, 200, 70, 165]], [55, [240, 150, 70, 190]], [78, [214, 76, 64, 205]], [100, [122, 44, 92, 215]],
];
export function rampColor(v) {
  for (let i = 1; i < RAMP.length; i++) {
    if (v <= RAMP[i][0]) {
      const [a, ca] = RAMP[i - 1], [b, cb] = RAMP[i], t = (v - a) / (b - a);
      return ca.map((c, k) => Math.round(c + (cb[k] - c) * t));
    }
  }
  return RAMP[RAMP.length - 1][1];
}

export function createMap(el, { onOpenGarden, onStatus }) {
  const map = L.map(el, {
    zoomControl: false, minZoom: 3, maxZoom: 11, attributionControl: true,
    maxBounds: [[DOMAIN.s - 14, DOMAIN.w - 30], [DOMAIN.n + 10, DOMAIN.e + 30]],
  }).setView([50, 12], 5);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  map.attributionControl.setPrefix(false);

  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
  L.tileLayer(ESRI + 'World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 16,
    attribution: 'Basemap © <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Pollen: <a href="https://open-meteo.com/">Open-Meteo</a> / CAMS',
  }).addTo(map);
  map.createPane('heat').style.zIndex = 350;
  map.createPane('labels').style.zIndex = 450;
  map.getPane('labels').style.pointerEvents = 'none';
  L.tileLayer(ESRI + 'World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, pane: 'labels' }).addTo(map);

  const pin = L.marker([50, 12], {
    icon: L.divIcon({ className: 'garden-pin', html: '<span></span>', iconSize: [26, 26], iconAnchor: [13, 13] }),
    keyboard: false, interactive: false,
  }).addTo(map);

  const cache = new Map(); // "lat,lon|dayStart" → { plantId: number[24] } | null
  let overlay = null, req = 0, timer = 0, retry = 0;
  const st = { plant: 'all', dayStart: null, hour: 0, lat: null };
  const key = (lat, lon) => `${lat.toFixed(2)},${lon.toFixed(2)}|${st.dayStart}`;

  function lattice() {
    const b = map.getBounds().pad(0.15);
    const w = Math.max(DOMAIN.w, b.getWest()), e = Math.min(DOMAIN.e, b.getEast());
    const s = Math.max(DOMAIN.s, b.getSouth()), n = Math.min(DOMAIN.n, b.getNorth());
    if (w >= e || s >= n) return null;
    const target = map.getSize().x < 700 ? 9 : 14;
    let si = STEPS.findIndex((x) => x >= (e - w) / target);
    if (si < 0) si = STEPS.length - 1;
    for (;;) {
      const step = STEPS[si], latStep = Math.round(step * 0.62 * 100) / 100;
      const lon0 = Math.floor(w / step) * step, lat0 = Math.floor(s / latStep) * latStep;
      const cols = Math.ceil((e - lon0) / step) + 1, rows = Math.ceil((n - lat0) / latStep) + 1;
      if (cols * rows <= MAX_POINTS || si === STEPS.length - 1) {
        const lats = Array.from({ length: rows }, (_, j) => lat0 + j * latStep);
        const lons = Array.from({ length: cols }, (_, i) => lon0 + i * step);
        return { step, latStep, lat0, lon0, cols, rows, lats, lons };
      }
      si++;
    }
  }

  async function refresh() {
    if (!st.dayStart) return;
    clearTimeout(retry);
    const my = ++req;
    const g = lattice();
    if (!g) { st.grid = null; overlay?.remove(); overlay = null; onStatus?.('ok'); return; }
    const missing = [];
    for (const lat of g.lats) for (const lon of g.lons) if (!cache.has(key(lat, lon))) missing.push({ lat, lon });
    if (missing.length) {
      onStatus?.('loading');
      try {
        for (let i = 0; i < missing.length; i += CHUNK) {
          const part = missing.slice(i, i + CHUNK);
          const vals = await fetchGrid(part, st.dayStart);
          part.forEach((p, k) => cache.set(key(p.lat, p.lon), PLANTS.some((pl) => vals[k][pl.id]?.some((x) => x != null)) ? vals[k] : null));
        }
      } catch (e) {
        if (my !== req) return;
        onStatus?.(e.status === 429 ? 'limited' : 'error');
        retry = setTimeout(refresh, e.status === 429 ? 60000 : 8000);
        return;
      }
    }
    if (my !== req) return;
    st.grid = g;
    draw();
    onStatus?.('ok');
  }

  function scoreAt(v) {
    if (!v) return NaN;
    const h = st.hour;
    if (st.plant === 'all') {
      const o = {};
      for (const p of PLANTS) o[p.id] = v[p.id]?.[h] ?? null;
      return PLANTS.some((p) => o[p.id] != null) ? sneezeRisk(o) : NaN;
    }
    const x = v[st.plant]?.[h];
    return x == null ? NaN : plantScore(PLANT_BY_ID[st.plant], x);
  }

  function draw() {
    const g = st.grid;
    if (!g) return;
    const S = g.lats.map((lat) => g.lons.map((lon) => scoreAt(cache.get(key(lat, lon)))));
    const latN = g.lats[g.rows - 1], lonE = g.lons[g.cols - 1];
    const z = map.getZoom();
    const pNW = map.project([latN, g.lon0], z), pSE = map.project([g.lat0, lonE], z);
    const W = Math.min(480, (g.cols - 1) * 10), H = Math.max(2, Math.min(480, Math.round(W * (pSE.y - pNW.y) / (pSE.x - pNW.x))));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const cx = c.getContext('2d');
    const img = cx.createImageData(W, H);
    for (let py = 0; py < H; py++) {
      // rows are evenly spaced in Web Mercator, so the stretched image lines up with the basemap
      const lat = map.unproject([pNW.x, pNW.y + (py + 0.5) / H * (pSE.y - pNW.y)], z).lat;
      const fj = (lat - g.lat0) / g.latStep, j0 = Math.max(0, Math.min(g.rows - 2, Math.floor(fj))), ty = fj - j0;
      for (let px = 0; px < W; px++) {
        const fi = (px + 0.5) / W * (g.cols - 1), i0 = Math.min(g.cols - 2, Math.floor(fi)), tx = fi - i0;
        let sum = 0, wsum = 0;
        const acc = (v, w) => { if (!Number.isNaN(v) && w > 0) { sum += v * w; wsum += w; } };
        acc(S[j0][i0], (1 - tx) * (1 - ty)); acc(S[j0][i0 + 1], tx * (1 - ty));
        acc(S[j0 + 1][i0], (1 - tx) * ty); acc(S[j0 + 1][i0 + 1], tx * ty);
        if (wsum < 0.05) continue;
        const col = rampColor(sum / wsum);
        const o = (py * W + px) * 4;
        img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2];
        img.data[o + 3] = col[3] * Math.min(1, wsum * 1.6);
      }
    }
    cx.putImageData(img, 0, 0);
    const bounds = [[g.lat0, g.lon0], [latN, lonE]];
    const url = c.toDataURL();
    if (overlay) overlay.setUrl(url).setBounds(L.latLngBounds(bounds));
    else overlay = L.imageOverlay(url, bounds, { pane: 'heat', opacity: 0.7, className: 'heat-img' }).addTo(map);
  }

  const schedule = (ms = 300) => { clearTimeout(timer); timer = setTimeout(refresh, ms); };
  map.on('moveend', () => schedule());

  map.on('click', async (e) => {
    const { lat, lng } = e.latlng;
    const popup = L.popup({ className: 'pollen-popup', maxWidth: 280 }).setLatLng(e.latlng).setContent('<div class="pp-loading">Sniffing the air…</div>').openOn(map);
    try {
      const [day] = await fetchGrid([{ lat, lon: lng }], st.dayStart);
      const v = {};
      for (const p of PLANTS) v[p.id] = day[p.id]?.[st.hour] ?? null;
      const covered = PLANTS.some((p) => v[p.id] != null);
      const risk = Math.round(sneezeRisk(v));
      const rows = PLANTS.map((p) => {
        const lvl = plantLevel(p, v[p.id]);
        return `<li><i style="background:${p.color}"></i>${p.name}<b>${fmt(v[p.id])}</b><em class="lvl l${lvl}">${v[p.id] == null ? '–' : LEVELS[lvl]}</em></li>`;
      }).join('');
      popup.setContent(`
        <div class="pp">
          <div class="pp-head"><span class="micro">Sneeze risk</span><strong>${covered ? risk : '–'}</strong><span>${covered ? riskLabel(risk) : 'Outside coverage'}</span></div>
          <ul>${rows}</ul>
          <div class="pp-unit">grains/m³ · ${lat.toFixed(2)}, ${lng.toFixed(2)}</div>
          <button class="pill primary" type="button" data-open>Open garden here</button>
        </div>`);
      popup.getElement()?.querySelector('[data-open]')?.addEventListener('click', () => { map.closePopup(); onOpenGarden(lat, lng); });
    } catch (err) {
      popup.setContent(`<div class="pp-loading">${err.status === 429 ? 'Open-Meteo asked us to slow down. Try again in a minute.' : 'Couldn’t fetch pollen here. Try again.'}</div>`);
    }
  });

  return {
    map,
    setTime(dayStart, hour) {
      const dayChanged = dayStart !== st.dayStart;
      st.dayStart = dayStart; st.hour = hour;
      if (dayChanged) schedule(50); else draw();
    },
    setPlant(id) { st.plant = id || 'all'; draw(); },
    setPin(lat, lon) { pin.setLatLng([lat, lon]); },
    focus(lat, lon) { map.setView([lat, lon], Math.max(map.getZoom(), 6), { animate: false }); },
    invalidate() { map.invalidateSize(); schedule(); },
  };
}

export const fmt = (v) => (v == null ? '–' : v >= 100 ? Math.round(v).toString() : v >= 10 ? v.toFixed(0) : v.toFixed(1));
