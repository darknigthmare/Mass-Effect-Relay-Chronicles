// Reconstruct an importable ME1 save at each encounter, before battle creation.
// Earlier chapters may use the historical completion boundary. The live chapter
// must satisfy every current campaign gate, including the three expeditions.
import assert from 'node:assert/strict';
import { CHAPTERS, ENCOUNTERS } from '../../src/game-data.js';
import { WORLD_ZONES } from '../../src/world-data.js';
import {
  applyResolveVirmireInteraction,
  canStartEncounter,
  completeZone,
  confirmCampaignBriefing,
  decodeSave,
  encodeSave,
  newGame,
  recordExpedition,
  recruit,
  travelCampaign,
  winEncounter,
  zoneEncounters,
} from '../../src/state.js';
import { expeditionAt } from '../../src/expeditions.js';
import { startConvoy, stepConvoy, convoySnapshot } from '../../src/convoy-route.js';
import {
  listResolveNoveriaPOIs,
  transitionResolveNoveria,
  resolveNoveriaEncounterGate,
} from '../../src/resolve-noveria.js';
import { RESOLVE_VIRMIRE_POIS, resolveVirmireEncounterGate } from '../../src/resolve-virmire.js';
import {
  listAdvanceFerosPOIs,
  transitionAdvanceFeros,
  FEROS_COLONIST_TARGETS,
  advanceFerosEncounterGate,
} from '../../src/advance-feros.js';
import {
  MISSION_DEFINITIONS,
  advanceMission,
  tickMission,
  getMissionEncounterGate,
} from '../../src/mission-progress.js';
import { confrontationReady, investigateLaboratory, laboratoryPOIs } from '../../src/mission-confrontations.js';
import { getEncounterDialogue, resolveEncounterDialogue } from '../../src/mission-dialogues.js';
import { campaignLinks, point } from './campaign-links.js';

export const encounterIds = Object.freeze(Object.keys(ENCOUNTERS).flatMap(zoneEncounters));

function arrive(zone) {
  if (zone === 'citadel-finale') {
    const state = campaignLinks().conduit;
    assert.ok(travelCampaign(state, zone).ok);
    return state;
  }
  const state = newGame();
  assert.ok(confirmCampaignBriefing(state).ok);
  const choices = { feros: 'save', noveria: 'release', virmire: 'save-ashley' };
  for (const chapter of Object.keys(CHAPTERS)) {
    assert.ok(travelCampaign(state, chapter).ok, chapter);
    if (chapter === zone) return state;
    if (chapter === 'citadel') assert.ok(recruit(state, 'tali'));
    for (const id of zoneEncounters(chapter)) assert.ok(winEncounter(state, id));
    assert.ok(completeZone(state, chapter, choices[chapter]));
    assert.ok(travelCampaign(state, 'normandy').ok);
  }
  assert.fail(zone);
}

function drive(state) {
  let car = startConvoy(state.zone);
  for (let i = 0; i < 240 && car.status === 'driving'; i++) {
    const next = stepConvoy(car, { throttle: true, assist: true, boost: true }, 0.25);
    if (next.checkpoint !== car.checkpoint) assert.ok(recordExpedition(state, state.zone, convoySnapshot(next)));
    car = next;
  }
  assert.equal(car.status, 'arrived');
}

function virmire(state, key, choice) {
  state.position = point(RESOLVE_VIRMIRE_POIS[key]);
  const result = applyResolveVirmireInteraction(state, 'resolve:virmire:' + key, choice);
  assert.ok(result.ok, result.reason);
}

function colons(state, key, choice) {
  const id = 'advance:feros:' + key;
  state.position = point(listAdvanceFerosPOIs(state).find((p) => p.id === id));
  const result = transitionAdvanceFeros(state, id, choice);
  assert.ok(result.ok, result.reason);
  state.advanceFeros = result.progress;
}

function prepare(state, id, sarenReply) {
  switch (id) {
    case 'eden-prime:boss':
      assert.ok(advanceMission(state, state.zone, 'start').ok);
      for (const step of MISSION_DEFINITIONS[state.zone].steps) {
        state.position = point(step);
        assert.ok(advanceMission(state, 'mission:eden-prime:' + step.id, 'disarm').ok);
        assert.equal(tickMission(state, 6)[0].stepId, step.id);
      }
      break;
    case 'feros:encounter-2':
      colons(state, 'defense', 'coordinate');
      colons(state, 'lizbeth', 'listen');
      break;
    case 'feros:boss':
      colons(state, 'investigation', 'research');
      for (const valve of [1, 3, 4]) colons(state, 'pressure', 'valve-' + valve);
      colons(state, 'pressure', 'release');
      colons(state, 'jeong', 'confront');
      colons(state, 'juliana', 'prepare');
      for (const target of FEROS_COLONIST_TARGETS) colons(state, 'colonist-' + target.id, 'gas');
      colons(state, 'freighter', 'open');
      break;
    case 'noveria:encounter-1':
      for (const [key, choice] of [
        ['anoleis', 'request'],
        ['lorik', 'accept'],
        ['evidence', 'retrieve'],
        ['lorik', 'give-evidence'],
      ]) {
        const gate = 'resolve:noveria:' + key;
        state.position = point(listResolveNoveriaPOIs(state).find((p) => p.id === gate));
        const result = transitionResolveNoveria(state, gate, choice);
        assert.ok(result.ok, result.reason);
        state.resolveNoveria = result.progress;
      }
      drive(state);
      break;
    case 'noveria:encounter-2':
      assert.ok(advanceMission(state, state.zone, 'start').ok);
      for (const step of ['memory', 'power', 'uplink'])
        assert.ok(advanceMission(state, 'mission:noveria:' + step, 'repair').ok);
      break;
    case 'noveria:boss':
      for (const [step, choice] of [
        ['security', 'escort'],
        ['staff', 'records'],
        ['decision', 'sheltered'],
      ]) {
        const [lab] = laboratoryPOIs(state);
        state.position = point(lab);
        const result = investigateLaboratory(state, lab.id, step, choice);
        assert.ok(result.ok, result.reason);
        state.laboratory = result.progress;
      }
      state.missionDialogues = resolveEncounterDialogue(state, id, 'records').progress;
      break;
    case 'virmire:encounter-1':
      virmire(state, 'briefing', 'send-kaidan');
      break;
    case 'virmire:boss':
      for (const [key, choice] of [
        ['rana', 'release'],
        ['beacon', 'activate'],
        ['sovereign', 'confront'],
        ['bomb', 'acknowledge'],
        ['rescue', 'save-ashley'],
      ])
        virmire(state, key, choice);
      break;
    case 'ilos:encounter-1':
      drive(state);
      break;
    case 'citadel-finale:encounter-1': {
      const orders = ['relay', 'spire', 'cover'];
      for (let i = 1; i <= orders.length; i++)
        assert.ok(recordExpedition(state, state.zone, { version: 1, orders: orders.slice(0, i) }));
      break;
    }
    case 'citadel-finale:boss':
      state.missionDialogues = resolveEncounterDialogue(state, id, sarenReply).progress;
      break;
  }
}

export function encounterFixture(id, { sarenReply = 'refused' } = {}) {
  assert.ok(encounterIds.includes(id), id);
  const zone = id.split(':')[0];
  const state = arrive(zone);
  state.mode = 'active';
  state.difficulty = 'normal';
  state.settings.sound = false;
  state.settings.reducedMotion = false;
  for (const poi of zoneEncounters(zone)) {
    prepare(state, poi, sarenReply);
    if (poi === id) break;
    assert.ok(winEncounter(state, poi), poi);
  }
  state.position = point(WORLD_ZONES[zone].pois.find((p) => p.id === id));
  const ready = decodeSave(encodeSave(state));
  assert.ok(ready, id);
  for (const gate of [
    canStartEncounter,
    resolveNoveriaEncounterGate,
    resolveVirmireEncounterGate,
    advanceFerosEncounterGate,
  ]) {
    const result = gate(ready, id);
    assert.ok(result.ok, result.reason);
  }
  assert.equal(getMissionEncounterGate(ready, id), null, id);
  assert.equal(expeditionAt(ready, id), null, id);
  assert.equal(getEncounterDialogue(ready, id), null, id);
  assert.ok(confrontationReady(ready, id), id);
  return ready;
}
