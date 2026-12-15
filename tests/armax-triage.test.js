import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { ARMAX_BOSSES } from '../src/armax-expansion-data.js';
import { createArmaxMatch, armaxCPUInput, stepArmaxMatch } from '../src/armax-engine.js';
import { triageSignals } from '../src/armax-triage.js';

const tick = (s, input = {}) => stepArmaxMatch(s, [input, armaxCPUInput(s)]);
function awaitCast(s) {
  for (let i = 0; i < 300; i++) {
    tick(s);
    if (s.players[1].action?.frame === 1) return s.players[1].action;
  }
  assert.fail('Expected a triage action');
}

function setup(phase, repertoire = false) {
  const s = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[0], ARMAX_BOSSES[2]], repertoire });
  s.players[1].hp = [1350, 750, 400][phase];
  return { s, action: awaitCast(s) };
}

test('Halek keeps the three warnings and recoveries, and all three allow walking clear', () => {
  const reference = structuredClone(ARMAX_BOSSES);
  for (const phase of [0, 1, 2]) {
    for (const repertoire of [true, false]) {
      const { s, action } = setup(phase, repertoire);
      assert.equal(action.startup, [48, 42, 54][phase]);
      assert.equal(action.recovery, [30, 36, 48][phase]);
      const lock = action.targetX;
      for (let i = 1; i < action.startup + action.active + action.recovery; i++) {
        tick(s, { left: true });
        assert.equal(action.targetX, lock);
      }
      assert.equal(s.players[1].action, null);
      assert.equal(s.players[0].shield, 220);
      assert.equal(s.projectiles.length, 0);
    }
  }
  assert.deepEqual(ARMAX_BOSSES, reference);
});

test('only the connected module discharges, and phase two swaps the live module in place', () => {
  for (const phase of [0, 1]) {
    const { s, action } = setup(phase);
    const signals = triageSignals(action);
    assert.equal(signals.length, 2);
    assert.deepEqual(
      signals.map((z) => z.highlight),
      [true, false],
    );
    s.players[0].x = signals[1].x;
    const next = awaitCast(s);
    assert.equal(s.players[0].shield, 220);
    if (phase === 1) {
      assert.deepEqual(
        next.triage.map((z) => z.x),
        signals.map((z) => z.x),
      );
      assert.deepEqual(
        next.triage.map((z) => z.number),
        [0, 2],
      );
      while (next.frame <= next.startup) tick(s);
      assert.equal(s.players[0].shield, 100);
    }
  }
});

test('the final sequence discharges in the visible order, each sector can connect, one damage budget', () => {
  for (const target of [0, 1, 2]) {
    const { s, action } = setup(2);
    s.players[0].x = action.triage[target].x;
    const lit = new Set(),
      pulses = new Set();
    while (action.frame <= action.startup + action.active) {
      for (const zone of triageSignals(action)) {
        if (zone.highlight) lit.add(zone.number);
        if (zone.active) pulses.add(zone.number);
      }
      if (action.contacted) s.players[0].x = action.triage[2].x;
      tick(s);
    }
    assert.deepEqual([...lit], [1, 2, 3]);
    assert.deepEqual([...pulses], [1, 2, 3]);
    assert.equal(s.players[0].shield, 100);
    assert.deepEqual(triageSignals(action), []);
  }
});

test('a threshold change cancels all remaining sectors and other bosses keep their own routines', () => {
  const { s } = setup(0);
  s.players[1].hp = 400;
  tick(s);
  assert.deepEqual(triageSignals(s.players[1].action), []);
  assert.equal(s.players[1].encounterState.phase, 2);
  const other = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[0], ARMAX_BOSSES[0]] });
  assert.equal(awaitCast(other).triage, undefined);
  assert.deepEqual(other.players[1].profile.encounter, ARMAX_BOSSES[0].encounter);
});

test('a low strike breaks the wired beacon once, without a hit, meter or damage to Halek', () => {
  for (const repertoire of [false, true]) {
    const { s, action } = setup(0, repertoire);
    tick(s, { attack: 'L', down: true });
    for (let i = 0; i < 9; i++) tick(s);
    assert.equal(action.beaconBroken, true);
    assert.deepEqual(triageSignals(action), []);
    assert.equal(s.players[0].action.hit, false);
    assert.equal(s.players[0].action.contacted, true);
    assert.match(s.lastEvent, /Balise détruite/);
    const id = s.eventId;
    for (let i = 0; i < 55; i++) tick(s);
    assert.equal(s.eventId, id);
    for (const p of s.players) {
      assert.equal(p.meter, 0);
      assert.equal(p.shield, p.profile.shield);
    }
  }
});

test('the decoy, an upright strike and a grab never interrupt a floor beacon', () => {
  for (const input of [{ attack: 'L', down: true }, { attack: 'L' }, { attack: 'throw' }]) {
    const { s, action } = setup(0);
    if (input.down) s.players[0].x = action.triage[1].x;
    tick(s, input);
    for (let i = 0; i < 26; i++) tick(s);
    assert.equal(action.beaconBroken, false);
    s.players[0].x = action.targetX;
    for (let i = 0; i < 25; i++) tick(s);
    assert.equal(s.players[0].shield, 100);
  }
});

test('the relay probe protects the beacon until a standing strike or projectile disables it', () => {
  for (const repertoire of [false, true]) {
    for (const attack of ['L', 'S']) {
      const { s, action } = setup(1, repertoire);
      assert.equal(action.probe.disabled, false);
      assert.equal(action.probe.x, action.targetX + 1.1);
      tick(s, { attack });
      for (let i = 0; i < 50; i++) tick(s);
      assert.equal(action.probe.disabled, true);
      assert.equal(action.beaconBroken, true);
      assert.equal(s.players[0].shield, 220);
      assert.equal(s.players[1].shield, 220);
      assert.equal(s.players[0].meter, 0);
      assert.equal(s.projectiles.length, 0);
      assert.match(s.lastEvent, /reconnexion/);
      const next = awaitCast(s);
      assert.equal(next.probe.disabled, false);
      assert.equal(next.targetX, action.triage[1].x);
    }
  }
});

test('a low strike misses the elevated probe but Halek can be hit while reconnecting', () => {
  const low = setup(1);
  tick(low.s, { attack: 'L', down: true });
  for (let i = 0; i < 45; i++) tick(low.s);
  assert.equal(low.action.probe.disabled, false);
  assert.equal(low.s.players[0].shield, 100);
  const { s, action } = setup(1);
  s.players[1].x = s.players[0].x + 0.95;
  tick(s, { attack: 'L' });
  for (let i = 0; i < 48; i++) tick(s);
  assert.equal(action.probe.disabled, true);
  assert.equal(s.players[1].shield, 220);
  tick(s, { attack: 'L' });
  for (let i = 0; i < 6; i++) tick(s);
  assert.equal(s.players[1].shield, 165);
  assert.equal(s.players[1].action, null);
});

test('interceptions must connect before the first discharge step', () => {
  for (const attack of ['L', 'S']) {
    for (const offset of [0, 1]) {
      const { s, action } = setup(attack === 'L' ? 0 : 1);
      const startup = attack === 'L' ? 5 : 12;
      const wait = action.startup - startup - action.frame - 1 + offset;
      for (let i = 0; i < wait; i++) tick(s);
      tick(s, { attack, down: attack === 'L' });
      for (let i = 0; i < startup + 2; i++) tick(s);
      assert.equal(action.beaconBroken, offset === 0);
      assert.equal(s.players[0].shield, offset ? 100 : 220);
    }
  }
});

test('final sectors cannot be broken and ejection starts only after pulse three, leaving Halek vulnerable', () => {
  const { s, action } = setup(2);
  tick(s, { attack: 'L', down: true });
  for (let i = 2; i < action.startup + action.active; i++) tick(s, { left: true });
  assert.equal(action.ejectionFrame, 0);
  assert.equal(s.players[1].action, action);
  tick(s);
  assert.equal(action.ejectionFrame, 1);
  assert.match(s.lastEvent, /Cartouche éjectée/);
  s.players[0].x = s.players[1].x - 0.95;
  tick(s, { attack: 'L' });
  for (let i = 0; i < 6; i++) tick(s);
  assert.equal(s.players[1].shield, 165);
  assert.equal(s.players[1].action, null);
});

test('local versus accepts two independent players and excludes encounters and CPU commands', () => {
  const s = createArmaxMatch({ mode: 'local', fighters: ARMAX_FIGHTERS.slice(0, 2) });
  assert.deepEqual(armaxCPUInput(s), {});
  stepArmaxMatch(s, [{ right: true }, { left: true }]);
  assert.ok(s.players[0].x > -2.25);
  assert.ok(s.players[1].x < 2.25);
  const fighters = [ARMAX_FIGHTERS[0], ARMAX_BOSSES[2]];
  assert.throws(() => createArmaxMatch({ mode: 'local', fighters }), TypeError);
  assert.throws(() => createArmaxMatch({ mode: 'local', fighters: fighters.reverse() }), TypeError);
});

test('the probe absorbs a point-blank projectile instead of letting it also damage Halek', () => {
  const s = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[0], ARMAX_BOSSES[2]] });
  const [player, boss] = s.players;
  boss.hp = 750;
  boss.x = player.x + 0.68;
  const action = awaitCast(s);
  tick(s, { attack: 'S' });
  for (let i = 0; i < 50; i++) tick(s);
  assert.equal(action.probe.disabled, true);
  assert.equal(boss.shield, 220);
  assert.equal(s.projectiles.length, 0);
});

test('only armed ground devices break the beacon, airborne projectiles pass above it', () => {
  const { s, action } = setup(0);
  tick(s, { attack: 'S' });
  for (let i = 0; i < 17; i++) tick(s);
  assert.equal(action.beaconBroken, false);
  assert.equal(s.projectiles.length, 1);
  const mine = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[6], ARMAX_BOSSES[2]] });
  const cast = awaitCast(mine);
  mine.players[0].x = cast.targetX - 0.75;
  tick(mine, { attack: 'S' });
  for (let i = 0; i < 25; i++) tick(mine);
  assert.ok(mine.projectiles[0].armed > 0);
  assert.equal(cast.beaconBroken, false);
  for (let i = 0; i < 16; i++) tick(mine);
  assert.equal(cast.beaconBroken, true);
  assert.equal(mine.projectiles.length, 0);
  assert.equal(mine.players[0].meter, 0);
});
