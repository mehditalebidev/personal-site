// Serves /api/* from code; all other paths are static files from ./public
// (see "run_worker_first" in wrangler.jsonc).
//
// A thin, caching proxy over MVG's (unofficial) API for any stop in the MVV area,
// plus Open-Meteo weather. Payloads are trimmed to what the board needs.

const MVG = 'https://www.mvg.de/api/bgw-pt/v3';
const UA = 'abfahrt-board/2.0';
const TYPES = ['SBAHN', 'UBAHN', 'TRAM', 'BUS', 'REGIONAL_BUS', 'BAHN', 'SCHIFF'];
const STOP_ID = /^de:\d{5}:\d{1,7}$/;
const MAX_STOPS = 12;

const json = (data, init = {}) =>
  new Response(JSON.stringify(data), {
    ...init,
    headers: { 'content-type': 'application/json; charset=utf-8', ...init.headers },
  });
const bad = (error) => json({ error }, { status: 400 });

// Per-isolate cache. On workers.dev the edge cache isn't available, so this is what
// keeps upstream traffic low when several boards poll the same stops.
const mem = new Map();
async function cached(key, ttlMs, load) {
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  try {
    const value = await load();
    mem.set(key, { at: Date.now(), value });
    if (mem.size > 500) mem.delete(mem.keys().next().value);
    return value;
  } catch (err) {
    // Serve slightly stale data rather than nothing when upstream hiccups.
    if (hit && Date.now() - hit.at < ttlMs * 20) return hit.value;
    throw err;
  }
}

async function getJSON(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' } });
  if (!res.ok) throw new Error(`Upstream ${res.status} for ${url}`);
  return res.json();
}

const stripHtml = (s = '') =>
  s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{2,}/g, '\n')
    .trim();

// "swm:03162:G:R:016" → "R". H and R are the two directions of a line.
const dirOf = (lineId) => {
  const d = (lineId || '').split(':')[3];
  return d === 'H' || d === 'R' ? d : '?';
};

const slim = (d) => ({
  line: d.label,
  type: d.transportType,
  dir: dirOf(d.lineId),
  dest: d.destination,
  planned: d.plannedDepartureTime,
  time: d.realtimeDepartureTime ?? d.plannedDepartureTime,
  delay: d.delayInMinutes ?? null,
  realtime: !!d.realtime,
  cancelled: !!d.cancelled,
  platform: d.platform ?? d.stopPositionNumber ?? null,
  platformChanged: !!d.platformChanged,
  infos: (d.infos || []).map((i) => i.message).filter(Boolean),
  tripId: d.tripId ?? null,
  trip: `${d.label}|${d.tripId ?? d.tripCode ?? ''}|${d.plannedDepartureTime}`,
});

const station = (s) => ({
  id: s.globalId,
  name: s.name,
  place: s.place,
  lat: s.latitude,
  lon: s.longitude,
  types: s.transportTypes || [],
  dist: s.distanceInMeters,
});

function departures(stopId, types, limit) {
  const t = types.length ? `&transportTypes=${types.join(',')}` : '';
  return cached(`dep|${stopId}|${types.join(',')}|${limit}`, 15_000, async () =>
    (await getJSON(`${MVG}/departures?globalId=${stopId}&limit=${limit}&offsetInMinutes=0${t}`)).map(slim),
  );
}

const routes = {
  // GET /api/stops?q=Marienplatz → matching stations
  async '/api/stops'(url) {
    const q = (url.searchParams.get('q') || '').trim().slice(0, 60);
    if (q.length < 2) return json({ stops: [] });
    const stops = await cached(`stops|${q.toLowerCase()}`, 3600_000, async () =>
      (await getJSON(`${MVG}/locations?query=${encodeURIComponent(q)}&locationTypes=STATION`)).map(station).slice(0, 12),
    );
    return json({ stops }, { headers: { 'cache-control': 'public, max-age=3600' } });
  },

  // GET /api/nearby?lat=48.14&lon=11.57 → closest stations
  async '/api/nearby'(url) {
    const lat = parseFloat(url.searchParams.get('lat'));
    const lon = parseFloat(url.searchParams.get('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return bad('lat and lon are required');
    const la = lat.toFixed(3);
    const lo = lon.toFixed(3);
    const stops = await cached(`near|${la}|${lo}`, 3600_000, async () =>
      (await getJSON(`${MVG}/stations/nearby?latitude=${la}&longitude=${lo}`)).map(station).slice(0, 12),
    );
    return json({ stops });
  },

  // GET /api/stop?id=de:09162:500 → every line serving the stop, with the directions
  // seen in its upcoming departures.
  async '/api/stop'(url) {
    const id = url.searchParams.get('id') || '';
    if (!STOP_ID.test(id)) return bad('invalid stop id');
    const data = await cached(`stop|${id}`, 300_000, async () => {
      const [lines, deps] = await Promise.all([
        getJSON(`${MVG}/lines/${id}`).catch(() => []),
        getJSON(`${MVG}/departures?globalId=${id}&limit=160&offsetInMinutes=0`).then((r) => r.map(slim)),
      ]);
      const byLine = new Map();
      for (const l of lines) byLine.set(l.label, { line: l.label, type: l.transportType, dirs: {} });
      for (const d of deps) {
        if (!byLine.has(d.line)) byLine.set(d.line, { line: d.line, type: d.type, dirs: {} });
        const e = byLine.get(d.line);
        const dir = (e.dirs[d.dir] ??= { dir: d.dir, dests: {}, count: 0 });
        dir.count++;
        dir.dests[d.dest] = (dir.dests[d.dest] || 0) + 1;
      }
      return {
        id,
        lines: [...byLine.values()].map((e) => ({
          line: e.line,
          type: e.type,
          dirs: Object.values(e.dirs).map((d) => ({
            dir: d.dir,
            count: d.count,
            dests: Object.entries(d.dests).sort((a, b) => b[1] - a[1]).map(([n]) => n),
          })),
        })),
      };
    });
    return json(data, { headers: { 'cache-control': 'public, max-age=300' } });
  },

  // GET /api/departures?s=de:09162:2~UBAHN,de:09162:6~SBAHN.BUS
  async '/api/departures'(url) {
    const parts = (url.searchParams.get('s') || '').split(',').filter(Boolean).slice(0, MAX_STOPS);
    if (!parts.length) return bad('no stops');
    const reqs = [];
    for (const p of parts) {
      const [id, t = ''] = p.split('~');
      if (!STOP_ID.test(id)) return bad(`invalid stop id ${id}`);
      const types = t.split('.').filter((x) => TYPES.includes(x)).sort();
      reqs.push({ key: p, id, types });
    }
    const out = {};
    await Promise.all(
      reqs.map(async (r) => {
        try {
          out[r.key] = await departures(r.id, r.types, 120);
        } catch (err) {
          console.error(err);
          out[r.key] = null;
        }
      }),
    );
    if (Object.values(out).every((v) => v === null)) return json({ error: 'Upstream failed' }, { status: 502 });
    return json({ fetched: Date.now(), stops: out }, { headers: { 'cache-control': 'public, max-age=10' } });
  },

  // GET /api/notices?lines=S1,U3&stops=de:09162:2
  async '/api/notices'(url) {
    const lines = (url.searchParams.get('lines') || '').split(',').filter(Boolean).slice(0, 40);
    const stops = (url.searchParams.get('stops') || '').split(',').filter((s) => STOP_ID.test(s)).slice(0, MAX_STOPS);
    const all = await cached('messages', 300_000, async () => {
      const raw = await getJSON(`${MVG}/messages`);
      return raw.map((m) => ({
        type: m.type,
        title: stripHtml(m.title).split('\n')[0],
        text: stripHtml(m.description),
        lines: [...new Set((m.lines || []).map((l) => l.label).filter(Boolean))],
        stops: m.stationGlobalIds || [],
        from: m.validFrom ?? m.publicationDuration?.from ?? null,
        to: m.validTo ?? m.publicationDuration?.to ?? null,
      }));
    });
    const now = Date.now();
    const soon = now + 7 * 24 * 3600_000;
    const seen = new Set();
    const bare = (l) => l.replace(/^SEV\s*/, '');
    const notices = all
      .filter((m) => m.lines.some((l) => lines.includes(bare(l))) || m.stops.some((s) => stops.includes(s)))
      .filter((m) => !(m.to && m.to < now) && !(m.from && m.from > soon))
      .filter((m) => (seen.has(m.title) ? false : seen.add(m.title)))
      .map((m) => ({ ...m, lines: m.lines.filter((l) => lines.includes(bare(l))), active: !m.from || m.from <= now }))
      .sort(
        (a, b) =>
          (a.type === 'INCIDENT' ? 0 : 1) - (b.type === 'INCIDENT' ? 0 : 1) ||
          Number(b.active) - Number(a.active) ||
          (a.from ?? 0) - (b.from ?? 0),
      )
      .slice(0, 30);
    return json({ fetched: now, notices }, { headers: { 'cache-control': 'public, max-age=120' } });
  },

  // GET /api/weather?lat=48.14&lon=11.57 (rounded to ~1 km)
  async '/api/weather'(url) {
    const lat = parseFloat(url.searchParams.get('lat'));
    const lon = parseFloat(url.searchParams.get('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return bad('lat and lon are required');
    const la = lat.toFixed(2);
    const lo = lon.toFixed(2);
    const data = await cached(`wx|${la}|${lo}`, 600_000, async () => {
      const w = await getJSON(
        `https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}` +
          '&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,precipitation' +
          '&minutely_15=precipitation&forecast_minutely_15=8' +
          '&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=Europe%2FBerlin',
      );
      return {
        fetched: Date.now(),
        current: w.current,
        rain15: w.minutely_15?.time.map((t, i) => ({ t, mm: w.minutely_15.precipitation[i] })) ?? [],
        max: w.daily?.temperature_2m_max?.[0],
        min: w.daily?.temperature_2m_min?.[0],
      };
    });
    return json(data, { headers: { 'cache-control': 'public, max-age=300' } });
  },
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const handler = routes[url.pathname];
    if (!handler) {
      return url.pathname.startsWith('/api/')
        ? json({ error: 'Not found' }, { status: 404 })
        : env.ASSETS.fetch(request);
    }
    try {
      return await handler(url, env);
    } catch (err) {
      console.error(err);
      return json({ error: 'Upstream failed' }, { status: 502 });
    }
  },
};
