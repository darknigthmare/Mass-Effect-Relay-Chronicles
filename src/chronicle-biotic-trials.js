// Two optional ATB exercises. This small registry also runs in combat, which
// must not import the documentary catalogue or infer powers from class names.
export const BIOTIC_TRIALS = Object.freeze([
  Object.freeze({
    id: 'trial-dominate', actorId: 'ME3-CHR-SHEPARD', mediaId: 'ME3', periodId: 'me3',
    scenarioId: 'me3-equipment-workshop', catalogId: 'ME3-POW-DOMINATE', actionId: 'dominate',
    name: 'Essai biotique · Domination',
    description: 'Atelier ME3 uniquement. Utilisez Onde de choc pour exposer les mannequins, puis retournez l’organique contre son camp. La capacité est prêtée pour cet essai. Aucune classe ni acquisition narrative attribuée.',
  }),
  Object.freeze({
    id: 'trial-singularity', actorId: 'MEA-CHR-RYDER', mediaId: 'MEA', periodId: 'mea',
    scenarioId: 'mea-equipment-workshop', catalogId: 'MEA-POW-SINGULARITY', actionId: 'singularity',
    name: 'Essai biotique · Singularité',
    description: 'Atelier Andromeda uniquement. Utilisez Onde de choc pour exposer les mannequins, puis désignez le centre de la suspension. Aucun bonus de profil passif ni rang supplémentaire.',
  }),
]);

export function findBioticTrial(actorId, context, scenarioId) {
  return BIOTIC_TRIALS.find(trial => trial.actorId === actorId && trial.scenarioId === scenarioId
    && trial.mediaId === context?.mediaId && trial.periodId === context?.periodId);
}

export function hasBioticTrial(actor, actionId) {
  if (!actor?.bioticTrial) return false;
  const trial = findBioticTrial(actor?.catalogId, actor?.bioticTrial, actor?.bioticTrial?.scenarioId);
  return !!trial && trial.actionId === actionId && actor.mediaId === trial.mediaId
    && (actor.team === undefined || actor.team === 'party')
    && actor.id === trial.actorId && actor.buildId === trial.id && actor.biotic === true
    && Array.isArray(actor.powers) && actor.powers.includes(actionId)
    && Array.isArray(actor.powerCatalogIds) && actor.powerCatalogIds.includes(trial.catalogId)
    && Array.isArray(actor.powerProvenance) && actor.powerProvenance.some(power =>
      power?.catalogId === trial.catalogId && power.actorCatalogId === trial.actorId
      && power.actionId === actionId && power.requirement === 'workshop-trial');
}

export function bioticTrialActionAllowed(actor, actionId) {
  if (!['dominate', 'singularity'].includes(actionId)) return true;
  if (!BIOTIC_TRIALS.some(trial => trial.actionId === actionId
    && (trial.mediaId === actor.mediaId || actor.buildId === trial.id || actor.bioticTrial))) return true;
  return hasBioticTrial(actor, actionId);
}
