// Prepared campaign milestones for the native and public UI tests. All
// progression goes through the game's transactions, including revisits.
import assert from 'node:assert/strict';
import { CHAPTERS } from '../../src/game-data.js';
import { listAdvanceFerosPOIs, transitionAdvanceFeros } from '../../src/advance-feros.js';
import { advanceMission, getMissionExit } from '../../src/mission-progress.js';
import { commitVigilExchange } from '../../src/resolve-endgame.js';
import {
  completeZone, confirmCampaignBriefing, newGame, recruit, travelCampaign, winEncounter, zoneEncounters,
} from '../../src/state.js';

export const point = ({ x, z }) => ({ x, z });

function preparePassage(state) {
  const act = (key, choice) => {
    const id = 'advance:feros:' + key;
    state.position = point(listAdvanceFerosPOIs(state).find(p => p.id === id));
    const result = transitionAdvanceFeros(state, id, choice);
    assert.ok(result.ok, result.reason);
    state.advanceFeros = result.progress;
  };
  assert.ok(winEncounter(state, 'feros:encounter-1'));
  act('defense', 'coordinate');
  act('lizbeth', 'listen');
  assert.ok(winEncounter(state, 'feros:encounter-2'));
  act('investigation', 'research');
  const locked = structuredClone(state);
  for (const index of [1, 3, 4]) act('pressure', 'valve-' + index);
  act('pressure', 'release');
  const gates = listAdvanceFerosPOIs(state).filter(p => p.passageTo);
  assert.equal(gates.length, 2);
  const exogeni = gates.find(p => p.id === 'advance:feros:service-exogeni');
  const skyway = gates.find(p => p.id === 'advance:feros:service-skyway');
  state.position = point(exogeni);
  locked.position = point(exogeni);
  return { locked, open: state, exogeni, skyway };
}

export function campaignLinks() {
  const state = newGame({ name: 'Liaisons', difficulty: 'story', mode: 'wait' });
  state.settings.sound = false;
  state.settings.reducedMotion = true;
  assert.ok(confirmCampaignBriefing(state).ok);
  const outcomes = { feros: 'save', noveria: 'release', virmire: 'save-kaidan' };
  let passage;
  for (const zone of Object.keys(CHAPTERS)) {
    if (zone === 'citadel-finale') break;
    assert.ok(travelCampaign(state, zone).ok, zone);
    if (zone === 'citadel') assert.ok(recruit(state, 'tali'));
    if (zone === 'feros') passage = preparePassage(structuredClone(state));
    for (const id of zoneEncounters(zone)) assert.ok(winEncounter(state, id), id);
    if (zone === 'ilos') {
      assert.ok(commitVigilExchange(state).ok);
      assert.ok(advanceMission(state, zone, 'start').ok);
      assert.ok(advanceMission(state, 'mission:ilos:vigil', 'activate').ok);
      assert.ok(advanceMission(state, 'mission:ilos:conduit', 'enter').ok);
    }
    assert.ok(completeZone(state, zone, outcomes[zone]), zone);
    if (zone !== 'ilos') assert.ok(travelCampaign(state, 'normandy').ok);
  }
  state.position = point(getMissionExit(state));
  const ship = structuredClone(state);
  assert.ok(travelCampaign(ship, 'citadel-finale').ok);
  assert.ok(travelCampaign(ship, 'normandy').ok);
  return { ship, conduit: state, passage };
}
