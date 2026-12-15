// Prepared ME2/ME3 signature powers. All distances, damage, durations and costs
// are explicit ATB choices. No campaign, acquisition or original animation is
// produced by enabling a sourced power in an independent chronicle workshop.
import { planChronicleCharge } from './continuation-chronicles-positions.js';
const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const EPSILON = 1e-8;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const alive = actor => !!actor && Number.isFinite(actor.hp) && actor.hp > EPSILON;
const positive = (value, fallback) => Number.isFinite(value) && value >= 0 ? value : fallback;
const power = (actor, field) => Math.max(.05, Math.min(10, positive(actor?.[field], 1)));
const fail = reason => ({ ok: false, reason });

export const CHRONICLE_SIGNATURE_BINDINGS = freeze([
  ...['ME2', 'ME3'].flatMap(mediaId => [
    { catalogId: `${mediaId}-POW-ADRENALINE`, mediaId, actionId: 'adrenalineRush', buildId: 'soldier' },
    { catalogId: `${mediaId}-POW-CHARGE`, mediaId, actionId: 'bioticCharge', buildId: 'vanguard' },
    { catalogId: `${mediaId}-POW-TACTICAL`, mediaId, actionId: 'tacticalCloak', buildId: 'infiltrator' },
    { catalogId: `${mediaId}-POW-TECH-ARMOR`, mediaId, actionId: 'techArmor', buildId: 'sentinel' },
  ]),
  { catalogId: 'ME3-POW-NOVA', mediaId: 'ME3', actionId: 'nova', buildId: 'vanguard' },
]);
export const CHRONICLE_COMPANION_BINDINGS = freeze([
  { catalogId: 'ME2-POW-NEURAL', mediaId: 'ME2', actionId: 'neuralShock', actorCatalogId: 'ME2-CHR-MORDIN', buildId: 'default' },
  { catalogId: 'ME2-POW-GETH-SHIELD', mediaId: 'ME2', actionId: 'gethShieldBoost', actorCatalogId: 'ME2-CHR-LEGION', buildId: 'default' },
  { catalogId: 'ME3-POW-DEFENSE-MATRIX', mediaId: 'ME3', actionId: 'defenseMatrix', actorCatalogId: 'ME3-CHR-EDI', buildId: 'default' },
]);
export const SIGNATURE_ACTIONS = freeze({
  adrenalineRush: { label: 'Poussée d’adrénaline', target: 'self', cooldown: 16, atbCost: 100,
    description: '100 ATB. Votre jauge se remplit deux fois plus vite pendant 6 s au maximum. Le prochain ordre met fin au bonus. Un tir, une rafale ou une attaque signature inflige alors 50 % de dégâts supplémentaires.' },
  neuralShock: { label: 'Choc neural', target: 'enemy', cooldown: 12, atbCost: 100,
    description: '100 ATB. Désoriente un organique sans protection pendant 4 s de base et interrompt sa canalisation. La résistance réduit la durée. Aucun dégât direct.' },
  gethShieldBoost: { label: 'Renfort de bouclier geth', target: 'self', cooldown: 16, atbCost: 100,
    description: '100 ATB. Restaure jusqu’à 50 % de votre bouclier maximal. Pendant 8 s, la régénération reprend 1 s après les dégâts et gagne 6 points par seconde.' },
  defenseMatrix: { label: 'Matrice défensive', target: 'self', cooldown: 20, atbCost: 100,
    description: '100 ATB. Pendant 15 s, réduit les dégâts reçus de 30 % et ralentit votre jauge ATB de 20 %. La purge sacrifie cette protection pour recharger votre bouclier.' },
  purgeDefenseMatrix: { label: 'Purger la matrice', target: 'self', cooldown: 3, atbCost: 100,
    description: '100 ATB. Consomme la matrice active pour restaurer jusqu’à 50 % du bouclier maximal. Votre jauge retrouve son rythme habituel. Le délai de réactivation de la matrice reste inchangé.' },
  bioticCharge: { label: 'Charge biotique', target: 'enemy', cooldown: 12,
    description: 'Arène Chroniques : déplacement vers un contact libre avec la cible, à 12,5 unités ATB maximum. Impact biotique et récupération de la moitié des boucliers maximum. Exposition aux dégâts accrue de 15 % pendant trois secondes ATB. Aucun trajet physique 3D original simulé.' },
  tacticalCloak: { label: 'Camouflage tactique', target: 'self', cooldown: 18,
    description: 'Empêche les nouveaux ordres adverses de cibler le personnage pendant cinq secondes ATB, y compris les zones abstraites de cet essai. Le prochain ordre offensif révèle le personnage ; les tirs bénéficient d’un multiplicateur de 1,5. Les projectiles déjà lancés ne sont pas effacés.' },
  techArmor: { label: 'Technoblindage', target: 'self', cooldown: 20,
    description: 'ME2 : recharge partielle des boucliers et détonation lorsqu’ils cèdent, durant douze secondes ATB. ME3 : protection de 25 % pendant quinze secondes, avec détonation manuelle. Paramètres adaptés, sans rang original simulé.' },
  techArmorDetonate: { label: 'Détoner le technoblindage', target: 'enemies', cooldown: 3,
    description: 'ME3 seulement : retire la protection active et frappe les adversaires conscients. N’accorde aucun nouveau bouclier, aucune munition et aucun soin.' },
  nova: { label: 'Nova', target: 'enemies',
    description: 'ME3 seulement : consomme tout le bouclier courant pour une onde biotique dont les dégâts dépendent de la fraction dépensée. Impossible sans bouclier ; aucune munition consommée.' },
});

const signatureStateAllowed = actor => !!actor && ['ME2', 'ME3'].includes(actor.mediaId)
  && actor.chronicleSignaturePeriod === actor.mediaId.toLowerCase();
export function signatureActionAllowed(actor, actionId) {
  if (!signatureStateAllowed(actor) || !own(SIGNATURE_ACTIONS, actionId)
    || !Array.isArray(actor.powers) || !actor.powers.includes(actionId)
    || !Array.isArray(actor.powerCatalogIds)
    || (actor.lockedPowers !== undefined && !Array.isArray(actor.lockedPowers))) return false;
  if (actionId === 'techArmorDetonate' && actor.mediaId !== 'ME3') return false;
  const lookupId = actionId === 'techArmorDetonate' ? 'techArmor' : actionId === 'purgeDefenseMatrix' ? 'defenseMatrix' : actionId;
  const shepard = actor.catalogId === `${actor.mediaId}-CHR-SHEPARD`;
  const bindings = shepard ? CHRONICLE_SIGNATURE_BINDINGS : CHRONICLE_COMPANION_BINDINGS;
  const binding = bindings.find(item => item.mediaId === actor.mediaId && item.actionId === lookupId);
  return !!binding && (shepard || binding.actorCatalogId === actor.catalogId)
    && actor.buildId === binding.buildId && actor.powerCatalogIds.includes(binding.catalogId)
    && actor.powers.includes(lookupId) && !actor.lockedPowers?.some(item => item?.catalogId === binding.catalogId);
}

const enemyTargets = (actor, targets) => Array.isArray(targets) ? targets.filter(target => alive(target) && target.id !== actor.id
  && (actor.team === undefined || target.team === undefined || target.team !== actor.team)) : [];
const event = (actor, actionId, details) => ({ type: 'chronicleSignature', actorId: actor.id, actionId, ...details });
const emptyPlan = () => ({ ok: true, selfStatus: {}, selfShieldDelta: 0, selfShieldCost: 0,
  damage: [], controls: [], events: [], clearStatuses: [], breakCover: false });

function neuralShockBlock(target, duration) {
  if (target.synthetic || target.type === 'synthetic') return 'Le choc neural exige une cible organique. Les synthétiques y sont insensibles.';
  if (target.statuses?.stasis > EPSILON) return 'La stase protège cette cible contre le choc neural.';
  if (target.shield > EPSILON || target.statuses?.barrier > EPSILON
    || (target.statuses?.fortification > EPSILON && target.fortificationShield > EPSILON)) return 'Retirez les boucliers ou la barrière avant le choc neural.';
  if (target.controlImmune || duration * (1 - (target.controlResistance || 0)) < .1) return 'Cette cible résiste au choc neural.';
  if (target.statuses?.neuralShock > EPSILON) return 'Cette cible est déjà désorientée.';
  return null;
}

/** Pure preflight. Engine commits the returned instructions after native costs. */
export function planSignatureAction({ battle, actor, actionId, targets = [] } = {}) {
  if (!signatureActionAllowed(actor, actionId)) return fail('Cette capacité n’appartient pas à la classe, à l’œuvre ou à la période préparée.');
  if (!alive(actor)) return fail('Ce combattant est hors combat.');
  const plan = emptyPlan(), attack = Math.max(1, positive(actor.attack, 20));
  const enemies = enemyTargets(actor, targets);
  if (actionId === 'adrenalineRush') {
    if (actor.statuses?.adrenalineRush > EPSILON) return fail('La poussée d’adrénaline est déjà active.');
    if (actor.statuses?.sabotage > EPSILON || actor.overheated) return fail('Attendez que votre arme soit opérationnelle.');
    if (actor.weaponSystem === 'thermal-clip' && actor.ammo < 1) return fail('Rechargez avant de préparer le tir accéléré.');
    plan.selfStatus.adrenalineRush = 6;
    plan.events.push(event(actor, actionId, { duration: 6, message: `${actor.name} double la vitesse de sa prochaine jauge ATB. Un tir profite du bonus de dégâts.` }));
    return plan;
  }
  if (actionId === 'defenseMatrix') {
    if (actor.statuses?.defenseMatrix > EPSILON) return fail('La matrice défensive est déjà active.');
    plan.selfStatus.defenseMatrix = 15;
    plan.events.push(event(actor, actionId, { duration: 15, message: `${actor.name} active la matrice pendant 15 s. Dégâts reçus −30 %, vitesse ATB −20 %.` }));
    return plan;
  }
  if (actionId === 'purgeDefenseMatrix' || actionId === 'gethShieldBoost') {
    const purge = actionId === 'purgeDefenseMatrix';
    if (purge && !(actor.statuses?.defenseMatrix > EPSILON)) return fail('Activez d’abord la matrice défensive.');
    if (!purge && actor.statuses?.gethShieldBoost > EPSILON) return fail('Le renfort de bouclier geth est déjà actif.');
    const maximum = positive(actor.maxShield, 0);
    plan.selfShieldDelta = Math.min(maximum * .5, maximum - positive(actor.shield, 0));
    if (plan.selfShieldDelta <= EPSILON) return fail('Aucun point de bouclier à restaurer.');
    if (purge) {
      plan.clearStatuses.push('defenseMatrix');
      plan.events.push(event(actor, actionId, { message: `${actor.name} purge la matrice. La jauge ATB retrouve son rythme habituel.` }));
    } else {
      plan.selfStatus.gethShieldBoost = 8;
      plan.events.push(event(actor, actionId, { duration: 8, message: `${actor.name} accélère la régénération de son bouclier pendant 8 s.` }));
    }
    return plan;
  }
  if (actionId === 'tacticalCloak') {
    plan.selfStatus.tacticalCloak = 5;
    plan.events.push(event(actor, actionId, { duration: 5, message: `${actor.name} se dissimule pendant 5 s. Sa jauge ATB accélère de 25 %.` }));
    return plan;
  }
  if (actionId === 'techArmor') {
    if (actor.statuses?.techArmor > EPSILON) return fail('Le technoblindage est déjà actif.');
    plan.selfStatus.techArmor = actor.mediaId === 'ME2' ? 12 : 15;
    if (actor.mediaId === 'ME2') plan.selfShieldDelta = positive(actor.maxShield, 0) * .5;
    plan.events.push(event(actor, actionId, { duration: plan.selfStatus.techArmor,
      message: actor.mediaId === 'ME2' ? `${actor.name} prépare une protection détonante ME2.` : `${actor.name} active sa protection ME3, avec détonation manuelle.` }));
    return plan;
  }
  if (actionId === 'techArmorDetonate') {
    if (!(actor.statuses?.techArmor > EPSILON)) return fail('Activez d’abord le technoblindage.');
    if (!enemies.length) return fail('Aucun adversaire vivant à portée de l’onde abstraite.');
    plan.clearStatuses.push('techArmor');
    plan.damage = enemies.map(target => ({ targetId: target.id, amount: attack * power(actor, 'techMultiplier'), ignoreCover: true }));
    plan.events.push(event(actor, actionId, { message: `${actor.name} sacrifie son technoblindage dans une onde technologique.` }));
    return plan;
  }
  if (!enemies.length) return fail('Sélectionnez un adversaire vivant.');
  if (actionId === 'neuralShock') {
    const duration = Math.max(.25, Math.min(20, 4 * power(actor, 'techMultiplier')));
    // The actions list passes all opponents, the final order only its selected target.
    const target = enemies.find(candidate => !neuralShockBlock(candidate, duration));
    if (!target) return fail(neuralShockBlock(enemies.find(candidate => !candidate.synthetic) || enemies[0], duration));
    plan.controls.push({ targetId: target.id, status: 'neuralShock', duration });
    plan.events.push(event(actor, actionId, { targetId: target.id, message: `${actor.name} désoriente ${target.name} sans lui infliger de dégâts.` }));
    return plan;
  }
  if (actionId === 'bioticCharge') {
    const target = enemies[0];
    const displacement = planChronicleCharge(battle, actor, target);
    if (displacement && !displacement.ok) return displacement;
    if (displacement) plan.displacement = displacement;
    plan.selfEngagedTargetId = target.id;
    plan.selfStatus.chargeExposure = 3; plan.selfShieldDelta = positive(actor.maxShield, 0) * .5;
    plan.breakCover = true;
    plan.damage.push({ targetId: target.id, amount: attack * 1.25 * power(actor, 'bioticMultiplier'), ignoreCover: true });
    if (!(target.shield > EPSILON)) plan.controls.push({ targetId: target.id, status: 'stagger', duration: 1 });
    plan.events.push(event(actor, actionId, { targetId: target.id, approach: displacement ? 'atb-position-contact' : 'abstract-contact', duration: 3,
      message: `${actor.name} se projette au contact de ${target.name} ; exposition accrue pendant trois secondes ATB.` }));
    return plan;
  }
  if (actionId === 'nova') {
    const shield = positive(actor.shield, 0), maximum = positive(actor.maxShield, 0);
    if (shield <= EPSILON || maximum <= EPSILON) return fail('Nova exige des boucliers à convertir.');
    plan.selfShieldCost = shield;
    const fraction = Math.min(1, shield / maximum);
    plan.damage = enemies.map(target => ({ targetId: target.id, amount: attack * 1.8 * fraction * power(actor, 'bioticMultiplier'), ignoreCover: true }));
    plan.events.push(event(actor, actionId, { shieldSpent: shield, fraction,
      message: `${actor.name} consomme ${Math.round(shield)} points de bouclier pour Nova.` }));
    return plan;
  }
  return fail('Capacité inconnue.');
}

/** ME2-only one-shot plan. Clear the status before applying recursive damage. */
export function planSignatureArmorBreak({ battle, actor, beforeShield } = {}) {
  if (!battle || !signatureActionAllowed(actor, 'techArmor') || actor.mediaId !== 'ME2'
    || !(actor.statuses?.techArmor > EPSILON) || !(beforeShield > EPSILON) || actor.shield > EPSILON) return null;
  const plan = emptyPlan(); plan.clearStatuses.push('techArmor');
  plan.damage = enemyTargets(actor, battle.actors).map(target => ({ targetId: target.id,
    amount: Math.max(1, positive(actor.attack, 20)) * power(actor, 'techMultiplier'), ignoreCover: true }));
  plan.events.push(event(actor, 'techArmor', { automatic: true, message: `Le technoblindage de ${actor.name} se brise et détonne.` }));
  return plan;
}

/** Only the portion of a step during which the status is live changes this actor's gauge. */
export function signatureATBTime(actor, dt) {
  const statuses = actor?.statuses;
  if (!statuses) return dt;
  if (statuses.neuralShock > EPSILON) return Math.max(0, dt - statuses.neuralShock);
  if (statuses.adrenalineRush > EPSILON && signatureActionAllowed(actor, 'adrenalineRush')) return dt + Math.min(dt, statuses.adrenalineRush);
  // At base speed a full gauge took all five seconds of concealment. Leave a
  // one-second decision window without changing the other clocks or duration.
  if (statuses.tacticalCloak > EPSILON && signatureActionAllowed(actor, 'tacticalCloak')) return dt + .25 * Math.min(dt, statuses.tacticalCloak);
  if (statuses.defenseMatrix > EPSILON && signatureActionAllowed(actor, 'defenseMatrix')) return dt - .2 * Math.min(dt, statuses.defenseMatrix);
  return dt;
}
export function signatureTargetable(actor) {
  return !(signatureActionAllowed(actor, 'tacticalCloak') && actor.statuses?.tacticalCloak > EPSILON);
}
/** Weapon launch bonus; the engine must not multiply delayed damage twice. */
export function signatureDamageMultiplier(source, target, actionId) {
  if (!['shoot', 'burst', 'signature'].includes(actionId)) return 1;
  return ['tacticalCloak', 'adrenalineRush'].some(id => source?.statuses?.[id] > EPSILON && signatureActionAllowed(source, id)) ? 1.5 : 1;
}
export function signatureIncomingDamageMultiplier(target) {
  if (!signatureStateAllowed(target)) return 1;
  return (signatureActionAllowed(target, 'bioticCharge') && target.statuses?.chargeExposure > EPSILON ? 1.15 : 1)
    * (target.mediaId === 'ME3' && signatureActionAllowed(target, 'techArmor') && target.statuses?.techArmor > EPSILON ? .75 : 1)
    * (target.statuses?.defenseMatrix > EPSILON && signatureActionAllowed(target, 'defenseMatrix') ? .7 : 1);
}
export function signatureOffensiveAction(actionId, definition) {
  if (['self', 'allies'].includes(definition?.target)) return false;
  return !['cover', 'reposition', 'advance', 'withdraw', 'reload', 'cancelChannel', 'medigel', 'unity',
    'tacticalCloak', 'techArmor', 'barrier', 'fortification', 'shieldBoost', 'ammoOff',
    'ammoIncendiary', 'ammoCryo', 'ammoDisruptor', 'ammoArmorPiercing', 'ammoWarp', 'ammoShredder'].includes(actionId);
}
export function chronicleSignatureStatus(actor) {
  const facts = [];
  if (actor?.statuses?.neuralShock > EPSILON) facts.push(`Choc neural · désorientation : ${Math.ceil(actor.statuses.neuralShock)} s`);
  if (!signatureStateAllowed(actor)) return facts;
  if (signatureActionAllowed(actor, 'adrenalineRush') && actor.statuses?.adrenalineRush > EPSILON) facts.push(`Adrénaline · ATB ×2, prochain tir +50 % : ${Math.ceil(actor.statuses.adrenalineRush)} s`);
  if (signatureActionAllowed(actor, 'gethShieldBoost') && actor.statuses?.gethShieldBoost > EPSILON) facts.push(`Renfort geth · régénération +6/s : ${Math.ceil(actor.statuses.gethShieldBoost)} s`);
  if (signatureActionAllowed(actor, 'defenseMatrix') && actor.statuses?.defenseMatrix > EPSILON) facts.push(`Matrice · dégâts −30 %, ATB −20 % : ${Math.ceil(actor.statuses.defenseMatrix)} s`);
  if (signatureActionAllowed(actor, 'tacticalCloak') && actor.statuses?.tacticalCloak > EPSILON) facts.push(`Camouflage : ${Math.ceil(actor.statuses.tacticalCloak - EPSILON)} s · ATB +25 %`);
  if (signatureActionAllowed(actor, 'techArmor') && actor.statuses?.techArmor > EPSILON) facts.push(`Technoblindage ${actor.mediaId} : ${Math.ceil(actor.statuses.techArmor)} s`);
  if (signatureActionAllowed(actor, 'bioticCharge') && actor.statuses?.chargeExposure > EPSILON) facts.push(`${actor.chargePositionContact === true ? 'Contact de position ATB' : 'Contact rapproché abstrait'} · exposition +15 % : ${Math.ceil(actor.statuses.chargeExposure)} s`);
  return facts;
}
