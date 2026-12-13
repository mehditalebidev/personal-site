// Time, timetables and the house rules for moving through a city.
// Shared by the browser and Node: no DOM, no globals.

export const NEVER = Infinity;

/** "22:08" -> 1328 (minutes since midnight). */
export function toMin(hhmm) {
  if (typeof hhmm === 'number') return hhmm;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm).trim());
  if (!m) throw new Error(`Bad time "${hhmm}"`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export function isTime(hhmm) {
  return /^(\d{1,2}):([0-5]\d)$/.test(String(hhmm)) && toMin(hhmm) < 24 * 60;
}

/** 1328 -> "22:08". */
export function fmt(min) {
  if (!Number.isFinite(min)) return '--:--';
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const SCHEDULED = new Set(['metro', 'bus', 'tram', 'ferry', 'cable']);

/** Next departure on `line` at or after `t`, or null when the line has stopped for the night. */
export function nextDeparture(line, t) {
  const tt = line.timetable;
  if (!tt) return t;
  const first = toMin(tt.first);
  const last = toMin(tt.last);
  if (t <= first) return first;
  const dep = first + Math.ceil((t - first) / tt.every) * tt.every;
  return dep <= last ? dep : null;
}

/**
 * Minutes past the hour at which a timetabled line leaves, e.g. [':00', ':20', ':40'].
 * (Timetables repeat every hour: intervals divide 60, which the map tests enforce.)
 */
export function departureMarks(line) {
  const tt = line.timetable;
  if (!tt) return [];
  const first = toMin(tt.first) % 60;
  const marks = [];
  for (let m = first % tt.every; m < 60; m += tt.every) marks.push(`:${String(m).padStart(2, '0')}`);
  return marks;
}

/** Short form of the hourly pattern: every mark when there are at most `max`, else the first three and "…". */
export function departureMarksShort(line, max = 4) {
  const marks = departureMarks(line);
  return marks.length <= max ? marks.join(' ') : `${marks.slice(0, 3).join(' ')} …`;
}

/** Departure times of a timetabled line as a short human string. */
export function describeTimetable(line) {
  const tt = line.timetable;
  if (!tt) return 'leaves any time';
  return `every ${tt.every}′ at ${departureMarksShort(line)} (first ${tt.first}, last ${tt.last})`;
}

/** Index a city + case for fast lookups. */
export function makeContext(city, kase) {
  const places = new Map(city.places.map((p) => [p.id, p]));
  const lines = new Map(city.lines.map((l) => [l.id, l]));
  const adj = new Map(city.places.map((p) => [p.id, []]));
  for (const l of city.lines) {
    adj.get(l.a)?.push({ line: l, to: l.b });
    adj.get(l.b)?.push({ line: l, to: l.a });
  }
  return {
    city,
    kase,
    places,
    lines,
    adj,
    start: kase.crime.place,
    t0: toMin(kase.crime.time),
  };
}

/** The line joining two places, if any. */
export function lineBetween(ctx, a, b) {
  return ctx.adj.get(a)?.find((e) => e.to === b)?.line ?? null;
}

/**
 * Time a (partial) route given as line ids.
 * Returns { stops, legs, error } where error (if any) explains the first leg
 * that breaks a house rule; stops/legs then cover only the valid prefix.
 * Each stop: { place, arrive, depart } (depart = NEVER for the last stop).
 * Each leg: { line, from, to, wait, depart, arrive }.
 */
export function timeRoute(ctx, lineIds) {
  const stops = [{ place: ctx.start, arrive: ctx.t0, depart: NEVER }];
  const legs = [];
  const seen = new Set([ctx.start]);
  for (let i = 0; i < lineIds.length; i++) {
    const res = nextLeg(ctx, stops[stops.length - 1], lineIds[i], seen);
    if (res.error) return { stops, legs, error: { index: i, ...res.error } };
    stops[stops.length - 1] = { ...stops[stops.length - 1], depart: res.leg.depart };
    stops.push({ place: res.leg.to, arrive: res.leg.arrive, depart: NEVER });
    legs.push(res.leg);
    seen.add(res.leg.to);
  }
  return { stops, legs, error: null };
}

/** Try one more leg from `stop` along `lineId`. */
export function nextLeg(ctx, stop, lineId, seen) {
  const line = ctx.lines.get(lineId);
  if (!line) return { error: { code: 'unknown-line', message: `There is no line ${lineId}.` } };
  const from = stop.place;
  if (line.a !== from && line.b !== from) {
    const name = ctx.places.get(from)?.name ?? from;
    return { error: { code: 'not-adjacent', message: `Line ${line.id} doesn't stop at ${name}.` } };
  }
  const to = line.a === from ? line.b : line.a;
  if (seen.has(to)) {
    return { error: { code: 'revisit', message: 'The killer never returns to a place.' } };
  }
  const depart = nextDeparture(line, stop.arrive);
  if (depart === null) {
    return {
      error: {
        code: 'no-departure',
        message: `Line ${line.id} has stopped for the night (last ${line.timetable.last}).`,
      },
    };
  }
  return {
    leg: { line: line.id, mode: line.mode, from, to, wait: depart - stop.arrive, depart, arrive: depart + line.minutes },
  };
}

/** Turn timed stops/legs into a route object used by clues. */
export function asRoute(stops, legs) {
  const last = stops[stops.length - 1];
  return { stops, legs, hideout: last.place, arrive: last.arrive };
}
