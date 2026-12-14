import { armaxMeleeHits } from './armax-hitboxes.js';

// Nacre-specific effects run on simulation steps, never on render frames.
// The caller owns the arena bounds, the contact queue and damage resolution.
const ownedDevice = (shot, owner, id) => shot.owner === owner && shot.ownerFighterId === id && shot.device;
const hasDevice = (shot, owner, id) => ownedDevice(shot, owner, id) && shot.life > 0;
const active = (a) => a && a.frame > a.startup && a.frame <= a.startup + a.active;
const lightProjectile = (m) => m.ranged && m.kind === 'S' && m.effect !== 'biotic_projectile' && !m.encounter;

export function tickRepertoire(player) {
  const k = player.kit;
  if (k.droneDestroyed && --k.droneDestroyed.frames <= 0) k.droneDestroyed = null;
  for (const key of ['cloak', 'reading', 'cooldown', 'slow', 'stasis', 'immunity']) {
    if (k[key] > 0) k[key]--;
  }
  for (const key of ['cover', 'marker']) {
    if (k[key] && --k[key].frames <= 0) k[key] = null;
  }
}

// Called only after checking state locks, cancels, meter and shield capacity.
export function prepareRepertoireMove(state, index, move) {
  const p = state.players[index],
    k = p.kit;
  const devices = state.projectiles.filter((shot) => hasDevice(shot, index, p.profile.id));
  switch (move.effect) {
    case 'projectile':
    case 'retreat_shot':
      if (move.kind !== 'super') {
        if (k.salvos === 0) return false;
        if (k.salvos !== null) k.salvos--;
        if (k.marker) {
          move.marked = true;
          k.marker = null;
        }
      }
      break;
    case 'reload':
      if (k.salvos === 3) return false;
      break;
    case 'trap':
    case 'drone':
      if (k.cooldown || (p.profile.id === 'nacre_keela_vess' && devices.length)) return false;
      break;
    case 'remote_trigger':
      if (!devices.length || devices[0].armed) return false;
      move.deviceId = devices[0].id;
      break;
    case 'self_cleanup':
    case 'recall':
      if (!devices.length) return false;
      break;
    case 'stance':
      if (!k.anchor) return false;
      break;
    case 'melee':
      if (move.kind === 'S' && k.reading) {
        move.hitstun += 12;
        move.range += 0.4;
        k.reading = 0;
      }
      break;
    case 'marker':
      move.targetX = state.players[1 - index].x;
      break;
  }
  // A drone commits to a location before its warning. No homing after startup.
  if (move.effect === 'drone') move.targetX = state.players[1 - index].x;
  if (move.effect !== 'cloak') k.cloak = 0;
  return true;
}

export function moveRepertoirePlayer(p, a, clampX) {
  let delta = 0;
  if (a.frame <= a.startup) {
    if (a.step) delta = a.step / a.startup;
    if (a.effect === 'retreat_shot') delta = -0.9 / a.startup;
    if (a.effect === 'melee') delta = 0.4 / a.startup;
    if (a.effect === 'charge') delta = 1.65 / a.startup;
  } else if (active(a)) {
    if (a.effect === 'feint') delta = -0.2;
    if (a.effect === 'evade') delta = -0.32;
  }
  if (delta) p.x = clampX(p.x + a.facing * delta);
}

// The two channelled actions pay on acceptance but grant their benefit only
// after a vulnerable interval. An interrupt cancels the remaining channel.
export function finishRepertoireMove(p, a) {
  if (a.effect === 'reload') p.kit.salvos = 3;
  if (a.effect === 'shield') p.shield = Math.min(p.profile.shield, p.shield + 120);
}

export function activateRepertoireMove(state, index, action, input, clampX) {
  const p = state.players[index],
    k = p.kit;
  if (action.reactive || ['shield', 'reload'].includes(action.effect)) return true;
  if (action.emitted) return action.utility;
  const effect = action.effect;
  if (effect === 'retreat_shot' && input.holdSpecial) {
    // The retreat alone never spends ammunition. The shot is released if
    // the button is let go during the active window.
    if (action.frame === action.startup + action.active) k.salvos++;
    return true;
  }
  switch (effect) {
    case 'deployable':
      k.cover = { x: clampX(p.x + 0.95 * action.facing), frames: 240 };
      break;
    case 'marker':
      k.marker = { x: action.targetX, frames: 120 };
      break;
    case 'cloak':
      k.cloak = 45;
      break;
    case 'recall':
    case 'self_cleanup':
      state.projectiles = state.projectiles.filter((shot) => !hasDevice(shot, index, p.profile.id));
      break;
    case 'remote_trigger': {
      const shot = state.projectiles.find((item) => item.id === action.deviceId);
      if (shot) {
        shot.move = { ...action };
        shot.life = action.active;
        shot.radius = 1.4;
      }
      break;
    }
    case 'feint':
    case 'evade':
      break;
    default:
      return false;
  }
  action.utility = true;
  action.emitted = true;
  return true;
}

export function spawnRepertoireShot(state, shot) {
  const { owner, move } = shot;
  if (move.effect === 'angled_projectile') {
    shot.vy = 0.061;
    shot.life = 22;
  }
  if (!shot.trap) return;
  const devices = state.projectiles.filter((item) => hasDevice(item, owner, shot.ownerFighterId));
  if (state.players[owner].profile.id === 'nacre_selek_dhan') {
    if (devices.length >= 2) devices[0].life = 0;
  } else {
    for (const previous of devices) previous.life = 0;
  }
  shot.device = true;
  if (move.effect === 'drone') {
    shot.x = move.targetX;
    shot.hp = 1;
    shot.armed = 30;
    shot.radius = 0.85;
    shot.life = shot.armed + 4;
  }
}

// The drone's anchor is exposed through the last warning step. A grounded
// low strike can spend its one contact here instead of hitting a fighter.
// Natural discharge, expiry, recall and a hand-off are not destructions.
function interceptDrone(state, shot, event) {
  if (!shot.armed || shot.hp !== 1 || shot.ownerFighterId !== 'nacre_keela_vess') return false;
  const opponent = state.players[1 - shot.owner],
    attack = opponent.action;
  if (
    opponent.y !== 0 ||
    !active(attack) ||
    attack.level !== 'low' ||
    !attack.damage ||
    attack.contacted ||
    attack.trap ||
    attack.ranged ||
    attack.reactive ||
    !armaxMeleeHits(opponent, attack, shot)
  )
    return false;
  const source = state.players[shot.owner];
  if (source.profile.id !== shot.ownerFighterId) return false;
  attack.contacted = true;
  shot.hp = shot.life = 0;
  shot.destroyed = true;
  source.kit.droneDestroyed = { id: shot.id, x: shot.x, y: shot.y, frames: 20 };
  source.kit.cooldown = 180;
  event(state, 'Drone détruit · Décharge annulée · Récupération de 3 s');
  return true;
}

export function advanceRepertoireShot(state, shot, event) {
  if (shot.move.effect === 'drone' && interceptDrone(state, shot, event)) return;
  if (shot.vy) shot.y += shot.vy;
  if (shot.device) {
    // Only the oldest live beacon can arm. Its replacement still has to wait.
    const first = state.projectiles.find((item) => hasDevice(item, shot.owner, shot.ownerFighterId));
    if (first && first !== shot) shot.armed = Math.max(2, shot.armed);
  }
  const k = state.players[1 - shot.owner].kit;
  if (k.cover && lightProjectile(shot.move) && Math.abs(shot.x - k.cover.x) <= 0.25) {
    k.cover = null;
    shot.life = 0;
  }
}

function countDevices(state, owner, p) {
  if (
    p.profile.id === 'nacre_keela_vess' &&
    state.projectiles.some(
      (shot) => ownedDevice(shot, owner, p.profile.id) && shot.life <= 0 && shot.move.effect !== 'drone',
    )
  )
    p.kit.cooldown = 180;
  p.kit.devices = state.projectiles.filter((shot) => hasDevice(shot, owner, p.profile.id)).length;
}

export function countRepertoireDevices(state) {
  for (const [owner, p] of state.players.entries()) {
    countDevices(state, owner, p);
    if (state.teamMode === 'tag' || state.teamMode === 'hybrid') countDevices(state, owner, state.teams[owner].partner);
  }
}

// Reactions alter a snapshot of the incoming contact before ordinary damage
// processing. A returned counter goes through the normal scaling / meter code.
export function reactToRepertoireHit(state, hit) {
  const source = state.players[hit.owner],
    p = state.players[1 - hit.owner];
  const a = p.action,
    k = p.kit,
    m = hit.move;
  if (k.stasis) return null;
  if (hit.isBlocked) {
    k.cloak = 0;
    if (m.kind === 'H' && p.profile.id === 'nacre_ghoran_brakk') k.anchor = Math.min(2, k.anchor + 1);
    return hit;
  }
  if (!a || m.level === 'throw' || (source.x - p.x) * a.facing < 0) return hit;
  const stepping = a.commandId === '6H' && a.frame <= a.startup + a.active;
  if (
    k.anchor &&
    !a.absorbed &&
    ((stepping && m.kind === 'L' && m.level !== 'low') || (active(a) && a.effect === 'stance' && lightProjectile(m)))
  ) {
    k.anchor--;
    a.absorbed = true;
    return null;
  }
  if (!active(a) || a.contacted) return hit;
  if (a.effect === 'barrier') return null;
  if (a.effect === 'defense') {
    a.contacted = true;
    hit.move = { ...m, damage: Math.floor(m.damage / 2) };
    return hit;
  }
  const parry = a.effect === 'projectile_parry' && lightProjectile(m);
  const counter = a.effect === 'counter' && m.level !== 'low' && !m.ranged && !m.trap && !m.area;
  if (!parry && !counter) return hit;
  a.contacted = true;
  if (counter) k.reading = 120;
  return { owner: 1 - hit.owner, move: { ...a }, isBlocked: false };
}

export function applyRepertoireHit(target, move, shieldBefore) {
  const k = target.kit;
  k.reading = 0;
  k.cloak = 0;
  if (move.effect === 'shield_disrupt' && shieldBefore) target.shieldDelay = 420;
  if (move.effect === 'slow') k.slow = 90;
  if (k.immunity || target.profile.encounter?.stationary) return;
  if (move.effect === 'stasis') {
    k.stasis = 60;
    target.hitstun = 60;
  } else if (
    (move.effect === 'launcher' && !shieldBefore) ||
    (move.effect === 'biotic_projectile' && move.kind === 'super')
  ) {
    target.vy = 0.15;
  } else return;
  if (++k.launches === 2) {
    k.immunity = 90;
    k.launches = 0;
  }
}
