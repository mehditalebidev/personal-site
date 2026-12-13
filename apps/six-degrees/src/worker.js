// Six Degrees of Wikipedia: shared result cache.
// /api/* runs here; everything else is served from ./public.
//
//   GET  /api/result?lang=en&from=A&to=B   -> cached chain (and every-chain bundle)
//   POST /api/result  { lang, from, to, chain, stats, bundle? }
//
// Searches themselves run in each visitor's browser against Wikipedia (each
// browser has its own rate-limit budget). Only finished results come here, and
// every link in them is checked against Wikipedia before it is stored, so the
// cache can't be filled with made-up chains.

const UA = "SixDegreesOfWikipedia/1.0 (https://six-degrees.mehditalebi.dev/)";
const LANG = /^(?:[a-z]{2,3}(?:-[a-z]{2,8})?|simple)$/;
const MAX_BODY = 120_000;

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

const isTitle = (t) => typeof t === "string" && t.length > 0 && t.length <= 255 && !/[|\n#<>[\]{}]/.test(t);
const keyOf = (lang, from, to) => `${lang}\n${from}\n${to}`;
const isCount = (n) => Number.isSafeInteger(n) && n >= 0;

async function getResult(request, env) {
  const q = new URL(request.url).searchParams;
  const lang = q.get("lang"), from = q.get("from"), to = q.get("to");
  if (!LANG.test(lang || "") || !isTitle(from) || !isTitle(to)) return json({ error: "bad request" }, 400);
  const row = await env.DB.prepare("SELECT chain, stats, bundle, created, updated FROM results WHERE key = ?")
    .bind(keyOf(lang, from, to)).first();
  if (!row) return json({ found: false }, 404);
  return json({
    found: true,
    chain: JSON.parse(row.chain),
    stats: JSON.parse(row.stats),
    bundle: row.bundle ? JSON.parse(row.bundle) : null,
    created: row.created,
    updated: row.updated,
  });
}

// Shape checks for the every-chain bundle the page sends.
function validBundle(b, L) {
  if (!b || typeof b !== "object" || b.L !== L || !isCount(b.total) || b.total < 1 || !isCount(b.middle)) return false;
  if (!Array.isArray(b.shown) || b.shown.length !== L + 1) return false;
  if (!b.shown.every((layer) => Array.isArray(layer) && layer.length <= 12 && layer.every(isTitle))) return false;
  const inLayer = (i, t) => b.shown[i]?.includes(t);
  if (!Array.isArray(b.primary) || b.primary.length !== L + 1 || !b.primary.every((t, i) => inLayer(i, t))) return false;
  if (!Array.isArray(b.edges) || b.edges.length > 300) return false;
  if (!b.edges.every((e) => Array.isArray(e) && e.length === 4 && inLayer(e[0], e[1]) && inLayer(e[0] + 1, e[2]) && isCount(e[3]))) return false;
  if (b.hub && !(isTitle(b.hub.title) && isCount(b.hub.count) && b.shown.slice(1, L).some((l) => l.includes(b.hub.title)))) return false;
  for (const [k, n] of Object.entries(b.throughMap || {})) {
    const [i, t] = [Number(k.split("|")[0]), k.slice(k.indexOf("|") + 1)];
    if (!inLayer(i, t) || !isCount(n)) return false;
  }
  for (const [k, ch] of Object.entries(b.chainMap || {})) {
    const i = Number(k.split("|")[0]);
    if (!inLayer(i, k.slice(k.indexOf("|") + 1))) return false;
    if (!Array.isArray(ch) || ch.length !== L + 1 || !ch.every((t, j) => inLayer(j, t))) return false;
  }
  return true;
}

async function wiki(lang, params, budget) {
  if (--budget.left < 0) throw new Error("check budget exceeded");
  const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  for (const [k, v] of Object.entries({ format: "json", formatversion: 2, ...params })) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { "user-agent": UA, "api-user-agent": UA } });
  if (!r.ok) throw new Error(`Wikipedia ${r.status}`);
  const j = await r.json();
  if (j.error) throw new Error(j.error.code);
  return j;
}

const chunks = (arr, n = 50) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

// Remove from `missing` every "source\ntarget" pair that Wikipedia confirms as a
// link, where `targets` maps a title as linked to the canonical target.
async function confirmLinks(lang, missing, sources, targets, budget) {
  for (const S of chunks(sources)) {
    for (const T of chunks([...targets.keys()])) {
      let cont = {};
      do {
        const j = await wiki(lang, {
          action: "query", prop: "links", titles: S.join("|"), pltitles: T.join("|"),
          plnamespace: 0, pllimit: "max", ...cont,
        }, budget);
        for (const p of j.query?.pages || []) {
          for (const l of p.links || []) missing.delete(`${p.title}\n${targets.get(l.title)}`);
        }
        cont = j.continue;
      } while (cont);
    }
  }
}

// Is every u -> v a real link on Wikipedia, either directly or via a redirect to v?
async function verifyEdges(lang, edges) {
  const budget = { left: 40 }; // free plan: 50 outbound requests per invocation
  const missing = new Set(edges.map(([u, v]) => `${u}\n${v}`));
  const sourcesOf = () => [...new Set([...missing].map((k) => k.split("\n")[0]))];
  const targetsOf = () => [...new Set([...missing].map((k) => k.split("\n")[1]))];

  await confirmLinks(lang, missing, sourcesOf(), new Map(targetsOf().map((t) => [t, t])), budget);
  if (!missing.size) return true;

  // Links often go through a redirect ("USA" -> "United States").
  const redirects = new Map();
  for (const V of chunks(targetsOf())) {
    let cont = {};
    do {
      const j = await wiki(lang, {
        action: "query", prop: "redirects", titles: V.join("|"), rdprop: "title", rdnamespace: 0, rdlimit: "max", ...cont,
      }, budget);
      for (const p of j.query?.pages || []) for (const r of p.redirects || []) redirects.set(r.title, p.title);
      cont = j.continue;
    } while (cont);
  }
  if (redirects.size) await confirmLinks(lang, missing, sourcesOf(), redirects, budget);
  return missing.size === 0;
}

async function saveResult(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "?";
  if (env.SAVE_LIMIT) {
    const { success } = await env.SAVE_LIMIT.limit({ key: ip });
    if (!success) return json({ stored: false, reason: "slow down" }, 429);
  }
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ stored: false, reason: "too large" }, 413);
  let d;
  try { d = JSON.parse(text); } catch { return json({ stored: false, reason: "bad json" }, 400); }

  const { lang, from, to, chain, stats, bundle } = d || {};
  if (!LANG.test(lang || "") || !isTitle(from) || !isTitle(to)) return json({ stored: false, reason: "bad request" }, 400);
  if (!Array.isArray(chain) || chain.length < 2 || chain.length > 9 || !chain.every(isTitle) ||
      chain[0] !== from || chain[chain.length - 1] !== to || new Set(chain).size !== chain.length) {
    return json({ stored: false, reason: "bad chain" }, 400);
  }
  const L = chain.length - 1;
  const cleanStats = {
    secs: Math.min(3600, Math.max(0, Number(stats?.secs) || 0)),
    reqs: Math.min(1e6, Math.max(0, Math.round(Number(stats?.reqs) || 0))),
    pages: Math.min(1e8, Math.max(0, Math.round(Number(stats?.pages) || 0))),
  };
  if (bundle != null && !validBundle(bundle, L)) return json({ stored: false, reason: "bad bundle" }, 400);

  // Collect every link the result claims, then check them all.
  const edges = new Map();
  const addChain = (c) => c.forEach((t, i) => i && edges.set(`${c[i - 1]}\n${t}`, [c[i - 1], t]));
  addChain(chain);
  if (bundle) {
    addChain(bundle.primary);
    for (const e of bundle.edges) edges.set(`${e[1]}\n${e[2]}`, [e[1], e[2]]);
    for (const c of Object.values(bundle.chainMap || {})) addChain(c);
  }
  let ok;
  try { ok = await verifyEdges(lang, [...edges.values()]); } catch { ok = false; }
  if (!ok) return json({ stored: false, reason: "could not verify every link" }, 422);

  // Keep the shortest chain seen for a pair; a bundle only fits a chain of its length.
  const key = keyOf(lang, from, to);
  const now = Date.now();
  const old = await env.DB.prepare("SELECT chain, stats, bundle, created FROM results WHERE key = ?").bind(key).first();
  let keepChain = chain, keepStats = cleanStats, keepBundle = bundle ?? null;
  if (old) {
    const oldChain = JSON.parse(old.chain);
    const oldBundle = old.bundle ? JSON.parse(old.bundle) : null;
    if (oldChain.length < chain.length) { keepChain = oldChain; keepStats = JSON.parse(old.stats); keepBundle = oldBundle; }
    else if (oldChain.length === chain.length) {
      keepStats = JSON.parse(old.stats);
      if (!bundle || (oldBundle && oldBundle.total >= bundle.total)) keepBundle = oldBundle;
    }
  }
  await env.DB.prepare(
    `INSERT INTO results (key, lang, src, dst, chain, stats, bundle, created, updated)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)
     ON CONFLICT(key) DO UPDATE SET chain = ?5, stats = ?6, bundle = ?7, updated = ?8`,
  ).bind(key, lang, from, to, JSON.stringify(keepChain), JSON.stringify(keepStats),
    keepBundle ? JSON.stringify(keepBundle) : null, now).run();
  return json({ stored: true });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === "/api/result" && request.method === "GET") return await getResult(request, env);
      if (pathname === "/api/result" && request.method === "POST") return await saveResult(request, env);
    } catch (err) {
      console.error(err);
      return json({ error: "server error" }, 500);
    }
    return pathname.startsWith("/api/") ? json({ error: "not found" }, 404) : env.ASSETS.fetch(request);
  },
};
