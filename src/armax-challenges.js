// Nacre simulations, adapted from the bonus objectives in extension 01 §42.
// A trial is independent of route progress, and uses normal movement, hits
// and guard checks. Durations count simulation frames, excluding hitstop.
import { ARMAX_RULES, createArmaxMatch, stepArmaxMatch } from './armax-engine.js';
const hz = ARMAX_RULES.hz;
export const challenges = [
  {
    id: 'guard',
    source: 'E1-BONUS-04',
    name: 'Corridor balisé',
    count: 8,
    required: 6,
    seconds: 2,
    brief:
      'Bloquez au moins 6 des 8 attaques à la hauteur annoncée. Maintenez Garde pour une attaque haute ou Bas + Garde pour une attaque basse.',
    tip: 'Gardez la position annoncée jusqu’au contact. Le sens des attaques alterne entre les essais.',
  },
  {
    id: 'moving',
    source: 'E1-BONUS-03',
    name: 'Cibles mobiles',
    count: 12,
    required: 10,
    seconds: 5,
    brief:
      'Touchez 10 des 12 cibles. Vous avez cinq secondes par cible, au contact ou à distance. Chaque essai renouvelle les ressources.',
    tip: 'Avancez vers la cible et relâchez la direction avant le coup. Attendez la retombée si elle saute.',
  },
  {
    id: 'escape',
    source: 'E1-BONUS-05',
    name: 'Évacuation du quai',
    count: 4,
    required: 4,
    seconds: 60,
    brief:
      'Passez par trois balises puis rejoignez la sortie en moins de 60 secondes. Sautez pour toucher les deux balises suspendues.',
    tip: 'Les petits repères au sol indiquent la position exacte de vos pieds. Sautez à la verticale sous la balise.',
  },
  {
    id: 'relay',
    source: 'E1-BONUS-09',
    name: 'Couverture croisée',
    count: 3,
    required: 3,
    seconds: 60,
    brief:
      'Appelez le soutien, passez le relais puis touchez la cible avec le nouvel équipier. Départ avec 100 points et une protection entamée.',
    tip: 'Appelez le soutien avec E, attendez la récupération, puis passez le relais avec R. Approchez-vous avant de frapper.',
  },
];
export const challengeById = (id) => challenges.find((c) => c.id === id) ?? challenges[0];

const guards = ['high', 'low', 'low', 'high', 'low', 'high', 'high', 'low'];
const route = [
  { x: 2.2, high: true },
  { x: -3.5, high: false },
  { x: 4.6, high: true },
  { x: -4.7, high: false },
];
const guardName = (level) => (level === 'low' ? 'basse' : 'haute');
const contact = (p) => p.effectFrames > 0 && (p.lastHit === 'block' || p.lastHit === 'hit');

function arrange(game, state) {
  const [p, target] = state.players;
  const id = game.spec.id;
  const sign = game.index % 2 ? -1 : 1;
  state.roundFrames = game.spec.seconds * hz;
  if (id === 'guard') {
    p.x = -0.4 * sign;
    target.x = 0.4 * sign;
  } else if (id === 'moving') {
    p.x = -1.8 * sign;
    target.x = (2.3 + (game.index % 4) * 0.72) * sign;
  } else if (id === 'escape') {
    p.x = -4.7;
    target.x = -6.35;
  } else {
    if (state.teamMode !== 'hybrid') throw new TypeError('Une équipe hybride est requise');
    p.meter = 100;
    p.shield = Math.max(0, p.shield - 100);
    // Keep a valid opening for Dalo's shield assist even if the player waits.
    p.shieldDelay = state.roundFrames;
    p.x = -0.4;
    target.x = 0.4;
  }
  p.facing = target.x > p.x ? 1 : -1;
  target.facing = -p.facing;
  state.lastEvent = game.feedback || game.spec.name;
}

export function createChallenge(id, state) {
  const spec = challengeById(id);
  const game = { spec, score: 0, index: 0, elapsed: 0, feedback: '', completed: null, transition: 0, outcomes: [] };
  arrange(game, state);
  return game;
}

export function challengePrompt(game, state) {
  const { spec, index, transition, completed } = game;
  if (completed !== null) return completed ? 'Objectif atteint' : 'Objectif manqué';
  if (transition) return game.feedback;
  if (spec.id === 'guard')
    return 'Garde ' + guardName(guards[index]) + ' · ' + (guards[index] === 'low' ? 'Bas + Garde' : 'Garde debout');
  if (spec.id === 'moving')
    return (
      'Touchez la cible ' +
      (index + 1) +
      ' · ' +
      (state.players[1].x > state.players[0].x ? 'à droite →' : '← à gauche')
    );
  if (spec.id === 'escape') {
    const marker = route[index];
    return (
      (index === 3 ? 'Sortie' : 'Balise ' + (index + 1)) +
      ' · ' +
      (marker.x > state.players[0].x ? 'droite →' : '← gauche') +
      ' · ' +
      (marker.high ? 'en saut' : 'au sol')
    );
  }
  const team = state.teams[0];
  if (index === 0) return '1 · Appelez le soutien (E)';
  if (index === 1) {
    if (team.assist) return '1 · Soutien en action';
    if (team.cooldown) return '2 · Partenaire de retour dans ' + Math.ceil(team.cooldown / hz) + ' s';
    return team.tag ? '2 · Relais en cours' : '2 · Passez le relais (R)';
  }
  return '3 · Touchez la cible avec Léger, Moyen ou Lourd';
}

export const activeBeacon = (game) => (game.spec.id === 'escape' && game.completed === null ? route[game.index] : null);

function record(game, ok, message) {
  game.outcomes.push(ok);
  game.index++;
  if (ok) game.score++;
  game.feedback = message;
  if (game.index === game.spec.count) game.completed = game.score >= game.spec.required;
}

function measure(game, state) {
  const [p, target] = state.players;
  const { id } = game.spec;
  if (id === 'guard') {
    if (!contact(p) && state.roundFrames > 0) return;
    const expected = guards[game.index];
    const ok = p.lastHit === 'block' && p.guarding === expected;
    record(game, ok, (ok ? 'Parade réussie' : 'Manqué') + ' · garde ' + guardName(expected));
  } else if (id === 'moving') {
    if (!contact(target) && !target.combo?.count && state.roundFrames > 0) return;
    const ok = target.lastHit === 'hit' || !!target.combo?.count;
    record(game, ok, ok ? 'Cible touchée' : 'Temps écoulé');
  } else {
    if (id === 'escape') {
      const beacon = activeBeacon(game);
      if (Math.abs(p.x - beacon.x) <= 0.66 && (beacon.high ? p.y >= 1.25 : p.y === 0)) {
        record(game, true, game.index === 3 ? 'Évacuation réussie' : 'Balise ' + (game.index + 1) + ' activée');
        state.lastEvent = game.feedback;
      }
    } else {
      const team = state.teams[0];
      if (game.index === 0 && team.assist?.emitted) record(game, true, 'Soutien effectué');
      else if (game.index === 1 && !team.tag && p.profile.id !== team.leaderId) record(game, true, 'Relais réussi');
      else if (game.index === 2 && p.profile.id !== team.leaderId && target.lastHit === 'hit' && contact(target))
        record(game, true, 'Frappe coordonnée');
    }
    if (game.completed === null && state.phase !== 'playing') {
      game.completed = false;
      game.feedback = state.roundFrames ? 'Cible neutralisée avant la fin de l’exercice' : 'Temps écoulé';
    }
    return;
  }
  if (game.completed === null) {
    game.transition = 25;
    // A missed target times out like a regular round in the engine. The
    // challenge owns the intermission and must never offer a next round.
    state.phase = 'playing';
    state.roundResult = null;
    state.wins = [0, 0];
  }
  state.lastEvent = game.feedback;
}

// Retain the whole clock for the score but create a fresh pair of actors
// for every guard or target. No buffered action can hit two trials.
export function stepChallenge(game, state, input = {}) {
  if (game.completed !== null || state.paused) return state;
  if (game.transition) {
    if (--game.transition) return state;
    const next = createArmaxMatch({ fighters: state.players.map((p) => p.profile), repertoire: state.repertoire });
    arrange(game, next);
    return next;
  }
  const [p, target] = state.players;
  const f = state.frame;
  let player = input,
    other = {};
  switch (game.spec.id) {
    case 'guard':
      player = { guard: input.guard || (p.facing > 0 ? input.left : input.right), down: input.down };
      if (f === 60) other = { attack: 'L', down: guards[game.index] === 'low' };
      break;
    case 'moving': {
      const toward = p.x < target.x ? -1 : 1;
      const jump = game.index % 3 === 2 && f === 34;
      if (Math.abs(p.x - target.x) > 0.95) other = { left: toward < 0, right: toward > 0 };
      other.jump = jump;
      break;
    }
    case 'relay': {
      // Commands unlock in order. A premature tag would otherwise leave
      // players waiting through two cooldowns before they can try again.
      const team = game.index === 0 ? 'assist' : game.index === 1 ? 'tag' : null;
      player = {
        left: input.left,
        right: input.right,
        down: input.down,
        jump: input.jump,
        team: team && input.team === team ? team : null,
        attack: game.index === 2 && ['L', 'M', 'H'].includes(input.attack) ? input.attack : null,
      };
      break;
    }
    case 'escape':
      player = { left: input.left, right: input.right, jump: input.jump };
      break;
  }
  stepArmaxMatch(state, [player, other]);
  if (f !== state.frame) {
    game.elapsed++;
    measure(game, state);
    if (game.completed !== null) state.phase = 'round-over';
  }
  return state;
}
