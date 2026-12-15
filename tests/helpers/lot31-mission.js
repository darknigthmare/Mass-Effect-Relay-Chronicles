import assert from 'node:assert/strict';
import {
  newGame,
  completeZone,
  canStartEncounter,
  winEncounter,
  zoneEncounters,
  confirmCampaignBriefing,
  travelCampaign,
  recruit,
  encodeSave,
  decodeSave,
} from '../../src/state.js';
import { listResolveNoveriaPOIs, transitionResolveNoveria } from '../../src/resolve-noveria.js';
import { advanceMission } from '../../src/mission-progress.js';
import { laboratoryPOIs, investigateLaboratory } from '../../src/mission-confrontations.js';
import { point } from './campaign-links.js';
export { BENEZIA, SAREN, sarenFixture } from './mission-dialogues.js';

export const LAB = 'mission-lab:security';
export const reload = (state) => decodeSave(encodeSave(state));

export function laboratoryFixture() {
  const state = newGame({ name: 'Liaison', difficulty: 'story', mode: 'wait' });
  state.settings.sound = false;
  state.settings.reducedMotion = true;
  assert.ok(confirmCampaignBriefing(state).ok);
  for (const zone of ['eden-prime', 'citadel', 'therum']) {
    assert.ok(travelCampaign(state, zone).ok);
    if (zone === 'citadel') assert.ok(recruit(state, 'tali'));
    for (const id of zoneEncounters(zone)) assert.ok(winEncounter(state, id));
    assert.ok(completeZone(state, zone));
    assert.ok(travelCampaign(state, 'normandy').ok);
  }
  assert.ok(travelCampaign(state, 'noveria').ok);
  for (const [key, choice] of [
    ['anoleis', 'request'],
    ['lorik', 'accept'],
    ['evidence', 'retrieve'],
    ['lorik', 'give-evidence'],
  ]) {
    const id = 'resolve:noveria:' + key;
    state.position = point(listResolveNoveriaPOIs(state).find((p) => p.id === id));
    const result = transitionResolveNoveria(state, id, choice);
    assert.ok(result.ok, result.reason);
    state.resolveNoveria = result.progress;
  }
  assert.ok(winEncounter(state, 'noveria:encounter-1'));
  assert.ok(advanceMission(state, 'noveria', 'start').ok);
  for (const step of ['memory', 'power', 'uplink'])
    assert.ok(advanceMission(state, 'mission:noveria:' + step, 'repair').ok);
  assert.deepEqual(laboratoryPOIs(state), []);
  assert.ok(winEncounter(state, 'noveria:encounter-2'));
  assert.equal(canStartEncounter(state, 'noveria:boss').ok, false);
  state.position = point(laboratoryPOIs(state).find((p) => p.id === LAB));
  const loaded = reload(state);
  assert.ok(loaded);
  return loaded;
}

export function advanceLab(state, step, choice) {
  const before = structuredClone(state);
  const next = investigateLaboratory(state, LAB, step, choice);
  assert.ok(next.ok, next.reason);
  assert.deepEqual(state, before);
  const restored = reload({ ...state, laboratory: next.progress });
  assert.ok(restored);
  return restored;
}
