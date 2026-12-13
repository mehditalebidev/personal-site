// Enumerate every route that obeys the house rules and satisfies the clues.

import { makeContext, nextDeparture, NEVER, asRoute } from './route.js';
import { clueHolds, cluePrunes } from './clues.js';

/**
 * @param opts.clues         clues to satisfy (default: the case's clues)
 * @param opts.allowRevisit  analysis only: drop the "never returns to a place" rule
 * @param opts.linger        analysis only: let the killer wait up to this many extra minutes at each stop
 * @param opts.ignoreTimetables  analysis only: every line leaves at once (a player who never reads the timetables)
 * @param opts.maxLegs       cap on route length (default: number of places, or 6 with revisits)
 * @returns {{ routes: object[], hideouts: string[], ctx: object }}
 * Each route: { legs, stops, hideout, arrive, lineIds }.
 */
export function solve(city, kase, { clues = kase.clues, allowRevisit = false, linger = 0, ignoreTimetables = false, maxLegs } = {}) {
  const ctx = makeContext(city, kase);
  const routes = [];
  const cap = maxLegs ?? (allowRevisit ? 6 : city.places.length);

  const stops = [{ place: ctx.start, arrive: ctx.t0, depart: NEVER }];
  const legs = [];
  const seen = new Map([[ctx.start, 1]]);

  const dfs = () => {
    if (legs.length > 0) {
      const route = asRoute(stops, legs);
      if (clues.every((c) => clueHolds(route, c, ctx))) {
        routes.push({ ...route, stops: stops.map((s) => ({ ...s })), legs: legs.slice(), lineIds: legs.map((l) => l.line) });
      }
    }
    if (legs.length >= cap) return;

    const here = stops[stops.length - 1];
    for (const { line, to } of ctx.adj.get(here.place)) {
      if (!allowRevisit && seen.has(to)) continue;
      const departs = new Set();
      for (let w = 0; w <= linger; w++) {
        const d = ignoreTimetables ? here.arrive + w : nextDeparture(line, here.arrive + w);
        if (d !== null) departs.add(d);
      }
      for (const depart of departs) {
        const arrive = depart + line.minutes;
        here.depart = depart;
        stops.push({ place: to, arrive, depart: NEVER });
        legs.push({ line: line.id, mode: line.mode, from: here.place, to, wait: depart - here.arrive, depart, arrive });
        seen.set(to, (seen.get(to) ?? 0) + 1);

        const partial = { stops, legs };
        if (!clues.some((c) => cluePrunes(partial, c, ctx))) dfs();

        const n = seen.get(to) - 1;
        if (n) seen.set(to, n); else seen.delete(to);
        legs.pop();
        stops.pop();
        here.depart = NEVER;
      }
    }
  };
  dfs();

  const hideouts = [...new Set(routes.map((r) => r.hideout))];
  return { routes, hideouts, ctx };
}
