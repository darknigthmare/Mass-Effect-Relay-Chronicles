import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { createArmaxMatch, stepArmaxMatch, pauseArmaxMatch } from '../src/armax-engine.js';
import { createPracticeSession } from '../src/armax-practice-ui.js';
import { createPracticeLab, practiceLessons } from '../src/armax-practice-lab.js';
import { armaxMeleeBounds, armaxMeleeHits, armaxShotHits } from '../src/armax-hitboxes.js';

function training(a = 0, b = 1, repertoire = true) {
  const lab = createPracticeLab();
  let state = createArmaxMatch({
    fighters: [ARMAX_FIGHTERS[a], ARMAX_FIGHTERS[b]],
    mode: 'training',
    repertoire,
  });
  const control = (name, data) => (state = lab.control(name, state, data));
  const tick = (input = {}, count = 1) => {
    for (let i = 0; i < count; i++) {
      const pair = lab.inputs(input, state);
      stepArmaxMatch(state, pair);
      lab.observe(state, pair);
    }
  };
  function until(condition, input, limit = 180) {
    for (let i = 0; i < limit; i++) {
      if (condition(...state.players)) return;
      tick(input);
    }
    assert.fail('Timed out during ' + lab.task?.id + ' for ' + a + '/' + b + ', ' + lab.diagnosis);
  }
  const start = (lesson) => {
    control('lesson', { lesson });
    assert.equal(lab.task?.id, lesson);
    assert.equal(lab.complete, false);
  };
  const strike = (attack, delay = 28) => {
    tick({ attack });
    tick({}, delay);
  };
  const check = () => assert.ok(lab.complete, lab.task.id + ' for ' + a + '/' + b + ', ' + lab.diagnosis);
  return {
    lab,
    control,
    start,
    tick,
    until,
    strike,
    check,
    get state() {
      return state;
    },
  };
}

for (const repertoire of [false, true]) {
  test('normal lessons use actual combat for every fighter, repertoire=' + repertoire, () => {
    for (let i = 0; i < ARMAX_FIGHTERS.length; i++) {
      const { start, tick, until, strike, check } = training(i, (i + 1) % ARMAX_FIGHTERS.length, repertoire);
      start('distance');
      until((p, t) => t.x - p.x < 1, { right: true });
      strike('L');
      check();
      start('high');
      tick({ guard: true }, 72);
      check();
      start('low');
      tick({ guard: true, down: true }, 72);
      check();
      start('throw');
      strike('throw');
      check();
      start('punish');
      until((p) => p.blockstun > 0, { guard: true });
      until((p) => p.blockstun <= 4, { guard: true });
      strike('L');
      check();
      start('confirm');
      tick({ attack: 'L' });
      until((p) => p.action?.hit);
      strike('M');
      check();
      start('shield');
      tick({}, 300);
      check();
      start('super');
      strike('super', 65);
      check();
    }
  });
}

test('only applicable lessons appear, including projectile, reload, biotic and deployment', () => {
  const plain = training(1, 4);
  assert.equal(practiceLessons(plain.state).length, 8);
  const mara = training();
  mara.start('reload');
  assert.equal(mara.state.players[0].kit.salvos, 0);
  mara.strike('S4', 80);
  mara.check();
  for (const target of [1, 3]) {
    const t = training(0, target);
    t.start('interrupt');
    t.until((p, b) => b.action);
    t.strike('L');
    t.check();
    assert.equal(t.state.projectiles.length, 0);
    assert.equal(t.state.players[1].kit.cover, null);
  }
  const biotic = training(1, 2);
  biotic.start('biotic');
  biotic.tick({}, 80);
  assert.ok(biotic.state.players[0].kit.stasis > 0);
  biotic.tick({ guard: true }, 10);
  assert.equal(biotic.lab.complete, false);
  biotic.control('reset');
  biotic.tick({ guard: true }, 125);
  biotic.check();

  for (const index of [0, 4, 8]) {
    const approach = training(index, 1);
    approach.start('approach');
    approach.until(() => approach.state.projectiles.length);
    approach.tick({ jump: true, right: true });
    approach.until((p, b) => b.x - p.x < 1, { right: true });
    approach.until((p) => !p.y);
    approach.strike('L');
    approach.check();
  }
});

test('failed guard and missed light do not complete lessons, retries reset the actors and history', () => {
  const t = training();
  t.start('low');
  t.tick({ guard: true }, 72);
  assert.equal(t.lab.complete, false);
  assert.match(t.lab.diagnosis, /Touche reçue/);
  const prior = t.state;
  t.control('reset');
  assert.notEqual(t.state, prior);
  assert.equal(t.lab.history.length, 0);
  t.tick({ guard: true, down: true }, 72);
  t.check();
  assert.match(t.lab.diagnosis, /Garde/);
  t.control('next');
  assert.equal(t.lab.task.id, 'throw');
  t.start('distance');
  t.strike('L');
  assert.equal(t.lab.complete, false);
  assert.match(t.lab.diagnosis, /hors de portée/);
  t.control('record');
  t.control('meter');
  assert.equal(t.lab.mode, 'idle');
  assert.equal(t.state.players[0].meter, 0);
});

test('free settings, recording, replay and pause share the simulation input path', () => {
  const t = training(0, 8);
  t.control('apply', {
    side: 'right',
    position: 'wall',
    hp0: '50',
    shield1: '0',
    meter0: '100',
    salvos0: '1',
    reserves1: '0',
    dummy: 'low',
  });
  const [p, b] = t.state.players;
  assert.ok(p.x > b.x && b.x < -6 && p.facing === -1 && b.facing === 1);
  assert.equal(p.hp, p.profile.life / 2);
  assert.deepEqual([p.kit.salvos, p.meter, b.shield, b.specialCharges], [1, 100, 0, 0]);
  t.tick();
  assert.equal(b.guarding, 'low');
  t.control('record');
  t.control('meter');
  assert.equal(b.meter, 300);
  t.tick({ right: true }, 3);
  t.tick({ attack: 'L', down: true });
  t.control('stop');
  assert.equal(t.lab.length, 4);
  t.control('close');
  assert.ok(t.state.players[0].x > 0);
  t.control('play');
  t.tick({}, 4);
  assert.equal(t.state.players[1].action.level, 'low');
  assert.match(t.lab.history[0].command, /↓ .+ Léger/);
  const snapshot = structuredClone(t.lab.history);
  pauseArmaxMatch(t.state, true);
  t.control('reset');
  assert.equal(t.state.paused, true);
  assert.deepEqual(t.lab.history, snapshot);
  pauseArmaxMatch(t.state, false);
  t.control('stop');
  t.control('reset');
  assert.equal(t.state.players[0].x, p.x);
});

test('input diagnosis waits for buffer expiry and the history is bounded', () => {
  const t = training();
  t.tick({ attack: 'super' });
  assert.equal(t.lab.diagnosis, '');
  t.tick({}, 6);
  assert.match(t.lab.diagnosis, /jauge insuffisante/);
  for (let i = 0; i < 20; i++) t.tick({ right: !!(i % 2), left: !(i % 2) });
  assert.equal(t.lab.history.length, 12);
  assert.equal(t.lab.history[0].tick, t.state.ticks);
});

test('displayed collision bounds respect facing, reach, crouching attacks, traps and projectile height', () => {
  const p = { x: 0, y: 0, kit: {}, profile: { height: 4 } };
  const a = { range: 1.2, facing: -1, level: 'low' };
  assert.deepEqual(armaxMeleeBounds(p, a), { left: -1.2, right: 0.15, bottom: -Infinity, top: 0.5 });
  assert.equal(armaxMeleeHits(p, a, { x: -1.2, y: 0.499 }), true);
  assert.equal(armaxMeleeHits(p, a, { x: -1.2, y: 0.5 }), false);
  assert.equal(armaxMeleeHits(p, { ...a, effect: 'anti_air' }, { x: -1, y: 2.79 }), true);
  assert.equal(armaxShotHits(p, { x: 0.48, y: 2 }), false);
  assert.equal(armaxShotHits(p, { x: 0, y: 0.18 }), true);
  assert.equal(armaxShotHits(p, { x: 0, y: 3.53 }), false);
  assert.equal(armaxShotHits(p, { x: 0, y: 0, trap: true, armed: 1 }), false);
  assert.equal(armaxShotHits(p, { x: 0, y: 0, trap: true, armed: 0 }), true);
});

test('expired training round can retry its exercise but cannot receive a free meter bonus', () => {
  const t = training();
  t.start('reload');
  t.state.roundFrames = 1;
  t.tick();
  assert.equal(t.state.phase, 'round-over');
  t.control('meter');
  assert.equal(t.state.players[0].meter, 0);
  t.control('reset');
  assert.equal(t.state.phase, 'playing');
  assert.equal(t.lab.task.id, 'reload');
  assert.equal(t.state.players[0].kit.salvos, 0);
  t.strike('S4', 80);
  t.check();
});

test('the UI session exposes the complete simulation input/observation cycle', () => {
  const session = createPracticeSession('low');
  const { state } = training();
  const pair = session.inputs({ attack: 'M' }, state);
  stepArmaxMatch(state, pair);
  session.observe(state, pair);
  assert.equal(state.players[0].action.kind, 'M');
  assert.equal(state.players[1].guarding, 'low');
  assert.ok(session.revision > 0);
});

test('a projectile avoided by jumping is recorded as a miss only when it expires', () => {
  const t = training();
  t.control('apply', { dummy: 'special' });
  t.until(() => t.state.projectiles.length);
  t.tick({ jump: true });
  assert.equal(t.lab.diagnosis, '');
  t.until(() => !t.state.projectiles.length);
  assert.match(t.lab.diagnosis, /J2 · Échec · .* sans touche/);
});

test('the drone lesson requires destruction after deployment, not merely a dodge or guard', () => {
  for (const t of [training(0, 3, false), training(0, 1)]) {
    assert.equal(
      practiceLessons(t.state).some((item) => item.id === 'drone'),
      false,
    );
  }
  const t = training(0, 3);
  t.start('drone');
  t.tick({ guard: true }, 125);
  assert.equal(t.lab.complete, false);
  t.control('reset');
  t.until(() => t.state.projectiles.length > 0);
  t.tick({ attack: 'L', down: true });
  t.tick({}, 10);
  t.check();
  assert.equal(t.state.projectiles.length, 0);
  assert.match(t.lab.diagnosis, /Drone adverse détruit/);
  assert.equal(t.state.players[0].meter, 0);
  assert.equal(t.state.players[1].meter, 0);
});
