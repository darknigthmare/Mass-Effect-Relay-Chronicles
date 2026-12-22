// The heirloom belongs to Wrex. The recovery record is independent of the
// squad's equipment and cannot grant an equippable item or a second reward.
export const createWrexMission = () => ({ version: 1, armor: null, route: null });
const has = (list, id) => Array.isArray(list) && list.includes(id);
const campaign = (state) =>
  !!state &&
  (!Object.hasOwn(state, 'mediaId') || state.mediaId === 'ME1') &&
  (!Object.hasOwn(state, 'periodId') || state.periodId === 'me1') &&
  (!Object.hasOwn(state, 'context') ||
    (state.context?.mediaId === 'ME1' &&
      state.context?.periodId === 'me1' &&
      (!Object.hasOwn(state.context, 'galaxy') || state.context.galaxy === 'milky-way')));
const enlisted = (state) => campaign(state) && has(state.recruited, 'wrex') && has(state.completed, 'citadel');

export function validWrexMission(raw, state) {
  if (
    !campaign(state) ||
    !raw ||
    typeof raw !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
    Reflect.ownKeys(raw).length !== 3
  )
    return false;
  for (const key of ['version', 'armor', 'route']) {
    const d = Object.getOwnPropertyDescriptor(raw, key);
    if (!d?.enumerable || !Object.hasOwn(d, 'value')) return false;
  }
  if (raw.version !== 1) return false;
  if (raw.armor === null) return raw.route === null;
  if (!enlisted(state)) return false;
  if (raw.armor === 'requested') return raw.route === null;
  return ['located', 'recovered', 'returned'].includes(raw.armor) && ['archive', 'signal'].includes(raw.route);
}

const stages = {
  requested: 'Wrex recherche l’armure de son clan.',
  located: 'Le dépôt de Tuntau est localisé. Il reste à identifier la caisse.',
  recovered: 'La caisse a rejoint le Normandy. L’armure attend encore Wrex.',
  returned: 'Shepard a rendu l’armure familiale à Wrex.',
};

const results = {
  family: 'Le souvenir de l’armure rendue a convaincu Wrex.',
  charm: 'Wrex a renoncé à défendre les recherches de Saren grâce au Charme de Shepard.',
  intimidate: 'Wrex s’est rallié au commando après un échange tendu avec Shepard.',
  short: 'Faute de renforts, Wrex est resté aux côtés du commando.',
  fallen: 'Wrex est mort au camp du STG. Il ne rejoindra plus le commando.',
  trust: 'Wrex se souvient de votre échange sur les clans et vous fait confiance.',
  appeal: 'Votre appel à la liberté des enfants krogans a convaincu Wrex.',
  pressure: 'Wrex refuse de laisser Saren décider pour lui.',
  truce: 'Wrex accepte une trêve. Le désaccord subsiste.',
};

export function wrexMissionReport(state) {
  if (!enlisted(state)) return null;
  const mission = state.wrexMission ?? createWrexMission();
  const outcome = state.missionDialogues?.wrex ?? null;
  if (
    !validWrexMission(mission, state) ||
    (outcome !== null && !Object.hasOwn(results, outcome)) ||
    (outcome === 'fallen') !== has(state.lost, 'wrex') ||
    (!mission.armor && !outcome)
  )
    return null;
  return { armor: mission.armor, route: mission.route, outcome, fallen: outcome === 'fallen' };
}

export function renderWrexReport(state) {
  const report = wrexMissionReport(state);
  if (!report) return '';
  const expired = has(state.completed, 'ilos') || report.fallen;
  const unfinished = {
    requested: 'La recherche de l’armure du clan est restée sans suite.',
    located: 'Le dépôt de Tuntau a été localisé, mais la caisse est restée sur place.',
    recovered: 'L’armure a rejoint le Normandy sans être remise à Wrex.',
  };
  const body = [(expired && unfinished[report.armor]) || stages[report.armor], results[report.outcome]]
    .filter(Boolean)
    .join(' ');
  return `<section class="decision-report" data-wrex-report aria-label="Urdnot Wrex"><h3>Urdnot Wrex</h3><article><p>${body}</p></article></section>`;
}

function available(state) {
  return (
    enlisted(state) &&
    state.zone === 'normandy' &&
    !state.ending &&
    !has(state.lost, 'wrex') &&
    !has(state.completed, 'ilos') &&
    (!state.resolveVirmire?.briefed || has(state.completed, 'virmire')) &&
    (!state.missionDialogues?.wrex || state.wrexMission) &&
    (has(state.party, 'wrex') ||
      state.wrexMission?.armor ||
      ['feros', 'therum', 'noveria'].some((zone) => has(state.completed, zone))) &&
    (!Object.hasOwn(state, 'wrexMission') || validWrexMission(state.wrexMission, state))
  );
}

const labels = {
  start: 'Wrex · L’armure familiale',
  requested: 'Tuntau · Retrouver la piste',
  located: 'Tuntau · Identifier la caisse',
  recovered: 'Wrex · Rendre l’armure',
  returned: 'Wrex · Souvenir du clan',
};

export function renderWrexMission(state) {
  if (!available(state)) return '';
  const step = state.wrexMission?.armor ?? 'start';
  return `<div class="button-row"><button type="button" class="secondary" data-do="wrex-mission" data-stage="${step}">${labels[step]}</button></div>`;
}

// Each record describes a visible clue. A wrong container leaves recovery
// pending instead of advancing the state or granting the player an item.
const manifests = [
  [
    'cold',
    'Caisse 14 · froid médical · arrivée du matin',
    'Une cuve de transport. Les archives de bord indiquent une commande de la clinique locale.',
  ],
  ['heirloom', 'Caisse 32 · effets personnels · arrivée du soir'],
  [
    'tools',
    'Caisse 48 · pièces de rechange · arrivée du soir',
    'Un lot de roulements. Le bruit du convoyeur couvre le signal dès que la caisse repart.',
  ],
];
const radio = 'Normandy · équipe de récupération';
const steps = {
  start: {
    text: 'Mon grand-père a porté cette armure. Quand notre clan a été dispersé, le collectionneur Tonn Actus l’a emportée. Sa dernière cargaison est sur Tuntau. Vous m’aiderez à la retrouver ?',
    answers: [['accept', 'Je vais prévenir notre équipe de récupération.', 'requested']],
  },
  requested: {
    speaker: radio,
    text: 'À la lisière du dépôt de Tuntau, notre équipe attend une piste. Les archives détaillent les marchandises. La balise du clan indique où chercher.',
    answers: [
      ['archive', 'Recouper les bordereaux avec les archives du clan.', 'located'],
      ['signal', 'Suivre la balise de l’armure.', 'located'],
    ],
  },
  located: {
    speaker: radio,
    answers: manifests.map(([id, label, feedback]) => [id, label, feedback ? null : 'recovered', feedback]),
  },
  recovered: {
    text: 'J’avais oublié cette entaille dans le plastron. Mon grand-père racontait qu’il avait arrêté un varren à lui tout seul. À chaque veillée, il en ajoutait un.',
    answers: [['return', 'Elle est à vous, Wrex. Gardez cette histoire en vie.', 'returned']],
  },
  returned: {
    text: 'Si je revois un jour les miens, je leur raconterai comment un humain m’a rendu ce que j’avais de plus précieux. Et je dirai qu’il y avait six varrens.',
    answers: [],
  },
};
function getStep(state) {
  if (!available(state)) return null;
  const key = state.wrexMission?.armor ?? 'start';
  const step = steps[key];
  const text =
    key === 'located'
      ? state.wrexMission.route === 'archive'
        ? 'La livraison d’effets personnels est enregistrée au nom du collectionneur. Une seule caisse lui appartient. Laquelle devons-nous rapporter ?'
        : 'La balise n’a émis qu’au déchargement du soir. Elle est restée sur le quai quand les pièces de rechange sont parties à l’atelier. Quelle caisse reste sur place ?'
      : step.text;
  return { key, ...step, text };
}

export function advanceWrexMission(state, action) {
  const step = getStep(state);
  const choice = step?.answers.find(([id]) => id === action);
  if (!choice) return { ok: false };
  const [, , armor, feedback] = choice;
  if (!armor) return { ok: false, feedback };
  const route = armor === 'located' ? action : (state.wrexMission?.route ?? null);
  const next = { version: 1, armor, route };
  if (!validWrexMission(next, state)) return { ok: false };
  state.wrexMission = next;
  return { ok: true, armor, log: stages[armor] };
}

export function openWrexMission(state, { speak, openScreen, autosave, addLog }) {
  function show(feedback = '') {
    const step = getStep(state);
    if (!step) return openScreen('squad');
    let done = false;
    const run = (fn) => () => {
      if (done || getStep(state)?.key !== step.key) return;
      done = true;
      fn();
    };
    const choices = step.answers.map(([replyId, label]) => ({
      replyId,
      label,
      run: run(() => {
        const result = advanceWrexMission(state, replyId);
        if (result.ok) {
          addLog(state, 'Tuntau · Armure de Wrex', result.log);
          autosave();
        }
        show(result.feedback);
      }),
    }));
    choices.push({ replyId: 'back', label: 'Retour au commando.', run: run(() => openScreen('squad')) });
    speak(
      step.speaker || 'Urdnot Wrex',
      [feedback, step.text].filter(Boolean).join(' '),
      choices,
      step.speaker ? null : 'wrex',
      { conversationId: 'wrex-mission', topicId: step.key },
    );
  }
  show();
}
