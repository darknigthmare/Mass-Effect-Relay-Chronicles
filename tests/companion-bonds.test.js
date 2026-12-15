import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changeCompanionBond, getCompanionBond, normalizeCompanionBonds,
  changeCompanionNote, getCompanionNote,
} from '../src/companion-relations.js';
import { readTopic } from '../src/story.js';
import { createCustomizationDraft, commitCustomization } from '../src/customization.js';
import {
  newGame, confirmCampaignBriefing, travelCampaign, winEncounter, completeZone, recruit, zoneEncounters,
  applyResolveVirmireInteraction, decodeSave, encodeSave, saveTo, loadFrom,
} from '../src/state.js';
import { readManualSave, writeManualSave } from '../src/save-slots.js';
import { RESOLVE_VIRMIRE_POIS } from '../src/resolve-virmire.js';

const topics = {
  kaidan: 'implants', ashley: 'famille', garrus: 'procedure',
  wrex: 'genophage', tali: 'pilgrimage', liara: 'archaeology',
};
const view = (state, id) => getCompanionBond(state, id, { editable: true });
const offers = (state, id) => view(state, id)?.actions.map(action => action.id) || [];
const restored = state => {
  const loaded = decodeSave(encodeSave(state));
  assert.deepEqual(loaded, state);
  return loaded;
};

function respond(state, id, action, expected) {
  const before = structuredClone(state);
  const offered = view(state, id).actions.find(choice => choice.id === action);
  assert.ok(offered?.label && offered.prompt, id + ' / ' + action);
  assert.deepEqual(state, before);
  const result = changeCompanionBond(state, id, action);
  assert.ok(result.ok, result.reason);
  assert.equal(result.stage, expected);
  assert.ok(result.response);
  assert.deepEqual(state, { ...before, companionBonds: state.companionBonds });
  const outcome = view(restored(state), id);
  assert.equal(outcome.stage, expected);
  assert.deepEqual(outcome.history.at(-1), { id: action, label: offered.label, response: result.response });
  assert.deepEqual(getCompanionBond(state, id).actions, []);
}

function refuse(state, id, action) {
  const before = structuredClone(state);
  assert.equal(changeCompanionBond(state, id, action).ok, false);
  assert.deepEqual(state, before);
}

function travel(state, zone) {
  const result = travelCampaign(state, zone);
  assert.ok(result.ok, result.reason);
}

function mission(state, zone, choice) {
  travel(state, zone);
  if (zone === 'citadel') for (const id of ['garrus', 'tali', 'wrex']) assert.ok(recruit(state, id));
  for (const encounter of zoneEncounters(zone)) assert.ok(winEncounter(state, encounter));
  assert.ok(completeZone(state, zone, choice));
  if (!state.ending) travel(state, 'normandy');
}

function friendship(state, id) {
  assert.ok(readTopic(state, id, topics[id]).ok);
  respond(state, id, 'befriend', 'friends');
}

function aboard(appearance = 'female') {
  const state = newGame({appearance});
  friendship(state, 'kaidan');
  assert.ok(confirmCampaignBriefing(state).ok);
  mission(state, 'eden-prime');
  friendship(state, 'ashley');
  mission(state, 'citadel');
  for (const id of ['tali', 'garrus', 'wrex']) friendship(state, id);
  mission(state, 'therum');
  friendship(state, 'liara');
  return state;
}

test('une note ancienne ne produit ni échange réciproque, ni consentement, ni récompense', () => {
  const state = newGame({appearance: 'female'});
  for (const id of ['shepard', 'jenkins', 'liara', '__proto__', 'constructor', null, {}]) {
    assert.equal(view(state, id), null);
    refuse(state, id, 'befriend');
  }
  assert.deepEqual(offers(state, 'kaidan'), []);
  refuse(state, 'kaidan', 'befriend');
  assert.ok(readTopic(state, 'kaidan', 'implants').ok);
  for (const note of ['friendship', 'romantic-interest']) assert.ok(changeCompanionNote(state, 'kaidan', note).ok);
  const packet = JSON.parse(encodeSave(state));
  delete packet.state.companionBonds;
  const migrated = decodeSave(packet);
  assert.deepEqual(migrated.companionBonds, { version: 1, events: [] });
  assert.equal(view(migrated, 'kaidan').stage, 'none');
  assert.deepEqual(offers(migrated, 'kaidan'), ['befriend']);
  for (const choice of ['invite', 'accept', 'end', 'friendship', 'romantic-interest', 'constructor']) refuse(migrated, 'kaidan', choice);
  respond(migrated, 'kaidan', 'befriend', 'friends');
  assert.equal(getCompanionNote(migrated, 'kaidan').stage, 'romantic-interest');
  assert.ok(changeCompanionNote(migrated, 'kaidan', 'withdraw').ok);
  assert.ok(changeCompanionNote(migrated, 'kaidan', 'clear').ok);
  assert.equal(view(restored(migrated), 'kaidan').stage, 'friends');
});

test('une conversation répétée ne remplace pas une nouvelle mission et le choix amical reste définitif', () => {
  const state = newGame({appearance: 'female'});
  friendship(state, 'kaidan');
  assert.ok(readTopic(state, 'kaidan', 'implants').ok);
  assert.deepEqual(offers(state, 'kaidan'), []);
  assert.ok(confirmCampaignBriefing(state).ok);
  mission(state, 'eden-prime');
  assert.deepEqual(offers(state, 'kaidan'), ['stay-friends']);
  mission(state, 'citadel');
  refuse(state, 'kaidan', 'invite');
  mission(state, 'feros', 'save');
  assert.deepEqual(offers(state, 'kaidan'), ['invite', 'stay-friends']);
  respond(state, 'kaidan', 'stay-friends', 'platonic');
  refuse(state, 'kaidan', 'invite');
  refuse(state, 'kaidan', 'stay-friends');
});

for (const appearance of ['male', 'female']) {
  test('les six amitiés et les possibilités de rendez-vous respectent le profil ' + appearance, () => {
    const state = aboard(appearance);
    const partner = appearance === 'female' ? 'kaidan' : 'ashley';
    assert.deepEqual(offers(state, 'liara'), []);
    assert.deepEqual(offers(state, partner), ['invite', 'stay-friends']);
    const responses = new Set();
    for (const id of Object.keys(topics)) {
      responses.add(view(state, id).history[0].response);
      if (id === 'liara' || id === partner) continue;
      assert.equal(view(state, id).eligible, false);
      assert.deepEqual(offers(state, id), ['stay-friends']);
      refuse(state, id, 'invite');
      respond(state, id, 'stay-friends', 'platonic');
    }
    assert.equal(responses.size, 6);
    mission(state, 'noveria', 'release');
    respond(state, 'liara', 'invite', 'invited');
    refuse(state, partner, 'invite');
    respond(state, 'liara', 'decline', 'platonic');
    refuse(state, 'liara', 'accept');
    respond(state, partner, 'invite', 'invited');
    assert.deepEqual(offers(state, partner), ['accept', 'decline']);
    respond(state, partner, 'accept', 'partners');
    refuse(state, partner, 'accept');
    respond(state, partner, 'end', 'ended');
    refuse(state, partner, 'end');
    refuse(state, partner, 'invite');
  });
}

test('le profil mémorisé à l’invitation survit à une modification appliquée dans l’atelier', () => {
  const state = aboard();
  respond(state, 'kaidan', 'invite', 'invited');
  const draft = createCustomizationDraft(state);
  draft.appearance = 'male';
  assert.ok(commitCustomization(state, draft).ok);
  const changed = restored(state);
  assert.equal(changed.appearance, 'male');
  assert.equal(changed.companionBonds.events.at(-1).profile, 'female');
  assert.deepEqual(offers(changed, 'kaidan'), ['accept', 'decline']);
  refuse(changed, 'ashley', 'invite');
  respond(changed, 'kaidan', 'accept', 'partners');
  assert.equal(view(changed, 'kaidan').eligible, true);
  refuse(changed, 'ashley', 'invite');
  respond(changed, 'kaidan', 'end', 'ended');
  respond(changed, 'ashley', 'invite', 'invited');
  respond(changed, 'ashley', 'decline', 'platonic');
});

test('une invitation et un couple excluent une deuxième route, la rupture libère le choix', () => {
  const state = aboard();
  mission(state, 'noveria', 'release');
  respond(state, 'kaidan', 'invite', 'invited');
  refuse(state, 'liara', 'invite');
  respond(state, 'kaidan', 'accept', 'partners');
  refuse(state, 'liara', 'invite');
  respond(state, 'kaidan', 'end', 'ended');
  respond(state, 'liara', 'invite', 'invited');
  respond(state, 'liara', 'accept', 'partners');
  const history = view(state, 'liara').history;
  history[0].response = 'modifié';
  assert.notDeepEqual(view(state, 'liara').history, history);
  respond(state, 'liara', 'end', 'ended');
  const packet = JSON.parse(encodeSave(state));
  packet.state.companionBonds.events = packet.state.companionBonds.events.filter(e => !(e.companion === 'kaidan' && e.action === 'end'));
  assert.equal(decodeSave(packet), null);
});

function virmire(state, key, choice) {
  const {x, z} = RESOLVE_VIRMIRE_POIS[key];
  state.position = {x, z};
  const result = applyResolveVirmireInteraction(state, 'resolve:virmire:' + key, choice);
  assert.ok(result.ok, result.reason);
}

for (const survivor of ['kaidan', 'ashley']) {
  test('Virmire conserve l’historique et distingue l’absence du décès quand survit ' + survivor, () => {
    const state = aboard();
    respond(state, 'kaidan', 'invite', 'invited');
    respond(state, 'kaidan', 'accept', 'partners');
    mission(state, 'noveria', 'destroy');
    travel(state, 'virmire');
    assert.equal(view(state, 'kaidan').status, 'field');
    virmire(state, 'briefing', 'send-kaidan');
    assert.equal(view(restored(state), 'kaidan').status, 'away');
    refuse(state, 'kaidan', 'end');
    assert.ok(winEncounter(state, 'virmire:encounter-1'));
    assert.ok(winEncounter(state, 'virmire:encounter-2'));
    for (const [key, choice] of [['rana', 'release'], ['beacon', 'activate'], ['sovereign', 'confront'],
      ['bomb', 'acknowledge'], ['rescue', 'save-' + survivor]]) virmire(state, key, choice);
    assert.ok(winEncounter(state, 'virmire:boss'));
    assert.ok(completeZone(state, 'virmire', 'save-' + survivor));
    travel(state, 'normandy');
    const bond = view(restored(state), 'kaidan');
    assert.equal(bond.history.length, 3);
    if (survivor === 'kaidan') {
      assert.equal(bond.status, 'available');
      assert.deepEqual(offers(state, 'kaidan'), ['end']);
      refuse(state, 'liara', 'invite');
    } else {
      assert.equal(bond.status, 'lost');
      assert.match(bond.label, /deuil/);
      refuse(state, 'kaidan', 'end');
      respond(state, 'liara', 'invite', 'invited');
      respond(state, 'liara', 'accept', 'partners');
      const packet = JSON.parse(encodeSave(state));
      packet.state.companionBonds.events.push({companion: 'kaidan', action: 'end', after: state.completed.length});
      assert.equal(decodeSave(packet), null);
    }
  });
}

test('une invitation laissée sans réponse avant une perte ne se transforme jamais en couple', () => {
  const state = aboard('male');
  respond(state, 'ashley', 'invite', 'invited');
  mission(state, 'feros', 'save');
  mission(state, 'virmire', 'save-kaidan');
  assert.equal(view(state, 'ashley').status, 'lost');
  assert.equal(view(state, 'ashley').stage, 'invited');
  assert.match(view(state, 'ashley').reason, /sans réponse/);
  refuse(state, 'ashley', 'accept');
  respond(state, 'liara', 'invite', 'invited');
  respond(state, 'liara', 'accept', 'partners');
  mission(state, 'noveria', 'release');
  mission(state, 'ilos');
  mission(state, 'citadel-finale', 'save-council');
  assert.equal(view(restored(state), 'liara').status, 'closed');
  refuse(state, 'liara', 'end');
});

test('les sauvegardes manuelle et automatique conservent des réponses distinctes', () => {
  const map = new Map();
  const store = {getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value)};
  const state = aboard();
  respond(state, 'kaidan', 'invite', 'invited');
  assert.ok(writeManualSave(store, '1', state, {name: 'Invitation'}).ok);
  respond(state, 'kaidan', 'decline', 'platonic');
  assert.ok(saveTo(store, state));
  const earlier = readManualSave(store, '1').state;
  assert.equal(view(earlier, 'kaidan').stage, 'invited');
  respond(earlier, 'kaidan', 'accept', 'partners');
  assert.equal(view(loadFrom(store), 'kaidan').stage, 'platonic');
  assert.equal(view(readManualSave(store, '1').state, 'kaidan').stage, 'invited');
});

test('un recrutement tardif exige une nouvelle étape et interdit d’antidater une révélation', () => {
  const state = newGame();
  assert.ok(confirmCampaignBriefing(state).ok);
  mission(state, 'eden-prime');
  mission(state, 'citadel');
  mission(state, 'feros', 'save');
  mission(state, 'noveria', 'release');
  mission(state, 'virmire', 'save-ashley');
  assert.equal(view(state, 'liara'), null);
  mission(state, 'therum');
  friendship(state, 'liara');
  refuse(state, 'liara', 'invite');
  mission(state, 'ilos');
  assert.ok(readTopic(state, 'liara', 'vigil').ok);
  respond(state, 'liara', 'invite', 'invited');
  const packet = JSON.parse(encodeSave(state));
  packet.state.companionBonds.events[0].topic = 'vigil';
  assert.equal(decodeSave(packet), null);
});

test('la campagne seule accepte les liens et les combats suspendent les échanges', () => {
  const state = newGame();
  assert.ok(readTopic(state, 'kaidan', 'implants').ok);
  for (const extra of [{ mediaId: 'ME2' }, { periodId: 'me3' }, { context: null },
    { context: { mediaId: 'ME1', periodId: 'me1', year: 2183 } }, { context: { mediaId: 'ME2', periodId: 'me2' } }]) {
    const foreign = { ...state, ...extra };
    assert.equal(view(foreign, 'kaidan'), null);
    refuse(foreign, 'kaidan', 'befriend');
    assert.equal(decodeSave(encodeSave(foreign)), null);
  }
  for (const extra of [{ inCombat: true }, { battle: {} }]) {
    const busy = { ...state, ...extra };
    assert.equal(view(busy, 'kaidan').status, 'field');
    refuse(busy, 'kaidan', 'befriend');
  }
  const context = { mediaId: 'ME1', periodId: 'me1', galaxy: 'milky-way' };
  assert.deepEqual(offers({ ...state, context }, 'kaidan'), ['befriend']);
});

test('les imports rejettent les consentements inventés, doublons et chronologies impossibles', () => {
  const state = aboard();
  respond(state, 'kaidan', 'invite', 'invited');
  respond(state, 'kaidan', 'accept', 'partners');
  const copy = normalizeCompanionBonds(state.companionBonds, state);
  copy.events[0].topic = 'faux';
  assert.equal(state.companionBonds.events[0].topic, 'implants');
  const invalid = [null, [], false, {}, {version: 2, events: []}, {version: 1, events: [], partner: 'kaidan'}];
  for (const alter of [
    e => { e[0].companion = '__proto__'; }, e => { e[0].companion = 'jenkins'; },
    e => { e[0].topic = 'virmire-return'; }, e => { delete e[0].topic; },
    e => { e[1].topic = 'service'; }, e => { e[0].after = -1; },
    e => { e[0].after = 0.5; }, e => { e.at(-1).after = 4; }, e => { e.at(-1).after = 2; },
    e => { delete e.at(-2).profile; }, e => { e.at(-2).profile = 'male'; },
    e => { e.at(-1).profile = 'female'; }, e => { e.at(-1).action = 'constructor'; },
    e => e.splice(-2, 1), e => e.push(e.at(-1)), e => e.unshift(e[0]),
    e => e.splice(1, e.length, { companion: 'kaidan', action: 'invite', after: 2, profile: 'female' }),
    e => e.splice(-2, 2, { companion: 'liara', action: 'invite', after: 3, profile: 'female' }),
  ]) {
    const data = structuredClone(state.companionBonds);
    alter(data.events);
    invalid.push(data);
  }
  for (const companionBonds of invalid) {
    const forged = { ...state, companionBonds };
    assert.equal(normalizeCompanionBonds(companionBonds, state), null);
    assert.equal(decodeSave(encodeSave(forged)), null);
    assert.equal(view(forged, 'kaidan'), null);
    refuse(forged, 'kaidan', 'end');
  }
});

test('la validation refuse les champs cachés et ne déclenche aucun accesseur', () => {
  const state = newGame();
  friendship(state, 'kaidan');
  let calls = 0;
  const trap = { enumerable: true, get() { calls++; return 'befriend'; } };
  for (const alter of [
    raw => Object.defineProperty(raw, 'events', trap),
    raw => Object.defineProperty(raw.events, 0, trap),
    raw => Object.defineProperty(raw.events[0], 'action', trap),
    raw => Object.defineProperty(raw.events[0], 'extra', { value: 1 }),
    raw => { raw.events[Symbol('x')] = 1; },
    raw => { delete raw.events[0]; },
    raw => Object.setPrototypeOf(raw.events, Object.create(Array.prototype)),
    raw => Object.setPrototypeOf(raw.events[0], { after: 0 }),
  ]) {
    const raw = structuredClone(state.companionBonds);
    alter(raw);
    assert.equal(normalizeCompanionBonds(raw, state), null);
    const forged = { ...state, companionBonds: raw };
    assert.equal(view(forged, 'kaidan'), null);
    assert.equal(decodeSave({ format: 'relay-chronicles', version: 1, state: forged }), null);
  }
  Object.defineProperty(state, 'companionBonds', trap);
  assert.equal(view(state, 'kaidan'), null);
  assert.equal(calls, 0);
});
