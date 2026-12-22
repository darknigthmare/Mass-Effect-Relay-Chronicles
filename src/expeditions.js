import { convoyRoute, validConvoySnapshot } from './convoy-route.js';
import { validSiegeSnapshot, siegeView } from './citadel-siege.js';
import { resolveNoveriaEncounterGate } from './resolve-noveria.js';

const finale = 'citadel-finale';
const zones = ['noveria', 'ilos', finale];
const first = (zone) => zone + ':encounter-1';
const stage = (zone, entry) => (zone === finale ? entry.orders.length : entry.checkpoint);
const last = (zone) => (zone === finale ? 3 : convoyRoute(zone).checkpoints.length - 1);
const valid = (zone, entry) => (zone === finale ? validSiegeSnapshot(entry) : validConvoySnapshot(zone, entry));
const history = (zone, entry) => (zone === finale ? entry.orders : entry.branches);

export function expeditionFinished(zone, entry) {
  return zones.includes(zone) && !!entry && valid(zone, entry) && stage(zone, entry) === last(zone);
}

// Older saves don't have to retroactively complete a trip to keep their
// encounter receipts. A partially driven route, however, must be resumed.
export function expeditionAt(state, id) {
  const zone = state.zone;
  if (
    !zones.includes(zone) ||
    id !== first(zone) ||
    state.cleared.includes(id) ||
    state.completed.includes(zone) ||
    expeditionFinished(zone, state.expeditions?.[zone])
  )
    return null;
  return zone;
}

export function normalizeExpeditions(raw, state, unlocked) {
  try {
    if (
      !raw ||
      typeof raw !== 'object' ||
      Array.isArray(raw) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(raw))
    )
      return null;
    const keys = Reflect.ownKeys(raw);
    if (!keys.length || keys.length > zones.length) return null;
    const result = {};
    for (const zone of keys) {
      const field = Object.getOwnPropertyDescriptor(raw, zone);
      if (
        !zones.includes(zone) ||
        !field.enumerable ||
        !Object.hasOwn(field, 'value') ||
        !unlocked.includes(zone) ||
        !(state.story.visitedZones.includes(zone) || state.zone === zone || state.completed.includes(zone)) ||
        !resolveNoveriaEncounterGate(state, first(zone)).ok
      )
        return null;
      const entry = field.value;
      if (!valid(zone, entry)) return null;
      if (!expeditionFinished(zone, entry) && (state.cleared.includes(first(zone)) || state.completed.includes(zone)))
        return null;
      result[zone] = structuredClone(entry);
    }
    return result;
  } catch {
    return null;
  }
}

export function checkpointChange(state, zone, entry) {
  if (
    !zones.includes(zone) ||
    state.zone !== zone ||
    state.cleared.includes(first(zone)) ||
    state.completed.includes(zone) ||
    !valid(zone, entry)
  )
    return null;
  const prev = state.expeditions?.[zone];
  const next = stage(zone, entry),
    before = prev ? stage(zone, prev) : 0;
  if (prev && !history(zone, prev).every((v, i) => v === history(zone, entry)[i])) return null;
  if (prev && zone !== finale && entry.hull > prev.hull) return null;
  if (next === before && prev) {
    if (zone !== finale && prev.hull !== entry.hull) return null;
    return { changed: false };
  }
  if (next < before || next > before + 1) return null;
  const progress = { changed: true, entry: structuredClone(entry) };
  if (!expeditionFinished(zone, entry)) return progress;
  if (zone === finale) {
    const view = siegeView(entry);
    progress.log = [
      'Assaut de la Citadelle',
      view.reports.map((r) => r.label).join(' · ') +
        '. ' +
        view.saved +
        ' personnes évacuées en ' +
        view.seconds +
        ' s. La voie vers la tour est ouverte.',
    ];
  } else {
    const route = convoyRoute(zone);
    const path = entry.branches.map((b, i) => route.forks[i][b]).join(' → ');
    progress.log = [route.title, `${route.destination} · ${path}. Intégrité du Mako à l’arrivée · ${entry.hull} %.`];
  }
  return progress;
}
