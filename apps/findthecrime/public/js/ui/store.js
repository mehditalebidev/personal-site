// Per-viewer progress in localStorage. Every access is guarded: the game works without storage.

const KEY = (id) => `ftc:case:${id}`;

export function freshState() {
  return {
    trace: [],
    crossed: { places: [], lines: [] },
    marks: {},
    struck: [],
    raids: [],
    outcome: null, // null | 'solved' | 'cold'
    elapsed: 0,
  };
}

export function load(id) {
  try {
    const raw = localStorage.getItem(KEY(id));
    if (!raw) return freshState();
    const s = JSON.parse(raw);
    const f = freshState();
    return { ...f, ...s, crossed: { ...f.crossed, ...s.crossed } };
  } catch {
    return freshState();
  }
}

export function save(id, state) {
  try {
    localStorage.setItem(KEY(id), JSON.stringify(state));
  } catch {
    /* storage unavailable: progress lives only in memory */
  }
}

export function clear(id) {
  try {
    localStorage.removeItem(KEY(id));
  } catch {
    /* ignore */
  }
}

export function getPref(name, fallback) {
  try {
    const v = localStorage.getItem(`ftc:pref:${name}`);
    return v == null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}

export function setPref(name, value) {
  try {
    localStorage.setItem(`ftc:pref:${name}`, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}
