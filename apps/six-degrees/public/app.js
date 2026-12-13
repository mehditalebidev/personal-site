"use strict";

/* =====================================================================
   Six Degrees of Wikipedia — bidirectional BFS over the live MediaWiki API
   ===================================================================== */

const $ = (s) => document.querySelector(s);
const fmt = (n) => n.toLocaleString("en-US");
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const abortError = () => new DOMException("Aborted", "AbortError");

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); reject(abortError()); }, { once: true });
  });
}

let lang = "en";
const wikiURL = (t) => `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g, "_"))}`;

/* ---------------------------------------------------------------------
   Rate-limited API client.
   Wikimedia allows an unauthenticated browser 200 requests per minute across
   all its APIs (mediawiki.org/wiki/Wikimedia_APIs/Rate_limits); going over
   earns a 429 and a ~30s pause. So requests are budgeted against a rolling
   one-minute window, slightly under the limit: short searches still burst at
   full speed, long jobs settle at ~3 requests a second and never get paused.
   --------------------------------------------------------------------- */
const WINDOW = 60_000;
const net = {
  maxConc: 4, active: 0, waiters: [],
  minGap: 45,          // spacing between requests while bursting
  perWindow: 190,      // requests allowed per rolling minute
  starts: [],          // reserved start times inside the current window
  nextSlot: 0, pausedUntil: 0,
  streak: 0, requests: 0, throttles: 0,
};
const MAX_CONC = 5;
const RETRYABLE = new Set(["maxlag", "ratelimited", "readonly", "internal_api_error_DBQueryTimeoutError", "internal_api_error_DBConnectionError"]);

function wake() {
  while (net.active < net.maxConc && net.waiters.length) net.waiters.shift()();
}
function acquire(signal) {
  if (net.active < net.maxConc) { net.active++; return Promise.resolve(); }
  return new Promise((resolve, reject) => {
    const w = () => { net.active++; resolve(); };
    net.waiters.push(w);
    signal?.addEventListener("abort", () => {
      const i = net.waiters.indexOf(w);
      if (i >= 0) { net.waiters.splice(i, 1); reject(abortError()); }
    }, { once: true });
  });
}
function release() { net.active--; wake(); }

// Requests used in the last minute (including ones already scheduled).
function windowUsed(now = Date.now()) {
  while (net.starts.length && net.starts[0] <= now - WINDOW) net.starts.shift();
  return net.starts.length;
}

// Reserve the next start time: spaced by minGap, after any pause, and no
// sooner than the moment the request `perWindow` places back leaves the window.
async function pace(signal) {
  const now = Date.now();
  const used = windowUsed(now);
  let slot = Math.max(now, net.nextSlot, net.pausedUntil);
  if (used >= net.perWindow) slot = Math.max(slot, net.starts[used - net.perWindow] + WINDOW);
  net.nextSlot = slot + net.minGap;
  net.starts.push(slot);
  if (slot > now) await sleep(slot - now, signal);
}
function throttled(ms) {
  // Hitting a 429 anyway means our share is smaller (another tab, a shared IP):
  // shrink the budget for the rest of the session.
  net.throttles++;
  net.streak = 0;
  net.maxConc = Math.max(1, Math.floor(net.maxConc / 2));
  net.perWindow = Math.max(40, Math.floor(net.perWindow * 0.8));
  net.pausedUntil = Math.max(net.pausedUntil, Date.now() + ms);
}
function succeeded() {
  if (++net.streak < 25) return;
  net.streak = 0;
  net.maxConc = Math.min(MAX_CONC, net.maxConc + 1);
  wake();
}

// Seconds needed for `n` more requests at the current budget.
function secondsFor(n) {
  const free = Math.max(0, net.perWindow - windowUsed());
  const burst = Math.min(n, free) * net.minGap / 1000;
  const rest = Math.max(0, n - free) * WINDOW / net.perWindow / 1000;
  return burst + rest + Math.max(0, net.pausedUntil - Date.now()) / 1000;
}

function apiURL(params, l = lang) {
  const u = new URL(`https://${l}.wikipedia.org/w/api.php`);
  for (const [k, v] of Object.entries({ format: "json", formatversion: 2, origin: "*", ...params })) u.searchParams.set(k, v);
  return u;
}

// opts.count=false keeps side traffic (pictures) out of the search's request budget.
async function api(params, signal, opts = {}) {
  const url = apiURL(params, opts.lang);
  for (let attempt = 0; ; attempt++) {
    await acquire(signal);
    let wait = 0;
    try {
      await pace(signal);
      if (opts.count !== false) net.requests++;
      const r = await fetch(url, { signal });
      const retryAfter = Number(r.headers.get("retry-after")) * 1000 || 0;
      if (r.ok) {
        const j = await r.json();
        if (!j.error) { succeeded(); return j; }
        if (!RETRYABLE.has(j.error.code)) throw new Error(j.error.info || j.error.code);
        wait = retryAfter || 1000 * 2 ** attempt;
      } else if (r.status === 429 || r.status >= 500) {
        wait = retryAfter || 1000 * 2 ** attempt;
      } else {
        throw new Error(`Wikipedia returned HTTP ${r.status}`);
      }
    } catch (e) {
      // A throttled response without CORS headers shows up as a TypeError.
      if (!(e instanceof TypeError)) throw e;
      wait = 1000 * 2 ** attempt;
    } finally {
      release();
    }
    if (attempt >= 7) throw new Error("Wikipedia keeps rate-limiting these requests. Give it a minute and try again.");
    wait = Math.min(30000, wait) * (0.75 + Math.random() * 0.5);
    throttled(wait);
    await sleep(wait, signal);
  }
}

/* ---------------------------------------------------------------------
   Search
   --------------------------------------------------------------------- */
const BATCH = 50;            // titles per request (API maximum for anonymous clients)
const WORKERS = 10;          // batch chains in flight; the limiter gates real concurrency
const PAGE_CAP = { f: 10, b: 6 };  // continuation pages spent on one huge article before sampling it
const MAX_REQUESTS = 3000;

let run = null;

function newRun() {
  return {
    ctrl: new AbortController(),
    F: new Map(),        // title -> { parent, depth, more? }  (reached from start)
    B: new Map(),        // title -> { child, depth, more? }   (reaches target)
                         // `more` holds extra same-round parents/children, for "every chain"
    meets: [],           // every { f, b } where the two sides touched
    lvl: null,           // the round in progress: { side, depth, all, done }
    exhaustive: false,   // true while finishing a round to collect every meeting point
    Ff: [], Bf: [],      // frontiers
    Fd: 0, Bd: 0,        // depths expanded so far
    next: [],
    redirect: new Map(), // redirect title -> target title
    found: null,
    truncated: false,
    side: null, lvlTotal: 0, lvlDone: 0,
    t0: performance.now(), tEnd: 0, req0: net.requests, budget0: net.requests,
    active: new Set(),
  };
}

function canon(R, t) {
  for (let i = 0; i < 6 && R.redirect.has(t); i++) t = R.redirect.get(t);
  return t;
}

// Remember an extra route to a page first reached this same round.
function addRoute(e, depth, via) {
  if (e.depth === depth && via != null && via !== (e.parent ?? e.child)) (e.more ||= []).push(via);
}

function meet(R, f, b) {
  R.meets.push({ f, b });
  R.found ||= { f, b };
}

function addF(R, t, parent, depth, alias = false) {
  const e = R.F.get(t);
  if (e) { addRoute(e, depth, parent); return false; }
  R.F.set(t, { parent, depth });
  if (alias) graphAlias(parent, t, true); else graphAdd(t, parent, "f", depth);
  if (R.B.has(t)) meet(R, t, t);
  else if (R.redirect.has(t) && R.B.has(R.redirect.get(t))) meet(R, t, R.redirect.get(t));
  return true;
}

function addB(R, t, child, depth, alias = false) {
  const e = R.B.get(t);
  if (e) { addRoute(e, depth, child); return false; }
  R.B.set(t, { child, depth });
  if (alias) { R.redirect.set(t, child); graphAlias(child, t, false); } else graphAdd(t, child, "b", depth);
  if (R.F.has(t)) meet(R, t, t);
  return true;
}

const under = (t) => t.replace(/ /g, "_");

async function expandBatch(R, side, titles, depth, queue) {
  const fwd = side === "f";
  const base = fwd
    ? { action: "query", prop: "links", plnamespace: 0, pllimit: "max", redirects: 1 }
    : { action: "query", prop: "linkshere", lhnamespace: 0, lhlimit: "max", lhprop: "title|redirect" };
  let cont = {}, cur = null, onCur = 0, total = 0;

  titles.forEach((t) => R.active.add(t));
  try {
    for (;;) {
      if (net.requests - R.budget0 > MAX_REQUESTS) {
        throw new Error(R.exhaustive
          ? `Stopped after ${fmt(MAX_REQUESTS)} more requests; showing the chains found so far.`
          : `Gave up after ${fmt(MAX_REQUESTS)} requests without the two sides meeting.`);
      }
      const j = await api({ ...base, titles: titles.join("|"), maxlag: 5, ...cont }, R.ctrl.signal);
      const q = j.query || {};

      if (fwd) {
        for (const r of q.redirects || []) {
          R.redirect.set(r.from, r.to);
          addF(R, r.to, r.from, R.F.get(r.from)?.depth ?? depth, true);
        }
        for (const p of q.pages || []) {
          for (const l of p.links || []) if (addF(R, l.title, p.title, depth + 1)) R.next.push(l.title);
        }
      } else {
        for (const p of q.pages || []) {
          for (const l of p.linkshere || []) {
            // A redirect to this page is an alias: same distance, and its own
            // backlinks must be explored at this level.
            if (l.redirect) { if (addB(R, l.title, p.title, depth, true)) { queue.push(l.title); R.lvl.all.push(l.title); } }
            else if (addB(R, l.title, p.title, depth + 1)) R.next.push(l.title);
          }
        }
      }

      if (!j.continue) titles.forEach((t) => R.lvl.done.add(t));
      if (R.found && !R.exhaustive) { R.ctrl.abort(); return; }
      if (!j.continue) return;
      cont = j.continue;
      total++;

      // Continuation is ordered by page id (links) or by title (linkshere).
      // If one article is eating the whole batch, sample it and requeue the rest.
      const tok = String(fwd ? cont.plcontinue : cont.lhcontinue).split("|")[0];
      if (tok === cur) onCur++; else { cur = tok; onCur = 1; }
      if (onCur >= PAGE_CAP[side] || total >= 60) {
        R.truncated = true;
        const rest = (q.pages || [])
          .filter((p) => !p.missing && (fwd ? p.pageid > Number(cur) : under(p.title) > cur))
          .map((p) => p.title);
        queue.push(...rest);
        titles.forEach((t) => rest.includes(t) || R.lvl.done.add(t));
        R.lvlDone -= rest.length;
        return;
      }
    }
  } finally {
    titles.forEach((t) => R.active.delete(t));
    R.lvlDone += titles.length;
  }
}

function runQueue(R, side, queue, depth) {
  const worker = async () => {
    while (queue.length) {
      if (queue.length > R.lvlTotal - R.lvlDone) R.lvlTotal = R.lvlDone + queue.length;
      await expandBatch(R, side, queue.splice(0, BATCH), depth, queue);
    }
  };
  return Promise.all(Array.from({ length: WORKERS }, worker));
}

async function expandLevel(R, side) {
  const fwd = side === "f";
  const queue = (fwd ? R.Ff : R.Bf).slice();
  const depth = fwd ? R.Fd : R.Bd;
  R.side = side;
  R.next = [];
  R.lvl = { side, depth, all: queue.slice(), done: new Set() };
  R.lvlTotal = queue.length;
  R.lvlDone = 0;

  await runQueue(R, side, queue, depth);

  if (fwd) { R.Ff = R.next; R.Fd++; } else { R.Bf = R.next; R.Bd++; }
}

function describeLevel(R, side) {
  const fwd = side === "f";
  const n = (fwd ? R.Ff : R.Bf).length;
  const who = n === 1 ? `<b>${esc((fwd ? R.Ff : R.Bf)[0])}</b>` : `<b>${fmt(n)}</b> pages`;
  return fwd
    ? `<span class="dot f"></span> Following links out of ${who}…`
    : `<span class="dot b"></span> Finding pages that link to ${who}…`;
}

async function resolveTitles(a, b, signal) {
  const j = await api({ action: "query", titles: `${a}|${b}`, redirects: 1 }, signal);
  const q = j.query || {};
  const resolve = (t) => {
    for (const n of q.normalized || []) if (n.from === t) t = n.to;
    for (const r of q.redirects || []) if (r.from === t) t = r.to;
    return t;
  };
  const out = [a, b].map((input) => {
    const t = resolve(input);
    const p = (q.pages || []).find((p) => p.title === t);
    if (!p || p.missing || p.invalid) throw new Error(`There's no ${lang}.wikipedia article called “${input}”.`);
    return t;
  });
  return out;
}

/* ---------- shared result cache (src/worker.js) ---------- */
// Only searches that were slow are worth replaying from the cache; fast ones
// run live, because watching the search grow is the point.
const SLOW_SECS = 6, SLOW_REQS = 60;
const isSlow = (st) => st && (st.secs >= SLOW_SECS || st.reqs >= SLOW_REQS);

async function cacheGet(R) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(`/api/result?${new URLSearchParams({ lang: R.lang, from: R.a, to: R.b })}`, { signal: ctrl.signal });
    clearTimeout(timer);
    return r.ok ? await r.json() : null;
  } catch {
    return null; // no cache (offline, local file, worker down): just search live
  }
}

function cachePut(R, view = null) {
  const chain = view ? view.primary : R.chain.map((c) => c.title);
  fetch("/api/result", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ lang: R.lang, from: R.a, to: R.b, chain, stats: R.stats, bundle: view }),
  }).catch(() => {});
}

function ago(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 2) return "just now";
  if (m < 90) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  return h < 36 ? `${h} hours ago` : `${Math.round(h / 24)} days ago`;
}

function showCached(R, hit) {
  R.cached = hit;
  R.tEnd = performance.now();
  R.found = { f: R.a, b: R.b };
  R.chain = hit.chain.map((t, i) => ({ title: t, side: i < hit.chain.length / 2 ? "f" : "b" }));
  setRunning(false);
  const k = R.chain.length - 1;
  setStatus(`Found a chain of <b>${k}</b> ${k === 1 ? "link" : "links"} in the shared cache.`);
  showResult(R, R.chain);
  graphRevealPath(R.chain);
}

async function search(fromInput, toInput, opts = {}) {
  if (run) run.ctrl.abort();
  const R = (run = newRun());
  R.lang = lang;
  R.thenAll = !!opts.thenAll;
  resetGraph();
  setRunning(true);
  showResult(null);
  setStatus("Looking up both articles…");

  try {
    const [a, b] = await resolveTitles(fromInput, toInput, R.ctrl.signal);
    $("#from").value = a;
    $("#to").value = b;
    writeHash(a, b);
    R.a = a;
    R.b = b;

    R.F.set(a, { parent: null, depth: 0 });
    R.B.set(b, { child: null, depth: 0 });
    graphRoot(a, "f");
    graphRoot(b, "b");
    R.Ff = [a];
    R.Bf = [b];
    if (a === b) R.found = { f: a, b: a };
    else if (!opts.live) {
      const hit = await cacheGet(R);
      if (R !== run) return;
      if (hit?.found && isSlow(hit.stats)) return showCached(R, hit);
    }

    while (!R.found) {
      if (!R.Ff.length) throw new Error(`Dead end: nothing more is reachable from “${a}”. There is no path.`);
      if (!R.Bf.length) throw new Error(`Dead end: nothing more links toward “${b}”. There is no path.`);
      // Expand whichever frontier is smaller — the core trick of bidirectional BFS.
      const side = R.Ff.length <= R.Bf.length ? "f" : "b";
      setStatus(describeLevel(R, side));
      await expandLevel(R, side);
    }
    finish(R);
  } catch (e) {
    if (R !== run) return;
    if (R.found) return finish(R);
    R.tEnd = performance.now();
    setRunning(false);
    if (e.name === "AbortError") setStatus("Stopped.");
    else setStatus(esc(e.message), true);
  }
}

function buildPath(R) {
  const left = [];
  for (let t = R.found.f, i = 0; t != null && i < 60; i++) { left.unshift(t); t = R.F.get(t)?.parent ?? null; }
  const right = [];
  for (let t = R.found.b, i = 0; t != null && i < 60; i++) { right.push(t); t = R.B.get(t)?.child ?? null; }
  const meet = left.length - 1;
  const chain = [];
  [...left, ...right].forEach((t, i) => {
    const c = canon(R, t);
    if (chain.length && chain[chain.length - 1].title === c) return;
    chain.push({ title: c, side: i <= meet ? "f" : "b" });
  });
  return chain;
}

function finish(R) {
  if (R !== run || R.tEnd) return;
  R.tEnd = performance.now();
  setRunning(false);
  const chain = buildPath(R);
  R.chain = chain;
  R.stats = { secs: (R.tEnd - R.t0) / 1000, reqs: net.requests - R.req0, pages: R.F.size + R.B.size };
  const k = chain.length - 1;
  if (k > 0 && isSlow(R.stats)) cachePut(R);
  setStatus(k === 0 ? "Same article — zero clicks." : `Found a chain of <b>${k}</b> ${k === 1 ? "link" : "links"}.`);
  // Let the drawing catch up with the search before revealing the chain.
  G.catchUp = true;
  const wait = d3.timer((el) => {
    if (R !== run) return wait.stop();
    if (G.pending.length && el < 2000) return;
    wait.stop();
    G.catchUp = false;
    showResult(R, chain);
    graphRevealPath(chain);
    if (R.thenAll) setTimeout(() => R === run && findAllChains(), 1600);
  });
}

/* ---------------------------------------------------------------------
   Every shortest chain.
   The first chain is shown as soon as the two sides touch. On request, the
   round that was cut short is finished so every meeting point is known, and
   the recorded routes are turned into a layered graph of shortest chains.
   --------------------------------------------------------------------- */
function computeBundle(R) {
  const lenOf = (m) => R.F.get(m.f).depth + R.B.get(m.b).depth;
  const L = Math.min(...R.meets.map(lenOf));
  const meets = R.meets.filter((m) => lenOf(m) === L);

  // Canonical link graph (redirects merged into their targets).
  const out = new Map(), inn = new Map();
  const edge = (u, v) => {
    u = canon(R, u); v = canon(R, v);
    if (u === v) return;
    (out.get(u) || out.set(u, new Set()).get(u)).add(v);
    (inn.get(v) || inn.set(v, new Set()).get(v)).add(u);
  };
  const walk = (starts, map, key) => {
    const seen = new Set(), stack = [...starts];
    while (stack.length) {
      const t = stack.pop();
      if (seen.has(t)) continue;
      seen.add(t);
      const e = map.get(t);
      if (!e) continue;
      for (const x of [e[key], ...(e.more || [])]) {
        if (x == null) continue;
        key === "parent" ? edge(x, t) : edge(t, x);
        stack.push(x);
      }
    }
  };
  walk(meets.map((m) => m.f), R.F, "parent");
  walk(meets.map((m) => m.b), R.B, "child");

  const S = R.chain[0].title, T = R.chain[R.chain.length - 1].title;
  // fwd[i][t]: chains from S reaching t in i clicks; bwd[i][t]: from t to T in L - i clicks.
  const fwd = [new Map([[S, 1]])];
  for (let i = 1; i <= L; i++) {
    const m = new Map();
    for (const [u, c] of fwd[i - 1]) for (const v of out.get(u) || []) m.set(v, (m.get(v) || 0) + c);
    fwd.push(m);
  }
  const bwd = [];
  bwd[L] = new Map([[T, 1]]);
  for (let i = L - 1; i >= 0; i--) {
    const m = new Map();
    for (const [v, c] of bwd[i + 1]) for (const u of inn.get(v) || []) m.set(u, (m.get(u) || 0) + c);
    bwd[i] = m;
  }
  const total = fwd[L].get(T) || 0;
  if (!total) return null;
  const through = (i, t) => (fwd[i].get(t) || 0) * (bwd[i].get(t) || 0);

  const layers = [];
  let hub = null, middle = 0;
  for (let i = 0; i <= L; i++) {
    const list = [...fwd[i].keys()].map((t) => [t, through(i, t)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    layers.push(list);
    if (i > 0 && i < L) {
      middle += list.length;
      if (list[0] && (!hub || list[0][1] > hub.count)) hub = { title: list[0][0], count: list[0][1] };
    }
  }
  return { L, total, out, inn, fwd, bwd, through, layers, hub, middle, S, T };
}

// The chain through (layer i, title t) with the most routes, preferring pages
// that pass `ok(layer, title)` (the ones on screen).
function bestChain(Bd, i, t, ok = () => true) {
  const chain = [t];
  const better = (j, x, c, best) => {
    const score = [ok(j, x) ? 1 : 0, c];
    return !best || score[0] > best.s[0] || (score[0] === best.s[0] && score[1] > best.s[1]) ? { x, s: score } : best;
  };
  for (let j = i, cur = t; j > 0; j--) {
    let best = null;
    for (const u of Bd.inn.get(cur) || []) { const c = Bd.fwd[j - 1].get(u) || 0; if (c) best = better(j - 1, u, c, best); }
    cur = best.x;
    chain.unshift(cur);
  }
  for (let j = i, cur = t; j < Bd.L; j++) {
    let best = null;
    for (const v of Bd.out.get(cur) || []) { const c = Bd.bwd[j + 1].get(v) || 0; if (c) best = better(j + 1, v, c, best); }
    cur = best.x;
    chain.push(cur);
  }
  return chain;
}

// Pick at most K pages per layer to draw, each on a complete drawn chain.
function pickShown(Bd, primary, K) {
  const shown = Array.from({ length: Bd.L + 1 }, () => new Set());
  const ok = (j, t) => shown[j].has(t);
  const add = (chain) => chain.forEach((t, i) => shown[i].add(t));
  add(primary);
  const cands = [];
  for (let i = 1; i < Bd.L; i++) for (const [t, c] of Bd.layers[i].slice(0, 60)) cands.push({ i, t, c });
  cands.sort((a, b) => b.c - a.c);
  for (const { i, t } of cands) {
    if (shown[i].has(t)) continue;
    const ch = bestChain(Bd, i, t, ok);
    if (ch.some((x, j) => !shown[j].has(x) && shown[j].size >= K)) continue;
    add(ch);
  }
  const edges = [];
  for (let i = 0; i < Bd.L; i++) {
    for (const u of shown[i]) {
      for (const v of Bd.out.get(u) || []) {
        if (!shown[i + 1].has(v)) continue;
        const w = (Bd.fwd[i].get(u) || 0) * (Bd.bwd[i + 1].get(v) || 0);
        if (w) edges.push({ i, u, v, w });
      }
    }
  }
  return { shown, edges };
}

// Only links from the forward side's outer layer into the backward side's
// outer layer can complete a shortest chain. The API can test 50 sources
// against 50 targets per request (pltitles), which is often far cheaper than
// reading every link on every page.
async function linkMatrix(R, side, depth, sources, targets) {
  const jobs = [];
  for (let i = 0; i < sources.length; i += BATCH) {
    for (let j = 0; j < targets.length; j += BATCH) jobs.push([sources.slice(i, i + BATCH), targets.slice(j, j + BATCH)]);
  }
  R.lvlTotal = jobs.length;
  R.lvlDone = 0;
  const worker = async () => {
    while (jobs.length) {
      const [S, T] = jobs.shift();
      let cont = {};
      do {
        if (net.requests - R.budget0 > MAX_REQUESTS) throw new Error(`Stopped after ${fmt(MAX_REQUESTS)} more requests; showing the chains found so far.`);
        const j = await api({
          action: "query", prop: "links", titles: S.join("|"), pltitles: T.join("|"),
          plnamespace: 0, pllimit: "max", redirects: 1, maxlag: 5, ...cont,
        }, R.ctrl.signal);
        const q = j.query || {};
        for (const r of q.redirects || []) {
          if (R.F.has(r.from)) { R.redirect.set(r.from, r.to); addF(R, r.to, r.from, R.F.get(r.from).depth, true); }
        }
        for (const p of q.pages || []) {
          for (const l of p.links || []) {
            if (side === "f") addF(R, l.title, p.title, depth + 1);
            else addB(R, p.title, l.title, depth + 1);
          }
        }
        cont = j.continue;
      } while (cont);
      R.lvlDone++;
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, worker));
}

async function findAllChains() {
  const R = run;
  if (!R || !R.chain || R.chain.length < 3 || !R.tEnd || R.bundle) return;
  const btn = $("#allChains");
  btn.disabled = true;
  btn.textContent = "Checking the cache…";
  const hit = R.cached || await cacheGet(R);
  if (R !== run) return;
  if (hit?.bundle && hit.chain.length === R.chain.length) return showBundle(R, hydrateBundle(hit.bundle), { cached: true });
  // A result replayed from the cache has no search state to finish: run it live.
  if (R.cached) return search(R.a, R.b, { live: true, thenAll: true });

  R.exhaustive = true;
  R.ctrl = new AbortController();
  R.tEnd = 0;
  R.budget0 = net.requests;
  const t0 = performance.now(), req0 = net.requests;
  setRunning(true);
  btn.disabled = true;
  btn.textContent = "Searching…";

  const { side, depth, all, done } = R.lvl;
  const every = [...new Set(all)];
  const queue = every.filter((t) => !done.has(t));
  const sources = side === "f" ? queue : R.Ff;
  const targets = side === "f" ? R.Bf : queue;
  const matrix = Math.ceil(sources.length / BATCH) * Math.ceil(targets.length / BATCH);
  const full = queue.length * (side === "f" ? 1.1 : 1.4); // ~requests per page, measured
  R.unit = matrix < full ? "link checks" : "pages checked";
  R.lvlTotal = every.length;
  R.lvlDone = every.length - queue.length;

  let stopped = false, err = "";
  try {
    if (matrix < full) await linkMatrix(R, side, depth, sources, targets);
    else await runQueue(R, side, queue, depth);
  } catch (e) {
    if (R !== run) return;
    stopped = true;
    if (e.name !== "AbortError") err = e.message;
  }
  if (R !== run) return;
  R.tEnd = performance.now();
  R.exhaustive = false;
  setRunning(false);
  btn.disabled = false;

  const Bd = computeBundle(R);
  if (!Bd) {
    btn.hidden = true;
    setStatus("Couldn't assemble the other chains for this pair.", true);
    return;
  }
  let primary = R.chain.map((c) => c.title);
  const valid = primary.length - 1 === Bd.L && primary.every((t, i) => Bd.through(i, t) > 0);
  if (!valid) primary = bestChain(Bd, 1, Bd.layers[1][0][0]);
  const pick = pickShown(Bd, primary, 9);
  const view = bundleView(Bd, pick, primary);
  showBundle(R, hydrateBundle(view), { stopped, err, secs: (R.tEnd - t0) / 1000, reqs: net.requests - req0 });
  if (!stopped) cachePut(R, view);
}

// The drawn slice of the bundle as plain JSON: what gets cached and shared.
// It carries, for every drawn page, its chain count and the busiest drawn
// chain through it (for hovering), so a cached bundle needs no link graph.
function bundleView(Bd, pick, primary) {
  const throughMap = {}, chainMap = {};
  const ok = (j, x) => pick.shown[j].has(x);
  pick.shown.forEach((set, i) => set.forEach((t) => {
    throughMap[`${i}|${t}`] = Bd.through(i, t);
    if (i > 0 && i < Bd.L) chainMap[`${i}|${t}`] = bestChain(Bd, i, t, ok);
  }));
  return {
    L: Bd.L, total: Bd.total, hub: Bd.hub, middle: Bd.middle, primary,
    shown: pick.shown.map((set) => [...set]),
    edges: pick.edges.map((e) => [e.i, e.u, e.v, e.w]),
    throughMap, chainMap,
  };
}

function hydrateBundle(v) {
  return {
    ...v,
    shown: v.shown.map((a) => new Set(a)),
    edges: v.edges.map(([i, u, t, w]) => ({ i, u, v: t, w })),
    through: (i, t) => v.throughMap[`${i}|${t}`] || 0,
    chainThrough: (i, t) => v.chainMap[`${i}|${t}`] || v.primary,
  };
}

function showBundle(R, Bn, info = {}) {
  R.bundle = Object.assign(Bn, info);
  drain(true);
  graphShowBundle(Bn);
  const k = Bn.L;
  setStatus(`${info.stopped ? "Stopped early — found" : "Found"} <b>${fmt(Bn.total)}</b> different ${k}-click ` +
    `${Bn.total === 1 ? "chain" : "chains"}${info.cached ? " in the shared cache" : ""}.` +
    (info.err ? ` <span class="muted">${esc(info.err)}</span>` : ""));
  showResult(R, Bn.primary.map((t) => ({ title: t })));
}

/* ---------------------------------------------------------------------
   Graph: a sampled, force-directed picture of the search, drawn on canvas.
   Every page the search touches is tracked, but only a slice is drawn.
   --------------------------------------------------------------------- */
const COLORS = { f: "#5cc8ff", b: "#ff8a65", path: "#ffd166" };
const MAX_NODES = 900;
const SPAN = 340; // world-space distance of each root from the centre
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const popIn = d3.easeBackOut.overshoot(2.2);

const canvas = $("#graph");
const ctx = canvas.getContext("2d");
let W = 0, H = 0, dpr = 1;
let view = d3.zoomIdentity;
let hovered = null;

const G = { nodes: [], links: [], byId: new Map(), pending: [], path: null, pathAt: 0, bundle: null, hoverChain: null };

/* ---------- article pictures ---------- */
// Each drawn article gets its Wikipedia lead image, cut once into a round
// sprite so hundreds of them per frame are just drawImage calls. Articles
// without an image get a lettered disc instead.
const SPRITE = 64;
const pics = new Map(); // `${lang}:${title}` -> { state, img, sprite, thumb, desc, at }
let picQueue = [];
let picBusy = 0;

const picKey = (t, l = lang) => `${l}:${t}`;

function wantPic(title, urgent = false) {
  const key = picKey(title);
  const rec = pics.get(key);
  if (rec) {
    if (urgent && rec.state === "queued") {
      picQueue = picQueue.filter((t) => t !== title);
      picQueue.unshift(title);
    }
    return rec;
  }
  const fresh = { state: "queued" };
  pics.set(key, fresh);
  urgent ? picQueue.unshift(title) : picQueue.push(title);
  pumpPics();
  return fresh;
}

function pumpPics() {
  while (picBusy < 2 && picQueue.length) {
    picBusy++;
    fetchPics(picQueue.splice(0, 50), lang).finally(() => { picBusy--; pumpPics(); });
  }
}

async function fetchPics(titles, l) {
  const recs = titles.map((t) => pics.get(picKey(t, l)));
  recs.forEach((r) => r && (r.state = "loading"));
  let q = {};
  try {
    const j = await api({
      action: "query", prop: "pageimages|description", piprop: "thumbnail", pithumbsize: 120,
      pilicense: "any", pilimit: 50, titles: titles.join("|"), redirects: 1,
    }, undefined, { lang: l, count: false });
    q = j.query || {};
  } catch { /* fall through: everything in the batch gets a lettered disc */ }

  const pages = new Map((q.pages || []).map((p) => [p.title, p]));
  const resolve = (t) => {
    for (const n of q.normalized || []) if (n.from === t) t = n.to;
    for (const r of q.redirects || []) if (r.from === t) t = r.to;
    return t;
  };
  await Promise.all(titles.map(async (t, i) => {
    const rec = recs[i];
    if (!rec) return;
    const p = pages.get(resolve(t));
    rec.desc = p?.description || "";
    const src = p?.thumbnail?.source;
    if (!src) { rec.state = "none"; return; }
    try {
      rec.img = await loadImage(src);
      rec.thumb = src;
      rec.sprite = makeSprite(rec.img);
      rec.state = "ready";
    } catch {
      rec.state = "none";
    }
    rec.at = performance.now();
  }));
  paintPills();
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Cover-fit into a circle; portraits are biased upward so faces stay in frame.
function drawCover(c, img, x, y, size) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const s = Math.max(size / w, size / h);
  const dx = (size - w * s) / 2;
  const dy = (size - h * s) * (h > w ? 0.2 : 0.5);
  c.drawImage(img, x + dx, y + dy, w * s, h * s);
}

function makeSprite(img) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = SPRITE;
  const c = cv.getContext("2d");
  c.beginPath();
  c.arc(SPRITE / 2, SPRITE / 2, SPRITE / 2, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = "#e9e6df";
  c.fillRect(0, 0, SPRITE, SPRITE);
  drawCover(c, img, 0, 0, SPRITE);
  return cv;
}

function hue(title) {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) >>> 0;
  return h % 360;
}

function makeAvatar(title) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = SPRITE;
  const c = cv.getContext("2d");
  const hh = hue(title);
  const g = c.createRadialGradient(SPRITE * 0.35, SPRITE * 0.3, 2, SPRITE / 2, SPRITE / 2, SPRITE / 2);
  g.addColorStop(0, `hsl(${hh} 55% 46%)`);
  g.addColorStop(1, `hsl(${(hh + 30) % 360} 50% 24%)`);
  c.beginPath();
  c.arc(SPRITE / 2, SPRITE / 2, SPRITE / 2, 0, Math.PI * 2);
  c.fillStyle = g;
  c.fill();
  c.fillStyle = "rgba(255,255,255,.92)";
  c.font = `600 ${SPRITE * 0.5}px "Iowan Old Style", Palatino, Georgia, serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText([...title][0]?.toUpperCase() || "?", SPRITE / 2, SPRITE / 2 + SPRITE * 0.04);
  return cv;
}

// What to paint for a node right now: a picture, a lettered disc, or nothing yet.
function faceOf(n) {
  const rec = pics.get(picKey(n.title)) || wantPic(n.title);
  if (rec.state === "ready") return rec;
  if (rec.state === "none") {
    if (!rec.sprite) { rec.sprite = makeAvatar(n.title); rec.at ??= performance.now(); }
    return rec;
  }
  return null;
}

/* ---------- sound ---------- */
// Everything is synthesized: a soft pentatonic blip as pages appear, and an
// arpeggio walking the chain once it is found.
const sound = { ctx: null, out: null, on: true, last: 0 };
try { sound.on = localStorage.getItem("six-degrees-sound") !== "off"; } catch { /* storage blocked */ }

function audio() {
  if (!sound.on) return null;
  if (!sound.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const a = (sound.ctx = new AC());
    const master = a.createGain();
    master.gain.value = 0.55;
    const delay = a.createDelay();
    delay.delayTime.value = 0.23;
    const fb = a.createGain();
    fb.gain.value = 0.28;
    const wet = a.createGain();
    wet.gain.value = 0.3;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(master);
    master.connect(a.destination);
    sound.out = { master, delay };
  }
  if (sound.ctx.state === "suspended") sound.ctx.resume();
  return sound.ctx.state === "running" ? sound.ctx : null;
}

const PENTA = [0, 2, 4, 7, 9];
const pitch = (base, step) => base * 2 ** ((PENTA[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);

function tone(freq, when, { gain = 0.05, dur = 0.4, type = "triangle" } = {}) {
  const a = sound.ctx;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(gain, when + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g);
  g.connect(sound.out.master);
  g.connect(sound.out.delay);
  o.start(when);
  o.stop(when + dur + 0.05);
}

function blip(side, depth) {
  const now = performance.now();
  if (now - sound.last < 70) return;
  const a = audio();
  if (!a) return;
  sound.last = now;
  const base = side === "f" ? 523.25 : 392;
  tone(pitch(base, (Math.random() * 6) | 0) / (depth > 1 ? 2 : 1), a.currentTime, { gain: 0.03, dur: 0.22, type: "sine" });
}

function chime(steps) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.05;
  for (let i = 0; i < steps; i++) tone(pitch(261.63, i * 2), t + i * 0.2, { gain: 0.07, dur: 0.9 });
  const end = t + steps * 0.2;
  [0, 4, 7, 12].forEach((s) => tone(261.63 * 2 ** (s / 12) * 2, end, { gain: 0.035, dur: 1.8, type: "sine" }));
}

function setSound(on) {
  sound.on = on;
  try { localStorage.setItem("six-degrees-sound", on ? "on" : "off"); } catch { /* storage blocked */ }
  const b = $("#sound");
  b.setAttribute("aria-pressed", String(on));
  b.title = on ? "Sound on (M)" : "Sound off (M)";
  if (on) audio(); else sound.ctx?.suspend();
}

/* ---------- simulation ---------- */
function radius(n) {
  if (n.depth === 0) return 30;
  if (n.onPath) return 20;
  return n.depth === 1 ? 10 : 6;
}

const sim = d3.forceSimulation()
  .alphaDecay(0.02)
  .velocityDecay(0.38)
  .force("link", d3.forceLink().distance((l) => (l.target.depth <= 1 ? 120 : 34)).strength(0.45))
  .force("charge", d3.forceManyBody().strength((n) => (n.depth === 0 ? -700 : n.depth === 1 ? -90 : -22)).distanceMax(300).theta(0.95))
  .force("collide", d3.forceCollide((n) => radius(n) + 1.5).strength(0.7))
  .force("x", d3.forceX((n) => (n.side === "f" ? -SPAN * 0.85 : SPAN * 0.85)).strength((n) => (n.depth === 0 ? 0 : 0.03)))
  .force("y", d3.forceY(0).strength(0.035))
  .stop();
let simRunning = false;
function kick(a = 0.35) {
  sim.alpha(Math.max(sim.alpha(), a));
  if (!simRunning) { simRunning = true; sim.restart(); }
}
sim.on("end", () => { simRunning = false; });

function resetGraph() {
  G.nodes = []; G.links = []; G.byId.clear(); G.pending = []; G.path = null; G.catchUp = false;
  G.bundle = null; G.hoverChain = null;
  hovered = null;
  tip.node = null;
  $("#tooltip").hidden = true;
  // Drop requests queued for the old graph; keep finished pictures unless the cache is large.
  picQueue = [];
  for (const [k, r] of pics) if (r.state === "queued") pics.delete(k);
  if (pics.size > 2500) for (const [k, r] of pics) if (r.state !== "loading") pics.delete(k);
  sim.nodes([]); sim.force("link").links([]);
  goHome(600);
}

function graphRoot(title, side) {
  const n = { title, side, depth: 0, parent: null, kids: 0, live: true, born: performance.now(), x: side === "f" ? -SPAN : SPAN, y: 0 };
  n.fx = n.x; n.fy = 0;
  G.byId.set(title, n);
  G.nodes.push(n);
  wantPic(title, true);
  sim.nodes(G.nodes);
  kick(0.5);
}

function graphAdd(title, parentTitle, side, depth) {
  if (G.byId.has(title)) return;
  const parent = G.byId.get(parentTitle);
  if (!parent) return;
  const cap = depth <= 1 ? 48 : depth === 2 ? 5 : 3;
  if (parent.kids >= cap || G.byId.size >= MAX_NODES) return;
  parent.kids++;
  const n = { title, side, depth, parent, kids: 0, live: false };
  G.byId.set(title, n);
  G.pending.push(n);
}

// A redirect and its target are one article: both names map to one node.
function graphAlias(from, to, rename) {
  const n = G.byId.get(from);
  if (!n || G.byId.has(to)) return;
  G.byId.set(to, n);
  if (rename) n.title = to;
}

function spawn(n) {
  const p = n.parent;
  const a = Math.random() * Math.PI * 2;
  n.x = p.x + Math.cos(a) * 12;
  n.y = p.y + Math.sin(a) * 12;
  n.born = performance.now();
  n.live = true;
  G.nodes.push(n);
  G.links.push({ source: p, target: n });
  wantPic(n.title);
}

function drain(all = false) {
  if (!G.pending.length) return;
  const rate = G.catchUp ? 14 : 3;
  const k = all ? G.pending.length : Math.min(G.pending.length, rate + ((G.pending.length / 14) | 0));
  const batch = G.pending.splice(0, k);
  batch.forEach(spawn);
  if (!all) blip(batch[0].side, batch[0].depth);
  sim.nodes(G.nodes);
  sim.force("link").links(G.links);
  kick(0.3);
}

function graphRevealPath(chain) {
  drain(true);
  const nodes = [];
  chain.forEach((c, i) => {
    let n = G.byId.get(c.title);
    if (!n || nodes.includes(n)) {
      const prev = nodes[i - 1] || G.nodes[0];
      n = { title: c.title, side: c.side, depth: 9, parent: prev, kids: 0, live: true,
            born: performance.now(), x: prev.x + 20, y: prev.y + 20 };
      G.byId.set(c.title, n);
      G.nodes.push(n);
    }
    n.onPath = true;
    n.pathFrom = radius({ depth: n.depth });
    wantPic(n.title, true);
    nodes.push(n);
  });
  sim.nodes(G.nodes);
  G.path = nodes;
  G.pathAt = performance.now();

  // Glide the chain onto a straight line between the two roots.
  const start = nodes.map((n) => [n.x, n.y]);
  const m = nodes.length - 1;
  const target = nodes.map((_, i) => (m === 0 ? [0, 0] : [-SPAN + (2 * SPAN * i) / m, 0]));
  if (m === 0) { nodes[0].fx = 0; nodes[0].fy = 0; }
  const timer = d3.timer((el) => {
    const u = d3.easeCubicInOut(Math.min(1, el / (reduceMotion ? 1 : 1400)));
    nodes.forEach((n, i) => {
      n.fx = start[i][0] + (target[i][0] - start[i][0]) * u;
      n.fy = start[i][1] + (target[i][1] - start[i][1]) * u;
    });
    kick(0.2);
    if (u >= 1) timer.stop();
  });
  chime(Math.max(2, nodes.length));
  goHome(1400);
  // Start reading the articles now so hovering the chain is instant.
  setTimeout(() => nodes.forEach((n, i) => nodes[i + 1] && linkWhy(n.title, nodes[i + 1].title)), 1500);
}

function ensureNode(title, near, side) {
  let n = G.byId.get(title);
  if (n) return n;
  n = { title, side, depth: 9, parent: near, kids: 0, live: true, born: performance.now(),
        x: near.x + (Math.random() - 0.5) * 40, y: near.y + (Math.random() - 0.5) * 40 };
  G.byId.set(title, n);
  G.nodes.push(n);
  wantPic(title);
  return n;
}

// Lay every drawn shortest chain out in columns, one per click.
function graphShowBundle(Bd) {
  const L = Bd.L;
  const layers = Bd.shown.map((set, i) => [...set]
    .map((t) => ensureNode(t, G.nodes[i === L ? 1 : 0], i < L / 2 ? "f" : "b"))
    .sort((a, b) => Bd.through(i, b.title) - Bd.through(i, a.title)));

  // the main chain becomes the one drawn along the centre line
  const primary = Bd.primary.map((t, i) => layers[i].find((n) => n.title === t));
  G.nodes.forEach((n) => { n.onPath = false; n.inBundle = false; });
  primary.forEach((n) => { n.onPath = true; n.pathFrom ??= radius({ depth: n.depth }); });
  G.path = primary;

  const byTitle = layers.map((ns) => new Map(ns.map((n) => [n.title, n])));
  const targets = new Map();
  layers.forEach((ns, i) => {
    const x = -SPAN + (2 * SPAN * i) / L;
    const gap = Math.min(66, 560 / Math.max(1, ns.length));
    const rest = ns.filter((n) => n !== primary[i]);
    targets.set(primary[i], [x, 0]);
    rest.forEach((n, j) => targets.set(n, [x, gap * Math.ceil((j + 1) / 2) * (j % 2 ? -1 : 1)]));
    ns.forEach((n) => { n.inBundle = true; n.layer = i; n.through = Bd.through(i, n.title); });
  });
  const maxW = Math.max(...Bd.edges.map((e) => e.w));
  G.bundle = {
    data: Bd, visible: true, at: performance.now(), targets, maxW,
    edges: Bd.edges.map((e) => ({ a: byTitle[e.i].get(e.u), b: byTitle[e.i + 1].get(e.v), w: e.w })),
  };
  G.hoverChain = null;
  sim.nodes(G.nodes);
  glideBundle(true);
}

function glideBundle(show) {
  const B = G.bundle;
  const moving = [...B.targets.keys()].filter((n) => !n.onPath || show);
  const start = moving.map((n) => [n.x, n.y]);
  const to = moving.map((n) => (show ? B.targets.get(n) : null));
  if (!show) moving.forEach((n) => { if (!n.onPath && n.depth !== 0) { n.fx = null; n.fy = null; } });
  if (show) {
    const timer = d3.timer((el) => {
      const u = d3.easeCubicInOut(Math.min(1, el / (reduceMotion ? 1 : 1200)));
      moving.forEach((n, i) => {
        n.fx = start[i][0] + (to[i][0] - start[i][0]) * u;
        n.fy = start[i][1] + (to[i][1] - start[i][1]) * u;
      });
      kick(0.2);
      if (u >= 1) timer.stop();
    });
  }
  kick(0.4);
  goHome(1200);
}

function setBundleVisible(on) {
  const B = G.bundle;
  if (!B || B.visible === on) return;
  B.visible = on;
  B.at = performance.now();
  G.hoverChain = null;
  B.targets.forEach((_, n) => { if (!n.onPath) n.inBundle = on; });
  glideBundle(on);
}

/* ---------- view ---------- */
function layoutInfo() {
  const narrow = W <= 760;
  const panel = $("#panel").getBoundingClientRect();
  const left = narrow ? 0 : panel.right;
  const top = narrow ? panel.bottom : 0;
  const result = $("#result");
  const bottom = !result.hidden ? result.querySelector(".card").getBoundingClientRect().top - 8 : H;
  const availW = W - left, availH = bottom - top;
  const tall = G.bundle?.visible ? 700 : 560; // the bundle is laid out taller than a single chain
  const k = Math.max(0.3, Math.min(1.2, (availW - 60) / (2 * SPAN + 300), (availH - 40) / tall));
  return { x: left + availW / 2, y: top + availH / 2, k };
}
function homeTransform() {
  const { x, y, k } = layoutInfo();
  return d3.zoomIdentity.translate(x, y).scale(k);
}
function goHome(ms) {
  d3.select(canvas).transition().duration(reduceMotion ? 0 : ms).call(zoom.transform, homeTransform());
}

const zoom = d3.zoom()
  .scaleExtent([0.1, 8])
  .on("zoom", (e) => { view = e.transform; });
d3.select(canvas).call(zoom).on("dblclick.zoom", null);

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
}

/* ---------- drawing ---------- */
const ease = (t) => (reduceMotion ? 1 : popIn(Math.min(1, Math.max(0, t))));

// Current on-screen size of a node in world units, including its pop-in.
function sizeOf(n, now) {
  let r = radius(n);
  if (n.onPath && G.path && n.depth !== 0) r = n.pathFrom + (r - n.pathFrom) * ease((now - G.pathAt) / 700);
  if (n.inBundle && !n.onPath && G.bundle?.visible) r = 13 * ease((now - G.bundle.at) / 600);
  // keep the start, target and chain recognisable when zoomed far out (phones)
  if (n.depth === 0) r = Math.max(r, 21 / view.k);
  else if (n.onPath && G.path) r = Math.max(r, Math.min(15 / view.k, 36) * ease((now - G.pathAt) / 700));
  return r * ease((now - n.born) / 420);
}

function drawFace(n, r, face, now, big) {
  // a picture swells from a dot into place when it arrives
  const s = face ? ease((now - face.at) / 450) : 0;
  if (!face || s < 0.55) {
    ctx.beginPath();
    ctx.arc(n.x, n.y, r * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = COLORS[n.side];
    ctx.fill();
    if (!face) return;
  }
  const rr = r * Math.max(0.55, s);
  if (big && face.img) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(n.x, n.y, rr, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#e9e6df";
    ctx.fill();
    drawCover(ctx, face.img, n.x - rr, n.y - rr, rr * 2);
    ctx.restore();
  } else {
    ctx.drawImage(face.sprite, n.x - rr, n.y - rr, rr * 2, rr * 2);
  }
}

function draw(now) {
  drain();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!G.nodes.length) return;

  const k = view.k;
  const bundleOn = G.bundle?.visible;
  const dim = G.path ? Math.max(bundleOn ? 0.07 : 0.16, 1 - (now - G.pathAt) / 900) : 1;
  const active = run && !run.tEnd ? run.active : null;
  // visible world rectangle, for culling
  const [x0, y0] = view.invert([0, 0]);
  const [x1, y1] = view.invert([W, H]);
  const onScreen = (n, r) => n.x + r > x0 && n.x - r < x1 && n.y + r > y0 && n.y - r < y1;

  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(k, k);

  // links
  ctx.lineWidth = 1 / k;
  for (const side of ["f", "b"]) {
    ctx.beginPath();
    for (const l of G.links) {
      if (l.target.side !== side) continue;
      ctx.moveTo(l.source.x, l.source.y);
      ctx.lineTo(l.target.x, l.target.y);
    }
    ctx.strokeStyle = COLORS[side];
    ctx.globalAlpha = 0.2 * dim;
    ctx.stroke();
  }

  // ordinary nodes: newest (deepest) first so the inner ring sits on top
  const rings = { f: new Path2D(), b: new Path2D() };
  ctx.globalAlpha = dim;
  for (let i = G.nodes.length - 1; i >= 0; i--) {
    const n = G.nodes[i];
    if (n.onPath || n.depth === 0 || (bundleOn && n.inBundle)) continue;
    const r = sizeOf(n, now);
    if (r <= 0 || !onScreen(n, r)) continue;
    if (r * k < 2.2) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
      ctx.fillStyle = COLORS[n.side];
      ctx.fill();
      continue;
    }
    const face = faceOf(n);
    drawFace(n, r, face, now, r * k * dpr > SPRITE * 0.75);
    if (face) {
      rings[n.side].moveTo(n.x + r, n.y);
      rings[n.side].arc(n.x, n.y, r, 0, Math.PI * 2);
    }
  }
  ctx.lineWidth = 1.6 / k;
  for (const side of ["f", "b"]) {
    ctx.strokeStyle = COLORS[side];
    ctx.stroke(rings[side]);
  }

  // pages currently being fetched pulse
  if (active && active.size && !reduceMotion) {
    const pulse = 0.5 + 0.5 * Math.sin(now / 140);
    ctx.lineWidth = 1.6 / k;
    ctx.globalAlpha = 0.3 + 0.5 * pulse;
    for (const side of ["f", "b"]) {
      ctx.beginPath();
      for (const t of active) {
        const n = G.byId.get(t);
        if (!n || !n.live || n.side !== side) continue;
        const r = sizeOf(n, now) + 3 + 3 * pulse;
        ctx.moveTo(n.x + r, n.y);
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
      }
      ctx.strokeStyle = COLORS[side];
      ctx.stroke();
    }
  }

  // every shortest chain: gold routes, thicker where more chains share them
  if (bundleOn) {
    const B = G.bundle;
    const fade = Math.min(1, (now - B.at) / 900);
    ctx.strokeStyle = COLORS.path;
    for (const e of B.edges) {
      const f = Math.sqrt(e.w / B.maxW);
      ctx.globalAlpha = fade * (G.hoverChain ? 0.18 : 0.25 + 0.45 * f);
      ctx.lineWidth = (0.8 + 4 * f) / k;
      ctx.beginPath();
      ctx.moveTo(e.a.x, e.a.y);
      ctx.lineTo(e.b.x, e.b.y);
      ctx.stroke();
    }
  }

  // the chain line
  const P = G.hoverChain || G.path;
  if (P) {
    ctx.globalAlpha = Math.min(1, (now - G.pathAt) / 700);
    ctx.shadowColor = COLORS.path;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = COLORS.path;
    ctx.lineWidth = 3 / k;
    ctx.beginPath();
    P.forEach((n, i) => (i ? ctx.lineTo(n.x, n.y) : ctx.moveTo(n.x, n.y)));
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // roots and chain members, drawn large with their full-resolution picture
  ctx.globalAlpha = 1;
  const heroes = G.nodes.filter((n) => n.depth === 0 || n.onPath || (bundleOn && n.inBundle));
  // hovered chain on top of the rest of the bundle
  if (G.hoverChain) heroes.sort((a, b) => G.hoverChain.includes(a) - G.hoverChain.includes(b));
  for (const n of heroes) {
    const r = sizeOf(n, now);
    if (r <= 0) continue;
    const ring = n.depth === 0 ? COLORS[n.side] : COLORS.path;
    ctx.globalAlpha = G.hoverChain && !G.hoverChain.includes(n) ? 0.45 : 1;
    ctx.beginPath();
    ctx.arc(n.x, n.y, r + 4 / k, 0, Math.PI * 2);
    ctx.fillStyle = "#0a0c10";
    ctx.fill();
    if (n.depth === 0 && !reduceMotion) {
      ctx.shadowColor = ring;
      ctx.shadowBlur = 22;
    }
    ctx.beginPath();
    ctx.arc(n.x, n.y, r + 1.5 / k, 0, Math.PI * 2);
    ctx.fillStyle = ring;
    ctx.fill();
    ctx.shadowBlur = 0;
    drawFace(n, r, faceOf(n), now, true);
  }
  ctx.globalAlpha = 1;

  // a spark travelling the chain
  if (P && P.length > 1 && !reduceMotion) {
    const u = ((now - G.pathAt) / 650) % (P.length - 1 + 0.8);
    const i = Math.floor(u);
    if (i < P.length - 1) {
      const f = u - i, a = P[i], b = P[i + 1];
      const ra = sizeOf(a, now), rb = sizeOf(b, now);
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      // travel only along the visible stretch of line between the two pictures
      const t = (ra + (d - ra - rb) * f) / d;
      ctx.beginPath();
      ctx.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 3.5 / Math.sqrt(k), 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.shadowColor = COLORS.path;
      ctx.shadowBlur = 18;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  if (hovered) {
    ctx.beginPath();
    ctx.arc(hovered.x, hovered.y, sizeOf(hovered, now) + 3 / k, 0, Math.PI * 2);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2 / k;
    ctx.stroke();
  }
  ctx.restore();

  // labels, in screen space so they stay crisp at any zoom
  ctx.globalAlpha = 1;
  const labels = []; // [node, alpha, strong, below]
  if (P) {
    P.forEach((n) => labels.push([n, 1, true, true]));
    if (bundleOn && !G.hoverChain) {
      const room = Math.min(66, 560 / 9) * k > 34;
      if (room) heroes.forEach((n) => { if (!P.includes(n) && n.depth !== 0) labels.push([n, 0.8, false, true]); });
    }
  }
  else {
    heroes.forEach((n) => labels.push([n, 1, true, true]));
    // briefly name the newest arrivals so the growth reads as real pages
    let shown = 0;
    for (let i = G.nodes.length - 1; i >= 0 && shown < 5; i--) {
      const n = G.nodes[i], age = Math.max(0, now - n.born);
      if (age > 1600) break;
      if (n.depth === 0) continue;
      labels.push([n, 1 - age / 1600, false, false]);
      shown++;
    }
  }
  if (hovered && !labels.some((l) => l[0] === hovered)) labels.push([hovered, 1, true, false]);

  ctx.lineJoin = "round";
  for (const [n, a, strong, below] of labels) {
    const x = view.applyX(n.x), y = view.applyY(n.y);
    const r = sizeOf(n, now) * k;
    ctx.font = strong ? "600 13px ui-sans-serif, system-ui, sans-serif" : "12px ui-sans-serif, system-ui, sans-serif";
    ctx.globalAlpha = a;
    ctx.textAlign = below ? "center" : "left";
    ctx.textBaseline = below ? "top" : "middle";
    const tx = below ? x : x + r + 6;
    const ty = below ? y + r + 8 : y;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(10,12,16,.9)";
    const text = strong || n.title.length <= 24 ? n.title : n.title.slice(0, 22) + "…";
    ctx.strokeText(text, tx, ty);
    ctx.fillStyle = strong ? "#f4f1ea" : "#c9ccd3";
    ctx.fillText(text, tx, ty);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

function frame() {
  // performance.now() rather than the rAF timestamp, which can trail the
  // birth times stamped on nodes and make ages negative.
  draw(performance.now());
  if (run) updateStats(run);
  requestAnimationFrame(frame);
}

/* ---------- pointer ---------- */
function nodeAt(cx, cy) {
  const [x, y] = view.invert([cx, cy]);
  const now = performance.now();
  let best = null, bestD = Infinity;
  for (const n of G.nodes) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < sizeOf(n, now) + 4 / view.k && d < bestD) { best = n; bestD = d; }
  }
  return best;
}

// Which chain a node is being read as part of: the one under the pointer,
// the main chain, or (in the bundle) the busiest chain through it.
function chainFor(n) {
  if (G.hoverChain?.includes(n)) return G.hoverChain;
  if (G.path?.includes(n)) return G.path;
  if (G.bundle?.visible && n.inBundle) {
    const B = G.bundle, Bd = B.data;
    const titles = Bd.chainThrough(n.layer, n.title);
    const nodes = titles.map((t, j) => [...B.targets.keys()].find((m) => m.layer === j && m.title === t) || G.byId.get(t));
    if (nodes.every(Boolean)) return (G.hoverChain = nodes);
  }
  return null;
}

function whyBlock(label, rec) {
  const v = rec.value;
  let body;
  if (rec.state === "loading") body = `<q class="loading">reading the article…</q>`;
  else if (!v) body = `<q class="muted">The link is recorded but not in the visible text; it usually comes from a template.</q>`;
  else if (v.kind === "navbox") body = `<q class="muted">Listed in the ${v.box ? `“${esc(v.box)}”` : "navigation"} box at the bottom of the article.</q>`;
  else if (v.kind === "ref") body = `<q class="muted">Only cited as a source: …${esc(v.before.slice(-80))}<mark>${esc(v.link)}</mark>${esc(v.after.slice(0, 80))}…</q>`;
  else body = `<q>${v.label ? `<i>${esc(v.label)}:</i> ` : ""}${v.cutStart ? "…" : ""}${esc(v.before)}<mark>${esc(v.link)}</mark>${esc(v.after)}${v.cutEnd ? "…" : ""}</q>`;
  return `<div class="why"><span>${label}</span>${body}</div>`;
}

const tip = { node: null, x: 0, y: 0, pointer: "mouse" };

function showTip(n, x, y) {
  const el = $("#tooltip");
  tip.node = n; tip.x = x; tip.y = y;
  if (!n) { el.hidden = true; return; }
  const chain = chainFor(n);
  const rec = pics.get(picKey(n.title));
  const pic = rec?.thumb
    ? `<img src="${esc(rec.thumb)}" alt="">`
    : `<span class="letter">${esc([...n.title][0] || "?")}</span>`;

  let where;
  if (chain) where = n.through && G.bundle?.visible
    ? `on ${fmt(n.through)} of ${fmt(G.bundle.data.total)} chains`
    : `step ${chain.indexOf(n)} of ${chain.length - 1}`;
  else where = n.side === "f"
    ? (n.depth === 0 ? "start" : `${n.depth} ${n.depth === 1 ? "click" : "clicks"} from the start`)
    : (n.depth === 0 ? "target" : `${n.depth} ${n.depth === 1 ? "click" : "clicks"} from the target`);

  let why = "";
  if (chain) {
    const i = chain.indexOf(n), prev = chain[i - 1], next = chain[i + 1];
    if (prev) why += whyBlock(`In <b>${esc(prev.title)}</b>`, linkWhy(prev.title, n.title));
    if (next) why += whyBlock(`Leads on to <b>${esc(next.title)}</b>`, linkWhy(n.title, next.title));
  }
  const open = tip.pointer === "mouse" ? "click to open" : "tap again to open";
  el.innerHTML = `<div class="tip-head">${pic}<div><b>${esc(n.title)}</b>${rec?.desc ? `<em>${esc(rec.desc)}</em>` : ""}` +
    `<small>${where} · ${open}</small></div></div>${why}`;
  el.querySelector(".letter")?.style.setProperty("--h", hue(n.title));
  el.classList.toggle("wide", !!why);
  el.hidden = false;
  moveTip(x, y);
}

function moveTip(x, y) {
  const el = $("#tooltip");
  tip.x = x; tip.y = y;
  if (W <= 760) { el.style.left = ""; el.style.top = ""; el.classList.add("sheet"); return; }
  el.classList.remove("sheet");
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = Math.max(8, x + 16 + w > W - 8 ? x - 16 - w : x + 16) + "px";
  el.style.top = Math.max(8, Math.min(y + 16, H - h - 8)) + "px";
}

// Called when a link sentence finishes loading.
function refreshTip() { if (tip.node && !$("#tooltip").hidden) showTip(tip.node, tip.x, tip.y); }

function setHover(n) {
  if (n !== hovered && !(n && G.hoverChain?.includes(n))) G.hoverChain = null;
  hovered = n;
  canvas.classList.toggle("pointer", !!n);
}

canvas.addEventListener("pointerdown", (e) => { tip.pointer = e.pointerType; });
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  tip.pointer = "mouse";
  const n = nodeAt(e.clientX, e.clientY);
  if (n === tip.node && n) { moveTip(e.clientX, e.clientY); return; }
  setHover(n);
  showTip(n, e.clientX, e.clientY);
});
canvas.addEventListener("pointerleave", (e) => {
  if (e.pointerType !== "mouse") return;
  setHover(null);
  showTip(null);
});
canvas.addEventListener("click", (e) => {
  const n = nodeAt(e.clientX, e.clientY);
  // on touch, the first tap previews and the second opens
  if (tip.pointer !== "mouse" && n !== tip.node) { setHover(n); showTip(n, e.clientX, e.clientY); return; }
  if (n) window.open(wikiURL(n.title), "_blank", "noopener");
});

/* ---------------------------------------------------------------------
   UI
   --------------------------------------------------------------------- */
function setRunning(on) {
  document.body.classList.toggle("running", on);
  document.body.classList.toggle("done", !on);
  const go = $("#go");
  go.textContent = on ? "Stop" : "Find path";
  go.classList.toggle("stop", on);
  $("#status").hidden = false;
}

function setStatus(html, error = false) {
  const el = $("#statusText");
  el.innerHTML = html;
  el.classList.toggle("error", error);
}

function updateStats(R) {
  const t = ((R.tEnd || performance.now()) - R.t0) / 1000;
  $("#sReq").textContent = fmt(net.requests - R.req0);
  $("#sTime").textContent = t.toFixed(1) + "s";
  $("#sF").textContent = fmt(R.F.size);
  $("#sB").textContent = fmt(R.B.size);
  $("#sDepth").textContent = `${R.Fd} · ${R.Bd}`;
  const wait = net.pausedUntil - Date.now();
  const rate = $("#sRate");
  rate.textContent = wait > 0 ? `paused ${Math.ceil(wait / 1000)}s` : `${windowUsed()}/${net.perWindow} a min`;
  rate.classList.toggle("warn", wait > 0);
  if (R.exhaustive && !R.tEnd) {
    // rough time left: remaining requests at the current pace, plus any pause
    const left = Math.max(0, R.lvlTotal - R.lvlDone) * (R.unit === "link checks" ? 1 : 1.1);
    const secs = secondsFor(left);
    const eta = secs < 8 ? "" : secs < 90 ? ` · about ${Math.ceil(secs / 10) * 10}s left` : ` · about ${Math.round(secs / 60)} min left`;
    const html = `<span class="dot p"></span> Finishing the round to catch every meeting point: ` +
      `<b>${fmt(Math.max(0, R.lvlDone))}</b> of ${fmt(R.lvlTotal)} ${R.unit}${eta}` +
      (wait > 1000 ? `<br><span class="muted">Wikipedia asked us to slow down, so this is pausing for ${Math.ceil(wait / 1000)}s.</span>` : "…");
    if (R.statusHTML !== html) setStatus((R.statusHTML = html));
  }
  const p = R.tEnd ? (R.found ? 100 : 0) : R.lvlTotal ? Math.min(100, (100 * R.lvlDone) / R.lvlTotal) : 0;
  $("#progress").style.width = p + "%";
  const live = G.nodes.length, seen = R.F.size + R.B.size;
  $("#shown").textContent = live ? `drawing ${fmt(live)} of ${fmt(seen)} pages` : "";
}

function showResult(R, chain) {
  const box = $("#result");
  if (!R) { box.hidden = true; return; }
  const k = chain.length - 1;
  const Bn = R.bundle;
  $("#resultTitle").innerHTML = k === 0
    ? "Same article"
    : Bn && G.bundle?.visible
      ? `<span>${fmt(Bn.total)}</span> different ${k}-click ${Bn.total === 1 ? "chain" : "chains"}`
      : `<span>${k}</span> ${k === 1 ? "click" : "clicks"} apart`;
  $("#chain").innerHTML = chain
    .map((c, i) => `<a href="${wikiURL(c.title)}" target="_blank" rel="noopener" class="${i === 0 ? "s" : i === k ? "e" : ""}">` +
      `<span class="pic" data-title="${esc(c.title)}"></span>${esc(c.title)}</a>`)
    .join('<span class="arrow">→</span>');
  // (custom properties set via CSSOM: the CSP forbids inline style attributes)
  document.querySelectorAll("#chain a").forEach((a, i) => a.style.setProperty("--i", i));
  paintPills();
  const secs = ((R.tEnd - R.t0) / 1000).toFixed(1);
  let note = R.cached
    ? `From the shared cache: first found ${ago(R.cached.created)}, when it took ${R.cached.stats.secs.toFixed(0)}s and ${fmt(R.cached.stats.reqs)} requests.`
    : `Explored ${fmt(R.F.size + R.B.size)} pages with ${fmt(net.requests - R.req0)} API requests in ${secs}s.`;
  if (Bn && G.bundle?.visible) {
    const drawn = Bn.shown.reduce((a, s, i) => a + (i > 0 && i < Bn.L ? s.size : 0), 0);
    note = Bn.hub && Bn.hub.count > 1 && Bn.hub.count < Bn.total
      ? `${fmt(Bn.hub.count)} of them go through ${Bn.hub.title}. `
      : "";
    note += drawn >= Bn.middle
      ? `${fmt(Bn.middle)} different ${Bn.middle === 1 ? "page sits" : "pages sit"} in the middle.`
      : `${fmt(Bn.middle)} different pages sit in the middle; drawing the ${fmt(drawn)} busiest.`;
    if (Bn.stopped) note += " Stopped early, so there may be more.";
    if (Bn.cached) note += " Loaded from the shared cache.";
  }
  if (R.truncated && !Bn) note += " A few heavily-linked pages were sampled rather than read in full, so a shorter chain through them is possible, though uncommon.";
  $("#resultNote").textContent = note;

  const touch = matchMedia("(hover: none)").matches;
  $("#resultHint").textContent = k > 0
    ? `${touch ? "Tap" : "Hover"} a picture on the chain to read the sentence behind each link.`
    : "";
  const btn = $("#allChains");
  btn.hidden = k < 2;
  btn.disabled = false;
  btn.textContent = !Bn ? `Find every ${k}-click chain`
    : G.bundle?.visible ? "Show just one" : `Show all ${fmt(Bn.total)}`;
  $("#runLive").hidden = !R.cached;
  box.hidden = false;
}

// Fill each chain pill with its article picture once it has loaded.
function paintPills() {
  for (const el of document.querySelectorAll("#chain .pic:not(.done)")) {
    const t = el.dataset.title;
    const rec = pics.get(picKey(t));
    if (!rec || (rec.state !== "ready" && rec.state !== "none")) continue;
    el.classList.add("done");
    if (rec.thumb) {
      const img = new Image();
      img.alt = "";
      img.src = rec.thumb;
      el.append(img);
    } else {
      el.textContent = [...t][0] || "?";
      el.style.setProperty("--h", hue(t));
      el.classList.add("letter");
    }
  }
}

function writeHash(a, b) {
  const h = new URLSearchParams({ from: a, to: b });
  if (lang !== "en") h.set("lang", lang);
  history.replaceState(null, "", "#" + h.toString());
}

/* ---------- autocomplete ---------- */
function autocomplete(input) {
  const list = input.parentElement.querySelector(".suggest");
  let timer, ctrl, items = [], sel = -1;

  const hide = () => { list.hidden = true; sel = -1; };
  const render = () => {
    list.innerHTML = items.map((it, i) =>
      `<li data-i="${i}" class="${i === sel ? "sel" : ""}">${esc(it.title)}${it.description ? `<small>${esc(it.description)}</small>` : ""}</li>`).join("");
    list.hidden = !items.length;
  };
  const choose = (i) => { input.value = items[i].title; hide(); };

  async function fetchSuggestions() {
    const q = input.value.trim();
    if (!q) return hide();
    ctrl?.abort();
    ctrl = new AbortController();
    try {
      const u = apiURL({ action: "query", generator: "prefixsearch", gpssearch: q, gpslimit: 7, gpsnamespace: 0, prop: "description", redirects: 1 });
      const j = await (await fetch(u, { signal: ctrl.signal })).json();
      items = (j.query?.pages || []).sort((a, b) => a.index - b.index);
      sel = -1;
      if (document.activeElement === input) render();
    } catch { /* ignore aborted/failed suggestion requests */ }
  }

  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(fetchSuggestions, 160); });
  input.addEventListener("keydown", (e) => {
    if (list.hidden) return;
    if (e.key === "ArrowDown") { sel = (sel + 1) % items.length; render(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = (sel - 1 + items.length) % items.length; render(); e.preventDefault(); }
    else if (e.key === "Enter" && sel >= 0) { choose(sel); e.preventDefault(); }
    else if (e.key === "Escape") hide();
  });
  input.addEventListener("blur", () => setTimeout(hide, 120));
  list.addEventListener("mousedown", (e) => {
    const li = e.target.closest("li");
    if (li) { e.preventDefault(); choose(+li.dataset.i); }
  });
}

/* ---------- wiring ---------- */
function start() {
  const a = $("#from").value.trim(), b = $("#to").value.trim();
  if (a && b) search(a, b);
}

$("#form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (run && !run.tEnd) { run.ctrl.abort(); return; }
  start();
});
$("#swap").addEventListener("click", () => {
  const f = $("#from"), t = $("#to");
  [f.value, t.value] = [t.value, f.value];
});
$("#lang").addEventListener("change", (e) => { lang = e.target.value; });
$("#random").addEventListener("click", async () => {
  const btn = $("#random");
  btn.disabled = true;
  try {
    const j = await api({ action: "query", list: "random", rnnamespace: 0, rnlimit: 2 }, new AbortController().signal);
    const [a, b] = j.query.random.map((r) => r.title);
    $("#from").value = a;
    $("#to").value = b;
    start();
  } catch (e) {
    setRunning(false);
    setStatus(esc(e.message), true);
  } finally {
    btn.disabled = false;
  }
});
$("#examples").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  $("#from").value = b.dataset.from;
  $("#to").value = b.dataset.to;
  start();
});
$("#runLive").addEventListener("click", () => run && search(run.a, run.b, { live: true }));
$("#allChains").addEventListener("click", () => {
  if (!run?.bundle) return findAllChains();
  setBundleVisible(!G.bundle.visible);
  showResult(run, run.bundle.primary.map((t) => ({ title: t })));
});
$("#share").addEventListener("click", async () => {
  const btn = $("#share");
  try { await navigator.clipboard.writeText(location.href); btn.textContent = "Copied"; }
  catch { btn.textContent = "Copy failed"; }
  setTimeout(() => (btn.textContent = "Copy link"), 1500);
});

$("#sound").addEventListener("click", () => setSound(!sound.on));
$("#recenter").addEventListener("click", () => goHome(600));

// Audio can only start after a user gesture.
const unlock = () => { if (sound.on) audio(); };
window.addEventListener("pointerdown", unlock, { capture: true });
window.addEventListener("keydown", unlock, { capture: true });

document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName);
  if (e.key === "Escape") {
    if (run && !run.tEnd) run.ctrl.abort();
    if (typing) document.activeElement.blur();
    return;
  }
  if (typing) return;
  const key = e.key.toLowerCase();
  if (key === "r") $("#random").click();
  else if (key === "m") setSound(!sound.on);
  else if (key === "f") goHome(600);
  else if (key === "a" && run?.chain && !$("#allChains").hidden && !$("#allChains").disabled) $("#allChains").click();
  else if (e.key === "/") { e.preventDefault(); $("#from").select(); }
  else return;
  e.preventDefault();
});

setSound(sound.on);
autocomplete($("#from"));
autocomplete($("#to"));

window.addEventListener("resize", () => { resize(); view = homeTransform(); d3.select(canvas).call(zoom.transform, view); });
resize();
d3.select(canvas).call(zoom.transform, homeTransform());
requestAnimationFrame(frame);

// Deep links: #from=A&to=B&lang=xx
(() => {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("lang")) {
    lang = h.get("lang");
    const sel = $("#lang");
    if (![...sel.options].some((o) => o.value === lang)) sel.add(new Option(lang, lang));
    sel.value = lang;
  }
  if (h.get("from") && h.get("to")) {
    $("#from").value = h.get("from");
    $("#to").value = h.get("to");
    start();
  }
})();
