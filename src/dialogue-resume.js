import { getConversation } from './story.js';

// Only identifiers cross the save boundary. Rebuild every visible line, choice
// and availability check from the current story. Never deserialize callbacks.
const keys = ['version', 'zone', 'contact', 'topic', 'reply', 'view', 'fromCrew'];
export function resolveDialogueNode(state, mark) {
  if (
    !state ||
    state.ending ||
    !mark ||
    typeof mark !== 'object' ||
    Array.isArray(mark) ||
    ![null, Object.prototype].includes(Object.getPrototypeOf(mark)) ||
    Reflect.ownKeys(mark).length !== keys.length ||
    !keys.every(
      (k) =>
        Object.getOwnPropertyDescriptor(mark, k)?.enumerable &&
        Object.hasOwn(Object.getOwnPropertyDescriptor(mark, k), 'value'),
    ) ||
    mark.version !== 1 ||
    state.zone !== mark.zone ||
    typeof mark.contact !== 'string' ||
    typeof mark.topic !== 'string' ||
    typeof mark.fromCrew !== 'boolean' ||
    (mark.fromCrew && state.zone !== 'normandy') ||
    !['topic', 'answer'].includes(mark.view)
  )
    return null;
  const conversation = getConversation(state, mark.contact);
  const topic = conversation?.topics.find((t) => t.id === mark.topic);
  const key = mark.contact + ':' + mark.topic;
  if (!topic || !state.story.heard.includes(key)) return null;
  const saved = state.story.choices[key] ?? null;
  const answer = topic.choices?.find((r) => r.id === saved);
  if (mark.reply !== saved || (saved !== null && !answer) || (mark.view === 'answer' && !answer)) return null;
  return { conversation, topic, answer };
}

export function dialogueCheckpoint(state, contact, topic, fromCrew, view = 'topic') {
  const mark = {
    version: 1,
    zone: state.zone,
    contact,
    topic,
    fromCrew,
    view,
    reply: state.story.choices[contact + ':' + topic] ?? null,
  };
  return resolveDialogueNode(state, mark) ? mark : null;
}

export function renderDialogueBreak(state, esc) {
  const node = resolveDialogueNode(state, state.dialogueResume);
  if (!node)
    return '<p role="alert">Cette conversation est terminée.</p><button data-do="dialogue-leave">Retour sur le terrain</button>';
  const { conversation, topic, answer } = node;
  return `<article class="dialogue-break">
    <h3>${esc(conversation.speaker)}</h3>
    <div class="break-subject">${esc(topic.label)}</div>
    <p>${answer ? 'Réponse enregistrée · ' + esc(answer.label) : topic.choices?.length ? 'Votre interlocuteur attend votre réponse.' : 'Reprenez à la dernière réplique entendue.'}</p>
    <div class="button-row">
      <button class="primary" data-do="dialogue-resume">Reprendre l’échange</button>
      <button class="secondary" data-do="manual-saves">Emplacements</button>
      <button class="secondary" data-do="export">Exporter</button>
      <button class="secondary" data-do="dialogue-leave">Terminer l’échange</button>
      <button class="secondary" data-do="dialogue-quit">Sauvegarder et quitter</button>
    </div>
  </article>`;
}
