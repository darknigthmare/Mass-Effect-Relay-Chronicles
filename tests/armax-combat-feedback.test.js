import assert from 'node:assert/strict';
import test from 'node:test';
import { ARMAX_FIGHTERS as roster } from '../src/armax-data.js';
import { createArmaxMatch, stepArmaxMatch, pauseArmaxMatch, nextArmaxRound } from '../src/armax-engine.js';
import { combatFeedback, combatFeedbackMarkup, paintCombatFeedback } from '../src/armax-combat-feedback.js';

const none = [null, null];
function close(a = 0, b = 0, repertoire = true) {
  const s = createArmaxMatch({ fighters: [roster[a], roster[b]], mode: 'local', repertoire });
  s.players[0].x = 0;
  s.players[1].x = 0.66;
  return s;
}
function steps(s, n, left = {}, right = {}) {
  for (let i = 0; i < n; i++) stepArmaxMatch(s, [left, right]);
}
function combo(side = 0) {
  const s = close(),
    target = s.players[1 - side];
  target.shield = 20;
  target.shieldDelay = 300;
  const press = (attack) => (side ? steps(s, 1, {}, { attack }) : steps(s, 1, { attack }));
  press('L');
  steps(s, 6);
  assert.deepEqual(combatFeedback(s), none);
  press('H');
  steps(s, 22);
  return s;
}

test('a combo belongs to the attacking side, reports scaled shield + health loss, and clears on recovery', () => {
  for (const side of [0, 1]) {
    const s = combo(side),
      target = s.players[1 - side];
    const before = structuredClone(s);
    const result = combatFeedback(s);
    assert.equal(result[1 - side], null);
    assert.equal(result[side].kind, 'combo');
    assert.equal(result[side].count, 2);
    assert.equal(result[side].damage, 125);
    assert.equal(result[side].damage, target.profile.life + 20 - target.shield - target.hp);
    assert.deepEqual(s, before);
    steps(s, s.hitstop);
    assert.deepEqual(combatFeedback(s), result);
    steps(s, target.hitstun - 1);
    assert.equal(combatFeedback(s)[side].remaining, 1);
    steps(s, 1);
    assert.deepEqual(combatFeedback(s), none);
  }
});

test('guards require contact, and an empty shield or a low hit does not imply a guard break', () => {
  const s = close();
  s.players[1].shield = 0;
  s.players[1].shieldDelay = 300;
  steps(s, 1, { attack: 'L' }, { guard: true });
  steps(s, 5, {}, { guard: true });
  assert.deepEqual(combatFeedback(s), none);
  steps(s, 1, {}, { guard: true });
  const [attacker, defender] = combatFeedback(s);
  assert.equal(attacker, null);
  assert.equal(defender.kind, 'block');
  assert.equal(defender.damage, 0);
  steps(s, 40, {}, { guard: true });
  assert.deepEqual(combatFeedback(s), none);
  steps(s, 1, { attack: 'L', down: true }, { guard: true });
  steps(s, 12, {}, { guard: true });
  assert.equal(s.players[1].lastHit, 'hit');
  assert.deepEqual(combatFeedback(s), none);
});

test('a real reactive contact distinguishes a projectile parry, a melee counter and absorption from empty poses', () => {
  const miss = close(1);
  steps(miss, 1, { attack: 'S3' });
  steps(miss, 8);
  assert.deepEqual(combatFeedback(miss), none);
  const parry = close(1);
  parry.players[1].x = 4;
  steps(parry, 1, {}, { attack: 'S' });
  steps(parry, 26);
  steps(parry, 1, { attack: 'S3' });
  steps(parry, 13);
  assert.equal(combatFeedback(parry)[0].kind, 'parry');
  const counter = close(7);
  steps(counter, 1, { attack: 'S2' }, { attack: 'L' });
  steps(counter, 6);
  assert.equal(combatFeedback(counter)[0].kind, 'counter');
  const absorb = close(4);
  absorb.players[0].kit.anchor = 1;
  steps(absorb, 1, { attack: 'H', right: true }, { attack: 'L' });
  steps(absorb, 6);
  assert.equal(combatFeedback(absorb)[0].kind, 'absorb');
  for (const s of [miss, parry, counter, absorb]) {
    steps(s, 72);
    assert.deepEqual(combatFeedback(s), none);
  }
});

test('a grab has no banner until resolved; the defender alone sees a delayed throw escape', () => {
  for (const escape of [true, false]) {
    const s = close(0, 0, false);
    steps(s, 1, { attack: 'throw' });
    steps(s, 5);
    assert.ok(s.throwPending);
    assert.deepEqual(combatFeedback(s), none);
    steps(s, 9);
    steps(s, 1, {}, escape ? { attack: 'throw' } : {});
    const [left, right] = combatFeedback(s);
    if (escape) {
      assert.equal(left, null);
      assert.equal(right.kind, 'escape');
    } else {
      assert.equal(left.kind, 'throw');
      assert.equal(left.damage, 100);
      assert.equal(right, null);
    }
    steps(s, 45);
    assert.deepEqual(combatFeedback(s), none);
  }
  const immediate = close(0, 0, false);
  steps(immediate, 1, { attack: 'throw' });
  steps(immediate, 4);
  steps(immediate, 1, {}, { attack: 'throw' });
  assert.deepEqual(
    combatFeedback(immediate).map((cue) => cue.kind),
    ['release', 'release'],
  );
  steps(immediate, 14);
  assert.equal(immediate.lastEvent, 'Déprojection');
  assert.deepEqual(combatFeedback(immediate), none);
});

test('no feedback under pause, panel, challenge, team sequence or results; a fresh round cannot reuse an old hit', () => {
  const s = combo(),
    visible = combatFeedback(s);
  pauseArmaxMatch(s);
  assert.deepEqual(combatFeedback(s), none);
  pauseArmaxMatch(s, false);
  assert.deepEqual(combatFeedback(s), visible);
  for (const patch of [
    { phase: 'match-over' },
    { phase: 'round-over' },
    { duo: { frame: 0 } },
    { finisherFrames: 12 },
  ]) {
    assert.deepEqual(combatFeedback({ ...s, ...patch }), none);
  }
  assert.deepEqual(combatFeedback({ ...s, mode: 'training' }), visible);
  assert.deepEqual(combatFeedback(s, { hidden: true }), none);
  assert.deepEqual(combatFeedback(s, { challenge: {} }), none);
  s.roundFrames = 1;
  steps(s, s.hitstop + 1);
  assert.equal(s.phase, 'round-over');
  assert.deepEqual(combatFeedback(s), none);
  assert.ok(nextArmaxRound(s));
  assert.deepEqual(combatFeedback(s), none);
});

function fakeLayer() {
  const panel = () => {
    const fields = new Map();
    return {
      hidden: true,
      dataset: {},
      querySelector(key) {
        if (!fields.has(key)) fields.set(key, { textContent: '' });
        return fields.get(key);
      },
    };
  };
  return { hidden: true, children: [panel(), panel()] };
}

test('the same nodes handle direct replay seeks, swapped sides, frozen frames and complete removal', () => {
  const markup = combatFeedbackMarkup();
  assert.match(markup, /aria-hidden="true"/);
  assert.equal(markup.match(/data-feedback-side=/g).length, 2);
  const layer = fakeLayer(),
    [a, b] = layer.children;
  const draw = (s) => paintCombatFeedback({ querySelector: () => layer }, s);
  const s = combo(0),
    replay = JSON.parse(JSON.stringify(s));
  draw(s);
  assert.equal(layer.hidden, false);
  assert.equal(a.dataset.kind, 'combo');
  assert.equal(a.dataset.beat, 'impact');
  assert.equal(a.querySelector('[data-feedback-count]').textContent, '2');
  assert.equal(a.querySelector('[data-feedback-damage]').textContent, '125 dégâts');
  assert.equal(b.hidden, true);
  steps(s, s.hitstop + s.players[1].hitstun - 1);
  draw(s);
  assert.equal(a.dataset.beat, 'end');
  draw(combo(1));
  assert.ok(a.hidden);
  assert.equal(b.hidden, false);
  draw(close());
  assert.ok(layer.hidden);
  assert.ok(b.hidden);
  draw(replay);
  assert.equal(a.dataset.beat, 'impact');
  assert.equal(a.hidden, false);
  assert.ok(b.hidden);
  assert.doesNotThrow(() => paintCombatFeedback({ querySelector: () => null }, s));
});
