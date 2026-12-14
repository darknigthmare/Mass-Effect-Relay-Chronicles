import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newGame,
  confirmCampaignBriefing,
  travelCampaign,
  zoneEncounters,
  winEncounter,
  completeZone,
  recruit,
  encodeSave,
  decodeSave,
} from '../src/state.js';
import { readTopic, chooseReply } from '../src/story.js';
import { shipExchanges, nextShipTopic, renderShipExchanges } from '../src/ship-conversations.js';

const contacts = (state) => shipExchanges(state).map((item) => item.id);
test('les sujets inédits ne dévoilent ni conditions futures ni équipiers absents', () => {
  const state = newGame(),
    before = structuredClone(state);
  assert.equal(nextShipTopic(state, 'kaidan').topicId, 'implants');
  assert.equal(nextShipTopic(state, 'garrus'), null);
  assert.equal(nextShipTopic(state, '__proto__'), null);
  const directory = renderShipExchanges(state, String);
  assert.doesNotMatch(directory, /Virmire|Garrus|Liara/);
  assert.deepEqual(state, before);
  assert.equal(readTopic(state, 'kaidan', 'implants').ok, true);
  assert.equal(nextShipTopic(state, 'kaidan'), null);
  assert.ok(contacts(state).includes('kaidan'));
  assert.ok(!contacts({ ...state, lost: ['kaidan'] }).includes('kaidan'));
  assert.deepEqual(contacts({ ...state, context: { mediaId: 'ME2', periodId: 'me2' } }), []);
  assert.deepEqual(contacts({ ...state, ending: { id: 'end' } }), []);
  assert.deepEqual(contacts({ ...state, zone: 'citadel' }), []);
});
test('le conseil interrompu est prioritaire après rechargement et la réponse déverrouille la relance une seule fois', () => {
  const state = newGame();
  assert.ok(confirmCampaignBriefing(state).ok);
  assert.ok(travelCampaign(state, 'eden-prime').ok);
  for (const id of zoneEncounters(state.zone)) assert.ok(winEncounter(state, id));
  assert.ok(completeZone(state, state.zone));
  assert.ok(travelCampaign(state, 'normandy').ok);
  assert.ok(!contacts(state).includes('jenkins'));
  assert.ok(travelCampaign(state, 'citadel').ok);
  for (const id of ['garrus', 'tali']) assert.ok(recruit(state, id));
  assert.ok(completeZone(state, state.zone));
  assert.ok(travelCampaign(state, 'normandy').ok);
  assert.equal(nextShipTopic(state, 'garrus').topicId, 'procedure');
  assert.ok(readTopic(state, 'garrus', 'procedure').ok);
  const loaded = decodeSave(encodeSave(state));
  assert.equal(shipExchanges(loaded)[0].pending[0].topicId, 'procedure');
  assert.match(renderShipExchanges(loaded, String), /Reprendre la réponse/);
  assert.ok(chooseReply(loaded, 'garrus', 'procedure', 'results').ok);
  assert.equal(nextShipTopic(loaded, 'garrus').topicId, 'followup');
  assert.ok(!chooseReply(loaded, 'garrus', 'procedure', 'procedure').ok);
  assert.ok(readTopic(loaded, 'garrus', 'followup').ok);
  assert.equal(nextShipTopic(decodeSave(encodeSave(loaded)), 'garrus'), null);
  assert.deepEqual({ ...loaded, story: state.story }, state);
});
