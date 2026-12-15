import { persuasionRank } from './saren-persuasion.js';

const required = 8;
const has = (list, id) => Array.isArray(list) && list.includes(id);

// Wrex remains essential to staffing if neither Garrus nor Liara was recruited.
// After extraction, later visits may add Garrus and Thérum may add Liara.
// A Thérum completion prior to Virmire is still a provable contradiction.
export function wrexNeeded(state) {
  const chapters = state.completed;
  if (!has(chapters, 'virmire')) return !has(state.recruited, 'garrus') && !has(state.recruited, 'liara');
  return !has(chapters, 'therum') || chapters.indexOf('therum') > chapters.indexOf('virmire');
}

export function acceptsWrexOutcome(state, reply) {
  if (reply === 'fallen') return has(state.lost, 'wrex') && !wrexNeededBeforeExtraction(state);
  if (reply === 'short') return wrexNeeded(state);
  if (reply === 'family') return state.wrexMission.armor === 'returned';
  return ['charm', 'intimidate'].includes(reply) && persuasionRank(state, reply) >= required;
}

function wrexNeededBeforeExtraction(state) {
  if (!has(state.completed, 'virmire')) return wrexNeeded(state);
  // A later Garrus recruitment cannot be dated in early campaign saves.
  return wrexNeeded(state) && !has(state.recruited, 'garrus');
}

export function wrexConflictOptions(state) {
  const choices = [
    [
      'family',
      'Vous m’avez confié l’histoire de votre clan. Écoutez-moi.',
      'Vous m’avez ramené son armure alors que personne n’en avait plus rien à faire. Je n’oublie pas. Je vous suis, Shepard.',
      null,
      'Rendez son armure à Wrex à bord du Normandy avant le briefing.',
    ],
    [
      'charm',
      'Charme · Laissez vos enfants choisir leur clan.',
      'Des soldats élevés en cuve, avec Saren pour seul père… J’espérais mieux pour eux. On met fin à ça ensemble.',
      'paragon',
      `Charme ${persuasionRank(state, 'charm')}/${required}.`,
    ],
    [
      'intimidate',
      'Intimidation · Allez-vous vraiment servir Saren ?',
      'Je ne m’agenouille devant personne. Saren va l’apprendre.',
      'renegade',
      `Intimidation ${persuasionRank(state, 'intimidate')}/${required}.`,
    ],
  ];
  if (wrexNeeded(state))
    choices.push([
      'short',
      'Sans vous, qui couvrira notre retraite ?',
      'À quatre, on a déjà du mal à tenir nos positions. Je reste avec le commando. Mais je n’oublierai pas cette journée.',
    ]);
  return choices;
}
