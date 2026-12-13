import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { guideMarkup, armaxGuideCombos } from '../src/armax-guide.js';
import { createArmaxMatch, stepArmaxMatch } from '../src/armax-engine.js';
import { createLocalOpponent } from '../src/armax-local.js';

const digits = { L: 1, M: 2, H: 3, S: 4, S2: 5, S3: 6, S4: 7, super: 8 };
const digitEvent = code => ({ code, preventDefault() {}, stopImmediatePropagation() {} });

function replay(fighter, target, repertoire, seat, { sequence, cost, damage }) {
  const fighters = seat ? [target, fighter] : [fighter, target];
  const match = createArmaxMatch({ fighters, mode: 'training', repertoire });
  const actor = match.players[seat], dummy = match.players[1 - seat];
  const controls = createLocalOpponent();
  match.players[0].x = -0.34;
  match.players[1].x = 0.34;
  actor.meter = cost;
  for (const [i, command] of sequence.entries()) {
    const input = command === '2L' ? { attack: 'L', down: true } : { attack: command };
    const key = 'Digit' + digits[input.attack];
    if (seat === 1) {
      if (input.down) controls.keydown(digitEvent('ArrowDown'));
      controls.keydown(digitEvent(key));
    }
    stepArmaxMatch(match, seat ? [{}, controls.consume({}, match)] : [input, {}]);
    controls.keyup(key);
    controls.keyup('ArrowDown');
    for (let step = 0; step < 90 && dummy.combo?.count !== i + 1; step++) stepArmaxMatch(match);
    assert.equal(dummy.combo?.count, i + 1, `${fighter.name} / ${target.name} · ${command}`);
    assert.ok(dummy.hitstun > 0);
  }
  assert.equal(dummy.combo.damage, damage);
  assert.equal(target.life + target.shield - dummy.hp - dummy.shield, damage);
}

for (const repertoire of [false, true]) for (const seat of [0, 1]) {
  test(`guide ${repertoire ? 'Répertoire' : 'classique'} J${seat + 1} · chaque chaîne fonctionne face aux dix profils`, () => {
    for (const fighter of ARMAX_FIGHTERS) {
      const combos = armaxGuideCombos(fighter, repertoire, seat);
      assert.equal(combos.length, !repertoire && fighter.specialKind === 'shield' ? 2 : 3);
      const markup = guideMarkup(fighter, repertoire, './', seat, true);
      assert.ok(markup.includes('JOUEUR ' + (seat + 1)));
      assert.doesNotMatch(markup, /undefined|Enregistrement J2/);
      assert.equal(markup.match(/<li>/g)?.length ?? 0, repertoire ? 16 : 0);
      assert.equal(markup.match(/class="armax-combo"/g).length, combos.length);
      for (const combo of combos) {
        assert.ok(markup.includes(combo.damage + ' dégâts'));
        assert.equal(combo.cost, combo.sequence.includes('super') ? 100 : 0);
        for (const target of ARMAX_FIGHTERS) replay(fighter, target, repertoire, seat, combo);
      }
    }
  });
}

test('le guide indique le bon clavier, les manettes et les ressources des deux joueurs', () => {
  const mara = ARMAX_FIGHTERS[0];
  const j1 = guideMarkup(mara, true, './', 0, true);
  const j2 = guideMarkup(mara, true, './', 1, true);
  assert.match(j1, /Maj gauche/);
  assert.match(j1, /J → K → L → U → I/);
  assert.match(j1, /rechargez avec H/);
  assert.match(j2, /Maj droite/);
  assert.match(j2, /1 → 2 → 3 → 4 → 8/);
  assert.match(j2, /rechargez avec 7/);
  assert.match(j2, /9 ou 1 \+ 2/);
  for (const markup of [j1, j2]) {
    assert.match(markup, /X → Y → B → A → LT/);
    assert.match(markup, /Une manette seule commande J2/);
    assert.doesNotMatch(markup, /Jauge max/);
  }
  const solo = guideMarkup(mara, false, '/jeu/');
  assert.match(solo, /les flèches, ZQSD/);
  assert.match(solo, /Jauge max/);
  assert.doesNotMatch(solo, /Maj droite|RT \+ X|JOUEUR 2/);
  assert.ok(solo.includes('/jeu/' + mara.sprite));
});

test('le guide écarte les prises sur impact, les réserves de bouclier et les pièges trop lents', () => {
  const byId = id => ARMAX_FIGHTERS.find(fighter => fighter.id === 'nacre_' + id);
  for (const { sequence } of armaxGuideCombos(byId('ghoran_brakk'), true)) assert.ok(!sequence.includes('super'));
  for (const { sequence } of armaxGuideCombos(byId('dalo_ruun'), false)) assert.ok(!sequence.includes('S'));
  for (const name of ['keela_vess', 'selek_dhan']) {
    for (const { sequence } of armaxGuideCombos(byId(name), false)) {
      if (sequence.includes('S')) assert.equal(sequence[0], 'H');
    }
  }
});
