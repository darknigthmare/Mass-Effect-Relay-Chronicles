import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { armaxCPUInput, createArmaxMatch, nextArmaxRound, stepArmaxMatch } from '../src/armax-engine.js';
import {
  ARMAX_RUSH_KEY,
  armaxRushBoss,
  armaxRushEncounter,
  beginArmaxRushBattle,
  commitArmaxRushResult,
  createArmaxRush,
  loadArmaxRush,
  parseArmaxRushSave,
  prepareArmaxRushRound,
  saveArmaxRush,
} from '../src/armax-rush.js';
import { readRushHit, rushDefenseHint, rushDefenseInput } from '../src/armax-rush-defense.js';
import { originalInput, variedPlan } from '../scripts/armax-rush-check.mjs';
import { armaxRushMarkup } from '../src/armax-rush-ui.js';

const mara = ARMAX_FIGHTERS[0];
const create = (size = 5, repertoire = false) => createArmaxRush(mara.id, { size, repertoire });
const resume = (rush) => parseArmaxRushSave(JSON.stringify(rush));

function match(rush) {
  const profile = ARMAX_FIGHTERS.find((f) => f.id === rush.fighterId);
  return createArmaxMatch({
    fighters: [profile, armaxRushEncounter(rush).opponent],
    repertoire: rush.repertoire,
  });
}

// Fixed final-frame fixtures isolate HP carry and result validation from combat balance.
function knockout(rush, hp = 0) {
  const battle = match(rush);
  const token = beginArmaxRushBattle(rush, battle);
  const [player, boss] = battle.players;
  player.hp = hp;
  Object.assign(hp ? boss : player, { hp: 0, shield: 0, shieldDelay: 20 });
  stepArmaxMatch(battle);
  assert.ok(commitArmaxRushResult(rush, token, battle));
  assert.equal(commitArmaxRushResult(rush, token, battle), false);
}

test('série v1 · deux ordres fixes de boss de Nacre et leurs arènes', () => {
  assert.throws(() => createArmaxRush('inconnu'), TypeError);
  assert.throws(() => create(10), TypeError);
  assert.throws(() => create(5, 1), TypeError);
  for (const size of [5, 20]) {
    const rush = create(size);
    const numbers = size === 5 ? [1, 3, 11, 17, 20] : Array.from({ length: 20 }, (_, i) => i + 1);
    for (const number of numbers) {
      const { opponent, stageId } = armaxRushEncounter(rush);
      const suffix = String(number).padStart(2, '0');
      assert.equal(opponent.id, 'nacre_boss_' + suffix);
      assert.equal(stageId, 'nacre_stage_' + suffix);
      assert.equal(opponent.assetAvailable, true);
      knockout(rush, rush.hp);
    }
    assert.equal(rush.status, 'completed');
    assert.equal(armaxRushEncounter(rush), null);
    assert.deepEqual(resume(rush), rush);
  }
});

test('vie reportée, protection pleine et jauge à zéro même après égalité', () => {
  const rush = create();
  knockout(rush, 310);
  assert.equal(rush.hp, 560);
  assert.equal(rush.attemptsLeft, 3);
  assert.equal(rush.score, 1000 + 31 + 98);
  assert.equal(rush.frames, 1);
  const battle = match(rush);
  const token = beginArmaxRushBattle(rush, battle);
  assert.ok(token);
  assert.equal(battle.players[0].hp, 560);
  assert.equal(battle.players[0].shield, mara.shield);
  assert.equal(battle.players[0].meter, 0);
  for (const player of battle.players) player.hp = 0;
  stepArmaxMatch(battle);
  assert.equal(commitArmaxRushResult(rush, token, battle), false);
  assert.ok(nextArmaxRound(battle));
  assert.ok(prepareArmaxRushRound(rush, battle));
  assert.equal(battle.players[0].hp, 560);
  Object.assign(battle.players[1], { hp: 0, shield: 0, shieldDelay: 20 });
  stepArmaxMatch(battle);
  assert.ok(commitArmaxRushResult(rush, token, battle));
  assert.equal(rush.hp, 810);
  knockout(rush, rush.hp);
  assert.equal(rush.hp, mara.life);
});

test('les trois échecs sont partagés sur toute la série et le dernier ferme la reprise', () => {
  const rush = create();
  knockout(rush);
  knockout(rush, 275);
  assert.equal(rush.attemptsLeft, 2);
  assert.equal(rush.hp, 525);
  const score = rush.score;
  knockout(rush);
  assert.equal(rush.attemptsLeft, 1);
  assert.equal(rush.hp, 525);
  assert.equal(armaxRushEncounter(rush).opponent.id, 'nacre_boss_03');
  knockout(rush);
  assert.equal(rush.index, 1);
  assert.equal(rush.score, score);
  assert.equal(rush.status, 'eliminated');
  assert.equal(rush.attemptsLeft, 0);
  assert.equal(armaxRushEncounter(rush), null);
  assert.deepEqual(resume(rush), rush);
});

test('un résultat hors série, périmé ou incomplet ne dépense ni tentative ni PV', () => {
  const rush = create();
  assert.equal(beginArmaxRushBattle(rush, match(create(5, true))), null);
  const battle = match(rush);
  const token = beginArmaxRushBattle(rush, battle);
  assert.equal(beginArmaxRushBattle(rush, match(rush)), null);
  assert.equal(commitArmaxRushResult(rush, token, battle), false);
  Object.assign(battle.players[1], { hp: 0, shield: 0, shieldDelay: 20 });
  stepArmaxMatch(battle);
  const snapshot = structuredClone(rush);
  assert.equal(commitArmaxRushResult(rush, { ...token }, battle), false);
  assert.equal(commitArmaxRushResult(rush, token, structuredClone(battle)), false);
  battle.players[0].hp++;
  assert.equal(commitArmaxRushResult(rush, token, battle), false);
  assert.deepEqual(rush, snapshot);
});

test('le chronomètre conserve les deux issues au temps, hors pauses et arrêts sur impact', () => {
  for (const winner of [0, 1]) {
    const rush = create(20, true);
    const battle = match(rush);
    const token = beginArmaxRushBattle(rush, battle);
    battle.players[1 - winner].hp--;
    battle.paused = true;
    stepArmaxMatch(battle);
    battle.paused = false;
    battle.hitstop = 5;
    for (let i = 0; i < 5945; i++) stepArmaxMatch(battle);
    assert.equal(battle.result.reason, 'temps_ecoule');
    assert.ok(commitArmaxRushResult(rush, token, battle));
    assert.equal(rush.frames, 5940);
    assert.equal(rush.score, winner === 0 ? 1100 : 0);
    assert.deepEqual(resume(rush), rush);
  }
});

test('un duel interrompu coûte une seule tentative à la reprise et ne crée aucun score', () => {
  let rush = create();
  for (let i = 0; i < 3; i++) {
    assert.ok(beginArmaxRushBattle(rush, match(rush)));
    const loaded = resume(rush);
    assert.deepEqual(loaded, resume(rush));
    assert.deepEqual(loaded, resume(loaded));
    assert.equal(loaded.attemptsLeft, 2 - i);
    assert.equal(loaded.score, 0);
    assert.equal(loaded.frames, 0);
    rush = loaded;
  }
  assert.equal(rush.status, 'eliminated');
});

test('une sauvegarde altérée est refusée avant écriture sur la clé dédiée', () => {
  const memory = new Map([
    ['relay.armax.nacre.campaign.v1', 'route'],
    ['ME1', 'partie'],
  ]);
  const storage = { getItem: (key) => memory.get(key), setItem: (key, value) => memory.set(key, value) };
  const rush = create(5, true);
  knockout(rush, 140);
  assert.ok(saveArmaxRush(storage, rush));
  const previous = memory.get(ARMAX_RUSH_KEY);
  assert.deepEqual(loadArmaxRush(storage), rush);
  for (const change of [
    { version: 2 },
    { ruleSetId: 'x' },
    { difficulty: 'x' },
    { repertoire: null },
    { fighterId: 'x' },
    { size: 6 },
    { index: 5 },
    { score: 0 },
    { frames: 2 },
    { hp: 999 },
    { status: 'completed' },
    { attemptsLeft: 2 },
    { history: [] },
    { history: [null] },
    ...[{ hp: -1 }, { bossHp: 1 }, { reason: 'temps_ecoule' }, { frames: -1 }, { bossId: 'nacre_boss_20' }].map(
      (patch) => ({ history: [{ ...rush.history[0], ...patch }] }),
    ),
  ]) {
    const corrupt = { ...rush, ...change };
    assert.equal(resume(corrupt), null);
    assert.equal(saveArmaxRush(storage, corrupt), false);
    assert.equal(memory.get(ARMAX_RUSH_KEY), previous);
  }
  assert.equal(memory.size, 3);
  assert.equal(memory.get('relay.armax.nacre.campaign.v1'), 'route');
  assert.equal(memory.get('ME1'), 'partie');
  assert.equal(loadArmaxRush(null), null);
  assert.equal(saveArmaxRush(null, rush), false);
  assert.equal(parseArmaxRushSave('{'), null);
});

test('le tableau suit les étapes, les actions spécifiques et les deux bilans', () => {
  const rush = create();
  const markup = armaxRushMarkup(rush, '<erreur>', '/app/');
  assert.match(markup, /&lt;erreur&gt;/);
  assert.equal(markup.match(/<li /g).length, 5);
  assert.ok(markup.includes('/app/' + armaxRushBoss(rush, 0).sprite));
  knockout(rush, 200);
  assert.match(armaxRushMarkup(rush), /Contrôle croisé/);
  assert.match(armaxRushMarkup(rush), /450 \/ 1000 PV/);
  const failed = resume(rush);
  for (let i = 0; i < 3; i++) knockout(failed);
  assert.match(armaxRushMarkup(failed), /Tentatives épuisées/);
  assert.doesNotMatch(armaxRushMarkup(failed), /rush-fight/);
  for (let i = 1; i < 5; i++) knockout(rush, rush.hp);
  assert.match(armaxRushMarkup(rush), /Série remportée/);
  assert.doesNotMatch(armaxRushMarkup(rush), /rush-fight/);
});

test('les dix profils terminent les deux parcours avec des frappes variées, garde et reprise à chaque étape', () => {
  for (const fighter of ARMAX_FIGHTERS) {
    for (const size of [5, 20]) {
      for (const repertoire of [false, true]) {
        let rush = createArmaxRush(fighter.id, { size, repertoire });
        for (let i = 0; i < size; i++) {
          const battle = match(rush);
          const token = beginArmaxRushBattle(rush, battle);
          const [player, boss] = battle.players;
          assert.equal(player.hp, rush.hp);
          assert.equal(boss.hp, boss.profile.life);
          const play = variedPlan();
          for (let step = 0; step < 9000 && battle.phase === 'playing'; step++)
            stepArmaxMatch(battle, [play(battle), armaxCPUInput(battle)]);
          assert.ok(commitArmaxRushResult(rush, token, battle), boss.profile.name);
          rush = resume(rush);
          assert.equal(rush.index, i + 1, fighter.name + ' / ' + boss.profile.name);
        }
        assert.equal(rush.status, 'completed');
      }
    }
  }
});

test('Série seulement · deux impacts identiques annoncés, garde haute ou basse et riposte bloquable', () => {
  for (const low of [true, false]) {
    const rush = create();
    const battle = match(rush);
    const [player, boss] = battle.players;
    assert.equal(boss.encounterState.defense, undefined);
    beginArmaxRushBattle(rush, battle);
    const notes = new Set();
    let hits = 0,
      blocked = false,
      counter = false;
    for (let i = 0; i < 700 && !counter; i++) {
      const dx = boss.x - player.x;
      const attack = Math.abs(dx) < 1.2 && !player.action ? 'H' : null;
      const previousHP = boss.hp + boss.shield;
      const input = armaxCPUInput(battle);
      stepArmaxMatch(battle, [{ right: dx > 0, left: dx < 0, attack, down: low && !!attack }, input]);
      if (boss.hp + boss.shield < previousHP) hits++;
      const hint = rushDefenseHint(boss, battle.frame);
      if (hint) notes.add(hint);
      if (hits < 2) assert.equal(hint, '');
      if (boss.lastHit === 'block') blocked = true;
      if (boss.action?.counter) counter = true;
    }
    assert.equal(hits, 2);
    assert.ok(blocked && counter);
    assert.ok([...notes].some((s) => s.includes(low ? 'Garde basse' : 'Garde haute')));
    assert.ok([...notes].some((s) => s.includes('Riposte imminente')));
    player.action = null;
    player.x = boss.x - 0.9;
    const health = player.hp + player.shield;
    for (let i = 0; i < 18; i++) stepArmaxMatch(battle, [{ guard: true }, armaxCPUInput(battle)]);
    assert.equal(player.lastHit, 'block');
    assert.equal(player.hp + player.shield, health);
  }
});

test('Les structures fixes gardent leurs phases, les lectures expirent si le joueur temporise', () => {
  const rush = create();
  const battle = match(rush);
  beginArmaxRushBattle(rush, battle);
  const boss = battle.players[1];
  Object.assign(boss.encounterState.defense, { guard: 'high', until: 2 });
  assert.equal(armaxCPUInput(battle).guard, true);
  stepArmaxMatch(battle);
  stepArmaxMatch(battle);
  assert.equal(armaxCPUInput(battle).guard, undefined);
  assert.equal(rushDefenseHint(boss, battle.frame), '');
  const structures = create();
  knockout(structures, mara.life);
  knockout(structures, mara.life);
  const fixed = match(structures);
  assert.ok(beginArmaxRushBattle(structures, fixed));
  assert.equal(fixed.players[1].profile.encounter.stationary, true);
  assert.equal(fixed.players[1].encounterState.defense, undefined);
});

test('la dernière paire prédit la suite déjà vue, avec oubli après une prise ou une pause dans les impacts', () => {
  const rush = create();
  const battle = match(rush);
  beginArmaxRushBattle(rush, battle);
  const boss = battle.players[1];
  const defense = boss.encounterState.defense;
  let frame = 0;
  const hit = (key, level, gap = 40) => {
    frame += gap;
    readRushHit(defense, frame, { level, hitstun: 20 }, key);
  };
  const pair = () => {
    hit('M', 'mid');
    hit('L', 'low');
  };
  pair();
  hit('S', 'overhead');
  hit('M', 'mid');
  assert.equal(rushDefenseHint(boss, frame), '');
  hit('L', 'low', 150);
  assert.match(rushDefenseHint(boss, frame), /Séquence reconnue · Garde haute/);
  assert.deepEqual(rushDefenseInput(defense, frame), { guard: true, down: false });
  hit('S', 'low');
  pair();
  assert.match(rushDefenseHint(boss, frame), /Séquence reconnue · Garde basse/);
  assert.deepEqual(rushDefenseInput(defense, frame), { guard: true, down: true });
  hit('throw', 'throw');
  assert.equal(rushDefenseHint(boss, frame), '');
  pair();
  assert.equal(defense.guard, null);
  hit('S', 'low');
  hit('M', 'mid', 151);
  hit('L', 'low');
  assert.equal(defense.guard, null);
  for (let i = 0; i < 10; i++) hit('H', 'mid');
  assert.equal(defense.hits.length, 10);
});

test('répéter H et répondre à chaque garde haute par 2L ne suffit plus face au premier boss mobile', () => {
  const profile = ARMAX_FIGHTERS.find((fighter) => fighter.id === 'nacre_neral_vesh');
  for (const repertoire of [false, true]) {
    const rush = createArmaxRush(profile.id, { repertoire });
    const battle = match(rush);
    beginArmaxRushBattle(rush, battle);
    const boss = battle.players[1];
    let warned = false;
    const returns = [];
    for (let step = 0; step < 9000 && battle.phase === 'playing'; step++) {
      const previous = boss.action;
      stepArmaxMatch(battle, [originalInput(battle.players, true), armaxCPUInput(battle)]);
      const hint = rushDefenseHint(boss, battle.frame);
      if (hint.includes('Séquence reconnue')) warned = true;
      if (boss.action?.counter && previous !== boss.action) {
        assert.ok(warned);
        returns.push(boss.encounterState.defense.guard);
      }
    }
    assert.deepEqual(returns.slice(0, 2), ['low', null]);
    assert.equal(battle.result.winner, 1);
  }
});

test('la reprise de garde annoncée laisse le temps de bloquer puis de frapper pendant la récupération', () => {
  const rush = create();
  const battle = match(rush);
  beginArmaxRushBattle(rush, battle);
  const [player, boss] = battle.players;
  const defense = boss.encounterState.defense;
  while (!defense.pattern && battle.frame < 400)
    stepArmaxMatch(battle, [originalInput(battle.players, true), armaxCPUInput(battle)]);
  assert.equal(defense.guard, 'low');
  const health = player.hp + player.shield;
  const bossHealth = boss.hp + boss.shield;
  const step = (input) => stepArmaxMatch(battle, [input, armaxCPUInput(battle)]);
  while (!defense.counter && battle.frame < 400)
    step(boss.x - player.x > 1 ? { right: true } : player.action ? {} : { attack: 'L' });
  assert.match(rushDefenseHint(boss, battle.frame), /Riposte imminente/);
  while (!player.blockstun && battle.frame < 480) step({ guard: true });
  assert.match(rushDefenseHint(boss, battle.frame), /retour en garde basse/);
  assert.equal(player.lastHit, 'block');
  assert.equal(player.hp + player.shield, health);
  const counter = boss.action;
  while (player.blockstun && battle.frame < 500) step({ guard: true });
  step({ attack: 'L' });
  while (boss.action && battle.frame < 550) step({});
  assert.ok(counter.frame < counter.startup + counter.active + counter.recovery);
  assert.ok(boss.hp + boss.shield < bossHealth);
  assert.equal(defense.guard, null);
});
