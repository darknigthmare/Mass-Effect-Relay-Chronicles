// The STG roster and the argument on the beach use the existing team
// reconciliation and encounter dialogue. Neither action starts the battle.
import { wrexNeeded, acceptsWrexOutcome } from './wrex-conflict.js';
import { CREW } from './game-data.js';
import { getEncounterDialogue, resolveEncounterDialogue } from './mission-dialogues.js';
import {
  RESOLVE_VIRMIRE_POIS,
  getResolveVirmireInteraction,
  reconcileResolveVirmireParty,
  virmireReport,
} from './resolve-virmire.js';

export const STG_BRIEFING = 'resolve:virmire:briefing';
export const CAMP_WREX = 'virmire:camp-wrex';
export const STG_QUEST = 'QST-briefing-de-virmire';
const encounter = 'virmire:encounter-1';
const camp = RESOLVE_VIRMIRE_POIS.briefing;
const names = (party) =>
  party
    .slice(1)
    .map((id) => CREW[id].name)
    .join(' et ') || 'Shepard seul';
const serving = (state, id) => state.recruited?.includes(id) && !state.lost?.includes(id);
const unavailable = { ok: false, reason: 'Le STG et le commando ont chacun besoin d’un responsable disponible.' };

export function getCampBriefing(state) {
  const model = getResolveVirmireInteraction(state, STG_BRIEFING);
  if (!model.ok) return model;
  if (
    !['ashley', 'kaidan'].every((id) => serving(state, id)) ||
    !Array.isArray(state.party) ||
    state.party[0] !== 'shepard' ||
    state.party.some((id, index) => index > 0 && !serving(state, id)) ||
    state.party.length > 3 ||
    new Set(state.party).size !== state.party.length
  )
    return unavailable;
  const choices = model.choices.map((option) => {
    const volunteer = option.id.slice('send-'.length);
    const party = reconcileResolveVirmireParty({
      ...state,
      resolveVirmire: { ...state.resolveVirmire, briefed: true, stgVolunteer: volunteer },
    });
    if (!party || party.includes(volunteer)) return null;
    return { ...option, party, label: option.label + ' Avec vous · ' + names(party) };
  });
  if (choices.some((option) => !option)) return unavailable;
  const warn =
    serving(state, 'wrex') &&
    state.wrexMission &&
    !['short', 'family', 'charm', 'intimidate'].some((id) => acceptsWrexOutcome(state, id));
  if (warn)
    choices.push({
      id: 'prepare',
      label: 'Différer le départ pour préparer le commando.',
      blockedExit: true,
      conversationEnd: true,
    });
  return {
    ...model,
    choices,
    text:
      'Saren se sert de ce laboratoire pour lever une armée de Krogans. Le STG fera diversion pendant votre infiltration. Ashley ou Kaidan doit prendre la tête de mon autre équipe. ' +
      (serving(state, 'wrex') ? 'Wrex veut vous parler des recherches de Saren avant le départ. ' : '') +
      (warn
        ? 'Sa vie est en jeu. Avant de vous engager, rendez-lui son armure à bord ou atteignez le rang 8 en Charme ou en Intimidation. '
        : '') +
      'Sur le trajet, vous pourrez nous aider aux communications, au relais satellite et à la plateforme des drones.',
  };
}

export function getCampWrex(state) {
  if (!virmireReport(state).known || state?.resolveVirmire?.legacy || !state?.resolveVirmire?.briefed) return null;
  const model = getEncounterDialogue(state, encounter);
  if (!model) return null;
  const direct = state.party?.includes('wrex') === true;
  const choices = model.choices.map((choice) => ({ ...choice, reason: choice.disabled ? choice.reason : '' }));
  if (state.wrexMission && !wrexNeeded(state))
    choices.push({
      replyId: 'fallen',
      label: 'Refuser tout compromis · risque de perdre Wrex.',
      tone: 'renegade',
    });
  return {
    ...model,
    direct,
    text:
      (direct ? 'Au camp, Wrex s’écarte du groupe.' : 'Depuis le poste de liaison, Wrex vous appelle.') +
      ' ' +
      model.text,
    choices,
  };
}

export function campWrexPOIs(state) {
  const model = getCampWrex(state);
  return model
    ? [
        {
          id: CAMP_WREX,
          type: 'dialogue',
          zone: 'virmire',
          x: camp.x,
          z: camp.z,
          label: model.direct ? 'Wrex · désaccord au camp' : 'Liaison privée · Wrex',
        },
      ]
    : [];
}

export function transitionCampWrex(state, replyId) {
  if (
    !getCampWrex(state) ||
    !state.position ||
    !(Math.hypot(state.position.x - camp.x, state.position.z - camp.z) <= 7)
  )
    return { ok: false, reason: 'Rejoignez le camp du STG pour cet échange.' };
  if (replyId === 'fallen' && state.wrexMission && !wrexNeeded(state)) {
    const response =
      'La confrontation a dégénéré. Wrex est mort au camp. Kirrahe a recueilli sa plaque et prévenu le Normandy.';
    return {
      ok: true,
      loss: true,
      progress: { ...state.missionDialogues, wrex: 'fallen' },
      log: { title: 'Virmire · Perte de Wrex', text: response },
      response,
      speaker: 'Rapport du STG',
      portrait: 'kirrahe',
    };
  }
  const result = resolveEncounterDialogue(state, encounter, replyId);
  if (!result) return { ok: false, reason: 'Les conditions de cette réponse ne sont pas réunies.' };
  return {
    ok: true,
    progress: result.progress,
    log: { title: result.title, text: result.log },
    response: result.answer,
    portrait: 'wrex',
  };
}

export function campObjective(state) {
  if (state.zone !== 'virmire') return '';
  if (getCampBriefing(state).ok) return 'Contacter le capitaine Kirrahe au camp du STG. Choisir un volontaire.';
  const model = getCampWrex(state);
  if (model) return model.direct ? 'Parler à Wrex au camp du STG.' : 'Répondre à Wrex sur la liaison du camp du STG.';
  return '';
}

const outcomes = new Map([
  ['family', 'Le souvenir de son armure familiale a convaincu Wrex.'],
  ['charm', 'Wrex accepte votre appel à la liberté des siens.'],
  ['intimidate', 'Wrex refuse de se soumettre à Saren.'],
  ['short', 'Wrex reste avec le commando en sous-effectif.'],
  ['fallen', 'Wrex est mort au camp du STG. Le groupe a été réorganisé.'],
  ['trust', 'Wrex se souvient de votre échange sur les clans et vous fait confiance.'],
  ['appeal', 'Votre appel à la liberté des enfants krogans a convaincu Wrex.'],
  ['pressure', 'Wrex refuse de laisser Saren décider pour lui.'],
  ['truce', 'Wrex accepte une trêve. Le désaccord subsiste.'],
]);
export function renderCampJournal(state) {
  const r = virmireReport(state);
  if (!r.known || !r.briefed) return '';
  const outcome = outcomes.get(state.missionDialogues?.wrex);
  const model = outcome ? null : getCampWrex(state);
  const message =
    outcome || (model ? (model.direct ? 'Wrex vous attend au camp.' : 'Wrex demande une liaison depuis le camp.') : '');
  if (!message) return '';
  return `<article class="journal-entry" data-camp-wrex="${outcome ? 'settled' : 'pending'}">
    <h3>Camp du STG · Wrex</h3><p>${message}</p>
    ${model ? `<p>Avec Shepard · ${names(state.party)}. La discussion peut aussi avoir lieu à l’entrée du périmètre.</p>` : ''}
    </article>`;
}
