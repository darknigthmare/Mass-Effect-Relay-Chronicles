import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAPTERS, ENCOUNTERS } from '../src/game-data.js';
import { zoneEncounters } from '../src/state.js';
import { createBattle, tickBattle } from '../src/combat.js';
import {
  directEncounter,
  advanceDirection,
  encounterTransition,
  encounterClock,
  renderEncounterCut,
  renderEncounterHud,
  renderEncounterDebrief,
} from '../src/encounter-direction.js';

function mockBattle() {
  return createBattle({
    party: [{ id: 'p1', name: '<Ash>' }],
    enemies: [{ id: 'e1', name: '<Contact>' }],
    tactical: true,
  });
}
function mount(battle, reduced = false) {
  return directEncounter(battle, { id: 'therum:boss', label: '<Titre>' }, CHAPTERS.therum, reduced);
}
test('Les 21 ouvertures sont distinctes et rattachées aux identifiants jouables', () => {
  const titles = new Set();
  for (const zone of Object.keys(ENCOUNTERS)) {
    for (const [index, id] of zoneEncounters(zone).entries()) {
      const battle = mockBattle();
      const chapter = CHAPTERS[zone];
      const poi = { id, label: chapter.encounterNames[index] };
      assert.ok(directEncounter(battle, poi, chapter, false));
      assert.equal(battle.encounterId, id);
      assert.equal(battle.staging.region, chapter.name);
      assert.equal(battle.staging.title, poi.label);
      assert.equal(battle.staging.index, index);
      titles.add(battle.staging.objective);
      assert.ok(renderEncounterCut(battle).includes(battle.staging.objective));
      assert.ok(renderEncounterHud(battle).includes(poi.label));
      assert.equal(directEncounter(battle, poi, chapter, false), false);
    }
  }
  assert.equal(titles.size, 21);
});
test('Les opérations, le Mako, l’enquête et les identifiants étrangers restent hors du parcours', () => {
  for (const poi of [
    null,
    { id: 'citadel:boss' },
    { id: 'therum:encounter-3' },
    { id: 'therum:boss:other' },
    { id: 'constructor:boss' },
    { id: 'ilos:boss', operationId: 'test' },
    { id: 'ilos:boss', resolveCitadelEncounter: true },
  ]) {
    const battle = mockBattle();
    assert.equal(directEncounter(battle, poi, {}, false), false);
    assert.equal(encounterTransition(battle), false);
    assert.equal(advanceDirection(battle, 1), false);
    assert.equal(battle.staging, undefined);
    assert.equal(renderEncounterDebrief(battle), '');
  }
  assert.equal(mount({ ...mockBattle(), vehicleExercise: true }), false);
});
for (const winner of ['party', 'enemy']) {
  for (const reduced of [true, false]) {
    test('Horloge de mise en scène indépendante · ' + winner + ' · mouvement réduit ' + reduced, () => {
      const battle = mockBattle();
      const untouched = JSON.stringify(battle);
      assert.ok(mount(battle, reduced));
      assert.equal(battle.staging.reducedMotion, reduced);
      assert.ok(encounterTransition(battle));
      for (const bad of [NaN, Infinity, -1, 0, null]) assert.equal(advanceDirection(battle, bad), false);
      assert.equal(battle.staging.elapsed, 0);
      for (let i = 0; i < 71; i++) advanceDirection(battle, 1 / 60);
      assert.equal(battle.staging.phase, 'entry');
      assert.equal(battle.elapsed, 0);
      advanceDirection(battle, 1 / 60);
      assert.equal(battle.staging.phase, 'active');
      assert.equal(encounterTransition(battle), false);
      assert.equal(battle.staging.elapsed, 0);
      const { staging, encounterId, ...game } = battle;
      assert.equal(JSON.stringify(game), untouched);
      tickBattle(battle, 0.1);
      advanceDirection(battle, 0.1);
      assert.equal(staging.elapsed, 0.1);
      battle.winner = winner;
      const atEnd = JSON.stringify(battle.actors);
      assert.equal(advanceDirection(battle, 1 / 60), false);
      assert.equal(staging.phase, winner === 'party' ? 'victory' : 'defeat');
      assert.ok(renderEncounterCut(battle).includes('data-shot="' + staging.phase + '"'));
      for (let i = 0; i < 65; i++) assert.equal(advanceDirection(battle, 1 / 60), false);
      assert.ok(advanceDirection(battle, 1 / 60));
      assert.equal(JSON.stringify(battle.actors), atEnd);
    });
  }
}
test('Un saut de séquence ne consomme pas le temps de simulation restant', () => {
  const battle = mockBattle();
  mount(battle);
  advanceDirection(battle, 40);
  assert.equal(battle.staging.phase, 'active');
  assert.equal(battle.elapsed, 0);
  assert.equal(battle.staging.elapsed, 0);
  assert.equal(encounterClock(65.9), '01:05');
  assert.equal(encounterClock(6050), '100:50');
});
test('Le bilan isole les vrais ordres des dégâts et protège les noms affichés', () => {
  const battle = mockBattle();
  mount(battle);
  battle.events.push(
    { type: 'damage', actorId: 'p1' },
    { type: 'action', actorId: 'p1' },
    { type: 'action', actorId: 'e1' },
  );
  const html = renderEncounterDebrief(battle);
  assert.ok(html.includes('&lt;Ash&gt;'));
  assert.ok(html.includes('1 ordre'));
  assert.ok(html.includes('1 action adverse'));
  assert.ok(renderEncounterHud(battle).includes('&lt;Titre&gt;'));
});
