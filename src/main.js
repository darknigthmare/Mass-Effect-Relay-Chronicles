import { renderPersuasion, trainPersuasion, renderPersuasionReport } from './saren-persuasion.js';
import './saren-persuasion.css';
import { renderAsteroidAccess, renderAsteroidScreen, handleAsteroid, renderAsteroidReport } from './asteroid-ui.js';
import './asteroid-ui.css';
import { renderWrexMission, openWrexMission, renderWrexReport, createWrexMission } from './wrex-mission.js';
import { renderTaliService, openTaliService, renderTaliReport } from './tali-service.js';
import './tali-service.css';
import { taliDataPOIs } from './tali-data.js';
import { personalPortrait, renderPersonalPanel, openPersonalLog } from './shepard-panel.js';
import './shepard-panel.css';
import { renderJenkinsService, openJenkinsService } from './jenkins-service.js';
import { renderDecisionReport, missionLogText } from './decision-report.js';
import './decision-report.css';
import { recordExpedition } from './state.js';
import { expeditionAt, expeditionFinished } from './expeditions.js';
import { EDEN_QUAY, edenQuayPOIs, renderQuayJournal } from './eden-quay.js';
import { STG_BRIEFING, CAMP_WREX, getCampBriefing, campWrexPOIs, campObjective, renderCampJournal } from './virmire-camp.js';
import { openCampResult, openFieldInterview } from './field-interviews.js';
import { applyFieldInterview } from './state.js';
import { resolveDialogueNode, dialogueCheckpoint, renderDialogueBreak } from './dialogue-resume.js';
import './dialogue-resume.css';
import { laboratoryPOIs, laboratoryObjective, openLaboratory, renderConfrontationJournal, confrontationReady, confrontationWon } from './mission-confrontations.js';
import { showEncounterDialogue, showBeneziaDebrief, applyEncounterDialogue } from './mission-dialogues.js';
import './commando-consultation.css';
import { beginDeparture, pendingDeparture } from './lot31-departures.js';
import { openDeparture, renderDepartureJournal, renderDepartureScene } from './lot31-departures-ui.js';
import './lot31-departures.css';
import { renderShipDispatch, openShipDispatch } from './ship-dispatch-ui.js';
import { isRepeatedConfirmation } from './activation-guard.js';
import { getResolveCitadelInteraction, listResolveCitadelPOIs, getResolveCitadelEncounter, resolveCitadelReport } from './resolve-citadel.js';
import { getResolveNoveriaInteraction, transitionResolveNoveria, listResolveNoveriaPOIs, resolveNoveriaEncounterGate, noveriaResolutionReport } from './resolve-noveria.js';
import { resolveNoveriaObjective, renderResolveNoveriaJournal } from './resolve-noveria-ui.js';
import { getResolveVirmireInteraction, listResolveVirmirePOIs, resolveVirmireEncounterGate, resolveVirmireCompletionGate, virmireReport } from './resolve-virmire.js';
import { renderResolveVirmireJournal } from './resolve-virmire-ui.js';
import { getVigilExchange, commitVigilExchange, chooseHumanRepresentative, getPoliticalEpilogue } from './resolve-endgame.js';
import { getResolveOriginContacts, getResolveOriginConversation, chooseResolveOriginReply, listResolveOrigins } from './resolve-origins.js';
import { createExplorationBanterController } from './continuation-banter.js';
import { getCampaignDialogue, advanceCampaignDialogue, getNormandyCommand } from './continuation-dialogues.js';
import { getAdvanceRecruitment, advanceRecruitment } from './advance-dialogues.js';
import { listAdvanceFerosPOIs, getAdvanceFerosInteraction, transitionAdvanceFeros, advanceFerosEncounterGate, advanceFerosCompletionGate, ferosColonyReport, ferosProgressLabel } from './advance-feros.js';
import { advanceFerosObjective, renderAdvanceFerosJournal } from './advance-feros-ui.js';
import { renderCampaignMilestones, getTrackedCampaignObjective } from './advance-progression.js';
import { EDEN_SUPPORT_OPTIONS, EDEN_SUPPORT, EDEN_CLUE, briefingContactPending, ashleySupportPending, edenDigReportAvailable, edenFieldPOIs, edenBeaconTrail } from './eden-prologue.js';
import { renderGalaxyMap, renderEncounterRecovery, renderMapCollisions } from './advance-travel-ui.js';
import { resolveTrackedPOI, beginEncounterRecovery, advanceEncounterRecovery, encounterRecoveryAccess } from './advance-travel.js';
import './continuation-catalogue.css';
import './campaign-talents.css';
import { renderTacticalToolbar } from './tactical-ui.js';
import './comic-field.css';
import './library-directory.css';
import {setChronicleTempo,tickChronicle} from './chronicle-tempo.js';
import './mission-progress-journal.css';
import { renderJournalProgress } from './mission-progress-journal-ui.js';
import { createGamepadControls, GAMEPAD_HELP } from './gamepad-controls.js';
import './gamepad-controls.css';
import './priority-ui.css';
import { getMissionProgress, getMissionPOIs, getMissionExit, getMissionInteraction, advanceMission, tickMission, canCompleteMission, getMissionEncounterGate, getMissionTravelGate } from './mission-progress.js';
import { missionHUDText, renderMissionProgress } from './mission-progress-ui.js';
import { renderCampaignTalents } from './campaign-talents-ui.js';
import { trainTalent } from './campaign-talents.js';
import { createSimulationClock } from './simulation-clock.js';
import { retreatAvailability } from './completion-world.js';
import { createCompletionAccessibility } from './completion-accessibility.js';
import './completion-relations.css';
import { renderNarrativeSummary, renderCompanionRelations, handleCompanionBond, renderBondShortcuts } from './completion-narrative-ui.js';
import { changeCompanionNote } from './companion-relations.js';
import { encodeCampaignExport } from './completion-persistence-campaign.js';
import { isSummon } from './combat-summons.js';
import './style.css';
import './frontier-ui.css';
import './horizon-ui.css';
import { renderHorizonArchive } from './horizon-archive-ui.js';
import { getExploreInteraction } from './frontier-ui.js';
import { createVehicleExercise, VEHICLE_EXERCISE } from './vehicle-exercise.js';
import { nextShipTopic, renderShipExchanges } from './ship-conversations.js';
import './ship-conversations.css';
import { getFrontierNPCFrame } from './frontier-characters.js';
import { getHorizonNPC, getHorizonNPCFrame } from './horizon-characters.js';
import { atlasFrameSVG, nearbyConversationOperation } from './horizon-ui.js';
import './loadout-ui.css';
import './customization-ui.css';
import './operations-ui.css';
import './local-map.css';
import { renderLoadoutScreen } from './loadout-ui.js';
import { createCustomizationDraft, commitCustomization, initialCustomization, validateCustomizationDraft, prepareCustomizationEquipment } from './customization.js';
import { CUSTOMIZATION_FIELDS, CUSTOMIZATION_POSES, renderCustomizationScreen, renderCustomizationFooter, paintCustomizationPreview, customizationFaceSVG } from './customization-ui.js';
import { equipItem, unequipItem, buyItem, sellItem, equipmentFor, trainArmor, SLOTS } from './loadout.js';
import { listOperations, operationPOIs, getOperationInteraction, advanceOperation, getOperationEncounter, finishOperationBattle, operationEffects } from './operations.js';
import { renderOperationsJournal } from './operations-ui.js';
import { renderLocalMap } from './local-map.js';
import { getLevelLayout } from './level-layout-data.js';
import { renderLevelGround, levelMapProjection, currentSectorLabel } from './level-map-render.js';
import { WorldView } from './world.js';
import { WORLD_ZONES } from './world-data.js';
import { AudioDirector } from './audio.js';
import { COMMANDER_APPEARANCES, ORIGINS, PSYCHOLOGICAL_PROFILES } from './commander.js';
import { recordVisit, getConversation, readTopic, chooseReply, getCodexEntries } from './story.js';
import { getAssignmentConversation, chooseAssignmentReply, getAssignmentContacts, getAssignments } from './assignments.js';
import { listManualSaves, readManualSave, writeManualSave, deleteManualSave } from './save-slots.js';
import { createBattle, tickBattle, getActions, performAction, summarizeBattle, ACTIONS, setBattleMode, getTargetAvailability, getTacticalState, planCoordinatedOrder, performCoordinatedOrder, reserveTacticalOrder, releaseTacticalReservations, getBossPhaseView, getTacticalCoverState as getCombatCoverState } from './combat.js';
import { VERSION, CLASSES, CREW, CHAPTERS, EQUIPMENT, baseActorFor, actorFor, enemiesFor } from './game-data.js';
import { newGame, unlockedZones, objectiveReady, canStartEncounter, encounterIndex, zoneEncounters, winEncounter, completeZone, recruit, availableCrew, setSquad, buyUpgrade, upgradePrice, addLog, encodeSave, decodeSave, saveTo, loadFrom, readAutomaticSave, inspectSave, collectSupply, confirmCampaignBriefing, canTravelCampaign, travelCampaign, trackCampaignMilestone, DEFAULT_SETTINGS, applyResolveCitadel, winResolveCitadelEncounter, applyResolveVirmireInteraction, confirmEdenSupport, recordEdenDigClue } from './state.js';
import './completion-accessibility.css';
import { directEncounter, encounterTransition, advanceDirection, renderEncounterCut, renderEncounterHud, refreshEncounterHud, renderEncounterDebrief } from './encounter-direction.js';
import './encounter-direction.css';

const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct = (value,max) => Math.max(0,Math.min(100,value/Math.max(1,max)*100));
const NPC_PORTRAITS={femshep:0,femaleShepard:0,anderson:1,joker:2,chakwas:3,nihlus:4,udina:5,kirrahe:6,emily:7};
const portraitStyle = (id,appearance=state?.appearance) => {
  const key=id==='shepard'?(COMMANDER_APPEARANCES[appearance]?.sprite||'shepard'):id;
  const npc=Object.hasOwn(NPC_PORTRAITS,key),index=npc?NPC_PORTRAITS[key]:CREW[key]?.index||0;
  return `background-image:url('${import.meta.env.BASE_URL}assets/${npc?'npc':'crew'}-atlas.png');background-position:${(index%4)/3*100}% ${Math.floor(index/4)*100}%`;
};
const frontierPortrait = id => {
  const horizon=__RELAY_HORIZON_NPC_ATLAS__;
  const horizonFrame=getHorizonNPCFrame(id,horizon);
  const atlas=horizonFrame?horizon:__RELAY_FRONTIER_NPC_ATLAS__,frame=horizonFrame||getFrontierNPCFrame(id,atlas);
  if(!frame)return '';
  return atlasFrameSVG(atlas,frame,import.meta.env.BASE_URL);
};
const commanderArt = appearance => {
  if(appearance!=='female')return '';
  const config=__RELAY_FEMSHEP_ANIMATION__,frame=config.frames[0];
  return `<svg class="commander-sprite" viewBox="${frame.rect.join(' ')}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><image href="${import.meta.env.BASE_URL}assets/${config.file}" width="${config.width}" height="${config.height}"/></svg>`;
};
const commanderRank = () => state?.appearance==='female'?'Commandante':'Commandant';
const newCommanderForm = () => ({name:'Shepard',classId:'soldier',difficulty:'normal',mode:'wait',appearance:'male',origin:'spacer',psychologicalProfile:'sole-survivor'});
const simulationClock = createSimulationClock();
let controls = null, focusSuspended = false;
const banterController=createExplorationBanterController();
let activeBanter=null,banterRemaining=0,archiveModule=null,archivePromise=null,archiveReturn='title';
let armaxController=null,armaxReturn='title',armaxLoadId=0;
const productionUI={workId:'all',status:'',query:'',page:0,recordId:null};
let hudStamp = '';
let launchSettings = { ...DEFAULT_SETTINGS };
let titleReturnAction = null;
const touchKeys = new Map();
let retreatCandidate = null, encounterRecovery = null;
let state = null, battle = null, running = false, battlePOI = null, lastBattleEvent = 0, combatStamp = '', lastFrame = performance.now(), uiAccumulator = 0, saveAccumulator = 0;
let universePromise, universeModules, chronicleSession=null, chronicleBattle=null, chroniclePaused=false, chronicleFinished=false, chronicleStamp='', chronicleView=null, expansionResult=null;
const universeUI={mediaId:'',periodId:'',scenarioId:'',readingId:null,comicId:null,comicFieldId:null,libraryLink:null,group:'all',query:'',recordId:null,visibleCount:30,tab:'references',actorId:null,actionId:'shoot',feedback:null,returnScreen:'title',expansionMode:'all',expansionBatch:'all',expansionId:null,expansionSeed:1,expansionDifficulty:'normal',expansionEdition:'standard'};
let comicLibrarySettings=null;
const ui = { talentActor:'shepard', coordMode:false, coordOrders:[], horizonKind:'fleet', horizonRecord:null, screen:'title', previous:null, form:newCommanderForm(), planet:'eden-prime', selectedCrew:[], actor:'shepard', action:'shoot', selectedTarget:null, equipmentActor:'shepard', equipmentTab:'loadout', equipmentKind:'all', equipmentSlots:{}, customTab:'character', customSlot:'weapon', customView:'front', customPose:'field', customCompare:false, customShowAll:false, customWeaponFilter:'all', customizationDraft:null, customizationBase:null, customReturn:null, customCreation:false, customItem:null, operationFilter:'all', mapFilter:'all', codex:null, codexQuery:'', journalTab:'missions', tracked:null, dialogue:null, busy:false, manualNames:{}, manualFeedback:null, manualConfirmation:null, manualReturn:'title' };
$('#app').innerHTML = `<div id="world"></div><div class="vignette"></div><div id="hud" class="hidden"></div><div id="battle-ui"></div><div id="overlay"></div><div id="toasts" aria-live="polite"></div><div id="exploration-banter" class="hidden" aria-live="polite" aria-atomic="true"></div><div id="transition" class="transition-cover"><span class="eyebrow">Normandy · liaison opérationnelle</span><h2></h2><div class="spinner"></div></div><div class="scanlines"></div><input type="file" id="save-import" accept="application/json,.json" hidden><input type="file" id="chronicle-import" accept="application/json,.json" hidden><input type="file" id="chronicle-continuity-import-file" accept="application/json,.json" hidden>`;
const audio = new AudioDirector();
let world;
try { world = new WorldView($('#world'), { onInteract:interactPOI, onEncounter:startEncounter, onMove:position=>{ if(state) state.position=position; } }); }
catch (error) { $('#overlay').innerHTML = `<section class="screen"><div class="screen-body"><h2>Le rendu 3D n’a pas pu démarrer</h2><p class="brief-copy">Activez l’accélération graphique de votre navigateur, puis relancez le jeu.</p><p class="small">${esc(error.message)}</p><button class="primary" onclick="location.reload()">Relancer</button></div></section>`; throw error; }
const displayAccessibility=createCompletionAccessibility({world,onReadabilityPreview:p=>speak(p.speaker,p.text,p.choices.map(label=>({label,run:()=>openScreen('settings')})),null,{accessibilityPreview:true})});
for (const [zone,chapter] of Object.entries(CHAPTERS)) {
  WORLD_ZONES[zone].subtitle=chapter.cluster.toUpperCase();
  for (const [i,suffix] of ['encounter-1','encounter-2','boss'].entries()) { const poi=WORLD_ZONES[zone].pois.find(p=>p.id===`${zone}:${suffix}`); if(poi && chapter.encounterNames[i]) poi.label=chapter.encounterNames[i]; }
}

function toast(text,error=false){const el=document.createElement('div');el.className=`toast${error?' error':''}`;el.textContent=text;$('#toasts').appendChild(el);setTimeout(()=>el.remove(),4500);}
function syncMode(){if(activeBanter&&(activeBanter.zone!==state?.zone||activeBanter.party!==state?.party?.join(',')||activeBanter.lines.some(line=>line.speakerId!=='station'&&(!state?.party?.includes(line.speakerId)||state?.lost?.includes(line.speakerId))))){activeBanter=null;banterRemaining=0;}$('#exploration-banter')?.classList.toggle('hidden',!running||!!ui.screen||!!ui.busy||!!battle||!activeBanter||banterRemaining<=0);if(ui.screen||ui.busy||battle)releaseTouch();world.setMode(battle?'combat':running&&!ui.screen&&!ui.busy?'explore':'menu');$('#hud').classList.toggle('hidden',!running);}
function syncStoryContext(){world.setStoryContext({...state,visitedZones:state.story.visitedZones,assignmentContacts:getAssignmentContacts(state),resolveContacts:[...listResolveCitadelPOIs(state).map(p=>({...p,zone:'citadel'})),...listResolveNoveriaPOIs(state),...listResolveVirmirePOIs(state),...getResolveOriginContacts(state).map(p=>({...p,id:`${p.zone}:resolve-${p.id}`,resolveOriginContactId:p.id}))]});}
function refreshOperations(){
  if(!state)return;
  const previousPOIs=world.getInteractivePOIs();
  syncStoryContext();
  world.setOperationPOIs([...operationPOIs(state),...getMissionPOIs(state),...listAdvanceFerosPOIs(state),...laboratoryPOIs(state),...edenFieldPOIs(state),...edenQuayPOIs(state),...campWrexPOIs(state),...taliDataPOIs(state)]);
  const operation=listOperations(state).find(item=>item.id===state.trackedOperation);
  if(operation&&['completed','unavailable'].includes(operation.status)){state.trackedOperation=null;ui.tracked=null;}
  if(state.trackedOperation)ui.tracked=world.getInteractivePOIs().find(p=>p.operationId===state.trackedOperation)?.id||null;
  ui.tracked=resolveTrackedPOI(ui.tracked,world.getInteractivePOIs(),{previousPOIs});
  const campaignObjective=getTrackedCampaignObjective(state);
  if(!state.trackedOperation&&state.campaignProgress?.trackedMilestone)ui.tracked=campaignObjective?.targetPoiId||null;
  hudStamp='';
}

function updateExplorationBanter(dt,eligible){
  const event=banterController.update(state,dt,{eligible});
  if(eligible&&banterRemaining>0)banterRemaining=Math.max(0,banterRemaining-dt);
  if(activeBanter&&(activeBanter.zone!==state?.zone||activeBanter.party!==state?.party?.join(','))){activeBanter=null;banterRemaining=0;}
  if(event){activeBanter={...event,zone:state.zone,party:state.party.join(',')};banterRemaining=12;const panel=$('#exploration-banter');panel.textContent='';panel.dataset.banterId=event.id;for(const line of event.lines){const p=document.createElement('p');p.dataset.banterSpeaker=line.speakerId;const name=document.createElement('strong');name.textContent=line.speaker;p.append(name,document.createTextNode(` : ${line.text}`));panel.appendChild(p);}autosave();}
  $('#exploration-banter').classList.toggle('hidden',!eligible||!activeBanter||banterRemaining<=0);
}
async function openArmax(){
  if(ui.busy||battle||['armax','armax-loading'].includes(ui.screen))return;
  armaxReturn=running?'pause':'title';clearActiveInput();simulationClock.reset(performance.now());
  ui.screen='armax-loading';renderScreen();const ticket=++armaxLoadId;
  try{const module=await import('./armax-ui.js');if(ticket!==armaxLoadId||ui.screen!=='armax-loading')return;ui.screen='armax';syncMode();armaxController=module.mountArmax($('#overlay'),{onExit:closeArmax,audio});}
  catch{if(ticket===armaxLoadId){closeArmax();toast('Le mode Armax ne peut pas être chargé. Réessayez.',true);}}
}
function closeArmax(){armaxLoadId++;armaxController?.dispose();armaxController=null;clearActiveInput();simulationClock.reset(performance.now());ui.screen=armaxReturn;renderScreen();document.querySelector('[data-do="armax"]')?.focus();}
async function openProductionArchive(destination){
  if(!['credits','production-catalogue'].includes(ui.screen))archiveReturn=running?'pause':'title';
  ui.screen='archive-loading';simulationClock.reset(performance.now());renderScreen();
  try{archivePromise ||= import('./continuation-catalogue.js');archiveModule=await archivePromise;if(ui.screen!=='archive-loading')return;openScreen(destination);}
  catch{archivePromise=null;if(ui.screen==='archive-loading'){ui.screen=archiveReturn;renderScreen();toast('Les archives ne peuvent pas être chargées. Réessayez.',true);}}
}
function closeProductionArchive(){simulationClock.reset(performance.now());if(archiveReturn==='title')return returnToTitle();ui.screen=archiveReturn;ui.dialogue=null;renderScreen();}
function showCampaignDialogue(id,step='intro',finish=null){
  const model=getCampaignDialogue(state,id,step);if(!model.ok)return false;
  speak(model.speaker,model.text,model.choices.map(choice=>({label:choice.label,tone:choice.tone,replyId:choice.id,run:()=>{
    const result=advanceCampaignDialogue(state,id,model.step,choice.id);if(!result.ok)return toast(result.reason,true);
    if(result.effect==='brief'){const confirmed=confirmCampaignBriefing(state);if(!confirmed.ok)return toast(confirmed.reason,true);refreshOperations();autosave();ui.planet=unlockedZones(state).find(zone=>zone!=='normandy'&&!state.completed.includes(zone))||'citadel';return openScreen('galaxy');}
    if(result.effect==='recruit-tali'){if(!recruit(state,'tali'))return toast('Ce recrutement n’est plus disponible.',true);syncStoryContext();refreshOperations();world.setParty(state.party);autosave();}
    if(result.effect==='complete-citadel')return finish?.();
    if(id==='first-audience'&&result.effect==='close'&&model.step==='udina'&&!state.resolveCitadel?.legacy){const receipt=applyResolveCitadel(state,'hearing','report');if(!receipt.ok)return toast(receipt.reason,true);refreshResolve();}
    if(result.nextStep)return showCampaignDialogue(id,result.nextStep,finish);
    closeScreen();
  }})),model.portrait,{conversationId:`campaign:${id}`,topicId:model.step});return true;
}

function showAdvanceRecruitment(id,step='intro'){
  const model=getAdvanceRecruitment(state,id,step);if(!model.ok)return false;
  speak(model.speaker,model.text,model.choices.map(choice=>({label:choice.label,replyId:choice.id,run:()=>{
    const result=advanceRecruitment(state,id,model.step,choice.id);if(!result.ok)return toast(result.reason,true);
    if(result.effect===`recruit-${id}`){if(!recruit(state,id))return toast('Ce recrutement n’est plus disponible.',true);syncStoryContext();refreshOperations();world.setParty(state.party);autosave();}
    if(result.nextStep)return showAdvanceRecruitment(id,result.nextStep);
    closeScreen();
  }})),model.portrait,{conversationId:`advance-recruit:${id}`,topicId:model.step});return true;
}

// Domain models validate every reply again against the current save. The view
// controller owns no progression flags and awards no duplicate rewards.
function refreshResolve(){world.setParty(state.party);refreshOperations();autosave();renderHUD();}
function resolveResult(speaker,text,next=null){speak(speaker,text,[{label:'Retour sur le terrain.',replyId:'leave',run:()=>closeScreen()},...(next?[{label:'Poursuivre cette piste.',replyId:'continue',run:next}]:[])],null,{conversationId:'resolve-result'});}
function showResolveCitadel(id){
  const model=getResolveCitadelInteraction(state,id);if(!model.ok)return false;
  speak(model.speaker,model.text,model.choices.map(choice=>({...choice,replyId:choice.id,run:()=>{
    state.position=world.getPosition();const result=applyResolveCitadel(state,id,choice.id);if(!result.ok)return toast(result.reason,true);
    if(result.encounterId){closeScreen();return startEncounter(getResolveCitadelEncounter(state,result.encounterId));}
    if(result.close)return closeScreen();
    refreshResolve();resolveResult(model.speaker,'Votre dossier a été mis à jour.');
  }})),model.portrait,{conversationId:'resolve-citadel',topicId:id});return true;
}
function showResolveNoveria(id,step='intro',finish=null){
  const model=getResolveNoveriaInteraction(state,id,step);if(!model.ok)return toast(model.reason,true);
  speak(model.speaker,model.text,model.choices.map(choice=>({...choice,replyId:choice.id,run:()=>{
    state.position=world.getPosition();const result=transitionResolveNoveria(state,id,choice.id,step);if(!result.ok)return toast(result.reason,true);
    if(result.nextStep)return showResolveNoveria(id,result.nextStep,finish);
    if(result.effect==='close')return closeScreen();
    if(result.effect?.startsWith('complete-'))return (finish||finishObjective)(result.effect==='complete-release'?'release':'destroy');
    if(result.changed){state.resolveNoveria=result.progress;addLog(state,model.speaker,result.response||model.text);refreshResolve();}
    resolveResult(model.speaker,result.response||'Votre dossier a été mis à jour.');
  }})),model.portrait||null,{conversationId:'resolve-noveria',topicId:id});
}
function showFieldInterview(id){
  openFieldInterview(state,id,{speak,closeScreen,toast,refresh:refreshResolve,apply:(key,replyId)=>{
    state.position=world.getPosition();
    return applyFieldInterview(state,key,replyId);
  }});
}
function showResolveVirmire(id){
  const model=id===STG_BRIEFING?getCampBriefing(state):getResolveVirmireInteraction(state,id);if(!model.ok)return toast(model.reason,true);
  speak(model.speaker,model.text,model.choices.map(choice=>({...choice,replyId:choice.id,run:()=>{
    if(id===STG_BRIEFING&&choice.id==='prepare')return closeScreen();
    state.position=world.getPosition();const result=applyResolveVirmireInteraction(state,id,choice.id);if(!result.ok)return toast(result.reason,true);
    refreshResolve();
    if(id===STG_BRIEFING)return openCampResult(state,result.response,{speak,closeScreen,open:showFieldInterview});
    resolveResult(model.speaker,result.response||'Le rapport de terrain a été mis à jour.');
  }})),model.portrait||null,{conversationId:'resolve-virmire',topicId:id});
}
function showResolveOrigin(id){
  const model=getResolveOriginConversation(state,id);if(!model)return toast('Ce contact n’est plus disponible.',true);
  speak(model.speaker,model.text,model.choices.map(choice=>({...choice,replyId:choice.id,run:()=>{
    state.position=world.getPosition();const result=chooseResolveOriginReply(state,id,choice.id);if(!result.ok)return toast(result.reason,true);
    if(choice.id==='leave')return closeScreen();
    addLog(state,model.speaker,result.response);refreshResolve();
    resolveResult(model.speaker,result.response,getResolveOriginConversation(state,id)?()=>showResolveOrigin(id):null);
  }})),null,{conversationId:'resolve-origins',topicId:id});
}
function showResolveVigil(step='intro',continuation=()=>showMissionInteraction('ilos')){
  const model=getVigilExchange(state,step);if(!model)return false;
  speak(model.speaker,model.text,model.choices.map(choice=>({...choice,replyId:choice.id,run:()=>{
    if(choice.effect==='record-vigil'){const result=commitVigilExchange(state);if(!result.ok)return toast(result.reason,true);refreshResolve();return continuation();}
    if(choice.nextStep)return showResolveVigil(choice.nextStep,continuation);
    closeScreen();
  }})),null,{conversationId:'resolve-vigil',topicId:step});return true;
}
function showHumanNomination(){
  if(!state.ending||state.resolveEndgame?.humanRepresentative)return openScreen('ending');
  speak('Représentation de l’humanité','Après la bataille, Shepard recommande une personne pour représenter l’humanité. Cette recommandation est distincte de l’ordre donné à la flotte.',[
    ...['anderson','udina'].map(id=>({label:id==='anderson'?'Recommander David Anderson.':'Recommander Donnel Udina.',replyId:id,run:()=>{const result=chooseHumanRepresentative(state,id);if(!result.ok)return toast(result.reason,true);refreshResolve();openScreen('ending');}}))
  ],null,{conversationId:'resolve-nomination'});
}
function renderResolveJournal(){
  const rows=[];const c=resolveCitadelReport(state);if(c?.known&&(c.hearing||c.nihlus||c.jokerReported))rows.push({id:'citadel',title:'Enquête sur Saren',text:`${c.evidence} ${c.fistStatus}`});
  return renderResolveNoveriaJournal(state,{esc})+renderConfrontationJournal(state)+rows.map(row=>`<article class="journal-entry" data-resolve-id="${esc(row.id)}"><h3>${esc(row.title)}</h3><p>${esc(row.text)}</p></article>`).join('')
    +renderResolveVirmireJournal(state)+renderCampJournal(state)+renderQuayJournal(state)+renderDepartureJournal(state);
}

function activeSettings(){return running ? state.settings : launchSettings;}
function returnToTitle(){
  ui.screen='title';
  ui.dialogue=null;
  renderScreen();
  if(titleReturnAction) $('#overlay [data-do="'+titleReturnAction+'"]')?.focus();
  titleReturnAction=null;
}
function dismissScreen(){
  if(['armax','armax-loading'].includes(ui.screen))return closeArmax();
  if(ui.screen==='vehicle-exercise-result')return stopVehicleExercise();
  if(['production-catalogue','credits','archive-loading'].includes(ui.screen))return closeProductionArchive();
  if(ui.screen==='customization')return closeCustomization();
  if(inChronicles())return closeChronicles();
  if(!running){if(ui.screen!=='title')returnToTitle();return;}
  if(ui.screen==='dialogue-break')return restoreDialogue();
  if(ui.screen==='saves'&&ui.manualReturn==='dialogue-break'&&state?.dialogueResume){
    ui.manualConfirmation=null;
    return openScreen('dialogue-break');
  }
  if(ui.screen==='dialogue'){
    if(state?.dialogueResume)return suspendDialogue();
    ui.dialogue?.choices.find(choice=>choice.blockedExit)?.run();
    return;
  }
  if(!['victory','defeat','ending'].includes(ui.screen))closeScreen();
}
function applySettings(){const s=activeSettings();if(battle?.staging)battle.staging.reducedMotion=s.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;audio.setEnabled(s.sound);audio.setVolume(s.volume);document.body.classList.toggle('reduced-motion',!!s.reducedMotion);document.body.classList.toggle('large-text',!!s.largeText);displayAccessibility?.applyCampaignSettings(s);}
function autosave(notify=false){if(!state||battle||inChronicles())return false;state.position=world.getPosition();const ok=saveTo(localStorage,state);if(notify)toast(ok?'Progression sauvegardée.':'La sauvegarde locale a échoué. Exportez votre progression.',!ok);return ok;}
function openScreen(name,previous=ui.screen){simulationClock.reset(performance.now());ui.previous=previous;ui.screen=name;audio.play('ui');syncMode();renderScreen();}
function closeScreen(){simulationClock.reset(performance.now());if(ui.screen==='customization'){closeCustomization();return;}ui.screen=null;ui.dialogue=null;$('#overlay').innerHTML='';syncMode();renderHUD();}
function customizationBase(){return ui.customCreation?ui.customizationBase:state;}
function openCustomization(creation=false){
  if(battle||ui.busy||(!creation&&!running))return;
  const base=creation?newGame(ui.form):state;
  if(creation&&ui.form.initialEquipment){const saved=createCustomizationDraft(base);saved.equipment={...ui.form.initialEquipment};commitCustomization(base,saved);}
  ui.customCreation=creation;ui.customizationBase=creation?base:null;ui.customReturn=ui.screen;ui.customPrevious=ui.previous;
  ui.customizationDraft=createCustomizationDraft(base);ui.customTab='character';ui.customSlot='weapon';ui.customItem=null;ui.customView='front';ui.customPose='field';ui.customDetail=false;ui.customCompare=false;ui.customShowAll=false;ui.customWeaponFilter='all';
  openScreen('customization');
  requestAnimationFrame(()=>$('#overlay [data-do="custom-tab"]')?.focus({preventScroll:true}));
}
function closeCustomization(){
  simulationClock.reset(performance.now());
  const destination=ui.customReturn;ui.previous=ui.customPrevious;ui.customPrevious=null;ui.customizationDraft=null;ui.customizationBase=null;ui.customCompare=false;ui.customCreation=false;ui.customReturn=null;
  if(destination){ui.screen=destination;renderScreen();requestAnimationFrame(()=>document.querySelector(`[data-do="${destination==='new'?'customization-create':'customization'}"]`)?.focus({preventScroll:true}));}else{ui.screen=null;$('#overlay').innerHTML='';syncMode();renderHUD();}
}
function refreshCustomization(){
  const active=document.activeElement,focus=active?.dataset?.do?{action:active.dataset.do,id:active.dataset.id,field:active.dataset.field,slot:active.dataset.slot}:null;
  const scroll=$('.customization-screen .screen-body')?.scrollTop||0,controls=$('.custom-controls')?.scrollTop||0,inspector=$('.custom-inspector')?.scrollTop||0;
  renderScreen();
  if($('.customization-screen .screen-body'))$('.customization-screen .screen-body').scrollTop=scroll;
  if($('.custom-controls'))$('.custom-controls').scrollTop=controls;
  if($('.custom-inspector'))$('.custom-inspector').scrollTop=inspector;
  if(focus){
    const buttons=[...document.querySelectorAll('.customization-screen [data-do]')];
    let button=buttons.find(element=>element.dataset.do===focus.action&&element.dataset.id===focus.id&&element.dataset.field===focus.field&&element.dataset.slot===focus.slot);
    const priorButton=button;
    // Preparing/removing an item and resetting the draft disable their trigger.
    // Keep focus on the same item, emptied slot, or adjacent footer control.
    if(button?.disabled&&focus.action==='custom-equip')button=focus.id
      ?buttons.find(element=>element.dataset.do==='custom-inspect'&&element.dataset.id===focus.id)
      :buttons.find(element=>element.dataset.do==='custom-slot'&&element.dataset.id===focus.slot);
    if(button?.disabled&&focus.action==='custom-reset')button=buttons.find(element=>element.dataset.do==='custom-compare');
    if(!button?.disabled)button?.focus({preventScroll:button===priorButton});
  }
}
function applyCustomization(){
  if(ui.screen!=='customization'||!ui.customizationDraft||battle)return;
  const base=customizationBase(),result=commitCustomization(base,ui.customizationDraft,{inCombat:!!battle});
  if(!result.ok){toast(result.reason,true);return;}
  if(ui.customCreation){ui.form.appearance=base.appearance;ui.form.customization=structuredClone(base.customization);ui.form.initialEquipment={...base.inventory.equipped.shepard};}
  else{world.setCommanderAppearance(state.appearance);world.setCommanderCustomization(state.customization);world.setCommanderWeapon(actorFor('shepard',state).weaponItemId);hudStamp='';autosave();}
  closeCustomization();toast('Personnalisation appliquée.');
}
function customizationScreen(){
  const base=customizationBase();
  return screen('Personnalisation de Shepard',`${ui.customCreation?'Nouveau dossier':'Archives de l’Alliance'} · personnage & dotation`,renderCustomizationScreen(base,ui),renderCustomizationFooter(base,ui),'customization-screen');
}
function inChronicles(){return ['chronicles','chronicles-loading'].includes(ui.screen);}
function replaceChronicleMarkup(root, html){
  const active=document.activeElement;
  const focused=root.contains(active);
  const viewport=root.querySelector('.universe-screen .screen-body');
  const scrollTop=viewport?.scrollTop;
  const selector=focused&&(active.id
    ? `#${CSS.escape(active.id)}`
    : active.dataset.do
      ? `[data-do="${CSS.escape(active.dataset.do)}"]${active.dataset.id ? `[data-id="${CSS.escape(active.dataset.id)}"]` : ''}`
      : null);
  root.innerHTML=html;
  if(scrollTop!==undefined)root.querySelector('.universe-screen .screen-body').scrollTop=scrollTop;
  if(!selector)return;
  const replacement=root.querySelector(selector);
  if(replacement&&!replacement.disabled)replacement.focus({preventScroll:true});
  else (root.querySelector('#chronicle-mode')||root.querySelector('#chronicle-battle-status')||root.querySelector('#chronicle-media'))?.focus();
}
async function openChronicles(){
  if(battle||ui.busy)return;
  if(running)autosave();
  universeUI.returnScreen=running?'pause':'title';
  ui.screen='chronicles-loading';syncMode();renderScreen();
  try{
    universePromise ||= Promise.all([import('./universe-ui.js'),import('./chronicles.js'),import('./continuity.js'),import('./universe-data.js'),import('./universe-ui.css'),import('./expansion.js')]).then(([renderer,engine,continuity,data,style,expansion])=>({renderer,engine,continuity,data,expansion})).catch(error=>{universePromise=null;throw error;});
    universeModules=await universePromise;
    if(ui.screen!=='chronicles-loading')return;
    if(!comicLibrarySettings){
      const loaded=universeModules.renderer.loadComicLibraryPreferences(localStorage);
      comicLibrarySettings={preferences:loaded.preferences||universeModules.renderer.createComicLibraryPreferences(),readOnly:!loaded.ok};
    }
    ui.screen='chronicles';renderScreen();$('#chronicle-media')?.focus();
  }catch{if(ui.screen==='chronicles-loading'){ui.screen=universeUI.returnScreen;renderScreen();toast('Les chroniques n’ont pas pu être chargées. Réessayez.',true);}}
}
function closeChronicles(){chroniclePaused=true;if(universeUI.returnScreen==='title')return returnToTitle();ui.screen=universeUI.returnScreen;renderScreen();document.querySelector('[data-do="chronicles"]')?.focus();}
function universeContext(){return universeModules?.continuity.normalizeContext({mediaId:universeUI.mediaId,periodId:universeUI.periodId})||null;}
function universeView(){
  const context=universeContext(),engine=universeModules.engine;
  const referenceGroup=['fleet','fauna'].includes(universeUI.group)?'all':universeUI.group;
  const availableRecords=context?universeModules.continuity.listAvailable(context,{group:referenceGroup,query:universeUI.query}):[];
  const records=universeModules.renderer.filterHorizonReferences(availableRecords,context,universeUI.group);
  if(!records.some(record=>record.id===universeUI.recordId))universeUI.recordId=records[0]?.id||null;
  const roster=chronicleSession?engine.getChronicleRoster(chronicleSession):[];
  const gearByActor={},gearByActorSlot={},actors={},buildsByActor={},ammoModesByActor={};
  for(const id of chronicleSession?.party||[]){gearByActor[id]=engine.getChronicleGear(chronicleSession,id);gearByActorSlot[id]={weaponMod:engine.getChronicleGear(chronicleSession,id,'weaponMod'),weaponMod2:engine.getChronicleGear(chronicleSession,id,'weaponMod2')};actors[id]=engine.buildChronicleActor(chronicleSession,id);buildsByActor[id]=engine.getChronicleBuilds(chronicleSession,id);ammoModesByActor[id]=engine.getChronicleAmmoModes(chronicleSession,id);}
  const readings=context?engine.listChronicleReadings(context):[];
  if(!readings.some(reading=>reading.id===universeUI.readingId))universeUI.readingId=readings[0]?.id||null;
  const reading=chronicleSession&&universeUI.readingId?engine.getChronicleReading(chronicleSession,universeUI.readingId):null;
  const study=universeModules.expansion;
  const studyEntries=context?study.listExpansionEntries(context,universeUI.expansionMode,universeUI.expansionBatch):[];
  if(!studyEntries.some(entry=>entry.id===universeUI.expansionId))universeUI.expansionId=studyEntries[0]?.id||null;
  const studySelected=studyEntries.find(entry=>entry.id===universeUI.expansionId);
  const studyAccess=study.canRunExpansionEntry(universeUI.expansionId,context,expansionOptions());
  return {expansion:{entries:studyEntries,selected:studySelected,access:studyAccess,groups:study.EXPANSION_ALL_GROUPS,batches:study.EXPANSION_BATCHES,result:expansionResult},works:universeModules.data.UNIVERSE_WORKS,context,records,scenarios:context?engine.listChronicleScenarios(context):[],session:chronicleSession,roster,gearByActor,gearByActorSlot,actors,buildsByActor,ammoModesByActor,actionLabels:ACTIONS,readings,reading,battle:chronicleBattle,feedback:universeUI.feedback,paused:chroniclePaused,
    libraryPreferences:comicLibrarySettings?.preferences,libraryPreferencesReadOnly:comicLibrarySettings?.readOnly,...chronicleCommands()};
}
function expansionOptions(){return {seed:universeUI.expansionSeed,difficulty:universeUI.expansionDifficulty,edition:universeUI.expansionEdition};}
function runExpansion(){
  if(chronicleBattle&&!chronicleBattle.winner)return;
  expansionResult=universeModules.expansion.runExpansionTrial(universeUI.expansionId,universeContext(),expansionOptions());
  if(!expansionResult.ok)universeUI.feedback={text:expansionResult.reason,error:true};
  renderScreen();
  document.querySelector('.expansion-result')?.scrollIntoView({block:'nearest',behavior:'instant'});
}
function chronicleCommands(){
  if(!chronicleBattle)return {actions:[],selectedActorId:null,selectedActionId:null};
  const party=chronicleBattle.actors.filter(actor=>actor.team==='party'&&!isSummon(actor));
  let actor=party.find(actor=>actor.id===universeUI.actorId);
  const ready=party.find(candidate=>candidate.hp>0&&getActions(chronicleBattle,candidate.id).some(action=>action.available));
  if((!actor||actor.hp<=0||actor.atb<99.999)&&ready)actor=ready;
  actor ||= party.find(candidate=>candidate.hp>0)||party[0];
  universeUI.actorId=actor?.id;
  const actions=actor?getActions(chronicleBattle,actor.id):[];
  if(!actions.some(action=>action.id===universeUI.actionId))universeUI.actionId=actions[0]?.id||'shoot';
  const action=actions.find(candidate=>candidate.id===universeUI.actionId);
  const targetAvailability={};
  if(action?.available&&['enemy','enemies','ally'].includes(action.target)){
    const team=action.target==='ally'?'party':'enemy';
    for(const target of chronicleBattle.actors){
      if(target.team===team)targetAvailability[target.id]=getTargetAvailability(chronicleBattle,{actorId:actor.id,actionId:action.id,targetId:target.id});
    }
  }
  return {actions,selectedActorId:universeUI.actorId,selectedActionId:universeUI.actionId,targetAvailability};
}
function resetChronicleContext(mediaId,periodId=''){
  if(chronicleBattle&&!chronicleBattle.winner)return;
  expansionResult=null;universeUI.expansionId=null;universeUI.expansionEdition='standard';
  universeUI.mediaId=mediaId;universeUI.periodId=periodId;universeUI.scenarioId='';universeUI.readingId=null;universeUI.query='';universeUI.recordId=null;universeUI.visibleCount=30;universeUI.feedback=null;
  universeUI.comicId=null;
  universeUI.comicFieldId=null;
  chronicleSession=null;chronicleBattle=null;chronicleView=null;chronicleStamp='';
  const context=universeContext();
  if(context){const loaded=universeModules.engine.loadChronicle(localStorage,context);if(loaded.ok)chronicleSession=loaded.session;else universeUI.feedback={text:loaded.reason,error:true};}
  if(universeUI.tab==='reading'&&chronicleSession){universeUI.readingId=universeModules.engine.listChronicleReadings(context)[0]?.id||null;if(universeUI.readingId)return readChroniclePage();}
  renderScreen();
}
function chronicleFeedback(text,error=false){universeUI.feedback={text,error};renderScreen();}
function persistChronicle(success){
  const saved=universeModules.engine.saveChronicle(localStorage,chronicleSession);
  universeUI.feedback={text:saved.ok?success:saved.reason,error:!saved.ok};
  return saved.ok;
}
function acceptChronicle(result,message){
  if(!result?.ok)return chronicleFeedback(result?.reason||'Cette préparation est indisponible.',true);
  chronicleSession=result.session;chronicleBattle=null;chronicleStamp='';persistChronicle(message);renderScreen();
}
function readChroniclePage(index){
  if(!chronicleSession||!universeUI.readingId||chronicleBattle&&!chronicleBattle.winner)return;
  acceptChronicle(universeModules.engine.readChroniclePage(chronicleSession,universeUI.readingId,index),'Lecture enregistrée.');
}
function focusComicActivity(field){
  const root=$(field?'[data-comic-field]':'[data-comic-briefing]');
  const next=field&&root?.querySelector('[data-field-focus]:not(:disabled)');
  (next||root)?.focus();
}
function openComicActivity(id,field){
  const engine=universeModules.engine;
  const getActivity=field?engine.getComicField:engine.getComicBriefing;
  if(!chronicleSession||!getActivity(universeContext(),id))return;
  universeUI.comicFieldId=field?id:null;
  universeUI.comicId=field?null:id;
  universeUI.feedback=null;
  renderScreen();
  focusComicActivity(field);
}
function updateComicActivity(action,value,field){
  const id=field?universeUI.comicFieldId:universeUI.comicId;
  if(!chronicleSession||!id)return;
  const engine=universeModules.engine;
  const perform=field?engine.runChronicleFieldAction:engine.runChronicleComicAction;
  const result=perform(chronicleSession,id,action,value);
  if(!result.ok)return chronicleFeedback(result.reason,true);
  const saved=universeModules.engine.saveChronicle(localStorage,result.session);
  if(!saved.ok)return chronicleFeedback(saved.reason,true);
  chronicleSession=result.session;
  universeUI.feedback=null;
  renderScreen();
  if(field||document.activeElement?.id==='chronicle-media')focusComicActivity(field);
}
function closeComicActivity(field){
  const key=field?'comicFieldId':'comicId';
  const selected=universeUI[key];
  universeUI[key]=null;universeUI.feedback=null;renderScreen();
  if(selected)$(`[data-do="comic-${field?'field':'briefing'}-open"][data-id="${CSS.escape(selected)}"]`)?.focus();
}
function updateLibrarySettings(command,refresh=true){
  if(!comicLibrarySettings||comicLibrarySettings.readOnly)return;
  const renderer=universeModules.renderer;
  const result=renderer.updateComicLibraryPreferences(comicLibrarySettings.preferences,command);
  if(!result.ok){if(refresh)chronicleFeedback(result.reason,true);return;}
  if(!result.changed)return;
  const saved=renderer.saveComicLibraryPreferences(localStorage,result.preferences);
  if(!saved.ok){comicLibrarySettings.readOnly=true;chronicleFeedback(saved.reason,true);return;}
  comicLibrarySettings.preferences=result.preferences;
  if(refresh){universeUI.feedback=null;renderScreen();}
}
function changeComicContext(action,id){
  if(action==='comic-library-back'){
    resetChronicleContext('LIB');
    const link=universeUI.libraryLink&&$(`[data-do="comic-library-open"][data-id="${CSS.escape(universeUI.libraryLink)}"]`);
    const details=link?.closest('details');
    if(details)details.open=true;
    link?.focus();
    return;
  }
  if(action==='comic-library-open'||action==='comic-library-resume'){
    const target=universeModules.renderer.getComicLibraryTarget(id);
    if(target){
      updateLibrarySettings({type:'visit',id},false);
      universeUI.libraryLink=action==='comic-library-open'?id:null;
      resetChronicleContext(target.mediaId,target.periodId);
    }
    return;
  }
  const work=universeModules.data.getUniverseWork(action==='comic-period'?universeUI.mediaId:id);
  if(!work)return;
  if(action==='comic-period'){
    if(work.periods.some(period=>period.id===id))resetChronicleContext(work.id,id);
  }else resetChronicleContext(work.id,work.periods.length===1?work.periods[0].id:'');
}
function prepareChronicle(){
  if(chronicleSession)return acceptChronicle(universeModules.engine.selectChronicleScenario(chronicleSession,universeUI.scenarioId||chronicleSession.scenarioId),'Préparation enregistrée dans cette chronique.');
  const session=universeModules.engine.createChronicle(universeContext(),universeUI.scenarioId||undefined);
  if(!session)return chronicleFeedback('Choisissez une période proposant un essai tactique.',true);
  acceptChronicle({ok:true,session},'Préparation enregistrée dans cette chronique.');
}
function loadPreparedChronicle(){acceptChronicle(universeModules.engine.loadChronicle(localStorage,universeContext()),'Chronique chargée.');}
function launchChronicleBattle(){
  const result=universeModules.engine.startChronicleBattle(chronicleSession);
  if(!result.ok)return chronicleFeedback(result.reason,true);
  chronicleBattle=result.battle;chroniclePaused=false;chronicleFinished=false;chronicleStamp='';universeUI.feedback=null;universeUI.actorId=chronicleSession.party[0];universeUI.actionId='shoot';renderScreen();$('#chronicle-mode')?.focus();
}
function concludeChronicleBattle(){
  if(!chronicleBattle?.winner||chronicleFinished)return;
  chronicleFinished=true;
  const result=universeModules.engine.finishChronicleBattle(chronicleSession,chronicleBattle);
  if(!result.ok)return chronicleFeedback(result.reason,true);
  chronicleSession=result.session;persistChronicle(result.won?'Essai réussi · résultat enregistré.':'Escarmouche terminée · préparation conservée.');renderScreen();
}
function issueChronicleAction(targetId){
  if(!chronicleBattle||chronicleBattle.winner||chroniclePaused||document.hidden)return;
  const result=performAction(chronicleBattle,{actorId:universeUI.actorId,actionId:universeUI.actionId,targetId});
  if(!result.ok){toast(result.reason,true);return result;}
  chronicleStamp='';if(chronicleBattle.winner)concludeChronicleBattle();else renderChronicleCombat(true);
  return result;
}
function advanceChronicle(dt){
  if(ui.screen!=='chronicles'||!chronicleBattle||chroniclePaused||ui.busy||document.hidden)return;
  tickChronicle(chronicleBattle,dt);if(chronicleBattle.winner)concludeChronicleBattle();
}
function renderChronicleCombat(force=false){
  if(ui.screen!=='chronicles'||universeUI.tab!=='session'||!chronicleBattle||!chronicleView)return;
  Object.assign(chronicleView,{battle:chronicleBattle,session:chronicleSession,paused:chroniclePaused},chronicleCommands());
  const targeting=Object.entries(chronicleView.targetAvailability).map(([id,target])=>`${id}:${target.ok}:${target.reason}`);
  const stamp=[chronicleBattle.chroniclePositions?.revision,chronicleView.selectedActorId,chronicleView.selectedActionId,chroniclePaused,chronicleBattle.mode,chronicleBattle.waiting,chronicleBattle.winner,chronicleBattle.medigel,chronicleBattle.log.at(-1),...targeting,...chronicleView.actions.map(action=>`${action.id}:${action.available}:${action.reason}:${Math.ceil(action.cooldownRemaining||0)}`),...chronicleBattle.actors.map(actor=>`${actor.id}:${actor.hp>0}:${actor.ammo}:${Math.round(actor.heat)}:${actor.ammoModeId}`)].join('|');
  if(force||stamp!==chronicleStamp){chronicleStamp=stamp;const content=$('#chronicle-battle-content');if(content)replaceChronicleMarkup(content,universeModules.renderer.renderChronicleBattle(chronicleView,universeUI,{esc}));}
  for(const actor of chronicleBattle.actors){
    const card=document.querySelector(`[data-chronicle-unit="${CSS.escape(actor.id)}"]`);if(!card)continue;
    for(const [stat,value,max] of [['hp',actor.hp,actor.maxHp],['shield',actor.shield,actor.maxShield],['atb',actor.atb,100]]){
      const bar=card.querySelector(`[data-chronicle-stat="${stat}"]`);
      if(bar){bar.style.width=`${pct(value,max)}%`;bar.parentElement.setAttribute('aria-valuenow',Math.ceil(value));}
    }
    card.querySelector('[data-chronicle-hp-label]').textContent=`${Math.ceil(actor.hp)} / ${actor.maxHp}`;
    const signatures=universeModules.renderer.chronicleCombatStatus(actor),signatureLabel=card.querySelector('[data-chronicle-signature-status]');if(signatureLabel){signatureLabel.textContent=signatures.join(' · ');signatureLabel.hidden=signatures.length===0;}
    const lifetime=card.querySelector('[data-chronicle-support-time]');if(lifetime)lifetime.textContent=`${Math.max(0,Math.ceil(actor.expiresAt-chronicleBattle.elapsed))} s`;
  }
}
function exportChronicle(){
  const encoded=universeModules.engine.encodeChronicle(chronicleSession);if(!encoded)return chronicleFeedback('Cette chronique ne peut pas être exportée.',true);
  const url=URL.createObjectURL(new Blob([encoded],{type:'application/json'})),anchor=document.createElement('a');anchor.href=url;anchor.download=`Relay_Chronicle_${chronicleSession.context.mediaId}_${chronicleSession.context.periodId}.json`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function screen(title,eyebrow,body,foot='',className=''){return `<div class="overlay-backdrop"></div><section class="screen ${className}" role="dialog" aria-label="${esc(title)}"><header class="screen-head"><div><div class="eyebrow">${eyebrow}</div><h2>${title}</h2></div>${['victory','defeat','ending'].includes(ui.screen)?'':'<button class="close" data-do="close" aria-label="Fermer">×</button>'}</header><div class="screen-body">${body}</div>${foot?`<footer class="screen-foot">${foot}</footer>`:''}</section>`;}
function titleScreen(){
  const automatic=readAutomaticSave(localStorage),saved=automatic.ok?automatic.state:null;
  return `<section class="title-screen"><div class="title-art"></div><div class="title-coordinates">ARCHIVES DE L’ALLIANCE<br>2183 · ESPACE CONCILIEN<div class="title-line"></div>SSV NORMANDY SR-1</div><div class="title-content"><div class="title-overline">UNE GALAXIE. VOS DÉCISIONS.</div><h1 class="title-wordmark">MASS EFFECT</h1><h2 class="title-subtitle">Relay Chronicles</h2><p class="title-copy">Traversez les relais. Rassemblez votre commando.<br>Une aventure cinématographique en 2D/3D,<br>au rythme de vos décisions.</p><div class="title-menu">${!automatic.ok&&automatic.code!=='empty'?`<p class="small save-warning" role="status">${esc(automatic.reason)}</p>`:''}${saved?`<button class="primary" data-do="continue">Reprendre <span>→</span></button>`:''}<button class="${saved?'secondary':'primary'}" data-do="new">Nouvelle campagne <span>→</span></button><button class="secondary" data-do="manual-saves">Charger une partie <span>→</span></button><button class="secondary" data-do="chronicles">Chroniques <span>→</span></button><button class="secondary" data-do="armax">Armax · duel 2D <span>→</span></button><button class="secondary" data-do="import">Importer une sauvegarde <span>↗</span></button><button class="secondary" data-do="title-settings">Options <span>＋</span></button><button class="secondary" data-do="production-catalogue">Catalogue de production <span>＋</span></button><button class="secondary" data-do="credits">Crédits et sources <span>＋</span></button></div></div><div class="title-badge"><b>01 / 2183</b><small>LES CHRONIQUES DES RELAIS</small></div><footer class="title-footer"><span>Projet de fan non officiel · campagne condensée</span><span>Version ${VERSION} · PC</span></footer></section>`;
}
function renderScreen(){
  if(ui.screen==='armax'){syncMode();return;}
  let html='';
  if(ui.screen==='title')html=titleScreen();
  else if(ui.screen==='armax-loading')html=screen('Armax Relay Clash','Les Dettes de Nacre','<p role="status">Chargement du mode de combat…</p>');
  else if(ui.screen==='chronicles-loading')html=screen('Chroniques','Archives des relais','<p class="brief-copy" role="status">Chargement des chroniques…</p>');
  else if(ui.screen==='chronicles'&&universeModules){chronicleView=universeView();html=screen('Chroniques','Œuvres et chapitres',universeModules.renderer.renderUniverseScreen(chronicleView,universeUI,{esc}),'<span class="small">Références et essais tactiques indépendants. Votre campagne Mass Effect conserve sa progression.</span><button class="secondary" data-do="chronicle-back">Retour</button>','universe-screen');}
  else if(ui.screen==='archive-loading')html=screen('Archives des relais','Plan de production','<p role="status">Chargement des archives…</p>');
  else if(ui.screen==='production-catalogue'&&archiveModule)html=screen('Catalogue de production','Archives des relais',archiveModule.renderProductionCatalogue(productionUI),'<button class="secondary" data-do="production-back">Retour</button><button class="secondary" data-do="credits">Crédits et sources</button>');
  else if(ui.screen==='new')html=newGameScreen();
  else if(ui.screen==='pause')html=screen('Mission en pause','Normandy · commando',`<div class="button-row"><button class="primary" data-do="close">Reprendre</button><button class="secondary" data-do="save" ${battle?'disabled':''}>Sauvegarder</button><button class="secondary" data-do="manual-saves" ${battle?'disabled':''}>Emplacements de sauvegarde</button><button class="secondary" data-do="export" ${battle?'disabled':''}>Exporter la sauvegarde</button>${state.ending?`${!state.resolveEndgame?.humanRepresentative?`<button class="secondary" data-do="human-nomination" ${battle?'disabled':''}>Recommander le représentant humain</button>`:''}<button class="secondary" data-do="export-campaign" ${battle?'disabled':''}>Exporter le bilan de fin ME1</button>`:''}<button class="secondary" data-do="dossier">Dossier Shepard</button><button class="secondary" data-do="talents" ${battle?'disabled':''}>Talents</button><button class="secondary" data-do="customization" ${battle?'disabled':''}>Personnaliser Shepard</button><button class="secondary" data-do="codex" ${battle?'disabled':''}>Codex</button><button class="secondary" data-do="chronicles" ${battle?'disabled':''}>Chroniques</button><button class="secondary" data-do="armax" ${battle?'disabled':''}>Armax · duel 2D</button><button class="secondary" data-do="settings">Options</button><button class="secondary" data-do="help">Commandes</button><button class="secondary" data-do="production-catalogue">Catalogue de production</button><button class="secondary" data-do="credits">Crédits et sources</button><button class="danger" data-do="quit">Retour au titre</button></div>`,`<span class="small">${battle?'La reprise se fait avant le combat en cours.':'Sauvegarde automatique entre les rencontres.'}</span>`,'pause-screen');
  else if(ui.screen==='galaxy')html=galaxyScreen();
  else if(ui.screen==='asteroid')html=renderAsteroidScreen(state,ui,screen);
  else if(ui.screen==='squad')html=squadScreen();
  else if(ui.screen==='dossier')html=commanderScreen();
  else if(ui.screen==='saves')html=manualSavesScreen();
  else if(ui.screen==='equipment')html=equipmentScreen();
  else if(ui.screen==='talents')html=screen('Talents du commando','Entraînement de campagne',(ui.talentActor==='shepard'?renderPersuasion(state):'')+renderCampaignTalents(state,ui.talentActor),'<button class="secondary" data-do="close">Retour au terrain</button>');
  else if(ui.screen==='customization')html=customizationScreen();
  else if(ui.screen==='journal')html=journalScreen();
  else if(ui.screen==='codex')html=codexScreen();
  else if(ui.screen==='horizon-archive')html=screen('Faune et vaisseaux','Archives de reconnaissance',renderHorizonArchive(state,{kind:ui.horizonKind,selectedId:ui.horizonRecord},import.meta.env.BASE_URL),'<button class="secondary" data-do="codex">Retour au Codex</button>');
  else if(ui.screen==='settings')html=settingsScreen();
  else if(ui.screen==='dialogue')html=dialogueScreen();
  else if(ui.screen==='dialogue-break')html=screen('Conversation suspendue','Journal de mission',renderDialogueBreak(state,esc));
  else if(ui.screen==='vehicle-exercise-result')html=vehicleExerciseResultScreen();
  else if(ui.screen==='victory')html=victoryScreen();
  else if(ui.screen==='defeat')html=screen('Le commando est hors combat','Intervention interrompue',`<p class="brief-copy">Reprenez la rencontre depuis votre état précédent ou revenez à la dernière sauvegarde.</p>${renderEncounterDebrief(battle)}`,`<button class="secondary" data-do="load">Dernière sauvegarde</button><button class="primary" data-do="retry">Reprendre le combat</button>`,'pause-screen');
  else if(ui.screen==='ending')html=endingScreen();
  else if(ui.screen==='map')html=localMapScreen();
  else if(ui.screen==='help')html=screen('Commandes','Manuel du commando',`<div class="journal-layout"><div><div class="section-label">Exploration</div><p class="brief-copy">ZQSD / WASD / flèches : déplacement<br>Maj : courir<br>E : interaction proche<br>Clic sur le sol : se déplacer<br>Clic sur un repère : rejoindre et interagir</p></div><div><div class="section-label">Menus et combat</div><p class="brief-copy">Échap : pause / fermer<br>J : journal · C : commando · I : équipement<br>M : carte · G : galaxie au Normandy<br>1, 2, 3 : choisir un équipier<br>Espace : tir contrôlé avec un équipier prêt</p><p class="small">${esc(controls?.help ?? GAMEPAD_HELP.text)}<br>${esc(GAMEPAD_HELP.keyboard)}<br>${esc(GAMEPAD_HELP.limitation)}</p></div></div>`);
  else if(ui.screen==='credits'&&archiveModule)html=screen('Crédits et sources','Relay Chronicles',archiveModule.renderProductionCredits(productionUI.workId),'<button class="secondary" data-do="production-back">Retour</button><button class="secondary" data-do="production-catalogue">Catalogue de production</button>');
  if(ui.screen==='chronicles')replaceChronicleMarkup($('#overlay'),html);
  else $('#overlay').innerHTML=html;
  syncMode();
  if(ui.screen==='dialogue-break')$('[data-do="dialogue-resume"]')?.focus({preventScroll:true});
  if(ui.screen==='dossier')paintCustomizationPreview($('#overlay'),state,{customCompare:true});
  if(ui.screen==='customization')paintCustomizationPreview($('#overlay'),customizationBase(),ui);
}
function commanderField(id,label,choices,value){
  const selected=choices[value];
  return `<label class="field commander-field" for="${id}"><span>${label}</span><select id="${id}" aria-describedby="${id}-description">${Object.entries(choices).map(([key,entry])=>`<option value="${key}" ${key===value?'selected':''}>${esc(entry.name)}</option>`).join('')}</select></label><p class="field-description" id="${id}-description">${esc(selected.description)}</p>`;
}
function newGameScreen(){
  return screen('Dossier Shepard','Nouvelle campagne',`
    <div class="form-layout commander-form">
      <div>
        <p class="brief-copy">L’Alliance vous confie une mission de récupération sur Eden Prime. Votre histoire commence à bord du Normandy.</p>
        <div class="divider"></div>
        <label class="field"><span>Nom de Shepard</span><input id="commander-name" maxlength="24" value="${esc(ui.form.name)}" autocomplete="off"></label>
        ${commanderField('new-appearance','Apparence',COMMANDER_APPEARANCES,ui.form.appearance)}
        ${commanderField('new-origin','Origine',ORIGINS,ui.form.origin)}
        ${commanderField('new-profile','Profil psychologique',PSYCHOLOGICAL_PROFILES,ui.form.psychologicalProfile)}
      </div>
      <div>
        <div class="commander-preview-row"><div id="commander-preview" class="crew-art commander-preview" role="img" aria-label="${esc(COMMANDER_APPEARANCES[ui.form.appearance].name)}" style="${ui.form.customization||ui.form.appearance==='female'?'background-image:none':portraitStyle('shepard',ui.form.appearance)}">${ui.form.customization?customizationFaceSVG({appearance:ui.form.appearance,customization:ui.form.customization},'creation-face'):commanderArt(ui.form.appearance)}</div><div><div class="section-label">Archives de l’Alliance</div><p class="small">Votre origine et votre profil font partie du dossier personnel conservé avec la campagne.</p><button class="secondary" data-do="customization-create" style="margin-top:12px;font-size:9px;padding:10px 12px">Personnaliser l’apparence</button></div></div>
        <div class="section-label">Spécialisation</div>
        <div class="class-grid">${Object.entries(CLASSES).map(([id,c])=>`<button class="class-card ${ui.form.classId===id?'selected':''}" data-do="class" data-id="${id}"><strong>${c.name}</strong><small>${c.tagline}</small></button>`).join('')}</div>
        <div class="divider"></div>
        <label class="field"><span>Difficulté</span><select id="new-difficulty"><option value="story" ${ui.form.difficulty==='story'?'selected':''}>Histoire — profiter de l’aventure</option><option value="normal" ${ui.form.difficulty==='normal'?'selected':''}>Vétéran — équilibre tactique</option><option value="hard" ${ui.form.difficulty==='hard'?'selected':''}>Difficile — pression renforcée</option></select></label>
        <label class="field"><span>Rythme des combats</span><select id="new-mode"><option value="wait" ${ui.form.mode==='wait'?'selected':''}>Attente — pause à chaque décision</option><option value="active" ${ui.form.mode==='active'?'selected':''}>Actif — le temps continue</option></select></label>
      </div>
    </div>`, `<span class="small">${loadFrom(localStorage)?'Commencer remplacera la sauvegarde automatique.':'Déplacements : ZQSD / WASD / flèches · interaction : E'}</span><button class="primary" data-do="begin">Commencer l’aventure →</button>`, 'commander-creation');
}
function commanderScreen(){
  const portrait=personalPortrait(state,'record-face');
  const appearance=COMMANDER_APPEARANCES[state.appearance],origin=ORIGINS[state.origin],profile=PSYCHOLOGICAL_PROFILES[state.psychologicalProfile];
  return screen('Dossier Shepard','Archives personnelles · Alliance',`
    <div class="commander-dossier">
      <div><div class="crew-art commander-portrait" role="img" aria-label="Portrait de ${esc(state.name)}" style="${portrait||state.appearance==='female'?'background-image:none':portraitStyle('shepard')}">${portrait||commanderArt(state.appearance)}</div><span class="pill teal">${esc(appearance.name)}</span></div>
      <div><div class="eyebrow">${commanderRank()}</div><h3 class="commander-name">${esc(state.name)}</h3><p class="brief-copy">${esc(CLASSES[state.classId].name)} · Niveau ${Math.floor(state.xp/300)+1}</p>
        <dl class="commander-record"><div><dt>Origine</dt><dd><strong>${esc(origin.name)}</strong><p>${esc(origin.description)}</p></dd></div><div><dt>Profil psychologique</dt><dd><strong>${esc(profile.name)}</strong><p>${esc(profile.description)}</p></dd></div></dl>
      </div>
    </div>${renderPersonalPanel(state,!!battle)}`, `<button class="secondary" data-do="customization" ${battle?'disabled':''}>Personnaliser Shepard</button><button class="secondary" data-do="dossier-back">${ui.previous==='squad'?'Retour au commando':'Retour à la pause'}</button>`);
}
const manualDate = value => new Intl.DateTimeFormat('fr-FR',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Europe/Paris',timeZoneName:'short'}).format(new Date(value));
const manualDefaultName = () => `${WORLD_ZONES[state.zone].label} · ${manualDate(new Date())}`;
const canWriteManualSave = () => running&&!!state&&!battle&&!ui.busy;
function manualFeedbackHTML(){return ui.manualFeedback?`<p id="manual-save-feedback" class="save-feedback ${ui.manualFeedback.error?'error':''}" role="${ui.manualFeedback.error?'alert':'status'}">${esc(ui.manualFeedback.text)}</p>`:'';}
function manualMetadataHTML(metadata){
  return `<h3 class="save-slot-name">${esc(metadata.name)}</h3><p><time datetime="${esc(metadata.savedAt)}">${esc(manualDate(metadata.savedAt))}</time></p><dl class="save-slot-details"><div><dt>Lieu</dt><dd class="save-slot-zone">${esc(WORLD_ZONES[metadata.zone].label)}</dd></div><div><dt>Commandement</dt><dd class="save-slot-commander">${esc(metadata.commanderName)} · ${esc(COMMANDER_APPEARANCES[metadata.appearance].name)}</dd></div><div><dt>Spécialisation</dt><dd class="save-slot-class">${esc(CLASSES[metadata.classId].name)}</dd></div></dl>`;
}
function manualSavesScreen(){
  if(ui.manualConfirmation)return manualConfirmationScreen();
  const result=listManualSaves(localStorage),canSave=canWriteManualSave();
  return screen('Sauvegardes manuelles','Six emplacements · sur cet appareil',`
    <p class="brief-copy">${running?'Enregistrez votre progression dans un emplacement nommé ou chargez un parcours conservé.':'Choisissez une partie conservée pour reprendre votre parcours.'} Les emplacements restent indépendants de la sauvegarde automatique.</p>
    ${manualFeedbackHTML()}${!result.ok?`<p class="save-feedback error" role="alert">${esc(result.reason)}</p>`:''}
    ${battle?'<p class="save-feedback error" role="alert">Le chargement et l’enregistrement sont indisponibles pendant un combat.</p>':''}
    <div class="save-slots">${result.slots.map(slot=>{
      const occupied=slot.status==='saved'||slot.status==='corrupt',unavailable=slot.status==='unavailable';
      const name=ui.manualNames[slot.id]??slot.metadata?.name??'';
      return `<article class="save-slot ${slot.status}" data-save-slot="${slot.id}" data-status="${slot.status}" aria-label="Emplacement ${slot.id}">
        <div class="save-slot-header"><span class="eyebrow">Emplacement ${slot.id}</span><span class="pill ${slot.status==='saved'?'teal':''}">${slot.status==='saved'?'Enregistré':slot.status==='empty'?'Libre':slot.status==='corrupt'?'Illisible':'Indisponible'}</span></div>
        <div class="save-slot-preview">${slot.metadata?manualMetadataHTML(slot.metadata):`<h3 class="save-slot-name">${slot.status==='empty'?'Emplacement libre':slot.status==='corrupt'?'Sauvegarde illisible':'Stockage inaccessible'}</h3><p class="small">${slot.status==='empty'?'Aucune partie enregistrée ici.':slot.status==='corrupt'?'Les données ne permettent pas de reconstituer une partie valide. Vous pouvez conserver cet emplacement, le remplacer ou le supprimer.':'Les données de cet emplacement ne peuvent pas être consultées actuellement.'}</p>`}</div>
        ${canSave?`<label class="field save-name-field" for="manual-save-name-${slot.id}"><span>Nom de la sauvegarde</span><input id="manual-save-name-${slot.id}" data-manual-name="${slot.id}" maxlength="60" value="${esc(name)}" placeholder="${esc(manualDefaultName())}" ${unavailable?'disabled':''}></label>`:''}
        <div class="button-row save-slot-actions">${running?`<button class="secondary" data-do="manual-save" data-id="${slot.id}" ${!canSave||unavailable?'disabled':''}>${occupied?'Remplacer':'Enregistrer'}</button>`:''}<button class="${running?'secondary':'primary'}" data-do="manual-load" data-id="${slot.id}" ${slot.status!=='saved'||battle||ui.busy?'disabled':''}>Charger</button>${occupied?`<button class="danger" data-do="manual-delete" data-id="${slot.id}" ${battle||ui.busy?'disabled':''}>Supprimer</button>`:''}</div>
      </article>`;
    }).join('')}</div>`, `<span class="small">${running?'Sauvegarde automatique : bouton Sauvegarder dans la pause.':'Le bouton Reprendre du titre utilise la sauvegarde automatique.'}</span><button class="secondary" data-do="manual-back">${ui.manualReturn==='title'?'Retour au titre':'Retour à la pause'}</button>`, 'manual-saves-screen');
}
function manualConfirmationScreen(){
  const pending=ui.manualConfirmation,remove=pending.action==='delete';
  return screen(remove?'Supprimer cet emplacement ?':'Remplacer cette sauvegarde ?',`Emplacement ${pending.id}`,`
    <div class="save-confirmation" data-manual-confirm="${pending.action}">
      ${manualFeedbackHTML()}
      <p class="brief-copy">${remove?'La partie conservée dans cet emplacement sera supprimée.':'La partie conservée dans cet emplacement sera remplacée par votre progression actuelle.'}</p>
      <div class="save-confirm-preview">${pending.slot.metadata?manualMetadataHTML(pending.slot.metadata):'<h3 class="save-slot-name">Sauvegarde illisible</h3><p class="small">Cet emplacement contient des données qui ne peuvent pas être chargées.</p>'}</div>
      ${remove?'':`<div class="save-replacement"><div class="section-label">Progression à enregistrer</div><h3>${esc(pending.name)}</h3><p>${esc(state.name)} · ${esc(CLASSES[state.classId].name)} · ${esc(WORLD_ZONES[state.zone].label)}</p></div>`}
    </div>`, `<button class="secondary" data-do="manual-cancel">Annuler</button><button class="danger" data-do="manual-confirm" ${battle||ui.busy?'disabled':''}>${remove?'Supprimer définitivement':'Confirmer le remplacement'}</button>`, 'save-confirmation-screen');
}
function showManualResult(result,message){
  ui.manualFeedback={error:!result.ok,text:result.ok?message:result.reason};renderScreen();
}
function currentManualSlot(id){return listManualSaves(localStorage).slots.find(slot=>slot.id===id);}
function requestManualSave(id){
  if(!canWriteManualSave())return;
  const slot=currentManualSlot(id);if(!slot)return;
  const name=(ui.manualNames[id]??slot.metadata?.name??'').trim()||manualDefaultName();
  ui.manualNames[id]=name;ui.manualFeedback=null;
  if(slot.status==='saved'||slot.status==='corrupt'){ui.manualConfirmation={action:'overwrite',id,name,slot};renderScreen();return;}
  writeCurrentManualSave(id,name,false);
}
function writeCurrentManualSave(id,name,overwrite){
  if(!canWriteManualSave())return;
  state.position=world.getPosition();
  const result=writeManualSave(localStorage,id,state,{name,overwrite});
  if(result.ok)ui.manualConfirmation=null;
  showManualResult(result,'Partie enregistrée dans cet emplacement.');
}
function requestManualDelete(id){
  if(battle||ui.busy)return;
  const slot=currentManualSlot(id);if(!slot||!['saved','corrupt'].includes(slot.status))return;
  ui.manualFeedback=null;ui.manualConfirmation={action:'delete',id,slot};renderScreen();
}
function confirmManualAction(){
  const pending=ui.manualConfirmation;if(!pending||battle||ui.busy)return;
  const current=currentManualSlot(pending.id);
  if(!current||current.status==='unavailable'){showManualResult({ok:false,reason:'Cet emplacement ne peut pas être consulté. Réessayez lorsque le stockage est disponible.'});return;}
  if(JSON.stringify(current)!==JSON.stringify(pending.slot)){
    if(current.status==='empty'){ui.manualConfirmation=null;showManualResult({ok:false,reason:'Cet emplacement a changé. Vérifiez les emplacements avant de réessayer.'});return;}
    pending.slot=current;showManualResult({ok:false,reason:'Cet emplacement a changé. Consultez son nouvel aperçu avant de confirmer.'});return;
  }
  if(pending.action==='overwrite')writeCurrentManualSave(pending.id,pending.name,true);
  else {const result=deleteManualSave(localStorage,pending.id);if(result.ok){ui.manualConfirmation=null;delete ui.manualNames[pending.id];}showManualResult(result,'Emplacement supprimé.');}
}
function loadManualSave(id){
  if(battle||ui.busy)return;
  const result=readManualSave(localStorage,id);
  if(!result.ok){showManualResult(result);return;}
  ui.manualConfirmation=null;ui.manualFeedback=null;continueGame(result.state);toast('Partie chargée depuis l’emplacement '+id+'.');
}
function galaxyScreen(){
  return screen('Carte de la galaxie','Normandy SR-1 · navigation',renderAsteroidAccess(state)+renderGalaxyMap(state,ui.planet,esc),`<span class="small">${state.completed.length} étapes accomplies · ${state.credits} crédits</span><span class="small">Consultez une destination pour lire ses prérequis.</span>`);
}

function crewUnavailableReason(id){
  if(state.lost.includes(id))return 'Décédé au cours de la campagne.';
  if(!state.recruited.includes(id))return 'Pas encore recruté.';
  if(id==='jenkins'||id==='shepard')return 'Hors sélection.';
  if(!availableCrew(state).includes(id))return 'Affecté ailleurs.';
  return '';
}
function squadScreen(){
  const landing=!state.flags.jenkinsLost&&state.party.includes('jenkins');
  const editable=state.zone==='normandy'&&!battle;
  const cards=Object.values(CREW).filter(c=>!['shepard','jenkins'].includes(c.id)).map(c=>{
    const reason=crewUnavailableReason(c.id),selected=ui.selectedCrew.includes(c.id)&&!reason;
    return `<button class="crew-card${selected?' selected':''}${reason?' unavailable':''}" data-do="crew-select" data-id="${c.id}" aria-pressed="${selected}" ${editable?'':'disabled'}>
      ${selected?'<span class="check">SÉLECTIONNÉ</span>':''}
      <div class="crew-art" style="${portraitStyle(c.id)}"></div>
      <div class="card-info"><strong>${esc(c.name)}</strong><small>${esc(reason||c.role)}</small><small>${esc(c.description)}</small></div>
    </button>`;
  }).join('');
  const canConfirm=editable&&ui.selectedCrew.length===2&&ui.selectedCrew.every(id=>!crewUnavailableReason(id));
  return screen('Votre commando','Deux équipiers · une mission',
    `<p class="brief-copy">${landing?'Kaidan et Jenkins vous accompagnent pour le débarquement.':editable?'Choisissez deux compagnons pour votre prochaine sortie.':'Votre groupe est engagé sur le terrain. La composition se prépare au Normandy.'}</p>${renderJenkinsService(state,portraitStyle)}${renderWrexMission(state)}${renderTaliService(state,portraitStyle)}${renderShipDispatch(state)}${renderBondShortcuts(state,{editable})}<div class="crew-grid">${cards}</div>${editable?renderShipExchanges(state,esc):''}${renderCompanionRelations(state,{editable,portraitStyle})}`,
    `<div class="squad-footer"><span class="small">${landing?'Kaidan et Jenkins · Groupe de débarquement':ui.selectedCrew.filter(id=>!crewUnavailableReason(id)).length+'/2 équipiers sélectionnés'}</span><button class="secondary" data-do="dossier">Dossier Shepard</button><button class="secondary" data-do="talents" ${battle?'disabled':''}>Talents</button></div><button class="primary" data-do="crew-confirm" ${canConfirm?'':'disabled'}>Confirmer le commando</button>`);
}
function equipmentScreen(){
  const id=ui.equipmentActor;
  if(id!=='shepard'&&(!state.recruited.includes(id)||state.lost.includes(id)&&!Object.values(equipmentFor(state,id)||{}).some(Boolean)))ui.equipmentActor='shepard';
  return screen('Équipement du commando',`${state.credits} crédits · ${state.medigel} médi-gels`,renderLoadoutScreen(state,ui,{esc,portraitStyle,personalPortrait,baseActorFor,actorFor,upgradePrice}),`<div class="custom-entry"><div><strong>Atelier de Shepard</strong><p>Personnage, revêtement d’armure et configuration des armes.</p></div><button class="secondary" data-do="customization">Personnaliser Shepard</button></div>`);
}
function campaignJournal(){
  return unlockedZones(state).filter(id=>CHAPTERS[id]).map(id=>{
    const chapter=CHAPTERS[id],completed=state.completed.includes(id);
    const visited=state.zone===id||state.story.visitedZones.includes(id);
    const status=completed?'completed':visited?'active':'available';
    const label=completed?'Terminée':visited?'En cours':'Disponible';
    return `<section class="journal-entry" data-mission-id="${id}" data-campaign-status="${status}">
      <div class="assignment-heading"><h3>${esc(chapter.name)}</h3><span class="pill${completed?' teal':''}">${label}</span></div>
      ${completed?'':`<p>${esc(chapter.objective)}</p>`}
      ${renderMissionProgress(state,id)}
      ${state.choices[id]?`<span class="pill">${esc(choiceLabel(id,state.choices[id]))}</span>`:''}
    </section>`;
  }).join('');
}
function journalScreen(){
  const tabs=[['missions','Missions'],['assignments','Assignations'],['reports','Rapports'],['progress','Progression']];
  let body='';
  if(ui.journalTab==='assignments')body=assignmentJournal()+renderOperationsJournal(state,ui,{esc});
  else if(ui.journalTab==='progress')body=renderJournalProgress(state);
  else if(ui.journalTab==='reports')body=`${renderDecisionReport(state)}${renderPersuasionReport(state)}${renderAsteroidReport(state)}${renderWrexReport(state)}${renderTaliReport(state)}<div class="journal-reports">${state.logs.slice(0,12).map(log=>`<article class="journal-entry"><h3>${esc(log.title)}</h3><p>${esc(missionLogText(log.text))}</p></article>`).join('')}${renderNarrativeSummary(state)}</div>`;
  else body=`${renderCampaignMilestones(state,{esc})}${renderResolveJournal()}${renderAdvanceFerosJournal(state,{esc})}<div class="journal-missions"><div class="section-label">Campagne</div>${campaignJournal()}</div>`;
  return screen('Journal de mission','Missions · assignations · rapports · progression',`<nav class="tabs" aria-label="Sections du journal">${tabs.map(([id,label])=>`<button class="tab ${ui.journalTab===id?'active':''}" data-do="journal-tab" data-id="${id}" aria-pressed="${ui.journalTab===id}">${label}</button>`).join('')}</nav><div class="journal-section" data-journal-section="${ui.journalTab}">${body}</div>`,`<span class="small">Conciliation ${state.paragon} · Pragmatisme ${state.renegade}</span><span class="small">Niveau ${Math.floor(state.xp/300)+1} · ${state.xp} EXP</span>`);
}
function assignmentJournal(){
  const assignments=[...getAssignments(state),...listResolveOrigins(state)];
  if(!assignments.length)return '<p class="brief-copy">Aucune assignation de contact enregistrée. Vos rencontres peuvent ouvrir de nouvelles pistes.</p>';
  return [['active','En cours'],['completed','Terminées'],['unavailable','Indisponibles']].map(([status,label])=>{
    const entries=assignments.filter(assignment=>assignment.status===status);
    if(!entries.length)return '';
    return `<section class="assignment-group"><h3 class="section-label">${label}</h3>${entries.map(assignment=>`<article class="journal-entry assignment-entry" data-assignment-id="${esc(assignment.id)}" data-assignment-status="${assignment.status}"><div class="assignment-heading"><h3>${esc(assignment.title)}</h3><span class="pill ${status==='completed'?'teal':''}">${status==='completed'?'Terminée':status==='unavailable'?'Indisponible':'En cours'}</span></div><p class="assignment-objective">${esc(assignment.objective)}</p>${assignment.summary&&assignment.summary!==assignment.outcome?`<p class="assignment-summary">${esc(assignment.summary)}</p>`:''}${assignment.outcome?`<p class="assignment-outcome">${esc(assignment.outcome)}</p>`:''}</article>`).join('')}</section>`;
  }).join('');
}
function codexContents(){
  const entries=getCodexEntries(state,ui.codexQuery);
  if(!entries.some(entry=>entry.id===ui.codex))ui.codex=entries[0]?.id||null;
  const entry=entries.find(item=>item.id===ui.codex);
  if(!entry)return `<p class="codex-empty" role="status">${ui.codexQuery?'Aucun dossier ne correspond à cette recherche.':'Aucune archive disponible.'}</p>`;
  return `<div class="codex-layout"><nav class="codex-list" aria-label="Dossiers du codex">${entries.map(item=>`<button class="codex-item ${item.id===ui.codex?'active':''}" data-do="codex-entry" data-id="${esc(item.id)}" aria-pressed="${item.id===ui.codex}">${esc(item.name)}</button>`).join('')}</nav><article class="codex-article"><span class="eyebrow">${esc(entry.category)}</span><h3>${esc(entry.name)}</h3><p>${esc(entry.text)}</p></article></div>`;
}
function codexScreen(){
  return screen('Codex','Archives de l’Alliance',`<label class="field codex-search" for="codex-search"><span>Rechercher dans le codex</span><input type="search" id="codex-search" value="${esc(ui.codexQuery)}" placeholder="Nom, catégorie ou sujet" autocomplete="off"></label><div id="codex-results">${codexContents()}</div>`,`<button class="secondary" data-do="horizon-archive">Faune et vaisseaux</button>`);
}
function settingsScreen(){const s=activeSettings();return screen('Options','Affichage · audio · rythme',`<div class="setting-row"><label for="sound-setting">Ambiances et effets<small>Synthèse sonore originale</small></label><input id="sound-setting" type="checkbox" ${s.sound?'checked':''}></div><div class="setting-row"><label for="volume-setting">Volume général</label><input id="volume-setting" type="range" min="0" max="1" step=".05" value="${s.volume}"></div><div class="setting-row"><label for="motion-setting">Réduire animations et flashs</label><input id="motion-setting" type="checkbox" ${s.reducedMotion?'checked':''}></div><div class="setting-row"><label for="text-setting">Texte agrandi</label><input id="text-setting" type="checkbox" ${s.largeText?'checked':''}></div>${running?`<div class="setting-row"><label for="mode-setting">Jauges ATB<small>Le mode Attente suspend le temps lorsqu’un allié est prêt.</small></label><select id="mode-setting"><option value="wait" ${state.mode==='wait'?'selected':''}>Attente</option><option value="active" ${state.mode==='active'?'selected':''}>Actif</option></select></div><div class="setting-row"><label for="difficulty-setting">Difficulté<small>Appliquée aux prochains combats.</small></label><select id="difficulty-setting"><option value="story" ${state.difficulty==='story'?'selected':''}>Histoire</option><option value="normal" ${state.difficulty==='normal'?'selected':''}>Vétéran</option><option value="hard" ${state.difficulty==='hard'?'selected':''}>Difficile</option></select></div>`:''}${displayAccessibility.renderSettings()}<div class="setting-row"><label>Plein écran<small>F11 dans l’application PC</small></label><button class="secondary" data-do="fullscreen">Basculer</button></div>`);}
function dialogueScreen(){
  const d=ui.dialogue;if(!d)return '';const frontierArt=d.portrait==='shepard'?personalPortrait(state,'dialogue-face')||commanderArt(state.appearance):frontierPortrait(d.portrait);
  return renderDepartureScene(d)+`<div class="dialogue" role="dialog" aria-label="Dialogue" ${d.accessibilityPreview?'data-readability-preview="true"':''} ${d.missionId?`data-mission-id="${esc(d.missionId)}"`: ''} ${d.operationId?`data-operation-id="${esc(d.operationId)}" data-step-id="${esc(d.stepId)}"`: ''} ${d.assignmentContact?`data-assignment-contact="${esc(d.assignmentContact)}"`:''} ${d.assignmentId?`data-assignment-id="${esc(d.assignmentId)}"`:''} ${d.conversationId?`data-conversation-id="${esc(d.conversationId)}"`:''} ${d.topicId?`data-current-topic="${esc(d.topicId)}"`:''} ${d.replyId?`data-selected-reply="${esc(d.replyId)}"`:''}><div class="dialogue-portrait ${frontierArt?'frontier-portrait':d.portrait?'':'generic'}" style="${d.portrait&&!frontierArt?portraitStyle(d.portrait):''}">${frontierArt||(d.portrait?'':'◇')}</div><div class="dialogue-body"><div class="speaker">${esc(d.speaker)}</div><p class="dialogue-text">${esc(d.text)}</p>${d.rememberedReply?`<p class="dialogue-note">Votre réponse : ${esc(d.rememberedReply)}</p>`:''}<div class="dialogue-choices">${d.choices.map((choice,index)=>`<button class="choice ${choice.tone||''}" data-do="dialogue-choice" data-index="${index}" ${choice.disabled?'disabled':''} ${choice.missionChoice?`data-mission-choice="${esc(choice.missionChoice)}"`:''} ${choice.operationChoice?`data-operation-choice="${esc(choice.operationChoice)}"`:''} ${choice.operationContact?`data-horizon-operation="${esc(choice.operationContact)}"`:''} ${choice.topicId?`data-topic-id="${esc(choice.topicId)}"`:''} ${choice.replyId?`data-reply-id="${esc(choice.replyId)}"`:''} ${choice.conversationBack?'data-conversation-back':''} ${choice.conversationEnd?'data-conversation-end':''} ${choice.assignmentChoice?`data-assignment-choice="${esc(choice.assignmentChoice)}"`:''} ${choice.assignmentEnd?'data-assignment-end':''} ${choice.assignmentBack?'data-assignment-back':''}>${esc(choice.label)}${choice.hint||choice.reason||choice.consequence?`<small>${esc(choice.reason||choice.hint||choice.consequence)}</small>`:''}</button>`).join('')}</div>${state?.dialogueResume?`<div class="dialogue-checkpoint">
      <span role="status" class="${d.saveFailed?'unsaved':''}">${d.saveFailed?'Sauvegarde impossible. Exportez depuis la pause.':d.restored?'Échange repris':'Reprise automatique activée'}</span>
      <button class="secondary" data-do="dialogue-suspend">Suspendre l’échange</button>
    </div>`:''}</div></div>`;
}
function localMapScreen(){return screen(WORLD_ZONES[state.zone].label,state.zone==='normandy'?'Carte locale · intérieur condensé':'Carte locale',renderLocalMap({bounds:world.getBounds(),position:world.getPosition(),pois:world.getInteractivePOIs(),objective:currentObjective(),tracked:ui.tracked,filter:ui.mapFilter,esc,layout:getLevelLayout(state.zone),collisions:world.getMapCollisions()}));}
function victoryScreen(){
  const result=summarizeBattle(battle), operation=!!battlePOI?.operationId;
  return screen('Secteur sécurisé',CHAPTERS[state.zone]?.name||'Rapport de combat',`<p class="brief-copy">${esc(battlePOI.label)}. ${operation?'Cette étape est sécurisée. Les récompenses de l’assignation seront accordées lors de son compte rendu.':'Le commando peut poursuivre sa progression.'}</p><div class="ending-grid">${operation?'':`<div class="ending-stat"><strong>+65</strong><span>EXPÉRIENCE</span></div><div class="ending-stat"><strong>+85</strong><span>CRÉDITS</span></div>`}<div class="ending-stat"><strong>${result.defeatedEnemies}</strong><span>ADVERSAIRES NEUTRALISÉS</span></div><div class="ending-stat"><strong>${result.actionCount}</strong><span>ACTIONS EXÉCUTÉES</span></div></div>${renderEncounterDebrief(battle)}`,`<span class="small">Le secteur restera sécurisé.</span><button class="primary" data-do="claim-victory">Poursuivre →</button>`,'pause-screen');
}
function choiceLabel(zone,value){const labels={'save':'Colonie protégée','force':'Colonie sacrifiée','release':'Reine rachni libérée','destroy':'Reine rachni détruite','save-kaidan':'Kaidan sauvé','save-ashley':'Ashley sauvée','save-council':'Conseil secouru','focus-sovereign':'Flotte concentrée sur Sovereign'};return labels[value]||value;}
function endingScreen(){const epilogue=getPoliticalEpilogue(state);return screen('Le prochain cycle vous appartient','Fin de cette chronique',`<span class="eyebrow">${commanderRank()} ${esc(state.name)}</span><h3 style="font-size:35px;font-weight:350;margin:15px 0 22px">La menace a un nom.</h3><p class="brief-copy">Saren est arrêté. La Citadelle survit à l’assaut. Votre commando a porté la vérité au-delà des relais, et les décisions prises pendant l’enquête ont marqué la galaxie.</p><div class="ending-grid"><div class="ending-stat"><strong>${state.completed.length}</strong><span>ÉTAPES ACCOMPLIES</span></div><div class="ending-stat"><strong>${state.cleared.length}</strong><span>RENCONTRES REMPORTÉES</span></div></div>${renderDecisionReport(state)}${renderPersuasionReport(state)}${renderAsteroidReport(state)}${renderWrexReport(state)}${renderTaliReport(state)}${renderNarrativeSummary(state)}${epilogue?`<section data-resolve-epilogue><h3>Après la bataille</h3><p>${esc(epilogue.councilText)}</p><p>${esc(epilogue.representativeText)}</p></section>`:''}<p class="small" style="margin-top:20px">Votre sauvegarde conserve les choix de cette campagne condensée. Le registre de production documente les scènes et contenus restant à développer pour une adaptation intégrale.</p>`,`${!state.resolveEndgame?.humanRepresentative?'<button class="primary" data-do="human-nomination">Recommander le représentant humain</button>':''}<button class="secondary" data-do="export-campaign">Exporter le bilan de fin</button><button class="secondary" data-do="export">Exporter la sauvegarde de reprise</button><button class="primary" data-do="return-normandy">Retrouver le Normandy →</button>`);}

function speak(speaker,text,choices=[{label:'Poursuivre',run:closeScreen}],portrait=null,context={}){
  portrait ||= /Anderson/.test(speaker)?'anderson':/Joker/.test(speaker)?'joker':/Chakwas/.test(speaker)?'chakwas':null;
  // Keep the visible requirements on blocked replies and let the player fulfill them.
  if(!choices.some(choice=>!choice.disabled)){
    choices=[...choices,{label:'Revenir sur le terrain.',conversationEnd:true,blockedExit:true,run:closeScreen}];
  }
  ui.dialogue={speaker,text,choices,portrait,...context};
  openScreen('dialogue');
  audio.play('dialogue');
}
function interactOperation(poi){
  const interaction=getOperationInteraction(state,poi.operationId,poi.stepId);
  if(!interaction?.ok)return toast(interaction?.reason||'Cette étape est indisponible.',true);
  const choices=interaction.choices.map(choice=>({...choice,operationChoice:choice.id,run:()=>{
    if(choice.disabled)return;
    const result=advanceOperation(state,poi.operationId,poi.stepId,choice.id);
    if(!result.ok)return toast(result.reason||'Cette action est indisponible.',true);
    closeScreen();
    if(result.cancelled)return;
    state.trackedOperation=result.completed?null:poi.operationId;ui.tracked=null;
    refreshOperations();autosave();
    if(result.battle)startEncounter({...poi,type:'operation'});
    else toast(result.message|| (result.completed?'Assignation terminée.':'Objectif mis à jour.'));
  }}));
  speak(interaction.speaker,interaction.text,choices,interaction.portrait||null,{operationId:poi.operationId,stepId:poi.stepId});
}
function showAssignmentConversation(contactId){
  const contact=getAssignmentContacts(state).find(item=>item.id===contactId),conversation=getAssignmentConversation(state,contactId);
  if(!contact||!conversation)return toast('Cette personne n’est pas disponible pour le moment.');
  const context={assignmentContact:contactId,assignmentId:contact.assignmentId};
  const portrait=conversation.portrait||null;
  const choices=conversation.choices.map(choice=>({label:choice.label,assignmentChoice:choice.id,assignmentEnd:choice.id==='leave',run:()=>showAssignmentReply(contactId,choice.id,{...context,speaker:conversation.speaker,portrait})}));
  if(!conversation.choices.some(choice=>choice.id==='leave'))choices.push({label:'Reprendre la mission.',assignmentEnd:true,run:()=>closeScreen()});
  speak(conversation.speaker,conversation.text,choices,portrait,context);
}
function showAssignmentReply(contactId,choiceId,context){
  const result=chooseAssignmentReply(state,contactId,choiceId);
  if(!result.ok)return toast(result.reason||'Cette réponse n’est pas disponible pour le moment.',true);
  syncStoryContext();refreshOperations();autosave();
  if(choiceId==='leave'){closeScreen();return;}
  const choices=[{label:'Continuer.',assignmentEnd:true,run:()=>closeScreen()}];
  if(getAssignmentConversation(state,contactId))choices.push({label:'Reparler.',assignmentBack:true,run:()=>showAssignmentConversation(contactId)});
  speak(context.speaker,result.response||'Votre échange est terminé.',choices,context.portrait,{assignmentContact:contactId,assignmentId:context.assignmentId});
}
function showConversation(id){
  const resolveId={harkin:'harkin','barla-von':'barla-von',michel:'michel',nihlus:'nihlus',joker:'joker'}[id];
  const conversation=getConversation(state,id);
  if(!conversation)return toast('Cette personne n’est pas disponible pour le moment.');
  const choices=conversation.topics.map(topic=>({label:topic.label,topicId:topic.id,run:()=>showConversationTopic(id,topic.id)}));
  if(resolveId&&getResolveCitadelInteraction(state,resolveId).ok)choices.push({label:'Enquête sur Saren · nouveau rapport',replyId:'resolve-report',run:()=>showResolveCitadel(resolveId)});
  const npc=getHorizonNPC(id),contact=world.getConversationPOIs().find(poi=>poi.conversationId===id);
  const operationPOI=nearbyConversationOperation(npc,contact,world.getInteractivePOIs());
  if(operationPOI&&getOperationInteraction(state,operationPOI.operationId,operationPOI.stepId)?.ok){
    const operation=listOperations(state).find(entry=>entry.id===operationPOI.operationId);
    choices.push({label:`Votre demande : ${operation?.name||'la mission'}`,operationContact:operationPOI.operationId,run:()=>interactOperation(operationPOI)});
  }
  choices.push({label:'Reprendre la mission.',conversationEnd:true,run:()=>closeScreen()});
  speak(conversation.speaker,'De quoi souhaitez-vous parler ?',choices,conversation.portrait,{conversationId:id});
}
function returnToCrew(id){
  return {label:'Retour au commando.',replyId:'crew-directory',run:()=>{
    ui.dialogue=null;
    openScreen('squad');
    const selector='[data-id="'+CSS.escape(id)+'"]';
    const button=$('[data-do="ship-topic"]'+selector)||$('[data-do="conversation"]'+selector)||$('.ship-contacts button');
    button?.focus({preventScroll:true});
    button?.scrollIntoView({block:'center'});
  }};
}
// A checkpoint is available only on replayable story topics. Mission gates,
// one-shot reports and relationship confirmations keep their own transactions.
function displayConversationNode(node,fromCrew,view,restored=false){
  const {conversation,topic,answer}=node;
  const id=conversation.id,topicId=topic.id;
  const choices=answer?[]:(topic.choices||[]).map(reply=>({
    label:reply.label,replyId:reply.id,run:()=>showConversationReply(id,topicId,reply.id,fromCrew)
  }));
  choices.push({label:'Retour aux sujets.',conversationBack:true,run:()=>showConversation(id)});
  if(fromCrew)choices.push(returnToCrew(id));
  const text=view==='answer'?answer.response:answer?`${topic.text}\n\n${answer.response}`:topic.text;
  const mark=dialogueCheckpoint(state,id,topicId,fromCrew,view);
  if(mark)state.dialogueResume=mark;
  const saveFailed=!autosave();
  speak(conversation.speaker,text,choices,conversation.portrait,{
    conversationId:id,topicId,replyId:answer?.id,rememberedReply:answer?.label,restored,saveFailed
  });
  if(restored)$('.dialogue-choices button:not(:disabled)')?.focus({preventScroll:true});
  if(mark&&!saveFailed){
    const current=ui.dialogue;
    setTimeout(()=>{
      if(current!==ui.dialogue||ui.screen!=='dialogue')return;
      const hint=$('.dialogue-checkpoint [role=status]');
      if(hint)hint.textContent='Prenez votre temps. L’échange est sauvegardé.';
    },45000);
  }
}
function showConversationTopic(id,topicId,fromCrew=false){
  const conversation=getConversation(state,id);
  if(!conversation)return toast('Cette personne n’est pas disponible pour le moment.');
  const result=readTopic(state,id,topicId);
  if(!result.ok)return toast('Ce sujet n’est pas disponible pour le moment.');
  const topic=result.topic,savedId=state.story.choices[`${id}:${topicId}`];
  displayConversationNode({conversation,topic,answer:topic.choices?.find(reply=>reply.id===savedId)},fromCrew,'topic');
}
function showConversationReply(id,topicId,replyId,fromCrew=false){
  const conversation=getConversation(state,id);
  const topic=conversation?.topics.find(t=>t.id===topicId);
  const answer=topic?.choices?.find(reply=>reply.id===replyId);
  if(!answer)return toast('Cette réponse n’est plus disponible.',true);
  const result=chooseReply(state,id,topicId,replyId);
  if(!result.ok)return toast(result.reason||'Cette réponse n’est pas disponible pour le moment.',true);
  displayConversationNode({conversation,topic,answer},fromCrew,'answer');
}
function suspendDialogue(){
  if(ui.screen!=='dialogue'||!state?.dialogueResume||battle||ui.busy)return;
  clearActiveInput();
  openScreen('dialogue-break');
}
function discardDialogue(){
  delete state.dialogueResume;
  ui.dialogue=null;
  if(!autosave())toast('La sauvegarde automatique n’a pas pu être actualisée.',true);
}
function restoreDialogue(){
  const mark=state?.dialogueResume;
  if(!mark||battle||ui.busy)return;
  const node=resolveDialogueNode(state,mark);
  if(!node){discardDialogue();closeScreen();return toast('Cet échange est terminé.');}
  displayConversationNode(node,mark.fromCrew,mark.view,true);
}
function currentObjective(){
  if(!state)return '';
  const mission=missionHUDText(state);if(mission)return mission;
  if(getMissionExit(state))return 'Rejoindre le passage pour poursuivre.';
  const followed=listOperations(state).find(item=>item.id===state.trackedOperation);
  if(followed&&!['completed','unavailable'].includes(followed.status))return `${followed.name} · ${followed.blockedReason||followed.currentStep?.label||followed.description}`;
  const labObjective=laboratoryObjective(state);if(labObjective)return labObjective;
  const campaignObjective=getTrackedCampaignObjective(state);if(campaignObjective)return campaignObjective.text;
  const noveriaObjective=resolveNoveriaObjective(state);if(noveriaObjective)return noveriaObjective;
  const ferosObjective=advanceFerosObjective(state);if(ferosObjective)return ferosObjective;
  if(state.zone==='normandy'){
    if(!state.flags.briefed)return 'Rejoindre le briefing de mission.';
    if(briefingContactPending(state))return 'Parler à Nihlus avant le déploiement.';
    return 'Préparer le commando, puis choisir une destination sur la carte galactique.';
  }
  if(state.completed.includes(state.zone))return 'Mission accomplie. Rejoignez le point d’extraction.';
  if(state.zone==='citadel'&&state.recruited.includes('tali'))return 'Présenter les preuves de Tali au Conseil.';
  const camp=campObjective(state);if(camp)return camp;
  if(ashleySupportPending(state))return 'Porter assistance à la survivante.';
  if(state.zone==='eden-prime'&&state.campaignProgress?.prologue&&state.recruited.includes('ashley'))return edenBeaconTrail(state).text;
  return CHAPTERS[state.zone]?.objective||'';
}
function exploreInteraction(){
  return getExploreInteraction({vehicle:world.getNearbyVehicle(),poi:world.getNearby(),position:world.getPosition()});
}
function interactWithWorld(){
  if(!running||battle||ui.screen||ui.busy)return;
  const target=exploreInteraction();
  if(target?.kind!=='vehicle')return world.interact();
  const leaving=world.isVehicleMounted(),result=leaving?world.leaveVehicle():world.boardVehicle();
  if(!result.ok){const reasons={'no-safe-ground':'Aucun espace libre pour débarquer ici.','too-far':'Rapprochez-vous du Mako.','blocked':'Le passage vers le Mako est bloqué.','mode':'Le Mako est disponible pendant l’exploration.'};return toast(reasons[result.reason]||'Le Mako est inaccessible ici.',true);}
  releaseTouch();
  state.position=world.getPosition();hudStamp='';autosave();renderHUD();
  toast(leaving?'Commando à pied.':'M35 Mako · Maj pour accélérer.');
}
function renderHUD(){
  if(!running||!state)return;
  if(battle?.staging){
    const signature=['encounter',battle.encounterId,battle.mode].join('/');
    if(hudStamp!==signature){
      hudStamp=signature;
      $('#hud').innerHTML=renderEncounterHud(battle);
    }
    refreshEncounterHud($('#hud'),battle);
    return;
  }
  const pad=document.documentElement.dataset.inputMethod==='gamepad';const chapter=CHAPTERS[state.zone];const location=currentSectorLabel(getLevelLayout(state.zone),world.getPosition()),sector=state.zone==='feros'?ferosProgressLabel(location,state.advanceFeros):location;const nearby=!ui.screen&&!battle?exploreInteraction():null;const mounted=world.isVehicleMounted();const exercise=mounted&&!ui.screen&&!battle&&!!world.getVehicleExerciseArena();const signature=[state.zone,state.name,state.classId,state.appearance,state.party.join(','),state.completed.join(','),state.cleared.join(','),state.flags.briefed,nearby?.id,missionHUDText(state),pad,controls?.labels?.signature,mounted,exercise,!!battle,battle?.waiting,battle?.log.slice(-3).join('|'),ui.tracked,sector,currentObjective(),Math.ceil(encounterRecovery?.remaining||0)].join('~');if(signature===hudStamp){if(!battle&&$('.minimap'))$('.minimap').innerHTML=minimapSVG();return;}hudStamp=signature;$('#hud').innerHTML=`<div class="hud-top${sector&&!battle?' has-sector':''}"><div class="location"><div class="eyebrow">${state.zone==='normandy'?'SSV · ALLIANCE':`MISSION ${chapter?.number||''}`}</div><h2>${esc(WORLD_ZONES[state.zone].label)}</h2><div class="sub">${esc(chapter?.subtitle||'Centre d’information et de combat')}</div>${sector&&!battle?`<div class="sector-name">${esc(sector)}</div>`:''}</div><nav class="hud-nav"><button class="icon-button" data-do="journal" ${battle?'disabled':''}><b>${pad?esc(controls.labels.journal):'J'}</b> Journal</button><button class="icon-button" data-do="squad" ${battle?'disabled':''}><b>${pad?'◈':'C'}</b> Commando</button><button class="icon-button" data-do="equipment" ${battle?'disabled':''}><b>${pad?'▣':'I'}</b> Équipement</button><button class="icon-button" data-do="map" ${battle?'disabled':''}><b>${pad?esc(controls.labels.map):'M'}</b> Carte</button><button class="icon-button" data-do="pause"><b>${pad?esc(controls.labels.pause):'Échap'}</b> Pause</button></nav></div>${!battle?`${renderEncounterRecovery(encounterRecovery)}<div class="mission-chip"><div class="eyebrow">${state.completed.includes(state.zone)?'Rapport transmis':'Objectif de mission'}</div><p>${esc(currentObjective())}</p><div class="steps">${zoneEncounters(state.zone).map(id=>`<i class="step ${state.cleared.includes(id)?'done':''}"></i>`).join('')}</div></div><div class="minimap">${minimapSVG()}</div>${exercise?'<button class="interaction vehicle-exercise-entry" data-do="vehicle-exercise"><kbd>ATB</kbd><span>Exercice embarqué</span></button>':''}<div class="explore-party">${state.party.map(id=>`<button class="mini-member" data-do="squad"><span>${esc(id==='shepard'?state.name:CREW[id].name)}</span><small>${id==='shepard'?CLASSES[state.classId].name:CREW[id].role}</small></button>`).join('')}</div>${nearby?`<button class="interaction" data-do="interact"><kbd>${pad?esc(controls.labels.confirm):'E'}</kbd><span>${esc(nearby.label)}</span></button>`:''}<div class="controls-hint">${pad?`${esc(controls.labels.stick)} · ${mounted?'CONDUIRE':'DÉPLACEMENT'}<br>${esc(controls.labels.confirm)} · ${mounted?'DESCENDRE':'INTERAGIR'} · ${esc(controls.labels.sprint)} · ${mounted?'ACCÉLÉRER':'COURIR'}<br>${esc(controls.labels.pause)} · PAUSE`:`${mounted?'M35 MAKO · ZQSD / WASD · CONDUIRE<br>E · DESCENDRE &nbsp; MAJ · ACCÉLÉRER':'ZQSD / WASD · DÉPLACEMENT<br>E · INTERAGIR &nbsp; MAJ · COURIR<br>CLIC · REJOINDRE UN POINT'}`}</div><div class="mobile-pad"><button class="up" data-key="ArrowUp">↑</button><button class="left" data-key="ArrowLeft">←</button><button class="down" data-key="ArrowDown">↓</button><button class="right" data-key="ArrowRight" aria-label="Aller à droite">→</button>${mounted?'<button class="boost" data-key="ShiftLeft" aria-label="Accélérer le Mako">ACC.</button>':''}</div>`:`<div class="combat-badge${battle.vehicleExercise?' vehicle-exercise-status':''}">${esc(battlePOI?.label||'Contact hostile')} · ${battle.waiting?'EN ATTENTE D’ORDRES':'JAUGES ACTIVES'}</div><div class="combat-log">${battle.log.slice(-3).map(l=>`<p>${esc(l)}</p>`).join('')}</div>`}`;}
function minimapSVG(){const b=world.getBounds(),p=world.getPosition(),layout=getLevelLayout(state.zone),projection=layout?levelMapProjection(b,{left:12,top:12,width:126,height:126}):null;const x=projection?.x||(v=>12+(v-b.minX)/(b.maxX-b.minX)*126),z=projection?.z||(v=>12+(v-b.minZ)/(b.maxZ-b.minZ)*126);return `<svg viewBox="0 0 150 150" aria-label="Radar">${layout?renderLevelGround(layout,{left:12,top:12,width:126,height:126}):'<path d="M12 75H138M75 12V138" stroke="#81ddd418"/><rect x="12" y="12" width="126" height="126" fill="none" stroke="#81ddd433"/>'}${renderMapCollisions(b,world.getMapCollisions(),{left:12,top:12,width:126,height:126,stretch:!layout})}${world.getInteractivePOIs().filter(o=>!o.cleared).map(o=>`<circle cx="${x(o.x)}" cy="${z(o.z)}" r="${ui.tracked===o.id?4:2.6}" fill="${o.type==='encounter'?'#df8174':o.type==='objective'?'#dcbe8c':'#81ddd4'}"/>`).join('')}<circle cx="${x(p.x)}" cy="${z(p.z)}" r="3.5" fill="#fff"/><circle cx="${x(p.x)}" cy="${z(p.z)}" r="8" fill="none" stroke="#fff5"/></svg>`;}

function showDeparture(){
  const save=()=>{if(!autosave())toast('Échec de la sauvegarde du départ. Exportez la partie dès le retour en exploration.',true);};
  return openDeparture(state,{speak,save,travel:loadZone,leave:closeScreen});
}
async function loadZone(zone,{resume=false}={}){
  if(ui.busy)return false;
  const access=state?canTravelCampaign(state,zone):{ok:false,reason:'Aucune partie active.'};
  if(!access.ok||!WORLD_ZONES[zone]){toast(access.reason||'Destination indisponible.',true);return false;}
  if(!resume&&zone==='ilos'&&beginDeparture(state,'blockade')){
    if(!autosave())toast('Échec de la sauvegarde du départ.',true);
    showDeparture();return false;
  }
  const departingState=state,fromZone=state.zone,position=resume?state.position:null;
  activeBanter=null;banterRemaining=0;ui.busy=true;ui.screen=null;$('#overlay').innerHTML='';
  $('#transition h2').textContent=WORLD_ZONES[zone].label;$('#transition').classList.add('active');syncMode();
  try{
    await new Promise(resolve=>setTimeout(resolve,state.settings.reducedMotion?0:280));
    if(state!==departingState)return false;
    if(!resume){const moved=travelCampaign(state,zone);if(!moved.ok){toast(moved.reason,true);return false;}}
    else recordVisit(state,zone);
    if(fromZone!==zone)ui.tracked=null;
    world.setCommanderAppearance(state.appearance);world.setCommanderCustomization(state.customization);world.setPartyWeapons([...new Set([...state.party,...state.recruited])].map(id=>actorFor(id,state)));syncStoryContext();
    world.setZone(zone,{party:state.party,cleared:state.cleared,fromZone:resume?null:fromZone});
    if(position)world.setPosition(position);
    clearActiveInput();
    refreshOperations();state.position=world.getPosition();audio.setZone(zone);
    if(!resume&&fromZone!==zone)banterController.arrive(state,fromZone);
    simulationClock.reset(performance.now());autosave();
    return true;
  }finally{ui.busy=false;$('#transition').classList.remove('active');syncMode();renderHUD();}
}

function beginGame(){if(ui.busy)return;titleReturnAction=null;encounterRecovery=null;retreatCandidate=null;state=newGame({...ui.form,guidedPrologue:true});state.wrexMission=createWrexMission();if(ui.form.initialEquipment){const draft=createCustomizationDraft(state);draft.equipment={...ui.form.initialEquipment};commitCustomization(state,draft);}ui.codex=null;ui.codexQuery='';ui.journalTab='missions';ui.tracked=null;state.settings={...launchSettings};running=true;battle=null;battlePOI=null;$('#battle-ui').innerHTML='';ui.screen=null;audio.unlock();applySettings();loadZone('normandy').then(()=>speak('Capitaine Anderson','Nous approchons d’Eden Prime. Rejoignez le briefing avant la descente. Préparez votre équipe, puis consultez la carte galactique.',[{label:'Je rejoins le briefing.',run:()=>closeScreen()}]));}
function continueGame(s=loadFrom(localStorage)){if(ui.busy)return;if(!s){toast('Aucune sauvegarde valide.',true);return;}titleReturnAction=null;state=s;encounterRecovery=null;retreatCandidate=null;ui.codex=null;ui.codexQuery='';ui.journalTab='missions';ui.tracked=null;running=true;battle=null;battlePOI=null;$('#battle-ui').innerHTML='';ui.screen=null;world.setBattle(null);audio.unlock();applySettings();loadZone(state.zone,{resume:true}).then(loaded=>{
  if(loaded&&state===s&&pendingDeparture(s))showDeparture();
  else if(loaded&&state===s&&s.dialogueResume)restoreDialogue();
});}

function showEdenPrologueAction(id){
  const support=id===EDEN_SUPPORT;
  if(support?!ashleySupportPending(state):!edenDigReportAvailable(state))return;
  const commit=support?confirmEdenSupport:recordEdenDigClue;
  speak(support?'Kaidan Alenko':'Relevé du site de fouille',
    support?'Jenkins n’a pas survécu à la première attaque. Nous avons retrouvé Ashley Williams, isolée de sa garnison.':
      'Les relevés du site de fouille indiquent une piste vers le spatioport.',
    [...(support?EDEN_SUPPORT_OPTIONS:[{label:'Consigner la piste du spatioport.',replyId:'record'}]).map(option=>({...option,run:()=>{
      const result=commit(state,option.replyId);
      if(!result.ok)return toast(result.reason,true);
      refreshResolve();closeScreen();
    }})),{label:'Retour sur le terrain.',replyId:'leave',conversationEnd:true,run:closeScreen}],
    support?'kaidan':null,{conversationId:'eden-prologue',topicId:id});
}
function interactPOI(poi){if(!poi||!running||battle||ui.screen||ui.busy)return;audio.play('ui');const zone=state.zone;
  if(poi.id===EDEN_QUAY||poi.id===CAMP_WREX)return showFieldInterview(poi.id);
  if([EDEN_SUPPORT,EDEN_CLUE].includes(poi.id))return showEdenPrologueAction(poi.id);
  if(poi.resolveCitadel)return showResolveCitadel(poi.resolveCitadel);
  if(poi.laboratory)return openLaboratory(state,poi.id,{speak,closeScreen,refreshResolve,addLog,getPosition:()=>world.getPosition(),toast});
  if(poi.resolveNoveria)return showResolveNoveria(poi.id);
  if(poi.resolveVirmire)return showResolveVirmire(poi.id);
  if(poi.resolveOriginContactId)return showResolveOrigin(poi.resolveOriginContactId);
  if(poi.advanceFeros)return showAdvanceFerosInteraction(poi.id);
  const missionExit=getMissionExit(state);
  if(poi.id===missionExit?.id){
    return state.completed.includes(zone) ? loadZone(missionExit.target) : finishObjective();
  }
  if(poi.missionId)return showMissionInteraction(poi.id);
  if(poi.faunaId){ui.horizonKind='fauna';ui.horizonRecord=poi.faunaId;return openScreen('horizon-archive');}
  if(poi.taliData)return openTaliService(state,{speak,openScreen,autosave,addLog,closeScreen,refreshOperations,getPosition:()=>world.getPosition()},poi);
  if(poi.operationId)return interactOperation(poi);
  if(poi.assignmentContactId)return showAssignmentConversation(poi.assignmentContactId);
  if(poi.conversationId)return showConversation(poi.conversationId);
  if(zone==='normandy'){
    const key=poi.id.split(':')[1];
    if(key==='briefing'&&showCampaignDialogue('briefing'))return;
    if(key==='briefing'){
      const command=getNormandyCommand(state);
      if(command)return speak(command.speaker,command.text,[
        ...command.routes.map(({id,label})=>({label,replyId:id,run:()=>{
          if(!getNormandyCommand(state)?.routes.some(route=>route.id===id))return closeScreen();
          ui.planet=id;openScreen('galaxy');
        }})),
        {label:'Retour sur la passerelle.',replyId:'leave',run:closeScreen}
      ],'joker',{conversationId:'normandy-command',topicId:'routes'});
    }
    if(key==='briefing')return speak('Capitaine Anderson',state.flags.briefed?'Votre dossier est prêt. Les destinations accessibles sont répertoriées sur la carte galactique.':'Une balise prothéenne a été découverte sur Eden Prime. Kaidan et Jenkins vous accompagneront au sol. La priorité est de sécuriser la récupération.',[{label:state.flags.briefed?'Ouvrir la carte galactique.':'Mission comprise. Préparons la descente.',run:()=>{const confirmed=confirmCampaignBriefing(state);if(!confirmed.ok)return toast(confirmed.reason,true);refreshOperations();autosave();ui.planet=unlockedZones(state).find(z=>z!=='normandy'&&!state.completed.includes(z))||'citadel';openScreen('galaxy');}}]);
    if(key==='galaxy'||key==='exit'){if(!state.flags.briefed)return toast('Le capitaine vous attend au briefing.');ui.planet=unlockedZones(state).find(z=>z!=='normandy'&&!state.completed.includes(z))||'citadel';return openScreen('galaxy');}
    if(key==='crew'){ui.selectedCrew=state.party.slice(1).filter(id=>availableCrew(state).includes(id));return openScreen('squad');}
    if(key==='equipment'){ui.equipmentActor='shepard';return openScreen('equipment');}
    if(key==='archive')return openScreen('codex');
    if(key==='medbay'){const result=collectSupply(state,'normandy:medbay-restock');if(result.ok)autosave();else if(!state.collected.includes('normandy:medbay-restock'))return toast(result.reason,true);return speak('Dr Chakwas','Votre réserve de médi-gel est prête. Prenez le temps d’examiner votre équipement avant de repartir.',[{label:'Merci, docteur.',run:()=>closeScreen()}]);}
  }
  if(poi.id.endsWith(':exit'))return speak('Joker','La zone d’extraction est prête. Rejoignons le Normandy.',[{label:'Extraction.',run:()=>loadZone('normandy')},{label:'Nous poursuivons l’exploration.',run:()=>closeScreen()}]);
  if(zone==='citadel'&&poi.id.endsWith(':arrival')&&showCampaignDialogue('first-audience'))return;
  if(poi.id.endsWith(':arrival'))return speak(zone==='citadel'?'Capitaine Anderson':'Rapport du commando',CHAPTERS[zone].briefing,[{label:'Poursuivre la mission.',run:()=>closeScreen()}]);
  if(poi.id.endsWith(':cache')){
    if(zone==='citadel'){ui.equipmentActor='shepard';return openScreen('equipment');}
    if(!state.collected.includes(poi.id)){const result=collectSupply(state,poi.id);if(!result.ok)return toast(result.reason,true);autosave();toast(`+${result.credits} crédits · +${result.medigel} médi-gel`);}
    return speak('Terminal de terrain','Les données du secteur ont été copiées dans votre dossier. Les ressources disponibles ont été ajoutées à la réserve du commando.',[{label:'Consulter le codex.',run:()=>openScreen('codex')},{label:'Retour sur le terrain.',run:()=>closeScreen()}]);
  }
  if(zone==='citadel'&&['encounter-1','encounter-2','boss'].some(s=>poi.id.endsWith(s))){
    const id=poi.id.endsWith('encounter-1')?'garrus':poi.id.endsWith('encounter-2')?'tali':'wrex';
    if(!state.resolveCitadel?.legacy&&['garrus','tali'].includes(id)&&!(id==='garrus'&&state.recruited.includes(id))){const key=id==='garrus'?(state.resolveCitadel?.clinic?'michel':'clinic'):(state.resolveCitadel?.rescue?'tali-proof':'tali-rescue');if(id==='garrus'&&(state.resolveCitadel?.michel||state.completed.includes('citadel'))&&showAdvanceRecruitment(id))return;return showResolveCitadel(key)||toast('Présentez le rapport au Conseil et suivez les pistes.',true);}
    if(id==='tali'&&showCampaignDialogue('tali-proof'))return;
    if(id==='wrex'&&!state.resolveCitadel?.legacy&&!state.resolveCitadel?.hearing)return toast('Présentez d’abord le rapport au Conseil.',true);
    if(['garrus','wrex'].includes(id)&&!(id==='garrus'&&state.recruited.includes(id))&&showAdvanceRecruitment(id))return;
    const texts={garrus:'Les procédures du SSC ralentissent l’enquête. Si vous comptez réellement poursuivre Saren, je veux être du voyage.',tali:'J’ai obtenu un enregistrement lié aux geth et à Saren. Ces preuves doivent parvenir au Conseil. Je peux aussi vous aider à comprendre leurs systèmes.',wrex:'Saren est au centre de beaucoup trop d’affaires. Si votre mission vous conduit jusqu’à lui, nous avons un intérêt commun.'};
    const joined=state.recruited.includes(id);
    const choices=[{label:joined?'À bientôt.':'Bienvenue dans le commando.',run:()=>{if(!joined){recruit(state,id);syncStoryContext();refreshOperations();world.setParty(state.party);}autosave();closeScreen();}}];
    if(!joined&&id!=='tali')choices.push({label:'Nous en reparlerons plus tard.',run:()=>closeScreen()});
    return speak(CREW[id].name,joined?'Retrouvez-moi à bord du Normandy pour préparer la prochaine mission.':texts[id],choices,id);
  }
  if(poi.type==='objective')return finishObjective();
}
function showAdvanceFerosInteraction(interactionId){
  if(!state||battle||ui.busy)return;
  const model=getAdvanceFerosInteraction(state,interactionId);if(!model.ok)return toast(model.reason,true);
  speak(model.speaker,model.text,model.choices.map(choice=>({label:choice.label,tone:choice.tone,replyId:choice.id,disabled:!!choice.disabled,reason:choice.reason,run:()=>{
    state.position=world.getPosition();const result=transitionAdvanceFeros(state,interactionId,choice.id);
    if(!result.ok)return toast(result.reason,true);
    if(result.destination){
      if(!world.arriveAtPassage(result.destination))return toast('Le point d’arrivée est indisponible.',true);
      clearActiveInput();
      autosave();return closeScreen();
    }
    state.advanceFeros=result.progress;refreshOperations();autosave();
    if(result.repeat)return showAdvanceFerosInteraction(interactionId);
    speak(model.speaker,result.response,[{label:'Retour sur le terrain.',run:()=>closeScreen()}],null,{conversationId:'advance-feros',topicId:interactionId});
  }})),null,{conversationId:'advance-feros',topicId:interactionId});
}

function showMissionInteraction(interactionId){
  if(!state||battle||ui.busy)return;
  if(['ilos','mission:ilos:vigil'].includes(interactionId)&&!state.resolveEndgame?.vigilExchange&&showResolveVigil())return;
  const interaction=getMissionInteraction(state,interactionId);
  if(!interaction.ok)return toast(interaction.reason,true);
  speak(interaction.speaker,interaction.text,interaction.choices.map(choice=>({label:choice.label,missionChoice:choice.id,run:()=>{
    state.position=world.getPosition();const result=advanceMission(state,interactionId,choice.id);
    if(!result.ok)return toast(result.reason,true);
    if(result.checkpoint){world.setPosition(result.checkpoint);state.position=world.getPosition();}
    closeScreen();if(result.changed){refreshOperations();autosave();renderHUD();if(result.kind==='complete')toast('Étape de mission accomplie.');}
  }})),null,{missionId:interaction.missionId});
}
function advanceMissionClock(dt){
  const events=tickMission(state,dt,{paused:!!battle||!!ui.screen||ui.busy||document.hidden||focusSuspended,position:world.getPosition()});
  if(!events.length)return;
  refreshOperations();for(const event of events){toast(event.message,event.type==='failed');if(event.type==='failed')showMissionInteraction(event.missionId);}
  if(!battle)autosave();
}
function finishObjective(forcedChoice=null){const zone=state.zone;if(state.completed.includes(zone))return toast('Objectif déjà accompli. Le Normandy vous attend.');if(!objectiveReady(state,zone))return toast(zone==='citadel'?'Rencontrez Tali et recueillez ses preuves avant l’audience.':'Sécurisez les trois secteurs avant de poursuivre.',true);
  if(zone==='feros'){const ready=advanceFerosCompletionGate(state);if(!ready.ok)return speak('Rapport de Zhu’s Hope',ready.reason,[{label:'Poursuivre la mission.',run:()=>closeScreen()}]);}
  const mission=getMissionProgress(state,zone);if(mission&&!['complete','legacy-complete'].includes(mission.status))return showMissionInteraction(zone);
  const finish=choice=>{if(!completeZone(state,zone,choice))return;world.setCommanderAppearance(state.appearance);syncStoryContext();refreshOperations();world.setParty(state.party);const extraction=zone==='virmire'&&beginDeparture(state,'extraction');autosave();audio.play('win');if(extraction)return showDeparture();if(state.ending)return showHumanNomination();const texts={
    'eden-prime':'La balise s’active au contact de Shepard. Des images fragmentées laissent entrevoir une menace ancienne. Le Normandy fait route vers la Citadelle.',
    citadel:'Les preuves sont entendues. Vous obtenez le statut de Spectre et le commandement de l’enquête. Therum, Feros et Noveria sont désormais accessibles.',
    therum:'Liara est libérée. Son expertise des Prothéens peut aider à interpréter la vision. Elle rejoint le Normandy.',
    feros:choice==='save'?'La colonie est libérée de l’influence du Thorien. Les survivants peuvent commencer à reconstruire.':'La menace est neutralisée, au prix de lourdes pertes parmi les colons.',
    noveria:choice==='release'?'La reine rachni est libérée. Votre décision aura un écho bien au-delà de Noveria.':'La reine rachni est détruite. Le dossier de Pic 15 est clos.',
    virmire:choice==='save-kaidan'?'Kaidan a été extrait. Ashley reste sur Virmire. Son sacrifice ne sera pas oublié.':'Ashley a été extraite. Kaidan reste sur Virmire. Son sacrifice ne sera pas oublié.',
    ilos:'Vigil révèle la fonction du Conduit. L’accès à la Citadelle est ouvert : il reste une dernière chance d’arrêter Saren.'};
    const detailed=zone==='feros'?ferosColonyReport(state):null;if(detailed?.known)texts.feros=`Zhu’s Hope : ${detailed.spared} habitants épargnés et ${detailed.killed} tués sur seize cibles. Le Cipher est acquis. Shiala a été ${detailed.shiala==='spared'?'épargnée':'exécutée'}.`;
    const support=operationEffects(state);if(zone==='feros')texts.feros+=` Services de la colonie rétablis : ${support.colonySupport}/4.${support.researchRecovered?' Les données de Gavin Hossle ont été récupérées.':''}`;
    speak('Rapport de mission',texts[zone],[{label:zone==='ilos'?'Emprunter le Conduit.':'Retourner au Normandy.',run:()=>loadZone(zone==='ilos'?'citadel-finale':'normandy')}],zone==='therum'?'liara':null);
  };
  if(forcedChoice)return finish(forcedChoice);
  if(zone==='citadel'&&showCampaignDialogue('investiture','intro',finish))return;
  if(zone==='ilos')return speak('Vigil · le Conduit','Le Conduit mène à la confrontation finale. Les opérations de terrain inachevées de votre journal seront fermées après ce passage.',[{label:'Emprunter le Conduit et poursuivre la mission.',run:()=>finish()},{label:'Revenir à l’exploration.',run:()=>closeScreen()}]);
  if(zone==='feros'&&ferosColonyReport(state).known){const report=ferosColonyReport(state);return speak('Le bilan de Zhu’s Hope',`${report.spared} habitants ont été épargnés : ${report.gas} au gaz et ${report.melee} en mêlée. ${report.killed} ont été tués. Votre rapport conserve ces interventions et le sort de Shiala.`,[{label:'Valider ce bilan et préparer l’extraction.',run:()=>finish(report.completionChoice)}]);}
  if(zone==='feros')return speak('Le sort de Zhu’s Hope','Le lien du Thorien est brisé. Votre rapport doit préciser les mesures prises pour protéger la colonie.',[{label:'Préserver les colons et organiser les secours.',tone:'paragon',run:()=>finish('save')},{label:'Privilégier la neutralisation à tout prix.',tone:'renegade',run:()=>finish('force')}]);
  if(zone==='noveria'&&!state.resolveNoveria?.legacy)return showResolveNoveria('resolve:noveria:queen','intro',finish);
  if(zone==='noveria')return speak('La reine rachni','La reine est à votre merci. Elle demande à quitter cet endroit. C’est à vous de décider si elle doit vivre.',[{label:'La libérer.',tone:'paragon',run:()=>finish('release')},{label:'La détruire.',tone:'renegade',run:()=>finish('destroy')}]);
  if(zone==='virmire'&&!state.resolveVirmire?.legacy){const gate=resolveVirmireCompletionGate(state);if(!gate.ok)return toast(gate.reason,true);return finish(virmireReport(state).rescue);}
  if(zone==='virmire')return speak('Joker · canal d’urgence','Le Normandy ne peut effectuer qu’une seule extraction. Kaidan et Ashley sont séparés. Vous devez choisir qui rejoindre.',[{label:'Rejoindre Kaidan.',run:()=>finish('save-kaidan')},{label:'Rejoindre Ashley.',run:()=>finish('save-ashley')}]);
  if(zone==='citadel-finale')return speak('Commandement de l’Alliance','Saren est arrêté. La flotte demande vos ordres. Le vaisseau du Conseil est en difficulté tandis que Sovereign concentre les tirs.',[{label:'Secourir le Conseil.',tone:'paragon',run:()=>finish('save-council')},{label:'Concentrer la flotte sur Sovereign.',tone:'renegade',run:()=>finish('focus-sovereign')}]);
  speak(zone==='therum'?'Liara T’Soni':zone==='ilos'?'Vigil':zone==='citadel'?'Conseil de la Citadelle':'Rapport du commando',zone==='therum'?'Le système de confinement peut enfin être désactivé. Liara est prête à quitter les ruines.':zone==='ilos'?'Les dernières archives prothéennes expliquent le rôle du Conduit. Votre prochain passage vous mènera au cœur de la Citadelle.':zone==='citadel'?'Les preuves remettent en cause Saren. Le Conseil vous accorde les moyens de poursuivre votre enquête.':'La balise est accessible. Le commando sécurise les abords du site.',[{label:'Poursuivre.',run:()=>finish()}],zone==='therum'?'liara':null);
}

function presentCampaignBattle(next, actorId){
  battle=next;
  directEncounter(battle,battlePOI,CHAPTERS[state.zone],state.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches);
  ui.coordMode=false;ui.coordOrders=[];retreatCandidate=null;
  ui.actor=actorId;ui.action='shoot';ui.selectedTarget=battle.actors.find(actor=>actor.team==='enemy')?.id;
  lastBattleEvent=0;combatStamp='';
  world.setBattle(battle);world.setMode('combat');audio.setZone('combat');
  renderCombat(true);renderHUD();
}

function startVehicleExercise(){
  if(!running||ui.screen||ui.busy||battle||!world.getVehicleExerciseArena())return;
  clearActiveInput();
  simulationClock.reset(performance.now());
  battlePOI=VEHICLE_EXERCISE;
  presentCampaignBattle(createVehicleExercise(state.mode), 'mako');
}

function stopVehicleExercise(){
  if(!battle?.vehicleExercise||ui.screen&&ui.screen!=='vehicle-exercise-result')return;
  battle=null;battlePOI=null;
  world.setBattle(null);clearActiveInput();
  $('#battle-ui').innerHTML='';
  closeScreen();audio.setZone(state.zone);renderHUD();
}

function vehicleExerciseResultScreen(){
  const won=battle?.winner==='party';
  return screen(won?'Balises neutralisées':'Exercice terminé','Bilan de l’exercice embarqué',
    '<p class="brief-copy">Reprenez la conduite depuis votre point de départ. La coque et les commandes de l’exercice sont indépendantes du commando.</p>',
    '<button class="primary" data-do="vehicle-exercise-exit">Reprendre la conduite</button>');
}

let expeditionActive=false;
async function runExpedition(zone,poi){
  if(expeditionActive||ui.busy||battle||ui.screen)return;
  const game=state;
  const snapshot=game.expeditions?.[zone];
  let stored=true;
  expeditionActive=true;
  ui.busy=true;
  clearActiveInput();
  const leave=()=>{
    if(!expeditionActive)return;
    expeditionActive=false;ui.busy=false;
    clearActiveInput();simulationClock.reset(performance.now());
    syncMode();renderHUD();
    if(!stored)toast('Progression en mémoire. Stockage indisponible, réessayez la sauvegarde depuis la pause.',true);
  };
  const onSave=data=>{
    if(!expeditionActive||game!==state||!recordExpedition(game,zone,data))return false;
    stored=autosave();
    return stored || (zone==='citadel-finale'?'memory':false);
  };
  const onFinish=data=>{
    if(!expeditionActive)return;
    if(!expeditionFinished(zone,game.expeditions?.[zone]))onSave(data);
    leave();
    if(game===state&&expeditionFinished(zone,game.expeditions?.[zone]))startEncounter(poi);
    else toast('Retour au dernier point de passage.',true);
  };
  try{
    const open=zone==='citadel-finale'?(await import('./citadel-siege-ui.js')).openCitadelSiege:(await import('./convoy-ui.js')).openConvoy;
    if(state!==game||!running||game.zone!==zone)return leave();
    open({zone,snapshot,onSave,onFinish,onClose:leave,reducedMotion:game.settings.reducedMotion});
  }catch(error){
    console.error(error);leave();toast('Chargement de la séquence interrompu. Reprenez au point de mission.',true);
  }
}
function startEncounter(poi){
  if(!poi||!running||battle||ui.screen||ui.busy)return;
  const recoveryAccess=encounterRecoveryAccess(encounterRecovery,poi.id);if(!recoveryAccess.ok)return toast(recoveryAccess.reason,true);
  for(const check of [resolveNoveriaEncounterGate,resolveVirmireEncounterGate]){const gate=check(state,poi.id);if(!gate.ok)return toast(gate.reason,true);}
  const ferosAccess=advanceFerosEncounterGate(state,poi.id);if(!ferosAccess.ok)return toast(ferosAccess.reason,true);
  const gate=!poi.operationId?getMissionEncounterGate(state,poi.id):null;if(gate)return showMissionInteraction(gate.missionId);
  const citadel=poi.resolveCitadelEncounter?getResolveCitadelEncounter(state,poi.id):null;
  const operation=poi.operationId?getOperationEncounter(state,poi.operationId,poi.stepId):null;
  const allowed=citadel?citadel:poi.operationId?{ok:!!operation,reason:'Ce combat annexe doit être engagé depuis son dialogue.'}:canStartEncounter(state,poi.id);
  if(!allowed.ok)return toast(allowed.reason,true);
  const expedition=expeditionAt(state,poi.id);
  if(expedition)return runExpedition(expedition,poi);
  if(!poi.operationId&&poi.id==='feros:boss'&&!poi.confirmed){
    const unfinished=listOperations(state).filter(item=>(item.id==='feros-geth-tunnels'||item.id==='feros-data-recovery'&&item.stage<3)&&item.status==='active');
    if(unfinished.length)return speak('Point de non-retour · ExoGeni','Affronter le Thorien ferme l’accès aux objectifs encore inachevés dans les tunnels et au terminal d’ExoGeni. Vous pouvez revenir les terminer avant de poursuivre.',[{label:'Vérifier les assignations.',run:()=>{ui.journalTab='assignments';openScreen('journal');}},{label:'Poursuivre vers le Thorien.',run:()=>{closeScreen();startEncounter({...poi,confirmed:true});}}]);
  }
  if(showEncounterDialogue(state,poi,{speak,closeScreen,autosave,startEncounter,addLog}))return;
  if(!confrontationReady(state,poi.id))return toast('Terminez le dialogue avant cette confrontation.',true);
  battlePOI=poi;state.position=world.getPosition();autosave();
  const arena=world.getCombatArena();
  const plannedEnemies=citadel?citadel.enemies:operation?operation.enemies:enemiesFor(state.zone,encounterIndex(poi.id),state);
  const enemies=state.zone==='feros'?plannedEnemies.map(enemy=>({...enemy,name:ferosProgressLabel(enemy.name,state.advanceFeros)})):plannedEnemies;
  applyEncounterDialogue(state,poi.id,enemies);
  presentCampaignBattle(createBattle({tactical:true,bossPhases:true,tacticalCoverAvailable:query=>world.getTacticalCoverState(query,arena),tacticalPositionAllowed:point=>world._walkable(arena.x+point.x,arena.z+point.z),party:state.party.map(id=>actorFor(id,state)),enemies,difficulty:state.difficulty,mode:state.mode,seed:state.cleared.length+2183,medigel:state.medigel}), 'shepard');
}
function getRetreatState(){
  if(!battle||!battlePOI)return {ok:false,reason:'Aucun combat actif à quitter.'};
  const readiness=retreatAvailability(battle,battlePOI,{x:0,z:0});
  if(!readiness.ok)return readiness;
  if(!retreatCandidate||retreatCandidate.battle!==battle||retreatCandidate.revision!==battle.tactical?.revision){
    retreatCandidate={battle,revision:battle.tactical?.revision,destination:world.getRetreatPoint(battlePOI)};
  }
  return {...retreatAvailability(battle,battlePOI,retreatCandidate.destination),destination:retreatCandidate.destination};
}
function requestRetreat(){
  const plan=getRetreatState();if(!plan.ok)return toast(plan.reason,true);
  speak('Repli du commando','Le commando rejoindra un point sûr hors du contact. Aucun gain ne sera distribué ; le médi-gel utilisé reste dépensé. Confirmer le repli ?',[
    {label:'Confirmer le repli.',run:()=>{
      const current=getRetreatState();if(!current.ok)return toast(current.reason,true);
      const id=battlePOI.id;state.medigel=battle.medigel;battle=null;battlePOI=null;retreatCandidate=null;ui.coordMode=false;ui.coordOrders=[];
      world.setBattle(null);world.setPosition(current.destination);state.position=world.getPosition();clearActiveInput();
      encounterRecovery=beginEncounterRecovery(id);$('#battle-ui').innerHTML='';closeScreen();audio.setZone(state.zone);autosave();toast('Repli effectué · aucun gain · contact suspendu huit secondes.');
    }},
    {label:'Rester au combat.',run:()=>closeScreen()}
  ]);
}
function renderCombat(force=false){
  if(!battle){$('#battle-ui').innerHTML='';return;}
  if(encounterTransition(battle)){
    const phase=battle.staging.phase;
    if(combatStamp!==phase){
      combatStamp=phase;
      $('#battle-ui').innerHTML=renderEncounterCut(battle);
    }
    return;
  }
  const party=battle.actors.filter(a=>a.team==='party');let actor=party.find(a=>a.id===ui.actor);const ready=party.filter(a=>a.hp>0&&a.atb>=99.999&&!['stasis','lift','singularity','stagger'].some(s=>a.statuses[s]>0));if((!actor||actor.hp<=0||actor.atb<99.999)&&ready.length){actor=ready[0];ui.actor=actor.id;}actor ||= party[0];const actions=getActions(battle,actor.id);if(!actions.some(a=>a.id===ui.action))ui.action='shoot';const chosen=actions.find(a=>a.id===ui.action)||actions[0];const targets=battle.actors.filter(a=>!a.bossPhaseRetired&&(chosen?.target==='ally'||chosen?.target==='allies'?a.team==='party':a.team==='enemy'));const coordinatedPlan=ui.coordMode?planCoordinatedOrder(battle,{orders:ui.coordOrders}):null;const retreat=getRetreatState();const stamp=[ui.actor,ui.action,retreat.ok,retreat.reason,coordinatedPlan?.ok,coordinatedPlan?.reason,...actions.map(a=>`${a.id}:${a.available}:${Math.ceil(a.cooldownRemaining||0)}`),battle.tactical?.revision,ui.coordMode,JSON.stringify(ui.coordOrders),getBossPhaseView(battle)?.label,...battle.actors.map(a=>`${a.id}:${a.hp>0}:${a.bossPhaseRetired}:${a.tacticalHeld}`)].join('|');
  if(force||stamp!==combatStamp){combatStamp=stamp;$('#battle-ui').innerHTML=`${battle.vehicleExercise?'<div class="tactical-toolbar"><button class="secondary" data-do="vehicle-exercise-exit">Quitter l’exercice</button></div>':''}${renderTacticalToolbar(battle,ui,{phase:getBossPhaseView(battle),plan:coordinatedPlan,actions:ACTIONS,retreat})}<div class="battle-shell"><div class="party-list">${party.map((a,i)=>`<button id="combat-${a.id}" class="battle-member ${a.id===actor.id?'active':''}" data-do="battle-actor" data-id="${a.id}"><span class="member-key">${i+1}</span><div><div class="member-title"><span>${esc(a.name)}</span><small data-stat="hp-label"></small></div><div class="bar"><span class="shield-fill" data-stat="shield"></span></div><div class="bar"><span class="hp-fill" data-stat="hp"></span></div><div class="bar"><span class="atb-fill" data-stat="atb"></span></div><small class="member-heat" data-stat="heat-summary"></small></div></button>`).join('')}</div><div class="actions-panel"><div class="battle-status"><h3>${esc(actor.name)}</h3><span id="heat-label"></span></div><div class="bar" style="margin-bottom:10px"><span id="heat-meter" class="heat-fill"></span></div><div class="action-grid">${actions.map(a=>`<button class="action-button ${a.id===ui.action?'selected':''}" data-do="battle-action" data-id="${a.id}" ${!a.available?'disabled':''} title="${esc(a.reason||a.description)}">${a.label}${a.cooldownRemaining>0?`<small>${Math.ceil(a.cooldownRemaining)} s</small>`:''}</button>`).join('')}</div><div class="action-help">${esc(chosen?.reason||chosen?.description||'Attendez la jauge ATB.')}${ui.action==='cover'?(()=>{const c=getCombatCoverState(battle,actor.id);return c.enforced?` <span data-cover-status>${c.available?`${c.active?'À couvert':'Couverture possible'} contre ${c.protectedFrom.length}/${c.opponentCount} adversaires. Les flancs ouverts restent dangereux.`:esc(c.reason)}</span>`:'';})():''} ${chosen?.available&&['enemy','ally','enemies'].includes(chosen.target)?'Choisissez une cible.':''}</div></div><div class="target-list">${targets.map(a=>`<button id="target-${a.id}" class="target ${ui.selectedTarget===a.id?'selected':''}" data-do="battle-target" data-id="${a.id}" ${a.hp<=0||!getTargetAvailability(battle,{actorId:actor.id,actionId:ui.action,targetId:a.id}).ok?'disabled':''} title="${esc(getTargetAvailability(battle,{actorId:actor.id,actionId:ui.action,targetId:a.id}).reason||'Cible à portée')}"><span>${esc(a.name)}</span><div class="bar"><span class="shield-fill" data-stat="shield"></span></div><div class="bar"><span class="hp-fill" data-stat="hp"></span></div><small data-stat="status" class="small"></small><span class="range-status">${(()=>{const reach=getTargetAvailability(battle,{actorId:actor.id,actionId:ui.action,targetId:a.id});return Number.isFinite(reach.distance)&&Number.isFinite(reach.range)?`${reach.distance.toFixed(1)} / ${reach.range?.toFixed(1)} u. · ${reach.ok?'À portée':esc(reach.reason)}`:'';})()}</span></button>`).join('')}</div></div>`;}
  for(const a of battle.actors){for(const prefix of ['combat','target']){const el=document.getElementById(`${prefix}-${a.id}`);if(!el)continue;for(const [k,max]of [['hp',a.maxHp],['shield',a.maxShield],['atb',100]]){const meter=el.querySelector(`[data-stat="${k}"]`);if(meter)meter.style.width=pct(a[k],max)+'%';}const heatSummary=el.querySelector('[data-stat="heat-summary"]');if(heatSummary)heatSummary.textContent=`Chaleur ${Math.round(a.heat)} %${a.tacticalHeld?' · Jauge réservée':''}`;const label=el.querySelector('[data-stat="hp-label"]');if(label)label.textContent=`${Math.ceil(a.hp)} / ${a.maxHp}`;const status=el.querySelector('[data-stat="status"]');if(status)status.textContent=a.hp<=0?'Neutralisé':a.statuses.stasis>0?'Stase · protégé':a.statuses.hacked>0?'Piraté':a.cover?(()=>{const c=getCombatCoverState(battle,a.id);return c.enforced?`Couvert contre ${c.protectedFrom.length}/${c.opponentCount} adversaires`:'À couvert';})():a.boss?'Menace majeure':'';el.classList.toggle('ready',a.atb>=99.999);}}
  if($('#heat-label'))$('#heat-label').textContent=`CHALEUR ${Math.round(actor.heat)} %${battle.vehicleExercise?'':` · MÉDI-GEL ${battle.medigel}`}`;if($('#heat-meter'))$('#heat-meter').style.width=pct(actor.heat,100)+'%';
}
function issueAction(targetId){if(!battle||ui.screen||encounterTransition(battle))return;
  if(ui.coordMode){const order={actorId:ui.actor,actionId:ui.action,targetId};const allowed=getTargetAvailability(battle,order);if(!allowed.ok)return toast(allowed.reason,true);ui.coordOrders=[...ui.coordOrders.filter(item=>item.actorId!==ui.actor),order];renderCombat(true);return;}
  const result=performAction(battle,{actorId:ui.actor,actionId:ui.action,targetId});if(!result.ok)return toast(result.reason,true);ui.selectedTarget=targetId;drainEvents();renderCombat(true);renderHUD();}
function drainEvents(){while(battle&&lastBattleEvent<battle.events.length){const event=battle.events[lastBattleEvent++];if(['action','damage','heal','blocked','resist','status','channelStop','coordinatedCancel'].includes(event.type))world.playEvent(event);if(event.type==='action')audio.play(event);}if(battle)world.setBattle(battle);}
function stepDirection(dt){
  if(!encounterTransition(battle)||ui.screen)return;
  const done=advanceDirection(battle,dt);
  if(done){finishBattle();return;}
  if(!encounterTransition(battle)){
    renderCombat(true);
    renderHUD();
    return;
  }
  const { elapsed, duration, reducedMotion }=battle.staging;
  if(!reducedMotion)$('#battle-ui .enc-cut')?.style.setProperty('--enc-progress',elapsed/duration);
}
function advanceCampaignBattle(dt){
  if(encounterTransition(battle))return stepDirection(dt);
  tickBattle(battle,dt);
  drainEvents();
  if(battle.staging){
    advanceDirection(battle,dt);
    if(battle.winner){renderCombat(true);renderHUD();}
  }else if(battle.winner)finishBattle();
}
function finishBattle(){if(!battle||ui.screen)return;audio.play(battle.winner==='party'?'win':'lose');openScreen(battle.vehicleExercise?'vehicle-exercise-result':battle.winner==='party'?'victory':'defeat');}
function claimVictory(){
  if(!battle||battle.winner!=='party'||!battlePOI)return false;
  const poi=battlePOI,id=poi.id,previousMedigel=state.medigel;
  if(!confrontationWon(state,id,battle))return false;
  state.medigel=battle.medigel;
  const won=poi.resolveCitadelEncounter?winResolveCitadelEncounter(state,id):poi.operationId?finishOperationBattle(state,poi.operationId,poi.stepId,true):winEncounter(state,id);
  if(won===false||won?.ok===false){state.medigel=previousMedigel;return false;}
  const recovering=!battle.staging?.reducedMotion&&battle.actors.some(actor=>actor.id==='shepard'&&actor.hp<=0);
  battle=null;battlePOI=null;world.setBattle(null);world.setCommanderAppearance(state.appearance);syncStoryContext();world.setParty(state.party);
  if(recovering)world.startCommanderRecovery();
  world.setCleared(state.cleared);refreshOperations();$('#battle-ui').innerHTML='';closeScreen();audio.setZone(state.zone);autosave();
  if(showBeneziaDebrief(state,id,{speak,closeScreen}))return true;
  if(poi.resolveCitadelEncounter&&won.nextId){showResolveCitadel(won.nextId);return true;}
  if(id==='eden-prime:encounter-1'){
    if(ashleySupportPending(state))showEdenPrologueAction(EDEN_SUPPORT);
    else speak('Kaidan Alenko','Jenkins n’a pas survécu à la première attaque. Nous avons retrouvé Ashley Williams, isolée de sa garnison. Elle nous accompagnera jusqu’au site de fouilles.',[{label:'Nous devons poursuivre.',run:()=>closeScreen()}],'kaidan');
  }else toast(poi.operationId?'Étape sécurisée · journal mis à jour.':'Secteur sécurisé · progression sauvegardée.');
  return true;
}

document.addEventListener('click',event=>{const button=event.target.closest('[data-do]');if(!button||button.disabled)return;const action=button.dataset.do,id=button.dataset.id;if(isRepeatedConfirmation(event,action))return;audio.unlock();
  if(ui.screen==='title'&&['new','title-settings','manual-saves','credits','production-catalogue','chronicles'].includes(action))titleReturnAction=action;
  switch(action){
    case 'human-nomination':showHumanNomination();break;
    case 'production-catalogue':openProductionArchive('production-catalogue');break;
    case 'production-back':closeProductionArchive();break;
    case 'production-track':case 'production-reset':case 'production-work':case 'production-category':case 'production-priority':
      if(ui.screen==='production-catalogue'){
        Object.assign(productionUI,archiveModule.productionShortcut(action,id));
        renderScreen();
        const target=document.getElementById(['production-reset','production-track'].includes(action)?'production-work':action);
        target?.focus({preventScroll:true});
        target?.closest('.production-filters')?.scrollIntoView({block:'start'});
      }
      break;
    case 'production-page':if(ui.screen==='production-catalogue'){productionUI.page=Number(id);productionUI.recordId=null;renderScreen();$('#production-results')?.scrollIntoView({block:'start'});}break;
    case 'production-record':if(ui.screen==='production-catalogue'){productionUI.recordId=id;$('#production-results').innerHTML=archiveModule.renderProductionResults(productionUI);}break;
    case 'chronicles':openChronicles();break;
    case 'armax':openArmax();break;
    case 'chronicle-back':closeChronicles();break;
    case 'comic-drills':{
      const studio=universeUI.mediaId==='BLA'&&!universeUI.periodId;
      const context=universeContext();
      if(!inChronicles()||chronicleBattle&&!chronicleBattle.winner||!studio&&(!context||!chronicleSession))break;
      import('./comic-atb-ui.js').then(({openComicDrills})=>{
        if(!button.isConnected||!inChronicles()||chronicleBattle&&!chronicleBattle.winner)return;
        openComicDrills({context,studio,trigger:button,currentId:universeUI.comicId,snapshots:chronicleSession?.comicDrills,
          save:record=>{
            if(!chronicleSession||studio||chronicleSession.context.mediaId!==context.mediaId||chronicleSession.context.periodId!==context.periodId)return false;
            const comicDrills={...chronicleSession.comicDrills};
            delete comicDrills[record.id];
            comicDrills[record.id]=record;
            const next={...chronicleSession,comicDrills};
            const saved=universeModules.engine.saveChronicle(localStorage,next);
            if(!saved.ok)return false;
            chronicleSession=next;
            return true;
          }
        });
      }).catch(()=>{if(inChronicles())chronicleFeedback('Impossible d’ouvrir l’exercice de coordination.',true);});
      break;
    }
    case 'field-operation':
      if(inChronicles()&&(!chronicleBattle||chronicleBattle.winner)){
        import('./field-ui.js').then(({openField})=>{
          if(button.isConnected&&inChronicles()&&(!chronicleBattle||chronicleBattle.winner))openField(universeUI,button);
        }).catch(()=>{if(inChronicles()){universeUI.feedback={error:true,text:'Opération indisponible. Vérifiez le chargement du jeu.'};renderScreen();}});
      }
      break;
    case 'universe-tab':if(['references','session','reading','expansion','continuity'].includes(id)&&!(id==='reading'&&chronicleBattle&&!chronicleBattle.winner)){universeUI.tab=id;if(chronicleBattle&&!chronicleBattle.winner)chroniclePaused=true;if(id==='reading'&&chronicleSession&&universeUI.readingId)readChroniclePage();else renderScreen();}break;
    case 'expansion-run':if(universeUI.tab==='expansion')runExpansion();break;
    case 'universe-group':if(['all','actors','equipment','powers','story','fleet','fauna'].includes(id)){universeUI.group=id;universeUI.visibleCount=30;renderScreen();}break;
    case 'universe-record':universeUI.recordId=id;renderScreen();break;
    case 'universe-more':universeUI.visibleCount+=30;renderScreen();break;
    case 'chronicle-start':prepareChronicle();break;
    case 'chronicle-load':loadPreparedChronicle();break;
    case 'chronicle-reading-open':readChroniclePage();break;
    case 'chronicle-page':readChroniclePage(Number(button.dataset.index));break;
    case 'library-entry':case 'library-owner':case 'library-reset':
      if(ui.screen==='chronicles'&&universeUI.mediaId==='LIB'&&universeUI.tab==='reading'){
        const renderer=universeModules.renderer;
        if(renderer.updateLibraryDirectory(renderer.getComicLibraryIndex(),button))audio.play(action==='library-entry'?'library-open':'library-back');
      }
      break;
    case 'comic-library-open':case 'comic-library-resume':case 'comic-library-back':case 'comic-period':case 'comic-related':
      if(ui.screen==='chronicles'&&universeUI.tab==='reading')changeComicContext(action,id);break;
    case 'comic-library-bookmark':
      if(ui.screen==='chronicles'&&universeUI.tab==='reading'&&universeUI.mediaId==='LIB')updateLibrarySettings({type:'bookmark',id});break;
    case 'comic-briefing-open':case 'comic-field-open':
      if(ui.screen==='chronicles'&&universeUI.tab==='reading')openComicActivity(id,action==='comic-field-open');break;
    case 'comic-briefing-back':case 'comic-field-back':
      if(ui.screen==='chronicles'&&universeUI.tab==='reading')closeComicActivity(action==='comic-field-back');break;
    case 'comic-briefing-method':case 'comic-briefing-pick':case 'comic-briefing-optional':case 'comic-briefing-finish':case 'comic-briefing-restart':
      if(ui.screen==='chronicles'&&universeUI.tab==='reading')updateComicActivity(action.slice('comic-briefing-'.length),action==='comic-briefing-pick'&&id!==undefined?Number(id):id,false);break;
    case 'comic-field-route':case 'comic-field-move':case 'comic-field-work':case 'comic-field-guard':case 'comic-field-optional':case 'comic-field-finish':case 'comic-field-restart':
      if(ui.screen==='chronicles'&&universeUI.tab==='reading')updateComicActivity(action.slice('comic-field-'.length),id,true);break;
    case 'chronicle-save':if(chronicleSession){persistChronicle('Chronique enregistrée.');renderScreen();}break;
    case 'chronicle-import':if(!chronicleBattle||chronicleBattle.winner)$('#chronicle-import').click();break;
    case 'chronicle-export':exportChronicle();break;
    case 'chronicle-continuity-import':if(!chronicleBattle||chronicleBattle.winner)$('#chronicle-continuity-import-file').click();break;
    case 'chronicle-continuity-clear':if(chronicleSession&&(!chronicleBattle||chronicleBattle.winner)){universeUI.tab='continuity';acceptChronicle(universeModules.engine.clearChronicleContinuity(chronicleSession),'Bilan de continuité retiré de cette chronique.');}break;
    case 'chronicle-party':if(chronicleSession&&!chronicleBattle){const party=chronicleSession.party.includes(id)?chronicleSession.party.filter(actorId=>actorId!==id):[...chronicleSession.party,id];acceptChronicle(universeModules.engine.setChronicleParty(chronicleSession,party),'Groupe enregistré.');}break;
    case 'chronicle-battle':launchChronicleBattle();break;
    case 'chronicle-actor':if(chronicleBattle?.actors.some(actor=>actor.id===id&&actor.team==='party'&&!isSummon(actor))){universeUI.actorId=id;renderChronicleCombat(true);}break;
    case 'chronicle-action':{if(!chronicleBattle||chroniclePaused)break;const selected=getActions(chronicleBattle,universeUI.actorId).find(action=>action.id===id);if(!selected?.available)break;universeUI.actionId=id;if(['self','allies'].includes(selected.target))issueChronicleAction(universeUI.actorId);else renderChronicleCombat(true);break;}
    case 'chronicle-target':issueChronicleAction(id);break;
    case 'chronicle-pause':chroniclePaused=!chroniclePaused;renderChronicleCombat(true);break;
    case 'chronicle-preparation':chronicleBattle=null;chronicleStamp='';universeUI.feedback=null;renderScreen();document.querySelector('[data-do="chronicle-battle"]')?.focus();break;
    case 'new': ui.form=newCommanderForm();openScreen('new');break;
    case 'class':ui.form.classId=id;renderScreen();break;
    case 'begin':beginGame();break;
    case 'continue':case 'load':continueGame();break;
    case 'close':dismissScreen();break;
    case 'pause':openScreen('pause');break;
    case 'manual-saves':if(!battle&&!ui.busy){ui.manualReturn=ui.screen==='dialogue-break'?'dialogue-break':running?'pause':'title';ui.manualNames={};ui.manualFeedback=null;ui.manualConfirmation=null;openScreen('saves');}break;
    case 'manual-save':requestManualSave(id);break;
    case 'manual-load':loadManualSave(id);break;
    case 'manual-delete':requestManualDelete(id);break;
    case 'manual-confirm':confirmManualAction();break;
    case 'manual-cancel':ui.manualConfirmation=null;ui.manualFeedback=null;renderScreen();break;
    case 'manual-back':ui.manualConfirmation=null;if(ui.manualReturn==='title')returnToTitle();else openScreen(ui.manualReturn);break;
    case 'dossier':if(running)openScreen('dossier');break;
    case 'personal-record':{
      if(ui.screen!=='dossier'||battle||ui.busy)break;
      const previous=ui.previous;
      openPersonalLog(state,Number(id),{speak,autosave,addLog,back:()=>{ui.dialogue=null;openScreen('dossier',previous);}});
      break;
    }
    case 'dossier-back':openScreen(ui.previous==='squad'?'squad':'pause');break;
    case 'journal':if(!battle)openScreen('journal');break;
    case 'journal-tab':if(['missions','assignments','reports','progress'].includes(id)){ui.journalTab=id;renderScreen();$('[data-do="journal-tab"][aria-pressed="true"]')?.focus({preventScroll:true});}break;
    case 'squad':if(!battle){ui.selectedCrew=state.party.slice(1).filter(id=>availableCrew(state).includes(id));openScreen('squad');}break;
    case 'equipment':if(!battle){ui.equipmentActor='shepard';openScreen('equipment');}break;
    case 'customization':openCustomization();break;
    case 'customization-create':if(ui.screen==='new')openCustomization(true);break;
    case 'custom-tab':if(ui.screen==='customization'&&['character','armor','weapons'].includes(id)){ui.customTab=id;ui.customSlot=id==='armor'?'armor':'weapon';ui.customItem=ui.customizationDraft.equipment[ui.customSlot];refreshCustomization();$('.customization-screen .screen-body').scrollTop=0;$('.custom-controls').scrollTop=0;}break;
    case 'custom-slot':if(ui.screen==='customization'&&SLOTS.includes(id)){ui.customSlot=id;ui.customItem=ui.customizationDraft.equipment[id];refreshCustomization();}break;
    case 'custom-detail':if(ui.screen==='customization'&&ui.customTab==='character'){ui.customDetail=!ui.customDetail;refreshCustomization();}break;
    case 'custom-view':if(ui.screen==='customization'&&ui.customPose==='field'&&['front','right','back','left'].includes(id)){ui.customView=id;refreshCustomization();}break;
    case 'custom-pose':if(ui.screen==='customization'&&Object.hasOwn(CUSTOMIZATION_POSES,id)){ui.customPose=id;refreshCustomization();}break;
    case 'custom-compare':if(ui.screen==='customization'){ui.customCompare=!ui.customCompare;refreshCustomization();}break;
    case 'custom-show-all':if(ui.screen==='customization'){ui.customShowAll=!ui.customShowAll;refreshCustomization();}break;
    case 'custom-inspect':if(ui.screen==='customization'){ui.customItem=id;refreshCustomization();}break;
    case 'custom-appearance':if(ui.screen==='customization'&&['male','female'].includes(id)){
      const draft=ui.customizationDraft,oldDefault=initialCustomization(draft.appearance);if(JSON.stringify(draft.customization.face)===JSON.stringify(oldDefault.face))draft.customization.face=initialCustomization(id).face;
      draft.appearance=id;ui.customCompare=false;refreshCustomization();
    }break;
    case 'custom-choice':if(ui.screen==='customization'&&Object.hasOwn(CUSTOMIZATION_FIELDS,button.dataset.field)){
      const [group,key]=button.dataset.field.split('.'),draft=structuredClone(ui.customizationDraft);draft.customization[group][key]=id;
      const result=validateCustomizationDraft(customizationBase(),draft,{inCombat:!!battle});if(result.ok){ui.customizationDraft=draft;ui.customCompare=false;refreshCustomization();}else toast(result.reason,true);
    }break;
    case 'custom-equip':if(ui.screen==='customization'&&Object.hasOwn(ui.customizationDraft.equipment,button.dataset.slot)){
      const result=prepareCustomizationEquipment(customizationBase(),ui.customizationDraft,button.dataset.slot,id||null);if(result.ok){ui.customizationDraft=result.draft;ui.customItem=id||null;ui.customCompare=false;refreshCustomization();}else toast(result.reason,true);
    }break;
    case 'custom-reset':if(ui.screen==='customization'){ui.customizationDraft=createCustomizationDraft(customizationBase());ui.customCompare=false;ui.customItem=null;refreshCustomization();}break;
    case 'custom-cancel':if(ui.screen==='customization')closeCustomization();break;
    case 'custom-apply':applyCustomization();break;
    case 'eq-tab':if(['loadout','inventory','shop','calibrations'].includes(id)){ui.equipmentTab=id;renderScreen();}break;
    case 'eq-actor':ui.equipmentActor=id;renderScreen();break;
    case 'eq-kind':ui.equipmentKind=id;renderScreen();break;
    case 'eq-train':{if(battle||ui.busy)break;const result=trainArmor(state,ui.equipmentActor,button.dataset.weight);toast(result.ok?'Formation d’armure acquise.':result.reason,!result.ok);if(result.ok)autosave();renderScreen();renderHUD();break;}
    case 'eq-equip':case 'eq-unequip':case 'eq-buy':case 'eq-sell':{
      if(battle)break;
      const result=action==='eq-equip'?equipItem(state,ui.equipmentActor,id,button.dataset.slot||undefined):action==='eq-unequip'?unequipItem(state,ui.equipmentActor,id):action==='eq-buy'?buyItem(state,id):sellItem(state,id);
      toast(result.ok?'Dotation mise à jour.':result.reason,!result.ok);
      if(result.ok){
        if(['eq-equip','eq-unequip'].includes(action))world.setPartyMemberWeapon(actorFor(ui.equipmentActor,state));
        autosave();
      }
      renderScreen();break;
    }
    case 'operation-filter':ui.operationFilter=id;renderScreen();break;
    case 'track-campaign':{if(!running||battle||ui.busy)break;const tracked=trackCampaignMilestone(state,id||null);if(!tracked.ok){toast(tracked.reason,true);break;}state.trackedOperation=null;ui.tracked=getTrackedCampaignObjective(state)?.targetPoiId||null;refreshOperations();autosave();renderScreen();renderHUD();break;}
    case 'track-operation':trackCampaignMilestone(state,null);state.trackedOperation=state.trackedOperation===id?null:id;ui.tracked=null;refreshOperations();autosave();renderScreen();renderHUD();break;
    case 'map-filter':ui.mapFilter=id;renderScreen();break;
    case 'equipment-actor':ui.equipmentActor=id;renderScreen();break;
    case 'buy':{const result=buyUpgrade(state,ui.equipmentActor,id);toast(result.ok?'Équipement mis à jour.':result.reason,!result.ok);autosave();renderScreen();break;}
    case 'crew-select':{
      if(ui.screen!=='squad'||battle||ui.busy||state?.zone!=='normandy'||!Object.hasOwn(CREW,id))break;
      const reason=crewUnavailableReason(id);
      if(reason){toast(reason,true);break;}
      if(ui.selectedCrew.includes(id))ui.selectedCrew=ui.selectedCrew.filter(selected=>selected!==id);
      else if(ui.selectedCrew.length<2)ui.selectedCrew.push(id);
      else {toast('Retirez un équipier avant d’en choisir un autre.');break;}
      renderScreen();break;
    }
    case 'crew-confirm':if(ui.screen==='squad'&&!battle&&!ui.busy&&setSquad(state,ui.selectedCrew)){world.setCommanderAppearance(state.appearance);syncStoryContext();world.setParty(state.party);autosave();closeScreen();toast('Commando prêt.');}break;
    case 'map':if(!battle)openScreen(state.zone==='normandy'&&state.flags.briefed?'galaxy':'map');break;
    case 'track':trackCampaignMilestone(state,null);ui.tracked=id;state.trackedOperation=world.getInteractivePOIs().find(p=>p.id===id)?.operationId||null;autosave();closeScreen();toast(`Objectif suivi : ${world.getInteractivePOIs().find(p=>p.id===id)?.label||id}`);break;
    case 'planet':ui.planet=id;renderScreen();break;
    case 'travel':loadZone(id);break;
    case 'interact':interactWithWorld();break;
    case 'codex':openScreen('codex');break;
    case 'horizon-archive':if(running&&!battle)openScreen('horizon-archive');break;
    case 'horizon-kind':if(ui.screen==='horizon-archive'&&['fleet','fauna'].includes(id)){ui.horizonKind=id;ui.horizonRecord=null;renderScreen();}break;
    case 'horizon-record':if(ui.screen==='horizon-archive'){ui.horizonRecord=id;renderScreen();}break;
    case 'conversation':if(state?.zone==='normandy'&&!battle)showConversation(id);break;
    case 'ship-topic':{
      if(ui.screen!=='squad'||battle||ui.busy)break;
      const next=nextShipTopic(state,id);
      if(!next||next.topicId!==button.dataset.topic){renderScreen();break;}
      showConversationTopic(id,next.topicId,true);
      break;
    }
    case 'tali-data':if(ui.screen==='squad'&&!battle&&!ui.busy)openTaliService(state,{speak,openScreen,autosave,addLog,closeScreen,refreshOperations});break;
    case 'wrex-mission':if(ui.screen==='squad'&&!battle&&!ui.busy)openWrexMission(state,{speak,openScreen,autosave,addLog});break;
    case 'asteroid':if(running&&!battle&&!ui.busy&&['galaxy','asteroid'].includes(ui.screen))handleAsteroid(state,ui,id,{openScreen,renderScreen,autosave,addLog,toast});break;
    case 'persuasion-train':if(running&&!battle&&!ui.busy&&ui.screen==='talents'&&ui.talentActor==='shepard'&&trainPersuasion(state,id)){autosave();renderScreen();}break;
    case 'jenkins-service':if(ui.screen==='squad'&&!battle&&!ui.busy)openJenkinsService(state,{speak,openScreen,autosave,addLog});break;
    case 'ship-dispatch':
      if(ui.screen==='squad'&&!battle&&!ui.busy)openShipDispatch(state,{speak,autosave,back:()=>{ui.dialogue=null;openScreen('squad');}});
      break;
    case 'companion-bond':case 'companion-link':{
      if(ui.screen==='squad'&&!battle&&!ui.busy)handleCompanionBond(state,button,{
        speak, openScreen:name=>{ui.dialogue=null;openScreen(name);}, autosave, toast
      });
      break;
    }
    case 'companion-note':{
      if(ui.screen!=='squad'||battle||ui.busy)break;
      const result=changeCompanionNote(state,id,button.dataset.choice);
      if(!result.ok){toast(result.reason,true);break;}
      if(!autosave())toast('Note enregistrée pour cette session. La sauvegarde locale a échoué.',true);
      const scroll=button.closest('.screen-body').scrollTop;
      renderScreen();
      $('#overlay .screen-body').scrollTop=scroll;
      $(`[data-companion-relation="${CSS.escape(id)}"] [data-do="companion-note"]`)?.focus({preventScroll:true});
      break;
    }
    case 'codex-entry':ui.codex=id;renderScreen();break;
    case 'settings':case 'title-settings':openScreen('settings');break;
    case 'save':autosave(true);break;
    case 'export':exportSave();break;
    case 'export-campaign':exportCampaign();break;
    case 'import':$('#save-import').click();break;
    case 'credits':openProductionArchive('credits');break;
    case 'help':openScreen('help');break;
    case 'fullscreen':if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>toast('Le plein écran est indisponible.'));break;
    case 'dialogue-suspend':suspendDialogue();break;
    case 'dialogue-resume':if(ui.screen==='dialogue-break')restoreDialogue();break;
    case 'dialogue-leave':
      if(ui.screen==='dialogue-break'&&state?.dialogueResume){discardDialogue();closeScreen();}
      break;
    case 'dialogue-quit':
    case 'quit':
      if(action==='dialogue-quit'&&(ui.screen!=='dialogue-break'||!state?.dialogueResume))break;
      if(!battle&&!autosave()&&action==='dialogue-quit'){toast('Impossible de sauvegarder. Exportez votre partie avant de quitter.',true);break;}
      battle=null;world.setBattle(null);$('#battle-ui').innerHTML='';running=false;
      launchSettings={...state.settings};
      state=null;
      returnToTitle();
      break;
    case 'dialogue-choice':{
      const choice=ui.dialogue?.choices[Number(button.dataset.index)];
      if(ui.screen!=='dialogue'||choice?.disabled||!choice?.run)break;
      const previous=state?.dialogueResume;
      if(previous&&(choice.conversationBack||choice.replyId==='crew-directory'))discardDialogue();
      choice.run();
      break;
    }
    case 'talents':if(running&&!battle){ui.talentActor='shepard';openScreen('talents');}break;
    case 'talent-actor':if(running&&!battle){ui.talentActor=id;renderScreen();}break;
    case 'talent-buy':if(running&&!battle){const result=trainTalent(state,button.dataset.actor,id);if(!result.ok)toast(result.reason,true);else{autosave();toast('Talent amélioré.');}renderScreen();}break;
    case 'coord-reserve':if(battle&&!ui.screen){const result=reserveTacticalOrder(battle,ui.actor);if(!result.ok)toast(result.reason,true);else toast('Jauge réservée : le temps et les ennemis reprennent.');drainEvents();renderCombat(true);}break;
    case 'coord-release':if(battle&&!ui.screen){releaseTacticalReservations(battle);drainEvents();renderCombat(true);}break;
    case 'coord-start':if(battle&&!ui.screen){ui.coordMode=true;ui.coordOrders=[];renderCombat(true);}break;
    case 'coord-cancel':if(battle)releaseTacticalReservations(battle);ui.coordMode=false;ui.coordOrders=[];renderCombat(true);break;
    case 'coord-remove':ui.coordOrders=ui.coordOrders.filter(order=>order.actorId!==id);renderCombat(true);break;
    case 'coord-execute':if(battle&&!ui.screen){const result=performCoordinatedOrder(battle,{orders:ui.coordOrders});if(!result.ok)toast(result.reason,true);else{ui.coordMode=false;ui.coordOrders=[];drainEvents();}renderCombat(true);renderHUD();}break;
    case 'battle-actor':ui.actor=id;renderCombat(true);break;
    case 'battle-action':ui.action=id;{const a=ACTIONS[id];if(a.target==='self'||a.target==='allies')issueAction(ui.actor);else renderCombat(true);}break;
    case 'battle-target':issueAction(id);break;
    case 'vehicle-exercise':startVehicleExercise();break;
    case 'vehicle-exercise-exit':stopVehicleExercise();break;
    case 'enc-skip':stepDirection(battle?.staging?.duration);break;
    case 'claim-victory':claimVictory();break;
    case 'battle-retreat':if(!ui.screen)requestRetreat();break;
    case 'retry':{const p=battlePOI;battle=null;world.setBattle(null);closeScreen();startEncounter(p);break;}
    case 'return-normandy':loadZone('normandy');break;
  }
});
document.addEventListener('input',e=>{if(e.target.id==='production-search'&&ui.screen==='production-catalogue'){productionUI.query=e.target.value;productionUI.page=0;productionUI.recordId=null;$('#production-results').innerHTML=archiveModule.renderProductionResults(productionUI);}if(e.target.id==='universe-search'&&ui.screen==='chronicles'){universeUI.query=e.target.value;universeUI.visibleCount=30;chronicleView=universeView();$('#universe-results').innerHTML=universeModules.renderer.renderUniverseReferenceResults(chronicleView,universeUI,{esc});}if(e.target.id==='codex-search'){ui.codexQuery=e.target.value;$('#codex-results').innerHTML=codexContents();}if(e.target.dataset.manualName)ui.manualNames[e.target.dataset.manualName]=e.target.value;if(e.target.id==='commander-name')ui.form.name=e.target.value;if(e.target.id==='volume-setting'){activeSettings().volume=Number(e.target.value);applySettings();}});
document.addEventListener('toggle',event=>{
  const section=event.target;
  if(ui.screen==='chronicles'&&section.isConnected&&section.matches?.('details[data-library-directory]')){
    audio.play(section.open?'library-open':'library-back');
  }
  if(ui.screen==='chronicles'&&universeUI.tab==='reading'&&universeUI.mediaId==='LIB'
    &&section.isConnected&&section.matches?.('details[data-library-section]')){
    updateLibrarySettings({type:'section',id:section.dataset.librarySection,value:section.open},false);
  }
},true);
document.addEventListener('change',e=>{
  const {id,value,checked}=e.target;
  if(e.target.dataset.productionFilter&&['production-catalogue','credits'].includes(ui.screen)){productionUI[e.target.dataset.productionFilter]=value;productionUI.page=0;productionUI.recordId=null;renderScreen();document.getElementById(id)?.focus({preventScroll:true});return;}
  if(ui.screen==='chronicles'){
    if(universeUI.mediaId==='LIB'&&universeUI.tab==='reading'){
      if(['ld-section','ld-volume','ld-order','ld-nature'].includes(id)){
        const renderer=universeModules.renderer;
        if(renderer.updateLibraryDirectory(renderer.getComicLibraryIndex(),e.target))audio.play('ui');
        return;
      }
      if(id==='comic-library-sort'){updateLibrarySettings({type:'sort',value});return;}
      if(e.target.matches('[data-library-consultation]')){
        const target=e.target.dataset.id;
        updateLibrarySettings({type:'consultation',id:target,value});
        $(`[data-library-consultation][data-id="${CSS.escape(target)}"]`)?.focus({preventScroll:true});
        return;
      }
    }
    const expansionFields={'expansion-batch':'expansionBatch','expansion-mode':'expansionMode','expansion-record':'expansionId','expansion-seed':'expansionSeed','expansion-difficulty':'expansionDifficulty','expansion-edition':'expansionEdition'};
    if(Object.hasOwn(expansionFields,id)){
      const field=expansionFields[id];universeUI[field]=id==='expansion-seed'?Number(value):value;expansionResult=null;renderScreen();
      document.getElementById(id)?.focus({preventScroll:true});return;
    }
    if(id==='chronicle-media'){const work=universeModules.data.UNIVERSE_WORKS.find(item=>item.id===value);resetChronicleContext(value,work?.periods.length===1?work.periods[0].id:'');return;}
    if(id==='chronicle-period'){resetChronicleContext(universeUI.mediaId,value);return;}
    if(id==='chronicle-tempo'){if(setChronicleTempo(chronicleBattle,value))renderChronicleCombat(true);return;}
    if(id==='chronicle-mode'){if(setBattleMode(chronicleBattle,value))renderChronicleCombat(true);return;}
    if(id==='chronicle-scenario'){universeUI.scenarioId=value;if(chronicleSession)acceptChronicle(universeModules.engine.selectChronicleScenario(chronicleSession,value),'Essai sélectionné.');else renderScreen();return;}
    if(id==='chronicle-reading'&&!(chronicleBattle&&!chronicleBattle.winner)){universeUI.readingId=value;readChroniclePage();return;}
    if(e.target.matches('[data-chronicle-build]')&&chronicleSession&&!chronicleBattle){const result=universeModules.engine.setChronicleBuild(chronicleSession,e.target.dataset.actorId,value);acceptChronicle(result,result.clearedEquipment?.length?'Profil enregistré · équipements incompatibles retirés.':'Profil enregistré.');return;}
    if(e.target.matches('[data-chronicle-ammo-mode]')&&chronicleSession&&!chronicleBattle){acceptChronicle(universeModules.engine.setChronicleAmmoMode(chronicleSession,e.target.dataset.actorId,value||null),'Mode de munitions enregistré.');return;}
    if(e.target.matches('[data-chronicle-gear]')&&chronicleSession&&!chronicleBattle){acceptChronicle(universeModules.engine.equipChronicle(chronicleSession,e.target.dataset.actorId,value||null,e.target.dataset.slot),'Dotation enregistrée.');return;}
  }
  if(e.target.matches('[data-eq-slot-selector]')){ui.equipmentSlots[`${ui.equipmentActor}:${e.target.dataset.item}`]=value;renderScreen();return;}if(id==='new-difficulty')ui.form.difficulty=value;if(id==='new-mode')ui.form.mode=value;
  const commanderFields={'new-appearance':['appearance',COMMANDER_APPEARANCES],'new-origin':['origin',ORIGINS],'new-profile':['psychologicalProfile',PSYCHOLOGICAL_PROFILES]};
  if(commanderFields[id]){const [field,choices]=commanderFields[id];if(Object.hasOwn(choices,value)){ui.form[field]=value;const description=document.getElementById(`${id}-description`);if(description)description.textContent=choices[value].description;if(id==='new-appearance'){const portrait=$('#commander-preview');portrait.style.cssText=ui.form.customization||value==='female'?'background-image:none':portraitStyle('shepard',value);portrait.innerHTML=ui.form.customization?customizationFaceSVG({appearance:value,customization:ui.form.customization},'creation-face'):commanderArt(value);portrait.setAttribute('aria-label',choices[value].name);}}}
  if(id==='custom-weapon-filter'&&ui.screen==='customization'){ui.customWeaponFilter=value;refreshCustomization();$('#custom-weapon-filter')?.focus({preventScroll:true});}

  const booleanSettings={'sound-setting':'sound','motion-setting':'reducedMotion','text-setting':'largeText'};
  if(Object.hasOwn(booleanSettings,id))activeSettings()[booleanSettings[id]]=checked;
  else if(running&&id==='mode-setting'){state.mode=value;if(battle)battle.mode=value;}
  else if(running&&id==='difficulty-setting')state.difficulty=value;
  else if(id!=='volume-setting')return;
  applySettings();
  if(running)autosave();
});
$('#save-import').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(file.size>2000000)return toast('Fichier de sauvegarde trop volumineux.',true);try{const result=inspectSave(await file.text());if(!result.ok)return toast(result.reason,true);const saved=saveTo(localStorage,result.state);continueGame(result.state);toast(saved?'Sauvegarde importée.':'Partie chargée, mais le stockage local est indisponible.',!saved);}catch{toast('Le fichier de sauvegarde ne peut pas être lu.',true);}});
$('#chronicle-import').addEventListener('change',async event=>{
  const file=event.target.files?.[0];event.target.value='';if(!file||ui.screen!=='chronicles'||chronicleBattle&&!chronicleBattle.winner)return;
  if(file.size>2000000)return chronicleFeedback('Le fichier de chronique est trop volumineux.',true);
  try{
    const imported=universeModules.engine.decodeChronicle(await file.text());
    if(!imported)return chronicleFeedback('Ce fichier n’est pas une chronique valide.',true);
    if(ui.screen!=='chronicles')return;
    expansionResult=null;universeUI.expansionId=null;universeUI.expansionEdition='standard';
    universeUI.mediaId=imported.context.mediaId;universeUI.periodId=imported.context.periodId;universeUI.scenarioId=imported.scenarioId||'';universeUI.query='';universeUI.recordId=null;universeUI.visibleCount=30;universeUI.readingId=null;universeUI.comicId=null;universeUI.comicFieldId=null;
    const hasComicActivity=Object.keys(imported.comicProgress||{}).length||Object.keys(imported.comicFields||{}).length||Object.keys(imported.comicDrills||{}).length;
    universeUI.tab=hasComicActivity?'reading':imported.scenarioId?'session':universeModules.engine.listChronicleReadings(imported.context).length?'reading':'references';
    acceptChronicle({ok:true,session:imported},'Chronique importée.');
  }catch{chronicleFeedback('Impossible de lire ce fichier de chronique.',true);}
});
$('#chronicle-continuity-import-file').addEventListener('change',async event=>{
  const file=event.target.files?.[0];event.target.value='';
  if(!file||ui.screen!=='chronicles'||chronicleBattle&&!chronicleBattle.winner)return;
  if(file.size>2000000)return chronicleFeedback('Le bilan de fin ME1 est trop volumineux.',true);
  const context=universeContext(),previousSession=chronicleSession;
  try{
    const raw=await file.text();
    if(ui.screen!=='chronicles'||chronicleBattle&&!chronicleBattle.winner||chronicleSession!==previousSession||JSON.stringify(universeContext())!==JSON.stringify(context))return;
    const candidate=previousSession||universeModules.engine.createChronicle(context);
    const result=universeModules.engine.importChronicleContinuity(candidate,raw);
    if(!result.ok)return chronicleFeedback(result.reason,true);
    universeUI.tab='continuity';acceptChronicle(result,'Bilan de fin ME1 importé dans cette chronique uniquement.');
  }catch{chronicleFeedback('Impossible de lire ce bilan de fin ME1.',true);}
});

function exportCampaign(){if(!state||battle)return;const encoded=encodeCampaignExport(state);if(!encoded)return toast('Terminez la campagne pour exporter son bilan de fin.',true);const url=URL.createObjectURL(new Blob([encoded],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='Relay_Chronicles_Bilan_ME1.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportSave(){if(!state||battle)return;const blob=new Blob([encodeSave(state)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Relay_Chronicles_Sauvegarde.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.addEventListener('keydown',e=>{if(expeditionActive||ui.screen==='armax')return;if(ui.screen==='customization'){
  if(e.code==='Escape'){e.preventDefault();closeCustomization();return;}
  if(e.code==='Tab'){const focusable=[...document.querySelectorAll('.customization-screen button:not(:disabled),.customization-screen select,.customization-screen input,.customization-screen summary')].filter(element=>element.getClientRects().length);const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
  return;
}
  if(e.code==='Escape'){
    // Let native select and input editing keep their own Escape behavior in-game.
    if(running&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    e.preventDefault();
    if(ui.screen)dismissScreen();else if(running&&!ui.busy)openScreen('pause');
    return;
  }
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||!running||ui.screen||ui.busy)return;
  if(encounterTransition(battle)){
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)stepDirection(battle.staging.duration);}
    return;
  }
  if(battle){if(['Digit1','Digit2','Digit3'].includes(e.code)){ui.actor=battle.actors.filter(a=>a.team==='party')[Number(e.code.slice(-1))-1]?.id||ui.actor;renderCombat(true);}if(e.code==='Space'){e.preventDefault();const ready=battle.actors.find(a=>a.team==='party'&&getActions(battle,a.id).some(x=>x.id==='shoot'&&x.available));if(ready){ui.actor=ready.id;ui.action='shoot';const target=battle.actors.find(a=>a.team==='enemy'&&a.hp>0&&!a.statuses.stasis);if(target)issueAction(target.id);}}return;}
  const shortcuts={KeyJ:'journal',KeyC:'squad',KeyI:'equipment',KeyM:'map',KeyG:'galaxy'};
  if(e.code==='KeyE'){e.preventDefault();if(!e.repeat)interactWithWorld();}else if(shortcuts[e.code]){e.preventDefault();const next=shortcuts[e.code];if(next==='galaxy'&&(state.zone!=='normandy'||!state.flags.briefed))return toast('La carte galactique se consulte au Normandy après le briefing.');if(next==='squad')ui.selectedCrew=state.party.slice(1).filter(id=>availableCrew(state).includes(id));if(next==='equipment')ui.equipmentActor='shepard';openScreen(next);}
});
document.addEventListener('pointerdown',e=>{const button=e.target.closest('[data-key]'),key=button?.dataset.key;if(key&&running&&!battle&&!ui.screen&&!ui.busy){e.preventDefault();touchKeys.set(e.pointerId,key);world.keys.add(key);button.setPointerCapture?.(e.pointerId);}});
function releaseTouch(event){
  if(event){const key=touchKeys.get(event.pointerId);touchKeys.delete(event.pointerId);if(key&&![...touchKeys.values()].includes(key))world.keys.delete(key);}
  else{for(const key of touchKeys.values())world.keys.delete(key);touchKeys.clear();}
}
document.addEventListener('pointerup',releaseTouch);document.addEventListener('pointercancel',releaseTouch);
function clearActiveInput(){releaseTouch();world.keys.clear();world.gamepadInput={right:0,forward:0,sprint:false};world.targetPath=null;world.pendingPOI=null;controls?.reset();}
function pauseForInterruption(){clearActiveInput();simulationClock.reset(performance.now());if(inChronicles()&&chronicleBattle){chroniclePaused=true;renderChronicleCombat(true);}if(running&&!ui.screen)openScreen('pause');}
window.addEventListener('blur',()=>{focusSuspended=true;pauseForInterruption();});
window.addEventListener('focus',()=>{focusSuspended=false;simulationClock.reset(performance.now());clearActiveInput();});
window.addEventListener('beforeunload',()=>{if(running&&!battle)autosave();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){focusSuspended=true;pauseForInterruption();}else{focusSuspended=!document.hasFocus();simulationClock.reset(performance.now());clearActiveInput();}});
// Static menus freeze the scene clock. Keep the DOM and input responsive
// without submitting the same 3D view on every display refresh.
let lastBackdrop=-Infinity,backdropScreen=null;
function frame(now){
  if(expeditionActive||ui.screen==='armax'){simulationClock.reset(now);lastFrame=now;requestAnimationFrame(frame);return;}
  controls?.update(now);
  const uiElapsed=Math.min(.25,Math.max(0,(now-lastFrame)/1000));lastFrame=now;
  const foreground=!document.hidden&&!focusSuspended&&!ui.busy;
  const campaignActive=foreground&&running&&!ui.screen;
  const chronicleActive=foreground&&inChronicles()&&chronicleBattle&&!chroniclePaused&&!chronicleFinished;
  const batch=simulationClock.advance(now,{suspended:!campaignActive&&!chronicleActive});
  if(batch.interrupted){clearActiveInput();simulationClock.reset(now);}
  for(let index=0;index<batch.steps;index++){
    const dt=batch.stepSeconds;
    if(running&&!ui.screen&&!ui.busy){
      state.playedSeconds+=dt;advanceMissionClock(dt);
      if(encounterRecovery)encounterRecovery=advanceEncounterRecovery(encounterRecovery,dt,{exploring:!battle});
      if(battle)advanceCampaignBattle(dt);
    }
    updateExplorationBanter(dt,foreground&&running&&!ui.screen&&!ui.busy&&!battle&&!inChronicles());
    advanceChronicle(dt);
    world.update(running&&!ui.screen&&!ui.busy?dt:0,{render:index===batch.steps-1});
  }
  if(batch.steps===0&&(!ui.screen||backdropScreen!==ui.screen||now-lastBackdrop>=250)){
    world.update(0);
    lastBackdrop=now;
  }
  backdropScreen=ui.screen;
  uiAccumulator+=uiElapsed;saveAccumulator+=batch.elapsed;
  if(uiAccumulator>.16){uiAccumulator=0;if(inChronicles())renderChronicleCombat();else if(running){renderHUD();if(battle)renderCombat();}}
  if(saveAccumulator>25){saveAccumulator=0;if(running&&!ui.screen&&!battle)autosave();}
  requestAnimationFrame(frame);
}
controls=createGamepadControls({
  getMode:()=>document.hidden||!!document.querySelector('.field-window[open],.drill-window[open]')||focusSuspended||ui.busy||['armax','armax-loading'].includes(ui.screen)?'blocked':ui.screen?'menu':battle?'combat':running?'explore':'menu',
  getFocusRoot:()=>ui.screen?$('#overlay'):battle?$('#battle-ui'):$('#hud'),
  onMove:input=>{world.gamepadInput=input;},onInteract:()=>interactWithWorld(),
  onPause:()=>{if(ui.screen==='dialogue-break')return restoreDialogue();if(ui.screen==='dialogue'&&state?.dialogueResume)return suspendDialogue();if(inChronicles()&&chronicleBattle){chroniclePaused=!chroniclePaused;renderChronicleCombat(true);return;}if(!running)return;if(ui.screen==='pause')closeScreen();else if(!ui.screen)openScreen('pause');},
  onBack:()=>{if(ui.screen)dismissScreen();else if(running&&!ui.busy)openScreen('pause');},
  onSquad:delta=>{if(!battle||ui.screen||encounterTransition(battle))return;const party=battle.actors.filter(a=>a.team==='party'&&a.hp>0),index=party.findIndex(a=>a.id===ui.actor);ui.actor=party[(index+delta+party.length)%party.length]?.id||ui.actor;renderCombat(true);},
  onQuickAction:()=>{if(!battle||ui.screen)return;if(encounterTransition(battle))return stepDirection(battle.staging.duration);const actor=battle.actors.find(a=>a.team==='party'&&getActions(battle,a.id).some(action=>action.id==='shoot'&&action.available));const target=battle.actors.find(a=>a.team==='enemy'&&a.hp>0&&!a.bossPhaseRetired&&!a.statuses.stasis);if(actor&&target){ui.actor=actor.id;ui.action='shoot';issueAction(target.id);}},
  onShortcut:name=>{if(running&&!battle&&!ui.screen&&['journal','map'].includes(name))openScreen(name);},
});
renderScreen();requestAnimationFrame(frame);
// A test-only harness is excluded from production builds by Vite.
if(import.meta.env.DEV&&new URLSearchParams(location.search).has('qa')){
  // Legacy simulation drivers need an immediate ATB clock. Scene checks opt
  // into advancing the two transitions separately, one battle at a time.
  let stagedTest=null;
  const stageStep=(dt,render=true)=>{
    if(!battle?.staging||ui.screen||!Number.isFinite(dt)||dt<0)return;
    stagedTest=battle;
    stepDirection(dt);
    world.update(dt,{render});
  };
  const testBattleStep=dt=>{
    if(!battle||ui.screen)return;
    if(stagedTest!==battle && battle.staging?.phase==='entry')stepDirection(1.2);
    if(encounterTransition(battle) && stagedTest===battle)return;
    advanceCampaignBattle(dt);
    if(stagedTest!==battle && battle.winner && battle.staging)stepDirection(1.1);
  };
  window.__RELAY_TEST__={getState:()=>state,getBattle:()=>battle,getChronicle:()=>chronicleSession?structuredClone(chronicleSession):null,getChronicleBattle:()=>{if(!chronicleBattle)return null;const {_rng,...data}=chronicleBattle;return structuredClone(data);},chronicleStep:dt=>{if(Number.isFinite(dt)&&dt>0){advanceChronicle(Math.min(dt,60));renderChronicleCombat();}},chronicleAction:args=>{if(!args||typeof args!=='object'||!chronicleBattle)return {ok:false};universeUI.actorId=args.actorId;universeUI.actionId=args.actionId;return issueChronicleAction(args.targetId);},getWorld:()=>world,getUI:()=>ui,begin:(options={})=>{ui.form={...ui.form,...options};beginGame();},close:()=>closeScreen(),interact:id=>interactPOI(world.getInteractivePOIs().find(p=>p.id===id)),startBattle:id=>startEncounter(world.getInteractivePOIs().find(p=>p.id===id)),travel:zone=>loadZone(zone),step:testBattleStep,stageStep,action:args=>{const r=performAction(battle,args);drainEvents();renderCombat(true);return r;},claim:()=>claimVictory(),ready:()=>finishObjective(),render:()=>{renderHUD();renderScreen();},snapshot:()=>({zone:state?.zone,screen:ui.screen,actors:battle?.actors.map(a=>({id:a.id,hp:a.hp,atb:a.atb})),renderer:{calls:world.renderer.info.render.calls,triangles:world.renderer.info.render.triangles}})};
}
