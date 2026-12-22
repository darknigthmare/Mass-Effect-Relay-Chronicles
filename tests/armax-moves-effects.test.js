import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { ARMAX_BOSSES } from '../src/armax-expansion-data.js';
import { armaxRepertoire, armaxResourceLabel } from '../src/armax-moves.js';
import {
  armaxCPUInput,
  createArmaxMatch,
  nextArmaxRound,
  pauseArmaxMatch,
  requestArmaxFinisher,
  skipArmaxFinisher,
  stepArmaxMatch,
} from '../src/armax-engine.js';

const match = (a, b = 1, distance = 0.68) => {
  const s = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[a], ARMAX_FIGHTERS[b]], mode: 'training', repertoire: true });
  s.players[0].x = 0;
  s.players[1].x = distance;
  return s;
};
const run = (s, n, left = {}, right = {}) => {
  for (let i = 0; i < n; i++) stepArmaxMatch(s, [left, right]);
};
const play = (s, attack, n, options = {}, opponent = {}) => {
  run(s, 1, { attack, ...options }, opponent);
  run(s, n - 1, options, opponent);
};
const loss = (p) => p.profile.life + p.profile.shield - p.hp - p.shield;

test('the legacy rule set ignores the extra buttons and does not expose a kit', () => {
  const s = createArmaxMatch({ fighters: ARMAX_FIGHTERS.slice(0, 2) });
  for (const attack of ['S2', 'S3', 'S4']) {
    run(s, 1, { attack });
    assert.equal(s.players[0].action, null);
  }
  assert.equal(armaxResourceLabel(s.players[0]), '');
  play(s, 'L', 1);
  assert.equal(s.players[0].action.damage, 55);
});

test('all ten supers spend 100 on acceptance, deal their budget once and never generate meter', () => {
  for (const [i, profile] of ARMAX_FIGHTERS.entries()) {
    const s = match(i),
      [a, b] = s.players;
    a.meter = 99;
    play(s, 'super', 6);
    assert.equal(a.meter, 99);
    assert.equal(a.action, null);
    a.meter = 100;
    play(s, 'super', 110);
    assert.equal(loss(b), armaxRepertoire(profile.id).super.damage, profile.name);
    assert.equal(a.meter, 0);
    assert.equal(b.meter, 0);
  }
});

test('a confirmed light cancels into heavy with scaling, while a guarded light cannot', () => {
  for (const guard of [false, true]) {
    const s = match(0);
    play(s, 'L', 7, {}, { guard });
    run(s, 1, { attack: 'H' });
    run(s, 24, {}, { guard });
    assert.equal(loss(s.players[1]), guard ? 0 : 45 + 80);
    assert.equal(s.players[0].lastMove, guard ? 'Coup de paume au poignet' : 'Crosse descendante');
  }
});

test('Mara spends three salvos, rejects an empty attack and reloads only after recovery', () => {
  const s = match(0, 1, 5),
    [a] = s.players;
  for (let i = 0; i < 3; i++) play(s, 'S', 80);
  assert.equal(a.kit.salvos, 0);
  play(s, 'S', 8);
  assert.equal(a.action, null);
  play(s, 'S4', 46);
  assert.equal(a.kit.salvos, 0);
  run(s, 1);
  assert.equal(armaxResourceLabel(a), 'Salves 3/3');
  play(s, 'S3', 50, { holdSpecial: true });
  assert.equal(a.kit.salvos, 3);
  assert.ok(a.x < 0);
});

test('Tavin blocks one ordinary projectile with a cover and cannot parry a super', () => {
  const s = match(1, 0, 4),
    [a, b] = s.players;
  play(s, 'S2', 54);
  assert.ok(a.kit.cover);
  run(s, 1, {}, { attack: 'S' });
  run(s, 54);
  assert.equal(a.kit.cover, null);
  assert.equal(loss(a), 0);
  b.meter = 100;
  run(s, 1, {}, { attack: 'super' });
  run(s, 23);
  play(s, 'S3', 28);
  assert.equal(loss(a), 285);
  assert.equal(loss(b), 0);
});

test('Tavin deflects a light projectile only in the active window', () => {
  const s = match(1, 0, 4),
    [a, b] = s.players;
  run(s, 1, {}, { attack: 'S' });
  run(s, 26);
  play(s, 'S3', 30);
  assert.equal(loss(a), 0);
  assert.equal(loss(b), 80);
});

test('Ilyra stasis protects the immobilized target and repeated control grants immunity', () => {
  const s = match(2),
    [a, b] = s.players;
  play(s, 'S3', 60);
  assert.ok(b.kit.stasis > 0);
  play(s, 'L', 10, {}, { attack: 'L' });
  assert.equal(loss(b), 0);
  assert.equal(loss(a), 0);
  assert.equal(a.meter, 0);
  run(s, 20);
  play(s, 'S3', 26);
  assert.ok(b.kit.immunity > 0);
  assert.ok(b.kit.stasis > 0);
  run(s, 60);
  assert.equal(b.kit.stasis, 0);
  play(s, 'S3', 26);
  assert.equal(b.kit.stasis, 0);
});

test('Ilyra can only launch an unprotected target', () => {
  for (const shield of [0, 90]) {
    const s = match(2),
      b = s.players[1];
    Object.assign(b, { shield, shieldDelay: 300 });
    play(s, 'S2', 34);
    assert.equal(b.y > 0, !shield);
  }
});

test('Keela can recall a relay without damage, a lost relay imposes a cooldown, and a drone locks its zone', () => {
  const s = match(3, 1, 4),
    [a, b] = s.players;
  play(s, 'S', 60);
  assert.equal(a.kit.devices, 1);
  play(s, 'S4', 40);
  assert.equal(a.kit.devices, 0);
  assert.equal(a.kit.cooldown, 0);
  play(s, 'S2', 1);
  b.x = 2;
  run(s, 70);
  assert.equal(loss(b), 0);
  b.x = 0.75;
  play(s, 'S', 80);
  assert.equal(loss(b), 105);
  assert.ok(a.kit.cooldown > 0);
  play(s, 'S2', 10);
  assert.equal(a.action, null);
});

test('Ghoran earns anchor by guarding a heavy and spends it on a single light during the heavy step', () => {
  for (const low of [false, true]) {
    const s = match(4),
      [a] = s.players;
    run(s, 1, { guard: true }, { attack: 'H' });
    run(s, 70, { guard: true });
    assert.equal(a.kit.anchor, 1);
    run(s, 1, { right: true, attack: 'H' }, { attack: 'L', down: low });
    run(s, 10);
    assert.equal(loss(a) > 0, low);
    assert.equal(a.kit.anchor, low ? 1 : 0);
  }
});

test('Neral cloak expires on attack or timeout and is frozen during pause', () => {
  const s = match(5),
    [a] = s.players;
  play(s, 'S2', 42);
  const remaining = a.kit.cloak;
  assert.ok(remaining > 0);
  pauseArmaxMatch(s);
  run(s, 100);
  assert.equal(a.kit.cloak, remaining);
  pauseArmaxMatch(s, false);
  play(s, 'L', 1);
  assert.equal(a.kit.cloak, 0);
  run(s, 60);
  play(s, 'S2', 58);
  assert.equal(a.kit.cloak, 0);
});

test('Selek never arms two devices together, can trigger one at distance, and purges the rest', () => {
  const s = match(6, 1, 4),
    [a, b] = s.players;
  play(s, 'S', 70);
  play(s, 'S', 70);
  assert.equal(a.kit.devices, 2);
  assert.equal(s.projectiles.filter((p) => !p.armed).length, 1);
  b.x = 1.85;
  play(s, 'S3', 70);
  assert.equal(loss(b), 100);
  assert.equal(a.kit.devices, 1);
  play(s, 'S4', 50);
  assert.equal(s.projectiles.length, 0);
  assert.equal(loss(b), 100);
});

test('Varek counter reacts to mid contact only and leaves a temporary opening bonus', () => {
  for (const low of [false, true]) {
    const s = match(7, 0),
      [a, b] = s.players;
    run(s, 1, { attack: 'S2' }, { attack: 'L', down: low });
    run(s, 60);
    assert.equal(loss(b), low ? 0 : 115);
    assert.equal(loss(a), low ? 40 : 0);
    assert.equal(a.kit.reading > 0, !low);
    play(s, 'S', 1);
    assert.equal(a.kit.reading, 0);
    assert.equal(a.action.hitstun, low ? 34 : 46);
  }
});

test('Dalo spends a finite reserve on startup and cannot restore after interruption or at full shield', () => {
  const s = match(8),
    [a] = s.players;
  play(s, 'S', 6);
  assert.equal(a.specialCharges, 2);
  Object.assign(a, { shield: 0, shieldDelay: 300 });
  run(s, 1, { attack: 'S' }, { attack: 'L' });
  run(s, 60);
  assert.equal(a.specialCharges, 1);
  assert.equal(a.shield, 0);
  play(s, 'S', 42);
  assert.equal(a.shield, 0);
  run(s, 1);
  assert.equal(a.shield, 120);
  play(s, 'S', 60);
  assert.equal(a.shield, 120);
  assert.equal(a.specialCharges, 0);
});

test('Nyra fixes a marker to the floor, spends it on the next shot, and resets it each round', () => {
  const s = match(9, 1, 4),
    [a, b] = s.players;
  play(s, 'S2', 1);
  b.x = 3;
  run(s, 50);
  assert.equal(a.kit.marker.x, 4);
  play(s, 'S', 1);
  assert.equal(a.kit.marker, null);
  assert.equal(a.action.marked, true);
  run(s, 25);
  assert.equal(s.projectiles[0].move.marked, true);
  run(s, 65);
  play(s, 'S2', 40);
  assert.ok(a.kit.marker);
  s.roundFrames = 1;
  run(s, 1);
  assert.equal(nextArmaxRound(s), true);
  assert.equal(s.players[0].kit.marker, null);
  assert.equal(s.repertoire, true);
});

test('stationary bosses retain their position and routine under repertoire attacks', () => {
  const boss = ARMAX_BOSSES.find((p) => p.encounter.stationary);
  const s = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[2], boss], repertoire: true });
  const [a, b] = s.players;
  const initial = b.x;
  a.x = initial - 0.68;
  play(s, 'throw', 60, { left: true });
  play(s, 'S3', 60);
  assert.equal(b.x, initial);
  assert.equal(b.kit.stasis, 0);
  assert.ok(b.encounterState);
});

test('all ten CPU profiles can win against an idle opponent and launch their own finisher once', () => {
  for (const profile of ARMAX_FIGHTERS) {
    const s = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[0], profile], repertoire: true });
    s.wins[1] = 1;
    for (let i = 0; i < 1800 && !s.result; i++) stepArmaxMatch(s, [{}, armaxCPUInput(s)]);
    assert.equal(s.result?.winner, 1, profile.name);
    const before = structuredClone(s.result);
    assert.equal(requestArmaxFinisher(s), true);
    const finisher = armaxRepertoire(profile.id).finisher;
    assert.equal(s.finisherFrames, 60 * finisher.durationSeconds);
    assert.equal(s.lastEvent, finisher.name);
    assert.equal(requestArmaxFinisher(s), false);
    run(s, 60);
    assert.equal(s.finisherFrames, 60 * (finisher.durationSeconds - 1));
    skipArmaxFinisher(s);
    assert.equal(s.finisherFrames, 0);
    assert.deepEqual(s.result, before);
  }
});

test('the first direction of a special survives a side switch and hitstop, invalid signs fall back to facing', () => {
  for (const [motionFacing, expected] of [
    [-1, -1],
    [0, 1],
    [2, 1],
    [undefined, 1],
  ]) {
    const s = match(0);
    s.hitstop = 3;
    play(s, 'S', 4, { motionFacing });
    assert.equal(s.players[0].action.facing, expected);
  }
});
