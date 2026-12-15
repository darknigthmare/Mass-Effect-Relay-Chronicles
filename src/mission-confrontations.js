import { renderPersuasionReport } from './saren-persuasion.js';
// Campaign-only investigation and encounter boundaries. The laboratory and
// saved dialogue choices are separate from enemy phases and fleet orders.
import { normalizeMissionDialogues } from './mission-dialogues.js';

const BENEZIA = 'noveria:boss',
  SAREN = 'citadel-finale:boss';
const station = {
  id: 'mission-lab:security',
  x: 11,
  z: -63,
  zone: 'noveria',
  type: 'dialogue',
  laboratory: true,
  cleared: false,
};
const has = (list, key) => Array.isArray(list) && list.includes(key);
const me1 = (state) =>
  !!state &&
  (!Object.hasOwn(state, 'mediaId') || state.mediaId === 'ME1') &&
  (!Object.hasOwn(state, 'periodId') || state.periodId === 'me1') &&
  (!Object.hasOwn(state, 'context') || (state.context?.mediaId === 'ME1' && state.context?.periodId === 'me1'));
const pastApproach = (state) =>
  me1(state) &&
  has(state.completed, 'citadel') &&
  state.flags?.spectre === true &&
  has(state.cleared, 'noveria:encounter-1') &&
  has(state.cleared, 'noveria:encounter-2') &&
  state.missionProgress?.records?.noveria?.status === 'complete';
const active = (state) =>
  pastApproach(state) && state.zone === 'noveria' && !has(state.cleared, BENEZIA) && !has(state.completed, 'noveria');
const finished = (p) => p?.quarantine === 'sheltered' || p?.quarantine === 'relocated';
export const createLaboratory = () => ({ version: 1, security: 'locked', testimony: null, quarantine: 'unknown' });

export function normalizeLaboratory(raw, state) {
  const archived =
    pastApproach(state) &&
    !!state.resolveNoveria?.pass &&
    (!!state.missionDialogues?.benezia || has(state.cleared, BENEZIA));
  if (raw === undefined) return archived ? { ...createLaboratory(), security: 'undocumented' } : createLaboratory();
  if (
    !raw ||
    typeof raw !== 'object' ||
    ![null, Object.prototype].includes(Object.getPrototypeOf(raw)) ||
    Reflect.ownKeys(raw).length !== 4
  )
    return null;
  const p = createLaboratory();
  for (const key of Object.keys(p)) {
    const d = Object.getOwnPropertyDescriptor(raw, key);
    if (!d?.enumerable || !Object.hasOwn(d, 'value')) return null;
    p[key] = d.value;
  }
  if (p.version !== 1) return null;
  if (p.security === 'locked' || p.security === 'undocumented') {
    return (p.security === 'undocumented') === archived && p.testimony === null && p.quarantine === 'unknown'
      ? p
      : null;
  }
  if (
    !pastApproach(state) ||
    !state.resolveNoveria?.pass ||
    !['escort', 'clearance'].includes(p.security) ||
    !['held', 'sheltered', 'relocated'].includes(p.quarantine) ||
    ![null, 'witness', 'records'].includes(p.testimony) ||
    (finished(p) && !p.testimony)
  )
    return null;
  if ((state.missionDialogues?.benezia || has(state.cleared, BENEZIA)) && !finished(p)) return null;
  if (has(state.cleared, BENEZIA) && !state.missionDialogues?.benezia) return null;
  return p;
}
const progress = (state) => normalizeLaboratory(state?.laboratory, state);
const no = (reason) => ({ ok: false, reason });
const choice = (id, label) => ({ id, label });
const steps = {
  security: {
    label: 'Poste de sécurité',
    speaker: 'Permanence du personnel',
    text: 'Le quartier du personnel est isolé. Une équipe attend à la relève et personne ne répond dans la galerie. Comment voulez-vous entrer en contact avec eux ?',
    choices: [
      choice('escort', 'Demander une escorte au poste de garde.'),
      choice('clearance', 'Présenter le laissez-passer pour ouvrir la liaison.'),
    ],
  },
  staff: {
    label: 'Personnel en quarantaine',
    speaker: 'Responsable de la relève',
    text: 'Nous entendions la reine jusque dans les dortoirs. Après son transfert, les voix se sont brouillées. Le poste a déclenché la quarantaine en pleine relève.',
    choices: [
      choice('witness', 'Qui était dans la galerie à cet instant ?'),
      choice('records', 'Vérifions les heures des transferts.'),
    ],
  },
  decision: {
    label: 'Décision de quarantaine',
    speaker: 'Permanence du personnel',
    text: 'Le personnel reste isolé. Un refuge séparé est disponible. Je peux y accompagner la relève ou maintenir le groupe sur place avec une liaison permanente.',
    choices: [
      choice('relocated', 'Accompagner le groupe dans le refuge isolé.'),
      choice('sheltered', 'Maintenir le groupe sur place avec une liaison.'),
    ],
  },
};
const stepFor = (p) => (p.security === 'locked' ? 'security' : !p.testimony ? 'staff' : 'decision');
const notes = {
  escort: 'La garde vous accompagne au poste. La quarantaine de la relève est confirmée.',
  clearance: 'Le laissez-passer ouvre la liaison du personnel. La relève reste en quarantaine.',
  witness:
    'Les témoins décrivent une intrusion rachni après la séparation de la reine et de ses petits. Les voix venaient des galeries voisines.',
  records:
    'Le relevé associe la première alerte de contamination au transfert de la reine. Ses petits, privés de son chant, ont envahi la galerie.',
  relocated: 'La relève est arrivée au refuge séparé. La garde ouvre le passage vers Bénézia.',
  sheltered: 'La relève reste en liaison depuis le quartier isolé. La garde libère le passage vers Bénézia.',
};

// A historical route without a documented pass can still continue. Never
// replace an already heard Benezia conversation with a new prerequisite.
export function laboratoryPending(state) {
  const p = progress(state);
  return (
    active(state) &&
    !!p &&
    !finished(p) &&
    !state.missionDialogues?.benezia &&
    (p.security !== 'locked' || !!state.resolveNoveria?.pass)
  );
}
export function laboratoryPOIs(state) {
  return laboratoryPending(state)
    ? [{ ...station, label: 'Laboratoires · ' + steps[stepFor(progress(state))].label }]
    : [];
}
export function laboratoryObjective(state) {
  if (!laboratoryPending(state)) return '';
  const key = stepFor(progress(state));
  return {
    security: 'Contacter la sécurité au poste des laboratoires.',
    staff: 'Interroger le personnel en quarantaine au poste des laboratoires.',
    decision: 'Décider où accueillir le personnel isolé.',
  }[key];
}
export function investigateLaboratory(state, id, step, reply) {
  if (id !== station.id || !laboratoryPending(state)) return no('Ce poste est indisponible.');
  const at = state.position;
  if (!Number.isFinite(at?.x) || !Number.isFinite(at?.z) || Math.hypot(at.x - station.x, at.z - station.z) > 7)
    return no('Approchez du poste des laboratoires.');
  const p = progress(state);
  if (stepFor(p) !== step || !steps[step].choices.some((c) => c.id === reply)) return no('Cette étape a changé.');
  if (step === 'security') {
    p.security = reply;
    p.quarantine = 'held';
  } else if (step === 'staff') p.testimony = reply;
  else p.quarantine = reply;
  const next = normalizeLaboratory(p, state);
  return next ? { ok: true, progress: next, text: notes[reply] } : no('Dossier incomplet.');
}

export function openLaboratory(state, id, { speak, closeScreen, refreshResolve, addLog, getPosition, toast }) {
  if (!laboratoryPending(state) || id !== station.id) return false;
  function display() {
    if (!laboratoryPending(state)) return;
    const p = progress(state),
      step = stepFor(p),
      model = steps[step];
    const context = { conversationId: 'mission-laboratory', topicId: step };
    let used = false;
    const buttons = model.choices.map((c) => ({
      replyId: c.id,
      label: c.label,
      run: () => {
        if (used) return;
        const position = getPosition();
        const result = investigateLaboratory({ ...state, position }, id, step, c.id);
        if (!result.ok) return toast(result.reason, true);
        used = true;
        state.position = position;
        state.laboratory = result.progress;
        addLog(state, model.label, result.text);
        refreshResolve();
        if (!finished(result.progress)) return display();
        speak(
          model.speaker,
          result.text,
          [{ replyId: 'leave', label: 'Rejoindre les laboratoires.', run: closeScreen }],
          null,
          { ...context, topicId: 'complete' },
        );
      },
    }));
    buttons.push({
      replyId: 'leave',
      label: 'Revenir sur le terrain.',
      run: () => {
        used = true;
        closeScreen();
      },
    });
    const intro = step === 'staff' ? notes[p.security] : step === 'decision' ? notes[p.testimony] : '';
    speak(model.speaker, [intro, model.text].filter(Boolean).join(' '), buttons, null, context);
  }
  display();
  return true;
}

export function confrontationReady(state, id) {
  if (id !== BENEZIA && id !== SAREN) return true;
  const key = id === BENEZIA ? 'benezia' : 'saren';
  return (
    me1(state) &&
    state.zone === id.split(':')[0] &&
    !has(state.cleared, id) &&
    !has(state.completed, state.zone) &&
    !!normalizeMissionDialogues(state.missionDialogues, state)?.[key] &&
    (key !== 'benezia' || (!!progress(state) && !laboratoryPending(state)))
  );
}

// Use the battle actually being claimed. Earlier waves, a different opponent
// and a pending reply may never earn progression or trigger a debriefing.
export function confrontationWon(state, id, battle) {
  if (id !== BENEZIA && id !== SAREN) return true;
  if (!confrontationReady(state, id) || battle?.winner !== 'party' || !Array.isArray(battle.actors)) return false;
  const boss = battle.actors.find(
    (a) => a.team === 'enemy' && a.boss && a.sprite === (id === BENEZIA ? 'benezia' : 'saren-final'),
  );
  if (!boss || boss.hp !== 0) return false;
  return (
    id === SAREN ||
    (battle.bossPhases?.profileId === 'benezia' &&
      battle.bossPhases.bossId === boss.id &&
      battle.bossPhases.phaseIndex === 3)
  );
}

export function renderConfrontationJournal(state) {
  if (!me1(state)) return '';
  const p = progress(state),
    receipts = normalizeMissionDialogues(state.missionDialogues, state);
  let html = '';
  if (p && (laboratoryPending(state) || p.security !== 'locked')) {
    const lines = [
      p.security === 'undocumented' ? 'Ancienne enquête sans relevé de sécurité ni de quarantaine.' : notes[p.security],
      notes[p.testimony],
      notes[p.quarantine],
      laboratoryObjective(state),
    ].filter(Boolean);
    html += `<article class="journal-entry" data-lab-security="${p.security}" data-lab-quarantine="${p.quarantine}"><h3>Laboratoires · personnel</h3><p>${lines.join(' ')}</p></article>`;
  }
  if (receipts?.benezia) {
    const text = has(state.cleared, BENEZIA)
      ? 'Les données de la reine révèlent à Saren la position du relais Mu. Bénézia a décrit l’emprise exercée par son vaisseau.'
      : 'Entretien consigné. La confrontation avec la matriarche reste à terminer.';
    html += `<article class="journal-entry" data-confrontation="benezia"><h3>Novéria · Bénézia</h3><p>${text}</p></article>`;
  }
  html += renderPersuasionReport(state);
  if (receipts?.saren) {
    const result =
      receipts.saren === 'refused'
        ? 'Lien intact. Bouclier initial complet.'
        : 'Lien perturbé. Bouclier initial réduit de moitié.';
    const status = has(state.cleared, SAREN) ? 'Saren est vaincu.' : 'La rencontre finale reste à jouer.';
    html += `<article class="journal-entry" data-confrontation="saren"><h3>Citadelle · Saren</h3><p>${result} ${status}</p></article>`;
  }
  return html;
}
