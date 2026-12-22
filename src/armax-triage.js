// Halek Orr, NACRE_WORLD_BIBLE.md. Timings for the warnings and recovery
// come from the profile. Sector spacing and pulse intervals are tuning values.
export const HALEK_ID = 'nacre_boss_03';
const PULSE = 4,
  INTERVAL = 12,
  RADIUS = 0.74;

export function triageProfile(profile) {
  const hints = [
    ['Contrôle croisé', 'Détruire la balise câblée avec un coup bas ou sortir de sa zone. La croix est un leurre.'],
    ['Nouvelle expertise', 'Frapper la sonde debout ou à distance puis attaquer Halek pendant la reconnexion.'],
    ['Facture finale', 'Éviter les secteurs 1, 2, 3 puis attaquer Halek pendant l’éjection de la cartouche.'],
  ];
  profile.encounter.phases.forEach((phase, i) => {
    [phase.actionName, phase.counterplay] = hints[i];
    phase.action = 'zone';
  });
}

export function planTriage(action, routine, bound, bossX) {
  const final = routine.phase === 2;
  // Freeze the footprint at announcement, leaving a gap between every pair
  // of footprints even at the edge. The numbers identify modules, not sides.
  const direction = action.targetX > 0 ? -1 : 1;
  const first = Math.max(-bound, Math.min(bound, action.targetX));
  const live = routine.phase === 1 ? (routine.nextModule ?? 1) : 1;
  const zones = Array.from({ length: final ? 3 : 2 }, (_, i) => ({
    x: live === 2 ? routine.modules[i] : first + direction * 2.25 * i,
    number: final ? i + 1 : i + 1 === live ? live : 0,
    delay: final ? i * INTERVAL : 0,
  }));
  action.triage = zones;
  action.areaRadius = RADIUS;
  action.active = final ? INTERVAL * 2 + PULSE : PULSE;
  action.targetX = zones.find((zone) => zone.number).x;
  if (final) action.ejectionFrame = 0;
  else action.beaconBroken = false;
  if (routine.phase === 1) {
    // The probe defends the connected module. Keep it in front of Halek
    // even if the player is already at point-blank range.
    const offset = bossX - action.targetX;
    action.probe = {
      x: action.targetX + Math.sign(offset) * Math.min(1.1, Math.abs(offset) / 2),
      y: 1.5,
      radius: 0.55,
      disabled: false,
    };
  }
}

// An interception consumes the attack's one contact without counting as
// damage to a fighter, a combo starter, a confirmed cancel or a meter gain.
export function breakTriageDevice(action, player, move, shot) {
  if (action.beaconBroken !== false || !move.damage || move.level === 'throw' || move.reactive) return false;
  const probe = action.probe;
  const x = probe?.x ?? action.targetX;
  if (shot) {
    if (shot.armed) return false;
    if (probe) {
      // A bolt has horizontal reach but no height, as for a fighter hit.
      // The first sampled position may already be beyond a nearby probe.
      if (shot.trap || Math.abs(shot.y - probe.y) > probe.radius || Math.abs(shot.x - x) >= probe.radius + shot.radius)
        return false;
    } else if (!shot.trap || Math.abs(shot.x - x) >= shot.radius) return false;
  } else {
    const distance = (x - player.x) * move.facing;
    if (distance < -0.15 || distance > move.range || player.y > 0.05 || move.landing) return false;
    const low = move.level === 'low';
    if (probe ? low : !low) return false;
  }
  action.beaconBroken = true;
  if (probe) probe.disabled = true;
  return true;
}

export function triageSignals(action) {
  if (!action?.triage || action.beaconBroken || action.frame > action.startup + action.active) return [];
  const tick = action.frame - action.startup - 1;
  return action.triage.map((zone) => ({
    ...zone,
    highlight:
      !!zone.number &&
      tick < 0 &&
      (action.triage.length === 2 || Math.ceil(action.frame / (action.startup / 3)) === zone.number),
    active: !!zone.number && tick >= zone.delay && tick < zone.delay + PULSE,
  }));
}

export function triageHit(action, routine, target) {
  if (action.frame === action.startup + 1 && routine.phase === 1) {
    routine.modules = action.triage.map((z) => z.x);
    routine.nextModule = action.triage[0].number ? 2 : 1;
  }
  if (action.contacted || target.y >= 0.5) return false;
  const pulse = triageSignals(action).find((zone) => zone.active);
  if (!pulse || Math.abs(target.x - pulse.x) >= action.areaRadius) return false;
  action.contacted = true;
  return true;
}
