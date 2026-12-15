import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyEncounterDialogue,
  createMissionDialogues,
  getEncounterDialogue,
  normalizeMissionDialogues,
  resolveEncounterDialogue,
  showBeneziaDebrief,
  showEncounterDialogue,
} from '../src/mission-dialogues.js';
import { addLog, completeZone, decodeSave, encodeSave, newGame, winEncounter } from '../src/state.js';
import { createBattle, getActions, performAction, tickBattle } from '../src/combat.js';
import { actorFor, enemiesFor } from '../src/game-data.js';
import {
  FEROS_COLONIST_TARGETS,
  getAdvanceFerosInteraction,
  listAdvanceFerosPOIs,
  transitionAdvanceFeros,
} from '../src/advance-feros.js';
import { horizonNPCVisible } from '../src/horizon-characters.js';
import {
  wrexFixture,
  beneziaFixture,
  sarenFixture,
  survivorFixture,
  contact,
  WREX,
  BENEZIA,
  SAREN,
} from './helpers/mission-dialogues.js';

const restore = (state) => decodeSave(encodeSave(state));
const reply = (state, id, key) => getEncounterDialogue(state, id)?.choices.find((choice) => choice.replyId === key);
function playback(state, id) {
  const record = { screens: [], saved: [], launched: [], closed: 0 };
  const actions = {
    speak: (speaker, text, choices, portrait, context) =>
      record.screens.push({ speaker, text, choices, portrait, ...context }),
    closeScreen: () => record.closed++,
    autosave: () => record.saved.push(restore(state)),
    startEncounter: (poi) => record.launched.push(poi.id),
    addLog,
  };
  return {
    actions,
    record,
    open: () => showEncounterDialogue(state, { id }, actions),
    latest: () => record.screens.at(-1),
    choose: (key) =>
      record.screens
        .at(-1)
        .choices.find((choice) => choice.replyId === key)
        .run(),
  };
}
test('Migration sans déduction et refus des reçus étrangers, impossibles ou mal formés', () => {
  const state = newGame();
  delete state.missionDialogues;
  assert.deepEqual(restore(state).missionDialogues, createMissionDialogues());
  const empty = createMissionDialogues();
  for (const raw of [
    null,
    true,
    [],
    {},
    { ...empty, version: 2 },
    { ...empty, wrex: 'truce' },
    { ...empty, extra: true },
    { ...empty, saren: 'appeal' },
    { ...empty, benezia: 'records' },
  ]) {
    assert.equal(restore({ ...state, missionDialogues: raw }), null);
  }
  let reads = 0;
  Object.defineProperty(empty, 'saren', {
    enumerable: true,
    get() {
      reads++;
      return 'refused';
    },
  });
  assert.equal(normalizeMissionDialogues(empty, state), null);
  assert.equal(reads, 0);
  const current = sarenFixture();
  assert.equal(restore({ ...current, missionDialogues: { ...current.missionDialogues, saren: 'pressure' } }), null);
  for (const patch of [
    { zone: 'normandy' },
    { mediaId: 'ME2' },
    { periodId: 'me3' },
    { context: { mediaId: 'ME1', periodId: 'me3' } },
    { cleared: [] },
  ]) {
    assert.equal(resolveEncounterDialogue({ ...current, ...patch }, SAREN, 'appeal'), null);
  }
  assert.equal(getEncounterDialogue(current, '__proto__'), null);
  assert.equal(getEncounterDialogue(current, [SAREN]), null);
});
test('Virmire exige un briefing et Wrex disponible, y compris par radio, et respecte les deux seuils', () => {
  const state = wrexFixture();
  assert.equal(getEncounterDialogue({ ...state, resolveVirmire: {} }, WREX), null);
  assert.equal(getEncounterDialogue({ ...state, lost: [...state.lost, 'wrex'] }, WREX), null);
  assert.equal(getEncounterDialogue({ ...state, recruited: [] }, WREX), null);
  assert.match(getEncounterDialogue({ ...state, party: ['shepard', 'ashley', 'liara'] }, WREX).speaker, /liaison/);
  assert.equal(resolveEncounterDialogue(state, WREX, 'trust'), null);
  assert.ok(resolveEncounterDialogue(state, WREX, 'truce'));
  for (const [key, stat] of [
    ['appeal', 'paragon'],
    ['pressure', 'renegade'],
  ]) {
    assert.equal(resolveEncounterDialogue({ ...state, [stat]: 19 }, WREX, key), null);
    assert.ok(resolveEncounterDialogue({ ...state, [stat]: 20 }, WREX, key));
  }
  const heard = wrexFixture(true);
  assert.ok(resolveEncounterDialogue(heard, WREX, 'trust'));
  assert.match(reply(heard, WREX, 'trust').label, /clan/);
  heard.story.choices['wrex:genophage'] = 'hope';
  assert.match(reply(heard, WREX, 'trust').label, /avenir/);
  const picked = resolveEncounterDialogue(heard, WREX, 'trust');
  assert.equal(restore({ ...heard, missionDialogues: picked.progress }).missionDialogues.wrex, 'trust');
  assert.equal(restore({ ...state, missionDialogues: picked.progress }), null);
});
test('La question et le retour restent libres, une réponse périmée ou répétée ne valide rien de plus', () => {
  const state = wrexFixture();
  const initial = structuredClone(state);
  const { open, choose, latest, record } = playback(state, WREX);
  assert.ok(open());
  choose('ask');
  assert.equal(latest().topicId, 'detail');
  choose('pressure');
  assert.deepEqual(state, initial);
  const stale = latest().choices.find((choice) => choice.replyId === 'truce');
  choose('leave');
  assert.equal(record.closed, 1);
  stale.run();
  assert.deepEqual(state, initial);
  assert.ok(open());
  const previous = latest().choices;
  choose('appeal');
  assert.equal(latest().topicId, 'response');
  previous.find((choice) => choice.replyId === 'truce').run();
  assert.equal(record.saved.length, 1);
  assert.equal(record.saved[0].missionDialogues.wrex, 'appeal');
  assert.equal(state.logs.length, initial.logs.length + 1);
  assert.deepEqual(state.cleared, initial.cleared);
  assert.deepEqual(state.lost, initial.lost);
  assert.deepEqual(record.launched, []);
  choose('start');
  choose('start');
  assert.deepEqual(record.launched, [WREX]);
  assert.equal(open(), false);
  assert.equal(getEncounterDialogue(record.saved[0], WREX), null);
});
test('Bénézia réserve la variante familiale au groupe déployé et ne confie sa dernière réponse qu’après victoire', () => {
  const state = beneziaFixture();
  assert.equal(reply(state, BENEZIA, 'liara'), undefined);
  assert.equal(resolveEncounterDialogue(state, BENEZIA, 'liara'), null);
  const endings = new Set();
  for (const choice of ['liara', 'records', 'influence']) {
    const attempt = structuredClone(state);
    if (choice === 'liara') attempt.party[2] = 'liara';
    const { open, choose, record, latest, actions } = playback(attempt, BENEZIA);
    assert.ok(open());
    choose('ask');
    choose(choice);
    assert.equal(record.saved[0].missionDialogues.benezia, choice);
    assert.equal(showBeneziaDebrief(attempt, BENEZIA, actions), false);
    assert.ok(winEncounter(attempt, BENEZIA));
    const won = restore(attempt);
    assert.equal(getEncounterDialogue(won, BENEZIA), null);
    assert.equal(showBeneziaDebrief(won, WREX, actions), false);
    assert.ok(showBeneziaDebrief(won, BENEZIA, actions));
    assert.equal(latest().topicId, 'aftermath');
    endings.add(latest().text);
    choose('return');
    assert.equal(record.closed, 1);
    assert.equal(showBeneziaDebrief({ ...won, missionDialogues: createMissionDialogues() }, BENEZIA, actions), false);
    assert.equal(showBeneziaDebrief({ ...won, zone: 'normandy' }, BENEZIA, actions), false);
    assert.ok(completeZone(won, 'noveria', 'release'));
    assert.equal(showBeneziaDebrief(won, BENEZIA, actions), false);
    assert.ok(restore(won));
  }
  assert.equal(endings.size, 3);
});
test('Saren laisse le combat jouable dans les deux issues, sans cumul au rechargement ni effet sur le maximum', () => {
  const state = sarenFixture();
  for (const [key, stat] of [
    ['appeal', 'paragon'],
    ['pressure', 'renegade'],
  ]) {
    assert.equal(resolveEncounterDialogue({ ...state, [stat]: 39 }, SAREN, key), null);
    assert.ok(resolveEncounterDialogue({ ...state, [stat]: 40 }, SAREN, key));
  }
  for (const key of ['appeal', 'pressure', 'refused']) {
    const sample = structuredClone(state);
    if (key === 'pressure') sample.renegade = 40;
    const result = resolveEncounterDialogue(sample, SAREN, key);
    assert.equal(sample.missionDialogues.saren, null);
    const next = restore({ ...sample, missionDialogues: result.progress });
    assert.equal(resolveEncounterDialogue(next, SAREN, 'refused'), null);
    const enemies = enemiesFor(next.zone, 2, next);
    const initial = structuredClone(enemies);
    applyEncounterDialogue(next, BENEZIA, enemies);
    assert.deepEqual(enemies, initial);
    applyEncounterDialogue(next, SAREN, enemies);
    applyEncounterDialogue(next, SAREN, enemies);
    const expected = key === 'refused' ? initial[0].maxShield : initial[0].maxShield / 2;
    assert.deepEqual(enemies, [{ ...initial[0], shield: expected }]);
    const battle = createBattle({
      party: next.party.map((id) => actorFor(id, next)),
      enemies,
      mode: 'wait',
      difficulty: 'story',
      tactical: true,
      bossPhases: true,
    });
    assert.equal(battle.actors.find((actor) => actor.team === 'enemy').shield, expected);
    tickBattle(battle, 10);
    const active = battle.actors.find(
      (actor) =>
        actor.team === 'party' &&
        getActions(battle, actor.id).some((action) => action.available && action.id === 'advance'),
    );
    assert.ok(active);
    assert.ok(performAction(battle, { actorId: active.id, actionId: 'advance', targetId: active.id }).ok);
    assert.ok(!next.cleared.includes(SAREN));
    assert.ok(winEncounter(next, SAREN));
    assert.ok(completeZone(next, 'citadel-finale', 'save-council'));
    assert.equal(restore(next).missionDialogues.saren, key);
    applyEncounterDialogue(next, SAREN, initial);
    assert.equal(initial[0].shield, initial[0].maxShield);
  }
});
test('Zhu’s Hope restitue les préoccupations et souvenirs des trois voisins sur place sans modifier le bilan', () => {
  const state = survivorFixture({});
  const neighbors = listAdvanceFerosPOIs(state).filter((p) => p.id.includes(':neighbor-'));
  assert.equal(neighbors.length, 3);
  const seen = new Set();
  for (const person of FEROS_COLONIST_TARGETS.filter((person) => person.characterKey)) {
    const id = contact(person.id);
    assert.equal(horizonNPCVisible(state, person.id), false);
    assert.equal(transitionAdvanceFeros({ ...state, position: { x: 0, z: 0 } }, id, 'need').ok, false);
    state.position = { x: person.x, z: person.z };
    const before = structuredClone(state);
    const model = getAdvanceFerosInteraction(state, id);
    assert.equal(model.speaker, person.name);
    assert.deepEqual(model.catalogIds, ['DIA-colons-de-zhu-s-hope']);
    for (const key of ['need', 'memory']) {
      const turn = transitionAdvanceFeros(state, id, key);
      assert.ok(turn.ok);
      assert.deepEqual(turn.progress, before.advanceFeros);
      seen.add(turn.response);
    }
    assert.deepEqual(state, before);
  }
  assert.equal(seen.size, 6);
});
test('Ni voisin perdu, ni dialogue anticipé, ni rescapé déduit d’un bilan historique', () => {
  const state = survivorFixture();
  const neighbor = (id) => getAdvanceFerosInteraction(state, contact(id));
  assert.ok(!neighbor('davin').ok);
  assert.ok(!neighbor('garage-1').ok);
  assert.ok(neighbor('macha').ok);
  const previous = {
    ...state,
    completed: state.completed.filter((zone) => zone !== 'feros'),
    cleared: state.cleared.filter((id) => id !== 'feros:boss'),
  };
  assert.ok(!horizonNPCVisible(previous, 'macha'));
  assert.ok(!getAdvanceFerosInteraction(previous, contact('macha')).ok);
  delete state.advanceFeros;
  assert.equal(restore(state).advanceFeros.legacy, true);
  assert.equal(listAdvanceFerosPOIs(restore(state)).length, 0);
});
