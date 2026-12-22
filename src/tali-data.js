// Optional ME1 retrieval. These are local first-contact recordings, never
// Tali's proof against Saren or a substitute receipt for a campaign battle.
import { fieldCampaign } from './eden-quay.js';
import { getLevelLayout } from './level-layout-data.js';

export const TALI_SITES = Object.freeze({
  therum: {
    name: 'Thérum',
    place: 'Raffinerie',
    clue: 'La pompe de la raffinerie envoie une impulsion grave, puis deux aiguës. Les geth ont répondu dans l’ordre inverse.',
    signals: ['Grave · Aigu · Aigu', 'Aigu · Aigu · Grave', 'Aigu · Grave · Aigu'],
    answer: 1,
    recovered: 'Les geth se calent sur la cadence des machines. Personne à la raffinerie ne les aurait entendus.',
  },
  feros: {
    name: 'Féros',
    place: 'Voie aérienne',
    clue: 'Le relais de la voie aérienne répète deux fois la même paire de notes. Chaque paire commence par une note aiguë.',
    signals: ['Aigu · Grave · Aigu · Grave', 'Grave · Aigu · Grave · Aigu', 'Aigu · Grave · Grave · Aigu'],
    answer: 0,
    recovered: 'Vous entendez la seconde paire ? C’est une autre unité, de l’autre côté du pont. Elles se relayaient.',
  },
  noveria: {
    name: 'Novéria',
    place: 'Garage',
    clue: 'Le moteur de la porte du garage émet trois notes graves. La réponse geth reprend la première et la dernière, avec un silence entre les deux.',
    signals: ['Silence · Grave · Grave', 'Grave · Grave · Grave', 'Grave · Silence · Grave'],
    answer: 2,
    recovered: 'Dans le silence, une autre unité aurait pu répondre. Ces intervalles nous donnent la taille du groupe.',
  },
});

export const TALI_DECISIONS = Object.freeze({
  shared: {
    label: 'Confier une copie à Tali',
    relationship: 'Confiance renforcée',
    response:
      'Je mettrai votre nom à côté du mien sur le relevé. Quand mon père lira les deux signatures, il comprendra que je ne suis plus seule à écouter.',
  },
  withheld: {
    label: 'Garder les données à bord',
    relationship: 'Réserve sur le partage',
    response:
      'J’avais déjà préparé le message pour le Rayya. Il faudra que je trouve autre chose à rapporter. Les relevés resteront dans les archives du Normandy.',
  },
});

const has = (list, key) => Array.isArray(list) && list.includes(key);
const eligible = (state) =>
  fieldCampaign(state) && has(state.completed, 'citadel') && has(state.recruited, 'tali') && !has(state.lost, 'tali');
const secured = (state, id) => has(state.story?.visitedZones, id) && has(state.cleared, id + ':encounter-1');
const exchanges = (state) => state.companionBonds?.events?.filter((e) => e.companion === 'tali').length ?? 0;
const plainField = (value, key) => {
  const d = Object.getOwnPropertyDescriptor(value, key);
  return d?.enumerable && Object.hasOwn(d, 'value') ? d.value : undefined;
};

// Absent is an untouched legacy campaign. A present record must match
// real visits and victories, including after the Normandy has left the sector.
export function validTaliData(raw, state) {
  if (
    !eligible(state) ||
    !raw ||
    typeof raw !== 'object' ||
    ![null, Object.prototype].includes(Object.getPrototypeOf(raw)) ||
    Reflect.ownKeys(raw).length !== 3
  )
    return false;
  const fragments = plainField(raw, 'fragments'),
    choice = plainField(raw, 'choice'),
    after = plainField(raw, 'after');
  if (
    !Array.isArray(fragments) ||
    Object.getPrototypeOf(fragments) !== Array.prototype ||
    fragments.length > 2 ||
    Reflect.ownKeys(fragments).length !== fragments.length + 1
  )
    return false;
  const seen = new Set();
  for (let i = 0; i < fragments.length; i++) {
    const id = plainField(fragments, i);
    if (typeof id !== 'string' || !Object.hasOwn(TALI_SITES, id) || seen.has(id) || !secured(state, id)) return false;
    seen.add(id);
  }
  if (choice === null) return after === null;
  return (
    fragments.length === 2 &&
    typeof choice === 'string' &&
    Object.hasOwn(TALI_DECISIONS, choice) &&
    Number.isSafeInteger(after) &&
    after >= 0 &&
    after <= exchanges(state)
  );
}

export function taliDataReport(state) {
  const progress = state?.taliData;
  if (!progress?.choice || !validTaliData(progress, state)) return null;
  const { choice, fragments } = progress;
  return {
    choice,
    sharedWithTali: choice === 'shared',
    sources: [...fragments],
    relationship: TALI_DECISIONS[choice].relationship,
  };
}

export function taliDataExchange(state) {
  const report = taliDataReport(state);
  if (!report) return null;
  const { label, response } = TALI_DECISIONS[report.choice];
  return { id: 'pilgrimage-' + report.choice, label, response, relationship: report.relationship };
}

export function taliDataStage(state) {
  if (!eligible(state) || state.inCombat || state.battle || state.ending) return null;
  if (!Object.hasOwn(state, 'taliData')) return state.zone === 'normandy' ? 'offer' : null;
  if (!validTaliData(state.taliData, state)) return null;
  if (state.taliData.choice) return state.zone === 'normandy' ? 'review' : null;
  return state.taliData.fragments.length === 2 ? 'delivery' : 'collect';
}

export function taliDataPOIs(state) {
  if (
    taliDataStage(state) !== 'collect' ||
    !Object.hasOwn(TALI_SITES, state.zone) ||
    !secured(state, state.zone) ||
    state.taliData.fragments.includes(state.zone)
  )
    return [];
  const zone = state.zone;
  const contact = getLevelLayout(zone).pois['encounter-1'];
  return [
    { id: 'tali-data:' + zone, zone, x: contact.x + 3.6, z: contact.z, label: 'Tali · Écho geth', taliData: true },
  ];
}

export function beginTaliData(state) {
  if (taliDataStage(state) !== 'offer') return false;
  state.taliData = { fragments: [], choice: null, after: null };
  return true;
}

export function collectTaliFragment(state, poi, position, signal) {
  const [site] = taliDataPOIs(state);
  const close = (a, b, limit) =>
    [a?.x, a?.z, b?.x, b?.z].every(Number.isFinite) && Math.hypot(a.x - b.x, a.z - b.z) < limit;
  // setOperationPOIs may shift the anchor around occupied spots by up to 7.2 m.
  if (
    !site ||
    !poi?.taliData ||
    site.id !== poi.id ||
    site.zone !== poi.zone ||
    !close(poi, site, 7.201) ||
    !close(position, poi, 2.65)
  )
    return 'unavailable';
  if (!Number.isInteger(signal) || signal < 0 || signal >= TALI_SITES[site.zone].signals.length) return 'unavailable';
  if (signal !== TALI_SITES[site.zone].answer) return 'mismatch';
  state.taliData = { ...state.taliData, fragments: [...state.taliData.fragments, site.zone] };
  return 'collected';
}

export function answerTaliData(state, choice) {
  if (
    state?.zone !== 'normandy' ||
    taliDataStage(state) !== 'delivery' ||
    typeof choice !== 'string' ||
    !Object.hasOwn(TALI_DECISIONS, choice)
  )
    return false;
  state.taliData = { ...state.taliData, choice, after: exchanges(state) };
  return true;
}
