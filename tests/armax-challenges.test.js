import assert from 'node:assert/strict';
import test from 'node:test';
import { ARMAX_FIGHTERS as fighters, ARMAX_STAGES } from '../src/armax-data.js';
import { createArmaxMatch, pauseArmaxMatch } from '../src/armax-engine.js';
import { activeBeacon, challengePrompt, challenges, createChallenge, stepChallenge } from '../src/armax-challenges.js';
import { challengeResult } from '../src/armax-challenge-ui.js';
import { lobbyMarkup, selectedDuel } from '../src/armax-lobby.js';
import { selectedPartners, teamModeOf } from '../src/armax-team-ui.js';

function start(challenge, i = 0, repertoire = false, ally = (i + 1) % fighters.length) {
  const selection = {
    mode: 'challenge',
    challenge,
    player: fighters[i].id,
    opponent: fighters[(i + 2) % fighters.length].id,
    partner: fighters[ally].id,
    stage: ARMAX_STAGES[0].id,
    rules: repertoire ? 'repertoire' : 'classic',
  };
  const { opponent } = selectedDuel(selection);
  const state = createArmaxMatch({
    fighters: [fighters[i], opponent],
    partners: selectedPartners(selection, opponent),
    teamMode: teamModeOf(selection),
    repertoire,
  });
  return { game: createChallenge(challenge, state), state, selection };
}

function controls(game, state) {
  const [p, q] = state.players;
  const marker = activeBeacon(game);
  const dx = (marker?.x ?? q.x) - p.x;
  if (game.spec.id === 'guard') return { guard: true, down: challengePrompt(game, state).includes('basse') };
  if (marker) return { left: dx < -0.25, right: dx > 0.25, jump: marker.high && Math.abs(dx) <= 0.25 && p.y === 0 };
  if (game.spec.id === 'relay' && game.index < 2) return { team: game.index ? 'tag' : 'assist' };
  if (Math.abs(dx) > 1) return { left: dx < 0, right: dx > 0 };
  return q.y === 0 ? { attack: 'L' } : {};
}

function run({ game, state }, input = controls) {
  for (let n = 0; n < 6000 && game.completed === null; n++) {
    state = stepChallenge(game, state, input(game, state));
    if (game.completed === null) assert.equal(state.phase, 'playing');
  }
  assert.equal(state.phase, 'round-over', game.spec.name);
  assert.notEqual(game.completed, null);
  const before = JSON.stringify(game);
  assert.equal(stepChallenge(game, state, { attack: 'H' }), state);
  assert.equal(JSON.stringify(game), before);
  return game;
}

for (const spec of challenges)
  test(spec.name + ' · dix profils dans les deux règles', () => {
    for (let i = 0; i < fighters.length; i++)
      for (const repertoire of [false, true]) {
        const trial = start(spec.id, i, repertoire);
        assert.equal(trial.state.repertoire, repertoire);
        assert.equal(!!trial.state.teams, spec.id === 'relay');
        const game = run(trial);
        assert.equal(game.score, spec.count, fighters[i].id + ' ' + game.feedback);
        assert.equal(game.completed, true);
        assert.match(challengeResult(game), /Défi réussi/);
      }
  });

test('Sélection et pause · le temps, les commandes et la transition restent gelés', () => {
  for (const { id, name } of challenges) {
    const { state, game, selection } = start(id);
    const html = lobbyMarkup(selection);
    assert.ok(html.includes(name));
    assert.ok(html.includes('Lancer le défi'));
    assert.equal(html.includes('name="partner"'), id === 'relay');
    for (let i = 0; i < 70; i++) stepChallenge(game, state, controls(game, state));
    if (id === 'guard') assert.ok(game.transition > 0);
    pauseArmaxMatch(state);
    const before = JSON.stringify({ state, game });
    for (let i = 0; i < 50; i++) stepChallenge(game, state, controls(game, state));
    assert.equal(JSON.stringify({ state, game }), before);
    pauseArmaxMatch(state, false);
    assert.ok(run({ state, game }).completed);
  }
});

test('Corridor · une garde fixe ne suffit pas, chaque essai compte une seule fois', () => {
  for (const down of [false, true]) {
    const result = run(start('guard'), () => ({ guard: true, down, attack: 'H' }));
    assert.equal(result.score, 4);
    assert.equal(result.completed, false);
    assert.equal(result.outcomes.length, 8);
  }
});

test('Garde et cibles · le seuil est inclus, les échecs ne donnent aucune manche', () => {
  for (const id of ['guard', 'moving'])
    for (const misses of [2, 3]) {
      const result = run(start(id), (g, s) => (g.index < misses ? {} : controls(g, s)));
      assert.equal(result.score, result.spec.count - misses);
      assert.equal(result.completed, misses === 2);
      assert.deepEqual(result.outcomes.slice(0, misses), Array(misses).fill(false));
    }
});

test('Cibles · premier échec puis nouvelle tentative sans attaque mémorisée', () => {
  let { state, game } = start('moving');
  for (let n = 0; n < 300; n++) state = stepChallenge(game, state);
  assert.deepEqual(game.outcomes, [false]);
  assert.equal(state.roundResult, null);
  assert.equal(state.phase, 'playing');
  const first = state;
  while (game.transition) state = stepChallenge(game, state, { attack: 'L' });
  assert.notEqual(state, first);
  assert.equal(state.players[0].buffer, null);
  assert.equal(state.players[0].facing, -1);
  assert.equal(state.roundFrames, 300);
  assert.equal(game.elapsed, 300);
});

test('Évacuation · rester au sol sous une balise ne valide rien', () => {
  const game = run(start('escape'), (g, s) => ({ ...controls(g, s), jump: false, attack: 'H' }));
  assert.equal(game.completed, false);
  assert.equal(game.elapsed, 3600);
  assert.equal(game.score, 0);
  assert.equal(activeBeacon(game), null);
  assert.match(challengeResult(game), /Défi manqué/);
});

test('Couverture · pas de validation dans le désordre, Dalo peut intervenir tardivement', () => {
  const trial = start('relay', 0, true, 8);
  const { state, game } = trial;
  for (let i = 0; i < 900; i++) stepChallenge(game, state, { team: 'tag', attack: 'H' });
  assert.equal(state.players[0].meter, 100);
  assert.equal(game.score, 0);
  assert.ok(run(trial).completed);
  assert.equal(run(start('relay'), () => ({ team: 'assist', attack: 'L' })).score, 1);
});

test('Couverture · les 90 paires peuvent conclure au contact', () => {
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 10; j++) {
      if (i === j) continue;
      const game = run(start('relay', i, true, j));
      assert.equal(game.score, 3, fighters[i].name + ' et ' + fighters[j].name);
    }
});
