// X57 is an optional remote rescue. No campaign chapter, roster or ME2
// continuity flag is inferred merely from opening the map.
export const ASTEROID_ENGINES = Object.freeze(['west', 'central', 'east']);
const layout = {
  west: { entry: 0, exit: 11, initial: 'aa566aa99a5a' },
  central: { entry: 0, exit: 3, initial: '5a6695953a5c' },
  east: { entry: 8, exit: 11, initial: '65a9a6a6995a' },
};
const fresh = () => ({
  version: 1,
  west: layout.west.initial,
  central: layout.central.initial,
  east: layout.east.initial,
  priority: null,
  outcome: null,
});
const aftermath = {
  escaped: 'at-large',
  custody: 'in-custody',
  abandoned: 'unconfirmed',
  dead: 'excluded',
};

// Each hexadecimal digit encodes two open edges N=1, E=2, S=4, W=8.
// Trace the live circuit from the source. Never wrap rows or count a closed
// loop as connected. The complete coolant circuit must serve all 12 cells.
export function coolantCircuit(id, board) {
  const { entry, exit } = layout[id];
  const cells = [...board].map((c) => parseInt(c, 16));
  const live = [];
  let tile = entry,
    incoming = 8,
    reachesExit = false;
  while (tile >= 0 && tile < 12 && !live.includes(tile) && cells[tile] & incoming) {
    live.push(tile);
    const outgoing = cells[tile] ^ incoming;
    if (outgoing === 2 && tile === exit) {
      reachesExit = true;
      break;
    }
    if ((outgoing === 2 && tile % 4 === 3) || (outgoing === 8 && tile % 4 === 0)) break;
    tile += { 1: -4, 2: 1, 4: 4, 8: -1 }[outgoing];
    incoming = { 1: 4, 2: 8, 4: 1, 8: 2 }[outgoing];
  }
  return { entry, exit, cells, live, solved: reachesExit && live.length === 12 };
}

function permitted(state) {
  return (
    Array.isArray(state?.completed) &&
    state.completed.includes('citadel') &&
    [state, state.context].every(
      (ctx) =>
        (ctx?.mediaId === undefined || ctx.mediaId === 'ME1') &&
        (ctx?.periodId === undefined || ctx.periodId === 'me1'),
    )
  );
}
export function asteroidAvailable(state) {
  return !!(permitted(state) && state.zone === 'normandy' && !state.ending && state.flags?.briefed);
}
function engineState(data) {
  return ASTEROID_ENGINES.filter((id) => coolantCircuit(id, data[id]).solved);
}

export function normalizeAsteroidRescue(value, state) {
  if (
    !permitted(state) ||
    !value ||
    typeof value !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return null;
  const keys = Object.keys(fresh());
  if (
    Reflect.ownKeys(value).length !== keys.length ||
    keys.some((k) => {
      const d = Object.getOwnPropertyDescriptor(value, k);
      return !d?.enumerable || !Object.hasOwn(d, 'value');
    }) ||
    value.version !== 1
  )
    return null;
  for (const id of ASTEROID_ENGINES) {
    const board = value[id];
    if (typeof board !== 'string' || board.length !== 12 || !/^[3569ac]+$/.test(board)) return null;
    // Rotation cannot turn an elbow into a straight or vice versa.
    if ([...board].some((c, i) => '5a'.includes(c) !== '5a'.includes(layout[id].initial[i]))) return null;
  }
  const { priority, outcome } = value;
  if (priority === null) {
    if (outcome !== null) return null;
  } else {
    if (engineState(value).length !== 3) return null;
    if (priority === 'rescue') {
      if (outcome !== 'escaped') return null;
    } else if (priority !== 'chase' || ![null, 'custody', 'abandoned', 'dead'].includes(outcome)) return null;
  }
  return { ...value };
}

export function asteroidReport(state) {
  const data = normalizeAsteroidRescue(state?.asteroidRescue, state);
  if (!data) return null;
  const disabled = engineState(data);
  const orbitSafe = disabled.length === 3;
  const { priority, outcome } = data;
  return {
    episode: 'X57',
    disabled,
    orbitSafe,
    priority,
    outcome,
    stage: outcome ? 'complete' : priority ? 'detention' : orbitSafe ? 'evacuation' : 'cooling',
    hostages: {
      total: 3,
      rescued: priority === 'rescue' ? 3 : 0,
      dead: priority === 'chase' ? 3 : 0,
      pending: priority ? 0 : 3,
    },
    // Portable evidence of the DLC outcome, never a promise of an ME2/ME3 encounter.
    balakStatus: outcome ? aftermath[outcome] : priority ? 'intercepted' : 'unknown',
  };
}

export function applyAsteroidAction(state, action) {
  if (!asteroidAvailable(state) || typeof action !== 'string') return false;
  if (action === 'start') {
    if (Object.hasOwn(state, 'asteroidRescue')) return false;
    state.asteroidRescue = fresh();
    return true;
  }
  const current = asteroidReport(state);
  if (!current || current.stage === 'complete') return false;
  const next = { ...state.asteroidRescue };
  if (current.stage === 'cooling') {
    const parts = /^turn-(west|central|east)-([0-9]|1[01])$/.exec(action);
    if (!parts || current.disabled.includes(parts[1])) return false;
    const id = parts[1],
      index = Number(parts[2]),
      board = next[id];
    const mask = parseInt(board[index], 16);
    const turned = (((mask << 1) | (mask >> 3)) & 15).toString(16);
    next[id] = board.slice(0, index) + turned + board.slice(index + 1);
  } else if (current.stage === 'evacuation') {
    if (!['rescue', 'chase'].includes(action)) return false;
    next.priority = action;
    if (action === 'rescue') next.outcome = 'escaped';
  } else {
    if (!['custody', 'abandoned', 'dead'].includes(action)) return false;
    next.outcome = action;
  }
  state.asteroidRescue = next;
  return true;
}
