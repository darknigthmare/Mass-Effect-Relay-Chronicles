import { createPersuasion, normalizePersuasion } from './saren-persuasion.js';
import { normalizeAsteroidRescue } from './asteroid-rescue.js';
import { validWrexMission } from './wrex-mission.js';
import { validTaliData } from './tali-data.js';
import { validShepardLog } from './shepard-log.js';
import { validJenkinsService } from './jenkins-service.js';
import { normalizeExpeditions, checkpointChange, expeditionAt } from './expeditions.js';
import { EDEN_QUAY, normalizeEdenQuay, fieldCampaign } from './eden-quay.js';
import { STG_BRIEFING, getCampBriefing } from './virmire-camp.js';
import { fieldInterview } from './field-interviews.js';
import { resolveDialogueNode } from './dialogue-resume.js';
import { createMissionDialogues, normalizeMissionDialogues } from './mission-dialogues.js';
import { createDepartures, normalizeDepartures, pendingDeparture } from './lot31-departures.js';
import { createShipDispatch, normalizeShipDispatch } from './ship-dispatch.js';
import { createMissionProgress, normalizeMissionProgress, canCompleteMission } from './mission-progress.js';
import { createTalentState, normalizeTalents } from './campaign-talents.js';
import { initialInventory, normalizeInventory } from './loadout.js';
import { normalizeOperations, operationEffects, listOperations } from './operations.js';
import { CREW, CHAPTERS, CLASSES, ENCOUNTERS, EQUIPMENT } from './game-data.js';
import { COMMANDER_APPEARANCES, ORIGINS, PSYCHOLOGICAL_PROFILES } from './commander.js';
import { createStoryState, migrateStoryState, recordVisit, readTopic } from './story.js';
import { createAssignmentState, migrateAssignmentState } from './assignments.js';
import { initialCustomization, normalizeCustomization } from './customization.js';
import { createCampaignProgress, normalizeCampaignProgress, getCampaignMilestones } from './advance-progression.js';
import { getDestinationAccess } from './advance-travel-access.js';
import { createAdvanceFerosState, normalizeAdvanceFerosState, isAdvanceFerosUntouched, advanceFerosCompletionGate, ferosColonyReport } from './advance-feros.js';
import { createResolveCitadelState, normalizeResolveCitadelState, isResolveCitadelUntouched, transitionResolveCitadel, resolveCitadelEncounterVictory } from './resolve-citadel.js';
import { createResolveNoveriaState, normalizeResolveNoveriaState, isResolveNoveriaUntouched, resolveNoveriaCompletionGate } from './resolve-noveria.js';
import { createResolveVirmireState, normalizeResolveVirmireState, isResolveVirmireUntouched, resolveVirmireCompletionGate,
  getResolveVirmireAwayCrew, reconcileResolveVirmireParty, transitionResolveVirmire, resolveVirmireTravelGate } from './resolve-virmire.js';
import { createResolveOrigins, normalizeResolveOrigins } from './resolve-origins.js';
import { createResolveEndgameState, normalizeResolveEndgame } from './resolve-endgame.js';
import { createCompanionBonds, normalizeCompanionBonds, normalizeCompanionRelations } from './companion-relations.js';
import { EDEN_SUPPORT_OPTIONS, ashleySupportPending, edenDigReportAvailable } from './eden-prologue.js';

import { createLaboratory, normalizeLaboratory, laboratoryPending, confrontationReady } from './mission-confrontations.js';

export const SAVE_KEY = 'relay-chronicles.save.v1';
const SAVE_VERSION = 1;
const MODES = new Set(['wait', 'active']);
const DIFFICULTIES = new Set(['story', 'easy', 'normal', 'hard']);
const OWN = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const validOption = (options, key) => typeof key === 'string' && OWN(options, key);
const CHOICES = {
  feros: ['save', 'force'],
  noveria: ['release', 'destroy'],
  virmire: ['save-kaidan', 'save-ashley'],
  'citadel-finale': ['save-council', 'focus-sovereign'],
};
export const DEFAULT_SETTINGS = Object.freeze({ sound: true, volume: 0.35, reducedMotion: false, largeText: false });
const UPGRADE_STATS = { attack: 3, defense: 2, shield: 15 };
const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const clone = value => JSON.parse(JSON.stringify(value));

export function newGame({ name = 'Shepard', classId = 'soldier', difficulty = 'normal', mode = 'wait', appearance = 'male', origin = 'spacer', psychologicalProfile = 'sole-survivor', customization, guidedPrologue = false } = {}) {
  return {
    version: SAVE_VERSION,
    name: typeof name === 'string' ? name.trim().slice(0, 24) || 'Shepard' : 'Shepard',
    appearance: validOption(COMMANDER_APPEARANCES, appearance) ? appearance : 'male',
    customization: normalizeCustomization(customization, validOption(COMMANDER_APPEARANCES, appearance) ? appearance : 'male')
      || initialCustomization(validOption(COMMANDER_APPEARANCES, appearance) ? appearance : 'male'),
    origin: validOption(ORIGINS, origin) ? origin : 'spacer',
    psychologicalProfile: validOption(PSYCHOLOGICAL_PROFILES, psychologicalProfile) ? psychologicalProfile : 'sole-survivor',
    classId: validOption(CLASSES, classId) ? classId : 'soldier',
    difficulty: DIFFICULTIES.has(difficulty) ? difficulty : 'normal',
    mode: MODES.has(mode) ? mode : 'wait',
    zone: 'normandy', party: ['shepard', 'kaidan', 'jenkins'], recruited: ['kaidan', 'jenkins'],
    lost: [], completed: [], cleared: [], collected: [], flags: {}, choices: {},
    shipDispatch: createShipDispatch(),
    departures: createDepartures(),
    missionDialogues: createMissionDialogues(),
    laboratory: createLaboratory(),
    story: createStoryState(), companionRelations: {}, companionBonds: createCompanionBonds(),
    missionProgress: createMissionProgress(), talents: createTalentState(),
    ...(guidedPrologue ? { persuasion: createPersuasion() } : {}),
    assignments: createAssignmentState(), campaignProgress: createCampaignProgress({ guidedPrologue }), advanceFeros: createAdvanceFerosState(),
    resolveCitadel: createResolveCitadelState(), resolveNoveria: createResolveNoveriaState(),
    resolveVirmire: createResolveVirmireState(), resolveOrigins: createResolveOrigins(), resolveEndgame: createResolveEndgameState(),
    inventory: initialInventory(), operations: normalizeOperations(undefined), trackedOperation: null,
    logs: [{ title: 'Départ', text: 'Le Normandy fait route vers Eden Prime.' }],
    xp: 0, credits: 250, medigel: 4, upgrades: {}, paragon: 0, renegade: 0,
    playedSeconds: 0, position: null, ending: false, settings: { ...DEFAULT_SETTINGS },
  };
}

export function unlockedZones(state) {
  const zones = ['normandy'];
  if (state.flags.briefed !== true) return zones;
  zones.push('eden-prime');
  if (!state.completed.includes('eden-prime')) return zones;
  zones.push('citadel');
  if (!state.completed.includes('citadel') || state.flags.spectre !== true) return zones;
  zones.push('therum', 'feros', 'noveria');
  if (['therum', 'feros', 'noveria'].filter(zone => state.completed.includes(zone)).length >= 2) zones.push('virmire');
  if (['therum', 'feros', 'noveria', 'virmire'].every(zone => state.completed.includes(zone))) zones.push('ilos');
  if (state.completed.includes('ilos') && zones.includes('ilos')) zones.push('citadel-finale');
  return zones;
}

export function zoneEncounters(zone) {
  return OWN(ENCOUNTERS, zone) ? [`${zone}:encounter-1`, `${zone}:encounter-2`, `${zone}:boss`] : [];
}

export function encounterIndex(id) {
  if (typeof id !== 'string') return -1;
  const zone = id.split(':')[0];
  return zoneEncounters(zone).indexOf(id);
}

export function objectiveReady(state, zone = state.zone) {
  if (!OWN(CHAPTERS, zone) || !unlockedZones(state).includes(zone) || state.completed.includes(zone)) return false;
  // Tali supplies the evidence against Saren. Garrus and Wrex can be recruited
  // independently; accepting their help is not a condition for the audience.
  if (zone === 'citadel') return state.recruited.includes('tali') && !state.lost.includes('tali')
    && (isResolveCitadelUntouched(state) || state.resolveCitadel?.legacy === true || state.resolveCitadel?.proof === true);
  const encounters = zoneEncounters(zone);
  return encounters.length > 0 && encounters.every(id => state.cleared.includes(id));
}

export function canStartEncounter(state, id) {
  const index = encounterIndex(id);
  if (index < 0) return { ok: false, reason: 'Rencontre inconnue.' };
  const zone = id.split(':')[0];
  if (state.cleared.includes(id)) return { ok: false, reason: 'Ce secteur est sécurisé.' };
  if (!unlockedZones(state).includes(zone)) return { ok: false, reason: 'Destination indisponible.' };
  if (state.zone !== zone) return { ok: false, reason: 'Rejoignez cette destination avant le combat.' };
  if (state.completed.includes(zone)) return { ok: false, reason: 'Cette mission est déjà accomplie.' };
  if (id === 'noveria:boss' && laboratoryPending(state)) return { ok: false, reason: 'Terminez l’enquête au poste des laboratoires avant de rejoindre Bénézia.' };
  if (zone === 'eden-prime' && index > 0) {
    if (ashleySupportPending(state)) return { ok: false, reason: 'Portez d’abord assistance à la survivante.' };
    if (edenDigReportAvailable(state)) return { ok: false, reason: 'Consultez les relevés du site de fouille pour localiser la balise.' };
  }
  if (index > 0 && !zoneEncounters(zone).slice(0, index).every(previous => state.cleared.includes(previous))) {
    return { ok: false, reason: 'Sécurisez d’abord le secteur précédent.' };
  }
  return { ok: true };
}

export function addLog(state, title, text) {
  state.logs.unshift({ title: String(title).slice(0, 200), text: String(text).slice(0, 4000) });
  state.logs = state.logs.slice(0, 100);
}

/** A final dialogue confirmation authorizes departure once, with no reward. */
export function confirmCampaignBriefing(state) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current) return { ok: false, reason: 'Progression invalide.' };
  if (current.zone !== 'normandy') return { ok: false, reason: 'Rejoignez le Normandy pour le briefing.' };
  if (current.flags.briefed === true) return { ok: true, changed: false };
  if (current.completed.length || current.cleared.length || current.story.visitedZones.includes('eden-prime'))
    return { ok: false, reason: 'Le premier briefing n’est plus disponible.' };
  state.flags = { ...current.flags, briefed: true };
  addLog(state, 'Briefing du Normandy', 'Anderson confirme la récupération de la balise. Kaidan et Jenkins accompagneront Shepard sur Eden Prime.');
  return { ok: true, changed: true };
}

/** Travel and the map share the same access explanation. No mutation happens
 * before the full save and the current timed-mission boundary are validated. */
export function canTravelCampaign(state, targetZone) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current) return { ok: false, reason: 'Progression invalide.' };
  if (pendingDeparture(current) && targetZone !== current.zone) return { ok: false, reason: 'Terminez la procédure de départ.' };
  const deployment = resolveVirmireTravelGate(current, targetZone);
  if (!deployment.ok) return deployment;
  return getDestinationAccess(current, targetZone, { unlocked: unlockedZones(current) });
}

/** Commit only after the visual transition is ready. Repeating the arrival
 * cannot reset position, replay a receipt, or add a second journal entry. */
export function travelCampaign(state, targetZone) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current) return { ok: false, reason: 'Progression invalide.' };
  if (pendingDeparture(current) && targetZone !== current.zone) return { ok: false, reason: 'Terminez la procédure de départ.' };
  const deployment = resolveVirmireTravelGate(current, targetZone);
  if (!deployment.ok) return deployment;
  const access = getDestinationAccess(current, targetZone, { unlocked: unlockedZones(current) });
  if (!access.ok) return access;
  if (current.zone === targetZone) return { ok: true, changed: false, firstVisit: false };
  const previousZone = current.zone;
  const firstVisit = !current.story.visitedZones.includes(targetZone);
  current.zone = targetZone;
  current.position = null;
  if (!recordVisit(current, targetZone)) return { ok: false, reason: 'Cette arrivée ne peut pas être enregistrée.' };
  if (previousZone === 'eden-prime' && targetZone === 'normandy'
    && current.completed.includes('eden-prime') && !current.campaignProgress.beaconReturned) {
    current.campaignProgress.beaconReturned = true;
    addLog(current, 'Vision de la balise', 'Après le contact avec la balise d’Eden Prime, Shepard et le commando ont rejoint le Normandy.');
  }
  if (previousZone === 'normandy' && ['therum', 'feros', 'noveria'].includes(targetZone)
    && current.flags.spectre === true && current.campaignProgress.commandDestination === null) {
    current.campaignProgress.commandDestination = targetZone;
    addLog(current, 'Commandement du Normandy', `Première piste choisie : ${CHAPTERS[targetZone].name}. Les enquêtes de Thérum, Féros et Novéria restent accessibles sans ordre imposé.`);
  }
  if (targetZone === 'eden-prime' && firstVisit) addLog(current, 'Déploiement Eden Prime', 'Shepard, Kaidan et Jenkins ont débarqué sur Eden Prime. Le commando découvre les conséquences de l’attaque.');
  if (!decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state: current }))
    return { ok: false, reason: 'L’arrivée produirait une progression invalide.' };
  state.zone = current.zone;
  state.position = null;
  state.story = current.story;
  state.campaignProgress = current.campaignProgress;
  state.logs = current.logs;
  return { ok: true, changed: true, firstVisit };
}

export function trackCampaignMilestone(state, id = null) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current) return { ok: false, reason: 'Progression invalide.' };
  if (id !== null && !getCampaignMilestones(current).some(entry => entry.id === id && entry.status === 'active'))
    return { ok: false, reason: 'Cette étape ne peut pas être suivie maintenant.' };
  if (current.campaignProgress.trackedMilestone === id) return { ok: true, changed: false };
  state.campaignProgress = { ...current.campaignProgress, trackedMilestone: id };
  if (id !== null) state.trackedOperation = null;
  return { ok: true, changed: true };
}

/** Resolve all Citadel effects against a validated detached snapshot. A stale
 * callback, invalid receipt or reward overflow leaves the campaign untouched. */
export function applyResolveCitadel(state, interactionId, choiceId) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current) return { ok: false, reason: 'Progression invalide.' };
  const result = transitionResolveCitadel(current, interactionId, choiceId);
  if (!result.ok || !result.changed) return result;
  current.resolveCitadel = result.progress;
  if (interactionId === 'joker' && choiceId === 'report') {
    const read = readTopic(current, 'joker', 'eden-prime-report');
    if (!read.ok && !current.story.heard.includes('joker:eden-prime-report')) return read;
  }
  if (result.effect === 'recruit-tali' && !current.recruited.includes('tali')) {
    current.recruited.push('tali');
    addLog(current, 'Nouvel équipier', 'Tali rejoint votre commando après son sauvetage et la remise de la preuve.');
  }
  if (result.log) addLog(current, result.log.title, result.log.text);
  if (interactionId === 'fist') addLog(current, 'Sort de Fist', result.progress.fist === 'spared'
    ? 'Shepard a épargné Fist. L’aveu sur la ruelle a été conservé.'
    : `Fist a été abattu par ${result.progress.fist === 'wrex' ? 'Wrex, présent dans le groupe au combat' : 'Shepard, sans Wrex dans le groupe au combat'}. L’aveu sur la ruelle a été conservé.`);
  if (!decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state: current }))
    return { ok: false, reason: 'Cette réponse produirait une progression invalide.' };
  state.resolveCitadel = current.resolveCitadel;
  state.recruited = current.recruited;
  state.logs = current.logs;
  state.story = current.story;
  return result;
}

/** Called only by the real battle victory controller; pure model callers can
 * inspect the encounter without awarding its adapted campaign rewards. */
export function winResolveCitadelEncounter(state, id) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current) return { ok: false, reason: 'Progression invalide.' };
  const result = resolveCitadelEncounterVictory(current, id);
  if (!result.ok) return result;
  if (current.xp + result.xp > 1_000_000_000 || current.credits + result.credits > 1_000_000_000)
    return { ok: false, reason: 'La limite de récompense est atteinte.' };
  current.resolveCitadel = result.progress;
  current.xp += result.xp; current.credits += result.credits;
  addLog(current, result.log.title, result.log.text);
  if (!decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state: current }))
    return { ok: false, reason: 'Cette victoire produirait une progression invalide.' };
  state.resolveCitadel = current.resolveCitadel;
  state.xp = current.xp; state.credits = current.credits; state.logs = current.logs;
  return result;
}

/** Assigning an STG volunteer or arming Virmire's bomb updates the field team
 * in the same validated transaction as its narrative receipt. */
export function applyResolveVirmireInteraction(state, id, choiceId) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current) return { ok: false, reason: 'Progression invalide.' };
  if (id === STG_BRIEFING && (!fieldCampaign(state) || !getCampBriefing(current).ok))
    return { ok: false, reason: 'Affectation du commando indisponible.' };
  const result = transitionResolveVirmire(current, id, choiceId);
  if (!result.ok) return result;
  if (result.progress) current.resolveVirmire = result.progress;
  const party = reconcileResolveVirmireParty(current);
  if (!party) return { ok: false, reason: 'Le groupe de terrain ne peut pas être réconcilié.' };
  current.party = party;
  if (result.log) addLog(current, result.log.title, result.log.text);
  if (!decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state: current }))
    return { ok: false, reason: 'Cette affectation produirait une progression invalide.' };
  state.resolveVirmire = current.resolveVirmire; state.party = current.party; state.logs = current.logs;
  return result;
}

/** One authoritative transaction for the campaign's fixed supply containers. */
export function collectSupply(state, id) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current) return { ok: false, reason: 'Progression invalide.' };
  const medical = id === 'normandy:medbay-restock';
  const validCache = typeof id === 'string' && OWN(ENCOUNTERS, current.zone) && id === `${current.zone}:cache`;
  if (medical ? current.zone !== 'normandy' : !validCache) return { ok: false, reason: 'Conteneur indisponible.' };
  if (current.collected.includes(id)) return { ok: false, reason: 'Ce conteneur est déjà vide.' };
  const credits = medical ? 0 : 100;
  if (current.credits + credits > 1_000_000_000) return { ok: false, reason: 'La limite de crédits est atteinte.' };
  const medigel = Math.min(9, current.medigel + (medical ? 2 : 1));
  state.collected = [...current.collected, id];
  state.credits = current.credits + credits;
  state.medigel = medigel;
  if (!medical) addLog(state, 'Ravitaillement', `${CHAPTERS[current.zone].name} : +100 crédits, une dose de médi-gel et des données récupérées.`);
  return { ok: true, credits, medigel: medigel - current.medigel };
}

export function recruit(state, id) {
  if (!OWN(CREW, id) || id === 'shepard' || state.lost.includes(id) || state.recruited.includes(id)) return false;
  const allowed = id === 'ashley'
    ? state.zone === 'eden-prime' && state.cleared.includes('eden-prime:encounter-1')
    : id === 'liara'
      ? state.zone === 'therum' && state.completed.includes('therum')
      // Completing the audience does not prevent a later recruitment visit.
      : ['garrus', 'tali', 'wrex'].includes(id) && state.zone === 'citadel' && unlockedZones(state).includes('citadel');
  if (!allowed) return false;
  if (!isResolveCitadelUntouched(state) && state.resolveCitadel?.legacy !== true) {
    // Modern Tali recruitment is inseparable from the evidence receipt and is
    // committed by applyResolveCitadel; retain the untouched historical API.
    if (id === 'tali' || id === 'garrus' && !state.completed.includes('citadel') && state.resolveCitadel?.clinic !== true) return false;
  }
  state.recruited.push(id);
  addLog(state, 'Nouvel équipier', `${CREW[id].name} rejoint votre commando.`);
  return true;
}

export function availableCrew(state) {
  const away = getResolveVirmireAwayCrew(state);
  return state.recruited.filter(id => OWN(CREW, id) && !state.lost.includes(id) && !['shepard', 'jenkins'].includes(id) && !away.includes(id));
}

export function applyFieldInterview(state, id, replyId) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current || !fieldCampaign(state)) return { ok: false, reason: 'Cette enquête est indisponible.' };
  const result = fieldInterview(current, id, replyId);
  if (!result.ok) return result;
  const key = id === EDEN_QUAY ? 'edenQuay' : 'missionDialogues';
  current[key] = result.progress;
  if (result.loss) {
    current.lost.push('wrex');
    current.party = reconcileResolveVirmireParty(current);
  }
  addLog(current, result.log.title, result.log.text);
  const checked = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state: current });
  if (!checked) return { ok: false, reason: 'Entretien invalide.' };
  state[key] = checked[key];
  if (result.loss) {
    state.lost = checked.lost;
    state.party = checked.party;
  }
  state.logs = checked.logs;
  return result;
}

export function confirmEdenSupport(state, tone = 'support') {
  if (!EDEN_SUPPORT_OPTIONS.some(option => option.replyId === tone)) return { ok: false, reason: 'Réponse indisponible.' };
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!ashleySupportPending(current) || !recruit(current, 'ashley')) return { ok: false, reason: 'Ce soutien est déjà consigné ou indisponible.' };
  state.recruited = current.recruited;
  state.party = ['shepard', 'kaidan', 'ashley'];
  state.logs = current.logs;
  state.campaignProgress = { ...current.campaignProgress, prologue: { ...current.campaignProgress.prologue, supportTone: tone } };
  return { ok: true };
}

export function recordEdenDigClue(state) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!edenDigReportAvailable(current)) return { ok: false, reason: 'Ce relevé est déjà consigné ou indisponible.' };
  state.campaignProgress = { ...current.campaignProgress, prologue: { ...current.campaignProgress.prologue, digClue: true } };
  addLog(state, 'Recherche de la balise', 'Le relevé du site de fouille indique le spatioport comme prochaine destination.');
  return { ok: true };
}

export function setSquad(state, ids) {
  if (state.zone !== 'normandy' || !Array.isArray(ids) || ids.length !== 2 || new Set(ids).size !== 2) return false;
  const away = getResolveVirmireAwayCrew(state);
  if (!ids.every(id => id !== 'shepard' && OWN(CREW, id) && state.recruited.includes(id) && !state.lost.includes(id) && !away.includes(id))) return false;
  state.party = ['shepard', ...ids];
  return true;
}

export function recordExpedition(state, zone, snapshot) {
  const current = decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state });
  if (!current || !safeTree(snapshot)) return false;
  const next = checkpointChange(current, zone, snapshot);
  if (!next) return false;
  if (!next.changed) return true;
  current.expeditions = { ...current.expeditions, [zone]: next.entry };
  if (next.log) addLog(current, ...next.log);
  if (!decodeSave({ format: 'relay-chronicles', version: SAVE_VERSION, state: current })) return false;
  state.expeditions = current.expeditions;
  if (next.log) state.logs = current.logs;
  return true;
}

export function winEncounter(state, id) {
  if (!canStartEncounter(state, id).ok) return false;
  if (state.expeditions?.[state.zone] && expeditionAt(state, id)) return false;
  if (id === 'noveria:boss' && state.laboratory && state.laboratory.security !== 'locked' && !confrontationReady(state, id)) return false;
  const legacyNoveria = id.startsWith('noveria:') && isResolveNoveriaUntouched(state);
  state.cleared.push(id);
  // Native historical callers can still cross the retained chapter boundary;
  // player-facing controllers enforce the new Port Hanshan pass beforehand.
  if (legacyNoveria) state.resolveNoveria = { ...createResolveNoveriaState(), legacy: true };
  state.xp += 65;
  state.credits += 85;
  if (id === 'eden-prime:encounter-1') {
    state.flags.jenkinsLost = true;
    if (!state.lost.includes('jenkins')) state.lost.push('jenkins');
    if (state.campaignProgress?.prologue) {
      state.party = ['shepard', 'kaidan'];
      addLog(state, 'Eden Prime', 'Jenkins a été tué pendant la descente.');
    } else {
      recruit(state, 'ashley');
      state.party = ['shepard', 'kaidan', 'ashley'];
      addLog(state, 'Eden Prime', 'Jenkins a été tué pendant la descente. Ashley Williams rejoint le commando après l’attaque de sa garnison.');
    }
  }
  return true;
}

export function completeZone(state, zone, choice = null) {
  if (state.zone !== zone || !objectiveReady(state, zone) || !canCompleteMission(state, zone)) return false;
  if (OWN(CHOICES, zone) ? !CHOICES[zone].includes(choice) : choice !== null && choice !== undefined) return false;
  const legacyFeros = zone === 'feros' && isAdvanceFerosUntouched(state);
  const legacyVirmire = zone === 'virmire' && isResolveVirmireUntouched(state);
  const legacyNoveria = zone === 'noveria' && isResolveNoveriaUntouched(state);
  if (zone === 'noveria' && !legacyNoveria && !resolveNoveriaCompletionGate(state).ok) return false;
  if (zone === 'virmire' && !legacyVirmire && !resolveVirmireCompletionGate(state, choice).ok) return false;
  if (zone === 'feros' && !legacyFeros && !advanceFerosCompletionGate(state).ok) return false;
  if (zone === 'feros' && !legacyFeros) {
    const colony = ferosColonyReport(state);
    if (colony.known && choice !== colony.completionChoice) return false;
  }
  state.completed.push(zone);
  // Preserve the historical native chapter boundary when none of the new
  // Feros interactions has been started. Do not invent colonist outcomes.
  if (legacyFeros) state.advanceFeros = { ...createAdvanceFerosState(), legacy: true };
  if (legacyVirmire) state.resolveVirmire = { ...createResolveVirmireState(), legacy: true };
  if (legacyNoveria) state.resolveNoveria = { ...createResolveNoveriaState(), legacy: true };
  state.xp += CHAPTERS[zone].reward;
  state.credits += 180;
  state.medigel = Math.min(9, state.medigel + 2);
  if (OWN(CHOICES, zone)) state.choices[zone] = choice;
  if (zone === 'citadel') state.flags.spectre = true;
  if (zone === 'therum') recruit(state, 'liara');
  if (zone === 'feros') state[choice === 'save' ? 'paragon' : 'renegade'] += 20;
  if (zone === 'noveria') state[choice === 'release' ? 'paragon' : 'renegade'] += 20;
  if (zone === 'virmire') {
    const lost = choice === 'save-kaidan' ? 'ashley' : 'kaidan';
    if (!state.lost.includes(lost)) state.lost.push(lost);
    state.party = state.party.filter(id => id !== lost);
    for (const id of availableCrew(state)) if (state.party.length < 3 && !state.party.includes(id)) state.party.push(id);
  }
  if (zone === 'citadel-finale') {
    state.ending = true;
    state[choice === 'save-council' ? 'paragon' : 'renegade'] += 20;
  }
  addLog(state, CHAPTERS[zone].name, `Objectif accompli${choice ? ` · décision : ${choice}` : ''}.`);
  return true;
}

export function upgradePrice(state, itemId) {
  const item = EQUIPMENT.find(candidate => candidate.id === itemId);
  if (!item) return 0;
  return Math.round(item.cost * (item.stat === 'medigel' ? 1 - operationEffects(state).medicalDiscount : 1));
}

export function buyUpgrade(state, actorId, itemId) {
  if (!['normandy', 'citadel'].includes(state.zone) || !unlockedZones(state).includes(state.zone)) return { ok: false, reason: 'Rejoignez une armurerie.' };
  if (!OWN(CREW, actorId) || state.lost.includes(actorId) || (actorId !== 'shepard' && !state.recruited.includes(actorId))) return { ok: false, reason: 'Équipier indisponible.' };
  const item = EQUIPMENT.find(candidate => candidate.id === itemId);
  if (!item) return { ok: false, reason: 'Équipement inconnu.' };
  if (!Number.isSafeInteger(state.credits) || state.credits < 0 || state.credits > 1_000_000_000
    || !Number.isInteger(state.medigel) || state.medigel < 0 || state.medigel > 9) return { ok: false, reason: 'Réserves invalides.' };
  const price = upgradePrice(state, itemId);
  if (state.credits < price) return { ok: false, reason: 'Crédits insuffisants.' };
  if (item.stat === 'medigel') {
    if (state.medigel >= 9) return { ok: false, reason: 'Réserve complète.' };
    state.medigel += 1;
  } else {
    const existing = state.upgrades[actorId] || {};
    const count = existing[`${item.stat}Count`] || 0;
    if (count >= 5) return { ok: false, reason: 'Amélioration maximale atteinte.' };
    state.upgrades[actorId] = {
      ...existing,
      [item.stat]: (existing[item.stat] || 0) + item.value,
      [`${item.stat}Count`]: count + 1,
    };
  }
  state.credits -= price;
  return { ok: true };
}

export function encodeSave(state) {
  // Check the actual object before JSON can call toJSON/getters or erase an
  // explicitly invalid undefined field. Invalid snapshots must not replace a
  // good checkpoint through either the automatic or manual save path.
  if (!safeTree(state)) throw new TypeError('État de sauvegarde invalide.');
  return JSON.stringify({ format: 'relay-chronicles', version: SAVE_VERSION, savedAt: new Date().toISOString(), state: clone(state) });
}

const plain = value => value !== null && typeof value === 'object'
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

// Validate before spreading or copying: imported JSON must never become a
// prototype-bearing dictionary. Also rejects cycles/accessors for object input.
function safeTree(value, seen = new WeakSet(), depth = 0) {
  if (depth > 12) return false;
  if (value === null || typeof value === 'boolean') return true;
  if (typeof value === 'string') return value.length <= 50000;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'object' || (!Array.isArray(value) && !plain(value)) || seen.has(value)) return false;
  // Array.isArray also accepts subclasses and arrays with an injected
  // prototype. Reject those before iteration or JSON can read an inherited
  // Symbol.iterator/toJSON getter. Parsed JSON uses this realm's Array.prototype.
  if (Array.isArray(value) && Object.getPrototypeOf(value) !== Array.prototype) return false;
  seen.add(value);
  if (Array.isArray(value) && (value.length > 500 || Object.keys(value).length !== value.length
    || !Object.keys(value).every((key, index) => key === String(index)))) return false;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(descriptors).length > 600) return false;
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== 'string' || FORBIDDEN_KEYS.has(key) || !OWN(descriptor, 'value')) return false;
    if (Array.isArray(value) && key === 'length') continue;
    if (!descriptor.enumerable) return false;
    if (!safeTree(descriptor.value, seen, depth + 1)) return false;
  }
  seen.delete(value);
  return true;
}

function uniqueStrings(value, allowed, maxLength = 100) {
  return Array.isArray(value) && value.length <= maxLength && new Set(value).size === value.length
    && value.every(item => typeof item === 'string' && allowed(item));
}

function validateProgression(state, input) {
  const stages = { flags: { briefed: state.flags.briefed === true }, completed: [] };
  for (const zone of state.completed) {
    if (!unlockedZones(stages).includes(zone)) return false;
    stages.completed.push(zone);
    if (zone === 'citadel') stages.flags.spectre = true;
  }
  if ((state.flags.spectre === true) !== state.completed.includes('citadel')) return false;
  const unlocked = unlockedZones(state);
  if (!unlocked.includes(state.zone)) return false;
  const priorClears = new Set();
  for (const id of state.cleared) {
    const zone = id.split(':')[0];
    const index = encounterIndex(id);
    if (index < 0 || !unlocked.includes(zone) || !zoneEncounters(zone).slice(0, index).every(previous => priorClears.has(previous))) return false;
    priorClears.add(id);
  }
  if (!state.completed.every(zone => zone === 'citadel' || zoneEncounters(zone).every(id => priorClears.has(id)))) return false;
  for (const [zone, choice] of Object.entries(state.choices)) {
    if (!OWN(CHOICES, zone) || !state.completed.includes(zone) || !CHOICES[zone].includes(choice)) return false;
  }
  if (Object.keys(CHOICES).some(zone => state.completed.includes(zone) && !OWN(state.choices, zone))) return false;
  if (state.ending !== state.completed.includes('citadel-finale')) return false;
  const jenkinsLost = state.cleared.includes('eden-prime:encounter-1');
  if ((state.flags.jenkinsLost === true) !== jenkinsLost || state.recruited.includes('ashley') && !jenkinsLost) return false;
  if (!state.recruited.includes('kaidan') || !state.recruited.includes('jenkins')) return false;
  if (state.recruited.includes('liara') !== state.completed.includes('therum')) return false;
  const citadelCrew = ['garrus', 'tali', 'wrex'];
  if (!unlocked.includes('citadel') && citadelCrew.some(id => state.recruited.includes(id))) return false;
  if (state.completed.includes('citadel') && !state.recruited.includes('tali')) return false;
  const expectedLost = jenkinsLost ? ['jenkins'] : [];
  if (input.missionDialogues?.wrex === 'fallen') expectedLost.push('wrex');
  if (state.completed.includes('virmire')) expectedLost.push(state.choices.virmire === 'save-kaidan' ? 'ashley' : 'kaidan');
  if (state.lost.length !== expectedLost.length || !expectedLost.every(id => state.lost.includes(id))) return false;
  if (state.collected.some(id => id !== 'normandy:medbay-restock' && !unlocked.includes(id.split(':')[0]))) return false;
  return true;
}

/** Returns a newly reconstructed state, or null for malformed/inconsistent saves. */
export function decodeSave(raw) {
  try {
    if (typeof raw === 'string' && raw.length > 2_000_000) return null;
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!safeTree(data) || !plain(data) || data.format !== 'relay-chronicles' || data.version !== SAVE_VERSION || !plain(data.state)) return null;
    const input = data.state;
    // Older campaign saves have no context field. An explicit foreign or
    // malformed context must never be silently converted into the ME1 campaign.
    if (OWN(input, 'mediaId') && input.mediaId !== 'ME1' || OWN(input, 'periodId') && input.periodId !== 'me1') return null;
    if (OWN(input, 'context')) {
      const context = input.context;
      if (!plain(context) || !OWN(context, 'mediaId') || !OWN(context, 'periodId')
        || Reflect.ownKeys(context).some(key => typeof key !== 'string' || !['mediaId', 'periodId', 'galaxy'].includes(key)
          || !Object.getOwnPropertyDescriptor(context, key).enumerable)
        || context.mediaId !== 'ME1' || context.periodId !== 'me1'
        || OWN(context, 'galaxy') && context.galaxy !== 'milky-way') return null;
    }
    if (input.version !== SAVE_VERSION || typeof input.name !== 'string' || !input.name.trim() || input.name.length > 24) return null;
    // Version 1 saves created before the dossier was selectable have no such
    // fields. Only absent fields receive defaults; explicit invalid data fails.
    const appearance = OWN(input, 'appearance') ? input.appearance : 'male';
    const origin = OWN(input, 'origin') ? input.origin : 'spacer';
    const psychologicalProfile = OWN(input, 'psychologicalProfile') ? input.psychologicalProfile : 'sole-survivor';
    if (!validOption(COMMANDER_APPEARANCES, appearance) || !validOption(ORIGINS, origin)
      || !validOption(PSYCHOLOGICAL_PROFILES, psychologicalProfile)) return null;
    if (!validOption(CLASSES, input.classId) || !DIFFICULTIES.has(input.difficulty) || !MODES.has(input.mode)) return null;
    if (typeof input.zone !== 'string' || input.zone !== 'normandy' && !OWN(CHAPTERS, input.zone)) return null;
    if (!uniqueStrings(input.party, id => OWN(CREW, id), 3) || input.party.length === 0 || input.party[0] !== 'shepard') return null;
    if (!uniqueStrings(input.recruited, id => OWN(CREW, id) && id !== 'shepard', 7)) return null;
    if (!uniqueStrings(input.lost, id => input.recruited.includes(id), 7)) return null;
    if (!input.party.slice(1).every(id => input.recruited.includes(id) && !input.lost.includes(id))) return null;
    if (!uniqueStrings(input.completed, zone => OWN(CHAPTERS, zone), 8)) return null;
    if (!uniqueStrings(input.cleared, id => encounterIndex(id) >= 0, 21)) return null;
    if (!uniqueStrings(input.collected, id => id === 'normandy:medbay-restock'
      || Object.keys(ENCOUNTERS).some(zone => id === `${zone}:cache`), 8)) return null;
    if (!plain(input.flags) || Object.entries(input.flags).some(([key, value]) => !['briefed', 'spectre', 'jenkinsLost'].includes(key) || typeof value !== 'boolean')) return null;
    if (!plain(input.choices) || !plain(input.upgrades) || !plain(input.settings) || typeof input.ending !== 'boolean') return null;
    for (const key of ['xp', 'credits', 'paragon', 'renegade', 'medigel']) {
      if (!Number.isSafeInteger(input[key]) || input[key] < 0 || input[key] > 1_000_000_000) return null;
    }
    if (input.medigel > 9 || !Number.isFinite(input.playedSeconds) || input.playedSeconds < 0 || input.playedSeconds > 1_000_000_000) return null;
    if (!Array.isArray(input.logs) || input.logs.length > 100 || !input.logs.every(log => plain(log)
      && Object.keys(log).every(key => ['title', 'text'].includes(key))
      && typeof log.title === 'string' && log.title.length <= 200 && typeof log.text === 'string' && log.text.length <= 4000)) return null;
    const settings = { ...DEFAULT_SETTINGS };
    for (const [key, value] of Object.entries(input.settings)) {
      if (!OWN(DEFAULT_SETTINGS, key)) return null;
      if (key === 'volume' ? typeof value !== 'number' || value < 0 || value > 1 : typeof value !== 'boolean') return null;
      settings[key] = value;
    }
    const upgrades = {};
    for (const [id, record] of Object.entries(input.upgrades)) {
      if (!OWN(CREW, id) || (id !== 'shepard' && !input.recruited.includes(id)) || !plain(record)) return null;
      if (Object.keys(record).some(key => !Object.keys(UPGRADE_STATS).some(stat => key === stat || key === `${stat}Count`))) return null;
      upgrades[id] = {};
      for (const [stat, perLevel] of Object.entries(UPGRADE_STATS)) {
        const count = OWN(record, `${stat}Count`) ? record[`${stat}Count`] : 0;
        const amount = OWN(record, stat) ? record[stat] : 0;
        if (!Number.isInteger(count) || count < 0 || count > 5 || !Number.isFinite(amount) || amount !== count * perLevel) return null;
        if (OWN(record, stat)) upgrades[id][stat] = amount;
        if (OWN(record, `${stat}Count`)) upgrades[id][`${stat}Count`] = count;
      }
    }
    let position = null;
    if (input.position !== null) {
      const p = input.position;
      if (!plain(p) || Object.keys(p).some(key => !['x', 'z', 'zone'].includes(key))
        || !Number.isFinite(p.x) || !Number.isFinite(p.z) || Math.abs(p.x) > 10000 || Math.abs(p.z) > 10000
        || (OWN(p, 'zone') && p.zone !== input.zone)) return null;
      position = { x: p.x, z: p.z };
    }
    const state = {
      version: SAVE_VERSION, name: input.name.trim(), classId: input.classId, difficulty: input.difficulty, mode: input.mode,
      appearance, origin, psychologicalProfile,
      zone: input.zone, party: [...input.party], recruited: [...input.recruited], lost: [...input.lost],
      completed: [...input.completed], cleared: [...input.cleared], collected: [...input.collected],
      flags: { ...input.flags }, choices: { ...input.choices }, logs: input.logs.map(log => ({ title: log.title, text: log.text })),
      xp: input.xp, credits: input.credits, medigel: input.medigel, upgrades,
      paragon: input.paragon, renegade: input.renegade, playedSeconds: input.playedSeconds,
      position, ending: input.ending, settings,
    };
    if (!validateProgression(state, input)) return null;
    // Feros outcomes can make the Cipher discoverable before the chapter is
    // turned in; story migration must validate that codex against those facts.
    if (OWN(input, 'advanceFeros') && input.advanceFeros === undefined) return null;
    state.advanceFeros = normalizeAdvanceFerosState(OWN(input, 'advanceFeros') ? input.advanceFeros : undefined, state);
    if (!state.advanceFeros) return null;
    // Resolve receipts are independent authoritative facts. Validate all of
    // them before story knowledge, without reconstructing unrecorded outcomes.
    for (const [key, normalize] of [
      ['resolveCitadel', normalizeResolveCitadelState], ['resolveNoveria', normalizeResolveNoveriaState],
      ['resolveVirmire', normalizeResolveVirmireState], ['resolveOrigins', normalizeResolveOrigins],
      ['resolveEndgame', normalizeResolveEndgame],
    ]) {
      if (OWN(input, key) && input[key] === undefined) return null;
      state[key] = normalize(OWN(input, key) ? input[key] : undefined, state);
      if (!state[key]) return null;
    }
    if (state.party.some(id => getResolveVirmireAwayCrew(state).includes(id))) return null;
    state.story = migrateStoryState(OWN(input, 'story') ? input.story : undefined, state);
    if (!state.story) return null;
    if (OWN(input, 'shipDispatch') && input.shipDispatch === undefined) return null;
    state.shipDispatch = normalizeShipDispatch(input.shipDispatch, state);
    if (!state.shipDispatch) return null;
    state.companionRelations = normalizeCompanionRelations(OWN(input, 'companionRelations') ? input.companionRelations : undefined, state);
    if (!state.companionRelations) return null;
    state.companionBonds = normalizeCompanionBonds(OWN(input, 'companionBonds') ? input.companionBonds : undefined, state);
    if (!state.companionBonds) return null;
    if (OWN(input, 'campaignProgress') && input.campaignProgress === undefined) return null;
    state.campaignProgress = normalizeCampaignProgress(OWN(input, 'campaignProgress') ? input.campaignProgress : undefined, state);
    if (!state.campaignProgress) return null;
    if (OWN(input, 'asteroidRescue')) {
      state.asteroidRescue = normalizeAsteroidRescue(input.asteroidRescue, state);
      if (!state.asteroidRescue) return null;
    }
    if (OWN(input, 'taliData')) {
      if (!validTaliData(input.taliData, state)) return null;
      state.taliData = { ...input.taliData, fragments: [...input.taliData.fragments] };
    }
    if (state.campaignProgress.prologue && !state.flags.jenkinsLost && !state.party.includes('jenkins')) return null;
    if (OWN(input, 'jenkinsService')) {
      if (!validJenkinsService(input.jenkinsService, state)) return null;
      state.jenkinsService = { ...input.jenkinsService };
    }
    if (OWN(input, 'shepardLog')) {
      if (!validShepardLog(input.shepardLog, state)) return null;
      state.shepardLog = { ...input.shepardLog };
    }
    if (OWN(input, 'edenQuay')) {
      state.edenQuay = normalizeEdenQuay(input.edenQuay, state);
      if (!state.edenQuay) return null;
    }
    if (state.flags.jenkinsLost === true && !state.recruited.includes('ashley')
      && (!ashleySupportPending(state) || state.completed.includes('eden-prime') || state.cleared.includes('eden-prime:encounter-2'))) return null;
    state.assignments = migrateAssignmentState(OWN(input, 'assignments') ? input.assignments : undefined, state);
    if (!state.assignments) return null;
    state.inventory = normalizeInventory(OWN(input, 'inventory') ? input.inventory : undefined, state);
    state.customization = normalizeCustomization(OWN(input, 'customization') ? input.customization : undefined, appearance);
    state.operations = normalizeOperations(OWN(input, 'operations') ? input.operations : undefined, state);
    if (!state.inventory || !state.operations || !state.customization) return null;
    state.missionProgress = normalizeMissionProgress(OWN(input, 'missionProgress') ? input.missionProgress : undefined, state);
    state.talents = normalizeTalents(OWN(input, 'talents') ? input.talents : undefined, state);
    if (!state.missionProgress || !state.talents) return null;
    if (OWN(input, 'persuasion')) {
      state.persuasion = normalizePersuasion(input.persuasion, state);
      if (!state.persuasion) return null;
    } else if (state.campaignProgress.prologue && !input.missionDialogues?.saren) {
      state.persuasion = createPersuasion();
    }
    if (OWN(input, 'wrexMission')) {
      if (!validWrexMission(input.wrexMission, state)) return null;
      state.wrexMission = { ...input.wrexMission };
    }
    const trackedOperation = OWN(input, 'trackedOperation') ? input.trackedOperation : null;
    if (trackedOperation !== null && (typeof trackedOperation !== 'string'
      || !listOperations(state).some(operation => operation.id === trackedOperation))) return null;
    state.trackedOperation = trackedOperation;
    if (OWN(input, 'missionDialogues') && input.missionDialogues === undefined) return null;
    state.missionDialogues = normalizeMissionDialogues(input.missionDialogues, state);
    if (!state.missionDialogues) return null;
    if (OWN(input, 'laboratory') && input.laboratory === undefined) return null;
    state.laboratory = normalizeLaboratory(input.laboratory, state);
    if (!state.laboratory) return null;
    if (OWN(input, 'dialogueResume')) {
      if (!resolveDialogueNode(state, input.dialogueResume)) return null;
      state.dialogueResume = { ...input.dialogueResume };
    }
    if (OWN(input, 'departures') && input.departures === undefined) return null;
    state.departures = normalizeDepartures(input.departures, state);
    if (!state.departures) return null;
    if (OWN(input, 'expeditions')) {
      state.expeditions = normalizeExpeditions(input.expeditions, state, unlockedZones(state));
      if (!state.expeditions) return null;
    }
    return state;
  } catch {
    return null;
  }
}

export function saveTo(storage, state) {
  try {
    const encoded = encodeSave(state);
    if (!decodeSave(encoded)) return false;
    storage.setItem(SAVE_KEY, encoded);
    return true;
  } catch { return false; }
}

/** Explain a rejected import without changing the current campaign or bytes. */
export function inspectSave(raw) {
  if (raw === null) return { ok: false, code: 'empty', reason: 'Aucune sauvegarde locale.' };
  const state = decodeSave(raw);
  if (state) return { ok: true, state };
  try {
    const packet = typeof raw === 'string' && raw.length <= 2_000_000 ? JSON.parse(raw) : raw;
    if (safeTree(packet) && plain(packet) && packet.format === 'relay-chronicles'
      && (packet.version !== SAVE_VERSION || plain(packet.state) && packet.state.version !== SAVE_VERSION)) {
      return { ok: false, code: 'unsupported-version', reason: 'Version de sauvegarde non prise en charge. Le fichier original est conservé.' };
    }
  } catch { /* Parsing failures are reported as corruption below. */ }
  return { ok: false, code: 'corrupt', reason: 'Sauvegarde illisible ou invalide. Vous pouvez importer un autre fichier ou commencer une nouvelle campagne.' };
}

export function readAutomaticSave(storage) {
  try { return inspectSave(storage.getItem(SAVE_KEY)); }
  catch { return { ok: false, code: 'storage-unavailable', reason: 'Le stockage local est indisponible. Vous pouvez commencer une nouvelle campagne et exporter votre progression.' }; }
}

export function loadFrom(storage) {
  const result = readAutomaticSave(storage);
  return result.ok ? result.state : null;
}
