import { STORY_CONVERSATIONS } from './story-data.js';
import { getConversation } from './story.js';
import { getResolveVirmireAwayCrew } from './resolve-virmire.js';

const roster = Object.keys(STORY_CONVERSATIONS).filter(
  (id) => (STORY_CONVERSATIONS[id].zone ?? 'normandy') === 'normandy',
);

// Only expose labels for live, reachable topics. The saved history also includes
// retired one-time topics and people no longer aboard.
export function shipExchanges(state) {
  if (state?.zone !== 'normandy' || state.ending) return [];
  const away = new Set(getResolveVirmireAwayCrew(state));
  const heard = new Set(state.story?.heard || []);
  const contacts = [];
  for (const id of roster) {
    if (away.has(id) || state.lost?.includes(id)) continue;
    const conversation = getConversation(state, id);
    if (!conversation) continue;
    const pending = [],
      unread = [];
    for (const { id: topicId, label, choices } of conversation.topics) {
      const key = id + ':' + topicId;
      if (!heard.has(key)) unread.push({ topicId, label });
      else if (choices?.length && !Object.hasOwn(state.story?.choices ?? {}, key)) pending.push({ topicId, label });
    }
    contacts.push({ id, speaker: conversation.speaker, pending, unread });
  }
  return contacts.sort(
    (a, b) =>
      Number(!!b.pending.length) - Number(!!a.pending.length) || Number(!!b.unread.length) - Number(!!a.unread.length),
  );
}

export function nextShipTopic(state, id) {
  const contact = shipExchanges(state).find((item) => item.id === id);
  return contact?.pending[0] ?? contact?.unread[0] ?? null;
}

export function renderShipExchanges(state, esc) {
  const contacts = shipExchanges(state);
  if (!contacts.length) return '';
  const unread = contacts.reduce((n, c) => n + c.unread.length, 0);
  const pending = contacts.reduce((n, c) => n + c.pending.length, 0);
  return `<section class="conversation-directory" aria-label="Échanges à bord" data-ship-exchanges>
    <div class="section-label">Échanges à bord</div>
    <p class="small">Sujets inédits <b data-ship-unread>${unread}</b> · Réponses en attente <b data-ship-pending>${pending}</b></p>
    <div class="ship-contacts">${contacts
      .map((c) => {
        const next = c.pending[0] ?? c.unread[0];
        return `<article>
        <button class="secondary" data-do="conversation" data-id="${esc(c.id)}">Parler à ${esc(c.speaker)}</button>
        ${
          next
            ? `<button class="ship-next" data-do="ship-topic" data-id="${esc(c.id)}" data-topic="${esc(next.topicId)}" aria-label="${esc(c.speaker)} · ${c.pending.length ? 'Reprendre la réponse' : 'Nouveau sujet'} · ${esc(next.label)}">
          <b>${c.pending.length ? 'Reprendre la réponse' : 'À découvrir · ' + c.unread.length}</b>${esc(next.label)}</button>`
            : '<span class="small">Tous les sujets disponibles ont été abordés.</span>'
        }
      </article>`;
      })
      .join('')}</div>
  </section>`;
}
