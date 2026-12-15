import assert from 'node:assert/strict';
import test from 'node:test';
import { issueSiegeOrder, siegeCapacity, siegeView, validSiegeSnapshot } from '../src/citadel-siege.js';

const initial = () => ({ version: 1, orders: [] });
const choices = [
  ['escort', 'relay'],
  ['arc', 'spire'],
  ['rescue', 'cover'],
];

for (const [sequence, saved, hull, seconds] of [
  ['escort arc rescue', 186, 21, 143],
  ['escort arc cover', 142, 64, 114],
  ['escort spire rescue', 148, 15, 120],
  ['escort spire cover', 122, 58, 83],
  ['relay arc rescue', 162, 34, 118],
  ['relay arc cover', 118, 77, 89],
  ['relay spire rescue', 114, 36, 95],
  ['relay spire cover', 88, 79, 58],
]) {
  test('Citadelle · traversée et reprise à chaque phase · ' + sequence, () => {
    const orders = sequence.split(' ');
    let checkpoint = initial();
    for (const [phase, id] of orders.entries()) {
      Object.freeze(checkpoint.orders);
      Object.freeze(checkpoint);
      const before = siegeView(checkpoint);
      assert.equal(before.complete, false);
      assert.equal(before.phase, phase);
      assert.deepEqual(
        before.options.map((o) => o.id),
        choices[phase],
      );
      assert.deepEqual(
        before.reports.map((o) => o.id),
        orders.slice(0, phase),
      );
      const preview = before.options.find((o) => o.id === id);
      const next = issueSiegeOrder(checkpoint, id);
      assert.ok(validSiegeSnapshot(next));
      assert.deepEqual(next, { version: 1, orders: orders.slice(0, phase + 1) });
      assert.deepEqual(checkpoint.orders, orders.slice(0, phase));
      const after = siegeView(next);
      assert.deepEqual(after.reports.at(-1), preview);
      assert.equal(after.saved, before.saved + preview.saved);
      assert.equal(after.hull, before.hull + preview.hull);
      assert.equal(after.seconds, before.seconds + preview.seconds);
      assert.ok(after.saved <= siegeCapacity && after.hull > 0 && after.hull <= 100);
      assert.equal(issueSiegeOrder(next, id), null);
      checkpoint = JSON.parse(JSON.stringify(next));
      assert.deepEqual(siegeView(checkpoint), after);
    }
    const outcome = siegeView(checkpoint);
    assert.equal(outcome.phase, 3);
    assert.equal(outcome.complete, true);
    assert.equal(outcome.route, orders[1]);
    assert.deepEqual(outcome.options, []);
    assert.deepEqual([outcome.saved, outcome.hull, outcome.seconds], [saved, hull, seconds]);
    assert.deepEqual(checkpoint, { version: 1, orders });
    for (const extra of choices.flat()) assert.equal(issueSiegeOrder(checkpoint, extra), null);
  });
}

test('Les effets annoncés dépendent des balises et de la voie empruntée', () => {
  const options = (...orders) => siegeView({ version: 1, orders }).options;
  const [around, direct] = options('escort');
  const [markedArc, markedSpire] = options('relay');
  assert.equal(markedArc.saved - around.saved, 18);
  assert.ok(markedSpire.hull > direct.hull);
  assert.ok(markedSpire.saved > direct.saved);
  const [outerRescue, outerCover] = options('escort', 'arc');
  const [innerRescue, innerCover] = options('escort', 'spire');
  assert.ok(outerRescue.saved > innerRescue.saved);
  assert.ok(innerCover.seconds < outerCover.seconds);
});

test('Le bilan et les projections sont détachés des ordres et de la définition partagée', () => {
  const state = { version: 1, orders: ['escort', 'arc'] };
  const reference = siegeView(state);
  const copy = siegeView(state);
  copy.reports[0].saved = 999;
  copy.options[1].label = 'Autre voie';
  copy.saved = 10000;
  copy.options.length = 0;
  assert.deepEqual(siegeView(state), reference);
  assert.deepEqual(state.orders, ['escort', 'arc']);
});

test('Les ordres hors séquence et les pseudo-sauvegardes sont refusés sans exécuter les accesseurs', () => {
  let reads = 0;
  const get = () => {
    reads++;
    return 'escort';
  };
  const accessorArray = Object.defineProperty([], 0, { get, enumerable: true });
  const accessorEntry = Object.defineProperty(initial(), 'orders', { get, enumerable: true });
  const entry = (orders) => ({ version: 1, orders });
  for (const forge of [
    null,
    [],
    false,
    () => {},
    undefined,
    {},
    new Date(),
    Object.create(initial()),
    { ...initial(), version: 2 },
    { ...initial(), seconds: 1 },
    { ...initial(), profile: 'Commander' },
    { ...initial(), [Symbol('unlisted')]: true },
    entry(null),
    entry(new Array(1)),
    entry([undefined]),
    entry('escort'),
    entry(Object.assign(['escort'], { stage: 1 })),
    entry(['escort', 'relay']),
    entry(['relay', 'cover']),
    entry(['escort', 'arc', 'rescue', 'cover']),
    entry(['__proto__']),
    entry(['constructor']),
    entry(accessorArray),
    accessorEntry,
    Object.defineProperty(initial(), 'hidden', { value: true }),
    new Proxy(initial(), {
      ownKeys() {
        throw new Error('hostile snapshot');
      },
    }),
  ]) {
    assert.equal(validSiegeSnapshot(forge), false);
    assert.equal(siegeView(forge), null);
    assert.equal(issueSiegeOrder(forge, 'escort'), null);
  }
  for (const invalid of [null, {}, 1, 'arc', 'rescue', '__proto__', 'constructor', 'ESCORT', { toString: get }]) {
    assert.equal(issueSiegeOrder(initial(), invalid), null);
  }
  assert.equal(reads, 0);
  assert.equal(validSiegeSnapshot(Object.assign(Object.create(null), initial())), true);
});
