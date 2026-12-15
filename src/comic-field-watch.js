// Original local encounters. A beat is an action on the field, never elapsed
// wall time. Opening a journal, leaving the list or loading a save is free.
// The patrol starts after the indicated station is checked. Each stop describes
// where it will be during the next crossing. Repeated stops mean a longer stay.
const watches = {
  'red-acces-local': {
    couverture: {
      start: 'couverture', gate: 'secteur',
      stops: ['couverture', 'identite', 'sas', 'secteur', 'secteur'],
      cost: 'Alerte inchangée. Trois tours pour rejoindre C-7 après le visa.',
    },
    panne: {
      start: 'panne', gate: 'secteur',
      stops: ['panne', 'panne', 'identite', 'secteur', 'secteur'],
      cost: 'La panne attire la patrouille. Après le contrôle d’identité, il reste un tour pour rejoindre C-7.',
    },
  },
  'hom-tali-trace-field': {
    dissimulation: {
      start: 'screen', gate: 'checkpoint',
      stops: ['screen', 'markings', 'checkpoint', 'checkpoint', 'detour', 'checkpoint'],
      cost: 'Un détour de deux tours supplémentaires. Aucun leurre requis.',
    },
    diversion: {
      start: 'workbench', gate: 'checkpoint',
      stops: ['workbench', 'emitter', 'emitter', 'checkpoint', 'checkpoint'],
      cost: 'Un unique leurre local. Dépensé à l’émetteur, il attire la ronde pour un tour.',
      supply: { label: 'Leurre', prepare: 'workbench', spend: 'emitter' },
    },
  },
  'hom-tali-citadel-field': {
    service: {
      start: 'desk', gate: 'junction',
      stops: ['desk', 'request', 'desk', 'junction', 'junction'],
      cost: 'Le guichet refuse le dépôt. La relance porte uniquement sur le canal de remise.',
    },
    contact: {
      start: 'workshop', gate: 'junction',
      stops: ['workshop', 'relay', 'workshop', 'junction', 'relay'],
      cost: 'Un contact à vérifier à l’atelier. L’original reste avec sa porteuse.',
    },
  },
  'fou-themis-field': {
    rondes: {
      start: 'watch', gate: 'crossing',
      stops: ['watch', 'crossing', 'crossing', 'ledge'],
      cost: 'Une traversée au départ de la ronde. Attendez sur les repères si elle revient.',
    },
    service: {
      start: 'service', gate: 'ledge',
      stops: ['ledge', 'crossing', 'watch', 'ledge', 'ledge'],
      cost: 'Deux marques M-01 à suivre. La ronde ne rejoint la galerie qu’à la niche.',
    },
  },
  'fou-kasumi-field': {
    observation: {
      start: 'balcony', gate: 'window',
      stops: ['balcony', 'window', 'window', 'alcove'],
      cost: 'Le partenaire reste au balcon. Une ouverture d’un tour après le placement.',
    },
    interface: {
      start: 'preparation', gate: 'interface',
      stops: ['preparation', 'interface', 'interface', 'alcove'],
      cost: 'Un outil préparé sur place. Seule la veille de cette interface sera coupée.',
      supply: { label: 'Outil local', prepare: 'preparation', spend: 'interface' },
    },
  },
};

const owns = (value, key) => Object.hasOwn(value, key);
const hasProof = field => field.mediaId === 'HOM';
const after = (route, state, node) => state.cleared > route.path.indexOf(node);
const fail = reason => ({ ok: false, reason });

export function fieldWatch(id, route) {
  return watches[id]?.[route];
}

function timing(profile, route, state) {
  const gate = route.path.indexOf(profile.gate);
  const active = after(route, state, profile.start) && state.cleared <= gate;
  const crossing = state.cleared === gate && state.position === gate - 1;
  return { gate, active, crossing };
}

function supplyState(profile, route, state) {
  const { prepare, spend } = profile.supply;
  return after(route, state, spend) ? 'spent' : after(route, state, prepare) ? 'ready' : 'stock';
}

function custody(route, state, interrupted, fastened = false) {
  const confirmed = after(route, state, route.path.at(-2));
  return {
    id: 'PT-02', bearer: 'porteuse', fastened,
    seal: interrupted ? 'sheltered' : confirmed ? 'confirmed' : state.cleared ? 'secured' : 'pending',
  };
}

function partnerState(profile, route, state) {
  if (!after(route, state, profile.start)) return 'together';
  if (!after(route, state, profile.gate)) return 'posted';
  if (route.path.includes('alcove') && !after(route, state, 'alcove')) return 'returning';
  return 'rejoined';
}

// Old fields ended at the five navigation keys. Resume an old crossing on
// the first safe beat without refunding an already used tool or decoy.
export function initialWatch(field, route, state) {
  const profile = fieldWatch(field.id, route.id);
  if (!profile) return null;
  const { active, gate } = timing(profile, route, state);
  const start = route.path.indexOf(profile.start);
  const direct = Math.max(0, state.cleared - start - 1) + Math.max(0, Math.min(state.position, gate - 1) - start);
  return {
    version: 1,
    beat: active ? direct % profile.stops.length : 0,
    surveyed: false,
    interrupted: false,
    partner: partnerState(profile, route, state),
    ...(hasProof(field) ? { proof: custody(route, state, false) } : {}),
    ...(profile.supply ? { supply: supplyState(profile, route, state) } : {}),
  };
}

function exactShape(value, example) {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false;
  const keys = Object.keys(example), descriptors = Object.getOwnPropertyDescriptors(value);
  return keys.length === Reflect.ownKeys(value).length
    && keys.every(key => owns(value, key) && descriptors[key].enumerable && owns(descriptors[key], 'value'));
}

export function validWatch(field, route, state) {
  const profile = fieldWatch(field.id, route.id), watch = state.watch;
  if (!profile || state.closed || !exactShape(watch, initialWatch(field, route, state))) return false;
  const { beat, partner, interrupted, surveyed } = watch;
  const { gate, active, crossing } = timing(profile, route, state);
  if (watch.version !== 1 || !Number.isInteger(beat) || beat < 0 || beat >= profile.stops.length
    || typeof surveyed !== 'boolean' || typeof interrupted !== 'boolean') return false;
  if (surveyed && state.cleared < gate) return false;
  if (!active && (beat !== 0 || interrupted)) return false;
  if (hasProof(field)) {
    if (!exactShape(watch.proof, custody(route, state, interrupted))) return false;
    const { fastened } = watch.proof;
    if (typeof fastened !== 'boolean' || (fastened && state.cleared !== gate)) return false;
    const expected = custody(route, state, interrupted, fastened);
    if (Object.keys(expected).some(key => watch.proof[key] !== expected[key])) return false;
  }
  const shelter = gate - (watch.proof?.fastened ? 1 : 2);
  if (interrupted && (state.cleared !== gate || state.position !== shelter || profile.stops[beat] !== profile.gate)) return false;
  if (partner === 'covering') {
    if (interrupted || !crossing || profile.stops[beat] !== profile.gate) return false;
  } else if (partner === 'spent') {
    if (!active || state.cleared !== gate) return false;
  } else if (partner !== partnerState(profile, route, state)) return false;
  if (active && state.position === gate && profile.stops[beat] === profile.gate && partner !== 'spent') return false;
  return !profile.supply || watch.supply === supplyState(profile, route, state);
}

export function describeWatch(field, route, state) {
  const profile = fieldWatch(field.id, route.id);
  if (!profile || state.closed) return null;
  const { active, crossing } = timing(profile, route, state);
  const { beat, interrupted, surveyed, partner } = state.watch;
  const cycle = profile.stops.slice(beat).concat(profile.stops.slice(0, beat));
  const occupied = cycle[0] === profile.gate;
  const change = cycle.findIndex(node => (node === profile.gate) !== occupied);
  const commands = [];
  if (interrupted) commands.push('recover');
  else if (crossing && partner !== 'covering') {
    if (!surveyed) commands.push('survey');
    if (state.watch.proof && !state.watch.proof.fastened) commands.push('secure');
    commands.push('wait');
    if (occupied && partner === 'posted') commands.push('cover');
  }
  return {
    active, crossing, occupied, change, commands, gate: profile.gate,
    station: active ? cycle[0] : null, cycle: active && surveyed ? cycle : [],
    supplyLabel: profile.supply?.label,
  };
}

// Navigation has already been checked by the common graph. A blocked move
// commits the encounter itself, never a newly visited sector or a second item.
export function advanceWatch(field, next, action, value) {
  const { route, state, watch: view } = field;
  const profile = fieldWatch(field.id, route.id);
  const current = state.watch;
  const watch = { ...current };
  const result = { ok: true, state: { ...next, watch } };
  const step = () => { watch.beat = (watch.beat + 1) % profile.stops.length; };

  if (action === 'guard') {
    if (!view.commands.includes(value)) return fail('Cette consigne ne s’applique pas à ce passage.');
    if (value === 'recover') {
      watch.interrupted = false;
      // Account for the return move only if the bearer had to retreat.
      const safe = profile.stops.findIndex(id => id !== profile.gate);
      watch.beat = view.crossing ? safe : (safe + profile.stops.length - 1) % profile.stops.length;
      if (watch.proof) watch.proof = custody(route, state, false, watch.proof.fastened);
    } else if (value === 'cover') watch.partner = 'covering';
    else {
      if (value === 'survey') watch.surveyed = true;
      if (value === 'secure') watch.proof = custody(route, state, false, true);
      step();
    }
    return result;
  }
  if (current.interrupted) return fail('Reprenez le contrôle sur place avant de repartir.');
  if (action === 'optional') return result;
  if (action === 'move' && view.active) {
    if (watch.partner === 'covering') watch.partner = 'spent';
    if (view.crossing && value === view.gate) {
      if (view.occupied && current.partner !== 'covering') {
        watch.interrupted = true;
        result.state.position = watch.proof?.fastened ? state.position : state.position - 1;
        if (watch.proof) watch.proof = custody(route, state, true, watch.proof.fastened);
      }
    } else step();
  }
  if (action === 'work') {
    const { active } = timing(profile, route, next);
    if (view.active && active) step();
    if (!active) watch.beat = 0;
    if (watch.partner !== 'spent' || !active) watch.partner = partnerState(profile, route, next);
    if (watch.proof) watch.proof = custody(route, next, false);
    if (profile.supply) watch.supply = supplyState(profile, route, next);
  }
  return result;
}
