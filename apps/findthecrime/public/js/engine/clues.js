// Clue kinds: each is a true statement about the killer's timed route.
//
//   test(route, clue, ctx)    -> does the complete route satisfy the clue?
//   prune(partial, clue, ctx) -> false when no extension of `partial` can satisfy it
//                                (optional, only for speed; must never cut a valid route)
//   refs(clue, ctx)           -> { places, lines } the clue talks about (map highlighting)
//   family                    -> card illustration / micro-label
//   fields                    -> required fields and their types (validation)

import { toMin } from './route.js';

const inWindow = (t, clue) =>
  (clue.from == null || t >= toMin(clue.from)) && (clue.to == null || t <= toMin(clue.to));

const stopCovers = (stop, t) => stop.arrive <= t && t <= stop.depart;

const linesOfMode = (ctx, mode) => [...ctx.lines.values()].filter((l) => l.mode === mode).map((l) => l.id);

const count = (legs, mode) => legs.filter((l) => l.mode === mode).length;

export const CLUE_KINDS = {
  seen_at: {
    family: 'camera',
    fields: { place: 'place', time: 'time' },
    test: (r, c) => r.stops.some((s) => s.place === c.place && stopCovers(s, toMin(c.time))),
    prune: (p, c) => {
      const t = toMin(c.time);
      const last = p.stops[p.stops.length - 1];
      if (last.arrive <= t) return true; // still possible later or right here
      return p.stops.slice(0, -1).some((s) => s.place === c.place && stopCovers(s, t));
    },
    refs: (c) => ({ places: [c.place], lines: [] }),
  },

  not_seen: {
    family: 'witness',
    fields: { place: 'place' },
    test: (r, c) =>
      !r.stops.some((s) => s.place === c.place && (c.from == null && c.to == null
        ? true
        : overlaps(s, c))),
    prune: (p, c) => (c.from != null || c.to != null) || !p.stops.some((s) => s.place === c.place),
    refs: (c) => ({ places: [c.place], lines: [] }),
  },

  visited: {
    family: 'witness',
    fields: { place: 'place' },
    test: (r, c) => r.stops.some((s) => s.place === c.place),
    refs: (c) => ({ places: [c.place], lines: [] }),
  },

  not_hideout: {
    family: 'evidence',
    fields: { place: 'place' },
    test: (r, c) => r.hideout !== c.place,
    refs: (c) => ({ places: [c.place], lines: [] }),
  },

  used_line: {
    family: 'camera',
    fields: { line: 'line' },
    test: (r, c) => r.legs.some((l) => l.line === c.line),
    refs: (c) => ({ places: [], lines: [c.line] }),
  },

  line_closed: {
    family: 'service',
    fields: { line: 'line' },
    test: (r, c) => !r.legs.some((l) => l.line === c.line && inWindow(l.depart, c)),
    prune: (p, c) => !p.legs.some((l) => l.line === c.line && inWindow(l.depart, c)),
    refs: (c) => ({ places: [], lines: [c.line] }),
  },

  mode: {
    family: 'witness',
    fields: { mode: 'mode', used: 'bool' },
    test: (r, c) => (count(r.legs, c.mode) > 0) === c.used,
    prune: (p, c) => c.used || count(p.legs, c.mode) === 0,
    refs: (c, ctx) => ({ places: [], lines: linesOfMode(ctx, c.mode) }),
  },

  mode_count: {
    family: 'evidence',
    fields: { mode: 'mode', n: 'int' },
    test: (r, c) => count(r.legs, c.mode) === c.n,
    prune: (p, c) => count(p.legs, c.mode) <= c.n,
    refs: (c, ctx) => ({ places: [], lines: linesOfMode(ctx, c.mode) }),
  },

  leg_count: {
    family: 'trail',
    fields: { n: 'int' },
    test: (r, c) => r.legs.length === c.n,
    prune: (p, c) => p.legs.length <= c.n,
    refs: () => ({ places: [], lines: [] }),
  },

  arrived_by: {
    family: 'clock',
    fields: { time: 'time' },
    test: (r, c) => r.arrive <= toMin(c.time),
    prune: (p, c) => p.stops[p.stops.length - 1].arrive <= toMin(c.time),
    refs: () => ({ places: [], lines: [] }),
  },

  arrived_after: {
    family: 'clock',
    fields: { time: 'time' },
    test: (r, c) => r.arrive >= toMin(c.time),
    refs: () => ({ places: [], lines: [] }),
  },

  total_time: {
    family: 'clock',
    fields: { minutes: 'int' },
    test: (r, c, ctx) => r.arrive - ctx.t0 === c.minutes,
    prune: (p, c, ctx) => p.stops[p.stops.length - 1].arrive - ctx.t0 <= c.minutes,
    refs: () => ({ places: [], lines: [] }),
  },

  order: {
    family: 'witness',
    fields: { first: 'place', then: 'place' },
    test: (r, c) => {
      const i = r.stops.findIndex((s) => s.place === c.first);
      const j = r.stops.findIndex((s) => s.place === c.then);
      return i >= 0 && j >= 0 && i < j;
    },
    prune: (p, c) => {
      const j = p.stops.findIndex((s) => s.place === c.then);
      if (j < 0) return true;
      const i = p.stops.findIndex((s) => s.place === c.first);
      return i >= 0 && i < j;
    },
    refs: (c) => ({ places: [c.first, c.then], lines: [] }),
  },

  no_repeat_mode: {
    family: 'trail',
    fields: {},
    test: (r) => r.legs.every((l, i) => i === 0 || l.mode !== r.legs[i - 1].mode),
    prune: (p) => {
      const n = p.legs.length;
      return n < 2 || p.legs[n - 1].mode !== p.legs[n - 2].mode;
    },
    refs: () => ({ places: [], lines: [] }),
  },

  departed: {
    family: 'evidence',
    fields: { line: 'line', time: 'time' },
    test: (r, c) => r.legs.some((l) => l.line === c.line && l.depart === toMin(c.time)),
    refs: (c) => ({ places: [], lines: [c.line] }),
  },
};

function overlaps(stop, c) {
  const from = c.from == null ? -Infinity : toMin(c.from);
  const to = c.to == null ? Infinity : toMin(c.to);
  return stop.arrive <= to && stop.depart >= from;
}

export const FAMILY_LABEL = {
  camera: 'Camera',
  witness: 'Witness',
  service: 'Service notice',
  clock: 'Clock',
  trail: 'Trail',
  evidence: 'Evidence',
};

export function clueKind(clue) {
  return CLUE_KINDS[clue.type] ?? null;
}

/** The card family (icon + label): the clue's own `family` when its story calls for one, else its kind's. */
export function clueFamily(clue) {
  return clue.family ?? clueKind(clue)?.family;
}

export function clueRefs(clue, ctx) {
  return clueKind(clue)?.refs(clue, ctx) ?? { places: [], lines: [] };
}

export function clueHolds(route, clue, ctx) {
  return clueKind(clue).test(route, clue, ctx);
}

export function cluePrunes(partial, clue, ctx) {
  const k = clueKind(clue);
  return k.prune ? !k.prune(partial, clue, ctx) : false;
}
