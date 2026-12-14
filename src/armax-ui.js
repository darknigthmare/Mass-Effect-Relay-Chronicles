import { createSimulationClock } from './simulation-clock.js';
import { ARMAX_FIGHTERS, ARMAX_STAGES, ARMAX_COMMANDS } from './armax-data.js';
import { createArmaxOpponent } from './armax-difficulty.js';
import { armaxDecisions } from './armax-decisions.js';
import {
  chooseArmaxOutcome,
  armaxCampaignEncounter,
  beginArmaxCampaignBattle,
  commitArmaxCampaignResult,
  armaxCampaignEnding,
  loadArmaxCampaign,
  saveArmaxCampaign,
} from './armax-campaign.js';
import {
  createArmaxMatch,
  stepArmaxMatch,
  pauseArmaxMatch,
  nextArmaxRound,
  requestArmaxFinisher,
  skipArmaxFinisher,
} from './armax-engine.js';
import './armax-ui.css';
import './armax-guide.css';
import { proofArt } from './armax-fx.js';
import { createArmaxAudio } from './armax-audio.js';
import { createLocalOpponent, localKeyGuide, teamOrder } from './armax-local.js';

import { loadArmaxView } from './armax-view-loader.js';
import { mountArmaxGamepad } from './armax-gamepad.js';
import { armaxRepertoire, armaxResourceLabel } from './armax-moves.js';
import { guideMarkup, esc } from './armax-guide.js';
import { lobbyMarkup, refreshDuel, selectedDuel, newRoute, newRush, newTournament } from './armax-lobby.js';
import { createMotionBuffer, practiceLabel } from './armax-practice.js';
import {
  loadArmaxTournament,
  saveArmaxTournament,
  redrawArmaxTournament,
  forfeitArmaxTournament,
  beginArmaxTournamentBattle,
  armaxTournamentEncounter,
  commitArmaxTournamentResult,
  cancelArmaxTournamentBattle,
} from './armax-tournament.js';
import { armaxTournamentMarkup } from './armax-tournament-ui.js';
import './armax-tournament.css';
import { createPracticeSession, practiceMarkup } from './armax-practice-ui.js';
import './armax-practice.css';
import {
  teamModeOf,
  selectedPartners,
  teamMarkup,
  teamHudStamp,
  paintTeamHud,
  teamButtons,
  teamKeys,
  teamControls,
} from './armax-team-ui.js';
import './armax-team.css';
import { createChallenge, stepChallenge, challenges } from './armax-challenges.js';
import { challengeMarkup, challengeMarkers, challengeResult, paintChallenge } from './armax-challenge-ui.js';
import './armax-challenges.css';
import { canTeamFinish } from './armax-team.js';
import { createArmaxRecorder } from './armax-replay.js';
import { mountArmaxReplay } from './armax-replay-ui.js';
import './armax-replay.css';
import {
  armaxRushEncounter,
  beginArmaxRushBattle,
  prepareArmaxRushRound,
  commitArmaxRushResult,
  loadArmaxRush,
  saveArmaxRush,
  parseArmaxRushSave,
} from './armax-rush.js';
import { rushDefenseHint } from './armax-rush-defense.js';
import { armaxRushMarkup } from './armax-rush-ui.js';
import './armax-rush.css';
import { mountArmaxArchive } from './armax-archive.js';
import './armax-archive.css';

const advancedCommands = { ...ARMAX_COMMANDS, KeyP: 'S2', KeyG: 'S3', KeyH: 'S4' };
const inputMap = {
  ArrowLeft: 'left',
  KeyA: 'left',
  KeyQ: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowDown: 'down',
  KeyS: 'down',
  ShiftLeft: 'guard',
  ShiftRight: 'guard',
};
const jumpKeys = ['ArrowUp', 'KeyW', 'KeyZ', 'Space'];
const percent = (value, max) => Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));

export function mountArmax(root, { onExit, audio, baseUrl = import.meta.env.BASE_URL } = {}) {
  const scope = new AbortController(),
    clock = createSimulationClock(),
    heldKeys = new Set(),
    heldPointers = new Map();
  let mode = 'lobby',
    disposed = false,
    generation = 0,
    state = null,
    view = null,
    attack = null,
    teamCommand = null,
    jump = false,
    hudStamp = '',
    notice = '',
    activeCampaign = null,
    campaignToken = null,
    sessionEncounter = null;
  let storage = null;
  try {
    storage = window.localStorage;
  } catch {
    /* Private mode can deny storage; combat remains available. */
  }
  const selection = {
    player: ARMAX_FIGHTERS[0].id,
    opponent: ARMAX_FIGHTERS[1].id,
    stage: ARMAX_STAGES[0].id,
    mode: 'cpu',
    difficulty: 'standard',
    dummy: 'idle',
    challenge: challenges[0].id,
    teamMode: 'solo',
    partner: ARMAX_FIGHTERS[2].id,
    rivalPartner: ARMAX_FIGHTERS[3].id,
    tournamentSize: '8',
    rushSize: '5',
    rules: 'classic',
  };
  const byId = (id) => ARMAX_FIGHTERS.find((item) => item.id === id);
  const motion = createMotionBuffer();
  const local = createLocalOpponent();
  const sounds = createArmaxAudio(audio);
  let tape, opponentInput, tournament, tournamentToken, memorySave;
  let challenge;
  let replay,
    recorder,
    lastReplay,
    replayReady = false;
  let rush, rushToken, rushSave, closeArchive;
  const savedRush = () => (rushSave ? parseArmaxRushSave(rushSave) : loadArmaxRush(storage));
  function checkpointRush() {
    rushSave = JSON.stringify(rush);
    if (!saveArmaxRush(storage, rush)) notice = 'Stockage indisponible. Cette série sera perdue en quittant Armax.';
  }
  const pad = mountArmaxGamepad(root, { getMode: () => mode, getState: () => state, pause });
  function checkpoint() {
    memorySave = structuredClone(activeCampaign);
    if (!saveArmaxCampaign(storage, activeCampaign))
      notice = 'Stockage indisponible. Cette route sera perdue en quittant Armax.';
  }
  const savedRoute = () => memorySave ?? loadArmaxCampaign(storage);
  function clearInput() {
    heldKeys.clear();
    heldPointers.clear();
    teamCommand = null;
    attack = null;
    jump = false;
    pad.reset();
    local.reset();
    motion.clear();
  }
  function focus(selector) {
    root.querySelector(selector)?.focus({ preventScroll: true });
  }
  function leaveDuel(nextMode) {
    generation++;
    closeArchive?.();
    closeArchive = null;
    replay?.dispose();
    replay = recorder = challenge = null;
    replayReady = false;
    sounds.reset();
    view?.dispose();
    view = null;
    state = null;
    mode = nextMode;
    clearInput();
  }
  function lobby() {
    leaveDuel('lobby');
    activeCampaign = null;
    campaignToken = null;
    sessionEncounter = null;
    tournament = null;
    tournamentToken = null;
    rush = null;
    rushToken = null;
    tape = null;
    opponentInput = null;
    root.innerHTML = lobbyMarkup(selection, savedRoute(), notice, {
      replay: lastReplay,
      rush: savedRush(),
      tournament: loadArmaxTournament(storage),
    });
    refreshDuel(root, selection, baseUrl);
    focus('select[name="player"]');
  }
  function showTournament() {
    leaveDuel('tournament');
    root.innerHTML = armaxTournamentMarkup(tournament, notice, baseUrl);
    focus(tournament.status === 'ready' ? '[data-armax="tournament-fight"]' : '[data-armax="selection"]');
  }
  function showRush() {
    leaveDuel('rush');
    root.innerHTML = armaxRushMarkup(rush, notice, baseUrl);
    focus(rush.status === 'ready' ? '[data-armax="rush-fight"]' : '[data-armax="selection"]');
  }
  function restoreEvent(type) {
    const saved = type === 'rush' ? savedRush() : loadArmaxTournament(storage);
    if (!saved) {
      notice = 'Cette sauvegarde n’est plus disponible.';
      return lobby();
    }
    notice = '';
    selection.mode = type;
    selection.player = saved.fighterId;
    selection.rules = saved.repertoire ? 'repertoire' : 'classic';
    selection[type + 'Size'] = String(saved.size);
    if (type === 'rush') {
      rush = saved;
      return showRush();
    }
    tournament = saved;
    showTournament();
  }
  let guideSeat = 0;
  function guide(open, seat = 0) {
    if (open) {
      clearInput();
      const opponent = state ? null : selectedDuel(selection).opponent;
      const fighter = state?.players[seat].profile ?? (seat ? opponent : byId(selection.player));
      const partner = state ? state.teams?.[seat].partner.profile : selectedPartners(selection, opponent)[seat];
      guideSeat = seat;
      // Keep the paused WebGL canvas and current options alive behind the guide.
      root.firstElementChild.inert = true;
      mode = 'guide';
      root.insertAdjacentHTML(
        'afterbegin',
        guideMarkup(
          fighter,
          selection.rules === 'repertoire',
          baseUrl,
          seat,
          selection.mode === 'local',
          teamModeOf(selection),
          partner,
          selection.mode === 'training',
        ),
      );
      focus('[data-armax="guide-close"]');
    } else {
      root.querySelector('.armax-guide').remove();
      root.firstElementChild.inert = false;
      mode = state ? 'match' : 'lobby';
      focus(guideSeat ? '[data-armax="guide-p2"]' : '[data-armax="guide"]');
    }
  }
  function showCampaignScene() {
    if (!activeCampaign) return;
    leaveDuel('story');
    const fighter = byId(activeCampaign.fighterId),
      ending = armaxCampaignEnding(activeCampaign),
      encounter = armaxCampaignEncounter(activeCampaign),
      stage = ARMAX_STAGES.find((item) => item.id === (encounter?.stageId || 'nacre_stage_20'));
    const choices = armaxDecisions(fighter.id);
    const decision = choices.find((item) => item.id === activeCampaign.decision);
    const pending = ending && !decision;
    const paragraphs = !ending
      ? encounter.paragraphs
      : decision
        ? [decision.outcome, ending]
        : [
            'La dernière liaison est ouverte. Votre décision sera inscrite dans cette route de Nacre. Elle ne changera pas la campagne principale.',
          ];
    root.innerHTML = `<section class="armax-screen armax-story" role="dialog" aria-modal="true" aria-label="Route personnelle de Nacre"><header class="armax-header"><div><p class="armax-eyebrow">ROUTE PERSONNELLE · ${activeCampaign.index}/8 COMBATS ACHEVÉS</p><h1>${esc(fighter.name)}</h1></div><nav><button class="secondary" data-armax="selection">Sélection</button><button class="secondary" data-armax="exit">Retour</button></nav></header>
      <div class="armax-story-layout"><article>${decision ? `<div class="armax-confirmed">${proofArt ? `<img alt="" src="${esc(baseUrl + proofArt.sprite)}">` : ''}<span>Décision consignée dans la route</span></div>` : ''}<p class="armax-kicker">${ending ? 'CONCLUSION LOCALE' : `ÉTAPE ${activeCampaign.index + 1} · ${esc(stage.name)}`}</p><h2>${pending ? 'Quelle décision prendre ?' : decision ? esc(decision.label) : esc(encounter.title)}</h2>${paragraphs.map((text) => `<p>${esc(text)}</p>`).join('')}
      ${pending ? choices.map((item) => `<button class="secondary" data-decision="${item.id}">${esc(item.label)}</button>`).join('') : ending ? '<p class="armax-prototype">Huit duels achevés. Cette branche concerne l’incident de Nacre ; elle ne modifie aucune décision de la campagne principale.</p><button class="primary" data-armax="selection">Revenir à la sélection</button>' : `<p class="armax-prototype">${esc(encounter.scope)} ${encounter.opponent.encounter ? 'Une manche de 99 secondes ; attaques annoncées et récupération vulnérable.' : 'Deux manches gagnantes ; duel non létal.'}</p><button class="primary" data-armax="campaign-fight"${encounter.opponent.assetAvailable === false ? ' disabled' : ''}>Engager le combat ${activeCampaign.index + 1}/8</button>${encounter.opponent.assetAvailable === false ? '<p class="armax-message">Le visuel propre de cet adversaire reste en production. Le point de contrôle est conservé.</p>' : ''}`}
      ${notice ? `<p class="armax-message">${esc(notice)}</p>` : ''}</article><figure><img src="${esc(baseUrl + stage.image)}" alt="${esc(stage.name)}"><figcaption>${esc(stage.name)} · décor de la route</figcaption></figure></div></section>`;
    focus(pending ? '[data-decision]' : ending ? '[data-armax="selection"]' : '[data-armax="campaign-fight"]');
  }
  function matchMarkup(stage) {
    return `<section class="armax-screen armax-match${state.mode === 'local' ? ' armax-local' : ''}${state.teams ? ' armax-team' : ''}" role="dialog" aria-modal="true" aria-label="Duel Armax"${challenge ? ` data-challenge="${challenge.spec.id}"` : ''}>
      <header class="armax-header">
      <div>
      <p class="armax-eyebrow">ARMAX RELAY CLASH · NACRE</p><h1>${esc(stage.name)}</h1></div>
      <nav>
      <button class="secondary" data-armax="pause">Pause</button>
      <button class="secondary" data-armax="selection">Sélection</button>
      <button class="secondary" data-armax="exit">Retour</button></nav></header>
      ${challenge ? challengeMarkup(challenge) : ''}
      <div class="armax-hud">${[0, 1]
        .map(
          (i) => `<div class="armax-health armax-p${i}" data-player="${i}">
      <div class="armax-name"><strong>${state.mode === 'local' ? 'J' + (i + 1) + ' · ' : ''}${esc(state.players[i].profile.name)}</strong><span data-wins="${i}">○ ○</span></div>
      <div class="armax-bar armax-life"><i data-life="${i}"></i></div>
      <div class="armax-values"><span data-hp="${i}"></span><span data-shield-value="${i}"></span></div>
      <div class="armax-bar armax-shield"><i data-shield="${i}"></i></div>
      <div class="armax-meter"><span>${state.teams ? 'COORDINATION' : 'JAUGE'}</span>
      <div class="armax-bar"><i data-meter="${i}"></i></div><b data-meter-value="${i}"></b></div><small data-resource="${i}"></small>${state.teams ? teamMarkup(i) : ''}</div>`,
        )
        .join('')}<div class="armax-clock"><strong data-clock>99</strong><span data-round>Manche 1</span></div></div>
      <div class="armax-arena-wrap">
      <div class="armax-arena"></div>${challenge ? challengeMarkers(challenge) : ''}
      <div class="armax-match-overlay" hidden></div>
      <p class="armax-loading" role="status">Chargement de l’arène et des combattants…</p></div>
      <p class="armax-live" role="status" aria-live="polite"></p>
      <p class="armax-encounter" data-encounter-status></p>${
        state.players[1].encounterState?.thermal
          ? `<div class="armax-thermal">
          <label>Chaleur <progress max="100" value="0" data-heat></progress></label>
          <label>Pression <progress max="100" value="0" data-pressure></progress></label>
          <span data-valve></span></div>`
          : ''
      }
      <div class="armax-touch">
      <div class="armax-dpad">
      <button data-armax-hold="left" aria-label="Se déplacer à gauche">←</button>
      <button data-armax-hold="right" aria-label="Se déplacer à droite">→</button>
      <button data-armax-hold="down" aria-label="S’accroupir">↓</button>
      <button data-armax="jump" aria-label="Sauter">↑</button>
      <button data-armax-hold="guard">Garde</button></div>
      <div class="armax-attacks">
      <button data-armax-attack="L">Léger <kbd>J</kbd></button>
      <button data-armax-attack="M">Moyen <kbd>K</kbd></button>
      <button data-armax-attack="H">Lourd <kbd>L</kbd></button>
      <button data-armax-attack="S">${state.repertoire ? 'Spé. 1' : 'Spécial'} <kbd>U</kbd></button>${state.repertoire ? ['P', 'G', 'H'].map((key, i) => `<button data-armax-attack="S${i + 2}">Spé. ${i + 2} <kbd>${key}</kbd></button>`).join('') : ''}<button data-armax-attack="super">Super <kbd>I</kbd></button>
      <button data-armax-attack="throw">Prise <kbd>O</kbd></button>
      <button data-armax="taunt">Provocation <kbd>T</kbd></button>
      ${teamControls(state.teamMode)}
      </div></div>${state.mode === 'training' ? practiceMarkup(selection.dummy) : ''}<footer class="armax-help"><span>${state.mode === 'local' ? 'J1 en bleu · J2 en orange · Échap pour consulter les touches et les guides' : 'Haut pour sauter · Bas pour s’accroupir · Arrière pour garder · Échap pour la pause'}</span><span>Essai local · poses fixes · paramètres provisoires · campagne principale et Chroniques préservées</span></footer></section>`;
  }
  async function start(clip = null) {
    const options = clip?.selection ?? selection;
    if (mode === 'loading') return;
    notice = '';
    const encounter = rush
      ? armaxRushEncounter(rush)
      : tournament
        ? armaxTournamentEncounter(tournament)
        : selectedDuel(options);
    if (!encounter) return;
    let { opponent, stageId } = encounter;
    if (tournament) {
      tournamentToken = beginArmaxTournamentBattle(tournament);
      if (!tournamentToken) return;
    }
    if (activeCampaign) {
      sessionEncounter = armaxCampaignEncounter(activeCampaign);
      if (!sessionEncounter) return showCampaignScene();
      opponent = sessionEncounter.opponent;
      selection.player = activeCampaign.fighterId;
      stageId = sessionEncounter.stageId;
      if (opponent.assetAvailable === false) {
        notice = 'Le visuel de cet adversaire reste en production.';
        showCampaignScene();
        return;
      }
      if (activeCampaign.status === 'in-battle') activeCampaign.status = 'ready';
      campaignToken = beginArmaxCampaignBattle(activeCampaign);
      if (!campaignToken) return;
      checkpoint();
    }
    if (!clip) selection.stage = stageId;
    tape = options.mode === 'training' ? createPracticeSession(options.dummy) : null;
    opponentInput = createArmaxOpponent(options.mode === 'cpu' ? options.difficulty : 'standard');
    if (opponent.assetAvailable === false) {
      notice = 'Le visuel propre de cet adversaire reste en production.';
      lobby();
      return;
    }
    const profiles = [byId(options.player), opponent],
      partners = selectedPartners(options, opponent),
      stage = ARMAX_STAGES.find((item) => item.id === stageId),
      ticket = ++generation;
    sounds.reset();
    view?.dispose();
    view = null;
    clearInput();
    state = createArmaxMatch({
      fighters: profiles,
      teamMode: teamModeOf(options),
      partners,
      repertoire: options.rules === 'repertoire',
      mode: ['training', 'local'].includes(options.mode) ? options.mode : 'cpu',
    });
    challenge = options.mode === 'challenge' ? createChallenge(options.challenge, state) : null;
    recorder = null;
    replayReady = false;
    mode = 'loading';
    hudStamp = '';
    root.innerHTML = matchMarkup(stage);
    paintHUD(true);
    const valid = () => ticket === generation && !disposed;
    const loaded = await loadArmaxView(root.querySelector('.armax-arena'), {
      profiles,
      partners,
      stage,
      repertoire: state.repertoire,
      baseUrl,
      valid,
    });
    if (!valid()) {
      loaded?.view?.dispose();
      return;
    }
    if (loaded.error) {
      notice = loaded.error;
      return loadFailed();
    }
    view = loaded.view;
    if (rush) {
      rushToken = beginArmaxRushBattle(rush, state);
      if (!rushToken) {
        notice = 'Impossible de démarrer cette rencontre. La série est conservée.';
        return showRush();
      }
      checkpointRush();
    }
    root.querySelector('.armax-loading').hidden = true;
    if (clip) {
      mode = 'replay';
      replay = mountArmaxReplay(root, clip, (snapshot) => {
        state = snapshot;
        view.paint(state);
        paintHUD();
      });
      view.renderer.setAnimationLoop(replay.frame);
      return;
    }
    if (['cpu', 'local'].includes(options.mode)) recorder = createArmaxRecorder(state, options);
    mode = 'match';
    clock.reset(performance.now());
    focus('[data-armax="pause"]');
    view.renderer.setAnimationLoop(frame);
    paintHUD(true);
    if (document.hidden || !document.hasFocus()) pause(true);
    else sounds.sync(state);
  }
  function loadFailed() {
    if (rush) return showRush();
    if (tournament) {
      cancelArmaxTournamentBattle(tournament, tournamentToken);
      showTournament();
    } else if (activeCampaign) {
      activeCampaign.status = 'ready';
      checkpoint();
      showCampaignScene();
    } else lobby();
  }
  function heldDirections() {
    const held = new Set([...heldKeys].map((key) => inputMap[key]).filter(Boolean));
    for (const value of heldPointers.values()) held.add(value);
    return held;
  }
  // A tap can start and end between two rendered frames. Keep the direction
  // paired with the attack for its first step, then go back to live movement.
  function queueAttack(button) {
    attack = { button, direction: heldDirections() };
  }
  function playerInput() {
    const held = attack?.direction ?? heldDirections();
    const controls = pad.consume();
    const input = {
      team: teamOrder(state.teamMode, teamCommand, controls.team),
      jump: jump || controls.jump,
      attack: attack?.button || controls.attack,
      holdSpecial: heldKeys.has('KeyG') || held.has('S3') || !!controls.holdSpecial,
    };
    for (const key of ['left', 'right', 'down', 'guard']) input[key] = held.has(key) || !!controls[key];
    jump = false;
    attack = null;
    teamCommand = null;
    if (state.duo) {
      motion.clear();
      return {};
    }
    const actor = state.players[tape?.mode === 'record' ? 1 : 0];
    return state.repertoire
      ? motion.sample(input, actor.facing, state.ticks, armaxRepertoire(actor.profile.id))
      : input;
  }
  function frame(now) {
    if (disposed || mode !== 'match') return;
    const batch = clock.advance(now, { suspended: state.paused || document.hidden });
    if (batch.interrupted) pause(true);
    for (let i = 0; i < batch.steps; i++) {
      if (challenge) {
        if (challenge.completed !== null) break;
        const before = state.players[0];
        state = stepChallenge(challenge, state, playerInput());
        if (state.players[0] !== before) motion.clear();
      } else if (state.phase === 'playing') {
        const input = playerInput();
        const recording = tape?.mode === 'record';
        const inputs =
          state.mode === 'local'
            ? [input, local.consume(pad.consume(1), state)]
            : state.mode === 'training'
              ? tape.inputs(input, state)
              : [input, opponentInput(state)];
        if (recording && tape.mode !== 'record') clearInput();
        const actor = recording ? 1 : 0;
        const previous = state.players[actor];
        stepArmaxMatch(state, inputs);
        const clip = recorder?.capture(inputs);
        if (clip) {
          lastReplay = clip;
          replayReady = true;
          recorder = null;
        }
        if (previous !== state.players[actor]) motion.clear();
        if (state.mode === 'training') tape.observe(state, inputs);
      } else stepArmaxMatch(state);
      sounds.sync(state);
    }
    view.paint(state);
    paintHUD();
  }
  function practice(action) {
    if (mode !== 'match' || state.mode !== 'training' || state.paused || state.phase !== 'playing') return;
    clearInput();
    state = tape.control(action, state, root);
    sounds.sync(state);
    clock.reset(performance.now());
    paintHUD(true);
  }
  function paintHUD(force = false) {
    if (!state) return;
    if (activeCampaign && state.result && commitArmaxCampaignResult(activeCampaign, campaignToken, state.result))
      checkpoint();
    if (tournament && state.result) commitArmaxTournamentResult(tournament, tournamentToken, state.result);
    if (rush?.status === 'in-battle' && state.result && commitArmaxRushResult(rush, rushToken, state)) checkpointRush();
    const thermal = state.players[1].encounterState?.thermal;
    if (thermal) {
      const heat = root.querySelector('[data-heat]'),
        pressure = root.querySelector('[data-pressure]');
      if (heat.value !== thermal.heat) heat.value = thermal.heat;
      if (pressure.value !== thermal.pressure) pressure.value = thermal.pressure;
    }
    const signature = JSON.stringify([
      thermal && [thermal.valve, thermal.slowed, !!thermal.zone, thermal.loaded],
      state.mode === 'training'
        ? [...state.players.map(practiceLabel), tape.mode, tape.revision, !!tape.length, Math.floor(tape.length / 6)]
        : null,
      challenge && [
        challenge.index,
        challenge.transition > 0,
        challenge.completed,
        Math.floor(state.roundFrames / 6),
        state.players[0].facing,
      ],
      rush && rushDefenseHint(state.players[1], state.frame),
      teamHudStamp(state),
      state.players.map((p) => [
        p.profile.id,
        armaxResourceLabel(p),
        p.hp,
        p.shield,
        p.meter,
        p.specialCharges,
        p.encounterState?.phase,
        p.action?.name,
        p.action?.beaconBroken,
        p.action
          ? p.action.frame <= p.action.startup
            ? 'warning'
            : p.action.frame <= p.action.startup + p.action.active
              ? 'active'
              : 'recovery'
          : 'idle',
      ]),
      state.wins,
      Math.ceil(state.roundFrames / 60),
      state.phase,
      state.paused,
      state.eventId,
      state.finisherFrames > 0,
      state.finisherWindow > 0,
    ]);
    if (!force && signature === hudStamp) return;
    hudStamp = signature;
    if (state.mode === 'training') tape.paint(root, state);
    const side = tape?.mode === 'record' ? 1 : 0;
    if (state.teams) paintTeamHud(root, state, baseUrl, side);
    const actor = state.players[side];
    const buttons = root.querySelector('.armax-attacks');
    if (state.repertoire && buttons && buttons.dataset.profile !== actor.profile.id) {
      buttons.dataset.profile = actor.profile.id;
      armaxRepertoire(actor.profile.id).specials.forEach((move, index) => {
        const key = index ? 'S' + (index + 1) : 'S';
        buttons.querySelector('[data-armax-attack="' + key + '"]').title = move.name;
      });
    }
    state.players.forEach((p, i) => {
      root.querySelector(`[data-resource="${i}"]`).textContent = armaxResourceLabel(p);
      root.querySelector(`[data-life="${i}"]`).style.width = `${percent(p.hp, p.profile.life)}%`;
      root.querySelector(`[data-hp="${i}"]`).textContent = `${p.hp} / ${p.profile.life} PV`;
      root.querySelector(`[data-shield="${i}"]`).style.width = `${percent(p.shield, p.profile.shield)}%`;
      root.querySelector(`[data-shield-value="${i}"]`).textContent =
        `${p.shield} protection${p.specialCharges !== null && (!state.repertoire || p.profile.encounter) ? ` · ${p.specialCharges}/2 réserves` : ''}`;
      root.querySelector(`[data-meter="${i}"]`).style.width = `${percent(p.meter, 300)}%`;
      root.querySelector(`[data-meter-value="${i}"]`).textContent = `${p.meter} / 300`;
      root.querySelector(`[data-wins="${i}"]`).textContent = Array.from({ length: state.roundsToWin }, (_, n) =>
        state.wins[i] > n ? '●' : '○',
      ).join(' ');
    });
    root.querySelector('[data-clock]').textContent = Math.ceil(state.roundFrames / 60);
    root.querySelector('[data-round]').textContent = `Manche ${state.round}`;
    root.querySelector('.armax-live').textContent = state.teamFinisher?.name ?? state.lastEvent;
    if (mode === 'replay') return;
    if (challenge) paintChallenge(root, challenge, state);
    const opponent = state.players[1],
      routine = opponent.encounterState,
      encounterStatus = root.querySelector('[data-encounter-status]');
    if (routine) {
      const phases = opponent.profile.encounter.phases;
      const phase = phases[routine.phase],
        action = opponent.action;
      let hint = phase.counterplay;
      let actionState = 'EN ATTENTE';
      if (action?.beaconBroken) {
        actionState = action.probe ? 'SONDE NEUTRALISÉE' : 'BALISE DÉTRUITE';
        hint = 'Décharge annulée. Profitez de la reconnexion.';
      } else if (action) {
        actionState =
          action.frame <= action.startup
            ? 'ANNONCE'
            : action.frame <= action.startup + action.active
              ? 'ACTION'
              : 'RÉCUPÉRATION';
      }
      if (thermal) {
        const valve = thermal.valve ? 'Soupape ' + thermal.valve : '';
        const frost = thermal.slowed ? 'Marche ralentie' : thermal.zone ? 'Sol refroidi' : '';
        root.querySelector('[data-valve]').textContent = [valve, thermal.loaded ? 'Capsule prête' : '', frost]
          .filter(Boolean)
          .join(' · ');
        if (action?.thermal === 'capsule' || thermal.loaded) hint = phases[0].counterplay;
      }
      const defenseHint = rush && rushDefenseHint(opponent, state.frame);
      if (defenseHint) {
        hint = defenseHint;
        if (!action) actionState = 'ADAPTATION';
      }
      encounterStatus.hidden = false;
      encounterStatus.textContent = `Phase ${routine.phase + 1}/${phases.length} · ${phase.name} · ${actionState} · ${hint}`;
    } else {
      encounterStatus.hidden = true;
      encounterStatus.textContent = '';
    }
    root.querySelector('[data-armax-attack="super"]').disabled =
      mode !== 'match' || state.paused || state.phase !== 'playing' || actor.meter < 100;
    const panel = root.querySelector('.armax-match-overlay'),
      key = `${state.paused}|${state.phase}|${state.finisherFrames > 0}|${state.finisherWindow > 0}`;
    if (panel.dataset.state === key && !force) return;
    panel.dataset.state = key;
    root.querySelector('[data-armax="pause"]').disabled = state.phase !== 'playing';
    root.querySelector('.armax-touch').inert = state.paused || state.phase !== 'playing';
    panel.classList.toggle('armax-presentation', state.finisherFrames > 0);
    const winnerLabel =
      state.mode === 'local' && state.roundResult?.winner != null ? `J${state.roundResult.winner + 1} · ` : '';
    if (challenge && challenge.completed !== null) {
      panel.hidden = false;
      panel.innerHTML = challengeResult(challenge);
      focus('[data-armax="restart"]');
    } else if (state.paused) {
      panel.hidden = false;
      panel.innerHTML = `<div><h2>Pause</h2>
        <button class="primary" data-armax="resume">Reprendre le duel</button>
        ${
          state.mode === 'local'
            ? `${localKeyGuide(state.repertoire, state.teamMode)}
          <div class="armax-local-guides">
            <button class="secondary" data-armax="guide">Guide de J1</button>
            <button class="secondary" data-armax="guide-p2">Guide de J2</button>
          </div>`
            : '<button class="secondary" data-armax="guide">Guide des coups</button>'
        }
        ${rush ? '<p>Quitter ce duel coûte une tentative.</p>' : tournament ? '<button class="secondary" data-armax="tournament-forfeit">Déclarer forfait</button>' : '<button class="secondary" data-armax="restart">Recommencer</button>'}
        <button class="secondary" data-armax="selection">Changer de combattants</button></div>`;
      focus('[data-armax="resume"]');
    } else if (state.phase === 'round-over') {
      panel.hidden = false;
      panel.innerHTML = `<div><h2>${winnerLabel}${esc(state.lastEvent)}</h2><button class="primary" data-armax="next">${tape ? 'Reprendre l’exercice' : 'Manche suivante'}</button></div>`;
      focus('[data-armax="next"]');
    } else if (state.phase === 'match-over') {
      const winner = state.players[state.result.winner].profile;
      const finisher = state.repertoire && armaxRepertoire(winner.id)?.finisher;
      if (state.finisherFrames > 0) {
        panel.hidden = false;
        const title =
          state.teamFinisher?.name ||
          (finisher ? finisher.name + ' · ' + finisher.sequence : 'Neutralisation décisive');
        panel.innerHTML = `<div><span>${esc(title)}</span><button class="secondary" data-armax="skip">Passer la présentation</button></div>`;
        focus('[data-armax="skip"]');
        return;
      }
      const next = rush
        ? 'rush-next'
        : tournament
          ? 'tournament-next'
          : activeCampaign
            ? state.result.winner === 0
              ? 'campaign-next'
              : 'campaign-retry'
            : 'restart';
      const label = rush
        ? 'Voir la série'
        : tournament
          ? 'Voir le tableau'
          : !activeCampaign
            ? 'Rejouer'
            : state.result.winner === 1
              ? 'Réessayer cette étape'
              : activeCampaign.status === 'completed'
                ? 'Voir la conclusion'
                : 'Étape suivante';
      panel.hidden = false;
      panel.innerHTML = `<div>
        <p class="armax-eyebrow">DUEL TERMINÉ</p><h2>${winnerLabel}${esc(winner.name)}</h2>
        <p>${state.wins.join(' — ')} · ${state.result.reason === 'KO_final' ? 'KO final' : 'Temps écoulé'}</p>
        ${activeCampaign ? `<p>${esc(state.result.winner === 0 ? sessionEncounter.victory : 'Défaite. Le même point de contrôle reste disponible.')}</p>` : ''}
        ${state.finisherWindow > 0 ? `<button class="secondary" data-armax="finish">${canTeamFinish(state) ? 'Neutralisation coordonnée' : 'Neutralisation décisive'} <kbd>F</kbd></button>` : ''}
        ${replayReady ? '<button class="secondary" data-armax="replay">Revoir le duel</button>' : recorder?.overflow ? '<p>Relecture indisponible au-delà de 15 minutes de combat.</p>' : ''}
        <button class="primary" data-armax="${next}">${label}</button><button class="secondary" data-armax="selection">Sélection</button>
      </div>`;
      focus(`[data-armax="${next}"]`);
    } else {
      panel.hidden = true;
      panel.innerHTML = '';
    }
  }
  function pause(value = true) {
    if (!state || mode !== 'match' || state.phase !== 'playing') return;
    if (value) recorder?.pause();
    pauseArmaxMatch(state, value);
    sounds.sync(state);
    clearInput();
    clock.reset(performance.now());
    paintHUD(true);
    if (!state.paused) focus('[data-armax="pause"]');
  }
  function exit() {
    dispose();
    onExit?.();
  }
  root.addEventListener(
    'submit',
    (e) => {
      if (!e.target.matches('.armax-setup') || mode !== 'lobby') return;
      e.preventDefault();
      notice = '';
      if (selection.mode === 'campaign') {
        if (
          savedRoute() &&
          !window.confirm('Remplacer la route de Nacre enregistrée et commencer une nouvelle partie ?')
        )
          return;
        activeCampaign = newRoute(selection);
        checkpoint();
        showCampaignScene();
      } else if (selection.mode === 'tournament') {
        tournament = newTournament(selection);
        showTournament();
      } else if (selection.mode === 'rush') {
        if (savedRush() && !window.confirm('Remplacer la série de boss enregistrée et commencer une nouvelle série ?'))
          return;
        rush = newRush(selection);
        checkpointRush();
        showRush();
      } else start();
    },
    { signal: scope.signal },
  );
  root.addEventListener(
    'change',
    (e) => {
      if (mode !== 'lobby' || !Object.hasOwn(selection, e.target.name)) return;
      selection[e.target.name] = e.target.value;
      if (['mode', 'challenge', 'teamMode', 'rushSize', 'tournamentSize'].includes(e.target.name)) {
        const scroll = root.querySelector('.armax-screen').scrollTop;
        lobby();
        root.querySelector('.armax-screen').scrollTop = scroll;
        focus(`[name="${e.target.name}"]`);
      } else {
        if (selection.mode === 'local' && e.target.name === 'rules')
          root.querySelector('.armax-help').innerHTML = localKeyGuide(
            selection.rules === 'repertoire',
            teamModeOf(selection),
          );
        refreshDuel(root, selection, baseUrl);
      }
    },
    { signal: scope.signal },
  );
  root.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const actionName = b.dataset.armax;
      if (b.dataset.armaxAttack && e.detail === 0 && state && !state.paused) queueAttack(b.dataset.armaxAttack);
      if (mode === 'story' && b.dataset.decision && chooseArmaxOutcome(activeCampaign, b.dataset.decision)) {
        checkpoint();
        return showCampaignScene();
      }
      if (actionName === 'replay' && lastReplay && (mode === 'lobby' || replayReady)) return start(lastReplay);
      if (actionName === 'challenge-next' && challenge && challenge.completed !== null) {
        selection.challenge = challenges[(challenges.indexOf(challenge.spec) + 1) % challenges.length].id;
        return start();
      }
      if (actionName === 'guide-p2') return guide(true, 1);
      if (actionName === 'guide' || actionName === 'guide-close') return guide(actionName === 'guide');
      if (actionName?.startsWith('practice-')) return practice(actionName.slice(9));
      if (actionName === 'archive') {
        leaveDuel('archive');
        closeArchive = mountArmaxArchive(root, baseUrl);
        return;
      }
      if (actionName === 'rush-fight' || actionName === 'tournament-fight') return start();
      if (actionName === 'rush-next') return showRush();
      if (actionName === 'rush-resume') return restoreEvent('rush');
      if (actionName === 'tournament-resume') return restoreEvent('tournament');
      if (actionName === 'tournament-redraw' && redrawArmaxTournament(tournament)) {
        notice = '';
        return showTournament();
      }
      if (actionName === 'tournament-save') {
        if (loadArmaxTournament(storage) && !window.confirm('Remplacer le dernier tableau enregistré ?')) return;
        notice = saveArmaxTournament(storage, tournament)
          ? 'Tableau enregistré.'
          : 'Enregistrement impossible. Ce tableau reste disponible jusqu’à la sortie.';
        return showTournament();
      }
      if (actionName === 'tournament-forfeit' && window.confirm('Déclarer forfait et terminer le tournoi ?')) {
        if (forfeitArmaxTournament(tournament, mode === 'match' ? tournamentToken : null)) {
          notice = '';
          return showTournament();
        }
      }
      if (Object.hasOwn(teamButtons, actionName) && mode === 'match' && !state.paused && state.phase === 'playing') {
        teamCommand = teamOrder(state.teamMode, teamCommand, teamButtons[actionName]);
        return;
      }
      if (actionName === 'tournament-next') return showTournament();
      if (actionName === 'exit') exit();
      else if (actionName === 'selection') {
        notice = '';
        lobby();
      } else if (actionName === 'pause') pause(!state?.paused);
      else if (actionName === 'resume') pause(false);
      else if (actionName === 'restart' && !rush && !tournament) start();
      else if (actionName === 'campaign-resume') {
        activeCampaign = savedRoute();
        if (activeCampaign) {
          selection.mode = 'campaign';
          selection.player = activeCampaign.fighterId;
          selection.rules = activeCampaign.repertoire ? 'repertoire' : 'classic';
          showCampaignScene();
        }
      } else if (actionName === 'campaign-fight' || actionName === 'campaign-retry') start();
      else if (actionName === 'campaign-next') showCampaignScene();
      else if (actionName === 'next') {
        if (tape) state = tape.control('reset', state, root);
        else nextArmaxRound(state);
        if (rush) prepareArmaxRushRound(rush, state);
        sounds.sync(state);
        clearInput();
        clock.reset(performance.now());
        paintHUD(true);
        focus('[data-armax="pause"]');
      } else if (actionName === 'finish') {
        requestArmaxFinisher(state);
        sounds.sync(state);
        paintHUD(true);
      } else if (actionName === 'skip') {
        skipArmaxFinisher(state);
        sounds.sync(state);
        paintHUD(true);
      } else if (actionName === 'jump' && state && !state.paused) jump = true;
    },
    { signal: scope.signal },
  );
  root.addEventListener(
    'pointerdown',
    (e) => {
      const b = e.target.closest('[data-armax-hold], [data-armax-attack]');
      if (!b || b.disabled || mode !== 'match' || state.paused || state.phase !== 'playing') return;
      e.preventDefault();
      if (e.isTrusted) b.setPointerCapture?.(e.pointerId);
      if (b.dataset.armaxHold) heldPointers.set(e.pointerId, b.dataset.armaxHold);
      else {
        queueAttack(b.dataset.armaxAttack);
        if (b.dataset.armaxAttack === 'S3') heldPointers.set(e.pointerId, 'S3');
      }
    },
    { signal: scope.signal },
  );
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    root.addEventListener(name, (e) => heldPointers.delete(e.pointerId), { signal: scope.signal });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.code === 'Tab') {
        const elements = [
            ...root.querySelectorAll('.armax-screen:not([inert]) :is(button,select,input):not(:disabled)'),
          ].filter((el) => el.getClientRects().length),
          first = elements[0],
          last = elements.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
        return;
      }
      if (e.code !== 'Escape' && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (mode === 'guide') guide(false);
        else if (mode === 'match') pause(!state.paused);
        else if (['story', 'tournament', 'rush', 'archive', 'replay'].includes(mode)) {
          notice = '';
          lobby();
        } else exit();
        return;
      }
      if (mode !== 'match' || state.paused || state.phase === 'round-over') return;
      if (state.mode === 'local' && local.keydown(e)) return;
      if (Object.hasOwn(teamKeys, e.code)) {
        if (e.code === 'KeyE' && state.teamMode !== 'hybrid') return;
        const team = teamOrder(state.teamMode, teamKeys[e.code]);
        if (!team) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && state.phase === 'playing') teamCommand = teamOrder(state.teamMode, teamCommand, team);
        return;
      }
      const commands = state.repertoire ? advancedCommands : ARMAX_COMMANDS;
      if (e.code in inputMap || jumpKeys.includes(e.code) || e.code in commands || e.code === 'KeyF') {
        e.preventDefault();
        e.stopImmediatePropagation();
        heldKeys.add(e.code);
        if (!e.repeat && jumpKeys.includes(e.code)) jump = true;
        if (!e.repeat && e.code in commands)
          queueAttack(heldKeys.has('KeyJ') && heldKeys.has('KeyK') ? 'throw' : commands[e.code]);
        if (
          !e.repeat &&
          (e.code === 'KeyF' || (heldKeys.has('KeyJ') && heldKeys.has('KeyK') && heldKeys.has('KeyL')))
        ) {
          requestArmaxFinisher(state);
          sounds.sync(state);
          paintHUD();
        }
      }
    },
    { capture: true, signal: scope.signal },
  );
  document.addEventListener(
    'keyup',
    (e) => {
      heldKeys.delete(e.code);
      local.keyup(e);
    },
    { signal: scope.signal },
  );
  window.addEventListener(
    'blur',
    () => {
      clearInput();
      pause(true);
    },
    { signal: scope.signal },
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        clearInput();
        pause(true);
      }
    },
    { signal: scope.signal },
  );
  function dispose() {
    if (disposed) return;
    disposed = true;
    generation++;
    closeArchive?.();
    replay?.dispose();
    scope.abort();
    clearInput();
    pad.dispose();
    sounds.dispose();
    view?.dispose();
    view = null;
    root.innerHTML = '';
  }
  lobby();
  return { dispose, pause, snapshot: () => (state ? structuredClone(state) : null) };
}
