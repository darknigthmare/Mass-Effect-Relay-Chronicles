// Crossing chapter boundaries uses the native campaign transactions. Only
// the starting point at the STG camp is placed by the fixture.
import assert from 'node:assert/strict';
import {
  applyResolveVirmireInteraction,
  completeZone,
  confirmCampaignBriefing,
  decodeSave,
  encodeSave,
  newGame,
  recruit,
  setSquad,
  travelCampaign,
  winEncounter,
  zoneEncounters,
} from '../../src/state.js';
import { changeCompanionBond } from '../../src/companion-relations.js';
import { readTopic } from '../../src/story.js';
import { commitVigilExchange } from '../../src/resolve-endgame.js';
import { listResolveVirmirePOIs } from '../../src/resolve-virmire.js';
import { STG_BRIEFING } from '../../src/virmire-camp.js';
import { createWrexMission } from '../../src/wrex-mission.js';
import { createPersuasion, trainPersuasion } from '../../src/saren-persuasion.js';

export function restored(state) {
  const copy = decodeSave(encodeSave(state));
  assert.ok(copy, 'Sauvegarde refusée');
  return copy;
}

function chapter(state, zone, choice, join = []) {
  assert.ok(travelCampaign(state, zone).ok, zone);
  for (const id of join) assert.ok(recruit(state, id), id);
  for (const id of zoneEncounters(zone)) assert.ok(winEncounter(state, id), id);
  if (zone === 'ilos') assert.ok(commitVigilExchange(state).ok);
  assert.ok(completeZone(state, zone, choice), zone);
  if (!state.ending) assert.ok(travelCampaign(state, 'normandy').ok);
}

export function wrexAboard({ short = false, withoutGarrus = false, skill, rank = 0, direct = true } = {}) {
  const state = newGame({ name: 'Alix', origin: 'colonist' });
  state.wrexMission = createWrexMission();
  state.persuasion = createPersuasion();
  state.settings.sound = false;
  state.settings.reducedMotion = true;
  assert.ok(confirmCampaignBriefing(state).ok);
  chapter(state, 'eden-prime');
  chapter(state, 'citadel', null, short || withoutGarrus ? ['tali', 'wrex'] : ['garrus', 'tali', 'wrex']);
  assert.ok(readTopic(state, 'wrex', 'genophage').ok);
  assert.ok(changeCompanionBond(state, 'wrex', 'befriend').ok);
  chapter(state, 'feros', 'save');
  chapter(state, 'noveria', 'release');
  if (!short) chapter(state, 'therum');
  if (skill)
    for (let i = 0; i < rank; i++)
      assert.ok(trainPersuasion(state, skill), skill + ' ' + i + ' / ' + rank + ' · ' + state.xp);
  assert.ok(setSquad(state, direct ? ['wrex', 'kaidan'] : ['tali', 'kaidan']));
  return restored(state);
}

export function checkIn(state, key, action) {
  const id = 'resolve:virmire:' + key;
  const point = listResolveVirmirePOIs(state).find((p) => p.id === id);
  assert.ok(point, id);
  state.position = { x: point.x, z: point.z };
  const result = applyResolveVirmireInteraction(state, id, action);
  assert.ok(result.ok, key + ' · ' + result.reason);
}

export function beach(state = wrexAboard(), before = false) {
  const campaign = restored(state);
  assert.ok(travelCampaign(campaign, 'virmire').ok);
  if (before) {
    const { x, z } = listResolveVirmirePOIs(campaign).find((p) => p.id === STG_BRIEFING);
    campaign.position = { x, z };
  } else checkIn(campaign, 'briefing', 'send-ashley');
  return restored(campaign);
}

export function afterVirmire(state) {
  const s = restored(state);
  for (const id of ['virmire:encounter-1', 'virmire:encounter-2']) assert.ok(winEncounter(s, id));
  for (const [key, choice] of [
    ['rana', 'release'],
    ['beacon', 'activate'],
    ['sovereign', 'confront'],
    ['bomb', 'acknowledge'],
    ['bomb-site', 'save-kaidan'],
  ])
    checkIn(s, key, choice);
  assert.ok(winEncounter(s, 'virmire:boss'));
  assert.ok(completeZone(s, 'virmire', 'save-kaidan'));
  assert.ok(travelCampaign(s, 'normandy').ok);
  if (!s.completed.includes('therum')) chapter(s, 'therum');
  return restored(s);
}
export function finish(state) {
  const s = afterVirmire(state);
  chapter(s, 'ilos');
  chapter(s, 'citadel-finale', 'save-council');
  return restored(s);
}
