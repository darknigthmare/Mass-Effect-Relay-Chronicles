import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { ARMAX_BOSSES, ARMAX_ENEMIES } from '../src/armax-expansion-data.js';
import { armaxEffectDefinitions, armaxPortraitPositions, armaxSpriteLayout } from '../src/armax-view.js';

const originals = [...ARMAX_FIGHTERS, ...ARMAX_BOSSES, ...ARMAX_ENEMIES].filter(p => p.assetAvailable);
const layout = profile => armaxSpriteLayout(profile, { width: profile.nativeSize[0], height: profile.nativeSize[1] });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`);

test('Nacre UVs include the entire alpha bounds, preserve aspect and place the foot on the floor', () => {
  for (const profile of originals) {
    const { width, height, foot, offset, repeat } = layout(profile);
    const [w, h] = profile.nativeSize;
    const [l, t, r, b] = profile.visualBounds;
    for (let i = 0; i < 2; i++) {
      assert.ok(offset[i] >= 0 && repeat[i] > 0 && offset[i] + repeat[i] <= 1 + 1e-8);
    }
    const left = offset[0] * w, bottom = (1 - offset[1]) * h;
    assert.ok(left <= l && left + repeat[0] * w >= r);
    assert.ok(bottom >= b && bottom - repeat[1] * h <= t);
    near(width / height, repeat[0] * w / (repeat[1] * h));
    near((bottom - b) * height / (repeat[1] * h), foot);
    if (ARMAX_FIGHTERS.includes(profile)) near((b - t) * height / (repeat[1] * h), profile.height);
  }
});

test('Ground contact keeps silhouettes readable at either wall across the available roster', () => {
  for (const fighter of ARMAX_FIGHTERS) for (const opponent of originals) {
    const sizes = [layout(fighter), layout(opponent)];
    const minimum = .85 * (sizes[0].width + sizes[1].width) / 2;
    for (const side of [1, -1]) {
      const x = side * (opponent.encounter?.stationary ? 2.25 : 6.5);
      const pair = [{ profile: fighter, x: x - side * .64, y: 0 }, { profile: opponent, x, y: 0 }];
      const [a, b] = armaxPortraitPositions(pair, sizes);
      assert.ok(side * (b - a) >= minimum, opponent.id);
      assert.ok(Math.abs(a) + sizes[0].width / 2 < 8);
      assert.ok(Math.abs(b) + sizes[1].width / 2 < 8);
      if (opponent.encounter?.stationary) near(b, x);
      assert.equal(pair[0].x, x - side * .64);
      assert.equal(pair[1].x, x);
    }
  }
});

test('A jump over a rival removes the offset before switching sides', () => {
  const sizes = ARMAX_FIGHTERS.slice(0, 2).map(layout);
  for (const x of [-.01, 0, .01]) {
    const pair = [{ profile: ARMAX_FIGHTERS[0], x, y: 1.31 }, { profile: ARMAX_FIGHTERS[1], x: 0, y: 0 }];
    const [a, b] = armaxPortraitPositions(pair, sizes);
    near(a, x);
    near(b, 0);
  }
});

test('Nacre loads only FX used by the selected fighters and ruleset', () => {
  const fx = (a, b, repertoire = true) => armaxEffectDefinitions(
    [ARMAX_FIGHTERS[a], ARMAX_FIGHTERS[b]], repertoire
  ).map(item => item.kind).sort();
  assert.deepEqual(fx(0, 1, false), ['burst', 'flare', 'guard', 'impact', 'kinetic']);
  assert.deepEqual(fx(0, 1), ['burst', 'flare', 'guard', 'impact', 'kinetic', 'overload']);
  assert.deepEqual(fx(2, 3), ['biotic', 'guard', 'impact', 'overload', 'trap']);
  assert.deepEqual(fx(4, 7), ['anchor', 'guard', 'impact']);
  assert.deepEqual(fx(6, 8), ['frost', 'guard', 'impact', 'recharge', 'trap']);
  assert.deepEqual(fx(5, 9), ['anchor', 'burst', 'flare', 'guard', 'impact', 'kinetic', 'smoke']);
  const halek = ARMAX_BOSSES.find(p => p.id === 'nacre_boss_03');
  assert.deepEqual(armaxEffectDefinitions([ARMAX_FIGHTERS[7], halek], true).map(x => x.kind), ['guard', 'scan', 'impact', 'probe']);
  const boss = ARMAX_BOSSES.find(p => p.encounter.phases.some(move => move.action === 'shield'));
  assert.ok(armaxEffectDefinitions([ARMAX_FIGHTERS[7], boss], false).some(x => x.kind === 'recharge'));
});
