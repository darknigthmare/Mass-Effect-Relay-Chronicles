import assert from 'node:assert/strict';
import { beforeSupport, resume } from './commando-topics.js';
import {
  confirmEdenSupport,
  recordEdenDigClue,
  winEncounter,
  travelCampaign,
  completeZone,
  recruit,
  setSquad,
  zoneEncounters,
} from '../../src/state.js';
import { edenFieldPOIs } from '../../src/eden-prologue.js';
import { edenQuayPOIs } from '../../src/eden-quay.js';
import { RESOLVE_VIRMIRE_POIS } from '../../src/resolve-virmire.js';
import { MISSION_DEFINITIONS, advanceMission, tickMission } from '../../src/mission-progress.js';
import { readTopic, chooseReply } from '../../src/story.js';

function place(state, point) {
  const { x, z } = point;
  state.position = { x, z };
  return resume(state);
}

export function rescue() {
  const state = beforeSupport();
  state.settings.reducedMotion = true;
  return place(state, edenFieldPOIs(state)[0]);
}

export function quay(state = rescue(), tone = 'comfort') {
  if (!state.recruited.includes('ashley')) assert.ok(confirmEdenSupport(state, tone).ok);
  assert.ok(recordEdenDigClue(state).ok);
  assert.ok(winEncounter(state, 'eden-prime:encounter-2'));
  return place(state, edenQuayPOIs(state)[0]);
}

export function afterQuay(state) {
  assert.ok(advanceMission(state, 'eden-prime', 'start').ok);
  for (const { x, z, id } of MISSION_DEFINITIONS['eden-prime'].steps) {
    state.position = { x, z };
    assert.ok(advanceMission(state, 'mission:eden-prime:' + id, 'disarm').ok);
    for (let second = 0; second < 6; second++) tickMission(state, 1, { position: state.position });
  }
  assert.ok(winEncounter(state, 'eden-prime:boss'));
  assert.ok(completeZone(state, 'eden-prime'));
  assert.ok(travelCampaign(state, 'normandy').ok);
  return resume(state);
}

export function camp({ state = quay(), formation = 'radio', trust = false } = {}) {
  state = afterQuay(state);
  for (const zone of ['citadel', 'therum', 'feros']) {
    assert.ok(travelCampaign(state, zone).ok);
    if (zone === 'citadel') {
      assert.ok(recruit(state, 'tali'));
      if (formation !== 'absent') assert.ok(recruit(state, 'wrex'));
    }
    for (const id of zoneEncounters(zone)) assert.ok(winEncounter(state, id));
    assert.ok(completeZone(state, zone, zone === 'feros' ? 'save' : null));
    assert.ok(travelCampaign(state, 'normandy').ok);
  }
  if (trust) {
    assert.ok(readTopic(state, 'wrex', 'genophage').ok);
    assert.ok(chooseReply(state, 'wrex', 'genophage', 'hope').ok);
  }
  assert.ok(setSquad(state, formation === 'direct' ? ['ashley', 'wrex'] : ['ashley', 'kaidan']));
  assert.ok(travelCampaign(state, 'virmire').ok);
  return place(state, RESOLVE_VIRMIRE_POIS.briefing);
}
