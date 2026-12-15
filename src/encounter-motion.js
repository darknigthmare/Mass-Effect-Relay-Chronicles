// All clocks and offsets live on WorldView actors. Tactical positions remain the
// destinations and never include a reaction, a lunge or a fly-in.
const families = {
  'recon-drone': 'drone', 'rocket-drone': 'drone', 'assault-drone': 'drone',
  colossus: 'walker', armature: 'walker', turret: 'turret', thorian: 'root',
  stalker: 'leaper', sapper: 'leaper', 'saren-final': 'leaper',
  'rachni-worker': 'swarm', rachni: 'swarm', creeper: 'swarm', husk: 'swarm',
  krogan: 'heavy', battlemaster: 'heavy', 'geth-destroyer': 'heavy', juggernaut: 'heavy', wrex: 'heavy',
  asari: 'adept', benezia: 'adept', liara: 'adept', saren: 'adept',
  geth: 'infantry', 'rocket-geth': 'infantry', 'shock-geth': 'infantry', 'geth-sniper': 'infantry',
};
const clamp = t => Math.min(1, Math.max(0, t));
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
// The leading edge is shorter than the recovery. Both finish at zero speed.
const impulse = (t, peak) => t < peak ? ease(t / peak) : 1 - ease((t - peak) / (1 - peak));
const orders = new Set(['shoot', 'burst', 'signature']);
const support = new Set(['medigel', 'unity', 'cover', 'barrier', 'reposition']);

export function syncEncounterMotion(actor, slot, initial) {
  const { basePosition, key, state } = actor;
  if (initial || !actor.motion) {
    const family = Object.hasOwn(families, key) ? families[key] : 'crew';
    actor.motion = {
      family, slot, x: basePosition.x, z: basePosition.z,
      side: actor.enemy ? -1 : 1,
      anchored: family === 'turret' || family === 'root',
      weight: family === 'walker' ? .24 : family === 'heavy' ? .55 : 1,
      // Reinforcements arrive during active play and have their own entrance.
      arrival: !initial && state.bossPhaseRole ? 0 : null,
      alive: actor.alive, lifeTime: Infinity, time: 0,
    };
  }
  const m = actor.motion;
  if (m.alive !== actor.alive) {
    m.alive = actor.alive;
    m.lifeTime = 0;
    m.order = m.hit = m.arrival = null;
  }
}

// Capture direction at the event. A target can move or be retired while a
// reaction plays; no reference to its view or simulation needs to survive.
function directedCue(from, to, action) {
  const dx = to ? to.basePosition.x - from.basePosition.x : 0;
  const dz = to ? to.basePosition.z - from.basePosition.z : 0;
  const distance = Math.hypot(dx, dz);
  return { action, age: 0, distance, x: distance ? dx / distance : from.motion.side, z: distance ? dz / distance : 0 };
}

export function cueEncounterMotion(source, target, type, action, shieldDamage) {
  if (type === 'action' && source?.motion && source.alive) {
    source.motion.order = directedCue(source, target, action);
  }
  if (target?.motion && target.alive && ['damage', 'blocked', 'resist'].includes(type)) {
    target.motion.hit = {
      ...directedCue(target, source, action),
      force: type !== 'damage' ? .22 : shieldDamage > 0 ? .52 : 1,
    };
  }
}

function enter(m, progress) {
  const t = clamp(progress);
  const remaining = 1 - ease(t);
  const arc = 4 * t * (1 - t);
  m.pose = 'entry';
  if (m.anchored) {
    m.roll = m.side * .05 * arc;
    m.opacity = .38 + .62 * ease(t);
    return;
  }
  const flying = m.family === 'drone', jumping = m.family === 'leaper';
  m.dx = -m.side * (flying ? 2.7 : 1.25 + m.weight) * remaining;
  m.dz = (m.slot % 2 ? -1 : 1) * (flying ? 1.35 : .62) * remaining;
  const stride = Math.sin(t * Math.PI * (m.family === 'swarm' ? 5 : 3));
  m.lift = flying ? 1.2 * remaining : jumping ? .91 * arc : .1 * stride ** 2;
  m.roll = -m.side * (flying ? .17 : .055) * arc;
  m.landing = m.family === 'walker' || m.family === 'heavy' || jumping ? t : null;
}

function attack(m, order) {
  const { action, x, z, age } = order;
  const power = impulse(age / .57, .32);
  let travel = 0;
  m.pose = 'attack';
  if (action === 'strike') {
    // Short anticipation, then a rush towards the actual target; never cross it.
    const rush = impulse((age - .04) / .46, .32);
    travel = Math.min(2.65, Math.max(0, order.distance - .85)) * rush - .16 * impulse(age / .13, .42);
    m.lift += .23 * impulse(age / .34, .47);
    m.roll -= .17 * m.side * rush;
  } else if (orders.has(action)) {
    const kick = impulse(age / .31, .17) + (action === 'burst' ? .8 * impulse((age - .13) / .26, .22) : 0);
    const force = action === 'signature' ? 1.35 : 1;
    travel = -.32 * kick * m.weight * force;
    m.roll += m.side * kick * (m.family === 'walker' ? .035 : .084) * force;
    if (m.family === 'drone') {
      m.dz += .58 * power;
      m.lift += .24 * power;
    } else if (m.family === 'leaper') {
      m.dz -= .56 * power;
      m.lift += .62 * power;
    }
  } else if (support.has(action)) {
    m.roll -= m.side * .054 * power;
  } else {
    travel = (action === 'acid' ? .61 : .39) * power;
    m.roll -= m.side * (action === 'acid' ? .14 : .09) * power;
    if (m.family === 'adept') m.lift += .19 * power;
  }
  if (!m.anchored) {
    m.dx += x * travel;
    m.dz += z * travel;
  }
}

// Evaluate an absolute offset on every render, including a zero-dt redraw.
// The displayed root can chase its anchor without feeding animation back into it.
// Reuse the authored ground, braced and upright poses without rolling the
// horizontal frame. Both battle revival and returning to the field use this clock.
export const RECOVERY_DURATION = .55;
export function commanderRecoveryPose(elapsed, policy, staging) {
  if (policy?.reducedMotion || policy?.spriteShake === false || staging?.reducedMotion
    || !Number.isFinite(elapsed) || elapsed < 0 || elapsed >= RECOVERY_DURATION) return null;
  return elapsed < .11 ? 'down' : elapsed < .33 ? 'hit' : 'aim';
}

export function advanceEncounterMotion(actor, staging, policy, dt) {
  const m = actor.motion;
  const still = staging.reducedMotion || policy?.reducedMotion || policy?.spriteShake === false;
  const follow = still ? 1 : 1 - Math.exp(-dt * 8);
  m.x += (actor.basePosition.x - m.x) * follow;
  m.z += (actor.basePosition.z - m.z) * follow;
  m.time += dt;
  m.lifeTime += dt;
  if (m.arrival !== null && (m.arrival += dt) >= .44) m.arrival = null;
  if (m.order && (m.order.age += dt) >= .57) m.order = null;
  if (m.hit && (m.hit.age += dt) >= .39) m.hit = null;
  m.dx = m.dz = m.lift = m.roll = m.fall = 0;
  m.opacity = 1;
  m.landing = null;
  m.pose = 'idle';
  const progress = staging.duration > 0 ? clamp(staging.elapsed / staging.duration) : 1;
  const statuses = actor.state.statuses || {};
  if (!actor.alive) {
    m.pose = 'down';
    m.fall = still ? 1 : ease(m.lifeTime / .46);
    m.opacity = 1 - .68 * ease(m.fall);
    m.landing = m.fall;
    if (!m.anchored) {
      m.dx = -m.side * .42 * m.weight * m.fall;
      m.lift = .18 * impulse(m.lifeTime / .42, .34);
    }
  } else if (statuses.stasis > 0) m.pose = 'stasis';
  else if (staging.phase === 'entry') {
    enter(m, (progress - .08 * (m.slot % 3) - (actor.enemy ? .07 : 0)) / .76);
  } else if (m.arrival !== null) enter(m, m.arrival / .44);
  else if (m.lifeTime < RECOVERY_DURATION) {
    m.pose = 'recover';
    m.opacity = .4 + .6 * ease(m.lifeTime / RECOVERY_DURATION);
    m.lift = .24 * impulse(m.lifeTime / RECOVERY_DURATION, .45);
  } else {
    if (m.family === 'drone' && policy?.ambientPulse !== false) {
      const theta = m.time * 2.65 + m.slot;
      m.lift = Math.sin(theta) * .105;
      m.dz = Math.sin(theta * .5) * .14;
    }
    if (m.order && !statuses.lift && !statuses.singularity) attack(m, m.order);
    if (m.hit) {
      const recoil = m.hit.force * impulse(m.hit.age / .39, .24);
      m.pose = 'impact';
      m.roll += m.side * .13 * recoil * m.weight;
      if (!m.anchored) {
        m.dx -= m.hit.x * .46 * m.weight * recoil;
        m.dz -= m.hit.z * .46 * m.weight * recoil;
      }
    }
    if (staging.phase === 'victory' || staging.phase === 'defeat') {
      const step = ease((progress - .23 - .045 * m.slot) / .55);
      m.pose = staging.phase;
      if (!m.anchored) m.dx += m.side * .62 * m.weight * step;
      m.roll -= m.side * .065 * impulse(step, .5);
    }
  }
  if (still) {
    m.dx = m.dz = m.lift = m.roll = 0;
    m.landing = null;
    m.opacity = actor.alive ? 1 : .32;
  }
  actor.group.position.x = m.x + m.dx;
  actor.group.position.z = m.z + m.dz;
  return m;
}

// Roll in the camera-facing plane around the existing foot pivot. A down pose
// already contains its own fall. Single-pose bodies tip onto a supporting edge.
export function applyEncounterPose(actor, facing) {
  const { motion: m, body } = actor;
  body.material.opacity = m.opacity;
  const tipping = m.fall && !actor.animationFrame?.endsWith('-down') ? m.fall : 0;
  const roll = m.roll + m.side * tipping * (m.family === 'walker' ? .48 : 1.25);
  body.rotation.z = roll;
  if (!roll) return;
  const c = Math.cos(facing), s = Math.sin(facing);
  const center = body.position.x * c - body.position.z * s;
  const height = body.position.y - .05;
  const offset = center * (Math.cos(roll) - 1) - height * Math.sin(roll);
  body.position.x += c * offset;
  body.position.z -= s * offset;
  body.position.y = .05 + height * Math.cos(roll) + center * Math.sin(roll);
  if (tipping) {
    const halfWidth = body.geometry.parameters.width * body.scale.x / 2;
    body.position.y += Math.abs(Math.sin(roll)) * halfWidth;
  }
}
