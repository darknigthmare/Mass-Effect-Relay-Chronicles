import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS, ARMAX_STAGES } from '../src/armax-data.js';
import {
  ARMAX_TOURNAMENT_KEY,
  ARMAX_TOURNAMENT_SIZES,
  createArmaxTournament,
  armaxTournamentEncounter,
  beginArmaxTournamentBattle,
  cancelArmaxTournamentBattle,
  commitArmaxTournamentResult,
  forfeitArmaxTournament,
  redrawArmaxTournament,
  loadArmaxTournament,
  parseArmaxTournamentSave,
  saveArmaxTournament,
} from '../src/armax-tournament.js';
import { armaxTournamentMarkup } from '../src/armax-tournament-ui.js';

const create = (size = 16, seed = 0) => createArmaxTournament(ARMAX_FIGHTERS[0].id, { size, seed, repertoire: true });
const win = { winner: 0, reason: 'KO_final', wins: [2, 1] };
const lose = { winner: 1, reason: 'temps_ecoule', wins: [0, 2] };
const forfait = { winner: 1, reason: 'forfait', wins: null };

function finish(t, score = win) {
  const token = beginArmaxTournamentBattle(t);
  assert.equal(commitArmaxTournamentResult(t, token, score), true);
  return token;
}

function storage() {
  const values = new Map([['relay.armax.nacre.campaign.v1', 'route']]);
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

function checkpoint(t) {
  const data = storage();
  assert.equal(saveArmaxTournament(data, t), true);
  const resumed = loadArmaxTournament(data);
  assert.deepEqual(resumed, t);
  return resumed;
}

test('all draws keep original profiles and their six possible mirrors in opposite halves', () => {
  assert.deepEqual(ARMAX_TOURNAMENT_SIZES, [4, 8, 16]);
  for (const f of ARMAX_FIGHTERS)
    for (const size of ARMAX_TOURNAMENT_SIZES) {
      const t = createArmaxTournament(f.id, { size });
      assert.equal(t.stages.length, Math.log2(size));
      assert.equal(new Set(t.stages).size, t.stages.length);
      assert.ok(t.stages.every((stage) => ARMAX_STAGES.includes(stage) && stage.assetAvailable));
      const challengers = new Set();
      for (let i = 0; i < 9; i++) {
        assert.deepEqual(t, createArmaxTournament(f.id, { size, seed: i }));
        const entrants = t.rounds[0].flatMap((m) => m.fighters);
        assert.equal(entrants[0], f);
        assert.equal(entrants.length, size);
        assert.equal(new Set(entrants).size, size);
        assert.equal(entrants.filter((p) => p.id === f.id).length, 1);
        assert.equal(entrants.filter((p) => p.mirror).length, size === 16 ? 6 : 0);
        for (const copy of entrants.filter((p) => p.mirror)) {
          const original = entrants.find((p) => p.id === copy.id && !p.mirror);
          assert.ok(entrants.indexOf(original) < size / 2 && entrants.indexOf(copy) >= size / 2);
          assert.deepEqual(copy, { ...original, name: original.name + ' · Miroir', mirror: true });
        }
        challengers.add(armaxTournamentEncounter(t).opponent.id);
        assert.ok(redrawArmaxTournament(t));
      }
      assert.equal(challengers.size, ARMAX_FIGHTERS.length - 1);
    }
  for (const bad of [null, false, 0, 3, '4', 12, 32, NaN]) assert.throws(() => create(bad), TypeError);
  for (const bad of [null, false, -1, 2 ** 32, 0.5, '0']) assert.throws(() => create(8, bad), TypeError);
  assert.throws(() => createArmaxTournament(ARMAX_FIGHTERS[0].id, { repertoire: 1 }), TypeError);
});

test('each bracket resumes before every battle with its own draw, rules, scores and single champion', () => {
  for (const size of ARMAX_TOURNAMENT_SIZES) {
    let t = create(size, 37);
    for (let round = 0; round < Math.log2(size); round++) {
      t = checkpoint(t);
      const board = armaxTournamentMarkup(t);
      assert.equal(board.match(/class="armax-pair/g).length, size - 1);
      assert.equal(board.match(/aria-current="step"/g).length, 1);
      assert.equal(board.includes('tournament-redraw'), round === 0);
      assert.equal(board.includes('tournament-forfeit'), true);
      assert.equal(board.includes('Miroir'), size === 16);
      assert.equal(board.includes('Tirage nº 38'), true);
      if (round > 0) assert.equal(redrawArmaxTournament(t), false);
      assert.equal(t.round, round);
      finish(t);
    }
    t = checkpoint(t);
    assert.equal(t.status, 'champion');
    assert.equal(t.champion, ARMAX_FIGHTERS[0]);
    assert.equal(t.rounds.flat().filter((m) => m.result).length, size - 1);
    const board = armaxTournamentMarkup(t);
    assert.ok(board.includes('Victoire · ' + Math.log2(size) + ' duels gagnés'));
    assert.doesNotMatch(board, /aria-current|tournament-redraw|tournament-forfeit|tournament-fight/);
    assert.equal(forfeitArmaxTournament(t), false);
  }
});

test('forfeit has no KO or invented score and always closes the bracket, including after a reload', () => {
  for (const size of ARMAX_TOURNAMENT_SIZES) {
    let t = create(size);
    for (let round = 0; round < Math.log2(size); round++) {
      const attempt = checkpoint(t);
      assert.equal(forfeitArmaxTournament(attempt), true);
      assert.equal(forfeitArmaxTournament(attempt), false);
      assert.equal(redrawArmaxTournament(attempt), false);
      assert.equal(attempt.status, 'eliminated');
      assert.equal(attempt.round, round);
      assert.deepEqual(attempt.rounds[round][0].result, forfait);
      assert.equal(attempt.rounds.flat().filter((m) => m.result?.reason === 'forfait').length, 1);
      assert.equal(attempt.rounds.flat().filter((m) => m.result).length, size - 1);
      const resumed = checkpoint(attempt);
      const final = resumed.rounds.at(-1)[0];
      assert.equal(resumed.champion, final.fighters[final.result.winner]);
      assert.notEqual(resumed.champion.id, t.fighterId);
      assert.equal(beginArmaxTournamentBattle(resumed), null);
      const board = armaxTournamentMarkup(resumed);
      assert.match(board, /Forfait en/);
      assert.match(board, /<small>Forfait<\/small>/);
      assert.doesNotMatch(board, /tournament-fight|tournament-redraw|tournament-forfeit/);
      finish(t);
    }
  }
  const eliminated = create();
  finish(eliminated, lose);
  assert.equal(checkpoint(eliminated).status, 'eliminated');
});

test('only the live token can concede a running match, and a stale token cannot concede the next', () => {
  const t = create(4);
  const old = beginArmaxTournamentBattle(t);
  assert.equal(redrawArmaxTournament(t), false);
  assert.equal(cancelArmaxTournamentBattle(t, old), true);
  assert.equal(forfeitArmaxTournament(t, old), false);
  const first = finish(t);
  assert.equal(forfeitArmaxTournament(t, first), false);
  const token = beginArmaxTournamentBattle(t);
  assert.equal(commitArmaxTournamentResult(t, token, forfait), false);
  for (const stale of [undefined, old, first, structuredClone(token)]) {
    assert.equal(forfeitArmaxTournament(t, stale), false);
  }
  assert.equal(forfeitArmaxTournament(t, token), true);
  assert.equal(commitArmaxTournamentResult(t, token, win), false);
  assert.equal(forfeitArmaxTournament(t, token), false);
  assert.equal(t.champion, t.rounds[1][0].fighters[1]);
});

test('explicit storage is isolated and preserves the previous checkpoint on refusal', () => {
  const data = storage();
  const t = create(8);
  assert.equal(loadArmaxTournament(data), null);
  armaxTournamentMarkup(t);
  redrawArmaxTournament(t);
  assert.equal(data.values.size, 1);
  assert.ok(saveArmaxTournament(data, t));
  const previous = new Map(data.values);
  const token = beginArmaxTournamentBattle(t);
  assert.equal(saveArmaxTournament(data, t), false);
  assert.equal(cancelArmaxTournamentBattle(t, token), true);
  t.rounds[0][0].fighters.reverse();
  assert.equal(saveArmaxTournament(data, t), false);
  assert.deepEqual(data.values, previous);
  assert.equal(data.values.size, 2);
  assert.equal(data.values.get('relay.armax.nacre.campaign.v1'), 'route');
  assert.ok(data.values.get(ARMAX_TOURNAMENT_KEY).length < 8192);
  const denied = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('full');
    },
  };
  assert.equal(loadArmaxTournament(denied), null);
  assert.equal(saveArmaxTournament(denied, create()), false);
});

test('snapshot validation rejects mismatched seats, forged results, phantom rounds and stale champions', () => {
  const t = create(16, 4);
  finish(t);
  const data = storage();
  assert.ok(saveArmaxTournament(data, t));
  const saved = JSON.parse(data.getItem(ARMAX_TOURNAMENT_KEY));
  for (const bad of [null, 4, '{', '[]', 'x'.repeat(8193)]) assert.equal(parseArmaxTournamentSave(bad), null);
  for (const mutation of [
    (x) => x.version++,
    (x) => (x.ruleSetId = 'team'),
    (x) => (x.difficulty = 'other'),
    (x) => (x.fighterId = '__proto__'),
    (x) => (x.status = 'in-battle'),
    (x) => (x.size = 8),
    (x) => x.seed++,
    (x) => (x.repertoire = null),
    (x) => x.round++,
    (x) => (x.champion = 'nacre_mara_vey'),
    (x) => x.rounds.pop(),
    (x) => x.rounds[1].pop(),
    (x) => x.rounds[0].reverse(),
    (x) => x.rounds[1][0].seats.reverse(),
    (x) => (x.rounds[0][7].seats[0] = 'nacre_mara_vey'),
    (x) => (x.rounds[0][0].result.wins = [2, 2]),
    (x) => (x.rounds[0][1].result = forfait),
    (x) => (x.rounds[0][0].result = { reason: 'limite_ia', wins: [0, 0], winner: 0 }),
    (x) => (x.rounds[0][1].result = { reason: 'limite_ia', wins: [0, 0], winner: 1 }),
    (x) => (x.rounds[1][1].result = win),
    (x) => (x.rounds[0][1].result = null),
    (x) => (x.token = {}),
    (x) => {
      delete x.size;
      x.other = true;
    },
  ]) {
    const changed = structuredClone(saved);
    mutation(changed);
    assert.equal(parseArmaxTournamentSave(JSON.stringify(changed)), null, String(mutation));
  }
});
