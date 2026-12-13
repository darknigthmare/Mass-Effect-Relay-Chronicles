import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { ARMAX_EFFECTS, ARMAX_BOSSES, ARMAX_ENEMIES } from '../src/armax-expansion-data.js';
import { armaxCPUInput, createArmaxMatch, stepArmaxMatch } from '../src/armax-engine.js';
import { armaxEffectDefinitions, armaxShotKind, paintArmaxEffects, proofArt } from '../src/armax-fx.js';

test('nineteen effect families in combat, one for a confirmed decision, no proof effect in the arena', () => {
  const selected = new Set();
  for (const p of [...ARMAX_FIGHTERS, ...ARMAX_ENEMIES, ...ARMAX_BOSSES]) {
    for (const repertoire of [false, true]) {
      for (const art of armaxEffectDefinitions([p], repertoire)) {
        if (art.kind === 'probe') {
          assert.equal(art.id, 'nacre_enemy_15');
          assert.equal(p.id, 'nacre_boss_03');
        } else selected.add(art.kind);
      }
    }
  }
  assert.equal(selected.size, 19);
  assert.equal(proofArt.id, 'nacre_fx_20');
  assert.equal(selected.has(proofArt.kind), false);
  selected.add(proofArt.kind);
  assert.deepEqual(selected, new Set(ARMAX_EFFECTS.map((fx) => fx.kind)));
});

test('each live ranged action uses an available effect, including supers and summoned devices', () => {
  const seen = new Set();
  for (const fighter of ARMAX_FIGHTERS) {
    for (const repertoire of [false, true]) {
      const kinds = armaxEffectDefinitions([fighter], repertoire).map((fx) => fx.kind);
      for (const attack of ['S', 'S2', 'S3', 'S4', 'super']) {
        const match = createArmaxMatch({ fighters: [fighter, ARMAX_FIGHTERS[1]], repertoire });
        match.players[0].meter = 300;
        stepArmaxMatch(match, [{ attack }]);
        for (let tick = 0; tick < 90 && !match.projectiles.length; tick++) stepArmaxMatch(match);
        for (const shot of match.projectiles) {
          const kind = armaxShotKind(shot, fighter);
          seen.add(kind);
          assert.ok(kinds.includes(kind), fighter.id + '/' + attack + ' lacks ' + kind);
        }
      }
    }
  }
  assert.deepEqual(seen, new Set(['kinetic', 'biotic', 'burst', 'trap']));
});

test('encounter art follows the action timeline and cannot modify an attack or add damage', () => {
  const seen = new Set();
  for (const number of [7, 10, 15, 16, 18]) {
    const enemy = ARMAX_ENEMIES[number - 1];
    const available = armaxEffectDefinitions([enemy], true).map((fx) => fx.kind);
    const s = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[0], enemy], repertoire: true });
    const p = s.players[1];
    for (let frame = 0; frame < 380; frame++) {
      stepArmaxMatch(s, [{}, armaxCPUInput(s)]);
      if (!p.action) continue;
      const before = structuredClone(p.action);
      const layer = {
        show(kind, x, y, width, opacity) {
          assert.ok(available.includes(kind));
          assert.ok([x, y, width, opacity].every(Number.isFinite) && width >= 0 && opacity <= 1);
          seen.add(kind);
        },
      };
      paintArmaxEffects(p, layer, p.x, 1.8, 2.2, p.profile.height);
      assert.deepEqual(p.action, before);
    }
  }
  assert.deepEqual(seen, new Set(['flare', 'smoke', 'heat', 'cutter', 'scan', 'hook']));
});
