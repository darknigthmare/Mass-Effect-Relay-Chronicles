import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { guideMarkup, armaxGuideCombos } from '../src/armax-guide.js';
import { createArmaxMatch, stepArmaxMatch } from '../src/armax-engine.js';
import { TEAM_RULES, teamProfile } from '../src/armax-team.js';
import { armaxRepertoire } from '../src/armax-moves.js';
import { createLocalOpponent, localKeyGuide } from '../src/armax-local.js';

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

test('les guides affichent les commandes et les coûts du bon partenaire, y compris après un relais', () => {
  for (const seat of [0, 1]) {
    const local = seat === 1;
    for (const [i, fighter] of ARMAX_FIGHTERS.entries()) {
      const partner = ARMAX_FIGHTERS[(i + 1) % ARMAX_FIGHTERS.length];
      const { taunt } = teamProfile(fighter.id);
      const { assist } = teamProfile(partner.id);
      const tag = guideMarkup(fighter, false, '/app/', seat, local, 'tag', partner);
      const call = guideMarkup(fighter, true, '/app/', seat, local, 'assist', partner);
      for (const html of [tag, call]) {
        assert.ok(html.includes('src="/app/' + partner.sprite + '"'));
        assert.ok(html.includes((seat ? '0' : 'R') + ' ou L3'));
        assert.ok(html.includes((seat ? 'Retour arrière' : 'T') + ' ou R3'));
        assert.ok(html.includes(taunt.name) && html.includes(taunt.line));
        assert.doesNotMatch(html, /undefined|NaN|Jauge max/);
      }
      assert.ok(tag.includes('Relais · ' + partner.name));
      assert.ok(tag.includes(TEAM_RULES.tagCost + ' points'));
      assert.ok(tag.includes('attendez 3 s'));
      assert.doesNotMatch(tag, /Assistance ·/);
      assert.ok(call.includes('Assistance · ' + partner.name));
      assert.ok(call.includes(assist.name));
      assert.ok(call.includes(assist.meterCost + ' points'));
      assert.ok(call.includes('attendez 10 s'));
      const swapped = guideMarkup(partner, true, './', seat, local, 'tag', fighter);
      assert.ok(swapped.includes('Relais · ' + fighter.name));
      assert.ok(swapped.includes(teamProfile(partner.id).taunt.line));
    }
  }
});

test('la provocation reste accessible en solo, la commande partenaire exige une équipe', () => {
  const solo = guideMarkup(ARMAX_FIGHTERS[0], true, './');
  assert.match(solo, /Provocation · T ou R3/);
  assert.doesNotMatch(solo, /L3|armax-partner-guide/);
  const keys = localKeyGuide(true);
  assert.match(keys, /T pour J1, Retour arrière pour J2 ou R3/);
  assert.doesNotMatch(keys, /L3/);
  assert.match(localKeyGuide(false, 'tag'), /Relais.*R pour J1, 0 pour J2 ou L3/);
  assert.match(localKeyGuide(true, 'assist'), /Assistance.*R pour J1, 0 pour J2 ou L3/);
});

test('le guide hybride présente les trois ordres et leurs coûts sur les deux claviers', () => {
  for (const [i, fighter] of ARMAX_FIGHTERS.entries()) {
    const partner = ARMAX_FIGHTERS[(i + 1) % ARMAX_FIGHTERS.length];
    for (const seat of [0, 1]) {
      const html = guideMarkup(fighter, true, '/jeu/', seat, true, 'hybrid', partner);
      assert.ok(html.includes('Hybride · ' + partner.name));
      assert.ok(html.includes(teamProfile(partner.id).assist.name));
      assert.ok(html.includes(seat ? 'Touche à droite du 0 ou − du pavé ou RT + L3' : 'E ou RT + L3'));
      assert.ok(html.includes(seat ? '= ou + du pavé ou RT + R3' : 'Y ou RT + R3'));
      assert.equal(html.match(/class="armax-guide-order"/g)?.length, 3);
      assert.ok(html.includes(TEAM_RULES.duoCost + ' points'));
      assert.ok(html.includes(TEAM_RULES.duoDamage + ' dégâts de base'));
      assert.match(html, /Neutralisation coordonnée/);
      assert.doesNotMatch(html, /undefined|NaN|Jauge max/);
    }
  }
  const local = localKeyGuide(true, 'hybrid');
  assert.match(local, /RT \+ L3/);
  assert.match(local, /RT \+ R3/);
  assert.doesNotMatch(localKeyGuide(false, 'tag'), /RT \+ L3/);
  assert.doesNotMatch(localKeyGuide(false, 'assist'), /RT \+ R3/);
});

test('les guides d’entraînement ne promettent que les exercices et gestes du profil actif', () => {
  const [fighter, partner] = ARMAX_FIGHTERS;
  for (const mode of ['tag', 'hybrid', 'assist']) {
    const guide = guideMarkup(fighter, true, './', 0, false, mode, partner, true);
    assert.match(guide, /Exercices.*Commencer/);
    assert.match(guide, /Réglages.*Analyse/);
    assert.doesNotMatch(guide, /Neutralisation coordonnée/);
    assert.equal(guide.includes('Démo duo J2'), mode !== 'assist');
    assert.equal(guide.includes('Super duo'), mode !== 'assist');
    assert.equal(guide.includes(teamProfile(partner.id).assist.name), mode !== 'tag');
    const versus = guideMarkup(fighter, true, './', 0, false, mode, partner);
    assert.doesNotMatch(versus, /Démo duo J2/);
    assert.match(versus, /Neutralisation coordonnée/);
  }
});

test('le guide de Keela précise la frappe basse contre le drone selon le côté du clavier', () => {
  const fighter = ARMAX_FIGHTERS.find((entry) => entry.id === 'nacre_keela_vess');
  for (const seat of [0, 1]) {
    const guide = guideMarkup(fighter, true, './', seat, true);
    assert.ok(guide.includes('Face au drone, appuyez sur ↓ + ' + (seat ? '1' : 'J')));
    assert.doesNotMatch(guideMarkup(fighter, false, './', seat, true), /Face au drone/);
  }
});

test('les catégories ont chacune un panneau dédié et un seul onglet actif', () => {
  const [fighter, partner] = ARMAX_FIGHTERS;
  for (const [local, training, team, categories] of [
    [true, false, undefined, ['special', 'strikes', 'combos', 'controls']],
    [false, true, undefined, ['special', 'strikes', 'combos', 'controls', 'practice']],
    [false, true, 'hybrid', ['team', 'special', 'strikes', 'combos', 'controls', 'practice']],
    [true, false, 'tag', ['team', 'special', 'strikes', 'combos', 'controls']],
  ]) {
    const html = guideMarkup(fighter, true, '/', local ? 1 : 0, local, team, partner, training);
    const tabs = [...html.matchAll(/<button [^>]*data-guide-tab="(\w+)"[^>]*>/g)];
    assert.deepEqual(tabs.map(([, id]) => id), categories);
    const pages = [...html.matchAll(/<article class="armax-guide-page"[^>]*>/g)];
    assert.equal(pages.length, tabs.length);
    for (const [i, [tab, id]] of tabs.entries()) {
      assert.ok(tab.includes(`aria-selected="${i === 0}"`));
      assert.ok(tab.includes(`tabindex="${i ? -1 : 0}"`));
      assert.ok(tab.includes(`aria-controls="armax-page-${id}"`));
      assert.ok(pages[i][0].includes(`id="armax-page-${id}"`));
      assert.ok(pages[i][0].includes(`aria-labelledby="armax-tab-${id}"`));
      assert.equal(pages[i][0].includes(' hidden'), i > 0);
    }
  }
});

test('le guide détaille les trois phases et les dégâts de chacune des 160 techniques du Répertoire', () => {
  for (const fighter of ARMAX_FIGHTERS) {
    const html = guideMarkup(fighter, true, '/');
    const { specials, super: ultimate, command, normalMoves, throw: grab } = armaxRepertoire(fighter.id);
    const moves = [...specials, ultimate, command, ...normalMoves, grab];
    const rows = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)];
    assert.equal(rows.length, 16);
    for (const [index, { startupFrames: start, activeFrames: active, recoveryFrames: end, damage }] of moves.entries()) {
      const row = rows[index][1];
      assert.ok(row.includes('data-guide-move aria-expanded="false"'));
      assert.ok(row.includes('class="armax-frame-detail" hidden'));
      assert.ok(row.includes(`class="armax-move-damage"><b>${damage}</b>`));
      assert.ok(row.includes(`class="armax-move-time"><b>${start} / ${active} / ${end}</b>`));
      assert.ok(row.includes(`<span>Préparation ${start}</span><span>Activité ${active}</span><span>Retour ${end}</span>`));
    }
  }
});

test('les neuf entrées classiques distinguent les frappes basses et la protection sans dégâts', () => {
  for (const fighter of ARMAX_FIGHTERS) {
    const html = guideMarkup(fighter, false, '/');
    assert.equal(html.match(/data-guide-move /g).length, 9);
    assert.equal(html.match(/<kbd>Bas \+ [JKL]<\/kbd>/g).length, 3);
    assert.equal(html.match(/class="armax-frame-detail"/g).length, 9);
    assert.doesNotMatch(html, /undefined|NaN/);
    if (fighter.specialKind === 'shield') {
      const first = html.split('data-guide-move')[1];
      assert.ok(first.includes('Soutien'));
      assert.ok(first.includes('class="armax-move-damage"><b>0</b>'));
    }
  }
});
