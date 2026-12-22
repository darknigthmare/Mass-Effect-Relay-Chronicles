// The condensed campaign gives Shepard a separate pool for dialogue ranks.
// A point spent on a reply skill never consumes a combat or equipment rank.
const stats = { charm: 'Charme', intimidate: 'Intimidation' };
const skills = { appeal: 'charm', pressure: 'intimidate' };
const owns = (value, key) => value != null && Object.hasOwn(value, key);
const me1 = (state) =>
  !!state &&
  (!owns(state, 'mediaId') || state.mediaId === 'ME1') &&
  (!owns(state, 'periodId') || state.periodId === 'me1') &&
  (!owns(state, 'context') || (state.context?.mediaId === 'ME1' && state.context?.periodId === 'me1'));
const budget = (state) =>
  Number.isSafeInteger(state?.xp) && state.xp >= 0 ? Math.min(24, 4 + Math.floor(state.xp / 300)) : 0;
const cap = 12;
const virmireRanks = 7;
const finalRanks = 9;
const finalSteps = 3;
const CITADEL = 'citadel-finale:boss';
const VIRMIRE = 'virmire:boss';

export const createPersuasion = () => ({ version: 1, charm: 0, intimidate: 0, virmire: null, sequence: [] });

function atExtraction(state) {
  return (
    ['save-ashley', 'save-kaidan'].includes(state.resolveVirmire?.rescue) &&
    state.resolveVirmire.bombArmed === true &&
    state.cleared?.includes('virmire:encounter-2')
  );
}

export function normalizePersuasion(raw, state) {
  if (!me1(state) || !raw || typeof raw !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(raw)))
    return null;
  const copy = createPersuasion();
  if (Reflect.ownKeys(raw).length !== Object.keys(copy).length) return null;
  for (const key of Object.keys(copy)) {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    if (!field?.enumerable || !owns(field, 'value')) return null;
    copy[key] = field.value;
  }
  if (
    copy.version !== 1 ||
    !Object.keys(stats).every((skill) => Number.isInteger(copy[skill]) && copy[skill] >= 0 && copy[skill] <= cap) ||
    copy.charm + copy.intimidate > budget(state)
  )
    return null;
  const reply = copy.virmire;
  if (reply !== null) {
    if (typeof reply !== 'string' || !atExtraction(state)) return null;
    if (reply !== 'refused' && (!owns(skills, reply) || copy[skills[reply]] < virmireRanks)) return null;
  }
  const path = copy.sequence;
  if (
    !Array.isArray(path) ||
    Object.getPrototypeOf(path) !== Array.prototype ||
    path.length > finalSteps ||
    Reflect.ownKeys(path).length !== path.length + 1
  )
    return null;
  copy.sequence = [];
  for (let i = 0; i < path.length; i++) {
    const item = Object.getOwnPropertyDescriptor(path, i);
    if (!item?.enumerable || typeof item.value !== 'string') return null;
    const choice = item.value;
    if (choice === 'refused' ? i !== path.length - 1 : !owns(skills, choice) || copy[skills[choice]] < finalRanks)
      return null;
    copy.sequence.push(choice);
  }
  if (path.length) {
    if (
      !state.completed?.includes('ilos') ||
      !state.cleared?.includes('citadel-finale:encounter-1') ||
      !state.cleared.includes('citadel-finale:encounter-2')
    )
      return null;
    if (!finalReply(copy) && state.cleared.includes(CITADEL)) return null;
  }
  return copy;
}

export function persuasionRank(state, skill) {
  return typeof skill === 'string' && owns(stats, skill)
    ? (normalizePersuasion(state?.persuasion, state)?.[skill] ?? 0)
    : 0;
}

function training(state) {
  if (!me1(state) || state.ending || state.missionDialogues?.saren) return null;
  if (owns(state, 'persuasion')) return normalizePersuasion(state.persuasion, state);
  return createPersuasion();
}

export function trainPersuasion(state, skill) {
  if (typeof skill !== 'string' || !owns(stats, skill)) return false;
  const next = training(state);
  if (!next || next[skill] >= cap || next.charm + next.intimidate >= budget(state)) return false;
  next[skill]++;
  state.persuasion = next;
  return true;
}

export function renderPersuasion(state) {
  const progress = training(state);
  if (!progress) return '';
  const available = budget(state) - progress.charm - progress.intimidate;
  const rows = Object.entries(stats)
    .map(([skill, name]) => {
      const rank = progress[skill];
      const slots = Array.from({ length: cap }, (_, i) => `<i class="${i < rank ? 'filled' : ''}"></i>`).join('');
      return `<div class="persuasion-track" data-rank="${skill}">
      <div><strong>${name}</strong><span>${rank} / ${cap}</span></div>
      <span class="persuasion-slots" aria-hidden="true">${slots}</span>
      <button class="secondary" data-do="persuasion-train" data-id="${skill}" aria-label="Ajouter un rang de ${name}" ${rank >= cap || !available ? 'disabled' : ''}>${rank === cap ? 'Maximum' : '+ 1 rang'}</button>
    </div>`;
    })
    .join('');
  return `<section class="persuasion-panel" aria-label="Talents de persuasion">
    <div><div class="eyebrow">Persuasion · Shepard</div><h3>${available} point${available === 1 ? '' : 's'} disponible${available === 1 ? '' : 's'}</h3>
      <p>Quatre points au départ, puis un par niveau. Ces points sont réservés au dialogue. Chaque rang est définitif.</p></div>${rows}</section>`;
}

function finalReply(progress) {
  return progress.sequence.length === finalSteps || progress.sequence.at(-1) === 'refused'
    ? progress.sequence.at(-1)
    : null;
}

export function acceptsSarenReceipt(state, reply) {
  if (!owns(state, 'persuasion')) return true;
  const progress = normalizePersuasion(state.persuasion, state);
  return !!progress && finalReply(progress) === reply;
}

export function persuasionReport(state) {
  const progress = normalizePersuasion(state?.persuasion, state);
  if (
    !progress ||
    (!progress.virmire && !progress.sequence.length) ||
    finalReply(progress) !== state.missionDialogues?.saren
  )
    return null;
  return { virmire: progress.virmire, sequence: progress.sequence, final: finalReply(progress) };
}

const method = { appeal: 'Charme', pressure: 'Intimidation', refused: 'Dialogue interrompu' };
export function renderPersuasionReport(state) {
  const report = persuasionReport(state);
  if (!report) return '';
  const first = report.virmire
    ? `<p>Virmire · ${report.virmire === 'refused' ? 'Aucun doute exprimé.' : method[report.virmire] + ' · Saren a hésité.'}</p>`
    : '';
  const last = report.sequence.length
    ? `<p>Citadelle · ${report.sequence.map((step) => method[step]).join(' → ')}. ${!report.final ? 'Échange en cours.' : report.final === 'refused' ? 'Lien intact.' : 'Lien perturbé.'}</p>`
    : '';
  return `<section class="decision-report" aria-label="Persuasion de Saren"><h3>Persuasion de Saren</h3>${first}${last}</section>`;
}

// Questions are optional. Only explicit appeals count, once per round.
// The Virmire encounter stays mandatory even when Saren begins to doubt.
const first = {
  title: 'Virmire · La voix de Saren',
  text: 'Sovereign a transmis sa décision aux geth. Il me laisse le choix de la méthode. Vous appelez ça de l’endoctrinement ?',
  question: 'Qui vous a demandé d’épargner cette base ?',
  detail:
    'C’était mon idée. Je me souviens de la salle où je l’ai décidé. Il y avait une carte sur le mur… La même carte que sur son pont.',
  appeal: [
    'Vous avez le droit de changer d’avis.',
    'J’ai changé de plan ce matin. Les geth ont suivi le premier ordre. Pourquoi ?',
  ],
  pressure: ['Donnez un contre-ordre. Voyons qui ils écoutent.', 'J’ai déjà essayé. Ils ont continué à transmettre.'],
  refused: ['La navette arrive. Écartez-vous.', 'Le Normandy arrivera trop tard.'],
};
const rounds = [
  {
    text: 'La tour a reçu ma signature trois fois. Chaque fois, le relais obéit avant que je parle.',
    question: 'Avez-vous gardé les heures de transmission ?',
    detail:
      'Oui. Le dernier signal est parti pendant que je vous attendais. Je n’avais pas encore choisi la fréquence.',
    appeal: [
      'Quel ordre auriez-vous voulu donner ?',
      'Faire demi-tour. Une fois, au moins, pour voir si le vaisseau me suivrait.',
    ],
    pressure: [
      'Votre signature lui suffit. Il se passe déjà de vous.',
      'Il aura encore besoin de moi pour le dernier verrou.',
    ],
  },
  {
    text: 'Mes implants répètent la même consigne. Si je m’arrête, tous ceux qui ont coopéré avec moi seront condamnés.',
    question: 'Que leur avez-vous promis ?',
    detail: 'Un passage pour leurs familles. J’avais dressé une liste de noms. Il m’a rendu une liste de numéros.',
    appeal: [
      'Pour quelle famille avez-vous pris ce risque ?',
      'Le premier nom… Je l’ai effacé moi-même. Je croyais les protéger.',
    ],
    pressure: ['Demandez-lui de citer un seul de ces noms.', 'Pas de réponse. Il sait pourtant que je l’entends.'],
  },
  {
    text: 'Le verrou attend. J’ai quelques secondes avant la prochaine impulsion.',
    question: 'Que pouvez-vous encore contrôler ?',
    detail: 'Il a pris le relais de mes implants. Mais je commande encore une fraction du réseau de la tour.',
    appeal: ['Utilisez ce temps pour les laisser partir.', 'Je peux encore décider de ça. Je coupe la liaison.'],
    pressure: ['Retirez votre signature. Maintenant.', 'Cet ordre, c’est moi qui le donne. Liaison coupée.'],
  },
];

export function sarenDialogue(state, id) {
  const opening = id === VIRMIRE;
  if (
    ![VIRMIRE, CITADEL].includes(id) ||
    state?.zone !== id.split(':')[0] ||
    state.cleared?.includes(id) ||
    state.completed?.includes(state.zone)
  )
    return null;
  const p = normalizePersuasion(state.persuasion, state);
  if (!p || finalReply(p)) return null;
  if (opening) {
    if (!atExtraction(state) || p.virmire) return null;
  } else if (
    !state.completed?.includes('ilos') ||
    !state.cleared?.includes('citadel-finale:encounter-1') ||
    !state.cleared.includes('citadel-finale:encounter-2')
  )
    return null;
  const turn = p.sequence.length;
  const row = opening ? first : rounds[turn];
  const required = opening ? virmireRanks : finalRanks;
  const remembered =
    p.virmire === 'appeal'
      ? 'Sur Virmire, vous me disiez que je pouvais encore changer d’avis. '
      : p.virmire === 'pressure'
        ? 'J’ai essayé votre contre-ordre, sur Virmire. Aucun geth n’a bougé. '
        : '';
  const echo = opening ? '' : turn ? rounds[turn - 1][p.sequence[turn - 1]][1] + ' ' : remembered;
  const stage = opening ? '' : `${turn + 1}/${finalSteps} · `;
  const [label, text] = row.refused || ['Arrêtons de négocier.', 'Vous ne m’avez pas convaincu. Je maintiens le lien.'];
  return {
    key: opening ? 'saren-virmire' : 'saren',
    turn,
    title: row.title || 'Citadelle · Le dernier échange',
    speaker: 'Saren Arterius',
    text: stage + echo + row.text,
    question: row.question,
    detail: row.detail,
    choices: [
      ...Object.entries(skills).map(([replyId, skill]) => ({
        replyId,
        label: stats[skill] + ' · ' + row[replyId][0],
        text: row[replyId][1],
        tone: skill === 'charm' ? 'paragon' : 'renegade',
        disabled: p[skill] < required,
        reason: `${stats[skill]} ${p[skill]}/${required}. Depuis le terrain, ouvrez Pause puis Talents.`,
      })),
      { replyId: 'refused', label, text, disabled: false },
    ],
  };
}

export function answerSaren(state, id, reply) {
  const scene = sarenDialogue(state, id);
  const choice = scene?.choices.find((c) => c.replyId === reply && !c.disabled);
  if (!choice) return null;
  const p = normalizePersuasion(state.persuasion, state);
  const opening = id === VIRMIRE;
  if (opening) p.virmire = reply;
  else p.sequence.push(reply);
  const ending = finalReply(p);
  const pending = !opening && !ending;
  const points = reply === 'refused' || pending ? 0 : opening ? 2 : reply === 'appeal' ? 24 : 25;
  const stat = reply === 'appeal' ? 'paragon' : 'renegade';
  const gain = points ? ` +${points} en ${stat === 'paragon' ? 'Conciliation' : 'Pragmatisme'}.` : '';
  const outcome = opening
    ? points
      ? 'Le doute s’installe. Saren reste hostile.'
      : 'Saren maintient sa position.'
    : pending
      ? ''
      : points
        ? 'Lien perturbé. L’enveloppe synthétique commence avec la moitié de son bouclier.'
        : 'Lien intact. L’enveloppe synthétique garde son bouclier complet.';
  return {
    persuasion: p,
    turn: scene.turn,
    pending,
    stat,
    points,
    ending,
    answer: choice.text,
    note: outcome + gain,
    title: scene.title,
    log: [choice.label, choice.text, outcome + gain].filter(Boolean).join(' '),
  };
}
