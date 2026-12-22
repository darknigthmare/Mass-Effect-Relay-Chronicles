// Explicit catalogue-to-action bindings. Effects and timing remain ATB tuning.
// Companion assignments retain the partial squad/skills references. Individually
// inspected primary evidence is attached only to the attribution it establishes.
import { UNIVERSE_RECORDS, getUniverseRecord } from './universe-data.js';
import { normalizeContext, canAccessContent } from './continuity.js';
import { findBioticTrial } from './chronicle-biotic-trials.js';

const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze); Object.freeze(value);
  }
  return value;
};
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const ACTION_SUFFIXES = {
  ME2: { PULL: 'pull', THROW: 'throw', WARP: 'warp', SINGULARITY: 'singularity', SHOCKWAVE: 'shockwave', SLAM: 'slam',
    REAVE: 'reave', DOMINATE: 'dominate', BARRIER: 'barrier', OVERLOAD: 'overload', INCINERATE: 'incinerate',
    CRYO: 'cryoBlast', HACK: 'hack', 'ENERGY-DRAIN': 'energyDrain', FORTIFICATION: 'fortification', CONCUSSIVE: 'concussiveShot', STASIS: 'stasis',
    ADRENALINE: 'adrenalineRush', NEURAL: 'neuralShock', 'GETH-SHIELD': 'gethShieldBoost',
    DRONE: 'combatDrone', CHARGE: 'bioticCharge', TACTICAL: 'tacticalCloak', 'TECH-ARMOR': 'techArmor', 'AMMO-INCENDIARY': 'ammoIncendiary', 'AMMO-CRYO': 'ammoCryo', 'AMMO-DISRUPTOR': 'ammoDisruptor',
    'AMMO-AP': 'ammoArmorPiercing', 'AMMO-WARP': 'ammoWarp', 'AMMO-SHREDDER': 'ammoShredder' },
  ME3: { PULL: 'pull', THROW: 'throw', WARP: 'warp', SINGULARITY: 'singularity', SHOCKWAVE: 'shockwave', SLAM: 'slam',
    REAVE: 'reave', DOMINATE: 'dominate', BARRIER: 'barrier', OVERLOAD: 'overload', INCINERATE: 'incinerate',
    CRYO: 'cryoBlast', 'ENERGY-DRAIN': 'energyDrain', FORTIFICATION: 'fortification', CONCUSSIVE: 'concussiveShot', STASIS: 'stasis', SABOTAGE: 'sabotage',
    FRAG: 'fragGrenade', STICKY: 'stickyGrenade', DRONE: 'combatDrone', SENTRY: 'sentryTurret', 'DEFENSE-DRONE': 'defenseDrone',
    ADRENALINE: 'adrenalineRush', 'DEFENSE-MATRIX': 'defenseMatrix',
    CHARGE: 'bioticCharge', TACTICAL: 'tacticalCloak', 'TECH-ARMOR': 'techArmor', NOVA: 'nova',
    'AMMO-INCENDIARY': 'ammoIncendiary', 'AMMO-CRYO': 'ammoCryo', 'AMMO-DISRUPTOR': 'ammoDisruptor',
    'AMMO-AP': 'ammoArmorPiercing', 'AMMO-WARP': 'ammoWarp' },
  MEA: { CONCUSSIVE: 'concussiveShot', THROW: 'throw', PULL: 'pull', SHOCKWAVE: 'shockwave', SINGULARITY: 'singularity',
    OVERLOAD: 'overload', INCINERATE: 'incinerate', 'ENERGY-DRAIN': 'energyDrain', FRAG: 'fragGrenade', STICKY: 'stickyGrenade', 'SHIELD-BOOST': 'shieldBoost' },
  GAL: { STASIS: 'stasis', OVERLOAD: 'overload' },
};
const catalogueId = (mediaId, suffix) => `${mediaId}-${mediaId === 'GAL' ? 'PWR' : 'POW'}-${suffix}`;
export const UNIVERSE_POWER_MAPPINGS = freeze(Object.entries(ACTION_SUFFIXES).flatMap(([mediaId, powers]) =>
  Object.entries(powers).map(([suffix, actionId]) => {
    const id = catalogueId(mediaId, suffix), record = getUniverseRecord(id);
    if (!record || record.mediaId !== mediaId || record.fact !== true || !record.sourceIds.length) throw new Error(`Missing power provenance: ${id}`);
    return { catalogId: id, mediaId, name: record.name, actionId, sourceIds: [...record.sourceIds],
      reference: record.reference, sourceUrl: record.sourceUrl, conditions: record.conditions,
      statsBasis: 'ATB adaptation', verification: 'Catalogue fact; action mechanics adapted' };
  })));
const byId = new Map(UNIVERSE_POWER_MAPPINGS.map(power => [power.catalogId, power]));
export const getUniversePowerMapping = id => typeof id === 'string' ? byId.get(id) || null : null;

export const ME3_GARRUS_AMMO_PRIMARY_REFERENCE = freeze({
  sourceUrl: 'https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-3-manuals_PC.pdf',
  sha256: '07ee7dc469e5c6beb85d2050b333647aa29ee9900d83695cfbe28be51726da01',
  reference: 'Manuel PC anglais, page imprimée 5 : capture du panneau des pouvoirs de Garrus, Armor-Piercing Ammo lisible.',
  verification: 'Primary manual image inspected; confirms this attribution, not ranks, progression or ATB parameters',
});

// Unlock conditions are attached to a power, never inferred from its name.
const assignments = {};
function kit(actorId, suffixes, loyalty = []) {
  const mediaId = actorId.split('-')[0];
  assignments[actorId] = suffixes.map(suffix => ({ catalogId: catalogueId(mediaId, suffix), requirement: loyalty.includes(suffix) ? 'loyalty' : null }));
}
kit('ME2-CHR-MIRANDA', ['WARP', 'OVERLOAD', 'SLAM'], ['SLAM']);
kit('ME2-CHR-JACOB', ['PULL', 'AMMO-INCENDIARY', 'BARRIER'], ['BARRIER']);
kit('ME2-CHR-MORDIN', ['INCINERATE', 'CRYO', 'NEURAL'], ['NEURAL']);
kit('ME2-CHR-GARRUS', ['OVERLOAD', 'CONCUSSIVE', 'AMMO-AP'], ['AMMO-AP']);
kit('ME2-CHR-GRUNT', ['CONCUSSIVE', 'AMMO-INCENDIARY', 'FORTIFICATION'], ['FORTIFICATION']);
kit('ME2-CHR-JACK', ['PULL', 'SHOCKWAVE', 'AMMO-WARP'], ['AMMO-WARP']);
kit('ME2-CHR-TALI', ['HACK', 'DRONE', 'ENERGY-DRAIN'], ['ENERGY-DRAIN']);
kit('ME2-CHR-THANE', ['THROW', 'WARP', 'AMMO-SHREDDER'], ['AMMO-SHREDDER']);
kit('ME2-CHR-SAMARA', ['THROW', 'PULL', 'REAVE'], ['REAVE']);
kit('ME2-CHR-MORINTH', ['THROW', 'PULL', 'DOMINATE'], ['DOMINATE']);
kit('ME2-CHR-LEGION', ['HACK', 'DRONE', 'GETH-SHIELD'], ['GETH-SHIELD']);
kit('ME2-CHR-KASUMI', ['OVERLOAD']);
kit('ME2-CHR-ZAEED', ['CONCUSSIVE', 'AMMO-DISRUPTOR']);
kit('ME2-CHR-LIARA', ['WARP', 'SINGULARITY', 'STASIS']);
kit('ME3-CHR-JAMES', ['FORTIFICATION', 'FRAG']);
kit('ME3-CHR-LIARA', ['WARP', 'SINGULARITY', 'STASIS']);
kit('ME3-CHR-GARRUS', ['OVERLOAD', 'CONCUSSIVE', 'AMMO-AP']);
kit('ME3-CHR-EDI', ['OVERLOAD', 'INCINERATE', 'DEFENSE-MATRIX']);
kit('ME3-CHR-JAVIK', ['SLAM']);
kit('ME3-CHR-ASHLEY', ['CONCUSSIVE', 'AMMO-DISRUPTOR']);
kit('ME3-CHR-KAIDAN', ['OVERLOAD', 'BARRIER', 'REAVE', 'CRYO']);
kit('ME3-CHR-TALI', ['SABOTAGE', 'DRONE', 'DEFENSE-DRONE', 'ENERGY-DRAIN']);
kit('ME3-CHR-ARIA', ['REAVE']);
kit('ME3-CHR-NYREEN', ['OVERLOAD', 'INCINERATE']);
kit('MEA-CHR-CORA', ['SHIELD-BOOST']);
kit('MEA-CHR-LIAM', ['FRAG']);
kit('MEA-CHR-JAAL', ['ENERGY-DRAIN', 'STICKY']);
kit('MEA-CHR-DRACK', ['INCINERATE']);
kit('MEA-CHR-PEEBEE', ['PULL']);
kit('GAL-CHR-JACOB', ['STASIS', 'OVERLOAD']);
export const ACTOR_POWER_ASSIGNMENTS = freeze(assignments);
const squadSources = { ME2: ['ME2-SRC-SQUAD'], ME3: ['ME3-SRC-SQUAD'], MEA: ['MEA-SRC-SQUAD', 'MEA-SRC-SKILLS'], GAL: ['GAL-ABIL'] };
const workshopFor = mediaId => `${mediaId.toLowerCase()}-equipment-workshop`;
const preparedLoyaltyScenarios = new Set(['me2-equipment-workshop', 'me2-dlc-specialists']);

export function getActorPowerKit(actorId, rawContext, scenarioId) {
  const context = normalizeContext(rawContext);
  if (!context || typeof actorId !== 'string' || !canAccessContent(actorId, context).ok) return null;
  const selected = own(ACTOR_POWER_ASSIGNMENTS, actorId) ? ACTOR_POWER_ASSIGNMENTS[actorId] : [];
  const unlocked = [], locked = [];
  for (const assignment of selected) {
    const mapping = getUniversePowerMapping(assignment.catalogId);
    if (!mapping || !canAccessContent(mapping.catalogId, context).ok) continue;
    const provenance = { ...mapping, actorCatalogId: actorId, attributionSourceIds: [...squadSources[context.mediaId] || []],
      requirement: assignment.requirement, attributionVerification: 'Secondary squad/skills reference; full source kit not certified 1:1' };
    if (actorId === 'ME3-CHR-GARRUS' && mapping.catalogId === 'ME3-POW-AMMO-AP') {
      provenance.attributionReference = ME3_GARRUS_AMMO_PRIMARY_REFERENCE;
      provenance.attributionVerification = ME3_GARRUS_AMMO_PRIMARY_REFERENCE.verification;
    }
    if (assignment.requirement === 'loyalty' && !(context.mediaId === 'ME2'
      ? preparedLoyaltyScenarios.has(scenarioId) : scenarioId === workshopFor(context.mediaId))) locked.push(provenance);
    else unlocked.push(provenance);
  }
  const powers = unlocked.map(power => power.actionId);
  // Purging is a second order for the same power, not a second catalogue entry.
  if (powers.includes('defenseMatrix')) powers.push('purgeDefenseMatrix');
  return { powers, powerCatalogIds: unlocked.map(power => power.catalogId),
    powerProvenance: unlocked, lockedPowers: locked };
}

/** Canonical active names still lacking a runtime binding remain visible. */
export function unresolvedPowerNames(mediaId, labels, unlockedCatalogIds) {
  const normalize = value => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const enabled = new Set(unlockedCatalogIds.map(id => normalize(getUniverseRecord(id)?.name || '')));
  return labels.filter(label => {
    const name = normalize(label.replace(/ de loyauté$/u, ''));
    return !enabled.has(name);
  });
}

export const ME2_CLASS_PRIMARY_REFERENCE = freeze({
  sourceUrl: 'https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-2-manuals_PC_fr.pdf',
  reference: 'Manuel PC français, pages imprimées 22–24, annexe 2 : classes, armes et pouvoirs',
  verification: 'Primary manual consulted; ATB timing and unlock progression are adapted',
});

// These lists describe permitted skill families, not a canonical level or an
// acquisition history. Only the mapped subset is enabled in a prepared trial.
const shepardClasses = {
  soldier: { name: 'Soldat', weapons: ['pistol', 'assault', 'shotgun', 'sniper'], biotic: false, tech: false,
    ME2: ['ADRENALINE', 'CONCUSSIVE', 'AMMO-DISRUPTOR', 'AMMO-INCENDIARY', 'AMMO-CRYO'],
    ME3: ['ADRENALINE', 'CONCUSSIVE', 'FRAG', 'AMMO-DISRUPTOR', 'AMMO-INCENDIARY', 'AMMO-CRYO'] },
  engineer: { name: 'Ingénieur', weapons: ['pistol', 'smg'], biotic: false, tech: true,
    ME2: ['DRONE', 'OVERLOAD', 'HACK', 'INCINERATE', 'CRYO'],
    ME3: ['DRONE', 'OVERLOAD', 'INCINERATE', 'CRYO', 'SABOTAGE', 'SENTRY'] },
  adept: { name: 'Adepte', weapons: ['pistol', 'smg'], biotic: true, tech: false,
    ME2: ['SINGULARITY', 'THROW', 'PULL', 'SHOCKWAVE', 'WARP'],
    ME3: ['SINGULARITY', 'THROW', 'PULL', 'SHOCKWAVE', 'WARP', 'CLUSTER'] },
  infiltrator: { name: 'Franc-tireur', weapons: ['pistol', 'smg', 'sniper'], biotic: false, tech: true,
    ME2: ['TACTICAL', 'HACK', 'INCINERATE', 'AMMO-DISRUPTOR', 'AMMO-CRYO'],
    ME3: ['TACTICAL', 'INCINERATE', 'SABOTAGE', 'STICKY', 'AMMO-DISRUPTOR', 'AMMO-CRYO'] },
  vanguard: { name: 'Porte-étendard', weapons: ['pistol', 'smg', 'shotgun'], biotic: true, tech: false,
    ME2: ['CHARGE', 'PULL', 'SHOCKWAVE', 'AMMO-INCENDIARY', 'AMMO-CRYO'],
    ME3: ['CHARGE', 'PULL', 'SHOCKWAVE', 'NOVA', 'AMMO-INCENDIARY', 'AMMO-CRYO'] },
  sentinel: { name: 'Sentinelle', weapons: ['pistol', 'smg'], biotic: true, tech: true,
    ME2: ['TECH-ARMOR', 'THROW', 'CRYO', 'OVERLOAD', 'WARP'],
    ME3: ['TECH-ARMOR', 'THROW', 'CRYO', 'OVERLOAD', 'WARP', 'LIFT-GRENADE'] },
};
export const SHEPARD_CLASS_PREPARATIONS = freeze(shepardClasses);
export const RYDER_SKILL_PREPARATIONS = freeze({
  combat: { name: 'Préparation combat', biotic: false, tech: false, suffixes: ['CONCUSSIVE'],
    missing: ['Turbocharge', 'Omni Grenade', 'Passifs de combat et rangs non reproduits'] },
  biotic: { name: 'Préparation biotique', biotic: true, tech: false, suffixes: ['THROW', 'PULL', 'SHOCKWAVE'],
    missing: ['Charge', 'Nova', 'Profils passifs et rangs non reproduits'] },
  tech: { name: 'Préparation technologique', biotic: false, tech: true, suffixes: ['OVERLOAD', 'INCINERATE', 'ENERGY-DRAIN'],
    missing: ['Assault Turret', 'Remnant VI', 'Profils passifs et rangs non reproduits'] },
});

// Shockwave is an existing, same-work biotic action that exposes both
// workshop targets. The second card stays a loan, not a new class power.
export function getBioticTrialBuild(actorId, context, scenarioId, buildId) {
  const trial = findBioticTrial(actorId, context, scenarioId);
  if (!trial || trial.id !== buildId) return null;
  const ids = [catalogueId(trial.mediaId, 'SHOCKWAVE'), trial.catalogId];
  if (!ids.every(id => canAccessContent(id, context).ok && getUniversePowerMapping(id))) return null;
  const powerProvenance = ids.map(id => {
    const mapping = getUniversePowerMapping(id);
    return { ...mapping, actorCatalogId: actorId, requirement: 'workshop-trial',
      attributionSourceIds: [...mapping.sourceIds], attributionVerification: 'ATB exercise only; no canonical class or unlock implied' };
  });
  return freeze({ id: trial.id, name: trial.name, label: trial.name, description: trial.description,
    powers: powerProvenance.map(row => row.actionId), powerCatalogIds: ids, powerProvenance,
    bioticTrial: { mediaId: trial.mediaId, periodId: trial.periodId, scenarioId }, biotic: true, tech: false });
}

export function getPreparationPowers(mediaId, suffixes, actorId) {
  const powerCatalogIds = [], missingPowers = [], powerProvenance = [];
  for (const suffix of suffixes) {
    const id = catalogueId(mediaId, suffix), mapping = getUniversePowerMapping(id), record = getUniverseRecord(id);
    if (mapping) {
      powerCatalogIds.push(id);
      powerProvenance.push({ ...mapping, actorCatalogId: actorId, requirement: 'prepared-build',
        attributionSourceIds: [...mapping.sourceIds], attributionReference: mediaId === 'ME2' ? ME2_CLASS_PRIMARY_REFERENCE : null });
    } else missingPowers.push(record?.name || suffix);
  }
  const powers = powerProvenance.map(power => power.actionId);
  if (mediaId === 'ME3' && powers.includes('techArmor')) powers.push('techArmorDetonate');
  return { powers, powerCatalogIds, powerProvenance, missingPowers };
}

// Consumers may compare all documentary power cards with the smaller binding
// registry; a future card never obtains an action just by sharing a label.
export const UNIVERSE_POWER_CATALOG_IDS = freeze(UNIVERSE_RECORDS.filter(record => record.category === 'powers').map(record => record.id));
