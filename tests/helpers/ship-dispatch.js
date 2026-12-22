// Use the public historic chapter transactions for compact, replayable
// starting points. Choices under test are never supplied in the fixture.
import assert from 'node:assert/strict';
import { newGame, travelCampaign, completeZone, zoneEncounters, winEncounter, recruit } from '../../src/state.js';

export function finishForDispatch(state, zone, choice) {
  assert.ok(travelCampaign(state, zone).ok, zone);
  if (zone === 'citadel') assert.ok(recruit(state, 'tali'));
  for (const id of zoneEncounters(zone)) assert.ok(winEncounter(state, id), id);
  assert.ok(completeZone(state, zone, choice), zone);
  assert.ok(travelCampaign(state, 'normandy').ok);
}

export function dispatchFixture({
  survivor = 'ashley',
  pending = 'noveria',
  feros = 'save',
  noveria = 'release',
} = {}) {
  const state = newGame({ name: 'Passerelle', difficulty: 'story' });
  state.flags.briefed = true;
  state.settings.sound = false;
  state.settings.reducedMotion = true;
  for (const [zone, choice] of [['eden-prime'], ['citadel'], ['therum'], ['feros', feros], ['noveria', noveria]]) {
    if (zone !== pending) finishForDispatch(state, zone, choice);
  }
  if (survivor) finishForDispatch(state, 'virmire', 'save-' + survivor);
  return state;
}
