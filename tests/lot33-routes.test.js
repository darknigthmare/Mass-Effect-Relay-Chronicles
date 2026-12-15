import test from 'node:test';
import assert from 'node:assert/strict';
import { convoyRoute, convoySnapshot, startConvoy, stepConvoy, validConvoySnapshot } from '../src/convoy-route.js';
import { FRONTIER_VEHICLES } from '../src/frontier-vehicles.js';

const assisted = Object.freeze({ throttle: true, assist: true, boost: true });
const zones = ['noveria', 'ilos'];
const sides = ['left', 'right'];

// Drive only through the public input API, including the direction taps.
function drive(car, until, inputs = () => assisted, dt = 1 / 60, visit = () => {}) {
  for (let frame = 0; frame < 4000; frame++) {
    if (until(car)) return car;
    assert.equal(car.status, 'driving');
    car = stepConvoy(car, inputs(car), dt);
    visit(car);
  }
  assert.fail('Unreachable target in ' + car.zone);
}
const finished = (car) => car.status === 'arrived';
const to = (car, s, controls = assisted) =>
  drive(
    car,
    (c) => c.s >= s,
    () => controls,
  );
const marker = (car) => car.checkpoint === 1;
const stopped = (car) => car.speed === 0;
const edge = 12 - FRONTIER_VEHICLES.mako.radius;
const divider = 2 + FRONTIER_VEHICLES.mako.radius;

test('La durée d’entrée est bornée, le frein prime et le véhicule ne dérive pas à l’arrêt', () => {
  const fresh = startConvoy('ilos');
  const original = structuredClone(fresh);
  Object.freeze(fresh.branches);
  Object.freeze(fresh);
  for (const dt of [0, -1, undefined, '1', Infinity, NaN]) {
    assert.equal(stepConvoy(fresh, assisted, dt), fresh);
  }
  assert.deepEqual(stepConvoy(fresh, assisted, 100), stepConvoy(fresh, assisted, 0.25));
  assert.deepEqual(stepConvoy(fresh, { steer: 1, boost: true }, 0.2), original);
  assert.deepEqual(stepConvoy(fresh, null, 0.2), original);
  const standard = to(fresh, 22, { throttle: true });
  const fast = to(fresh, 22);
  assert.equal(standard.speed, 16);
  assert.equal(fast.speed, 24);
  const braking = drive(fast, stopped, () => ({ ...assisted, brake: true }));
  const coasting = drive(fast, stopped, () => ({}));
  assert.ok(braking.s < coasting.s);
  assert.deepEqual(braking, stepConvoy(braking, {}, 0.25));
  assert.deepEqual(fresh, original);
});

for (const zone of zones) {
  const layout = convoyRoute(zone);
  test(zone + ' · bornes, abri central et séparateurs dégagés à la reprise', () => {
    assert.ok(Object.isFrozen(layout));
    assert.equal(layout.width, 24);
    assert.equal(layout.checkpoints.length, 3);
    assert.equal(layout.forks.length, 2);
    assert.equal(layout.checkpoints[0].s, 0);
    assert.equal(layout.checkpoints.at(-1).s, layout.length);
    for (const arr of [layout.checkpoints, layout.forks, layout.storms, layout.hazards]) {
      assert.ok(Object.isFrozen(arr));
      assert.ok(arr.every(Object.isFrozen));
    }
    for (let i = 1; i < layout.hazards.length; i++) {
      const a = layout.hazards[i - 1],
        b = layout.hazards[i];
      assert.ok(b.s - b.radius > a.s + a.radius);
    }
    layout.forks.forEach(({ start, end, left, right }, i) => {
      assert.ok(start - layout.checkpoints[i].s > 40);
      assert.ok(end - start > 40);
      assert.ok(layout.checkpoints[i + 1].s - end > 20);
      assert.notEqual(left, right);
    });
    for (const { s } of layout.checkpoints) {
      assert.ok(layout.hazards.every((h) => Math.abs(s - h.s) > 12));
      assert.ok(layout.storms.every((t) => s < t.start || s > t.end));
    }
  });

  for (const first of sides)
    for (const second of sides) {
      const labels = { left: 'gauche', right: 'droite' };
      test(layout.title + ' · ' + labels[first] + ' puis ' + labels[second] + ' à 4, 30, 60 et 120 Hz', () => {
        const requested = [first, second];
        let reference;
        for (const hz of [4, 30, 60, 120]) {
          let taps = 0;
          const checkpoints = [];
          const choose = (car) => {
            const fork = layout.forks[taps];
            if (!fork || car.s < fork.start - 35) return assisted;
            return { ...assisted, steer: requested[taps++] === 'left' ? -1 : 1 };
          };
          const arrival = drive(startConvoy(zone), finished, choose, 1 / hz, (car) => {
            if (car.checkpoint > checkpoints.length) checkpoints.push(convoySnapshot(car));
            assert.ok(Math.abs(car.x) <= edge && car.visibility >= 22 && car.visibility <= 96);
            layout.forks.forEach((fork, i) => {
              if (car.s >= fork.start && car.s <= fork.end) {
                assert.ok(requested[i] === 'left' ? car.x <= -divider : car.x >= divider);
              }
            });
          });
          assert.equal(taps, 2);
          assert.equal(checkpoints.length, 2);
          assert.deepEqual(checkpoints[0].branches, [first]);
          assert.deepEqual(checkpoints[1].branches, requested);
          assert.equal(arrival.s, layout.length);
          assert.equal(arrival.speed, 0);
          assert.equal(arrival.vx, 0);
          assert.equal(arrival.hull, checkpoints[1].hull);
          assert.equal(stepConvoy(arrival, assisted, 0.25), arrival);
          if (!reference) reference = checkpoints;
          assert.deepEqual(checkpoints, reference);
          for (const snap of checkpoints) {
            const restore = startConvoy(zone, JSON.parse(JSON.stringify(snap)));
            assert.equal(restore.s, layout.checkpoints[snap.checkpoint].s);
            assert.equal(restore.x, 0);
            assert.equal(restore.speed, 0);
            assert.equal(restore.shield, 100);
            assert.equal(restore.visibility, 96);
            assert.equal(restore.status, snap.checkpoint === 2 ? 'arrived' : 'driving');
            assert.deepEqual(convoySnapshot(restore), snap);
          }
        }
      });
    }

  test(zone + ' · la séparation interdit un changement tardif en conduite libre', () => {
    const first = layout.forks[0];
    const locked = to(startConvoy(zone), first.start + 2);
    assert.deepEqual(locked.branches, ['left']);
    const opposite = { throttle: true, steer: 1 };
    const along = to(locked, first.end - 1, opposite);
    assert.equal(along.x, -divider);
    assert.deepEqual(along.branches, ['left']);
    const free = to(along, first.end + 18, opposite);
    assert.ok(free.x > 0);
    assert.deepEqual(convoySnapshot(free), convoySnapshot(startConvoy(zone)));
  });

  test(zone + ' · la balise protège la progression antérieure, même après perte de la coque', () => {
    const reached = drive(startConvoy(zone), marker);
    const before = convoySnapshot(reached);
    assert.equal(before.hull, zone === 'noveria' ? 90 : 100);
    const previous = structuredClone(reached);
    // Repeated contacts with opposite edges, first in the open then in one lane.
    let steer = 1;
    const crash = drive(
      reached,
      (c) => c.status === 'wrecked',
      (car) => {
        const split = car.s >= layout.forks[1].start && car.s <= layout.forks[1].end;
        if (Math.abs(car.x) === edge) steer = -Math.sign(car.x);
        if (split && Math.abs(car.x) === divider) steer = Math.sign(car.x);
        return { throttle: true, steer };
      },
    );
    assert.equal(crash.hull, 0);
    assert.equal(crash.speed, 0);
    assert.equal(stepConvoy(crash, assisted, 0.25), crash);
    assert.deepEqual(convoySnapshot(crash), before);
    const restored = startConvoy(zone, convoySnapshot(crash));
    assert.deepEqual(convoySnapshot(drive(restored, finished)), convoySnapshot(drive(reached, finished)));
    assert.deepEqual(reached, previous);
    // A low hull at a marker cannot block progression indefinitely.
    const limping = startConvoy(zone, { ...before, hull: 10 });
    assert.equal(drive(limping, finished).hull, 10);
  });
}

test('Novéria · champ de vision progressif, abri, galerie et branches exposées', () => {
  const fresh = startConvoy('noveria');
  assert.equal(fresh.visibility, 96);
  const edgeOfStorm = to(fresh, 42);
  assert.ok(edgeOfStorm.visibility > 22 && edgeOfStorm.visibility < 96);
  assert.equal(to(fresh, 85).visibility, 22);
  const shelter = drive(fresh, marker);
  assert.equal(shelter.visibility, 96);
  const gallery = to(shelter, 232);
  const lake = to(shelter, 232, { ...assisted, steer: -1 });
  assert.equal(gallery.aim, 'right');
  assert.equal(gallery.visibility, 96);
  assert.equal(lake.aim, 'left');
  assert.equal(lake.visibility, 22);
  assert.ok(gallery.hull > lake.hull);
  assert.equal(to(gallery, 310).visibility, 96);
  drive(
    startConvoy('ilos'),
    finished,
    () => assisted,
    0.25,
    (c) => assert.equal(c.visibility, 96),
  );
});

test('Novéria · une impulsion ralentit, la protection récupère et les dégâts restent à la balise', () => {
  const fresh = startConvoy('noveria');
  const hit = to(fresh, 24);
  assert.equal(hit.hull, 90);
  assert.equal(hit.shield, 35);
  assert.ok(hit.hit > 0 && hit.speed < 16);
  const brake = { brake: true };
  const stoppedCar = drive(hit, stopped, () => brake);
  assert.equal(stoppedCar.shield, 35);
  const waiting = stepConvoy(stoppedCar, brake, 0.25);
  assert.equal(waiting.hit, 0);
  assert.equal(waiting.hull, 90);
  const charged = drive(
    waiting,
    (c) => c.shield === 100,
    () => brake,
  );
  assert.equal(charged.s, waiting.s);
  assert.equal(charged.hull, 90);
  assert.equal(convoySnapshot(charged).hull, 100);
  assert.equal(convoySnapshot(drive(charged, marker)).hull, 90);
  const clean = to(fresh, 31, { ...assisted, steer: -1 });
  assert.equal(clean.hull, 100);
  assert.equal(drive(clean, finished).hull, 100);
});

test('La première impulsion touche dès l’entrée dans le disque orange et une seule fois', () => {
  const zone = 'noveria';
  const hazard = convoyRoute(zone).hazards[0];
  const hit = drive(startConvoy(zone), (c) => c.hull < 100);
  assert.ok(hit.s >= hazard.s - hazard.radius && hit.s < hazard.s);
  const halted = drive(hit, stopped, () => ({ brake: true }));
  assert.ok(halted.s >= hazard.s - hazard.radius && halted.s < hazard.s + hazard.radius);
  assert.equal(halted.hull, 90);
  const charged = drive(
    halted,
    (c) => c.shield === 100,
    () => ({}),
  );
  assert.equal(charged.hull, 90);
  assert.equal(to(charged, 30).hull, 90);
});

test('Un rebord maintenu ne redéclenche aucun choc à l’entrée des fourches', () => {
  const controls = { throttle: true, steer: -1 };
  const pinned = to(startConvoy('noveria'), 30, controls);
  assert.equal(pinned.x, -edge);
  assert.equal(pinned.hull, 90);
  assert.equal(to(pinned, 75, controls).hull, pinned.hull);
});

test('Les sauvegardes sont limitées aux zones, points sûrs et branches déjà franchies', () => {
  const fresh = startConvoy('noveria');
  const first = drive(fresh, marker);
  const snap = convoySnapshot(first);
  assert.ok(validConvoySnapshot('noveria', snap));
  const validCopy = Object.assign(Object.create(null), snap);
  assert.ok(validConvoySnapshot('noveria', validCopy));
  for (const zone of ['__proto__', 'constructor', 'therum', 'NOVERIA', true, {}, null, undefined]) {
    assert.equal(convoyRoute(zone), null);
    assert.equal(startConvoy(zone), null);
    assert.equal(validConvoySnapshot(zone, snap), false);
  }
  assert.equal(startConvoy('ilos', snap), null);
  const wrong = [
    { version: 2 },
    { version: '1' },
    { zone: 'ilos' },
    { checkpoint: 2 },
    { checkpoint: 0 },
    { checkpoint: 0, branches: [] },
    { checkpoint: 1.1 },
    { checkpoint: '1' },
    { checkpoint: -1 },
    { checkpoint: 3 },
    { hull: 0 },
    { hull: 95 },
    { hull: NaN },
    { hull: '90' },
    { hull: 120 },
    { branches: ['LEFT'] },
    { branches: [] },
    { branches: ['left', 'right'] },
    { branches: [null] },
    { branches: 'left' },
    { branches: Array(1) },
    { branches: Object.assign(['left'], { extra: true }) },
    { branches: { 0: 'left', length: 1 } },
    { x: 0 },
    { speed: 0 },
    { shield: 100 },
    { status: 'arrived' },
    { [Symbol('extra')]: true },
  ];
  for (const invalid of [
    ...wrong.map((changes) => ({ ...snap, ...changes })),
    [],
    {},
    false,
    '',
    Object.create(snap),
  ]) {
    assert.equal(validConvoySnapshot('noveria', invalid), false);
    assert.equal(startConvoy('noveria', invalid), null);
  }
  assert.equal(validConvoySnapshot('noveria', null), false);
  for (const key of Object.keys(snap)) {
    const missing = { ...snap };
    delete missing[key];
    assert.equal(startConvoy('noveria', missing), null);
  }
  const restored = startConvoy('noveria', snap);
  snap.branches[0] = 'right';
  assert.deepEqual(first.branches, ['left']);
  assert.deepEqual(restored.branches, ['left']);
});

test('Les propriétés calculées ne sont jamais exécutées pendant la lecture d’une balise', () => {
  const snap = { version: 1, zone: 'ilos', checkpoint: 1, hull: 90, branches: ['right'] };
  let reads = 0;
  const get = () => {
    reads++;
    return 'right';
  };
  for (const fields of [
    Object.defineProperty({ ...snap }, 'hull', { get, enumerable: true }),
    { ...snap, branches: Object.defineProperty(['left'], '0', { get, enumerable: true }) },
    Object.defineProperty({ ...snap }, 'version', { enumerable: false }),
  ]) {
    assert.equal(startConvoy('ilos', fields), null);
  }
  assert.equal(reads, 0);
});
