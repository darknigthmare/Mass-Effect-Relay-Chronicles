import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { ARMAX_BOSSES } from '../src/armax-expansion-data.js';
import { armaxCPUInput, createArmaxMatch, pauseArmaxMatch, stepArmaxMatch } from '../src/armax-engine.js';
import { IVEN_ID } from '../src/armax-thermal.js';

const iven = ARMAX_BOSSES.find((b) => b.id === IVEN_ID);
function match(phase, repertoire = false) {
  const state = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[0], iven], repertoire });
  state.players[1].hp = [1350, 750, 400][phase];
  return state;
}
const tick = (s, input = {}) => stepArmaxMatch(s, [input, armaxCPUInput(s)]);
function until(s, condition, input = {}) {
  for (let i = 0; i < 350 && !condition(); i++) tick(s, input);
  assert.ok(condition(), 'Expected Iven to reach the next action step');
}
function nextCast(s, kind) {
  const boss = s.players[1];
  const previous = boss.action;
  until(s, () => boss.action && boss.action !== previous);
  assert.equal(boss.action.thermal, kind);
  return boss.action;
}

test('Iven locks the capsule before the player moves, then cools only the marked surface for 90 steps', () => {
  for (const repertoire of [false, true]) {
    const s = match(0, repertoire),
      [player, boss] = s.players;
    const a = nextCast(s, 'capsule'),
      t = boss.encounterState.thermal;
    const x = player.x;
    assert.deepEqual([a.startup, a.recovery], [42, 36]);
    until(s, () => t.zone, { left: true });
    assert.equal(a.targetX, x);
    assert.deepEqual(t.zone, { x, radius: a.areaRadius, frames: 90 });
    assert.equal(t.heat, 50);
    assert.equal(t.slowed, false);
    until(s, () => t.zone.frames === 80);
    assert.equal(player.shield, 220);
    player.x = x;
    tick(s);
    assert.equal(t.slowed, true);
    tick(s, { left: true });
    assert.ok(Math.abs(x - player.x - player.profile.speed / 120) < 1e-8);
    tick(s, { jump: true });
    assert.ok(player.y > 0);
    assert.equal(t.slowed, false);
    until(s, () => player.y === 0);
    assert.equal(t.slowed, true);
    player.x = x + a.areaRadius + 0.01;
    tick(s);
    assert.equal(t.slowed, false);
    const before = player.x;
    tick(s, { right: true });
    assert.ok(Math.abs(player.x - before - player.profile.speed / 60) < 1e-8);
    until(s, () => t.zone === null);
    assert.equal(player.shield, 220);
  }
});

test('a capsule damages once, its field freezes during pause and disappears on a threshold change', () => {
  const s = match(0),
    [player, boss] = s.players;
  nextCast(s, 'capsule');
  until(s, () => boss.encounterState.thermal.zone);
  assert.equal(player.shield, 100);
  pauseArmaxMatch(s, true);
  const before = structuredClone(s);
  for (let i = 0; i < 60; i++) tick(s, { right: true });
  assert.deepEqual(s, before);
  pauseArmaxMatch(s, false);
  until(s, () => !boss.action);
  assert.equal(player.shield, 100);
  boss.hp = 750;
  tick(s);
  assert.equal(boss.encounterState.thermal.zone, null);
  assert.equal(boss.encounterState.thermal.slowed, false);
  for (let i = 0; i < 80; i++) stepArmaxMatch(s, [{}, { attack: 'encounter' }]);
  assert.equal(boss.action, null);
  assert.equal(player.shield, 100);
});

test('Iven ejects after two capsules and taking a hit while venting cannot overfill the next cartridge', () => {
  const s = match(0),
    [player, boss] = s.players;
  const first = nextCast(s, 'capsule'),
    t = boss.encounterState.thermal;
  until(s, () => !boss.action, { left: true });
  assert.equal(first.ejectionFrame, 0);
  assert.equal(t.heat, 50);
  const second = nextCast(s, 'capsule');
  until(s, () => t.heat === 100, { right: true });
  assert.equal(second.ejectionFrame, 0);
  until(s, () => second.ejectionFrame === 1);
  assert.ok(t.heat < 100);
  player.x = boss.x - 0.7;
  tick(s, { attack: 'L' });
  until(s, () => !boss.action);
  assert.equal(t.heat, 0);
  nextCast(s, 'capsule');
  until(s, () => t.heat > 0);
  assert.equal(t.heat, 50);
});

test('an interrupted draw loses pressure and switches valve, a completed one powers the next capsule', () => {
  const s = match(1),
    [player, boss] = s.players;
  const draw = nextCast(s, 'reload'),
    t = boss.encounterState.thermal;
  assert.deepEqual([draw.startup, draw.recovery], [54, 42]);
  assert.equal(t.valve, 1);
  until(s, () => draw.frame === 36);
  assert.ok(t.pressure > 0 && t.pressure < 100);
  player.x = boss.x - 0.7;
  tick(s, { attack: 'L' });
  until(s, () => !boss.action);
  assert.equal(t.pressure, 0);
  assert.equal(t.loaded, false);
  const retry = nextCast(s, 'reload');
  assert.equal(t.valve, 2);
  until(s, () => retry.frame === retry.startup);
  assert.equal(t.loaded, false);
  tick(s);
  assert.equal(t.loaded, true);
  assert.equal(t.pressure, 100);
  assert.equal(player.shield, 220);
  const discharge = nextCast(s, 'capsule');
  until(s, () => t.zone, { left: true });
  assert.equal(t.loaded, false);
  assert.equal(t.pressure, 0);
  assert.equal(t.heat, 100);
  until(s, () => discharge.ejectionFrame > 0);
  nextCast(s, 'reload');
  assert.equal(t.valve, 1);
});

test('Iven closes distance for a short frontal jet, then steps back during the ejection', () => {
  for (const variant of ['stationary', 'escape', 'guard']) {
    const s = match(2),
      [player, boss] = s.players;
    const a = nextCast(s, 'jet'),
      t = boss.encounterState.thermal;
    assert.deepEqual([a.startup, a.active, a.recovery], [30, 6, 54]);
    assert.ok(Math.abs(player.x - boss.x) < a.range);
    const start = boss.x;
    const input = variant === 'escape' ? { left: true } : variant === 'guard' ? { guard: true } : {};
    until(s, () => a.frame === a.startup, input);
    assert.equal(t.heat, 100);
    until(s, () => a.ejectionFrame === 1, input);
    assert.equal(player.shield, { stationary: 100, escape: 220, guard: 214 }[variant]);
    assert.ok(boss.x > start);
    until(s, () => a.ejectionFrame === 20);
    assert.ok(Math.abs(boss.x - start - 1.3) < 1e-8);
    assert.equal(t.heat, 0);
    player.x = boss.x - 0.68;
    tick(s, { attack: 'L' });
    until(s, () => !boss.action);
    assert.equal(boss.shield, 165);
  }
});

test('thermal data remain local to one encounter, never a general fighter debuff', () => {
  const s = match(2),
    other = match(2);
  nextCast(s, 'jet');
  assert.equal(other.players[1].encounterState.thermal.heat, 0);
  assert.notDeepEqual(s.players[1].profile.encounter, iven.encounter);
  for (const p of ARMAX_BOSSES.filter((p) => p.id !== IVEN_ID)) {
    const duel = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[0], p] });
    assert.equal(duel.players[1].encounterState.thermal, undefined);
  }
});
