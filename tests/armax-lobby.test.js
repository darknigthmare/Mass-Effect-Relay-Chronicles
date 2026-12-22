import assert from 'node:assert/strict';
import test from 'node:test';
import { ARMAX_FIGHTERS, ARMAX_STAGES } from '../src/armax-data.js';
import { lobbyMarkup, selectedDuel, newRush, newTournament, newRoute } from '../src/armax-lobby.js';
import { armaxTournamentEncounter } from '../src/armax-tournament.js';
import { armaxRushEncounter } from '../src/armax-rush.js';
import { createArmaxMatch, stepArmaxMatch } from '../src/armax-engine.js';
import { teamModeOf, selectedPartners, teamStatus, teamHudStamp } from '../src/armax-team-ui.js';

const [first, second] = ARMAX_FIGHTERS;
const setup = {
  mode: 'cpu',
  teamMode: 'assist',
  rules: 'repertoire',
  player: first.id,
  opponent: second.id,
  partner: first.id,
  rivalPartner: second.id,
  stage: ARMAX_STAGES[0].id,
  dummy: 'idle',
};

test('Duel libre, local et entraînement · chaque membre a neuf partenaires possibles, jamais son propre doublon', () => {
  for (const mode of ['cpu', 'local', 'training'])
    for (const teamMode of ['tag', 'assist', 'hybrid']) {
      for (const p of ARMAX_FIGHTERS) {
        const partners = new Set();
        for (const partner of ARMAX_FIGHTERS) {
          const choice = {
            ...setup,
            mode,
            teamMode,
            player: p.id,
            opponent: p.id,
            partner: partner.id,
            rivalPartner: partner.id,
          };
          const { opponent } = selectedDuel(choice);
          const [left, right] = selectedPartners(choice, opponent);
          assert.equal(left, right);
          assert.notEqual(left, p);
          if (p !== partner) assert.equal(left, partner);
          partners.add(left);
        }
        assert.equal(partners.size, 9);
      }
      const markup = lobbyMarkup({ ...setup, mode, teamMode }, null, '');
      assert.match(markup, /name="partner"/);
      assert.match(markup, /name="rivalPartner"/);
      assert.equal(markup.includes('name="difficulty"'), mode === 'cpu');
    }
});

test('La sélection conserve les partenaires sans les activer dans les activités individuelles', () => {
  for (const mode of ['campaign', 'rush', 'tournament', 'challenge', 'boss', 'enemy']) {
    const choice = { ...setup, mode };
    assert.equal(teamModeOf(choice), undefined);
    assert.deepEqual(selectedPartners(choice, selectedDuel(choice).opponent), []);
    assert.doesNotMatch(lobbyMarkup(choice, null, ''), /name="(teamMode|partner|rivalPartner|difficulty)"/);
  }
  assert.deepEqual(selectedPartners({ ...setup, teamMode: 'solo' }, second), []);
});

test('Parcours · la première rencontre correspond à l’aperçu et les trois reprises peuvent coexister', () => {
  for (const tournamentSize of ['4', '8', '16']) {
    const choice = { ...setup, mode: 'tournament', tournamentSize };
    const event = newTournament(choice);
    assert.equal(event.size, Number(tournamentSize));
    assert.equal(event.repertoire, true);
    assert.deepEqual(selectedDuel(choice), armaxTournamentEncounter(event));
  }
  for (const rushSize of ['5', '20']) {
    const choice = { ...setup, mode: 'rush', rushSize };
    const rush = newRush(choice);
    assert.equal(rush.size, Number(rushSize));
    assert.deepEqual(selectedDuel(choice), armaxRushEncounter(rush));
    const markup = lobbyMarkup(choice, newRoute(choice), '', { rush, tournament: newTournament(choice) });
    for (const type of ['campaign', 'rush', 'tournament'])
      assert.ok(markup.includes('data-armax="' + type + '-resume"'));
  }
});

test('Le bandeau distingue les deux étapes de la relève puis suit la réserve et sa récupération', () => {
  const s = createArmaxMatch({
    fighters: [first, second],
    mode: 'local',
    teamMode: 'tag',
    partners: [second, first],
    repertoire: true,
  });
  assert.equal(teamStatus(s, 0), '25 pts');
  s.players[0].meter = 100;
  assert.equal(teamStatus(s, 0), 'Prêt');
  stepArmaxMatch(s, [{ team: 'tag' }, {}]);
  assert.equal(teamStatus(s, 0), 'Retrait');
  for (let i = 1; i < 18; i++) stepArmaxMatch(s);
  assert.equal(teamStatus(s, 0), 'Entrée');
  assert.equal(teamHudStamp(s)[0][0], first.id);
  for (let i = 18; i < 42; i++) stepArmaxMatch(s);
  assert.equal(teamStatus(s, 0), 'Retour 3 s');
  s.teams[0].partner.hp = 0;
  assert.equal(teamStatus(s, 0), 'KO');
});
