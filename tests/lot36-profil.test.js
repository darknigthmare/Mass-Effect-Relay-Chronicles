import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { ORIGINS, PSYCHOLOGICAL_PROFILES } from '../src/commander.js';
import { dialogueCheckpoint, resolveDialogueNode } from '../src/dialogue-resume.js';
import { nextShipTopic } from '../src/ship-conversations.js';
import { chooseReply, getConversation, readTopic } from '../src/story.js';
import { confirmCampaignBriefing, decodeSave, encodeSave, newGame, travelCampaign } from '../src/state.js';
import { finishForDispatch } from './helpers/ship-dispatch.js';

const profiles = [
  ['sole-survivor', 'Rescapé', 'Akuze', /liste/, /votre nom/, /Joker a déjà/, /au sas/],
  ['war-hero', 'Héros de guerre', 'Elysium', /photo/, /cette femme/, /tous les noms/, /votre ronde/],
  ['ruthless', 'Impitoyable', 'Torfan', /décès/, /votre signature/, /mon avis/, /entendre le commando/],
];
const read = (s, id) => readTopic(s, 'chakwas', id);
const reply = (s, id, answer) => chooseReply(s, 'chakwas', id, answer);
const topic = (s, id) => getConversation(s, 'chakwas')?.topics.find((t) => t.id === id);
const load = (s) => decodeSave(encodeSave(s));
const withoutStory = ({ story, ...rest }) => rest;
const fresh = (psychologicalProfile) => {
  const state = newGame({ psychologicalProfile });
  assert.ok(confirmCampaignBriefing(state).ok);
  return state;
};

test('Les trois libellés concordent avec la page 9 du manuel PC français et restent indépendants des origines', async () => {
  const ref = JSON.parse(await readFile(new URL('../docs/lot36/qa/profil-source.json', import.meta.url)));
  assert.equal(ref.printedPage, 9);
  assert.deepEqual(ref.labels, ['Impitoyable', 'Héros de guerre', 'Rescapé']);
  assert.deepEqual(
    Object.values(PSYCHOLOGICAL_PROFILES)
      .map((p) => p.name)
      .sort(),
    [...ref.labels].sort(),
  );
  for (const [id, label, site] of profiles)
    for (const [origin, entry] of Object.entries(ORIGINS)) {
      const state = newGame({ origin, psychologicalProfile: id });
      assert.equal(PSYCHOLOGICAL_PROFILES[id].name, label);
      const text = read(state, 'commander-history').topic.text;
      assert.ok(text.includes(entry.description) && text.includes(label) && text.includes(site));
      assert.deepEqual(load(state), state);
    }
});

for (const [id, label, site, opening, disclosure, delegated, present] of profiles) {
  test(label + ' · Nihlus, Joker et les limites de la confidence', () => {
    const s = fresh(id);
    const before = structuredClone(s);
    assert.ok(
      getConversation(s, 'nihlus')
        .topics.find((t) => t.id === 'mission')
        .text.includes(site),
    );
    assert.deepEqual(s, before);
    assert.equal(
      getConversation(s, 'joker').topics.some((t) => t.id === 'eden-prime-report'),
      false,
    );
    assert.ok(read(s, 'commander-history').ok);
    assert.ok(read(s, 'profile-memory').ok);
    assert.ok(reply(s, 'profile-memory', 'confide').ok);
    finishForDispatch(s, 'eden-prime');
    assert.equal(getConversation(s, 'nihlus'), null);
    const privacy = structuredClone(s);
    privacy.story.choices['chakwas:profile-memory'] = 'decline';
    const report = readTopic(s, 'joker', 'eden-prime-report');
    assert.ok(report.topic.text.includes(site));
    assert.deepEqual(report, readTopic(privacy, 'joker', 'eden-prime-report'));
    assert.equal(readTopic(load(s), 'joker', 'eden-prime-report').ok, false);
    assert.equal(topic(s, 'profile-command'), undefined);
  });
  for (const confidence of ['confide', 'decline'])
    for (const order of ['delegate', 'attend']) {
      test(`${label} · ${confidence} puis ${order} · reprise et mémoire à bord`, () => {
        const s = fresh(id);
        const before = structuredClone(withoutStory(s));
        assert.ok(read(s, 'commander-history').ok);
        assert.match(read(s, 'profile-memory').topic.text, opening);
        s.dialogueResume = dialogueCheckpoint(s, 'chakwas', 'profile-memory', true);
        const pending = load(s);
        assert.equal(nextShipTopic(pending, 'chakwas').topicId, 'profile-memory');
        const request = resolveDialogueNode(pending, pending.dialogueResume);
        assert.equal(request.answer, undefined);
        assert.equal(request.topic.choices.length, 2);
        delete pending.dialogueResume;
        const response = reply(pending, 'profile-memory', confidence);
        assert.ok(response.ok && response.response.length > 20);
        assert.deepEqual(withoutStory(pending), before);
        assert.ok(!reply(pending, 'profile-memory', confidence === 'confide' ? 'decline' : 'confide').ok);
        for (const zone of ['eden-prime', 'citadel']) finishForDispatch(pending, zone);
        const mission = read(pending, 'profile-command');
        assert.ok(mission.ok && mission.topic.text.includes(site));
        if (confidence === 'confide') assert.match(mission.topic.text, disclosure);
        else {
          assert.match(mission.topic.text, /dossier fermé/);
          assert.doesNotMatch(mission.topic.text, disclosure);
        }
        const effect = reply(pending, 'profile-command', order);
        assert.ok(effect.ok);
        pending.dialogueResume = dialogueCheckpoint(pending, 'chakwas', 'profile-command', true, 'answer');
        const restored = load(pending);
        const node = resolveDialogueNode(restored, restored.dialogueResume);
        assert.equal(node.answer.id, order);
        assert.equal(node.answer.response, effect.response);
        assert.equal(node.topic.text, mission.topic.text);
        delete restored.dialogueResume;
        const replay = structuredClone(restored);
        assert.deepEqual(read(restored, 'profile-command'), mission);
        assert.deepEqual(reply(restored, 'profile-command', order), effect);
        assert.equal(reply(restored, 'profile-command', order === 'delegate' ? 'attend' : 'delegate').ok, false);
        assert.deepEqual(replay, restored);
        assert.equal(topic(restored, 'virmire-loss'), undefined);
        finishForDispatch(restored, 'therum');
        finishForDispatch(restored, 'feros', 'save');
        finishForDispatch(restored, 'virmire', confidence === 'decline' ? 'save-ashley' : 'save-kaidan');
        const text = read(restored, 'virmire-loss').topic.text;
        assert.match(text, confidence === 'decline' ? /le dossier de Kaidan/ : /le dossier d’Ashley/);
        assert.match(text, order === 'delegate' ? delegated : present);
        assert.equal(read(load(restored), 'virmire-loss').topic.text, text);
      });
    }
}

test('Prérequis de progression, données forgées et historique incomplet', () => {
  const s = fresh('sole-survivor');
  assert.equal(read(s, 'profile-memory').ok, false);
  assert.ok(read(s, 'commander-history').ok);
  assert.equal(reply(s, 'profile-memory', 'confide').ok, false);
  assert.ok(read(s, 'profile-memory').ok);
  assert.equal(read(s, 'profile-command').ok, false);
  for (const change of [
    (story) => story.heard.reverse(),
    (story) => story.heard.push('chakwas:profile-command'),
    (story) => (story.choices['chakwas:profile-memory'] = 'delegate'),
    (story) => (story.choices['chakwas:profile-command'] = 'attend'),
  ]) {
    const falseSave = structuredClone(s);
    change(falseSave.story);
    assert.equal(load(falseSave), null);
  }
  finishForDispatch(s, 'eden-prime');
  finishForDispatch(s, 'citadel');
  assert.ok(!read(s, 'profile-command').topic.text.includes('dossier fermé'));
  assert.equal(nextShipTopic(load(s), 'chakwas').topicId, 'profile-memory');
  const late = structuredClone(s);
  late.story.heard.reverse();
  assert.equal(load(late), null);
  assert.ok(travelCampaign(s, 'therum').ok);
  assert.equal(read(s, 'profile-command').ok, false);
  const old = structuredClone(s);
  delete old.psychologicalProfile;
  delete old.story;
  assert.equal(load(old).psychologicalProfile, 'sole-survivor');
  assert.deepEqual(load(old).story.choices, {});
});

test('Les répliques sont locales à la partie et ne modifient pas les autres conversations', () => {
  const s = fresh('war-hero');
  read(s, 'commander-history');
  const previous = structuredClone(s);
  const local = topic(s, 'profile-memory');
  local.choices[0].label = 'altéré';
  local.choices[1].response = 'altéré';
  assert.deepEqual(s, previous);
  assert.doesNotMatch(JSON.stringify(topic(s, 'profile-memory')), /altéré/);
  const foreign = { ...s, context: { mediaId: 'ME2', periodId: 'me2' } };
  assert.equal(read(foreign, 'profile-memory').ok, false);
  assert.deepEqual(s, previous);
});
