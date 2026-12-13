import * as THREE from 'three';
import { createSimulationClock } from './simulation-clock.js';
import { ARMAX_FIGHTERS, ARMAX_STAGES, ARMAX_COMMANDS } from './armax-data.js';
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
  armaxCPUInput,
  pauseArmaxMatch,
  nextArmaxRound,
  requestArmaxFinisher,
  skipArmaxFinisher,
} from './armax-engine.js';
import './armax-ui.css';
import './armax-guide.css';
import { proofArt } from './armax-fx.js';
import { createArmaxAudio } from './armax-audio.js';
import { armaxStageProp } from './armax-stage.js';
import { createLocalOpponent, localKeyGuide } from './armax-local.js';

import { createView, armaxEffectDefinitions } from './armax-view.js';
import { mountArmaxGamepad } from './armax-gamepad.js';
import { armaxRepertoire, armaxResourceLabel } from './armax-moves.js';
import { guideMarkup, esc } from './armax-guide.js';
import { lobbyMarkup, refreshDuel, selectedDuel, newRoute } from './armax-lobby.js';
import { createMotionBuffer, createPracticeTape, practiceLabel } from './armax-practice.js';
import {
  createArmaxTournament,
  beginArmaxTournamentBattle,
  armaxTournamentEncounter,
  commitArmaxTournamentResult,
  cancelArmaxTournamentBattle,
} from './armax-tournament.js';
import { armaxTournamentMarkup } from './armax-tournament-ui.js';
import './armax-tournament.css';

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
    dummy: 'idle',
    rules: 'classic',
  };
  const byId = (id) => ARMAX_FIGHTERS.find((item) => item.id === id);
  const motion = createMotionBuffer();
  const local = createLocalOpponent();
  const sounds = createArmaxAudio(audio);
  let tape, tournament, tournamentToken, memorySave;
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
    root.innerHTML = lobbyMarkup(selection, savedRoute(), notice);
    refreshDuel(root, selection, baseUrl);
    focus('select[name="player"]');
  }
  function showTournament() {
    leaveDuel('tournament');
    root.innerHTML = armaxTournamentMarkup(tournament, notice, baseUrl);
    focus(tournament.status === 'ready' ? '[data-armax="tournament-fight"]' : '[data-armax="selection"]');
  }
  let guideSeat = 0;
  function guide(open, seat = 0) {
    if (open) {
      clearInput();
      const fighter = seat ? (state?.players[1].profile ?? selectedDuel(selection).opponent) : byId(selection.player);
      guideSeat = seat;
      // Keep the paused WebGL canvas and current options alive behind the guide.
      root.firstElementChild.inert = true;
      mode = 'guide';
      root.insertAdjacentHTML(
        'afterbegin',
        guideMarkup(fighter, selection.rules === 'repertoire', baseUrl, seat, selection.mode === 'local'),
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
  function matchMarkup() {
    return `<section class="armax-screen armax-match${state.mode === 'local' ? ' armax-local' : ''}" role="dialog" aria-modal="true" aria-label="Duel Armax">
      <header class="armax-header">
      <div>
      <p class="armax-eyebrow">ARMAX RELAY CLASH · NACRE</p><h1>${esc(ARMAX_STAGES.find((item) => item.id === selection.stage).name)}</h1></div>
      <nav>
      <button class="secondary" data-armax="pause">Pause</button>
      <button class="secondary" data-armax="selection">Sélection</button>
      <button class="secondary" data-armax="exit">Retour</button></nav></header>
      <div class="armax-hud">${[0, 1]
        .map(
          (i) => `<div class="armax-health armax-p${i}" data-player="${i}">
      <div class="armax-name"><strong>${state.mode === 'local' ? 'J' + (i + 1) + ' · ' : ''}${esc(state.players[i].profile.name)}</strong><span data-wins="${i}">○ ○</span></div>
      <div class="armax-bar armax-life"><i data-life="${i}"></i></div>
      <div class="armax-values"><span data-hp="${i}"></span><span data-shield-value="${i}"></span></div>
      <div class="armax-bar armax-shield"><i data-shield="${i}"></i></div>
      <div class="armax-meter"><span>JAUGE</span>
      <div class="armax-bar"><i data-meter="${i}"></i></div><b data-meter-value="${i}"></b></div><small data-resource="${i}"></small></div>`,
        )
        .join('')}<div class="armax-clock"><strong data-clock>99</strong><span data-round>Manche 1</span></div></div>
      <div class="armax-arena-wrap">
      <div class="armax-arena"></div>
      <div class="armax-match-overlay" hidden></div>
      <p class="armax-loading" role="status">Chargement de l’arène et des deux personnages…</p></div>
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
      <button data-armax-attack="S">${state.repertoire ? 'Spé. 1' : 'Spécial'} <kbd>U</kbd></button>${state.repertoire ? ['P', 'G', 'H'].map((key, i) => `<button data-armax-attack="S${i + 2}" title="${esc(armaxRepertoire(selection.player).specials[i + 1].name)}">Spé. ${i + 2} <kbd>${key}</kbd></button>`).join('') : ''}<button data-armax-attack="super">Super <kbd>I</kbd></button>
      <button data-armax-attack="throw">Prise <kbd>O</kbd></button></div></div>${
        state.mode === 'training'
          ? `<div class="armax-practice">
      <output data-practice></output>
      <button class="secondary" data-armax="practice-close">Au contact</button>
      <button class="secondary" data-armax="practice-meter">Jauge max</button>
      <button class="secondary" data-armax="practice-record">Enregistrer</button>
      <button class="secondary" data-armax="practice-play">Boucle</button>
      <button class="secondary" data-armax="practice-stop">Arrêter</button>
      </div>`
          : ''
      }<footer class="armax-help"><span>${state.mode === 'local' ? 'J1 en bleu · J2 en orange · Échap pour consulter les touches et les guides' : 'Haut pour sauter · Bas pour s’accroupir · Arrière pour garder · Échap pour la pause'}</span><span>Essai local · poses fixes · paramètres provisoires · campagne principale et Chroniques préservées</span></footer></section>`;
  }
  async function start() {
    if (mode === 'loading') return;
    notice = '';
    let { opponent, stageId } = tournament ? armaxTournamentEncounter(tournament) : selectedDuel(selection);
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
    selection.stage = stageId;
    tape = createPracticeTape();
    if (opponent.assetAvailable === false) {
      notice = 'Le visuel propre de cet adversaire reste en production.';
      lobby();
      return;
    }
    const profiles = [byId(selection.player), opponent],
      stage = ARMAX_STAGES.find((item) => item.id === selection.stage),
      ticket = ++generation;
    sounds.reset();
    view?.dispose();
    view = null;
    clearInput();
    state = createArmaxMatch({
      fighters: profiles,
      repertoire: selection.rules === 'repertoire',
      mode: ['training', 'local'].includes(selection.mode) ? selection.mode : 'cpu',
    });
    mode = 'loading';
    hudStamp = '';
    root.innerHTML = matchMarkup();
    paintHUD(true);
    const loader = new THREE.TextureLoader(),
      effectDefs = armaxEffectDefinitions(profiles, state.repertoire),
      prop = armaxStageProp(stage.id),
      paths = [...profiles.map((p) => p.sprite), stage.image, ...effectDefs.map((effect) => effect.sprite)];
    if (prop) paths.push(prop.sprite);
    const loaded = await Promise.allSettled(paths.map((path) => loader.loadAsync(`${baseUrl}${path}`))),
      allTextures = loaded.filter((item) => item.status === 'fulfilled').map((item) => item.value),
      textures = loaded
        .slice(0, 3)
        .filter((item) => item.status === 'fulfilled')
        .map((item) => item.value);
    if (ticket !== generation || disposed) {
      allTextures.forEach((texture) => texture.dispose());
      return;
    }
    if (loaded.slice(0, 3).some((item) => item.status === 'rejected')) {
      allTextures.forEach((texture) => texture.dispose());
      notice = 'Un visuel de ce duel est indisponible. Le point de contrôle éventuel est conservé.';
      return loadFailed();
    }
    allTextures.forEach((texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
    });
    const effects = {};
    effectDefs.forEach((definition, index) => {
      const result = loaded[3 + index];
      if (result.status !== 'fulfilled') return;
      const texture = result.value,
        w = texture.image.width,
        h = texture.image.height,
        b = definition.visualBounds || [0, 0, w, h];
      const left = Math.max(0, b[0] - 8),
        top = Math.max(0, b[1] - 8),
        right = Math.min(w, b[2] + 8),
        bottom = Math.min(h, b[3] + 8);
      texture.repeat.set((right - left) / w, (bottom - top) / h);
      texture.offset.set(left / w, 1 - bottom / h);
      effects[definition.kind] = {
        texture,
        aspect: (right - left) / (bottom - top),
        facingSign: definition.facingSign || 1,
      };
    });
    try {
      const propTexture = prop ? loaded.at(-1).value : null;
      view = createView(root.querySelector('.armax-arena'), profiles, textures, effects, stage, propTexture);
    } catch {
      allTextures.forEach((texture) => texture.dispose());
      notice = 'Le rendu de l’arène ne peut pas démarrer. Réessayez après avoir activé l’accélération graphique.';
      return loadFailed();
    }
    mode = 'match';
    root.querySelector('.armax-loading').hidden = true;
    clock.reset(performance.now());
    focus('[data-armax="pause"]');
    view.renderer.setAnimationLoop(frame);
    paintHUD(true);
    if (document.hidden || !document.hasFocus()) pause(true);
    else sounds.sync(state);
  }
  function loadFailed() {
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
      jump: jump || controls.jump,
      attack: attack?.button || controls.attack,
      holdSpecial: heldKeys.has('KeyG') || held.has('S3') || !!controls.holdSpecial,
    };
    for (const key of ['left', 'right', 'down', 'guard']) input[key] = held.has(key) || !!controls[key];
    jump = false;
    attack = null;
    const actor = state.players[tape.mode === 'record' ? 1 : 0];
    return state.repertoire
      ? motion.sample(input, actor.facing, state.ticks, armaxRepertoire(actor.profile.id))
      : input;
  }
  function frame(now) {
    if (disposed || mode !== 'match') return;
    const batch = clock.advance(now, { suspended: state.paused || document.hidden });
    if (batch.interrupted) pause(true);
    for (let i = 0; i < batch.steps; i++) {
      if (state.phase === 'playing') {
        const input = playerInput();
        const recording = tape.mode === 'record';
        const inputs =
          state.mode === 'local'
            ? [input, local.consume(pad.consume(1), state)]
            : state.mode === 'training'
              ? tape.inputs(input, selection.dummy)
              : [input, armaxCPUInput(state)];
        if (recording && tape.mode !== 'record') clearInput();
        stepArmaxMatch(state, inputs);
      } else stepArmaxMatch(state);
      sounds.sync(state);
    }
    view.paint(state);
    paintHUD();
  }
  function practice(action) {
    if (mode !== 'match' || state.mode !== 'training' || state.paused || state.phase !== 'playing') return;
    clearInput();
    if (action === 'close') {
      tape.stop();
      state = createArmaxMatch({
        fighters: state.players.map((p) => p.profile),
        mode: 'training',
        repertoire: state.repertoire,
      });
      state.players[0].x = -0.34;
      state.players[1].x = 0.34;
      sounds.sync(state);
      clock.reset(performance.now());
    }
    if (action === 'meter') state.players[tape.mode === 'record' ? 1 : 0].meter = 300;
    if (action === 'record') tape.record();
    if (action === 'play') tape.play();
    if (action === 'stop') tape.stop();
    paintHUD(true);
  }
  function paintPractice() {
    const panel = root.querySelector('.armax-practice');
    panel.hidden = state.phase !== 'playing' || state.paused;
    if (panel.hidden) return;
    const status = tape.mode === 'record' ? 'Enregistrement J2' : tape.mode === 'play' ? 'Boucle J2' : 'Entraînement';
    const labels = state.players.map(
      (p, i) =>
        `J${i + 1} · ${practiceLabel(p)}${p.combo?.count ? ' · ' + p.combo.count + (p.combo.count === 1 ? ' coup / ' : ' coups / ') + p.combo.damage + ' dégâts' : ''}`,
    );
    panel.querySelector('output').textContent = [
      status + (tape.length ? ' · ' + (tape.length / 60).toFixed(1) + ' s' : ''),
      ...labels,
    ].join('   |   ');
    panel.querySelector('[data-armax="practice-play"]').disabled = !tape.length;
    panel.querySelector('[data-armax="practice-stop"]').disabled = tape.mode === 'idle';
    panel.querySelector('[data-armax="practice-record"]').disabled = tape.mode === 'record';
  }
  function paintHUD(force = false) {
    if (!state) return;
    if (activeCampaign && state.result && commitArmaxCampaignResult(activeCampaign, campaignToken, state.result))
      checkpoint();
    if (tournament && state.result) commitArmaxTournamentResult(tournament, tournamentToken, state.result);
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
        ? [...state.players.map(practiceLabel), tape.mode, !!tape.length, Math.floor(tape.length / 6)]
        : null,
      state.players.map((p) => [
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
    if (state.mode === 'training') paintPractice();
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
    root.querySelector('.armax-live').textContent = state.lastEvent;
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
      encounterStatus.hidden = false;
      encounterStatus.textContent = `Phase ${routine.phase + 1}/${phases.length} · ${phase.name} · ${actionState} · ${hint}`;
    } else {
      encounterStatus.hidden = true;
      encounterStatus.textContent = '';
    }
    root.querySelector('[data-armax-attack="super"]').disabled =
      mode !== 'match' || state.paused || state.phase !== 'playing' || state.players[0].meter < 100;
    const panel = root.querySelector('.armax-match-overlay'),
      key = `${state.paused}|${state.phase}|${state.finisherFrames > 0}|${state.finisherWindow > 0}`;
    if (panel.dataset.state === key && !force) return;
    panel.dataset.state = key;
    root.querySelector('[data-armax="pause"]').disabled = state.phase !== 'playing';
    root.querySelector('.armax-touch').inert = state.paused || state.phase !== 'playing';
    const winnerLabel =
      state.mode === 'local' && state.roundResult?.winner != null ? `J${state.roundResult.winner + 1} · ` : '';
    if (state.paused) {
      panel.hidden = false;
      panel.innerHTML = `<div><h2>Pause</h2>
        <button class="primary" data-armax="resume">Reprendre le duel</button>
        ${
          state.mode === 'local'
            ? `${localKeyGuide(state.repertoire)}
          <div class="armax-local-guides">
            <button class="secondary" data-armax="guide">Guide de J1</button>
            <button class="secondary" data-armax="guide-p2">Guide de J2</button>
          </div>`
            : '<button class="secondary" data-armax="guide">Guide des coups</button>'
        }
        ${tournament ? '' : '<button class="secondary" data-armax="restart">Recommencer</button>'}
        <button class="secondary" data-armax="selection">Changer de combattants</button></div>`;
      focus('[data-armax="resume"]');
    } else if (state.phase === 'round-over') {
      panel.hidden = false;
      panel.innerHTML = `<div><h2>${winnerLabel}${esc(state.lastEvent)}</h2><button class="primary" data-armax="next">Manche suivante</button></div>`;
      focus('[data-armax="next"]');
    } else if (state.phase === 'match-over') {
      const winner = state.players[state.result.winner].profile;
      const finisher = state.repertoire && armaxRepertoire(winner.id)?.finisher;
      const next = tournament
        ? 'tournament-next'
        : activeCampaign
          ? state.result.winner === 0
            ? 'campaign-next'
            : 'campaign-retry'
          : 'restart';
      const label = tournament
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
        ${state.finisherFrames ? `<p>${finisher ? esc(finisher.name + ' · ' + finisher.sequence) : 'Neutralisation décisive · l’adversaire est mis hors combat.'}</p><button class="secondary" data-armax="skip">Passer la présentation</button>` : state.finisherWindow > 0 ? '<button class="secondary" data-armax="finish">Neutralisation décisive <kbd>F</kbd></button>' : ''}
        <button class="primary" data-armax="${next}">${label}</button><button class="secondary" data-armax="selection">Sélection</button>
      </div>`;
      focus(`[data-armax="${state.finisherFrames ? 'skip' : next}"]`);
    } else {
      panel.hidden = true;
      panel.innerHTML = '';
    }
  }
  function pause(value = true) {
    if (!state || mode !== 'match' || state.phase !== 'playing') return;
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
        tournament = createArmaxTournament(selection.player, { repertoire: selection.rules === 'repertoire' });
        showTournament();
      } else start();
    },
    { signal: scope.signal },
  );
  root.addEventListener(
    'change',
    (e) => {
      if (mode !== 'lobby' || !Object.hasOwn(selection, e.target.name)) return;
      selection[e.target.name] = e.target.value;
      if (e.target.name === 'mode') {
        lobby();
        focus('[name="mode"]');
      } else {
        if (selection.mode === 'local' && e.target.name === 'rules')
          root.querySelector('.armax-help').innerHTML = localKeyGuide(selection.rules === 'repertoire');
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
      if (actionName === 'guide-p2') return guide(true, 1);
      if (actionName === 'guide' || actionName === 'guide-close') return guide(actionName === 'guide');
      if (actionName?.startsWith('practice-')) return practice(actionName.slice(9));
      if (actionName === 'tournament-fight') return start();
      if (actionName === 'tournament-next') return showTournament();
      if (actionName === 'exit') exit();
      else if (actionName === 'selection') lobby();
      else if (actionName === 'pause') pause(!state?.paused);
      else if (actionName === 'resume') pause(false);
      else if (actionName === 'restart') start();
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
        nextArmaxRound(state);
        sounds.sync(state);
        tape.stop();
        clearInput();
        clock.reset(performance.now());
        paintHUD(true);
        focus('[data-armax="pause"]');
      } else if (actionName === 'finish') {
        requestArmaxFinisher(state);
        paintHUD(true);
      } else if (actionName === 'skip') {
        skipArmaxFinisher(state);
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
            ...root.querySelectorAll('.armax-screen:not([inert]) :is(button,select):not(:disabled)'),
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
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (mode === 'guide') guide(false);
        else if (mode === 'match') pause(!state.paused);
        else if (['story', 'tournament'].includes(mode)) lobby();
        else exit();
        return;
      }
      if (mode !== 'match' || state.paused || state.phase === 'round-over') return;
      if (state.mode === 'local' && local.keydown(e)) return;
      const commands = state.repertoire ? advancedCommands : ARMAX_COMMANDS;
      if (e.code in inputMap || jumpKeys.includes(e.code) || e.code in commands || e.code === 'KeyF') {
        e.preventDefault();
        e.stopImmediatePropagation();
        heldKeys.add(e.code);
        if (!e.repeat && jumpKeys.includes(e.code)) jump = true;
        if (!e.repeat && e.code in commands)
          queueAttack(heldKeys.has('KeyJ') && heldKeys.has('KeyK') ? 'throw' : commands[e.code]);
        if (!e.repeat && (e.code === 'KeyF' || (heldKeys.has('KeyJ') && heldKeys.has('KeyK') && heldKeys.has('KeyL'))))
          requestArmaxFinisher(state);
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
