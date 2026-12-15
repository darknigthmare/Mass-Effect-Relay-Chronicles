// Single intervention per side. The support is a separate, vulnerable body,
// not a third player. Its arrivals and departures never claim input focus.
const effects = {
  nacre_mara_vey: { effect: 'shot', damage: 65, speed: 0.13 },
  nacre_tavin_rhex: { effect: 'screen' },
  nacre_ilyra_senn: { effect: 'push', damage: 45, range: 2.35, push: 1.25 },
  nacre_keela_vess: { effect: 'relay', damage: 70, armed: 12, life: 16 },
  nacre_ghoran_brakk: { effect: 'charge', damage: 85, range: 1.35, push: 0.85, travel: 1.9 },
  nacre_neral_vesh: { effect: 'dash', damage: 55, range: 1.2, travel: 2.65 },
  nacre_selek_dhan: { effect: 'beacon', damage: 75, armed: 24, life: 120 },
  nacre_varek_hesk: { effect: 'strike', damage: 80, range: 2.05 },
  nacre_dalo_ruun: { effect: 'shield' },
  nacre_nyra_korr: { effect: 'shot', damage: 80, speed: 0.105 },
};

export function beginAssist(state, side, name, clampX) {
  const team = state.teams[side],
    p = state.players[side],
    support = team.partner;
  const effect = effects[support.profile.id].effect;
  support.x = clampX(p.x - 0.8 * p.facing);
  support.facing = p.facing;
  team.assist = { id: state.nextAction++, name, effect, phase: 'entry', frame: 0, emitted: false };
}

export function advanceAssist(team, target, clampX) {
  const { assist: a, partner: p } = team;
  a.frame++;
  a.phase = a.frame <= 18 ? 'entry' : a.frame <= 36 ? 'action' : 'exit';
  const { travel } = effects[p.profile.id];
  if (a.phase === 'action' && travel) {
    // Brakk stops on contact. Vesh can pass the opponent and strike back.
    const distance = (target.x - p.x) * p.facing;
    const step = a.effect === 'charge' ? Math.min(travel / 18, Math.max(0, distance - 0.4)) : travel / 18;
    p.x = clampX(p.x + p.facing * step);
  }
  if (a.phase === 'exit') p.x = clampX(p.x - p.facing * 0.04);
}

export function finishAssist(team, cooldown) {
  team.assist = null;
  team.cooldown = cooldown;
}

export function hitSupport(team, move, applyDamage) {
  const { partner, assist } = team;
  if (!assist || !partner.hp || !move.damage || move.level === 'throw') return;
  applyDamage(partner, move.damage);
  partner.shieldDelay = 300;
  partner.lastHit = 'hit';
  partner.effectFrames = 14;
  assist.interrupted = true;
}

// Called after the step's actual fighter contacts, so a strike landing on the
// release step can still stop the partner. No refunds on failed interventions.
export function releaseAssist(state, owner, clampX, contacts) {
  const team = state.teams[owner],
    { assist: a, partner: p } = team;
  if (!a || a.frame !== 36 || a.interrupted || !p.hp) return;
  const lead = state.players[owner],
    target = state.players[1 - owner];
  if (!lead.hp || !target.hp) return;
  const info = effects[p.profile.id];
  a.emitted = true;
  if (a.effect === 'shield') {
    lead.shield = Math.min(lead.profile.shield, lead.shield + 60);
    return;
  }
  if (a.effect === 'screen') {
    team.screen = { x: clampX(lead.x + lead.facing * 0.9), frames: 180 };
    return;
  }
  const trap = a.effect === 'relay' || a.effect === 'beacon';
  const shot = a.effect === 'shot';
  if (a.effect === 'dash') p.facing = target.x >= p.x ? 1 : -1;
  const move = {
    id: a.id,
    name: a.name,
    kind: 'S',
    commandId: 'assist',
    ownerFighterId: p.profile.id,
    assist: true,
    damage: info.damage,
    level: trap ? 'low' : 'mid',
    ranged: shot,
    trap,
    facing: p.facing,
    hitstop: 6,
    hitstun: 14,
    blockstun: 12,
    push: info.push,
  };
  if (trap || shot) {
    state.projectiles.push({
      id: a.id,
      owner,
      ownerFighterId: p.profile.id,
      assist: true,
      move,
      x: clampX(p.x + (trap ? 1.65 : 0.6) * p.facing),
      y: trap ? 0.12 : 1.46,
      vx: trap ? 0 : p.facing * info.speed,
      armed: info.armed ?? 0,
      life: info.life ?? 130,
      trap,
      radius: trap ? 0.76 : 0.48,
    });
    return;
  }
  const distance = (target.x - p.x) * p.facing;
  if (distance >= -0.15 && distance <= info.range && target.y < 1.1) contacts.push({ owner, move });
}

// Only one projectile is absorbed by the screen. A low strike can dismantle
// a visible support relay without earning meter or contacting its owner.
export function interceptAssistShot(state, shot) {
  const opposing = 1 - shot.owner;
  const { screen } = state.teams[opposing];
  if (
    screen &&
    shot.move.ranged &&
    shot.move.kind === 'S' &&
    shot.move.effect !== 'biotic_projectile' &&
    Math.abs(shot.x - screen.x) < 0.25
  ) {
    state.teams[opposing].screen = null;
    return true;
  }
  if (!shot.assist || !shot.trap) return false;
  const p = state.players[opposing],
    a = p.action;
  if (
    p.y > 0 ||
    !a ||
    a.level !== 'low' ||
    a.trap ||
    a.ranged ||
    a.contacted ||
    !a.damage ||
    a.frame <= a.startup ||
    a.frame > a.startup + a.active
  )
    return false;
  const delta = (shot.x - p.x) * a.facing;
  if (delta < -0.15 || delta > a.range) return false;
  a.contacted = true;
  return true;
}
