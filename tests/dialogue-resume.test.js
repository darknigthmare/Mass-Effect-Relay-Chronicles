import test from 'node:test';
import assert from 'node:assert/strict';
import { dialogueFixture } from './helpers/dialogue-resume.js';
import { dialogueCheckpoint, resolveDialogueNode, renderDialogueBreak } from '../src/dialogue-resume.js';
import { readTopic, chooseReply, getConversation } from '../src/story.js';
import { newGame, decodeSave, encodeSave, saveTo, loadFrom, SAVE_KEY } from '../src/state.js';
import { readManualSave, writeManualSave } from '../src/save-slots.js';

function memory() {
  const map = new Map();
  return { setItem: (key, value) => map.set(key, value), getItem: (key) => map.get(key) ?? null };
}
function beforeChoice() {
  const state = dialogueFixture();
  assert.ok(readTopic(state, 'garrus', 'procedure').ok);
  state.dialogueResume = dialogueCheckpoint(state, 'garrus', 'procedure', true);
  assert.ok(state.dialogueResume);
  return state;
}

test('DIA-reponse-au-joueur-inactif · retour au nœud exact sans lecture, récompense ou décision implicite', () => {
  const state = beforeChoice();
  const expected = structuredClone(state);
  for (let n = 0; n < 4; n++) {
    const loaded = decodeSave(encodeSave(state));
    assert.deepEqual(loaded, expected);
    const node = resolveDialogueNode(loaded, loaded.dialogueResume);
    assert.equal(node.topic.id, 'procedure');
    assert.equal(node.conversation.id, 'garrus');
    assert.equal(node.answer, undefined);
    assert.equal(node.topic.choices.length, 2);
    assert.match(renderDialogueBreak(loaded, String), /attend votre réponse/);
    assert.deepEqual(loaded, expected);
  }
});
test('un emplacement avant le choix et une sauvegarde après le choix restent indépendants pour les deux branches', () => {
  for (const reply of ['procedure', 'results']) {
    const s = beforeChoice(),
      storage = memory();
    assert.ok(writeManualSave(storage, '1', s).ok);
    delete s.dialogueResume;
    const result = chooseReply(s, 'garrus', 'procedure', reply);
    assert.ok(result.ok);
    s.dialogueResume = dialogueCheckpoint(s, 'garrus', 'procedure', true, 'answer');
    assert.ok(s.dialogueResume);
    assert.ok(saveTo(storage, s));
    const automatic = loadFrom(storage),
      manual = readManualSave(storage, '1').state;
    assert.deepEqual(automatic, s);
    assert.equal(resolveDialogueNode(automatic, automatic.dialogueResume).answer.response, result.response);
    assert.equal(resolveDialogueNode(manual, manual.dialogueResume).answer, undefined);
    assert.ok(!getConversation(manual, 'garrus').topics.some((t) => t.id === 'followup'));
    assert.ok(getConversation(automatic, 'garrus').topics.some((t) => t.id === 'followup'));
    assert.ok(!chooseReply(automatic, 'garrus', 'procedure', reply === 'procedure' ? 'results' : 'procedure').ok);
    const bytes = storage.getItem(SAVE_KEY);
    s.dialogueResume.reply = 'unknown';
    assert.equal(saveTo(storage, s), false);
    assert.equal(storage.getItem(SAVE_KEY), bytes);
  }
});
test('un interlocuteur absent, un nœud périmé ou un champ étranger n’autorisent aucune reprise', () => {
  const state = beforeChoice();
  for (const patch of [
    { contact: 'joker' },
    { topic: 'followup' },
    { topic: 'toString' },
    { zone: 'citadel' },
    { contact: '__proto__' },
    { version: 0 },
    { view: 'answer' },
    { view: 'battle' },
    { fromCrew: 1 },
    { reply: 'results' },
    { run: 'x' },
    { text: 'faux' },
  ]) {
    assert.equal(
      decodeSave(encodeSave({ ...state, dialogueResume: { ...state.dialogueResume, ...patch } })),
      null,
      JSON.stringify(patch),
    );
  }
  for (const mark of [false, null, 'proposal', {}, [], state.story])
    assert.equal(decodeSave(encodeSave({ ...state, dialogueResume: mark })), null);
  const mark = { ...state.dialogueResume };
  Object.defineProperty(mark, 'view', {
    get() {
      throw Error('aucun accès utilisateur');
    },
  });
  assert.equal(resolveDialogueNode(state, mark), null);
  assert.equal(resolveDialogueNode(newGame(), state.dialogueResume), null);
  assert.equal(resolveDialogueNode({ ...state, lost: ['garrus'] }, state.dialogueResume), null);
  assert.equal(resolveDialogueNode({ ...state, ending: true }, state.dialogueResume), null);
});
test('les archives sans pointeur et les rapports à usage unique ne rouvrent aucune conversation', () => {
  const state = dialogueFixture();
  assert.ok(!Object.hasOwn(decodeSave(encodeSave(state)), 'dialogueResume'));
  assert.equal(dialogueCheckpoint(state, 'garrus', 'procedure', true), null);
  assert.equal(dialogueCheckpoint(state, 'joker', 'eden-prime-report', false), null);
  const old = newGame();
  delete old.missionDialogues;
  delete old.shipDispatch;
  assert.deepEqual(decodeSave(encodeSave(old)), newGame());
});
test('l’échange ordinaire de bord accepte une pause sans créer de réponse', () => {
  const s = newGame();
  assert.ok(readTopic(s, 'kaidan', 'implants').ok);
  s.dialogueResume = dialogueCheckpoint(s, 'kaidan', 'implants', false);
  const loaded = decodeSave(encodeSave(s));
  assert.ok(loaded);
  assert.equal(resolveDialogueNode(loaded, loaded.dialogueResume).topic.id, 'implants');
  assert.equal(loaded.dialogueResume.reply, null);
});
