import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_KEY } from '../src/state.js';
import {
  OPERATIONS,
  operationIds,
  operationKey,
  startField,
  canStand,
  stations,
  availableAction,
  nextField,
  fieldPath,
  fieldRank,
  encodeField,
  decodeField,
  loadField,
  saveField,
} from '../src/field-operations.js';

const campaigns = { gal: ['sync', 'hold'], inf: ['bridge', 'lift'], rescue: ['lamp', 'tone'] };
const moves = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };

function memory() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

// Every step starts on the result of a real load, including a transition
// taken immediately after obtaining an item, spending it, or changing rooms.
function journey(id, order, choice, upgrade) {
  const storage = memory();
  let s = loadField(storage, id);
  const resume = () => {
    assert.ok(saveField(storage, s));
    const copy = loadField(storage, id);
    assert.deepEqual(copy, s);
    assert.notEqual(copy.events, s.events);
    s = copy;
  };
  resume();
  const act = (action) => {
    const before = structuredClone(s);
    const next = nextField(s, action);
    assert.deepEqual(s, before);
    assert.ok(next, id + ' ' + action);
    assert.equal(next.steps, before.steps + Number(Object.hasOwn(moves, action)));
    s = next;
    resume();
  };
  const visit = (name) => {
    const p = stations(s).find((station) => station.id === name);
    const target = p.x && s.upgraded ? p.x - Math.sign(p.x) : p.x;
    const path = fieldPath(s, target, p.z);
    assert.ok(path);
    for (const step of path) act(step);
    assert.equal(availableAction(s), name);
    return p;
  };
  const install = () => {
    const balance = s.credits;
    act('upgrade');
    assert.equal(s.credits, balance - 1);
    assert.equal(s.upgraded, true);
    assert.equal(nextField(s, 'upgrade'), null);
  };
  assert.equal(nextField(s, 'upgrade'), null);
  assert.equal(nextField(s, 'exit'), null);
  assert.equal(fieldRank(s), null);
  for (const [i, name] of [...order].entries()) {
    const p = visit(name);
    assert.equal(Math.abs(s.x - p.x), Number(s.upgraded));
    assert.equal(nextField(s, name === 'a' ? 'b' : 'a'), null);
    act(name);
    assert.equal(nextField(s, name), null);
    assert.equal(stations(s).find((point) => point.id === name).checked, true);
    assert.equal(s.credits + Number(s.upgraded), i + 1);
    if (upgrade === name) install();
  }
  assert.deepEqual(s.clues, order === 'ab' ? [0, 1] : [1, 0]);
  visit('exit');
  act('exit');
  assert.deepEqual([s.room, s.x, s.z, s.done], [1, 0, 3, false]);
  if (upgrade === 'room') install();
  assert.equal(nextField(s, choice), null);
  assert.equal(nextField(s, 'exit'), null);
  visit('decision');
  for (const other of Object.values(campaigns).flat()) {
    if (!campaigns[id].includes(other)) assert.equal(nextField(s, other), null);
  }
  act(choice);
  assert.equal(s.decision, choice);
  assert.equal(fieldRank(s), null);
  for (const other of campaigns[id]) assert.equal(nextField(s, other), null);
  if (upgrade === 'late') install();
  visit('exit');
  act('exit');
  assert.equal(s.done, true);
  assert.equal(s.credits, upgrade ? 1 : 2);
  assert.equal(s.upgraded, !!upgrade);
  assert.equal(s.events.length, upgrade ? 6 : 5);
  assert.equal(s.steps, upgrade === order[0] ? 32 : !upgrade || upgrade === 'late' ? 36 : 34);
  assert.equal(fieldRank(s), s.steps === 32 ? 'Or' : 'Argent');
  for (const key of [...Object.keys(moves), 'exit', choice, 'upgrade']) assert.equal(nextField(s, key), null);
  assert.equal(availableAction(s), null);
  assert.equal(fieldPath(s, 0, 3), null);
  return s;
}

for (const [id, choices] of Object.entries(campaigns)) {
  test(id + ' · deux ordres, deux dénouements, quatre moments d’amélioration et parcours sans achat', () => {
    assert.deepEqual(
      OPERATIONS[id].choices.map(([key]) => key),
      choices,
    );
    for (const key of choices) assert.equal(Object.hasOwn(moves, key), false);
    for (const order of ['ab', 'ba'])
      for (const choice of choices)
        for (const when of [null, 'a', 'b', 'room', 'late']) journey(id, order, choice, when);
  });
}

test('Les commandes cardinales et les trajets évitent les trois piliers et les bords de la grille', () => {
  const origin = startField('gal');
  const free = (x, z) =>
    Math.abs(x) <= 5 && Math.abs(z) <= 3 && !((x === 0 && z === 0) || (Math.abs(x) === 3 && z === 1));
  let reachable = 0;
  for (let x = -6; x <= 6; x++) {
    for (let z = -4; z <= 4; z++) {
      const path = fieldPath(origin, x, z);
      assert.equal(canStand(x, z), free(x, z));
      if (!free(x, z)) {
        assert.equal(path, null);
        continue;
      }
      reachable++;
      const s = path.reduce(nextField, origin);
      assert.deepEqual([s.x, s.z], [x, z]);
      assert.equal(path.length, Math.abs(x) + 3 - z + (x === 0 && z < 0 ? 2 : 0));
      assert.deepEqual(fieldPath(s, x, z), []);
      for (const [dir, [dx, dz]] of Object.entries(moves)) {
        const next = nextField(s, dir);
        if (!free(x + dx, z + dz)) assert.equal(next, null);
        else {
          assert.deepEqual([next.x, next.z, next.direction], [x + dx, z + dz, dir]);
          assert.equal(next.steps, s.steps + 1);
          assert.deepEqual(decodeField(encodeField(next), s.id), next);
        }
      }
    }
  }
  assert.equal(reachable, 74);
  for (const bad of [0.5, NaN, Infinity, '1', null]) {
    assert.equal(fieldPath(origin, bad, 2), null);
    assert.equal(fieldPath(origin, 1, bad), null);
  }
  for (const invalid of [null, ['north'], 'constructor', '', 'skip', 'decision'])
    assert.equal(nextField(origin, invalid), null);
  assert.equal(nextField({ ...origin, steps: Number.MAX_SAFE_INTEGER }, 'north'), null);
});

test('Le sas exige deux indices puis une décision, même avec la portée auxiliaire', () => {
  const go = (s, x, z) => fieldPath(s, x, z).reduce(nextField, s);
  const blocked = (s) => {
    assert.equal(availableAction(s), null);
    assert.equal(nextField(s, 'exit'), null);
  };
  let s = startField('rescue');
  blocked(go(s, 0, -3));
  blocked(go(s, -3, -2));
  s = nextField(go(s, -4, -2), 'a');
  s = nextField(s, 'upgrade');
  blocked(go(s, 0, -3));
  blocked(go(s, 3, -1));
  s = nextField(go(s, 4, -1), 'b');
  blocked(go(s, 0, -2));
  s = nextField(go(s, 0, -3), 'exit');
  blocked(go(s, 0, -3));
  s = nextField(go(s, -4, -3), 'lamp');
  blocked(go(s, -1, -3));
  assert.ok(nextField(go(s, 0, -3), 'exit').done);
});

test('Un récit reconstruit le rang à partir de pas réalisables, y compris les détours de parité paire', () => {
  const route = journey('gal', 'ab', 'hold', null);
  const bytes = JSON.parse(encodeField(route));
  assert.deepEqual(Object.keys(bytes).sort(), ['direction', 'events', 'id', 'steps', 'version', 'x', 'z']);
  for (const [extra, rank] of [
    [8, 'Argent'],
    [10, 'Bronze'],
  ]) {
    const copy = structuredClone(bytes);
    copy.steps += extra;
    copy.events.at(-1).steps += extra;
    const s = decodeField(JSON.stringify(copy), 'gal');
    assert.equal(fieldRank(s), rank);
    assert.deepEqual(s.clues, route.clues);
    assert.equal(s.credits, 2);
  }
});

test('La lecture refuse les mutations de structure, les gains forgés et les trajets impossibles', () => {
  const route = journey('inf', 'ba', 'bridge', 'b');
  const snapshot = JSON.parse(encodeField(route));
  const bad = (change) => {
    const data = structuredClone(snapshot);
    change(data);
    assert.equal(decodeField(JSON.stringify(data), 'inf'), null, JSON.stringify(data));
  };
  // Removing the event history can describe a valid walk, but it can never keep the reward or rank.
  const walk = decodeField(JSON.stringify({ ...snapshot, events: [] }), 'inf');
  assert.deepEqual([walk.credits, walk.room, walk.done, fieldRank(walk)], [0, 0, false, null]);
  for (const raw of [null, 0, false, {}, 'null', '', '{', '[]', ' '.repeat(1801) + encodeField(route)])
    assert.equal(decodeField(raw, 'inf'), null);
  for (const key of Object.keys(snapshot)) bad((data) => delete data[key]);
  for (const key of Object.keys(snapshot.events[0])) bad((data) => delete data.events[0][key]);
  for (const key of ['rank', 'upgraded', 'clues', 'credits', 'room', 'decision', 'done'])
    bad((data) => {
      data[key] = route[key] ?? 'Or';
    });
  for (const patch of [
    { id: 'rescue' },
    { version: '1' },
    { version: 2 },
    { steps: -1 },
    { steps: Number.MAX_SAFE_INTEGER + 1 },
    { steps: 32.5 },
    { steps: '32' },
    { direction: 'constructor' },
    { direction: ['north'] },
    { events: {} },
    { events: [null] },
    { x: 0, z: 0 },
    { steps: route.steps + 2 },
  ])
    bad((data) => Object.assign(data, patch));
  for (const patch of [
    { x: 7 },
    { z: -3 },
    { steps: 1 },
    { steps: 10 },
    { direction: 'west' },
    { direction: '__proto__' },
    { action: 'north' },
    { action: 'a' },
    { action: 'upgrade' },
    { action: ['b'] },
    { credits: 2 },
  ])
    bad((data) => Object.assign(data.events[0], patch));
  bad((data) => data.events.push(data.events.at(-1)));
  bad((data) => data.events.reverse());
  bad((data) => {
    data.events[1].direction = 'south';
  });
  bad((data) => {
    data.events[2].steps -= 1;
  });
  bad((data) => {
    data.events[4].action = 'lamp';
  });
  bad((data) => {
    data.events[4].action = 'north';
  });
  bad((data) => {
    data.events.at(-1).action = 'upgrade';
  });
  const start = JSON.parse(encodeField(startField('inf')));
  for (const patch of [
    { direction: 'east' },
    { x: 1 },
    { x: 1, steps: 2, direction: 'east' },
    { steps: 2 },
  ]) {
    assert.equal(decodeField(JSON.stringify({ ...start, ...patch }), 'inf'), null);
  }
});

test('Les deux opérations INF, GAL et les sauvegardes de campagne restent indépendantes', () => {
  assert.deepEqual(operationIds({ mediaId: 'GAL', periodId: 'gal' }), ['gal']);
  assert.deepEqual(operationIds({ mediaId: 'INF', periodId: 'inf', galaxy: 'milky-way' }), ['inf', 'rescue']);
  for (const context of [
    ...['', false, 0, null, undefined].map((galaxy) => ({ mediaId: 'INF', periodId: 'inf', galaxy })),
    null,
    {},
    { mediaId: 'GAL', periodId: 'inf' },
    { mediaId: 'INF', periodId: 'gal' },
    { mediaId: 'ME1', periodId: 'me1' },
    { mediaId: 'INF', periodId: 'inf', galaxy: 'andromeda' },
  ])
    assert.deepEqual(operationIds(context), []);
  const storage = memory();
  storage.setItem(SAVE_KEY, 'untouched');
  const states = [
    journey('gal', 'ba', 'hold', null),
    journey('inf', 'ab', 'lift', 'late'),
    journey('rescue', 'ba', 'tone', 'b'),
  ];
  assert.equal(new Set(states.map((s) => operationKey(s.id))).size, 3);
  for (const s of states) assert.ok(saveField(storage, s));
  for (const s of states) {
    assert.deepEqual(loadField(storage, s.id), s);
    for (const other of states) {
      if (s !== other) assert.equal(decodeField(encodeField(other), s.id), null);
    }
  }
  for (const id of ['constructor', '__proto__', 'ME1', ['gal'], null, undefined]) {
    assert.equal(startField(id), null);
    assert.equal(loadField(storage, id), null);
  }
  storage.setItem(operationKey('inf'), 'corrupt');
  assert.equal(loadField(storage, 'inf'), null);
  assert.deepEqual(loadField(storage, 'rescue'), states[2]);
  assert.equal(storage.getItem(SAVE_KEY), 'untouched');
  const denied = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('quota');
    },
  };
  assert.equal(loadField(denied, 'gal'), null);
  assert.equal(saveField(denied, states[0]), false);
  assert.equal(saveField(storage, { ...states[0], steps: -1 }), false);
  assert.deepEqual(loadField(storage, 'gal'), states[0]);
});
