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
