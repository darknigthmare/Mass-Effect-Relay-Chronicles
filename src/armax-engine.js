// Deterministic local-only 60 Hz duel; no campaign, Chronicle or storage import.
import { beginRushCounter, readRushHit, rushDefenseInput } from './armax-rush-defense.js';
import { armaxMeleeHits, armaxShotHits } from './armax-hitboxes.js';
import {
  TEAM_RULES,
  advanceTeams,
  canAssist,
  canTeamFinish,
  cpuTeamInput,
  cpuSavingForDuo,
  createTeams,
  finishTeamStep,
  resolveForcedTags,
  teamTimeoutTotals,
} from './armax-team.js';
import { queueDuoHits, stepDuo } from './armax-team-duo.js';
import { hitSupport, interceptAssistShot, releaseAssist } from './armax-team-assist.js';
import {
  IVEN_ID,
  createThermalState,
  stepThermalAction,
  thermalMove,
  thermalProfile,
  updateThermalField,
} from './armax-thermal.js';
import { HALEK_ID, breakTriageDevice, planTriage, triageHit, triageProfile } from './armax-triage.js';
import { armaxRepertoire, createArmaxKit, repertoireCancel, repertoireMove, specialButtons } from './armax-moves.js';
import {
  activateRepertoireMove,
  advanceRepertoireShot,
  applyRepertoireHit,
  countRepertoireDevices,
  finishRepertoireMove,
  moveRepertoirePlayer,
  prepareRepertoireMove,
  reactToRepertoireHit,
  spawnRepertoireShot,
  tickRepertoire,
} from './armax-moves-effects.js';

export const ARMAX_RULES = Object.freeze({
  hz: 60,
  roundsToWin: 2,
  seconds: 99,
  buffer: 5,
  maxMeter: 300,
  superCost: 100,
  rechargeDelay: 300,
  rechargePerFrame: 1,
  throwTech: 10,
  wakeupThrowImmunity: 8,
  comboScaling: [1, 0.8, 0.65, 0.5, 0.35, 0.25],
  comboGainCap: 30,
  finisherWindow: 120,
});
const BOUNDS = 6.5,
  BODY = 0.32,
  GRAVITY = 0.0105;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const finite = (value, fallback) => (Number.isFinite(value) ? value : fallback);
const chest = (profile) => finite(profile.height, 3.6) * 0.46;
const NO_INPUT = Object.freeze({});
const clampX = (x) => clamp(x, -BOUNDS, BOUNDS);
function fighter(profile, side, repertoire) {
  if (
    !profile ||
    typeof profile.id !== 'string' ||
    !Number.isFinite(profile.life) ||
    profile.life <= 0 ||
    !Number.isFinite(profile.shield) ||
    profile.shield < 0
  )
    throw new TypeError('Profil Armax invalide');
  const copy = structuredClone(profile);
  const encounterState = profile.encounter ? { phase: 0, cooldown: 45, noticeFrames: 90 } : null;
  if (profile.id === IVEN_ID && encounterState) {
    thermalProfile(copy);
    encounterState.thermal = createThermalState();
  }
  if (profile.id === HALEK_ID && profile.encounter) triageProfile(copy);
  return {
    kit: repertoire ? createArmaxKit(profile.id) : null,
    profile: copy,
    hp: profile.life,
    shield: profile.shield,
    meter: 0,
    x: side ? 2.25 : -2.25,
    y: 0,
    vy: 0,
    facing: side ? -1 : 1,
    shieldDelay: 0,
    hitstun: 0,
    blockstun: 0,
    throwImmune: 0,
    action: null,
    buffer: null,
    combo: null,
    specialCharges:
      profile.specialKind === 'shield' || profile.encounter?.phases.some((p) => p.action === 'shield') ? 2 : null,
    guarding: null,
    lastMove: 'Prêt',
    effectFrames: 0,
    lastHit: '',
    encounterState,
  };
}
export function createArmaxMatch({ fighters, mode = 'cpu', repertoire = false, teamMode = null, partners } = {}) {
  if (!Array.isArray(fighters) || fighters.length !== 2) throw new TypeError('Deux combattants requis');
  if (!['cpu', 'training', 'local'].includes(mode)) throw new TypeError('Mode Armax invalide');
  if (mode === 'local' && fighters.some((p) => p.encounter)) throw new TypeError('Duel local réservé aux combattants');
  const teams = createTeams({ fighters, mode, repertoire, teamMode, partners }, fighter);
  const encounter = !!fighters[1].encounter;
  return {
    ruleSetId: teams ? 'RC-ARMAX-TEAM-0.1' : 'RC-ARMAX-0.1',
    teamMode,
    teams,
    duo: null,
    teamFinisher: null,
    mode,
    repertoire,
    players: fighters.map((p, i) => fighter(p, i, repertoire)),
    roundsToWin: encounter ? 1 : 2,
    phase: 'playing',
    paused: false,
    frame: 0,
    ticks: 0,
    roundFrames: 5940,
    round: 1,
    wins: [0, 0],
    hitstop: 0,
    projectiles: [],
    throwPending: null,
    nextAction: 1,
    result: null,
    roundResult: null,
    finisherFrames: 0,
    finisherWindow: 0,
    lastEvent: encounter ? 'Défi condensé · une manche · phases annoncées' : 'Manche 1 · Combat',
    eventId: 0,
  };
}
function event(state, message) {
  state.lastEvent = message;
  state.eventId++;
}
function clearActions(state) {
  for (const p of state.players) {
    p.buffer = null;
    p.action = null;
    if (p.encounterState?.thermal) p.encounterState.thermal = createThermalState();
    p.guarding = null;
  }
  state.duo = null;
  if (state.teams) for (const team of state.teams) team.tag = team.assist = team.screen = team.duo = null;
  state.projectiles = [];
  state.throwPending = null;
}
export function pauseArmaxMatch(state, paused = true) {
  state.paused = !!paused;
  for (const p of state.players) {
    p.buffer = null;
    p.guarding = null;
  }
}
export function nextArmaxRound(state) {
  if (state.phase !== 'round-over') return false;
  if (state.teams) {
    const pairs = state.teams.map((team, i) => {
      const active = state.players[i].profile,
        other = team.partner.profile;
      return team.leaderId === active.id ? [active, other] : [other, active];
    });
    const fighters = pairs.map((pair) => pair[0]),
      partners = pairs.map((pair) => pair[1]);
    state.teams = createTeams(
      { teamMode: state.teamMode, mode: state.mode, repertoire: state.repertoire, fighters, partners },
      fighter,
    );
    state.players = fighters.map((profile, i) => fighter(profile, i, state.repertoire));
  } else state.players = state.players.map((p, side) => fighter(p.profile, side, state.repertoire));
  state.round++;
  state.roundFrames = 5940;
  state.hitstop = 0;
  state.roundResult = null;
  state.phase = 'playing';
  clearActions(state);
  event(state, `Manche ${state.round} · Combat`);
  return true;
}
export function requestArmaxFinisher(state) {
  if (
    state.phase !== 'match-over' ||
    state.result?.reason !== 'KO_final' ||
    !Number.isInteger(state.result.winner) ||
    state.finisherWindow <= 0 ||
    state.finisherFrames > 0 ||
    state.paused ||
    state.players[state.result.winner].profile.encounter ||
    state.players[1 - state.result.winner].profile.finisherCompatible === false
  )
    return false;
  if (canTeamFinish(state)) {
    state.teamFinisher = { owner: state.result.winner, frame: 0, name: 'Neutralisation coordonnée' };
    state.finisherWindow = 0;
    state.finisherFrames = TEAM_RULES.teamFinisherDuration;
    event(state, state.teamFinisher.name);
    return true;
  }
  const winner = state.players[state.result.winner];
  const finisher = state.repertoire && armaxRepertoire(winner.profile.id)?.finisher;
  state.finisherWindow = 0;
  state.finisherFrames = finisher ? finisher.durationSeconds * ARMAX_RULES.hz : 72;
  event(state, finisher ? finisher.name : 'Neutralisation décisive · présentation sobre');
  return true;
}
export function skipArmaxFinisher(state) {
  state.teamFinisher = null;
  state.finisherFrames = 0;
}
function moveFor(p, kind, input) {
  const airborne = p.y > 0.05,
    low = !airborne && input.down;
  const common = {
    cost: 0,
    hitstop: 10,
    hitstun: 30,
    blockstun: 18,
    level: airborne ? 'air' : low ? 'low' : 'mid',
    ranged: false,
  };
  if (kind === 'encounter' && p.encounterState) {
    if (p.encounterState.defense?.counter)
      return {
        ...common,
        kind: 'M',
        name: 'Riposte de série',
        counter: true,
        encounter: true,
        damage: 95,
        range: 1.65,
        startup: 10,
        active: 3,
        recovery: 26,
      };
    if (p.encounterState.thermal) return thermalMove(p, common);
    const phase = p.profile.encounter.phases[p.encounterState.phase],
      type = phase.action === 'shield' && (!p.specialCharges || p.shield >= p.profile.shield) ? 'melee' : phase.action;
    return {
      ...common,
      kind: type === 'throw' ? 'throw' : 'S',
      name: type === phase.action ? phase.actionName : 'Coup de défense',
      damage: p.profile.encounter.kind === 'boss' ? 120 : 80,
      startup: phase.warning,
      active: type === 'charge' ? 12 : 4,
      recovery: phase.recovery,
      range: type === 'throw' ? 0.7 : type === 'melee' ? 2.15 : 1.8,
      ranged: type === 'projectile',
      trap: type === 'trap',
      charge: type === 'charge',
      shieldRestore: type === 'shield',
      area: ['zone', 'sweep', 'pulse'].includes(type),
      areaType: type,
      areaRadius: type === 'sweep' ? 2 : type === 'pulse' ? 1.75 : 0.9,
      level: type === 'throw' ? 'throw' : ['trap', 'zone', 'sweep'].includes(type) ? 'low' : 'mid',
      encounter: true,
      hitstun: 28,
      blockstun: 16,
    };
  }
  if (p.kit) return repertoireMove(p, kind, input, common);
  if (kind === 'L')
    return {
      ...common,
      kind,
      name: low ? 'Frappe basse légère' : 'Frappe légère',
      damage: 55,
      startup: 5,
      active: 3,
      recovery: 12,
      range: 1.22,
      hitstop: 6,
      hitstun: 22,
      blockstun: 11,
    };
  if (kind === 'M')
    return {
      ...common,
      kind,
      name: low ? 'Frappe basse moyenne' : 'Frappe moyenne',
      damage: 90,
      startup: 9,
      active: 4,
      recovery: 18,
      range: 1.48,
      hitstop: 8,
      hitstun: 29,
      blockstun: 15,
    };
  if (kind === 'H')
    return {
      ...common,
      kind,
      name: low ? 'Balayage' : 'Frappe lourde',
      damage: 130,
      startup: 15,
      active: 5,
      recovery: 25,
      range: 1.78,
      hitstun: 36,
      blockstun: 20,
    };
  if (kind === 'throw' && !airborne)
    return {
      ...common,
      kind,
      name: 'Saisie',
      damage: 100,
      startup: 5,
      active: 2,
      recovery: 34,
      range: 0.7,
      level: 'throw',
      hitstun: 30,
    };
  if (kind === 'S') {
    const special = p.profile.specialKind;
    if (airborne && ['trap', 'shield', 'charge'].includes(special)) return null;
    return {
      ...common,
      kind,
      name: p.profile.specialName,
      damage: special === 'trap' ? 105 : special === 'charge' ? 125 : 110,
      startup: special === 'shield' ? 38 : special === 'trap' ? 17 : 12,
      active: special === 'charge' ? 12 : 4,
      recovery: special === 'shield' ? 40 : 26,
      range: special === 'melee' ? 1.85 : 1.3,
      ranged: special === 'projectile',
      trap: special === 'trap',
      charge: special === 'charge',
      shieldRestore: special === 'shield',
      level: special === 'trap' ? 'low' : airborne ? 'air' : 'mid',
      hitstun: 34,
    };
  }
  if (kind === 'super')
    return {
      ...common,
      kind,
      name: 'Engagement décisif',
      cost: 100,
      damage: 235,
      startup: 18,
      active: 6,
      recovery: 38,
      range: 2.4,
      ranged: p.profile.specialKind === 'projectile',
      hitstun: 40,
    };
  return null;
}
function canCancel(action, next) {
  return (
    !!action?.hit &&
    ((action.kind === 'L' && next === 'M') ||
      (['M', 'H'].includes(action.kind) && next === 'S') ||
      (action.kind === 'S' && next === 'super'))
  );
}
function startAction(state, index, kind, input) {
  const p = state.players[index];
  if (p.hitstun || p.blockstun || state.throwPending) return false;
  if (p.action && !(p.kit ? repertoireCancel : canCancel)(p.action, kind)) return false;
  const move = moveFor(p, kind, p.buffer ?? input);
  if (!move || p.meter < move.cost) return false;
  if (move.shieldRestore && (!p.specialCharges || p.shield >= p.profile.shield)) return false;
  if (p.kit && !move.encounter && !prepareRepertoireMove(state, index, move)) return false;
  p.meter -= move.cost;
  p.shieldDelay = 300;
  if (move.shieldRestore) p.specialCharges--;
  p.action = {
    ...move,
    id: state.nextAction++,
    frame: 0,
    facing: p.buffer?.facing ?? p.facing,
    contacted: false,
    emitted: false,
    hit: false,
  };
  if (move.area)
    p.action.targetX =
      move.areaType === 'zone'
        ? state.players[1 - index].x
        : move.areaType === 'sweep'
          ? clamp(p.x + p.action.facing * 1.5, -BOUNDS, BOUNDS)
          : p.x;
  if (move.counter) {
    beginRushCounter(p.encounterState.defense, state.frame, move);
  } else if (move.encounter && p.profile.id === HALEK_ID) {
    planTriage(p.action, p.encounterState, BOUNDS, p.x);
  }
  p.facing = p.action.facing;
  p.guarding = null;
  p.lastMove = move.name;
  p.buffer = null;
  if (move.encounter) {
    p.encounterState.cooldown = move.startup + p.action.active + move.recovery + 36;
    event(state, `${p.profile.name} · Préparation · ${move.name}`);
  }
  return true;
}
function blocked(target, move) {
  if (target.y > 0.05 || target.hitstun || target.action || !target.guarding || move.level === 'throw') return false;
  return target.guarding === 'low'
    ? ['mid', 'low'].includes(move.level)
    : ['mid', 'air', 'overhead'].includes(move.level);
}
function applyDamage(p, amount, nonlethal = false) {
  const shieldDamage = Math.min(p.shield, amount);
  p.shield -= shieldDamage;
  const healthDamage = Math.min(Math.max(0, p.hp - (nonlethal ? 1 : 0)), Math.max(0, amount - shieldDamage));
  p.hp -= healthDamage;
  return shieldDamage + healthDamage;
}
function meterGain(p, combo, index, amount) {
  const gain = Math.max(0, Math.min(amount, 30 - combo.gains[index]));
  p.meter = Math.min(300, p.meter + gain);
  combo.gains[index] += gain;
}
function contact(state, hit) {
  const p = state.players[hit.owner],
    target = state.players[1 - hit.owner],
    move = hit.move;
  const reserve = state.teams?.[hit.owner]?.partner;
  const source = reserve && move.ownerFighterId === reserve.profile.id ? reserve : p;
  source.shieldDelay = target.shieldDelay = 300;
  if (move.effect === 'stasis') {
    if (hit.isBlocked || target.kit.immunity || target.profile.encounter?.stationary) return;
    target.action = target.buffer = target.guarding = target.combo = null;
    target.blockstun = 0;
    applyRepertoireHit(target, move, target.shield);
    event(state, `${target.profile.name} · stase protectrice`);
    return;
  }
  if (hit.isBlocked) {
    const chip = ['S', 'super'].includes(move.kind) ? Math.floor(move.damage * 0.05) : 0;
    const damage = applyDamage(target, chip, true);
    const combo = (target.combo ||= { owner: hit.owner, moves: [], count: 0, damage: 0, gains: [0, 0] });
    if (move.kind !== 'super') meterGain(p, combo, hit.owner, 3);
    if (damage && move.kind !== 'super') meterGain(target, combo, 1 - hit.owner, 5);
    const defense = target.encounterState?.defense;
    if (defense?.guard && state.frame <= defense.until) {
      defense.counter = true;
      defense.until = state.frame + move.blockstun + 10;
    }
    target.blockstun = move.blockstun;
    target.effectFrames = 12;
    target.lastHit = 'block';
    state.hitstop = Math.max(state.hitstop, 5);
    event(state, `${target.profile.name} · garde ${target.guarding === 'low' ? 'basse' : 'haute'}`);
    return;
  }
  if (!target.combo || !target.hitstun || target.combo.owner !== hit.owner)
    target.combo = { owner: hit.owner, moves: [], count: 0, damage: 0, gains: [0, 0] };
  const combo = target.combo,
    key = move.commandId ?? move.kind;
  if (combo.count >= 6 || combo.moves.includes(key)) return;
  if (target.encounterState?.defense) readRushHit(target.encounterState.defense, state.frame, move, key);
  const shieldBefore = target.shield;
  const budget = Math.floor(move.damage * ARMAX_RULES.comboScaling[combo.count]);
  // Only the opening hit resolves now. The two follow-ups spend the rest
  // after confirmation without consuming more combo slots or meter.
  const dealt = applyDamage(target, move.duo ? Math.floor(budget / 5) : budget);
  combo.moves.push(key);
  combo.count++;
  combo.damage += dealt;
  target.hitstun = move.hitstun;
  target.blockstun = 0;
  target.action = null;
  target.buffer = null;
  target.guarding = null;
  target.effectFrames = 14;
  target.lastHit = 'hit';
  if (target.kit) applyRepertoireHit(target, move, shieldBefore);
  if (p.action?.id === move.id) {
    p.action.hit = true;
    if (move.duo) p.action.duoBudget = budget;
  }
  if (move.kind !== 'super') meterGain(p, combo, hit.owner, move.kind === 'S' ? 4 : 8);
  if (dealt && move.kind !== 'super') meterGain(target, combo, 1 - hit.owner, 5);
  if (!target.profile.encounter?.stationary) {
    const push =
      move.effect === 'biotic_projectile' ||
      move.effect === 'tech_pulse' ||
      (move.effect === 'projectile' && source.profile.id === 'nacre_mara_vey')
        ? 0.8
        : 0.16;
    if (move.backThrow) {
      [p.x, target.x] = [target.x, p.x];
      target.x = clampX(target.x - move.facing * push);
      p.facing = -move.facing;
      target.facing = move.facing;
    } else target.x = clampX(target.x + move.facing * (move.push ?? push));
  }
  state.hitstop = Math.max(state.hitstop, move.hitstop);
  event(
    state,
    `${source.profile.name} · ${move.name} · ${combo.count > 1 ? `${combo.count} coups / ` : ''}${combo.damage} dégâts`,
  );
}
function resolveRound(state) {
  resolveForcedTags(state);
  const [a, b] = state.players;
  if (a.hp > 0 && b.hp > 0 && state.roundFrames > 0) return;
  let winner = null,
    reason = 'égalité';
  if (a.hp === 0 && b.hp === 0) reason = 'double_KO';
  else if (a.hp === 0 || b.hp === 0) {
    winner = a.hp > 0 ? 0 : 1;
    reason = 'KO';
  } else {
    const left = teamTimeoutTotals(state, 0),
      right = teamTimeoutTotals(state, 1);
    const life = left.hp * right.profile.life - right.hp * left.profile.life;
    const shield =
      (left.profile.shield ? left.shield / left.profile.shield : 0) -
      (right.profile.shield ? right.shield / right.profile.shield : 0);
    winner = life ? (life > 0 ? 0 : 1) : shield ? (shield > 0 ? 0 : 1) : null;
    reason = winner === null ? 'égalité' : 'temps_ecoule';
  }
  if (winner !== null) state.wins[winner]++;
  state.roundResult = Object.freeze({ winner, reason, round: state.round });
  clearActions(state);
  if (winner !== null && state.wins[winner] >= state.roundsToWin) {
    state.phase = 'match-over';
    state.result = Object.freeze({
      winner,
      reason: reason === 'KO' ? 'KO_final' : reason,
      wins: Object.freeze([...state.wins]),
    });
    state.finisherWindow =
      reason === 'KO' &&
      !state.players[winner].profile.encounter &&
      state.players[1 - winner].profile.finisherCompatible !== false
        ? 120
        : 0;
    event(state, `${state.players[winner].profile.name} remporte le duel`);
  } else {
    state.phase = 'round-over';
    event(
      state,
      winner === null
        ? 'Égalité · aucun point, manche supplémentaire'
        : `${state.players[winner].profile.name} remporte la manche`,
    );
  }
}
function separateBodies(state) {
  const [a, b] = state.players;
  if (Math.abs(a.y - b.y) > 1.3 || Math.abs(a.x - b.x) >= BODY * 2) return;
  const fixedA = !!a.profile.encounter?.stationary,
    fixedB = !!b.profile.encounter?.stationary;
  if (fixedA && fixedB) return;
  const sign = a.x <= b.x ? 1 : -1,
    overlap = BODY * 2 - Math.abs(a.x - b.x);
  if (fixedA) b.x = clamp(b.x + sign * overlap, -BOUNDS, BOUNDS);
  else if (fixedB) a.x = clamp(a.x - sign * overlap, -BOUNDS, BOUNDS);
  else {
    a.x = clamp(a.x - (sign * overlap) / 2, -BOUNDS, BOUNDS);
    b.x = clamp(b.x + (sign * overlap) / 2, -BOUNDS, BOUNDS);
  }
}
function throwTick(state, inputs) {
  const pending = state.throwPending;
  if (!pending) return false;
  const attacker = state.players[pending.owner],
    defender = state.players[1 - pending.owner];
  if (inputs[1 - pending.owner]?.attack === 'throw') {
    state.throwPending = null;
    attacker.action = defender.action = null;
    attacker.hitstun = defender.hitstun = 12;
    if (!attacker.profile.encounter?.stationary)
      attacker.x = clamp(attacker.x - attacker.facing * 0.35, -BOUNDS, BOUNDS);
    if (!defender.profile.encounter?.stationary)
      defender.x = clamp(defender.x - defender.facing * 0.35, -BOUNDS, BOUNDS);
    defender.throwImmune = 20;
    event(state, 'Déprojection');
  } else if (--pending.remaining <= 0) {
    state.throwPending = null;
    contact(state, { owner: pending.owner, move: pending.move, isBlocked: false });
    defender.throwImmune = 8 + pending.move.hitstun;
  }
  return true;
}
function encounterTick(state) {
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i],
      routine = p.encounterState;
    if (!routine || p.hp <= 0) continue;
    routine.cooldown = Math.max(0, routine.cooldown - 1);
    routine.noticeFrames = Math.max(0, routine.noticeFrames - 1);
    if (routine.defense && state.frame >= routine.defense.until) {
      routine.defense.guard = null;
      routine.defense.counter = false;
    }
    const phases = p.profile.encounter.phases;
    let next = routine.phase;
    while (next + 1 < phases.length && p.hp * 100 <= p.profile.life * phases[next + 1].threshold) next++;
    if (next !== routine.phase) {
      routine.phase = next;
      if (routine.thermal) routine.thermal = createThermalState();
      routine.cooldown = 90;
      routine.noticeFrames = 90;
      p.action = null;
      p.buffer = null;
      p.guarding = null;
      state.projectiles = state.projectiles.filter((shot) => shot.owner !== i);
      state.throwPending = null;
      event(state, `${p.profile.name} · phase ${next + 1} : ${phases[next].name} · ${phases[next].actionName}`);
    }
  }
}
function interceptTriage(state, circuit, move, shot) {
  if (!breakTriageDevice(circuit, state.players[0], move, shot)) return false;
  event(state, circuit.probe ? 'Sonde neutralisée · reconnexion manuelle' : 'Balise détruite · décharge annulée');
  return true;
}
export function stepArmaxMatch(state, inputs = [NO_INPUT, NO_INPUT]) {
  if (state.paused) return state;
  state.ticks++;
  if (state.phase === 'match-over') {
    state.finisherWindow = Math.max(0, state.finisherWindow - 1);
    state.finisherFrames = Math.max(0, state.finisherFrames - 1);
    if (state.teamFinisher) {
      state.teamFinisher.frame++;
      if (!state.finisherFrames) state.teamFinisher = null;
    }
    return state;
  }
  if (state.phase !== 'playing') return state;
  if (state.duo) {
    stepDuo(state, applyDamage, clampX, event);
    if (!state.duo) resolveRound(state);
    return state;
  }
  for (let i = 0; i < 2; i++) {
    const input = inputs[i] || NO_INPUT,
      p = state.players[i];
    const tag = state.teams?.[i].tag;
    if (
      input.team ||
      (tag && tag.frame < TEAM_RULES.tagDuration - ARMAX_RULES.buffer) ||
      (p.action?.kind === 'taunt' && p.action.frame < TEAM_RULES.tauntDuration - 6)
    )
      continue;
    if (
      ['L', 'M', 'H', 'S', 'super', 'throw'].includes(input.attack) ||
      (state.repertoire && specialButtons.includes(input.attack)) ||
      (input.attack === 'encounter' && i === 1 && p.encounterState)
    ) {
      const motion = state.repertoire && (specialButtons.includes(input.attack) || input.attack === 'super');
      const facing = motion && [1, -1].includes(input.motionFacing) ? input.motionFacing : p.facing;
      const direction = (Number(!!input.right) - Number(!!input.left)) * facing;
      p.buffer = { kind: input.attack, remaining: ARMAX_RULES.buffer, down: !!input.down, facing, direction };
    }
  }
  if (state.hitstop > 0) {
    state.hitstop--;
    return state;
  }
  state.frame++;
  state.roundFrames = Math.max(0, state.roundFrames - 1);
  if (throwTick(state, inputs)) {
    resolveRound(state);
    return state;
  }
  encounterTick(state);
  if (state.teams || inputs[0]?.team || inputs[1]?.team) advanceTeams(state, inputs, clampX, event);
  const contacts = [];
  // Snapshot the warning window once, before either player advances. Ground
  // strikes and projectiles have the same final step to prevent a discharge.
  const warning = state.players[1].action;
  const circuit = warning?.beaconBroken === false && warning.frame < warning.startup ? warning : null;
  for (let i = 0; i < 2; i++) {
    const p = state.players[i],
      target = state.players[1 - i],
      input = inputs[i] || NO_INPUT;
    if (p.kit) tickRepertoire(p);
    p.effectFrames = Math.max(0, p.effectFrames - 1);
    p.hitstun = Math.max(0, p.hitstun - 1);
    p.blockstun = Math.max(0, p.blockstun - 1);
    p.throwImmune = Math.max(0, p.throwImmune - 1);
    if (!p.hitstun && !p.blockstun) p.combo = null;
    p.shieldDelay = Math.max(0, p.shieldDelay - 1);
    if (!p.shieldDelay) p.shield = Math.min(p.profile.shield, p.shield + 1);
    if (!p.action) p.facing = target.x >= p.x ? 1 : -1;
    const tagging = state.teams?.[i].tag;
    if (p.buffer && !tagging && p.action?.kind !== 'taunt') {
      startAction(state, i, p.buffer.kind, input);
      if (p.buffer && --p.buffer.remaining <= 0) p.buffer = null;
    }
    const locked = tagging || p.hitstun || p.blockstun || !!p.action,
      direction = input.guard ? -p.facing : Number(!!input.right) - Number(!!input.left);
    p.guarding =
      !tagging && !p.action && !p.hitstun && p.y === 0 && direction === -p.facing
        ? input.down
          ? 'low'
          : 'high'
        : null;
    if (!locked) {
      if (!input.down && !input.guard) {
        const slowed = p.kit?.slow || target.encounterState?.thermal?.slowed;
        const speed = finite(p.profile.speed, 2.5) * (slowed ? 0.5 : 1);
        p.x = clampX(p.x + (direction * speed) / ARMAX_RULES.hz);
      }
      if (input.jump && p.y === 0) {
        p.vy = 0.22;
        p.guarding = null;
      }
    }
    if (p.y > 0 || p.vy > 0) {
      p.y = Math.max(0, p.y + p.vy);
      p.vy -= GRAVITY;
      if (p.y === 0) p.vy = 0;
    }
    const action = p.action;
    if (!action) continue;
    const custom = p.kit && !action.encounter;
    // Air attacks finish their active window normally, then recover on landing.
    if (action.landing && action.frame >= action.startup + action.active && p.y > 0) continue;
    action.frame++;
    if (action.kind === 'taunt') {
      if (action.frame === TEAM_RULES.tauntDuration) p.action = null;
      continue;
    }
    if (action.duo) {
      if (action.frame >= action.startup + action.active + action.recovery) p.action = null;
      continue;
    }
    if (action.thermal) {
      if (stepThermalAction(p, target, clampX)) contacts.push({ owner: i, move: { ...action } });
      if (action.ejectionFrame === 1) event(state, 'Surchauffe · cartouche éjectée');
      if (action.frame >= action.startup + action.active + action.recovery) p.action = null;
      continue;
    }
    if (action.triage && action.ejectionFrame !== undefined && action.frame > action.startup + action.active) {
      if (++action.ejectionFrame === 1) event(state, 'Cartouche éjectée · Halek est exposé');
    }
    if (custom) moveRepertoirePlayer(p, action, clampX);
    if (action.frame > action.startup && action.frame <= action.startup + action.active) {
      if (action.triage) {
        if (triageHit(action, p.encounterState, target)) contacts.push({ owner: i, move: { ...action } });
        continue;
      }
      if (custom && activateRepertoireMove(state, i, action, input, clampX)) continue;
      if (!custom && action.charge && !p.profile.encounter?.stationary) p.x = clampX(p.x + action.facing * 0.14);
      if ((action.ranged || action.trap || action.area) && !action.emitted) {
        if (!custom && action.trap)
          state.projectiles = state.projectiles.filter(
            (item) => item.owner !== i || item.ownerFighterId !== p.profile.id || !item.trap,
          );
        const shot = {
          id: action.id,
          owner: i,
          ownerFighterId: p.profile.id,
          x: action.area ? action.targetX : clampX(p.x + action.facing * 0.75),
          y: action.trap || action.area ? 0.12 : p.y + chest(p.profile),
          vx: action.trap || action.area ? 0 : action.facing * 0.17,
          life: action.area ? 4 : action.trap ? 240 : 100,
          armed: action.trap ? 18 : 0,
          trap: !!action.trap || !!action.area,
          area: !!action.area,
          radius: action.area ? action.areaRadius : 0.48,
          move: { ...action, ownerFighterId: p.profile.id },
        };
        if (custom) spawnRepertoireShot(state, shot);
        state.projectiles.push(shot);
        action.emitted = true;
      } else if (action.shieldRestore && !action.emitted) {
        p.shield = Math.min(p.profile.shield, p.shield + 120);
        action.emitted = true;
        event(state, `${p.profile.name} · réserve de bouclier +120 maximum · ${p.specialCharges} charge restante`);
      } else if (!action.ranged && !action.trap && !action.area && !action.shieldRestore && !action.contacted) {
        if (i === 0 && circuit && interceptTriage(state, circuit, action)) {
          action.contacted = true;
          continue;
        }
        const opposing = state.teams?.[1 - i];
        if (
          opposing?.assist &&
          action.level !== 'throw' &&
          action.damage &&
          armaxMeleeHits(p, action, opposing.partner)
        ) {
          hitSupport(opposing, action, applyDamage);
          action.contacted = true;
        }
        if (armaxMeleeHits(p, action, target)) {
          if (action.level === 'throw') {
            if (!target.throwImmune && target.y === 0 && !target.hitstun && !target.blockstun) {
              action.contacted = true;
              if (inputs[1 - i]?.attack === 'throw') {
                target.hitstun = p.hitstun = 12;
                p.action = target.action = null;
                event(state, 'Déprojection');
              } else state.throwPending = { owner: i, move: { ...action }, remaining: ARMAX_RULES.throwTech };
            }
          } else {
            action.contacted = true;
            contacts.push({ owner: i, move: { ...action } });
          }
        }
      }
    }
    if (action.frame >= action.startup + action.active + action.recovery) {
      if (custom) finishRepertoireMove(p, action);
      p.action = null;
    }
  }
  separateBodies(state);
  if (state.teams) queueDuoHits(state, contacts);
  for (const shot of state.projectiles) {
    if (shot.life <= 0) continue;
    const target = state.players[1 - shot.owner];
    shot.x += shot.vx;
    if (state.repertoire) advanceRepertoireShot(state, shot, event);
    if (shot.life <= 0) continue;
    shot.life--;
    shot.armed = Math.max(0, shot.armed - 1);
    if (shot.owner === 0 && circuit && interceptTriage(state, circuit, shot.move, shot)) {
      shot.life = 0;
      continue;
    }
    if (canAssist(state.teamMode) && interceptAssistShot(state, shot)) {
      shot.life = 0;
      continue;
    }
    const opposing = state.teams?.[1 - shot.owner];
    if (opposing?.assist && armaxShotHits(opposing.partner, shot)) {
      hitSupport(opposing, shot.move, applyDamage);
      shot.life = 0;
    }
    if (armaxShotHits(target, shot)) {
      shot.life = 0;
      contacts.push({ owner: shot.owner, move: shot.move });
    }
    if (Math.abs(shot.x) > BOUNDS + 1) shot.life = 0;
  }
  if (canAssist(state.teamMode)) {
    for (let side = 0; side < 2; side++) releaseAssist(state, side, clampX, contacts);
  }
  // Snapshot contacts before damage resolution so equally active hits can trade.
  // Resolve defense after both actors read this step's input, without side bias.
  for (const hit of contacts) hit.isBlocked = blocked(state.players[1 - hit.owner], hit.move);
  const resolved = state.repertoire ? contacts.map((hit) => reactToRepertoireHit(state, hit)) : contacts;
  for (const hit of resolved) if (hit) contact(state, hit);
  if (state.throwPending && state.players[state.throwPending.owner].hitstun) state.throwPending = null;
  if (state.teams) finishTeamStep(state, clampX, event);
  if (state.repertoire) countRepertoireDevices(state);
  if (state.players[1].encounterState?.thermal) updateThermalField(state.players[1], state.players[0]);
  state.projectiles = state.projectiles.filter((shot) => shot.life > 0);
  if (!state.duo) resolveRound(state);
  return state;
}
export function armaxCPUInput(state) {
  if (
    state.mode === 'local' ||
    state.phase !== 'playing' ||
    state.paused ||
    state.hitstop ||
    state.throwPending ||
    state.duo
  )
    return {};
  const p = state.players[1],
    target = state.players[0],
    distance = Math.abs(target.x - p.x);
  if (p.hitstun || p.blockstun || p.action) return {};
  if (state.teams) {
    const teamInput = cpuTeamInput(state);
    if (teamInput) return teamInput;
  }
  if (p.encounterState) {
    const routine = p.encounterState,
      phase = p.profile.encounter.phases[routine.phase],
      stationary = p.profile.encounter.stationary;
    const defense = rushDefenseInput(routine.defense, state.frame);
    if (defense) return defense;
    if (routine.noticeFrames || routine.cooldown) return {};
    const close = ['melee', 'throw', 'charge'].includes(phase.action),
      range = phase.action === 'throw' ? 0.65 : phase.action === 'charge' ? 2.6 : routine.thermal ? 1.55 : 1.9;
    if (close && distance > range && !stationary) return { left: target.x < p.x, right: target.x > p.x };
    if (phase.action === 'shield' && (!p.specialCharges || p.shield >= p.profile.shield)) {
      // The support reserve is finite. When unavailable, only a normal physical
      // strike is used; it does not silently create another shield charge.
      if (distance > 1.4 && !stationary) return { left: target.x < p.x, right: target.x > p.x };
      return { attack: 'encounter' };
    }
    return { attack: 'encounter' };
  }
  const phase = state.frame % 180;
  if (target.action && distance < 2.5 && phase < 75) return { guard: true, down: target.action.level === 'low' };
  if (state.repertoire && armaxRepertoire(p.profile.id)) {
    if (p.profile.id === 'nacre_ghoran_brakk' && p.meter >= 100 && distance > 0.7) {
      return { left: target.x < p.x, right: target.x > p.x };
    }
    if (p.kit.salvos === 0 && distance > 2.4) return { attack: 'S4' };
    if (p.specialCharges && p.shield <= p.profile.shield - 120 && distance > 2.5) return { attack: 'S' };
    if (phase === 60 && distance < 2) return { attack: specialButtons[1 + (Math.floor(state.frame / 180) % 3)] };
  }
  if (distance > 1.2) {
    if (distance > 3 && phase === 0) return { attack: 'S' };
    return { left: target.x < p.x, right: target.x > p.x };
  }
  if (state.frame % 22 === 0)
    return {
      attack:
        p.meter >= 100 && !cpuSavingForDuo(state) ? 'super' : ['L', 'M', 'H', 'S'][Math.floor(state.frame / 22) % 4],
    };
  return {};
}
