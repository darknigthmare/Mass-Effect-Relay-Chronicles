// Halek Orr, NACRE_WORLD_BIBLE.md. Timings for the warnings and recovery
// come from the profile. Sector spacing and pulse intervals are tuning values.
export const HALEK_ID = 'nacre_boss_03';
const PULSE = 4,
  INTERVAL = 12,
  RADIUS = 0.74;

export function triageProfile(profile) {
  const hints = [
    ['Contrôle croisé', 'Quitter la balise reliée au câble. La croix indique le leurre.'],
    ['Nouvelle expertise', 'Le branchement alterne. Éviter le numéro relié puis profiter de la reconnexion.'],
    ['Facture finale', 'Éviter les secteurs dans l’ordre 1, 2, 3 puis profiter de la récupération.'],
  ];
  profile.encounter.phases.forEach((phase, i) => {
    [phase.actionName, phase.counterplay] = hints[i];
    phase.action = 'zone';
  });
}

export function planTriage(action, routine, bound) {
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
}

export function triageSignals(action) {
  if (!action?.triage || action.frame > action.startup + action.active) return [];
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
