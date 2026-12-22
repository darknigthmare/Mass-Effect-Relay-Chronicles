import { CREW } from './game-data.js';
import { virmireReport } from './resolve-virmire.js';

// Preserve the chapter's existing rescue decision. Only the route and the
// response are new. The squad, casualty and passenger never have a second owner.
export const createDepartures = () => ({ version: 1, extraction: null, blockade: null });
const routes = {
  extraction: {
    coast: [
      'Suivre le littoral.',
      'Littoral',
      'La brume couvre la côte. Je repère la balise au ras des vagues. La rampe est ouverte.',
    ],
    ridge: [
      'Passer par la crête.',
      'Crête',
      'La crête est dégagée. J’ai le visuel sur la balise. On se pose pour quelques secondes.',
    ],
  },
  blockade: {
    port: [
      'Demander à Anderson de rejoindre le contrôle portuaire.',
      'Contrôle portuaire',
      'Le chef de quart vient de relire la consigne avec moi. Il peut nous transférer vers une autre aire. Les amarres sont libres.',
    ],
    office: [
      'Laisser Anderson plaider votre cause auprès d’Udina.',
      'Bureau d’Udina',
      'Udina refuse de signer. J’inscris ma propre délégation au registre. S’il veut des comptes, il viendra me voir. Le passage est libre.',
    ],
  },
};
const replies = {
  extraction: {
    roll: [
      'Faire l’appel avant de repartir.',
      'Appel effectué',
      'J’ai vérifié les noms avec le pilote. Il reste une place vide. On peut y aller.',
    ],
    care: [
      'Prévenir l’infirmerie.',
      'Équipe médicale avertie',
      'L’équipe médicale nous attend à l’arrivée. Je peux marcher, commandant. Je reste avec vous.',
    ],
  },
  blockade: {
    signed: [
      'Assumer la décision dans le journal de bord.',
      'Déclaration signée',
      'Votre déclaration figure au registre. Au retour, on devra expliquer notre décision à deux.',
    ],
    protect: [
      'Demander à Joker de couvrir les civils du quai.',
      'Personnel du quai protégé',
      'Fin de quart confirmée. Tous les civils sont à l’abri et leurs noms restent hors du rapport de vol.',
    ],
  },
};
const exact = (v, keys) =>
  v &&
  typeof v === 'object' &&
  !Array.isArray(v) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(v)) &&
  Reflect.ownKeys(v).length === keys.length &&
  keys.every((k) => {
    const descriptor = Object.getOwnPropertyDescriptor(v, k);
    return descriptor?.enumerable && Object.hasOwn(descriptor, 'value');
  });
const known = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
const done = (state, key) => state.completed.includes(key);
const scoped = (state) =>
  state &&
  Array.isArray(state.completed) &&
  Array.isArray(state.cleared) &&
  Array.isArray(state.party) &&
  Array.isArray(state.recruited) &&
  Array.isArray(state.lost) &&
  (!Object.hasOwn(state, 'mediaId') || state.mediaId === 'ME1') &&
  (!Object.hasOwn(state, 'periodId') || state.periodId === 'me1') &&
  (!Object.hasOwn(state, 'context') ||
    (state.context?.mediaId === 'ME1' &&
      state.context.periodId === 'me1' &&
      (!Object.hasOwn(state.context, 'galaxy') || state.context.galaxy === 'milky-way')));

function manifest(state) {
  if (!scoped(state) || !done(state, 'virmire') || !state.cleared.includes('virmire:boss')) return null;
  const report = virmireReport(state);
  if (
    !['ashley', 'kaidan'].includes(report.survivor) ||
    report.rescue !== state.choices?.virmire ||
    !state.recruited.includes(report.survivor) ||
    state.lost.includes(report.survivor) ||
    !state.lost.includes(report.lost) ||
    !state.party.includes('shepard') ||
    state.party.some((id) => state.lost.includes(id)) ||
    new Set(state.party).size !== state.party.length
  )
    return null;
  return report;
}
const eligible = (state, key) =>
  !!manifest(state) &&
  (key === 'extraction' ||
    (key === 'blockade' &&
      state.flags?.spectre === true &&
      ['citadel', 'therum', 'feros', 'noveria'].every((z) => done(state, z))));
const origins = { extraction: 'virmire', blockade: 'normandy' };
export const destinations = { extraction: 'normandy', blockade: 'ilos' };
const unfinished = (entry) => entry && entry.reaction === null;
export const pendingDeparture = (state) =>
  Object.keys(origins).find((key) => unfinished(state?.departures?.[key])) ?? null;

export function normalizeDepartures(raw, state) {
  if (raw === undefined) return createDepartures();
  if (!exact(raw, ['version', 'extraction', 'blockade']) || raw.version !== 1) return null;
  const clean = createDepartures();
  for (const key of Object.keys(origins)) {
    const entry = raw[key];
    if (entry === null) continue;
    if (
      !eligible(state, key) ||
      !exact(entry, ['method', 'reaction']) ||
      (entry.method !== null && !known(routes[key], entry.method)) ||
      (entry.reaction !== null && (!entry.method || !known(replies[key], entry.reaction)))
    )
      return null;
    if (
      unfinished(entry) &&
      (state.zone !== origins[key] ||
        state.ending ||
        state.story?.visitedZones?.includes('ilos') ||
        state.dialogueResume)
    )
      return null;
    clean[key] = { ...entry };
  }
  if (unfinished(raw.extraction) && raw.blockade) return null;
  return clean;
}

export function beginDeparture(state, key) {
  if (
    !known(origins, key) ||
    !eligible(state, key) ||
    state.zone !== origins[key] ||
    state.ending ||
    state.story?.visitedZones?.includes('ilos') ||
    done(state, 'ilos') ||
    state.dialogueResume
  )
    return false;
  const current = normalizeDepartures(state.departures, state);
  if (!current || current[key] || pendingDeparture(state)) return false;
  current[key] = { method: null, reaction: null };
  state.departures = current;
  return true;
}

export function answerDeparture(state, key, step, choice) {
  if (!known(origins, key) || pendingDeparture(state) !== key) return false;
  const next = normalizeDepartures(state.departures, state);
  if (
    !next ||
    step !== (next[key].method === null ? 'method' : 'reaction') ||
    !known(step === 'method' ? routes[key] : replies[key], choice)
  )
    return false;
  next[key][step] = choice;
  state.departures = next;
  return true;
}

export function departureModel(state, key) {
  if (!known(origins, key)) return null;
  const entry = normalizeDepartures(state?.departures, state)?.[key];
  if (!entry) return null;
  const report = manifest(state);
  const extracting = key === 'extraction';
  const passenger = CREW[report.survivor].name;
  const location =
    { 'aa-tower': 'la tour', bomb: 'la plateforme' }[report.extractionSite] || 'la zone de rendez-vous';
  const method = routes[key][entry.method],
    reaction = replies[key][entry.reaction];
  const step = reaction ? 'ready' : method ? 'reaction' : 'method';
  const choices =
    step === 'ready'
      ? []
      : Object.entries(step === 'method' ? routes[key] : replies[key]).map(([id, [label]]) => ({
          id,
          label,
        }));
  const title = extracting ? 'Virmire · Extraction' : 'Citadelle · Blocus';
  const intro = extracting
    ? `Saren se replie. Je capte ${passenger} près de ${location}. Deux couloirs restent ouverts. Lequel je prends ?`
    : 'Le Conseil retient le Normandy à quai. Chaque minute nous éloigne de Saren. Je peux défendre notre départ au contrôle du port ou aller voir Udina. À vous de choisir.';
  const confirmation = extracting
    ? ''
    : ' ' +
      (entry.method === 'port'
        ? 'Le contrôle nous transfère sur la voie de service.'
        : 'La dérogation d’Anderson vient de passer.');
  return {
    key,
    step,
    title,
    choices,
    method: entry.method,
    methodLabel: method?.[1],
    reactionLabel: reaction?.[1],
    speaker: extracting ? (reaction ? passenger : 'Joker') : reaction ? 'Joker' : 'Capitaine Anderson',
    portrait: extracting ? (reaction ? report.survivor : 'joker') : reaction ? 'joker' : 'anderson',
    text: reaction ? reaction[2] + confirmation : method ? method[2] : intro,
    summary: extracting ? `${passenger} · ${location}` : 'Normandy · Autorisation de départ',
  };
}
