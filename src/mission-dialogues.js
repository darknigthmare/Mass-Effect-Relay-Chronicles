import { acceptsSarenReceipt, answerSaren, sarenDialogue } from './saren-persuasion.js';
import { acceptsWrexOutcome, wrexConflictOptions } from './wrex-conflict.js';

// Original campaign exchanges. The existing encounter gate owns geography,
// recovery and objectives. These receipts describe a spoken choice only and
// never stand in for a battle, a recruitment or a completed chapter.
const includes = (list, value) => Array.isArray(list) && list.includes(value);
const campaign = (state) =>
  !!state &&
  (!Object.hasOwn(state, 'mediaId') || state.mediaId === 'ME1') &&
  (!Object.hasOwn(state, 'periodId') || state.periodId === 'me1') &&
  (!Object.hasOwn(state, 'context') || (state.context?.mediaId === 'ME1' && state.context?.periodId === 'me1'));
const score = (value, minimum) => Number.isFinite(value) && value >= minimum;
const known = (state) => includes(state.story?.heard, 'wrex:genophage');
const crew = (state, id) => includes(state.recruited, id) && !includes(state.lost, id);
const exchange = {
  'virmire:encounter-1': 'wrex',
  'noveria:boss': 'benezia',
  'citadel-finale:boss': 'saren',
};
const gate = (state, key, savedReply = null) => {
  if (!campaign(state)) return false;
  if (key === 'wrex')
    return (
      (crew(state, 'wrex') || (savedReply === 'fallen' && includes(state.recruited, 'wrex'))) &&
      state.resolveVirmire?.briefed === true &&
      ['therum', 'feros', 'noveria'].filter((zone) => includes(state.completed, zone)).length >= 2
    );
  const zone = key === 'benezia' ? 'noveria' : 'citadel-finale';
  return (
    includes(state.cleared, zone + ':encounter-1') &&
    includes(state.cleared, zone + ':encounter-2') &&
    includes(state.completed, key === 'benezia' ? 'citadel' : 'ilos')
  );
};

export const createMissionDialogues = () => ({ version: 1, wrex: null, benezia: null, saren: null });

function possible(state, key, reply) {
  if (!gate(state, key, reply)) return false;
  if (key === 'wrex' && state.wrexMission) return acceptsWrexOutcome(state, reply);
  if (key === 'saren' && state.persuasion) return acceptsSarenReceipt(state, reply);
  if (key === 'benezia')
    return reply === 'influence' || reply === 'records' || (reply === 'liara' && crew(state, 'liara'));
  if (reply === 'appeal') return score(state.paragon, key === 'wrex' ? 20 : 40);
  if (reply === 'pressure') return score(state.renegade, key === 'wrex' ? 20 : 40);
  return key === 'wrex' ? reply === 'truce' || (reply === 'trust' && known(state)) : reply === 'refused';
}

// Recheck prerequisites on import, but never require that yesterday's speaker
// remain in today's deployed party. No invented decisions in old saves.
export function normalizeMissionDialogues(raw, state) {
  if (raw === undefined) return acceptsSarenReceipt(state, null) ? createMissionDialogues() : null;
  if (!raw || typeof raw !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return null;
  const result = createMissionDialogues();
  if (Reflect.ownKeys(raw).length !== Object.keys(result).length) return null;
  for (const key of Object.keys(result)) {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    if (!field?.enumerable || !Object.hasOwn(field, 'value')) return null;
    if (key === 'version' ? field.value !== 1 : field.value !== null && !possible(state, key, field.value)) return null;
    result[key] = field.value;
  }
  return acceptsSarenReceipt(state, result.saren) ? result : null;
}

function lines(state, key) {
  if (key === 'wrex') {
    const personal = state.story?.choices?.['wrex:genophage'];
    return {
      title: 'Virmire · Le choix de Wrex',
      speaker: includes(state.party, 'wrex') ? 'Urdnot Wrex' : 'Urdnot Wrex · liaison du commando',
      portrait: 'wrex',
      text: 'Vous avez vu les cuves ? À chaque naissance, les miens se demandent combien de temps ils auront avec leur petit. Si ce laboratoire peut changer ça, vous allez devoir me donner une bonne raison de le laisser disparaître.',
      question: 'Que fait Saren de ceux qui sortent des cuves ?',
      detail:
        'Des numéros de série. Une unité, un poste, un supérieur. Il n’y a pas le nom d’un seul clan. Mais si on détruit la base, qui pourra encore examiner les recherches ?',
      options: state.wrexMission
        ? wrexConflictOptions(state)
        : [
            [
              'trust',
              personal === 'hope'
                ? 'Vous vouliez leur rendre l’avenir. Qui le choisira ici ?'
                : 'Vous m’avez parlé des clans. Lequel décidera pour ces enfants ?',
              'Vous écoutiez, à bord. Saren a déjà choisi leur vie pour eux. Je ne lui livrerai pas les clans. On continue ensemble.',
              null,
              'Abordez le génophage avec Wrex à bord du Normandy.',
            ],
            [
              'appeal',
              'Qu’ils puissent grandir libres, Wrex.',
              'Des enfants élevés pour lui obéir… D’accord. Vous aurez mon soutien.',
              'paragon',
              '20 points conciliants requis.',
            ],
            [
              'pressure',
              'Saren mise sur votre colère. Il vous tient déjà.',
              'Il me croit assez naïf pour accepter ses conditions ? Il se trompe. Comptez sur moi.',
              'renegade',
              '20 points pragmatiques requis.',
            ],
            [
              'truce',
              'Nous ne sommes pas d’accord. Protégeons d’abord l’équipe.',
              'Je garde un œil sur les nôtres. Le reste, on en reparlera quand on sera sortis.',
            ],
          ],
    };
  }
  if (key === 'benezia')
    return {
      title: 'Novéria · La voix de Bénézia',
      speaker: 'Matriarche Bénézia',
      text: 'Coupez la liaison avec le laboratoire. Quand je cherche à vous prévenir, j’entends déjà la réponse que je suis censée faire. Il me reste quelques instants.',
      question: 'Comment savez-vous que ces pensées ne sont pas les vôtres ?',
      detail:
        'Je tenais un carnet de mes décisions. Hier, j’y ai trouvé deux versions du même ordre. Je me souviens d’avoir écrit les deux, chacune avec une absolue conviction.',
      options: [
        ...(crew(state, 'liara') && includes(state.party, 'liara')
          ? [
              [
                'liara',
                'Liara peut vous entendre.',
                'Ma fille, garde tes propres notes. Si un jour ma voix te semble plus sûre que la tienne, relis-les. Le signal revient…',
              ],
            ]
          : []),
        [
          'influence',
          'D’où vient ce signal ?',
          'Du vaisseau de Saren. Même loin de lui, j’en perçois la cadence. Voilà qu’elle accélère…',
        ],
        [
          'records',
          'Que cherchiez-vous dans le laboratoire ?',
          'Une route qui a disparu des cartes. Les chercheurs ont extrait quelque chose de la mémoire de la reine. Je ne peux plus tenir…',
        ],
      ],
    };
  return {
    title: 'Citadelle · Le dernier échange',
    speaker: 'Saren Arterius',
    text: 'Le relais attend mon ordre. Je peux encore négocier ce qui restera de la Citadelle. Combien de vies êtes-vous prêt à risquer sur une autre solution ?',
    question: 'Depuis quand cet ordre attend-il votre accord ?',
    detail: 'Le voyant s’est allumé avant mon arrivée. Il porte ma signature. Je… J’avais dû préparer la séquence.',
    options: [
      [
        'appeal',
        'Vous pouvez encore choisir. Interrompez la séquence.',
        'Il s’est servi de ma voix. Je peux encore interrompre le lien, quelques secondes. Profitez-en.',
        'paragon',
        '40 points conciliants requis.',
      ],
      [
        'pressure',
        'Quelqu’un d’autre donne déjà les ordres. Réagissez.',
        'Personne ne signe à ma place. Je coupe la liaison. Maintenant.',
        'renegade',
        '40 points pragmatiques requis.',
      ],
      [
        'refused',
        'Laissez-nous fermer le relais.',
        'Vous me demandez de renoncer à la seule garantie qui nous reste. Je refuse.',
      ],
    ],
  };
}

const persuaded = (reply) => reply === 'appeal' || reply === 'pressure';

export function getEncounterDialogue(state, id) {
  if (state?.persuasion && (id === 'virmire:boss' || id === 'citadel-finale:boss')) {
    if (!normalizeMissionDialogues(state.missionDialogues, state)) return null;
    return sarenDialogue(state, id);
  }
  if (
    typeof id !== 'string' ||
    !Object.hasOwn(exchange, id) ||
    state?.zone !== id.split(':')[0] ||
    includes(state.cleared, id) ||
    includes(state.completed, state.zone)
  )
    return null;
  const key = exchange[id];
  const saved = normalizeMissionDialogues(state.missionDialogues, state);
  if (!saved || saved[key] !== null || !gate(state, key)) return null;
  const { options, ...line } = lines(state, key);
  return {
    ...line,
    key,
    choices: options.map(([reply, label, text, tone, reason]) => ({
      replyId: reply,
      label,
      text,
      tone,
      disabled: !possible(state, key, reply),
      reason,
    })),
  };
}

export function resolveEncounterDialogue(state, id, reply) {
  const model = getEncounterDialogue(state, id);
  const chosen = model?.choices.find((choice) => choice.replyId === reply && !choice.disabled);
  if (!chosen) return null;
  const progress = normalizeMissionDialogues(state.missionDialogues, state);
  if (model.turn !== undefined) {
    const result = answerSaren(state, id, reply);
    progress.saren = result.ending;
    return { progress, ...result };
  }
  progress[model.key] = reply;
  const note =
    model.key !== 'saren'
      ? ''
      : persuaded(reply)
        ? 'Lien perturbé. L’enveloppe synthétique commence avec la moitié de son bouclier.'
        : 'La négociation échoue. L’enveloppe synthétique garde son bouclier complet.';
  return {
    progress,
    answer: chosen.text,
    note,
    title: model.title,
    log: [chosen.label, chosen.text, note].filter(Boolean).join(' '),
  };
}

// The alternate opening only affects a fresh local enemy, never the profile,
// the maximum shield or the player inventory. Retrying cannot stack it.
export function applyEncounterDialogue(state, id, enemies) {
  if (
    id !== 'citadel-finale:boss' ||
    state?.zone !== 'citadel-finale' ||
    !Array.isArray(enemies) ||
    includes(state.cleared, id) ||
    !persuaded(normalizeMissionDialogues(state.missionDialogues, state)?.saren)
  )
    return;
  const shell = enemies.find((actor) => actor.sprite === 'saren-final' && actor.boss === true);
  if (shell && Number.isFinite(shell.shield) && Number.isFinite(shell.maxShield) && shell.maxShield > 0)
    shell.shield = Math.min(shell.shield, shell.maxShield / 2);
}

export function showEncounterDialogue(state, poi, { speak, closeScreen, autosave, startEncounter, addLog }) {
  const model = getEncounterDialogue(state, poi?.id);
  if (!model) return false;
  // A loss changes the roster. Only the camp can commit it, after confirmation.
  if (state.wrexMission && model.key === 'wrex' && model.choices.every((choice) => choice.disabled)) {
    model.text += ' Revenez au camp du STG pour affronter le désaccord avant de partir.';
  }
  const context = { conversationId: 'mission-' + model.key };
  let finished = false;
  function show(detail) {
    if (finished) return;
    const ask = { label: model.question, replyId: 'ask', run: () => show(true) };
    const choices = model.choices.map(({ replyId, label, tone, disabled, reason }) => ({
      replyId,
      label,
      tone,
      disabled,
      reason: disabled ? reason : '',
      run: () => {
        if (finished) return;
        const result = resolveEncounterDialogue(state, poi.id, replyId);
        if (!result || result.turn !== model.turn) return;
        finished = true;
        if (result.persuasion) {
          state.persuasion = result.persuasion;
          if (result.points) state[result.stat] = Math.min(1_000_000_000, state[result.stat] + result.points);
        }
        state.missionDialogues = result.progress;
        addLog(state, result.title, result.log);
        autosave();
        if (result.pending)
          return showEncounterDialogue(state, poi, { speak, closeScreen, autosave, startEncounter, addLog });
        let started = false;
        const response = [result.answer, result.note].filter(Boolean).join(' ');
        speak(
          model.speaker,
          response,
          [
            {
              replyId: 'start',
              label: 'Engager le combat.',
              run: () => {
                if (started) return;
                started = true;
                closeScreen();
                startEncounter(poi);
              },
            },
          ],
          model.portrait,
          { ...context, topicId: 'response', replyId },
        );
      },
    }));
    if (!detail) choices.unshift(ask);
    choices.push({
      replyId: 'leave',
      label: 'Revenir sur le terrain.',
      run: () => {
        finished = true;
        closeScreen();
      },
    });
    speak(model.speaker, detail ? model.detail : model.text, choices, model.portrait, {
      ...context,
      topicId: detail ? 'detail' : 'intro',
    });
  }
  show(false);
  return true;
}

// Called only after victory has been committed and the ATB has been removed.
export function showBeneziaDebrief(state, id, { speak, closeScreen }) {
  if (
    id !== 'noveria:boss' ||
    state?.zone !== 'noveria' ||
    !includes(state.cleared, id) ||
    includes(state.completed, 'noveria')
  )
    return false;
  const reply = normalizeMissionDialogues(state.missionDialogues, state)?.benezia;
  if (!reply) return false;
  const text = {
    liara:
      'Liara… Je reconnais de nouveau ta voix. Transmets ce que tu as compris de ces recherches à tes compagnons. La reine est encore là.',
    influence:
      'Le silence… Enfin. Le vaisseau de Saren impose d’abord une idée, puis le souvenir de l’avoir choisie. Méfiez-vous de cette certitude.',
    records:
      'Les relevés sont partis vers Saren. Les transmettre était son ordre. Vous dire d’où ils viennent est ma décision. La reine peut encore vous répondre.',
  }[reply];
  const end = { replyId: 'return', label: 'Rejoindre le laboratoire.', run: closeScreen };
  const transmission =
    'Dans la mémoire de la reine, j’ai trouvé les coordonnées du relais Mu. Saren les a reçues avant votre arrivée.';
  const context = { conversationId: 'mission-benezia', topicId: 'aftermath' };
  const ask = {
    replyId: 'relay',
    label: 'Pourquoi cherchait-il ce relais ?',
    run: () => {
      speak(
        'Matriarche Bénézia',
        'Il savait où regarder au-delà de la nébuleuse. Il lui manquait seulement un chemin pour y parvenir.',
        [end],
        null,
        { ...context, topicId: 'relay' },
      );
    },
  };
  speak('Matriarche Bénézia', text + ' ' + transmission, [end, ask], null, context);
  return true;
}
