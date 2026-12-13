// Checks that a case is fair: well-formed, one hideout, authored solution, no padding clues.

import { makeContext, timeRoute, asRoute, isTime } from './route.js';
import { CLUE_KINDS, FAMILY_LABEL, clueHolds } from './clues.js';
import { solve } from './solver.js';

export const MODES = ['foot', 'bike', 'taxi', 'bus', 'metro', 'tram', 'ferry', 'cable'];

const clueName = (c, i) => `clue ${i + 1} (${c.type})`;

/** Structural checks only. Returns a list of error strings. */
export function checkReferences(city, kase) {
  const errors = [];
  const places = new Set(city.places.map((p) => p.id));
  const lines = new Set(city.lines.map((l) => l.id));

  for (const l of city.lines) {
    if (!places.has(l.a) || !places.has(l.b)) errors.push(`line ${l.id} joins an unknown place`);
    if (!MODES.includes(l.mode)) errors.push(`line ${l.id} has unknown mode "${l.mode}"`);
    if (!(l.minutes > 0)) errors.push(`line ${l.id} needs a positive travel time`);
  }

  if (!places.has(kase.crime?.place)) errors.push(`crime scene "${kase.crime?.place}" is not on the map`);
  if (!isTime(kase.crime?.time)) errors.push(`crime time "${kase.crime?.time}" is not a valid time`);

  const checkFields = (c, label) => {
    const kind = CLUE_KINDS[c.type];
    if (!kind) return errors.push(`${label} has an unknown type "${c.type}"`);
    for (const [field, type] of Object.entries(kind.fields)) {
      const v = c[field];
      const bad =
        (type === 'place' && !places.has(v)) ||
        (type === 'line' && !lines.has(v)) ||
        (type === 'mode' && !MODES.includes(v)) ||
        (type === 'time' && !isTime(v)) ||
        (type === 'int' && !Number.isInteger(v)) ||
        (type === 'bool' && typeof v !== 'boolean');
      if (bad) errors.push(`${label} refers to unknown ${type} "${v}"`);
    }
    for (const f of ['from', 'to']) if (c[f] != null && !isTime(c[f])) errors.push(`${label} has a bad "${f}" time`);
  };

  if (!kase.brief?.trim()) errors.push('case has no brief');
  (kase.clues ?? []).forEach((c, i) => {
    checkFields(c, clueName(c, i));
    if (!c.text?.trim()) errors.push(`${clueName(c, i)} has no text`);
    if (c.family != null && !FAMILY_LABEL[c.family]) errors.push(`${clueName(c, i)} has unknown card family "${c.family}"`);
    (c.alt ?? []).forEach((a, k) => checkFields(a, `${clueName(c, i)} reading ${k + 1}`));
  });

  const sol = kase.solution ?? {};
  if (!places.has(sol.hideout)) errors.push(`solution hideout "${sol.hideout}" is not on the map`);
  for (const id of sol.route ?? []) if (!lines.has(id)) errors.push(`solution route uses unknown line "${id}"`);
  if (!sol.steps?.length) errors.push('solution has no steps');
  (sol.steps ?? []).forEach((s, i) => {
    if (!s.text?.trim()) errors.push(`solution step ${i + 1} has no text`);
  });
  return errors;
}

/**
 * Full validation.
 * @returns {{ ok, errors: string[], routes: number, uniqueRoute: boolean }}
 */
export function validateCase(city, kase) {
  const errors = checkReferences(city, kase);
  if (errors.length) return { ok: false, errors, routes: 0, uniqueRoute: false };

  const ctx = makeContext(city, kase);
  const { solution, clues } = kase;

  // Authored route obeys the house rules and every clue.
  const timed = timeRoute(ctx, solution.route);
  if (timed.error) {
    errors.push(`solution route leg ${timed.error.index + 1} breaks a house rule: ${timed.error.message}`);
  } else {
    const route = asRoute(timed.stops, timed.legs);
    if (route.hideout !== solution.hideout) {
      errors.push(`solution route ends at ${route.hideout}, not at the hideout ${solution.hideout}`);
    }
    const broken = clues.findIndex((c) => !clueHolds(route, c, ctx));
    if (broken >= 0) errors.push(`solution route breaks ${clueName(clues[broken], broken)}`);
  }

  // Exactly one hideout.
  const { routes, hideouts } = solve(city, kase);
  if (hideouts.length === 0) errors.push('no route satisfies every clue');
  else if (hideouts.length > 1) errors.push(`more than one hideout fits: ${hideouts.join(', ')}`);
  else if (hideouts[0] !== solution.hideout) errors.push(`the clues point to ${hideouts[0]}, not ${solution.hideout}`);

  // Every clue is necessary.
  clues.forEach((c, i) => {
    const rest = clues.filter((_, j) => j !== i);
    const { hideouts: h } = solve(city, kase, { clues: rest });
    if (h.length <= 1) errors.push(`${clueName(c, i)} is redundant: the hideout is unique without it`);
  });

  // Clue text can often be read more than one way. Every reading the author lists must give the same answer.
  clues.forEach((c, i) => {
    (c.alt ?? []).forEach((a) => {
      const read = clues.map((x, k) => (k === i ? a : x));
      const { hideouts: h } = solve(city, kase, { clues: read });
      if (h.length !== 1 || h[0] !== solution.hideout) {
        errors.push(`${clueName(c, i)} read as ${a.type} changes the answer (hideouts: ${h.join(', ') || 'none'})`);
      }
    });
  });

  const uniqueRoute = routes.length === 1 && routes[0].lineIds.join() === solution.route.join();
  return { ok: errors.length === 0, errors, routes: routes.length, uniqueRoute };
}
