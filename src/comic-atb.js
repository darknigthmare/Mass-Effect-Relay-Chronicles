import { listComicBriefings } from './comic-briefings.js';
import { drillRoster, studioDrill } from './comic-atb-roster.js';

export const tempos = Object.freeze([0.5, 1, 1.5]);
export const studioKey = 'relay-chronicles.local-studio.v1';
export function drillsFor(context) {
  return listComicBriefings(context)
    .filter((b) => Object.hasOwn(drillRoster, b.id))
    .map((b) => ({ ...drillRoster[b.id], title: b.title }));
}
export function localStudio() {
  return { ...studioDrill, title: 'Fiction interne · Plateau de cinéma' };
}
const exact = (obj, keys) =>
  obj &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  [null, Object.prototype].includes(Object.getPrototypeOf(obj)) &&
  Reflect.ownKeys(obj).length === keys.length &&
  keys.every(
    (k) =>
      Object.hasOwn(obj, k) &&
      Object.getOwnPropertyDescriptor(obj, k).enumerable &&
      Object.hasOwn(Object.getOwnPropertyDescriptor(obj, k), 'value'),
  );
const limits = [22, 18, 19, 17, 20];
export function newDrill(def) {
  return {
    id: def.id,
    positions: def.crew.length === 1 ? [1] : [0, 2],
    reserve: 1,
    pace: 1,
    charge: 0,
    pending: null,
    history: [],
    success: 0,
    ended: false,
  };
}
export function signal(def, state, offset = 0) {
  const round = state.history.length + offset;
  if (round >= limits.length) return null;
  const lane = Number(def.pattern[round]);
  // A dossier's order never depends on wall time or the speed setting.
  const type = (round + Number(def.pattern[0]) + def.crew.length) % 3;
  return { round, lane, type, alert: def.alerts[type], limit: limits[round] };
}
export function drillOrders(def, s) {
  if (s.ended || s.pending || s.id !== def.id) return [];
  const now = signal(def, s),
    upcoming = signal(def, s, 1);
  return def.crew.flatMap((actor, index) => {
    const distance = Math.abs(s.positions[index] - now.lane);
    const fatigue = s.history.at(-1)?.index === index && def.crew.length > 1 ? 4 : 0;
    const affinity = actor.kind === now.type;
    // Position affects travel time. A specialist clears the local obstacle
    // faster and banking an early lead restores one reserve point.
    const ticks = 15 + distance * 3 + fatigue - (affinity ? 5 : 0);
    const moves = [
      { action: 'skill', label: actor.skill, ticks, affinity, lane: now.lane, cost: 0 },
      {
        action: 'cover',
        label: def.crew.length === 1 ? 'Se mettre à couvert' : 'Couvrir le partenaire',
        ticks: 10 + distance * 2,
        lane: now.lane,
        cost: 1,
      },
    ];
    if (upcoming)
      moves.push({ action: 'relay', label: 'Anticiper la relève', ticks: 8, lane: upcoming.lane, cost: -2 });
    return moves.map((m) => ({
      ...m,
      index,
      enabled: m.cost <= s.reserve,
      secured: m.action !== 'relay' && m.ticks <= now.limit,
      gain: m.action === 'skill' && m.ticks <= now.limit - 3 ? 1 : 0,
      duration: Math.min(m.ticks, now.limit),
      fatigue: m.action === 'skill' ? fatigue : 0,
    }));
  });
}
export function commitOrder(def, s, index, action) {
  const pending = drillOrders(def, s).find((m) => m.index === index && m.action === action && m.enabled);
  return pending ? { ...s, pending, charge: 0 } : null;
}
export function chargeOrder(def, s, ticks) {
  if (!s.pending || def.id !== s.id || !Number.isInteger(ticks) || ticks < 1) return s;
  const m = s.pending,
    charge = s.charge + ticks;
  if (charge < m.duration) return { ...s, charge };
  const positions = [...s.positions];
  // Two slots cannot share a post. The previous occupant covers the vacated one.
  const occupant = positions.indexOf(m.lane);
  if (occupant !== -1) positions[occupant] = positions[m.index];
  positions[m.index] = m.lane;
  const history = [...s.history, m],
    success = s.success + Number(m.secured);
  return {
    ...s,
    history,
    success,
    positions,
    reserve: Math.max(0, Math.min(3, s.reserve - m.cost + m.gain)),
    pending: null,
    charge: 0,
    ended: history.length === limits.length || history.length - success > 1,
  };
}
export function drillOutcome(s) {
  return !s.ended ? null : s.success === 5 ? 'perfect' : s.success === 4 ? 'won' : 'lost';
}
// The screening is a local epilogue for a completed take. The usable takes
// and the two editing cues are derived from the log, never from an inventory.
export const edits = Object.freeze({
  continuity: 'Raccord de mouvement',
  freeze: 'Arrêt sur image',
});
export function studioCues(s) {
  if (s.id !== studioDrill.id || !s.ended || s.success < 4) return null;
  const kept = s.history.filter((m) => m.secured);
  const first = kept[0],
    last = kept.at(-1);
  return {
    entrance: studioDrill.lanes[first.lane],
    exit: studioDrill.lanes[last.lane],
    lead: studioDrill.crew[last.index].name,
  };
}
export function lockStudioEdit(s, cut) {
  if (!studioCues(s) || s.cut || typeof cut !== 'string' || !Object.hasOwn(edits, cut)) return null;
  return { ...s, cut };
}
// Only the compact input log is persisted. Rebuild slots, eligibility, timing,
// actions and success from the immutable dossier when an export is read.
export function storeDrill(s) {
  const order = (m) => ({ index: m.index, action: m.action });
  return {
    version: 1,
    ...(s.cut ? { cut: s.cut } : {}),
    id: s.id,
    pace: s.pace,
    orders: s.history.map(order),
    pending: s.pending ? order(s.pending) : null,
    charge: s.charge,
  };
}
export function loadDrill(def, raw) {
  try {
    const hasCut = Object.hasOwn(raw, 'cut');
    if (
      !def ||
      !exact(raw, ['version', 'id', 'pace', 'orders', 'pending', 'charge', ...(hasCut ? ['cut'] : [])]) ||
      raw.version !== 1 ||
      def.id !== raw.id ||
      !tempos.includes(raw.pace) ||
      !Number.isInteger(raw.charge) ||
      raw.charge < 0 ||
      !Array.isArray(raw.orders) ||
      Object.getPrototypeOf(raw.orders) !== Array.prototype ||
      raw.orders.length > 5 ||
      Reflect.ownKeys(raw.orders).length !== raw.orders.length + 1
    )
      return null;
    let state = { ...newDrill(def), pace: raw.pace };
    const replay = (event) =>
      exact(event, ['index', 'action']) ? commitOrder(def, state, event.index, event.action) : null;
    for (let i = 0; i < raw.orders.length; i++) {
      const field = Object.getOwnPropertyDescriptor(raw.orders, i);
      if (!field?.enumerable || !Object.hasOwn(field, 'value')) return null;
      const queued = replay(field.value);
      if (!queued) return null;
      state = chargeOrder(def, queued, queued.pending.duration);
    }
    if (hasCut) return raw.pending === null && raw.charge === 0 ? lockStudioEdit(state, raw.cut) : null;
    if (raw.pending === null) return raw.charge === 0 ? state : null;
    const queued = replay(raw.pending);
    if (!queued || raw.charge >= queued.pending.duration) return null;
    return { ...queued, charge: raw.charge };
  } catch {
    return null;
  }
}
export function validDrillProgress(context, map) {
  try {
    const options = drillsFor(context);
    if (!map || !options.length || !exact(map, Object.keys(map))) return false;
    return Object.entries(map).every(
      ([key, raw]) =>
        !!loadDrill(
          options.find((d) => d.id === key),
          raw,
        ),
    );
  } catch {
    return false;
  }
}
