// Optional oral evidence on the existing rail quay. These are statements
// from survivors, never replacements for Tali's proof or a combat receipt.
import { getLevelLayout } from './level-layout-data.js';

const quay = getLevelLayout('eden-prime').landmarks.find((point) => point.id === 'rail-quay');
const title = 'Quais d’Eden Prime · Nihlus';
const has = (list, id) => Array.isArray(list) && list.includes(id);
const failed = (reason) => ({ ok: false, reason });
const eligible = (state) =>
  has(state?.cleared, 'eden-prime:encounter-2') &&
  has(state.recruited, 'ashley') &&
  has(state.recruited, 'kaidan') &&
  state.flags?.jenkinsLost === true;
const live = (state) =>
  eligible(state) &&
  state.zone === 'eden-prime' &&
  !has(state.completed, 'eden-prime') &&
  !has(state.lost, 'ashley') &&
  !has(state.lost, 'kaidan');
const available = (state, id) => has(state.party, id) && has(state.recruited, id) && !has(state.lost, id);

export const EDEN_QUAY = 'eden-prime:rail-quay';
export const QUAY_QUEST = 'QST-quais-d-eden-prime';
const statements = {
  private:
    'J’étais sous le quai. Nihlus a reconnu l’autre Turien. Il l’a appelé Saren. Ils se sont parlé comme des collègues. J’ai entendu un coup. Quand j’ai regardé, Nihlus était mort.',
  recorded:
    'Je travaillais au fret. Je témoigne de ce que j’ai entendu. Nihlus a appelé l’autre Turien Saren. Ensuite, un coup. Depuis ma cachette, je ne voyais plus le quai. En remontant, j’ai trouvé Nihlus mort.',
};
const replies = {
  ashley:
    'Je connais ce trajet. Le train rejoint la plateforme de la balise. J’avertis la colonie que des gens sont encore cachés au quai.',
  kaidan:
    'Les deux récits concordent sur le départ du train. Un seul témoin a entendu ce nom. Pour le Conseil, il nous faudra une preuve indépendante.',
};

// Missing data remains absent on old saves. A historic interview survives
// later squad changes, including the permanent loss on Virmire.
export function normalizeEdenQuay(raw, state) {
  if (
    !eligible(state) ||
    !raw ||
    typeof raw !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
    Reflect.ownKeys(raw).length !== 3
  )
    return null;
  for (const key of ['witness', 'dispatch', 'review']) {
    const d = Object.getOwnPropertyDescriptor(raw, key);
    if (!d?.enumerable || !Object.hasOwn(d, 'value')) return null;
  }
  const { witness, dispatch, review } = raw;
  if (
    !['private', 'recorded'].includes(witness) ||
    typeof dispatch !== 'boolean' ||
    ![null, 'ashley', 'kaidan'].includes(review) ||
    (review !== null && !dispatch)
  )
    return null;
  return { witness, dispatch, review };
}

function contact(state) {
  const tone = state.campaignProgress?.prologue?.supportTone;
  if (tone === 'comfort')
    return 'Ashley dit que vous avez pris le temps de l’écouter. Vous nous laisserez parler à notre rythme ?';
  if (tone === 'report')
    return 'Williams m’a prévenue. Vous voulez les faits. J’ai quelqu’un ici qui a vu les deux Turiens.';
  if (tone === 'support')
    return 'Williams dit que vous la ramenez à bord. D’autres ont trouvé refuge sous le quai. L’un d’eux veut vous parler.';
  return 'Nous nous sommes réfugiés sous le quai. L’un des manutentionnaires a vu deux Turiens près du train.';
}

export function getEdenQuay(state) {
  if (!live(state) || !fieldCampaign(state)) return null;
  const p = Object.hasOwn(state, 'edenQuay') ? normalizeEdenQuay(state.edenQuay, state) : undefined;
  if (p === null || p?.review) return null;
  if (!p)
    return {
      topic: 'witness',
      speaker: 'Régulatrice du fret · interphone',
      text: contact(state),
      choices: [
        { replyId: 'private', label: 'Protégeons son identité. Qu’a-t-il vu ?' },
        { replyId: 'recorded', label: 'Peut-il témoigner pour le rapport ?' },
      ],
    };
  if (!p.dispatch)
    return {
      topic: 'dispatch',
      speaker: 'Manutentionnaire · ' + (p.witness === 'private' ? 'canal privé' : 'déposition volontaire'),
      text: statements[p.witness],
      choices: [
        {
          replyId: 'dispatch',
          label: state.campaignProgress?.prologue?.digClue
            ? 'Comparer le relevé des fouilles avec les départs du fret.'
            : 'Interroger la régulatrice sur le départ du train.',
        },
      ],
    };
  const choices = ['ashley', 'kaidan']
    .filter((id) => available(state, id))
    .map((id) => ({
      replyId: id,
      label: id === 'ashley' ? 'Williams, où conduit cette ligne ?' : 'Alenko, que savons-nous avec certitude ?',
    }));
  if (!choices.length) return null;
  return {
    topic: 'review',
    speaker: 'Régulatrice du fret · registre de départ',
    text: 'J’ai vu un seul Turien monter à bord. Le train est parti vers la plateforme juste après le dernier signal de Nihlus. Son nom, je ne peux pas vous le confirmer.',
    choices,
  };
}

// Both local contacts operate exclusively in the ME1 campaign.
export function fieldCampaign(state) {
  return (
    !!state &&
    (!Object.hasOwn(state, 'mediaId') || state.mediaId === 'ME1') &&
    (!Object.hasOwn(state, 'periodId') || state.periodId === 'me1') &&
    (!Object.hasOwn(state, 'context') || (state.context?.mediaId === 'ME1' && state.context?.periodId === 'me1'))
  );
}

export function edenQuayPOIs(state) {
  const model = getEdenQuay(state);
  if (!model) return [];
  return [
    {
      id: EDEN_QUAY,
      zone: 'eden-prime',
      type: 'dialogue',
      x: quay.x,
      z: quay.z,
      label:
        model.topic === 'witness' ? 'Quai ferroviaire · survivants' : 'Quai ferroviaire · recouper les témoignages',
    },
  ];
}

export function transitionEdenQuay(state, replyId) {
  const model = getEdenQuay(state);
  if (!model?.choices.some((c) => c.replyId === replyId)) return failed('Ce témoignage est indisponible.');
  if (!state.position || !(Math.hypot(state.position.x - quay.x, state.position.z - quay.z) <= 7))
    return failed('Approchez de l’interphone du quai ferroviaire.');
  const p = state.edenQuay;
  const progress = !p
    ? { witness: replyId, dispatch: false, review: null }
    : !p.dispatch
      ? { ...p, dispatch: true }
      : { ...p, review: replyId };
  const next = getEdenQuay({ ...state, edenQuay: progress });
  const text = progress.review ? replies[progress.review] : next?.text;
  if (!text) return failed('Le commando doit être présent pour recouper le récit.');
  return { ok: true, progress, log: { title, text }, response: text, portrait: progress.review, more: !!next };
}

export function renderQuayJournal(state) {
  if (!fieldCampaign(state)) return '';
  const p = normalizeEdenQuay(state.edenQuay, state);
  if (!p)
    return live(state)
      ? '<article class="journal-entry" data-quay="available"><h3>Quai ferroviaire · survivants</h3><p>Une communication du fret est disponible près du train. Interrogez les témoins avant de quitter Eden Prime.</p></article>'
      : '';
  const status = p.review ? 'complete' : live(state) ? 'open' : 'partial';
  return `<article class="journal-entry" data-quay="${status}"><h3>${title}</h3>
    <p>${p.witness === 'private' ? 'Témoin protégé' : 'Déposition volontaire'} · ${statements[p.witness]}</p>
    ${p.dispatch ? '<p>La régulatrice confirme le départ d’un Turien vers la plateforme. Elle ne peut pas l’identifier.</p>' : ''}
    ${p.review ? `<p>${p.review === 'ashley' ? 'Ashley' : 'Kaidan'} · ${replies[p.review]}</p>` : status === 'open' ? '<p>Reprendre l’entretien au quai ferroviaire.</p>' : '<p>Entretien interrompu au départ de la colonie.</p>'}
  </article>`;
}
