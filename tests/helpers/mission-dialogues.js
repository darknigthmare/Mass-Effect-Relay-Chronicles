// Prepare campaign milestones with the same native transactions as the
// existing field fixtures. No battle state or dialogue outcome is imported.
import assert from 'node:assert/strict';
import {
  newGame,
  completeZone,
  zoneEncounters,
  winEncounter,
  confirmCampaignBriefing,
  travelCampaign,
  recruit,
  applyResolveVirmireInteraction,
  decodeSave,
  encodeSave,
} from '../../src/state.js';
import { readTopic } from '../../src/story.js';
import { campaignLinks, point } from './campaign-links.js';
import { listResolveVirmirePOIs } from '../../src/resolve-virmire.js';
import { listAdvanceFerosPOIs, transitionAdvanceFeros, FEROS_COLONIST_TARGETS } from '../../src/advance-feros.js';
import { advanceMission } from '../../src/mission-progress.js';
import { WORLD_ZONES } from '../../src/world-data.js';

export const WREX = 'virmire:encounter-1',
  BENEZIA = 'noveria:boss',
  SAREN = 'citadel-finale:boss';

function place(state, id) {
  state.position = point(WORLD_ZONES[state.zone].pois.find((p) => p.id === id));
  const checked = decodeSave(encodeSave(state));
  assert.ok(checked, id);
  return checked;
}

function afterTherum() {
  const state = newGame({ name: 'Rapports', difficulty: 'story', mode: 'wait' });
  state.settings.sound = false;
  state.settings.reducedMotion = true;
  assert.ok(confirmCampaignBriefing(state).ok);
  for (const zone of ['eden-prime', 'citadel', 'therum']) {
    assert.ok(travelCampaign(state, zone).ok);
    if (zone === 'citadel') {
      assert.ok(recruit(state, 'wrex'));
      assert.ok(recruit(state, 'tali'));
    }
    for (const id of zoneEncounters(zone)) assert.ok(winEncounter(state, id));
    assert.ok(completeZone(state, zone));
    assert.ok(travelCampaign(state, 'normandy').ok);
  }
  return state;
}

export function wrexFixture(heard = false) {
  const state = afterTherum();
  if (heard) assert.ok(readTopic(state, 'wrex', 'genophage').ok);
  assert.ok(travelCampaign(state, 'feros').ok);
  for (const id of zoneEncounters('feros')) assert.ok(winEncounter(state, id));
  assert.ok(completeZone(state, 'feros', 'save'));
  assert.ok(travelCampaign(state, 'normandy').ok);
  assert.ok(travelCampaign(state, 'virmire').ok);
  const id = 'resolve:virmire:briefing';
  state.position = point(listResolveVirmirePOIs(state).find((p) => p.id === id));
  assert.ok(applyResolveVirmireInteraction(state, id, 'send-kaidan').ok);
  return place(state, WREX);
}
export function beneziaFixture() {
  const state = afterTherum();
  assert.ok(travelCampaign(state, 'noveria').ok);
  assert.ok(winEncounter(state, 'noveria:encounter-1'));
  assert.ok(advanceMission(state, 'noveria', 'start').ok);
  for (const step of ['memory', 'power', 'uplink'])
    assert.ok(advanceMission(state, 'mission:noveria:' + step, 'repair').ok);
  assert.ok(winEncounter(state, 'noveria:encounter-2'));
  return place(state, BENEZIA);
}
export function sarenFixture() {
  const state = campaignLinks().conduit;
  assert.ok(travelCampaign(state, 'citadel-finale').ok);
  for (const id of zoneEncounters('citadel-finale').slice(0, 2)) assert.ok(winEncounter(state, id));
  return place(state, SAREN);
}

export const contact = (id) => 'advance:feros:neighbor-' + id;
export function survivorFixture(methods = { macha: 'gas', arcelia: 'melee', davin: 'lethal' }) {
  const state = campaignLinks().passage.open;
  const act = (key, id) => {
    const mark = listAdvanceFerosPOIs(state).find((p) => p.id === 'advance:feros:' + key);
    state.position = point(mark);
    const next = transitionAdvanceFeros(state, mark.id, id);
    assert.ok(next.ok, next.reason);
    state.advanceFeros = next.progress;
  };
  act('jeong', 'confront');
  act('juliana', 'prepare');
  for (const person of FEROS_COLONIST_TARGETS) act('colonist-' + person.id, methods[person.id] || 'gas');
  act('freighter', 'open');
  assert.ok(winEncounter(state, 'feros:boss'));
  act('shiala', 'receive');
  act('shiala', 'spare');
  assert.ok(completeZone(state, 'feros', 'save'));
  const survivor = FEROS_COLONIST_TARGETS.find((person) => person.id === 'macha');
  state.position = point(survivor);
  const checked = decodeSave(encodeSave(state));
  assert.ok(checked);
  return checked;
}
