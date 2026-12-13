// Open-Meteo data access + pollen scoring.

const AQ = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const FC = 'https://api.open-meteo.com/v1/forecast';
const FC_HIST = 'https://historical-forecast-api.open-meteo.com/v1/forecast';

export const PLANTS = [
  { id: 'birch',   name: 'Birch',   key: 'birch_pollen',   color: '#e2b93b', t: [1, 10, 50, 500], season: 'Mar – May' },
  { id: 'alder',   name: 'Alder',   key: 'alder_pollen',   color: '#c47a3c', t: [1, 10, 50, 500], season: 'Jan – Apr' },
  { id: 'grass',   name: 'Grass',   key: 'grass_pollen',   color: '#cdb54a', t: [1, 5, 30, 100],  season: 'May – Aug' },
  { id: 'mugwort', name: 'Mugwort', key: 'mugwort_pollen', color: '#b8ad86', t: [1, 5, 15, 50],   season: 'Jul – Sep' },
  { id: 'ragweed', name: 'Ragweed', key: 'ragweed_pollen', color: '#a9b83c', t: [1, 5, 20, 50],   season: 'Aug – Oct' },
  { id: 'olive',   name: 'Olive',   key: 'olive_pollen',   color: '#e6dc9a', t: [1, 20, 50, 200], season: 'Apr – Jun' },
];
export const PLANT_BY_ID = Object.fromEntries(PLANTS.map((p) => [p.id, p]));
const KEYS = PLANTS.map((p) => p.key).join(',');

export const LEVELS = ['None', 'Low', 'Moderate', 'High', 'Very high'];

// Piecewise log-ish mapping of grains/m³ onto 0–100, anchored on each plant's thresholds.
export function plantScore(plant, v) {
  if (v == null || !(v > 0)) return 0;
  const [t1, t2, t3, t4] = plant.t;
  const pts = [[0, 0], [t1, 15], [t2, 40], [t3, 70], [t4, 95]];
  if (v >= t4) return Math.min(100, 95 + 5 * Math.log10(v / t4 + 1));
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if (v <= x1) {
      const f = i === 1 ? v / x1 : Math.log(v / x0) / Math.log(x1 / x0);
      return y0 + (y1 - y0) * f;
    }
  }
  return 100;
}

export function plantLevel(plant, v) {
  if (v == null || !(v >= plant.t[0])) return 0;
  let l = 1;
  while (l < 4 && v >= plant.t[l]) l++;
  return l;
}

// Overall sneeze risk: the worst plant, nudged up when several are elevated at once.
export function sneezeRisk(values) {
  const scores = PLANTS.map((p) => plantScore(p, values[p.id]));
  const max = Math.max(...scores);
  const extra = scores.filter((s) => s >= 40).length - 1;
  return Math.min(100, max + Math.max(0, extra) * 5);
}

export const RISK_LABELS = [
  [15, 'Calm'], [40, 'Mild'], [65, 'Sniffly'], [85, 'Achoo!'], [101, 'Hide indoors'],
];
export const riskLabel = (r) => RISK_LABELS.find(([lim]) => r < lim)[1];

const cache = new Map();
async function getJSON(url) {
  if (cache.has(url)) return cache.get(url);
  const p = fetch(url).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw Object.assign(new Error(j.reason || `HTTP ${r.status}`), { status: r.status });
    return j;
  });
  cache.set(url, p);
  p.catch(() => cache.delete(url));
  return p;
}

const r2 = (x) => Math.round(x * 100) / 100;

// Hourly pollen for one day at one place (local time of that place).
export async function fetchPoint(lat, lon, date) {
  const q = `latitude=${r2(lat)}&longitude=${r2(lon)}&timezone=auto&start_date=${date}&end_date=${date}`;
  const aq = await getJSON(`${AQ}?${q}&hourly=${KEYS}`);
  const hours = aq.hourly.time.length;
  const series = {};
  for (const p of PLANTS) series[p.id] = aq.hourly[p.key] || new Array(hours).fill(null);
  const covered = PLANTS.some((p) => series[p.id].some((v) => v != null));
  let wind = null;
  try {
    // The forecast endpoint only reaches ~3 months back; older days come from the historical-forecast archive.
    const old = Date.now() - Date.parse(date) > 80 * 864e5;
    const wq = `${q}&hourly=wind_speed_10m,wind_direction_10m,is_day`;
    const w = await getJSON(`${old ? FC_HIST : FC}?${wq}`);
    wind = { speed: w.hourly.wind_speed_10m, dir: w.hourly.wind_direction_10m, isDay: w.hourly.is_day };
  } catch { /* wind is decoration; keep going without it */ }
  return { series, wind, covered, offset: aq.utc_offset_seconds, tz: aq.timezone_abbreviation };
}

// 24 hourly values of all plants for a list of points ([{lat, lon}]), starting at a UTC ISO hour "YYYY-MM-DDTHH:00".
// Open-Meteo bills per location, not per hour, so a whole day costs the same as one hour.
export async function fetchGrid(points, utcStart) {
  const lats = points.map((p) => p.lat.toFixed(2)).join(',');
  const lons = points.map((p) => p.lon.toFixed(2)).join(',');
  const end = new Date(Date.parse(utcStart + ':00Z') + 23 * 3600e3).toISOString().slice(0, 13) + ':00';
  const j = await getJSON(`${AQ}?latitude=${lats}&longitude=${lons}&hourly=${KEYS}&timezone=GMT&start_hour=${utcStart}&end_hour=${end}`);
  const arr = Array.isArray(j) ? j : [j];
  return arr.map((d) => {
    const o = {};
    for (const p of PLANTS) o[p.id] = d.hourly?.[p.key] || null;
    return o;
  });
}

export async function reverseName(lat, lon) {
  try {
    const j = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${r2(lat)}&longitude=${r2(lon)}&localityLanguage=en`);
    const name = j.city || j.locality || j.principalSubdivision || j.countryName;
    return name ? `${name}${j.countryCode ? ', ' + j.countryCode : ''}` : null;
  } catch { return null; }
}

export async function searchPlaces(q) {
  const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`);
  return (j.results || []).map((r) => ({
    lat: r.latitude, lon: r.longitude,
    name: `${r.name}${r.country_code ? ', ' + r.country_code : ''}`,
    detail: [r.admin1, r.country].filter(Boolean).join(' · '),
  }));
}
