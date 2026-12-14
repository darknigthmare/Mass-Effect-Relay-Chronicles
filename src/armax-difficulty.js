// Free duels only. The controller returns ordinary inputs and never writes to
// the match, reads a rival's input buffer or changes the rules of a hit.
import { ARMAX_RULES, armaxCPUInput } from './armax-engine.js';
import { cpuSavingForDuo, cpuTeamInput } from './armax-team.js';

const antiAir = { nacre_mara_vey: 'S2', nacre_ilyra_senn: 'S2', nacre_varek_hesk: 'S4', nacre_nyra_korr: 'S4' };
const forward = (p, rival) => (rival.x < p.x ? { left: true } : { right: true });
const canThrow = (rival, distance) =>
  distance <= 0.7 && !rival.y && !rival.throwImmune && !rival.hitstun && !rival.blockstun;
const canSuper = (p, rival, distance) =>
  p.meter >= ARMAX_RULES.superCost &&
  (p.kit && p.profile.id === 'nacre_ghoran_brakk' ? canThrow(rival, distance) : distance <= 2.4);

// A confirmed contact can be followed by a medium, then a damaging special.
// Avoid utility moves and command grabs against a rival already in hitstun.
function followUp(state, p, rival, distance) {
  const action = p.action;
  if (!action.hit || p.y || !rival.hitstun || rival.effectFrames > 11) return;
  if (action.kind === 'L' && distance <= 1.48) return 'M';
  if (action.kind === 'S' && !cpuSavingForDuo(state) && canSuper(p, rival, distance)) return 'super';
  if (!['M', 'H'].includes(action.kind) || distance > 1.85) return;
  if (!p.kit) return ['shield', 'trap'].includes(p.profile.specialKind) ? null : 'S';
  switch (p.profile.id) {
    case 'nacre_mara_vey':
      return p.kit.salvos ? 'S' : 'S2';
    case 'nacre_tavin_rhex':
      return rival.shield ? 'S4' : 'S';
    case 'nacre_ilyra_senn':
      return rival.shield ? 'S' : 'S2';
    case 'nacre_keela_vess':
      return 'S3';
    case 'nacre_ghoran_brakk':
      return action.kind === 'M' && distance <= 1.78 ? 'H' : 'S4';
    case 'nacre_neral_vesh':
      return 'S3';
    case 'nacre_selek_dhan':
      return 'S2';
    case 'nacre_dalo_ruun':
      return 'S4';
    default:
      return 'S';
  }
}

function defend(state, p, rival, distance, veteran, turn) {
  // A read can fail. A five-frame jab is faster than even the veteran's
  // six-frame minimum recognition time. Neither level knows the next input.
  if (turn % (veteran ? 6 : 2) === 0) return;
  const incoming = rival.action;
  if (
    incoming &&
    incoming.frame >= (veteran ? 6 : 12) &&
    incoming.frame <= incoming.startup + incoming.active &&
    incoming.damage &&
    !incoming.contacted &&
    !incoming.trap &&
    !incoming.ranged &&
    distance <= incoming.range + (incoming.charge ? 1.5 : 0.25)
  ) {
    if (incoming.level === 'throw') return;
    return { guard: true, down: veteran && incoming.level === 'low' };
  }
  for (const shot of state.projectiles) {
    if (shot.owner !== 0) continue;
    const gap = p.x - shot.x;
    if (shot.trap) {
      if (veteran && Math.abs(gap) < 1.2 && shot.armed < 15) return { ...forward(p, rival), jump: true };
    } else if (gap * shot.vx > 0 && Math.abs(gap) < 2.6 && shot.y < p.profile.height * 0.88) {
      if (veteran && turn % 3 === 0 && Math.abs(gap) > 1.55) return { ...forward(p, rival), jump: true };
      return { guard: true };
    }
  }
}

function special(state, p, rival, distance, veteran, turn) {
  const k = p.kit;
  if (distance > 3) {
    if (p.specialCharges && p.profile.shield - p.shield >= 120) return 'S';
    if (k?.salvos === 0) return 'S4';
    if (veteran && k) {
      if (p.profile.id === 'nacre_keela_vess' && !k.devices && !k.cooldown && turn % 4 === 1) return 'S2';
      if (p.profile.id === 'nacre_neral_vesh' && !k.cloak && turn % 6 === 1) return 'S2';
      if (p.profile.id === 'nacre_nyra_korr' && !k.marker && turn % 5 === 1) return 'S2';
      if (
        p.profile.id === 'nacre_tavin_rhex' &&
        !k.cover &&
        rival.profile.specialKind === 'projectile' &&
        turn % 5 === 1
      )
        return 'S2';
    }
    if (p.profile.specialKind === 'projectile' && (k?.marker || turn % (veteran ? 6 : 4) === 1)) return 'S';
  }
  if (p.profile.specialKind === 'charge' && distance > 1.8 && distance < 2.9) return 'S';
  if (k && p.profile.id === 'nacre_selek_dhan' && k.devices) {
    const first = state.projectiles.find(
      (shot) => shot.device && shot.owner === 1 && shot.ownerFighterId === p.profile.id,
    );
    if (first && !first.armed && Math.abs(rival.x - first.x) < 1.3) return 'S3';
  }
  if (distance > 1.4 && distance < 2.1 && !k?.devices && !k?.cooldown && turn % 3 === 1) {
    if (p.profile.specialKind === 'trap') return 'S';
    if (k && p.profile.id === 'nacre_dalo_ruun') return 'S2';
  }
}

function decide(state, p, rival, distance, veteran, turn) {
  if (p.y) return p.vy < 0 && p.y < 1.8 && distance < 1.45 ? { attack: 'M' } : forward(p, rival);
  const defense = defend(state, p, rival, distance, veteran, turn);
  if (defense) return defense;
  if (state.teams && (veteran || turn % 4 === 0)) {
    const input = cpuTeamInput(state);
    // Withdrawal needs breathing room. The duo opener needs close range,
    // even in a tag-only match or when the partner has both roles.
    if (input && (input.team !== 'tag' || distance > 1.8 || rival.hitstun)) return input;
  }
  if (!veteran && turn % 3 === 0) return {};
  if (veteran && p.kit && rival.y > 0.8 && distance < 1.85) {
    if (antiAir[p.profile.id]) return { attack: antiAir[p.profile.id] };
  }
  if (
    !cpuSavingForDuo(state) &&
    !rival.guarding &&
    rival.y < 1.2 &&
    canSuper(p, rival, distance) &&
    (veteran || turn % 2 === 0)
  )
    return { attack: 'super' };
  if (veteran && rival.guarding && distance < 1.4 && !rival.blockstun) {
    if (!canThrow(rival, distance)) return forward(p, rival);
    return { attack: p.kit && p.profile.id === 'nacre_ghoran_brakk' ? 'S2' : 'throw' };
  }
  const attack = special(state, p, rival, distance, veteran, turn);
  if (attack) return { attack };
  if (distance > (veteran ? 1.45 : 1.22)) return forward(p, rival);
  if (!veteran) return { attack: ['M', 'H', 'L', 'M'][turn % 4] };
  if (rival.y > 1.2) return { guard: true };
  if (turn % 5 === 0) return { attack: 'H' };
  return { attack: distance <= 1.22 ? 'L' : 'M', down: turn % 3 === 0 };
}

export function createArmaxOpponent(difficulty) {
  if (difficulty !== 'easy' && difficulty !== 'veteran') return armaxCPUInput;
  const veteran = difficulty === 'veteran';
  const cadence = veteran ? 5 : 18;
  let fighter, target, next, held, turn;
  return (state) => {
    if (state.mode !== 'cpu' || state.phase !== 'playing' || state.paused || state.hitstop || state.duo) return {};
    const [rival, p] = state.players;
    if (p.encounterState) return armaxCPUInput(state);
    // New matches, rounds and either side's tag replace actor identities.
    if (fighter !== p || target !== rival) {
      fighter = p;
      target = rival;
      turn = 0;
      next = state.frame + cadence;
      held = {};
    }
    if (state.throwPending) {
      const { owner, remaining } = state.throwPending;
      return veteran && owner === 0 && remaining === ARMAX_RULES.throwTech - 6 && turn % 2 ? { attack: 'throw' } : {};
    }
    const distance = Math.abs(rival.x - p.x);
    if (p.hitstun || p.blockstun || p.action || state.teams?.[1].tag) {
      held = {};
      // Leave an opening after a commitment. Only confirmed hits can be cancelled.
      next = state.frame + (veteran ? 3 : 16);
      if (!veteran || !p.action || p.hitstun || p.blockstun || state.teams?.[1].tag) return {};
      const attack = followUp(state, p, rival, distance);
      return attack ? { attack } : {};
    }
    if (state.frame < next) return held;
    next = state.frame + cadence;
    const command = decide(state, p, rival, distance, veteran, ++turn);
    // Hold only movement and guard. Attacks, jumps and team commands are taps.
    held = command.attack || command.jump || command.team ? {} : command;
    return command;
  };
}
