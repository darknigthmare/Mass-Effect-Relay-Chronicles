import { STORY_CONVERSATIONS } from './story-data.js';
import { getResolveVirmireAwayCrew } from './resolve-virmire.js';
import { BOND_EXCHANGES } from './companion-bond-data.js';

const ACTIONS = {
  '': [{ id: 'friendship', label: 'Consigner mon amitié', next: 'friendship' }],
  friendship: [
    { id: 'romantic-interest', label: 'Consigner mon intérêt romantique', next: 'romantic-interest' },
    { id: 'clear', label: 'Effacer ma note', next: '' },
  ],
  'romantic-interest': [{ id: 'withdraw', label: 'Retirer mon intérêt romantique', next: 'friendship' }],
};

const LABELS = { friendship: 'Amitié', 'romantic-interest': 'Intérêt romantique de Shepard' };
const has = (array, value) => Array.isArray(array) && array.includes(value);

function campaign(state) {
  if (!state || (Object.hasOwn(state, 'mediaId') && state.mediaId !== 'ME1')
    || (Object.hasOwn(state, 'periodId') && state.periodId !== 'me1')) return false;
  if (!Object.hasOwn(state, 'context')) return true;
  const context = state.context;
  return (fields(context, ['mediaId', 'periodId'])
    || fields(context, ['mediaId', 'periodId', 'galaxy']) && context.galaxy === 'milky-way')
    && context.mediaId === 'ME1' && context.periodId === 'me1';
}

export function getCompanionExchanges(state, id) {
  if (typeof id !== 'string' || !Object.hasOwn(STORY_CONVERSATIONS, id) || STORY_CONVERSATIONS[id].companion !== id) return [];
  return STORY_CONVERSATIONS[id].topics
    .filter(topic => has(state?.story?.heard, `${id}:${topic.id}`))
    .map(topic => ({ id: topic.id, label: topic.label }));
}

function hasHistory(state, id) {
  return campaign(state) && has(state.recruited, id) && getCompanionExchanges(state, id).length > 0;
}

function canEdit(state, id) {
  return hasHistory(state, id) && state.zone === 'normandy' && !state.ending
    && !has(state.lost, id) && !getResolveVirmireAwayCrew(state).includes(id);
}

/** Keep notes for companions previously met, even when they can no longer be reached. */
export function normalizeCompanionRelations(raw, state) {
  if (raw === undefined) return {};
  if (!raw || typeof raw !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return null;
  const result = {};
  for (const key of Reflect.ownKeys(raw)) {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    if (typeof key !== 'string' || !field.enumerable || !Object.hasOwn(field, 'value') || typeof field.value !== 'string'
      || !Object.hasOwn(LABELS, field.value) || !hasHistory(state, key)) return null;
    result[key] = field.value;
  }
  return result;
}

export function getCompanionNote(state, id, { editable = false } = {}) {
  const stored = campaign(state) && typeof id === 'string' && Object.hasOwn(state.companionRelations || {}, id) ? state.companionRelations[id] : '';
  const stage = typeof stored === 'string' && Object.hasOwn(LABELS, stored) ? stored : '';
  const actions = editable && canEdit(state, id) ? ACTIONS[stage] : [];
  return {
    stage,
    label: stage ? LABELS[stage] : null,
    actions: actions.map(({ id: actionId, label }) => ({ id: actionId, label })),
  };
}

export function changeCompanionNote(state, id, actionId) {
  const notes = normalizeCompanionRelations(state?.companionRelations, state);
  if (!notes || !canEdit(state, id)) return { ok: false, reason: 'Cette note se modifie à bord, après un échange avec un équipier disponible.' };
  const selected = ACTIONS[notes[id] || ''].find(action => action.id === actionId);
  if (!selected) return { ok: false, reason: 'Ce choix n’est pas disponible à cette étape.' };
  if (selected.next) notes[id] = selected.next;
  else delete notes[id];
  state.companionRelations = notes;
  return { ok: true, stage: selected.next };
}

// Reciprocal conversations have a separate, ordered history. The private
// notes above never participate in an invitation or a decision.
const BOND_STAGES = {
  befriend: 'friends', 'stay-friends': 'platonic', invite: 'invited',
  accept: 'partners', decline: 'platonic', end: 'ended',
};
const BOND_LABELS = {
  none: 'Faire connaissance', friends: 'Amitié partagée', invited: 'Invitation en attente',
  platonic: 'Amitié confirmée', partners: 'En couple', ended: 'Relation terminée',
};
const ROUTES = { kaidan: ['female'], ashley: ['male'], liara: ['male', 'female'] };
const INVESTIGATIONS = ['therum', 'feros', 'noveria'];
const own = (value, key) => Object.hasOwn(value, key);
const known = id => typeof id === 'string' && own(BOND_EXCHANGES, id);
const compatible = (id, profile) => ROUTES[id]?.includes(profile) ?? false;
const fail = reason => ({ ok: false, reason });

export function createCompanionBonds() { return { version: 1, events: [] }; }

function fields(value, names) {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))
    || Reflect.ownKeys(value).length !== names.length) return false;
  return names.every(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor?.enumerable && own(descriptor, 'value');
  });
}

function campaignCrew(state, id) {
  return campaign(state) && known(id) && has(state.recruited, id);
}

function aliveAt(state, id, chapters) {
  return !has(state.lost, id) || (['ashley', 'kaidan'].includes(id) && has(state.completed, 'virmire')
    && !chapters.includes('virmire'));
}

// A later topic must not serve as the basis for a friendship supposedly
// formed before the chapter which unlocked it.
function validExchange(state, id, topic, chapters) {
  if (!getCompanionExchanges(state, id).some(entry => entry.id === topic)) return false;
  if (['tali', 'garrus', 'wrex'].includes(id) && !chapters.includes('eden-prime')) return false;
  if (id === 'liara' && !chapters.includes('therum')) return false;
  if (id === 'ashley' && !state.flags?.jenkinsLost) return false;
  const gate = STORY_CONVERSATIONS[id].topics.find(item => item.id === topic).gate;
  if (!gate) return true;
  if (gate === 'garrus-advice') return ['procedure', 'results'].includes(state.story.choices['garrus:procedure']);
  return gate.startsWith('after-') && chapters.includes(gate.slice(6));
}

function romanceBlock(state, records, id, chapters, profile) {
  if (!compatible(id, profile)) return 'Ce parcours permet de construire une amitié avec cet équipier.';
  if (!chapters.includes('citadel') || !INVESTIGATIONS.some(zone => chapters.includes(zone)))
    return 'Une invitation sera possible après votre première enquête à la tête du Normandy.';
  for (const [other, record] of records) {
    if (other !== id && aliveAt(state, other, chapters) && ['invited', 'partners'].includes(record.stage))
      return record.stage === 'invited' ? 'Répondez d’abord à l’invitation en attente.'
        : 'Vous êtes déjà en couple. Un autre rendez-vous ne peut pas commencer en parallèle.';
  }
  return null;
}

// Live offers and save validation must agree, including when replaying
// earlier decisions made while an officer now deceased was still on board.
function optionsAt(state, records, id, chapters, profile) {
  const record = records.get(id);
  if (!record) return { ids: ['befriend'] };
  if (record.stage === 'invited') return { ids: ['accept', 'decline'] };
  if (record.stage === 'partners') return { ids: ['end'] };
  if (record.stage !== 'friends') return { ids: [] };
  if (chapters.length <= record.since) return {
    ids: [], reason: chapters.includes('ilos') ? 'Aucune nouvelle étape à bord avant la fin de la campagne.'
      : 'Terminez une nouvelle mission, puis retrouvez cet équipier à bord.',
  };
  const reason = romanceBlock(state, records, id, chapters, profile);
  return { ids: reason ? ['stay-friends'] : ['invite', 'stay-friends'], reason };
}

function readBonds(raw, state) {
  if (!campaign(state) || !Array.isArray(state.completed)) return null;
  const data = createCompanionBonds(), records = new Map();
  if (raw === undefined) return { data, records };
  if (!fields(raw, ['version', 'events']) || raw.version !== data.version || !Array.isArray(raw.events)
    || Object.getPrototypeOf(raw.events) !== Array.prototype || raw.events.length > Object.keys(BOND_EXCHANGES).length * 4
    || Reflect.ownKeys(raw.events).length !== raw.events.length + 1) return null;
  let last = 0;
  for (let index = 0; index < raw.events.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(raw.events, index);
    if (!descriptor?.enumerable || !own(descriptor, 'value')) return null;
    const event = descriptor.value;
    const action = event && typeof event === 'object' && Object.getOwnPropertyDescriptor(event, 'action')?.value;
    if (typeof action !== 'string' || !own(BOND_STAGES, action)) return null;
    const keys = ['companion', 'action', 'after'];
    if (action === 'befriend') keys.push('topic');
    if (action === 'invite') keys.push('profile');
    if (!fields(event, keys)) return null;
    const { companion: id, after } = event;
    if (!campaignCrew(state, id) || !Number.isSafeInteger(after) || after < last || after > state.completed.length) return null;
    const chapters = state.completed.slice(0, after);
    if (chapters.includes('citadel-finale') || !aliveAt(state, id, chapters)) return null;
    if (action === 'befriend' && !validExchange(state, id, event.topic, chapters)) return null;
    if (!optionsAt(state, records, id, chapters, event.profile).ids.includes(action)) return null;
    const previous = records.get(id);
    records.set(id, {
      stage: BOND_STAGES[action],
      since: previous?.since ?? after,
      profile: action === 'invite' ? event.profile : previous?.profile,
    });
    data.events.push({ ...event });
    last = after;
  }
  return { data, records };
}

export function normalizeCompanionBonds(raw, state) {
  try { return readBonds(raw, state)?.data ?? null; }
  catch { return null; }
}

function currentBonds(state) {
  if (!state) return null;
  const descriptor = Object.getOwnPropertyDescriptor(state, 'companionBonds');
  if (descriptor && (!descriptor.enumerable || !own(descriptor, 'value') || descriptor.value === undefined)) return null;
  return readBonds(descriptor?.value, state);
}

function availability(state, id) {
  if (has(state.lost, id)) return 'lost';
  if (getResolveVirmireAwayCrew(state).includes(id)) return 'away';
  if (state.ending) return 'closed';
  return state.zone === 'normandy' && !state.inCombat && !state.battle ? 'available' : 'field';
}

function unavailableReason(status, stage) {
  if (status === 'lost') {
    if (stage === 'partners') return 'Votre partenaire a perdu la vie sur Virmire. Vos échanges restent dans le dossier.';
    if (stage === 'invited') return 'Cette invitation restera sans réponse. Les échanges avant la perte sur Virmire sont conservés.';
    return 'Après la perte sur Virmire, seuls les souvenirs de vos échanges restent accessibles.';
  }
  if (status === 'away') return 'Cette affectation à une autre équipe suspend les échanges à bord.';
  if (status === 'closed') return 'La campagne est terminée. Les échanges sont conservés.';
  if (status === 'field') return 'Les conversations personnelles ont lieu à bord du Normandy, hors combat.';
  return null;
}

export function getCompanionBond(state, id, { editable = false } = {}) {
  if (!campaignCrew(state, id)) return null;
  const current = currentBonds(state);
  if (!current) return null;
  const { data, records } = current;
  const record = records.get(id), stage = record?.stage ?? 'none';
  const status = availability(state, id);
  const history = data.events.filter(event => event.companion === id).map(({ action }) => {
    const { label, response } = BOND_EXCHANGES[id][action];
    return { id: action, label, response };
  });
  const eligible = compatible(id, record?.profile ?? state.appearance);
  let reason = unavailableReason(status, stage), ids = [];
  if (!reason && !hasHistory(state, id)) reason = 'Abordez d’abord un sujet avec cet équipier à bord du Normandy.';
  if (!reason) {
    const options = optionsAt(state, records, id, state.completed, state.appearance);
    reason = options.reason ?? null;
    ids = options.ids;
  }
  const actions = editable ? ids.map(action => {
    const { label, prompt } = BOND_EXCHANGES[id][action];
    return { id: action, label, prompt };
  }) : [];
  const label = status === 'lost' ? stage === 'partners' ? 'En deuil' : 'En mémoire' : BOND_LABELS[stage];
  return { stage, label, status, eligible, reason, history, actions };
}

export function changeCompanionBond(state, id, actionId) {
  const view = getCompanionBond(state, id, { editable: true });
  if (!view?.actions.some(entry => entry.id === actionId))
    return fail(view?.reason || 'Ce choix ne correspond plus à votre relation.');
  const event = { companion: id, action: actionId, after: state.completed.length };
  if (actionId === 'befriend') event.topic = getCompanionExchanges(state, id)[0].id;
  // The workshop can change appearance later. Only the invitation records
  // the profile that qualified for its route, never a permanent avatar lock.
  if (actionId === 'invite') event.profile = state.appearance;
  const next = currentBonds(state).data;
  next.events.push(event);
  const checked = normalizeCompanionBonds(next, state);
  if (!checked) return fail('La progression de cette relation est incohérente.');
  state.companionBonds = checked;
  return { ok: true, stage: BOND_STAGES[actionId], response: BOND_EXCHANGES[id][actionId].response };
}
