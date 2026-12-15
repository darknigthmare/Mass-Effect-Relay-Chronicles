// Iven Marr, NACRE_WORLD_BIBLE.md. Recovery and warning durations come from
// the roster. Only the timing/range of each pulse and its aftermath are tuned here.
export const IVEN_ID = 'nacre_boss_17';
const JET_REACH = 1.8;
const RETREAT_FRAMES = 20;
const FIELD_FRAMES = 90;

export function createThermalState() {
  return { heat: 0, cooling: false, pressure: 0, valve: 0, loaded: false, zone: null, slowed: false };
}

export function thermalProfile(profile) {
  const hints = [
    ['Capsule de refroidissement', 'Sortir de la cible bleue. Le sol refroidi ralentit la marche, pas le saut.'],
    ['Prélèvement', 'Frapper Iven avant la fin du prélèvement pour lui faire perdre la pression.'],
    ['Jet court', 'Éviter ou garder le jet de face, puis attaquer Iven pendant son retrait.'],
  ];
  profile.encounter.phases.forEach((phase, i) => {
    [phase.actionName, phase.counterplay] = hints[i];
    phase.action = i === 2 ? 'melee' : 'zone';
  });
}

export function thermalMove(boss, common) {
  const { phase, thermal, noticeFrames, cooldown } = boss.encounterState;
  if (noticeFrames || cooldown) return null;
  // The second phase alternates between drawing a cartridge and spending it
  // on a capsule. An interrupted draw must start again at the other valve.
  const index = phase === 1 && thermal.loaded ? 0 : phase;
  const data = boss.profile.encounter.phases[index];
  if (index === 1) thermal.valve = thermal.valve === 1 ? 2 : 1;
  return {
    ...common,
    encounter: true,
    kind: 'S',
    name: data.actionName,
    thermal: ['capsule', 'reload', 'jet'][index],
    area: index === 0,
    areaType: 'zone',
    areaRadius: 1.1,
    range: JET_REACH,
    startup: data.warning,
    active: [4, 1, 6][index],
    recovery: data.recovery,
    damage: index === 1 ? 0 : 120,
    level: index === 0 ? 'low' : 'mid',
    hitstun: 28,
    blockstun: 16,
    ejectionFrame: 0,
  };
}

// The field belongs to the encounter, never to the fighter's own kit.
// Jumping or crossing its edge restores the normal walking speed immediately.
export function updateThermalField(boss, target) {
  const { thermal, phase } = boss.encounterState;
  if (!boss.action) {
    if (!thermal.loaded) thermal.pressure = 0;
    if (phase === 2 || thermal.cooling) thermal.heat = 0;
    thermal.cooling = false;
  }
  const zone = thermal.zone;
  if (zone && --zone.frames <= 0) thermal.zone = null;
  thermal.slowed = !!thermal.zone && target.y === 0 && Math.abs(target.x - zone.x) < zone.radius;
}

export function stepThermalAction(boss, target, clampX) {
  const a = boss.action,
    t = boss.encounterState.thermal;
  const elapsed = a.frame - a.startup;
  if (a.thermal === 'reload') {
    if (elapsed <= 0) t.pressure = Math.floor((99 * a.frame) / a.startup);
    if (elapsed === 1) {
      t.pressure = 100;
      t.loaded = true;
    }
    return false;
  }
  if (elapsed <= 0) {
    if (a.thermal === 'jet') t.heat = Math.floor((100 * a.frame) / a.startup);
    return false;
  }
  if (elapsed === 1 && a.thermal === 'capsule') {
    // The current step already applied movement. Count the next 90 steps.
    t.zone = { x: a.targetX, radius: a.areaRadius, frames: FIELD_FRAMES + 1 };
    t.heat = t.loaded ? 100 : t.heat + 50;
    t.loaded = false;
    t.pressure = 0;
  }
  if (t.heat === 100) t.cooling = true;
  if (elapsed > a.active) {
    if (t.cooling) {
      if (a.ejectionFrame === 0) a.ejectionX = boss.x;
      a.ejectionFrame++;
      t.heat = Math.max(0, 100 - 5 * a.ejectionFrame);
      if (a.thermal === 'jet' && a.ejectionFrame <= RETREAT_FRAMES) {
        boss.x = clampX(boss.x - 0.065 * a.facing);
      }
    }
    return false;
  }
  if (a.contacted) return false;
  const dx = (target.x - boss.x) * a.facing;
  const hits =
    a.thermal === 'capsule'
      ? target.y < 0.5 && Math.abs(target.x - a.targetX) < a.areaRadius
      : target.y < 1.2 && dx >= 0 && dx <= a.range;
  if (hits) a.contacted = true;
  return hits;
}
