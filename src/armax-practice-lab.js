import { ARMAX_RULES, createArmaxMatch } from './armax-engine.js';
import { createPracticeTape } from './armax-practice.js';
import { armaxRepertoire } from './armax-moves.js';

export const practiceDummies = {
  idle: 'Immobile',
  guard: 'Garde haute',
  low: 'Garde basse',
  jab: 'Léger répété',
  sweep: 'Coup bas répété',
  heavy: 'Lourd répété',
  jump: 'Saut répété',
  special: 'Spécial 1 répété',
};

const lessons = [
  [
    'distance',
    'Approche',
    'Avancez vers la cible. Relâchez la direction et touchez avec Léger (J).',
    'idle',
    'start',
  ],
  ['high', 'Garde haute', 'Restez debout et maintenez Garde (Maj). Bloquez le léger de la cible.', 'jab'],
  [
    'low',
    'Garde basse',
    'Maintenez Bas et Garde (Maj) pour bloquer le coup bas. Une garde debout laisse passer ce coup.',
    'sweep',
  ],
  [
    'throw',
    'Prise',
    'Au contact, utilisez Prise (O) pour passer la garde. Observez le délai avant les dégâts.',
    'guard',
  ],
  [
    'punish',
    'Punition',
    'Bloquez le lourd avec Garde. Relâchez puis touchez avec Léger pendant la récupération adverse.',
    'heavy',
  ],
  [
    'confirm',
    'Confirmation',
    'À la touche de Léger (J), enchaînez Moyen (K) pendant le bref arrêt. Visez deux coups en une chaîne.',
    'idle',
  ],
  [
    'shield',
    'Récupération',
    'Restez cinq secondes sans attaquer ni recevoir de coup. Observez le premier point de protection revenir.',
    'idle',
    'start',
  ],
  [
    'super',
    'Dépense de jauge',
    'Vous avez 100 points. Au contact, lancez la Super (I) et touchez la cible.',
    'idle',
  ],
];

const lesson = ([id, label, hint, dummy, position = 'close']) => ({ id, label, hint, dummy, position });

export function practiceLessons(state) {
  const [player, target] = state.players;
  const list = lessons.map(lesson);
  const special = state.repertoire
    ? armaxRepertoire(target.profile.id)?.specials[0].kind
    : target.profile.specialKind;
  if (['projectile', 'biotic_projectile'].includes(special)) {
    list.push(
      lesson([
        'approach',
        'Approche sous tir',
        'Guettez le tir. Sautez au-dessus du projectile puis rejoignez la cible et touchez-la avec Léger.',
        'special',
        'approach',
      ]),
    );
  }
  if (player.kit?.salvos != null) {
    list.push(
      lesson([
        'reload',
        'Rechargement',
        'Les salves sont épuisées. Lancez Spé. 4 (H). Observez le délai avant le retour des trois salves.',
        'idle',
        'start',
      ]),
    );
  }
  if (state.repertoire && target.profile.id === 'nacre_ilyra_senn') {
    list.push(
      lesson([
        'biotic',
        'Défense biotique',
        'Observez la préparation de la stase. Maintenez Garde (Maj) pour éviter l’immobilisation.',
        'stasis',
      ]),
    );
  }
  if (state.repertoire && ['nacre_keela_vess', 'nacre_tavin_rhex'].includes(target.profile.id)) {
    list.push(
      lesson([
        'interrupt',
        'Interruption',
        'Surveillez le début du déploiement adverse puis frappez avec Léger avant son activation.',
        'deploy',
      ]),
    );
  }
  return list;
}

export function practiceDefaults(dummy) {
  return {
    dummy,
    side: 'left',
    position: 'start',
    hp0: 100,
    hp1: 100,
    shield0: 100,
    shield1: 100,
    meter0: 0,
    meter1: 0,
    salvos0: 3,
    salvos1: 3,
    reserves0: 2,
    reserves1: 2,
  };
}

const placements = {
  approach: [-1.8, 1.8],
  close: [-0.34, 0.34],
  mid: [-0.82, 0.82],
  start: [-2.25, 2.25],
  wall: [5.5, 6.5],
};
const numeric = (value, allowed, fallback) => (allowed.includes(Number(value)) ? Number(value) : fallback);

function prepare(state, settings) {
  const next = createArmaxMatch({
    fighters: state.players.map((p) => p.profile),
    mode: 'training',
    repertoire: state.repertoire,
  });
  const sign = settings.side === 'right' ? -1 : 1;
  const position = Object.hasOwn(placements, settings.position) ? settings.position : 'start';
  next.players.forEach((p, i) => {
    p.x = placements[position][i] * sign;
    p.facing *= sign;
    p.hp = Math.ceil((p.profile.life * numeric(settings['hp' + i], [25, 50, 100], 100)) / 100);
    p.shield = Math.ceil((p.profile.shield * numeric(settings['shield' + i], [0, 50, 100], 100)) / 100);
    if (p.shield < p.profile.shield) p.shieldDelay = ARMAX_RULES.rechargeDelay;
    p.meter = numeric(settings['meter' + i], [0, 100, 200, 300], 0);
    if (p.kit?.salvos != null) p.kit.salvos = numeric(settings['salvos' + i], [0, 1, 2, 3], 3);
    if (p.specialCharges != null) p.specialCharges = numeric(settings['reserves' + i], [0, 1, 2], 2);
  });
  return next;
}

function dummyInput(state, behavior) {
  if (behavior === 'guard' || behavior === 'low') return { guard: true, down: behavior === 'low' };
  const target = state.players[1];
  if (state.hitstop || state.frame % 100 !== 50 || target.action || target.hitstun || target.blockstun)
    return {};
  switch (behavior) {
    case 'jab':
      return { attack: 'L' };
    case 'sweep':
      return { attack: 'L', down: true };
    case 'heavy':
      return { attack: 'H' };
    case 'jump':
      return { jump: true };
    case 'special':
      return { attack: 'S' };
    case 'deploy':
      return { attack: 'S2' };
    case 'stasis':
      return { attack: 'S3' };
    default:
      return {};
  }
}

const buttons = {
  L: 'Léger',
  M: 'Moyen',
  H: 'Lourd',
  S: 'Spé. 1',
  S2: 'Spé. 2',
  S3: 'Spé. 3',
  S4: 'Spé. 4',
  throw: 'Prise',
  super: 'Super',
};
function inputLabel(input) {
  return [
    input.left && '←',
    input.right && '→',
    input.down && '↓',
    input.jump && '↑',
    input.guard && 'Garde',
    input.team === 'taunt' && 'Provocation',
    buttons[input.attack],
  ]
    .filter(Boolean)
    .join(' + ');
}

const snapshot = (p) => ({
  total: p.hp + p.shield,
  effect: p.effectFrames,
  lastHit: p.lastHit,
  buffer: p.buffer?.kind,
  action: p.action,
  contacted: p.action?.contacted,
  recovering: p.action && p.action.frame > p.action.startup + p.action.active,
});

function failedCommand(player, command) {
  if (player.hitstun || player.blockstun) return 'personnage bloqué';
  if (command === 'super' && player.meter < ARMAX_RULES.superCost) return 'jauge insuffisante';
  if (player.action) return 'action en cours';
  if (player.y) return 'en l’air';
  if (player.kit?.salvos === 0 && ['S', 'S3'].includes(command)) return 'salves épuisées';
  if (player.kit?.salvos === 3 && command === 'S4') return 'salves déjà pleines';
  return 'conditions du coup non remplies';
}

function achieved(id, state, before, hits, progress) {
  const [p, target] = state.players;
  const last = target.combo?.moves.at(-1);
  const light = hits[1] === 'hit' && ['5L', 'L'].includes(last);
  switch (id) {
    case 'distance':
      return light && Math.abs(p.x - target.x) < 1.6;
    case 'high':
      return hits[0] === 'block' && p.guarding === 'high';
    case 'low':
      return hits[0] === 'block' && p.guarding === 'low';
    case 'throw':
      return hits[1] === 'hit' && before.thrower === 0;
    case 'punish':
      return light && before.players[1].recovering && before.players[1].action.id === progress.blockedHeavy;
    case 'confirm': {
      const moves = target.combo?.moves ?? [];
      return (
        hits[1] === 'hit' &&
        moves.length >= 2 &&
        ['L', '5L'].includes(moves.at(-2)) &&
        ['M', '5M'].includes(last)
      );
    }
    case 'shield':
      return p.shield > 0 && p.shieldDelay === 0;
    case 'super':
      return hits[1] === 'hit' && last === (p.kit ? armaxRepertoire(p.profile.id).super.input : 'super');
    case 'reload':
      return p.kit.salvos === 3 && before.players[0].action?.effect === 'reload';
    case 'approach':
      return progress.jumpedShot && light;
    case 'biotic':
      return hits[0] === 'block' && before.players[1].action?.effect === 'stasis';
    case 'interrupt':
      return light && before.players[1].deploying;
    default:
      return false;
  }
}

// Own the laboratory and tape outside the match. No campaign or persistent
// profile is read or written. Each retry starts with fresh combat objects.
export function createPracticeLab(dummy = 'idle') {
  const tape = createPracticeTape();
  let settings = practiceDefaults(dummy),
    before,
    task,
    complete = false,
    revision = 0,
    progress = {};
  const history = [],
    previousInput = ['', ''];
  let diagnosis = '';

  function report(message) {
    diagnosis = message;
    revision++;
  }

  function restart(state, preset) {
    tape.stop();
    history.length = 0;
    previousInput.fill('');
    complete = false;
    progress = {};
    before = null;
    report('');
    return prepare(state, preset);
  }

  function start(state, exercise) {
    task = exercise;
    const preset = { ...practiceDefaults(exercise.dummy), position: exercise.position, side: settings.side };
    if (exercise.id === 'shield') preset.shield0 = 0;
    if (exercise.id === 'super') preset.meter0 = ARMAX_RULES.superCost;
    if (exercise.id === 'reload') preset.salvos0 = 0;
    return restart(state, preset);
  }

  function control(action, state, data = {}) {
    const retry = state.phase === 'round-over' && action === 'reset';
    if (state.mode !== 'training' || state.paused || (state.phase !== 'playing' && !retry)) return state;
    if (action === 'next' && !complete) return state;
    if (action === 'lesson' || action === 'next') {
      const list = practiceLessons(state);
      const next =
        action === 'next'
          ? list[list.findIndex((entry) => entry.id === task?.id) + 1]
          : list.find((entry) => entry.id === data.lesson);
      if (next) return start(state, next);
    }
    if (action === 'reset' && task) return start(state, task);
    if (['apply', 'close', 'free', 'reset'].includes(action)) {
      task = null;
      if (action === 'apply') settings = { ...settings, ...data };
      return restart(state, action === 'close' ? { ...settings, position: 'close' } : settings);
    }
    if (task) return state;
    if (action === 'meter') state.players[tape.mode === 'record' ? 1 : 0].meter = ARMAX_RULES.maxMeter;
    if (action === 'record') tape.record();
    if (action === 'play') tape.play();
    if (action === 'stop') tape.stop();
    return state;
  }

  function inputs(input, state) {
    const [a, b] = state.players;
    before = {
      players: [snapshot(a), snapshot(b)],
      // The engine advances each shot in place before removing spent ones.
      // Retain the instances to inspect their final positions and lifetimes.
      shots: state.projectiles.length ? [...state.projectiles] : [],
      thrower: state.throwPending?.owner,
    };
    before.players[1].deploying =
      ['deployable', 'drone'].includes(b.action?.effect) && b.action.frame < b.action.startup;
    if (tape.mode !== 'idle') return tape.inputs(input);
    return [input, complete ? {} : dummyInput(state, task?.dummy ?? settings.dummy)];
  }

  function observe(state, inputs) {
    if (!before || state.mode !== 'training' || state.paused) return;
    const hits = state.players.map((p, i) => {
      const prior = before.players[i];
      // Stasis has neither damage nor hitstop. Only the first contact can
      // validate a guard. Holding it after immobilisation cannot earn credit.
      const source = before.players[1 - i];
      if (source.action?.effect === 'stasis' && !source.contacted && source.action.contacted) {
        if (p.guarding && !p.kit.stasis) return 'block';
        if (p.kit.stasis) return 'hit';
      }
      if (
        !state.hitstop ||
        !p.effectFrames ||
        !(
          p.effectFrames > prior.effect ||
          p.lastHit !== prior.lastHit ||
          (p.effectFrames === prior.effect && prior.total > p.hp + p.shield)
        )
      )
        return null;
      return p.lastHit;
    });
    for (const shot of before.shots) {
      if (!shot.trap && shot.life <= 0 && !hits[1 - shot.owner]) {
        report(`J${shot.owner + 1} · Échec · ${shot.move.name} sans touche`);
      }
    }
    for (let i = 0; i < 2; i++) {
      const input = inputs[i],
        current = inputLabel(input);
      const p = state.players[i],
        prior = before.players[i],
        side = 'J' + (i + 1);
      if (current && (current !== previousInput[i] || input.attack || input.jump)) {
        history.unshift({ side, tick: state.ticks, command: current });
        if (history.length > 12) history.pop();
        revision++;
      }
      previousInput[i] = current;
      if (hits[i]) {
        report(
          `${side} · ${hits[i] === 'block' ? 'Garde' : 'Touche reçue'} · ${Math.max(0, prior.total - p.hp - p.shield)} dégâts`,
        );
      } else if (prior.buffer && !p.buffer && p.action === prior.action && !state.throwPending) {
        report(`${side} · ${buttons[prior.buffer]} refusé · ${failedCommand(p, prior.buffer)}`);
      } else if (
        p.action &&
        !p.action.contacted &&
        !p.action.emitted &&
        !p.action.reactive &&
        !p.action.utility &&
        !p.action.shieldRestore &&
        p.action.damage > 0 &&
        p.action.frame === p.action.startup + p.action.active + 1
      ) {
        report(`${side} · Échec · ${p.action.name} hors de portée`);
      }
    }
    if (task && !complete) {
      const [p, dummy] = state.players;
      if (
        task.id === 'approach' &&
        p.y > 0.5 &&
        before.shots.some((s) => s.owner === 1 && Math.abs(s.x - p.x) < s.radius)
      )
        progress.jumpedShot = true;
      if (task.id === 'punish' && hits[0] === 'block' && dummy.action?.kind === 'H')
        progress.blockedHeavy = dummy.action.id;
      if (hits[0] === 'hit') progress = {};
      if (achieved(task.id, state, before, hits, progress)) {
        complete = true;
        revision++;
      }
    }
    before = null;
  }

  return {
    get mode() {
      return tape.mode;
    },
    get length() {
      return tape.length;
    },
    get revision() {
      return revision;
    },
    get task() {
      return task;
    },
    get complete() {
      return complete;
    },
    get diagnosis() {
      return diagnosis;
    },
    history,
    control,
    observe,
    inputs,
    stop: tape.stop,
  };
}
