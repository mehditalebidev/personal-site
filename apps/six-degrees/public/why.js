"use strict";

/* =====================================================================
   Why does article A link to article B?
   Fetch A's rendered HTML, find the link to B (or to any redirect to B),
   and quote the sentence around it. Loaded before app.js; only called
   at runtime, so it can use api(), lang and refreshTip() from there.
   ===================================================================== */

const whyPages = new Map();     // `${lang}:${title}` -> Promise<Element|null>
const whyRedirects = new Map(); // `${lang}:${title}` -> Promise<Set<string>>
const whyCache = new Map();     // `${lang}:${a}\n${b}` -> { state, value }

const ucfirst = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const squash = (t) => t.replace(/\s+/g, " ");

// Look up (and start fetching, once) the quote for the link a -> b.
function linkWhy(a, b) {
  const key = `${lang}:${a}\n${b}`;
  let rec = whyCache.get(key);
  if (!rec) {
    rec = { state: "loading", value: null };
    whyCache.set(key, rec);
    findWhy(a, b, lang)
      .then((v) => { rec.value = v; })
      .catch(() => { rec.value = null; })
      .finally(() => { rec.state = "ready"; refreshTip(); });
  }
  return rec;
}

async function findWhy(a, b, l) {
  const [root, targets] = await Promise.all([pageRoot(a, l), redirectsTo(b, l)]);
  if (!root) return null;
  const hit = pickAnchor(root, targets);
  return hit ? describeAnchor(hit.a, hit.rank) : null;
}

function pageRoot(title, l) {
  const key = `${l}:${title}`;
  if (!whyPages.has(key)) {
    if (whyPages.size > 24) whyPages.delete(whyPages.keys().next().value);
    whyPages.set(key, api({
      action: "parse", page: title, prop: "text", redirects: 1,
      disableeditsection: 1, disablelimitreport: 1,
    }, undefined, { lang: l, count: false }).then((j) => {
      // DOMParser documents are inert: no scripts run, no images load.
      // Strip inline styles first: parsed documents inherit this page's CSP,
      // which would log a violation for every style attribute.
      const html = (j.parse?.text || "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/\sstyle="[^"]*"/gi, "");
      const doc = new DOMParser().parseFromString(html, "text/html");
      doc.querySelectorAll("sup.reference, .mw-ref, style, link, .mw-editsection, .navbar, .noprint.Inline-Template, .mw-cite-backlink")
        .forEach((e) => e.remove());
      return doc.querySelector(".mw-parser-output") || doc.body;
    }).catch(() => null));
  }
  return whyPages.get(key);
}

function redirectsTo(title, l) {
  const key = `${l}:${title}`;
  if (!whyRedirects.has(key)) {
    whyRedirects.set(key, api({
      action: "query", prop: "redirects", titles: title, rdprop: "title", rdnamespace: 0, rdlimit: "max",
    }, undefined, { lang: l, count: false })
      .then((j) => new Set([title, ...(j.query?.pages?.[0]?.redirects || []).map((r) => r.title)].map(ucfirst)))
      .catch(() => new Set([ucfirst(title)])));
  }
  return whyRedirects.get(key);
}

function hrefTitle(a) {
  const m = (a.getAttribute("href") || "").match(/^(?:\.\/|\/wiki\/)([^?#]+)/);
  if (!m) return null;
  try { return ucfirst(decodeURIComponent(m[1]).replace(/_/g, " ")); } catch { return null; }
}

// Lower is better: running prose beats lists, infoboxes, tables and nav boxes.
function rankOf(a) {
  if (a.closest(".references, .reflist, .refbegin, cite")) return 6;
  if (a.closest(".hatnote, .dablink")) return 5;
  if (a.closest(".navbox, .vertical-navbox, .sidebar, .portal, .metadata, .sistersitebox")) return 4;
  if (a.closest(".infobox, [class*='infobox']")) return 2;
  if (a.closest("figcaption, .thumbcaption, .gallerytext")) return 2;
  if (a.closest("table")) return 3;
  if (a.closest("p")) return 0;
  if (a.closest("li, dd")) return 1;
  return 3;
}

function pickAnchor(root, targets) {
  let best = null, bestRank = 9;
  for (const a of root.querySelectorAll("a[href]")) {
    const t = hrefTitle(a);
    if (!t || !targets.has(t)) continue;
    const r = rankOf(a);
    if (r < bestRank) { best = a; bestRank = r; if (r === 0) break; }
  }
  return best && { a: best, rank: bestRank };
}

const ABBREV = /(?:^|[\s(])(?:[A-Z]|c|ca|St|Mt|Ft|Mr|Mrs|Ms|Dr|Jr|Sr|Prof|Gen|Col|Lt|Sgt|vs|No|approx|etc|e\.g|i\.e|U\.S|U\.K)$/;

function describeAnchor(a, rank) {
  const link = squash(a.textContent).trim();
  if (rank === 4) {
    const box = a.closest(".navbox, .vertical-navbox, .sidebar, .portal, .metadata, .sistersitebox");
    const name = squash(box?.querySelector(".navbox-title, .sidebar-title, th")?.textContent || "").trim();
    return { kind: "navbox", box: name, link };
  }

  const block = a.closest("p, li, dd, td, th, figcaption, .thumbcaption, .gallerytext, .hatnote") || a.parentElement;
  const text = block.textContent;
  const range = a.ownerDocument.createRange();
  range.setStart(block, 0);
  range.setEndBefore(a);
  const start = range.toString().length;
  const end = start + a.textContent.length;

  // Sentence boundaries: ., ! or ? (plus closing quotes) followed by space and
  // not by a lowercase letter, skipping common abbreviations; or a CJK full stop.
  let s = 0, e = text.length;
  const re = /[.!?]["'”’)\]]*\s+|。/g;
  for (let m; (m = re.exec(text));) {
    const cut = m.index + m[0].length;
    if (m[0] !== "。") {
      if (/[a-z]/.test(text.charAt(cut))) continue;
      if (text.charAt(m.index) === "." && ABBREV.test(text.slice(Math.max(0, m.index - 8), m.index))) continue;
    }
    if (cut <= start) s = cut;
    else if (m.index >= end) { e = m.index + m[0].trimEnd().length; break; }
  }

  let before = squash(text.slice(s, start)).trimStart();
  let after = squash(text.slice(end, e)).trimEnd();
  let cutStart = false, cutEnd = false;
  if (before.length > 160) { before = before.slice(before.indexOf(" ", before.length - 150) + 1); cutStart = true; }
  if (after.length > 160) { after = after.slice(0, after.lastIndexOf(" ", 150)); cutEnd = true; }

  // Bare list items and table cells say little on their own: name the row or section.
  let label = "";
  if (rank === 2) label = squash(a.closest("tr")?.querySelector("th")?.textContent || "").trim();
  else if (rank !== 0 || (before + after).trim().length < 25) label = sectionOf(a);
  const kind = rank === 6 ? "ref" : rank === 2 ? "infobox" : "text";
  return { kind, label, before, link, after, cutStart, cutEnd };
}

// The heading of the section an element sits in, if any.
function sectionOf(el) {
  const root = el.closest(".mw-parser-output") || el.ownerDocument.body;
  let top = el;
  while (top.parentElement && top.parentElement !== root) top = top.parentElement;
  for (let n = top; n; n = n.previousElementSibling) {
    const h = n.matches("h2, h3, h4") ? n : n.matches(".mw-heading") ? n.querySelector("h2, h3, h4") : null;
    if (h) return squash(h.textContent).trim();
  }
  return "";
}
