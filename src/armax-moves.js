// Share the checked-in design with the command list. Only combat values are
// copied to a running match. The original design and profiles stay immutable.
import design from '../DLC/LesDettesDeNacre/nacre_roster_design.json' with { type: 'json' };

const roster = new Map(
  design.fighters.map((fighter) => [
    fighter.id,
    Object.freeze({
      normalMoves: Object.freeze(fighter.normalMoves.map(Object.freeze)),
      command: Object.freeze(fighter.command),
      throw: Object.freeze(fighter.throw),
      specials: Object.freeze(fighter.specials.map(Object.freeze)),
      super: Object.freeze(fighter.super),
      resource: fighter.resource,
      finisher: Object.freeze(fighter.finisher),
    }),
  ]),
);

export const armaxRepertoire = (profileId) => roster.get(profileId) ?? null;
export const specialButtons = Object.freeze(['S', 'S2', 'S3', 'S4']);

export function createArmaxKit(id) {
  return {
    salvos: id === 'nacre_mara_vey' ? 3 : null,
    cover: null,
    marker: null,
    cloak: 0,
    anchor: 0,
    reading: 0,
    devices: 0,
    cooldown: 0,
    stasis: 0,
    slow: 0,
    launches: 0,
    immunity: 0,
  };
}

export function armaxResourceLabel(player) {
  const k = player.kit;
  if (!k) return '';
  if (k.stasis) return 'Stase';
  if (k.slow) return 'Ralenti';
  if (k.immunity) return 'Anti-levée';
  switch (player.profile.id) {
    case 'nacre_mara_vey':
      return `Salves ${k.salvos}/3`;
    case 'nacre_tavin_rhex':
      return k.cover ? 'Couvert actif' : 'Sans couvert';
    case 'nacre_ilyra_senn':
      return player.action?.effect === 'barrier' ? 'Barrière' : 'Biotique';
    case 'nacre_keela_vess':
      return k.cooldown ? `Retour ${Math.ceil(k.cooldown / 60)} s` : k.devices ? 'Déployé' : 'Disponible';
    case 'nacre_ghoran_brakk':
      return `Ancrage ${k.anchor}/2`;
    case 'nacre_neral_vesh':
      return k.cloak ? 'Camouflé' : 'Visible';
    case 'nacre_selek_dhan':
      return `Balises ${k.devices}/2`;
    case 'nacre_varek_hesk':
      return k.reading ? 'Lecture prête' : 'En veille';
    case 'nacre_dalo_ruun':
      return `Réserves ${player.specialCharges}/2`;
    case 'nacre_nyra_korr':
      return k.marker ? 'Zone repérée' : 'Sans marque';
    default:
      return '';
  }
}

// Reach, stun, lateral motion and the first impact of each super are prototype
// tuning. Damage, timings, guard heights and costs come from the roster.
const normalStats = {
  L: { range: 1.22, hitstop: 6, hitstun: 22, blockstun: 11 },
  M: { range: 1.48, hitstop: 8, hitstun: 29, blockstun: 15 },
  H: { range: 1.78, hitstop: 10, hitstun: 36, blockstun: 20 },
};
const superEffects = {
  nacre_mara_vey: 'projectile',
  nacre_tavin_rhex: 'projectile',
  nacre_ilyra_senn: 'biotic_projectile',
  nacre_keela_vess: 'tech_pulse',
  nacre_ghoran_brakk: 'command_throw',
  nacre_neral_vesh: 'charge',
  nacre_selek_dhan: 'tech_pulse',
  nacre_varek_hesk: 'melee',
  nacre_dalo_ruun: 'tech_pulse',
  nacre_nyra_korr: 'projectile',
};
const shots = new Set(['projectile', 'retreat_shot', 'biotic_projectile', 'angled_projectile']);
const reactive = new Set(['counter', 'projectile_parry', 'barrier', 'defense', 'stance']);

export function repertoireMove(player, button, request, common) {
  const id = player.profile.id;
  const kit = armaxRepertoire(id);
  if (!kit) return null;
  const air = player.y > 0.05;
  const direction = request.direction;
  const normal = Object.hasOwn(normalStats, button);
  const special = specialButtons.indexOf(button);
  let entry;
  if (normal) {
    const key = (air ? 'j' : request.down ? '2' : direction > 0 ? '6' : direction < 0 ? '4' : '5') + button;
    entry =
      key === kit.command.input
        ? kit.command
        : (kit.normalMoves.find((move) => move.input === key) ??
          kit.normalMoves.find((move) => move.input === '5' + button));
  } else if (!air) {
    if (special >= 0) entry = kit.specials[special];
    if (button === 'throw' || button === 'super') entry = kit[button];
  }
  if (!entry) return null;
  const effect = button === 'super' ? superEffects[id] : entry.kind;
  const command = entry === kit.command;
  const grab = entry.guard === 'throw';
  return {
    ...common,
    ...(normal
      ? normalStats[button]
      : {
          range: grab ? 0.7 : button === 'super' ? 2.4 : 1.85,
          hitstun: grab ? 30 : button === 'super' ? 40 : 34,
        }),
    kind: special >= 0 ? 'S' : button,
    commandId: entry.input,
    effect,
    name: entry.name,
    cost: entry.meterCost ?? 0,
    damage: entry.damage,
    startup: entry.startupFrames,
    active: entry.activeFrames,
    recovery: entry.recoveryFrames,
    level: entry.guard,
    landing: air,
    backThrow: button === 'throw' && direction < 0,
    step: command ? direction * 0.6 : 0,
    ranged: shots.has(effect),
    trap: effect === 'trap' || effect === 'drone',
    charge: effect === 'charge',
    shieldRestore: effect === 'shield',
    reactive: reactive.has(effect),
  };
}

export function repertoireCancel(action, button) {
  if (!action.hit) return false;
  if (action.kind === 'S') return button === 'super';
  if (!Object.hasOwn(normalStats, action.kind)) return false;
  return (
    specialButtons.includes(button) ||
    (action.kind === 'L' && button === 'M') ||
    (action.kind !== 'H' && button === 'H')
  );
}
