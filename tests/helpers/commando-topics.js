import assert from 'node:assert/strict';
import {
  applyResolveCitadel,
  completeZone,
  confirmCampaignBriefing,
  confirmEdenSupport,
  decodeSave,
  encodeSave,
  newGame,
  recordEdenDigClue,
  recruit,
  travelCampaign,
  winEncounter,
} from '../../src/state.js';

export function resume(state) {
  const copy = decodeSave(encodeSave(state));
  assert.ok(copy, 'La sauvegarde de campagne doit être lisible.');
  return copy;
}

export function beforeSupport() {
  const state = newGame({ guidedPrologue: true, name: 'Orion', classId: 'sentinel', origin: 'colonist' });
  state.settings.sound = false;
  assert.ok(confirmCampaignBriefing(state).ok);
  assert.ok(applyResolveCitadel(state, 'nihlus', 'colony').ok);
  assert.ok(travelCampaign(state, 'eden-prime').ok);
  assert.ok(winEncounter(state, 'eden-prime:encounter-1'));
  return resume(state);
}

// Native transactions cross the retained historical chapter boundary.
// Browser tests exercise the actual support, reply and handoff controls.
export function afterBeacon(state = beforeSupport(), tone = 'support') {
  if (!state.recruited.includes('ashley')) assert.ok(confirmEdenSupport(state, tone).ok);
  assert.ok(recordEdenDigClue(state).ok);
  assert.ok(winEncounter(state, 'eden-prime:encounter-2'));
  assert.ok(winEncounter(state, 'eden-prime:boss'));
  assert.ok(completeZone(state, 'eden-prime'));
  assert.ok(travelCampaign(state, 'normandy').ok);
  return resume(state);
}

export function beforeHandoff(state = afterBeacon()) {
  assert.ok(travelCampaign(state, 'citadel').ok);
  assert.ok(recruit(state, 'wrex'));
  assert.ok(recruit(state, 'tali'));
  return resume(state);
}
