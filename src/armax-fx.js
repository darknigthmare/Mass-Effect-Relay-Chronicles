// Only request effects the selected opponents can actually trigger.
// These layers read a simulation step and have no hitboxes or independent clocks.
import { ARMAX_EFFECTS, ARMAX_ENEMIES } from './armax-expansion-data.js';
import { armaxRepertoire } from './armax-moves.js';
import { HALEK_ID } from './armax-triage.js';
import { IVEN_ID } from './armax-thermal.js';

const enemyEffects = {
  nacre_enemy_07: ['smoke'],
  nacre_enemy_10: ['cutter', 'heat'],
  nacre_enemy_15: ['scan'],
  nacre_enemy_16: ['hook', 'shard'],
  nacre_enemy_18: ['cutter', 'shard'],
};
const shotKind = (profile) => (profile.species.toLowerCase().includes('asari') ? 'biotic' : 'kinetic');
export const proofArt = ARMAX_EFFECTS.find((fx) => fx.kind === 'proof' && fx.assetAvailable);

export function armaxEffectDefinitions(profiles, repertoire) {
  const needed = new Set(['guard', 'impact']);
  for (const profile of profiles) {
    if (profile.id === HALEK_ID) {
      needed.add('scan');
      continue;
    }
    if (profile.id === IVEN_ID) {
      for (const kind of ['capsule', 'frost', 'steam', 'heat']) needed.add(kind);
      continue;
    }
    for (const kind of enemyEffects[profile.id] ?? []) needed.add(kind);
    const kit = repertoire && armaxRepertoire(profile.id);
    const moves =
      profile.encounter?.phases.map((p) => p.action) ?? (kit ? kit.specials.map((s) => s.kind) : [profile.specialKind]);
    for (const move of moves) {
      if (['projectile', 'angled_projectile', 'biotic_projectile', 'retreat_shot'].includes(move)) {
        const kind = shotKind(profile);
        needed.add(kind);
        if (kind === 'kinetic') {
          needed.add('flare');
          if (profile.specialKind === 'projectile' && !profile.encounter) needed.add('burst');
        }
      }
      if (['trap', 'drone'].includes(move) || (profile.encounter && ['zone', 'pulse', 'sweep'].includes(move)))
        needed.add('trap');
      if (move === 'shield_disrupt') needed.add('overload');
      if (move === 'shield') needed.add('recharge');
      if (move === 'slow') needed.add('frost');
      if (move === 'stance' || move === 'marker') needed.add('anchor');
      if (move === 'cloak') needed.add('smoke');
    }
  }
  const defs = ARMAX_EFFECTS.filter((fx) => fx.assetAvailable && needed.has(fx.kind));
  if (profiles.some((p) => p.id === HALEK_ID)) {
    const probe = ARMAX_ENEMIES.find((p) => p.id === 'nacre_enemy_15' && p.assetAvailable);
    if (probe) defs.push({ ...probe, kind: 'probe' });
  }
  return defs;
}

export function armaxShotKind(shot, profile) {
  if (shot.trap) return 'trap';
  return shot.move.kind === 'super' && shotKind(profile) === 'kinetic' ? 'burst' : shotKind(profile);
}

export function paintArmaxEffects(p, layer, x, floor, width, height) {
  const m = p.action,
    id = p.profile.id;
  const y = floor + p.y;
  if (p.kit?.cloak) {
    const life = p.kit.cloak / 45;
    layer.show('smoke', x, y + 0.57, 2.4, 0.36 * life);
  }
  if (p.effectFrames && p.lastHit === 'hit' && enemyEffects[id]?.includes('shard')) {
    const t = 1 - p.effectFrames / 14;
    layer.show('shard', x - p.facing * (0.25 + t), y + 0.4 + 2 * t - 2.25 * t * t, 0.49, 1 - t, -p.facing, t * 4);
  }
  if (!m) return;
  const elapsed = m.frame - m.startup;
  const active = elapsed > 0 && elapsed <= m.active;
  const dir = m.facing;
  if (m.ranged && m.emitted && elapsed <= 4 && shotKind(p.profile) === 'kinetic') {
    layer.show('flare', x + dir * width * 0.43, y + height * 0.46, 0.84, 1 - elapsed / 5, dir);
  }
  if (!m.encounter) return;
  if (id === 'nacre_enemy_07' && elapsed > 0 && elapsed <= 24) {
    layer.show('smoke', x, y + 0.52, 2.5, 0.32 * (1 - elapsed / 24));
  }
  if (id === 'nacre_enemy_15' && elapsed <= 0) {
    const span = Math.abs(m.targetX - x);
    layer.show('scan', (m.targetX + x) / 2, y + 0.54, Math.min(4, span), 0.55, dir);
  }
  if (id === 'nacre_enemy_16' && elapsed <= m.active) {
    const reach = Math.min(1, m.frame / m.startup);
    layer.show('hook', x + dir * width * 0.37, y + 0.52, 1.3 * reach, 0.96, dir);
  }
  if ((id === 'nacre_enemy_10' || id === 'nacre_enemy_18') && elapsed <= m.active) {
    const intensity = active ? 1 : (0.55 * m.frame) / m.startup;
    layer.show('cutter', x + dir * width * 0.4, y + 0.5, 0.95, intensity, dir);
    if (active && id === 'nacre_enemy_10') layer.show('heat', m.targetX, floor + 0.37, 2.9, 0.92, dir);
  }
}
