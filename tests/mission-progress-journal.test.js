import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newGame, confirmCampaignBriefing, travelCampaign, recruit, zoneEncounters, winEncounter, completeZone,
  collectSupply, encodeSave, decodeSave, trackCampaignMilestone,
} from '../src/state.js';
import { getJournalProgress } from '../src/mission-progress-journal.js';
import { renderJournalProgress } from '../src/mission-progress-journal-ui.js';
import { advanceMission, getMissionExit, tickMission } from '../src/mission-progress.js';
import { commitVigilExchange } from '../src/resolve-endgame.js';
import { OPERATIONS, advanceOperation, finishOperationBattle, getOperationInteraction } from '../src/operations.js';
import { chooseAssignmentReply } from '../src/assignments.js';
import { chooseResolveOriginReply } from '../src/resolve-origins.js';
import { readTopic, getCodexEntries } from '../src/story.js';

function travel(state, zone) {
  const result = travelCampaign(state, zone);
  assert.ok(result.ok, result.reason);
}
function clear(state, zone, choice) {
  travel(state, zone);
  for (const id of zoneEncounters(zone)) if (!state.cleared.includes(id)) assert.ok(winEncounter(state, id));
  assert.ok(completeZone(state, zone, choice));
}
function start(origin) {
  const state = newGame({ origin });
  assert.ok(confirmCampaignBriefing(state).ok);
  travel(state, 'eden-prime');
  return state;
}
function spectre(origin) {
  const state = start(origin);
  clear(state, 'eden-prime');
  travel(state, 'normandy');
  travel(state, 'citadel');
  assert.ok(recruit(state, 'tali'));
  assert.ok(completeZone(state, 'citadel'));
  return state;
}
function report(state) {
  const before = structuredClone(state);
  const progress = getJournalProgress(state);
  assert.ok(progress);
  const side = progress.assignments;
  assert.equal(side.active + side.done + side.unavailable + side.unstarted, side.total);
  assert.deepEqual(getJournalProgress(decodeSave(encodeSave(state))), progress);
  assert.deepEqual(state, before);
  return progress;
}

test('une nouvelle partie ne révèle aucun lieu, quête ou contact futurs, quelle que soit l’origine', () => {
  for (const origin of ['spacer', 'earthborn', 'colonist']) {
    const state = newGame({ origin, guidedPrologue: true });
    const progress = report(state);
    assert.deepEqual(progress.quests, { done: 0, total: 24, percent: 0 });
    assert.deepEqual(progress.zones, { done: 1, total: 9, percent: 11 });
    assert.equal(progress.assignments.total, 16);
    assert.equal(progress.assignments.operations.total, 12);
    assert.equal(progress.assignments.steps.total, 46);
    assert.equal(progress.encounters.total, 21);
    assert.equal(progress.supplies.total, 8);
    assert.equal(progress.codex, getCodexEntries(state).length);
    const html = renderJournalProgress(state);
    assert.doesNotMatch(JSON.stringify(progress) + html, /Eden Prime|Jenkins|Virmire|Saren|Citadelle|Ilos|Finch|Talitha|Zabaleta|Tali|Féros|Thérum|Novéria/i);
    assert.match(html, /data-id="normandy:medbay"/);
    assert.ok(trackCampaignMilestone(state, 'QST-briefing-normandy').ok);
    assert.equal(report(state).objective.tracked, true);
    assert.match(renderJournalProgress(state), /Arrêter le suivi/);
  }
});

test('les visites, le ravitaillement et les dialogues sont indépendants des quêtes et des relectures', () => {
  const state = newGame();
  assert.ok(readTopic(state, 'joker', 'pilotage').ok);
  assert.ok(readTopic(state, 'joker', 'pilotage').ok);
  assert.equal(report(state).topics, 1);
  assert.ok(collectSupply(state, 'normandy:medbay-restock').ok);
  assert.equal(report(state).visited[0].target, null);
  assert.ok(confirmCampaignBriefing(state).ok);
  assert.equal(report(state).zones.done, 1);
  travel(state, 'eden-prime');
  assert.equal(report(state).visited[1].target, 'eden-prime:cache');
  assert.ok(collectSupply(state, 'eden-prime:cache').ok);
  travel(state, 'normandy'); travel(state, 'eden-prime');
  const progress = report(state);
  assert.equal(progress.zones.done, 2);
  assert.equal(progress.supplies.done, 2);
  assert.equal(progress.quests.done, 0);
  assert.equal(progress.visited[1].received, true);
  assert.equal(progress.visited[1].target, null);
});

test('les charges et la reprise chronométrée ne valident jamais un chapitre à elles seules', () => {
  const state = start();
  for (const id of zoneEncounters(state.zone).slice(0, 2)) assert.ok(winEncounter(state, id));
  assert.ok(advanceMission(state, 'eden-prime', 'start').ok);
  assert.equal(report(state).objective.remaining, 300);
  assert.match(renderJournalProgress(state), /5:00/);
  tickMission(state, 300);
  const progress = report(state);
  assert.equal(progress.encounters.done, 2);
  assert.equal(progress.objective.id, 'mission:eden-prime:retry');
  assert.equal(progress.quests.done, 0);
});

test('un dossier commencé puis fermé reste incomplet et ne propose plus le suivi', () => {
  const state = spectre();
  assert.equal(report(state).visited.find(zone => zone.current).target, null);
  assert.ok(advanceOperation(state, 'citadel-consort', 'reception', 'accept').ok);
  state.trackedOperation = 'citadel-consort';
  const ongoing = report(state);
  assert.equal(ongoing.quests.done, 2);
  assert.equal(ongoing.assignments.steps.done, 1);
  assert.ok(ongoing.assignments.tasks[0].tracked);
  clear(state, 'therum'); clear(state, 'feros', 'force'); clear(state, 'noveria', 'release');
  clear(state, 'virmire', 'save-kaidan'); clear(state, 'ilos');
  const stopped = report(state);
  assert.equal(stopped.assignments.tasks[0].status, 'unavailable');
  assert.equal(stopped.assignments.active, 0);
  assert.equal(stopped.assignments.unavailable, 14);
  assert.equal(stopped.assignments.done, 0);
  assert.doesNotMatch(renderJournalProgress(state), /track-operation|Vieille connaissance|Souvenirs de Mindoir|Ancien du service/);
});

test('les contacts proposés dépendent de l’origine et de la fenêtre de retour de Conrad', () => {
  for (const [origin, person] of [['spacer', 'Zabaleta'], ['colonist', 'Girard'], ['earthborn', 'Finch']]) {
    const state = spectre(origin);
    assert.ok(chooseAssignmentReply(state, 'conrad-verner', 'sign-autograph').ok);
    clear(state, 'therum'); travel(state, 'citadel');
    const side = report(state).assignments;
    assert.equal(side.unavailable, 0);
    assert.equal(side.offers.filter(o => /Zabaleta|Girard|Finch/.test(o.label)).length, 1);
    assert.ok(side.offers.some(o => o.label.includes(person)));
    clear(state, 'noveria', 'release'); clear(state, 'feros', 'save');
    const fan = report(state).assignments.tasks.find(task => task.id === 'fan');
    assert.equal(fan.status, 'unavailable');
  }
});

test('les 24 fins de quête sont atteignables dans une seule partie, sans double compte des combats annexes', () => {
  const state = spectre('spacer');
  function reply(contact, choice) { assert.ok(chooseAssignmentReply(state, contact, choice).ok); }
  reply('samesh-bhatia', 'accept-help'); reply('bosker', 'return-body'); reply('samesh-bhatia', 'inform-family');
  reply('conrad-verner', 'sign-autograph');
  clear(state, 'therum'); travel(state, 'citadel');
  reply('conrad-verner', 'take-photo');
  reply('petrovsky-family', 'discuss-concerns'); reply('petrovsky-family', 'respect-refusal');
  assert.ok(chooseResolveOriginReply(state, 'origin-zabaleta', 'verify-first').ok);
  travel(state, 'normandy');
  assert.ok(chooseResolveOriginReply(state, 'origin-hannah-call', 'finish-call').ok);
  travel(state, 'citadel');
  assert.ok(chooseResolveOriginReply(state, 'origin-zabaleta', 'refuse-money').ok);
  travel(state, 'feros');
  assert.ok(winEncounter(state, 'feros:encounter-1'));
  for (const op of OPERATIONS) {
    travel(state, op.zone);
    for (const step of op.steps) {
      const dialogue = getOperationInteraction(state, op.id, step.id);
      assert.ok(dialogue.ok, dialogue.reason);
      const choice = dialogue.choices.find(c => c.id !== 'cancel' && !c.disabled);
      const advanced = advanceOperation(state, op.id, step.id, choice.id);
      assert.ok(advanced.ok, advanced.reason);
      if (advanced.battle) assert.ok(finishOperationBattle(state, op.id, step.id, true).ok);
    }
  }
  clear(state, 'feros', 'save'); travel(state, 'citadel'); reply('conrad-verner', 'discourage-risk');
  clear(state, 'noveria', 'release'); clear(state, 'virmire', 'save-ashley');
  travel(state, 'normandy');
  travel(state, 'ilos');
  for (const id of zoneEncounters('ilos')) assert.ok(winEncounter(state, id));
  assert.ok(commitVigilExchange(state).ok);
  assert.ok(advanceMission(state, 'ilos', 'start').ok);
  assert.ok(advanceMission(state, 'mission:ilos:vigil', 'activate').ok);
  assert.ok(advanceMission(state, 'mission:ilos:conduit', 'enter').ok);
  assert.ok(completeZone(state, 'ilos'));
  const passage = getMissionExit(state);
  assert.equal(passage?.target, 'citadel-finale');
  state.position = { x: passage.x, z: passage.z };
  clear(state, passage.target, 'save-council');
  const view = report(state);
  assert.deepEqual(view.quests, { done: 24, total: 24, percent: 100 });
  assert.equal(view.assignments.steps.done, 46);
  assert.equal(view.zones.done, 9);
  assert.equal(view.encounters.done, 21);
  assert.equal(view.supplies.done, 0);
  assert.equal(new Set([...view.completedMissions, ...view.assignments.completed]).size, 24);
  assert.deepEqual(view.assignments.tasks, []);
  assert.match(renderJournalProgress(state), /Quêtes terminées \(24\)/);
  assert.doesNotMatch(renderJournalProgress(state), /track-operation|track-campaign/);
});

test('les sauvegardes historiques ne fabriquent pas d’étapes et les états étrangers ou invalides sont refusés', () => {
  const state = spectre();
  delete state.story; delete state.missionProgress; delete state.resolveOrigins;
  const legacy = report(state);
  assert.equal(legacy.quests.done, 2);
  assert.equal(legacy.zones.done, 3);
  assert.equal(legacy.assignments.steps.done, 0);
  for (const invalid of [null, {}, { ...state, mediaId: 'ME2' }, { ...state, periodId: 'me3' },
    { ...state, context: { mediaId: 'ME2', periodId: 'me2' } }, { ...state, operations: null },
    { ...state, completed: ['eden-prime', 'eden-prime'] }]) {
    assert.equal(getJournalProgress(invalid), null);
    assert.doesNotMatch(renderJournalProgress(invalid), /data-journal-progress|data-do=/);
  }
});
