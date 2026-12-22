// Reach Virmire and the Citadel via campaign transactions. Native fixture
// victories prepare the trips between the two tested encounters only.
import assert from 'node:assert/strict';
import { decisionFixtures, scenarios, signal, position } from './lot35-decisions.js';
import { completeZone, decodeSave, encodeSave, travelCampaign, winEncounter, zoneEncounters } from '../../src/state.js';
import { WORLD_ZONES } from '../../src/world-data.js';
import { commitVigilExchange } from '../../src/resolve-endgame.js';
import { createPersuasion } from '../../src/saren-persuasion.js';

export const first = 'virmire:boss',
  last = 'citadel-finale:boss';
export const restore = (s) => decodeSave(encodeSave(s));

function place(s, id) {
  s.position = position(WORLD_ZONES[s.zone].pois.find((p) => p.id === id));
  const copy = restore(s);
  assert.ok(copy, id);
  return copy;
}

export function approach() {
  const { crisis } = decisionFixtures(scenarios[0]);
  signal(crisis, 'aa-tower', 'save-ashley');
  crisis.persuasion = createPersuasion();
  return place(crisis, first);
}

export function finale(input) {
  const s = structuredClone(input);
  if (!s.cleared.includes(first)) assert.ok(winEncounter(s, first));
  assert.ok(completeZone(s, 'virmire', s.resolveVirmire.rescue));
  assert.ok(travelCampaign(s, 'normandy').ok);
  assert.ok(travelCampaign(s, 'ilos').ok);
  for (const id of zoneEncounters('ilos')) assert.ok(winEncounter(s, id));
  assert.ok(commitVigilExchange(s).ok);
  assert.ok(completeZone(s, 'ilos'));
  assert.ok(travelCampaign(s, 'normandy').ok);
  assert.ok(travelCampaign(s, 'citadel-finale').ok);
  for (const id of zoneEncounters('citadel-finale').slice(0, 2)) assert.ok(winEncounter(s, id));
  return place(s, last);
}
