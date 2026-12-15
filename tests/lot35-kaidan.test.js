import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, travelCampaign, confirmCampaignBriefing, decodeSave, encodeSave } from '../src/state.js';
import { getConversation, readTopic, chooseReply, STORY_HISTORY_LIMIT } from '../src/story.js';
import { STORY_CONVERSATIONS } from '../src/story-data.js';
import { BANTER_CAMPAIGN_LIMIT } from '../src/continuation-banter.js';
import { EXPLORATION_BANTERS } from '../src/continuation-banter-data.js';
import { dialogueCheckpoint, resolveDialogueNode } from '../src/dialogue-resume.js';
import { nextShipTopic, shipExchanges } from '../src/ship-conversations.js';
import { actorFor, CLASSES, enemiesFor } from '../src/game-data.js';
import { getEquipmentProfile } from '../src/character-data.js';
import { getTalentOptions, trainTalent } from '../src/campaign-talents.js';
import { createBattle, getActions, performAction, ACTIONS } from '../src/combat.js';
import { dialogueFixture } from './helpers/dialogue-resume.js';
import { dispatchFixture, finishForDispatch } from './helpers/ship-dispatch.js';

const read = (state, id) => readTopic(state, 'kaidan', id);
const answer = (state, topic, id) => chooseReply(state, 'kaidan', topic, id);
const next = (state) => nextShipTopic(state, 'kaidan')?.topicId;
const reload = (state) => decodeSave(encodeSave(state));
const powers = ['overload', 'throw', 'lift', 'barrier'];

test('Un long historique conserve les dix échanges d’exploration et les deux nouveaux sujets', () => {
  const state = dispatchFixture({ survivor: 'kaidan', pending: null });
  state.recruited.push('garrus', 'wrex');
  finishForDispatch(state, 'ilos');
  // Synthetic legacy transcript with all topics except the other survivor.
  const absent = new Set(['ashley:virmire-return', 'kaidan:l2-watch', 'kaidan:l2-followup']);
  const topics = Object.entries(STORY_CONVERSATIONS).flatMap(([id, c]) => c.topics.map((t) => id + ':' + t.id));
  const field = EXPLORATION_BANTERS.filter((b) => !b.zone).map((b) => b.id);
  assert.equal(BANTER_CAMPAIGN_LIMIT, 10);
  state.story.heard = [...topics.filter((key) => !absent.has(key)), ...field.slice(0, 10)];
  state.story.choices['garrus:procedure'] = 'procedure';
  const legacy = reload(state);
  assert.ok(read(legacy, 'l2-watch').ok);
  assert.ok(answer(legacy, 'l2-watch', 'relay').ok);
  assert.ok(read(legacy, 'l2-followup').ok);
  assert.deepEqual(legacy.story.heard, [...state.story.heard, 'kaidan:l2-watch', 'kaidan:l2-followup']);
  assert.equal(legacy.story.heard.length, STORY_HISTORY_LIMIT - 1);
  assert.deepEqual(reload(legacy), legacy);
  legacy.story.heard.push(...field.slice(10, 12));
  assert.equal(reload(legacy), null);
});

test('Kaidan conserve son ancien sujet et distingue les retours d’Eden Prime et de la Citadelle', () => {
  const start = newGame();
  assert.equal(next(start), 'implants');
  assert.match(read(start, 'implants').topic.text, /L2.*migraines/);
  assert.equal(next(start), undefined);
  assert.ok(!read(start, 'l2-watch').ok);
  assert.ok(confirmCampaignBriefing(start).ok);
  finishForDispatch(start, 'eden-prime');
  const state = reload(start);
  assert.equal(next(state), 'l2-watch');
  assert.ok(!answer(state, 'l2-watch', 'private').ok);
  assert.ok(read(state, 'l2-watch').ok);
  assert.ok(answer(state, 'l2-watch', 'private').ok);
  assert.ok(!read(state, 'l2-followup').ok);
  assert.equal(next(state), undefined);
  const impossible = structuredClone(state);
  impossible.story.heard.push('kaidan:l2-followup');
  assert.equal(reload(impossible), null);
  finishForDispatch(state, 'citadel');
  assert.equal(next(reload(state)), 'l2-followup');
  assert.ok(travelCampaign(state, 'therum').ok);
  assert.equal(getConversation(state, 'kaidan'), null);
  assert.ok(!read(state, 'l2-followup').ok);
});

for (const watch of ['private', 'relay'])
  for (const followup of ['tech', 'training']) {
    test('Choix L2, reprise et relecture sans double effet · ' + watch + ' / ' + followup, () => {
      const start = dialogueFixture();
      const before = structuredClone(start);
      assert.ok(!read(start, 'l2-watch').ok);
      assert.ok(read(start, 'implants').ok);
      assert.ok(read(start, 'l2-watch').ok);
      assert.ok(!read(start, 'l2-followup').ok);
      start.dialogueResume = dialogueCheckpoint(start, 'kaidan', 'l2-watch', true);
      const pending = reload(start);
      assert.equal(next(pending), 'l2-watch');
      assert.equal(resolveDialogueNode(pending, pending.dialogueResume).answer, undefined);
      delete pending.dialogueResume;
      const choice = answer(pending, 'l2-watch', watch);
      assert.ok(choice.ok);
      assert.match(choice.response, watch === 'private' ? /message/ : /Deux doigts/);
      assert.ok(!answer(pending, 'l2-watch', watch === 'private' ? 'relay' : 'private').ok);
      const follow = read(pending, 'l2-followup');
      assert.match(follow.topic.text, watch === 'private' ? /canal privé/ : /Deux doigts/);
      assert.doesNotMatch(follow.topic.text, watch === 'private' ? /Deux doigts/ : /canal privé/);
      const result = answer(pending, 'l2-followup', followup);
      assert.ok(result.ok);
      assert.match(result.response, followup === 'tech' ? /Surcharge.*Projection.*Lévitation.*Barrière/ : /Gagarine/);
      pending.dialogueResume = dialogueCheckpoint(pending, 'kaidan', 'l2-followup', true, 'answer');
      const restored = reload(pending);
      const node = resolveDialogueNode(restored, restored.dialogueResume);
      assert.equal(node.answer.response, result.response);
      assert.equal(node.topic.text, follow.topic.text);
      assert.equal(next(restored), undefined);
      assert.ok(!answer(restored, 'l2-followup', followup === 'tech' ? 'training' : 'tech').ok);
      assert.ok(read(restored, 'l2-watch').ok);
      assert.ok(read(restored, 'l2-followup').ok);
      assert.ok(answer(restored, 'l2-followup', followup).ok);
      assert.deepEqual(restored, pending);
      assert.deepEqual(restored.story.codex, [...before.story.codex, 'biotic', 'human-l2']);
      delete restored.dialogueResume;
      assert.deepEqual({ ...restored, story: before.story }, before);
    });
  }

test('Les historiques importés exigent des sujets dans l’ordre et une réponse reconnue avant la suite', () => {
  const state = dialogueFixture();
  read(state, 'implants');
  read(state, 'l2-watch');
  answer(state, 'l2-watch', 'private');
  read(state, 'l2-followup');
  assert.deepEqual(reload(state), state);
  for (const alter of [
    (story) => story.heard.reverse(),
    (story) => story.heard.splice(story.heard.indexOf('kaidan:implants'), 1),
    (story) => delete story.choices['kaidan:l2-watch'],
    (story) => (story.choices['kaidan:l2-watch'] = 'constructor'),
    (story) => (story.choices['kaidan:l2-followup'] = 'private'),
  ]) {
    const copy = structuredClone(state);
    alter(copy.story);
    assert.equal(reload(copy), null);
  }
  assert.equal(getConversation({ ...state, context: { mediaId: 'ME2', periodId: 'me2' } }, 'kaidan'), null);
});

for (const survivor of ['ashley', 'kaidan'])
  test('Virmire conserve les échanges antérieurs · ' + survivor, () => {
    const state = dispatchFixture({ survivor: null });
    read(state, 'implants');
    read(state, 'l2-watch');
    assert.ok(answer(state, 'l2-watch', 'relay').ok);
    const history = structuredClone(state.story);
    finishForDispatch(state, 'virmire', 'save-' + survivor);
    const loaded = reload(state);
    assert.deepEqual(loaded.story.heard, history.heard);
    assert.deepEqual(loaded.story.choices, history.choices);
    if (survivor === 'ashley') {
      assert.equal(getConversation(loaded, 'kaidan'), null);
      assert.ok(!shipExchanges(loaded).some((c) => c.id === 'kaidan'));
      assert.ok(!read(loaded, 'l2-followup').ok);
    } else {
      assert.equal(next(loaded), 'virmire-return');
      assert.ok(read(loaded, 'virmire-return').ok);
      assert.match(read(loaded, 'l2-followup').topic.text, /Deux doigts/);
      assert.ok(reload(loaded));
    }
  });

test('Kaidan reste une Sentinelle humaine avec les seuls pouvoirs ME1 retenus, même après entraînement', () => {
  for (const classId of Object.keys(CLASSES)) {
    const profile = getEquipmentProfile('kaidan', classId);
    assert.equal(profile.classId, 'sentinel');
    assert.equal(profile.species, 'human');
    assert.ok(profile.tech && profile.biotic);
    assert.match(profile.description, /L2/);
    assert.deepEqual(actorFor('kaidan', newGame({ classId })).powers, powers);
  }
  const state = dispatchFixture({ survivor: 'kaidan' });
  const talents = getTalentOptions(state, 'kaidan');
  assert.deepEqual(
    talents.map((t) => t.id),
    ['electronics', 'biotic-discipline'],
  );
  for (const talent of talents) assert.ok(trainTalent(state, 'kaidan', talent.id).ok);
  const actor = actorFor('kaidan', reload(state));
  assert.deepEqual(actor.powers, powers);
  for (const actionId of powers) {
    const enemy = enemiesFor('eden-prime', 0, state)[0];
    const battle = createBattle({ party: [{ ...actor, atb: 100 }], enemies: [enemy], tactical: true });
    const common = ['shoot', 'burst', 'cover', 'reposition', 'advance', 'withdraw', 'medigel', 'signature'];
    assert.deepEqual(
      getActions(battle, 'kaidan')
        .map((a) => a.id)
        .filter((id) => !common.includes(id)),
      powers,
    );
    const targetId = ACTIONS[actionId].target === 'self' ? 'kaidan' : enemy.id;
    const result = performAction(battle, { actorId: 'kaidan', actionId, targetId });
    assert.ok(result.ok, result.reason);
    assert.equal(battle.actors[0].cooldowns[actionId], ACTIONS[actionId].cooldown);
  }
});
