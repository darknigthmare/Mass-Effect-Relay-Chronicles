import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS, ARMAX_STAGES } from '../src/armax-data.js';
import {
  createArmaxTournament,
  armaxTournamentEncounter,
  beginArmaxTournamentBattle,
  commitArmaxTournamentResult,
  cancelArmaxTournamentBattle,
  simulateArmaxTournamentDuel,
} from '../src/armax-tournament.js';
import { armaxTournamentMarkup } from '../src/armax-tournament-ui.js';

const create = (index = 0, repertoire = false) => createArmaxTournament(ARMAX_FIGHTERS[index].id, { repertoire });
const victory = { winner: 0, wins: [2, 1], reason: 'KO_final' };
const loss = { winner: 1, wins: [0, 2], reason: 'temps_ecoule' };

function finish(tournament, result) {
  const token = beginArmaxTournamentBattle(tournament);
  assert.ok(token);
  assert.equal(commitArmaxTournamentResult(tournament, token, result), true);
  assert.equal(commitArmaxTournamentResult(tournament, token, result), false);
}

function checkBracket(tournament) {
  assert.deepEqual(
    tournament.rounds.map((matches) => matches.length),
    [4, 2, 1],
  );
  let qualified;
  for (const matches of tournament.rounds) {
    const fighters = matches.flatMap((match) => match.fighters);
    assert.equal(new Set(fighters.map((f) => f.id)).size, fighters.length);
    if (qualified) assert.deepEqual(fighters, qualified);
    qualified = matches.map(({ fighters, result }) => {
      assert.ok(['KO_final', 'temps_ecoule'].includes(result.reason));
      assert.equal(result.wins[result.winner], 2);
      assert.ok(result.wins[1 - result.winner] < 2);
      return fighters[result.winner];
    });
  }
  assert.equal(tournament.champion, qualified[0]);
  assert.equal(armaxTournamentEncounter(tournament), null);
  assert.equal(beginArmaxTournamentBattle(tournament), null);
}

test('les dix profils ouvrent chacun un tableau reproductible, à huit places et trois arènes', () => {
  assert.throws(() => createArmaxTournament('inconnu'), TypeError);
  for (const [index, fighter] of ARMAX_FIGHTERS.entries()) {
    const t = create(index);
    assert.deepEqual(t, create(index));
    assert.equal(t.rounds[0][0].fighters[0], fighter);
    assert.equal(new Set(t.rounds[0].flatMap((m) => m.fighters.map((f) => f.id))).size, 8);
    assert.equal(new Set(t.stages).size, 3);
    assert.ok(t.stages.every((stage) => ARMAX_STAGES.includes(stage) && stage.assetAvailable));
  }
});

test('seul le résultat final du duel en cours peut faire avancer le tableau', () => {
  const a = create(),
    b = create();
  assert.equal(commitArmaxTournamentResult(a, null, victory), false);
  const first = beginArmaxTournamentBattle(a);
  const foreign = beginArmaxTournamentBattle(b);
  assert.equal(beginArmaxTournamentBattle(a), null);
  assert.equal(cancelArmaxTournamentBattle(a, foreign), false);
  assert.equal(cancelArmaxTournamentBattle(a, first), true);
  assert.equal(a.status, 'ready');
  const token = beginArmaxTournamentBattle(a);
  assert.equal(commitArmaxTournamentResult(a, first, victory), false);
  assert.equal(commitArmaxTournamentResult(a, foreign, victory), false);
  const before = structuredClone(a);
  for (const invalid of [
    null,
    {},
    { ...victory, reason: 'KO' },
    { ...loss, winner: 2 },
    { ...victory, wins: [2, 2] },
    { ...loss, wins: [2, 1] },
    { ...victory, wins: [1, 0] },
    { ...victory, wins: [2, -1] },
  ])
    assert.equal(commitArmaxTournamentResult(a, token, invalid), false);
  assert.deepEqual(a, before);
  const result = structuredClone(victory);
  assert.ok(commitArmaxTournamentResult(a, token, result));
  result.wins[0] = 0;
  assert.deepEqual(a.rounds[0][0].result, victory);
  beginArmaxTournamentBattle(a);
  assert.equal(commitArmaxTournamentResult(a, token, loss), false);
  assert.equal(cancelArmaxTournamentBattle(a, token), false);
  assert.equal(a.round, 1);
});

test('trois victoires donnent le titre avec les deux répertoires et chaque combattant', () => {
  for (const repertoire of [false, true])
    for (const index of ARMAX_FIGHTERS.keys()) {
      const t = create(index, repertoire);
      const opponents = new Set();
      for (let round = 0; round < 3; round++) {
        assert.equal(t.status, 'ready');
        assert.equal(t.round, round);
        const { opponent, stageId } = armaxTournamentEncounter(t);
        assert.equal(stageId, t.stages[round].id);
        assert.notEqual(opponent.id, t.fighterId);
        opponents.add(opponent.id);
        finish(t, victory);
      }
      assert.equal(opponents.size, 3);
      assert.equal(t.status, 'champion');
      assert.equal(t.champion.id, t.fighterId);
      checkBracket(t);
    }
});

test('une défaite à chaque tour clôt le tableau et simule les duels restants sans revanche', () => {
  for (let round = 0; round < 3; round++) {
    const a = create(round),
      b = create(round);
    for (const t of [a, b]) {
      for (let i = 0; i < round; i++) finish(t, victory);
      finish(t, loss);
      assert.equal(t.status, 'eliminated');
      assert.equal(t.round, round);
      assert.notEqual(t.champion.id, t.fighterId);
      assert.ok(
        t.rounds
          .slice(round + 1)
          .flat()
          .every((m) => m.fighters.every((f) => f.id !== t.fighterId)),
      );
      checkBracket(t);
    }
    assert.deepEqual(a, b);
  }
});

test('le tableau montre le prochain duel puis le vainqueur, sans commande de reprise après élimination', () => {
  const t = create();
  const initial = armaxTournamentMarkup(t, '<erreur>', '/test/');
  assert.match(initial, /data-armax="tournament-fight"/);
  assert.match(initial, /&lt;erreur&gt;/);
  assert.ok(initial.includes('/test/' + t.stages[0].image));
  assert.ok(initial.includes(armaxTournamentEncounter(t).opponent.name));
  assert.equal(initial.match(/aria-current="step"/g).length, 1);
  finish(t, victory);
  assert.match(armaxTournamentMarkup(t), /Demi-finale · 2\/3/);
  finish(t, loss);
  const final = armaxTournamentMarkup(t);
  assert.match(final, /Élimination en demi-finale/);
  assert.ok(final.includes(t.champion.name + ' remporte le tournoi'));
  assert.doesNotMatch(final, /tournament-fight|aria-current/);
});

test('les égalités répétées entre IA sont bornées sans inventer de point ni accepter cette règle pour le joueur', () => {
  for (const repertoire of [false, true]) {
    const t = create(0, repertoire);
    let calls = 0;
    const draw = simulateArmaxTournamentDuel(t.rounds[0][1].fighters, repertoire, () => {
      calls++;
      return {};
    });
    assert.equal(calls, 8 * 99 * 60 * 2);
    assert.deepEqual(draw, { winner: 0, reason: 'limite_ia', wins: [0, 0] });
    assert.equal(commitArmaxTournamentResult(t, beginArmaxTournamentBattle(t), draw), false);
    t.rounds[0][1].result = draw;
    assert.match(armaxTournamentMarkup(t), /Départage IA/);
  }
});

test('les 90 duels IA distincts par réglage se terminent sans départage administratif', () => {
  for (const repertoire of [false, true]) {
    for (const a of ARMAX_FIGHTERS)
      for (const b of ARMAX_FIGHTERS) {
        if (a === b) continue;
        const result = simulateArmaxTournamentDuel([a, b], repertoire);
        assert.ok(['KO_final', 'temps_ecoule'].includes(result.reason), `${a.id} / ${b.id} · ${repertoire}`);
        assert.equal(result.wins[result.winner], 2);
      }
  }
});
