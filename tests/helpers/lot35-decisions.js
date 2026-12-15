// Set up valid ME1 checkpoints via campaign transactions. Encounter victories
// are prepared natively, with no ATB claims. Reputation comes from the branch
// completed first (Féros or Novéria), never from a direct score adjustment.
import assert from 'node:assert/strict';
import { WORLD_ZONES } from '../../src/world-data.js';
import {
  applyResolveVirmireInteraction,
  completeZone,
  confirmCampaignBriefing,
  decodeSave,
  encodeSave,
  newGame,
  recruit,
  travelCampaign,
  winEncounter,
  zoneEncounters,
} from '../../src/state.js';
import { changeCompanionBond } from '../../src/companion-relations.js';
import { readTopic } from '../../src/story.js';
import { commitVigilExchange } from '../../src/resolve-endgame.js';
import { listResolveVirmirePOIs } from '../../src/resolve-virmire.js';
import { listResolveNoveriaPOIs, transitionResolveNoveria } from '../../src/resolve-noveria.js';
import { FEROS_COLONIST_TARGETS, listAdvanceFerosPOIs, transitionAdvanceFeros } from '../../src/advance-feros.js';

export const scenarios = [
  {
    volunteer: 'ashley',
    site: 'aa-tower',
    jeong: 'persuade',
    lorik: 'decline-testimony',
    outcome: 'give-evidence',
    order: 'save-council',
    nominee: 'anderson',
  },
  {
    volunteer: 'ashley',
    site: 'bomb-site',
    jeong: 'intimidate',
    lorik: 'decline-testimony',
    outcome: 'expose-gianna',
    order: 'save-council',
    nominee: 'udina',
  },
  {
    volunteer: 'kaidan',
    site: 'bomb-site',
    jeong: 'confront',
    lorik: 'charm',
    outcome: 'report-testimony',
    order: 'focus-sovereign',
    nominee: 'anderson',
  },
  {
    volunteer: 'kaidan',
    site: 'aa-tower',
    jeong: 'confront',
    lorik: 'intimidate',
    outcome: 'report-testimony',
    order: 'focus-sovereign',
    nominee: 'udina',
  },
];
export const other = (id) => (id === 'ashley' ? 'kaidan' : 'ashley');
export const position = ({ x, z }) => ({ x, z });
const resume = (state) => {
  const copy = decodeSave(encodeSave(state));
  assert.ok(copy, state.zone);
  return copy;
};
function travel(state, zone) {
  const result = travelCampaign(state, zone);
  assert.ok(result.ok, zone + ' / ' + result.reason);
}
function chapter(state, zone, choice) {
  travel(state, zone);
  if (zone === 'citadel') assert.ok(recruit(state, 'tali'));
  for (const id of zoneEncounters(zone)) assert.ok(winEncounter(state, id), id);
  assert.ok(completeZone(state, zone, choice), zone);
  travel(state, 'normandy');
}
function missionAction(state, key, choice) {
  const feros = state.zone === 'feros';
  const id = (feros ? 'advance:feros:' : 'resolve:noveria:') + key;
  const points = feros ? listAdvanceFerosPOIs(state) : listResolveNoveriaPOIs(state);
  const poi = points.find((p) => p.id === id);
  assert.ok(poi, id);
  state.position = position(poi);
  const result = (feros ? transitionAdvanceFeros : transitionResolveNoveria)(state, id, choice);
  assert.ok(result.ok, id + ' / ' + choice + ' / ' + result.reason);
  state[feros ? 'advanceFeros' : 'resolveNoveria'] = result.progress;
}
export function resolvePort(state, { lorik, outcome }) {
  missionAction(state, 'lorik', lorik);
  if (outcome === 'report-testimony') missionAction(state, 'parasini', outcome);
  else missionAction(state, 'anoleis', outcome);
  if (outcome === 'expose-gianna') missionAction(state, 'corpse', 'take-pass');
  for (const id of zoneEncounters('noveria')) assert.ok(winEncounter(state, id));
}
function port(state, scenario) {
  travel(state, 'noveria');
  for (const [key, choice] of [
    ['anoleis', 'request'],
    ['lorik', 'accept'],
    ['evidence', 'retrieve'],
    ['parasini', 'investigate'],
  ])
    missionAction(state, key, choice);
  const lorik = listResolveNoveriaPOIs(state).find((p) => p.id === 'resolve:noveria:lorik');
  state.position = position(lorik);
  const before = resume(state);
  resolvePort(state, scenario);
  assert.ok(completeZone(state, 'noveria', scenario.jeong === 'intimidate' ? 'destroy' : 'release'));
  travel(state, 'normandy');
  return before;
}
function colony(state, { jeong, lorik }) {
  travel(state, 'feros');
  assert.ok(winEncounter(state, 'feros:encounter-1'));
  missionAction(state, 'defense', 'coordinate');
  missionAction(state, 'lizbeth', 'listen');
  assert.ok(winEncounter(state, 'feros:encounter-2'));
  missionAction(state, 'investigation', 'research');
  for (const index of [1, 3, 4]) missionAction(state, 'pressure', 'valve-' + index);
  missionAction(state, 'pressure', 'release');
  state.position = position(listAdvanceFerosPOIs(state).find((p) => p.id === 'advance:feros:jeong'));
  const before = resume(state);
  missionAction(state, 'jeong', jeong);
  missionAction(state, 'juliana', 'prepare');
  const force = lorik === 'intimidate';
  for (const [i, target] of FEROS_COLONIST_TARGETS.entries())
    missionAction(state, 'colonist-' + target.id, force || i >= 12 ? 'lethal' : 'gas');
  missionAction(state, 'freighter', 'open');
  assert.ok(winEncounter(state, 'feros:boss'));
  missionAction(state, 'shiala', 'receive');
  missionAction(state, 'shiala', 'spare');
  assert.ok(completeZone(state, 'feros', force ? 'force' : 'save'));
  travel(state, 'normandy');
  return before;
}
export function signal(state, key, choice) {
  const id = 'resolve:virmire:' + key;
  const poi = listResolveVirmirePOIs(state).find((p) => p.id === id);
  assert.ok(poi, id);
  state.position = position(poi);
  const r = applyResolveVirmireInteraction(state, id, choice);
  assert.ok(r.ok, key + ' / ' + r.reason);
  return r;
}
export function decisionFixtures(scenario) {
  const { volunteer } = scenario;
  const state = newGame({
    name: 'Morgan',
    appearance: volunteer === 'ashley' ? 'male' : 'female',
    difficulty: 'story',
  });
  state.settings.sound = false;
  state.settings.reducedMotion = true;
  assert.ok(confirmCampaignBriefing(state).ok);
  chapter(state, 'eden-prime');
  assert.ok(readTopic(state, volunteer, volunteer === 'ashley' ? 'famille' : 'implants').ok);
  assert.ok(changeCompanionBond(state, volunteer, 'befriend').ok);
  chapter(state, 'citadel');
  chapter(state, 'therum');
  for (const action of ['invite', 'accept']) assert.ok(changeCompanionBond(state, volunteer, action).ok, action);
  let jeong, lorik;
  if (scenario.jeong === 'confront') {
    jeong = colony(state, scenario);
    lorik = port(state, scenario);
  } else {
    lorik = port(state, scenario);
    jeong = colony(state, scenario);
  }
  travel(state, 'virmire');
  signal(state, 'briefing', 'send-' + volunteer);
  assert.ok(winEncounter(state, 'virmire:encounter-1'));
  assert.ok(winEncounter(state, 'virmire:encounter-2'));
  for (const [key, choice] of [
    ['rana', 'release'],
    ['beacon', 'activate'],
    ['sovereign', 'confront'],
    ['bomb', 'acknowledge'],
  ])
    signal(state, key, choice);
  return { lorik, jeong, crisis: resume(state) };
}
export function returnAboard(state) {
  const s = structuredClone(state);
  assert.ok(winEncounter(s, 'virmire:boss'));
  assert.ok(completeZone(s, 'virmire', s.resolveVirmire.rescue));
  travel(s, 'normandy');
  return resume(s);
}
export function finalDecision(aboard) {
  const state = structuredClone(aboard);
  travel(state, 'ilos');
  for (const id of zoneEncounters('ilos')) assert.ok(winEncounter(state, id));
  assert.ok(commitVigilExchange(state).ok);
  assert.ok(completeZone(state, 'ilos'));
  travel(state, 'normandy');
  travel(state, 'citadel-finale');
  for (const id of zoneEncounters(state.zone)) assert.ok(winEncounter(state, id));
  state.position = position(WORLD_ZONES[state.zone].pois.find((p) => p.type === 'objective'));
  return resume(state);
}
