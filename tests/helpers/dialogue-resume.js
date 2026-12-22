import assert from 'node:assert/strict';
import {
  newGame,
  winEncounter,
  zoneEncounters,
  completeZone,
  travelCampaign,
  recruit,
  confirmCampaignBriefing,
  decodeSave,
  encodeSave,
} from '../../src/state.js';

export function dialogueFixture() {
  const s = newGame({ difficulty: 'story' });
  s.settings.sound = false;
  s.settings.reducedMotion = true;
  assert.ok(confirmCampaignBriefing(s).ok);
  assert.ok(travelCampaign(s, 'eden-prime').ok);
  for (const id of zoneEncounters(s.zone)) assert.ok(winEncounter(s, id));
  assert.ok(completeZone(s, s.zone));
  assert.ok(travelCampaign(s, 'normandy').ok);
  assert.ok(travelCampaign(s, 'citadel').ok);
  for (const id of ['garrus', 'tali']) assert.ok(recruit(s, id));
  assert.ok(completeZone(s, s.zone));
  assert.ok(travelCampaign(s, 'normandy').ok);
  assert.deepEqual(decodeSave(encodeSave(s)), s);
  return s;
}
