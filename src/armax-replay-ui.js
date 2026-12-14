import { ARMAX_RULES } from './armax-engine.js';
import { ARMAX_STAGES } from './armax-data.js';
import { createSimulationClock } from './simulation-clock.js';
import { createArmaxReplay } from './armax-replay.js';

const format = { solo: 'Solo', tag: 'Relais', assist: 'Assistance', hybrid: 'Hybride' };
const difficulty = { easy: 'Découverte', standard: 'Standard', veteran: 'Vétéran' };

function time(position) {
  const seconds = Math.floor(position / ARMAX_RULES.hz);
  return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

const symbols = {
  restart: 'M4 4v6h6M4.4 10a8 8 0 1 1 .6 6',
  prev: 'M5 5v14m14-14-10 7 10 7z',
  next: 'M19 5v14M5 5l10 7-10 7z',
  step: 'M3 6l8 6-8 6zM13 12h8m-4-4v8',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  play: 'M6 4l13 8-13 8z',
  fold: 'M5 7l7 7 7-7M5 18h14',
  selection: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
};
const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[name]}"/></svg>`;
const back = `<button data-armax="selection" aria-label="Retour à la sélection" title="Retour à la sélection · Échap">
  ${icon('selection')}<span>Sélection</span></button>`;

function controls(clip) {
  const setup = clip.selection;
  const rival = setup.mode === 'local' ? 'J1 contre J2' : 'IA · ' + (difficulty[setup.difficulty] ?? 'Standard');
  const marks = clip.rounds.slice(1).map(({ start }) => `<i style="left:${100 * start / clip.length}%"></i>`);
  return `<section class="armax-replay-controls" aria-label="Commandes de relecture" data-folded="false">
    <div class="armax-replay-meta">
      <strong>Relecture</strong>
      <span class="armax-replay-format">${rival} · ${format[setup.teamMode]} · ${setup.rules === 'classic' ? 'Classique' : 'Répertoire'}</span>
      <span data-replay-stage></span>
      <span data-replay-position></span>
    </div>
    <button data-armax="replay-toggle" aria-label="Pause" title="Pause">${icon('pause')}</button>
    <div class="armax-replay-actions" id="replay-actions">
      <button data-armax="replay-start" aria-label="Revenir au début" title="Revenir au début">${icon('restart')}</button>
      <button data-armax="replay-prev" aria-label="Manche précédente" title="Manche précédente · LB">${icon('prev')}</button>
      <button data-armax="replay-step" aria-label="Avancer d’un pas" title="Avancer d’un pas · X">${icon('step')}</button>
      <button data-armax="replay-next" aria-label="Manche suivante" title="Manche suivante · RB">${icon('next')}</button>
    </div>
    <div class="armax-replay-timeline" id="replay-timeline">
      <span data-replay-time></span>
      <div class="armax-replay-track">
        <div aria-hidden="true">${marks.join('')}</div>
        <input type="range" name="replay-position" aria-label="Position dans le duel" min="0" max="${clip.length}" value="0" step="1">
      </div>
      <span>${time(clip.length)}</span>
    </div>
    <select name="replay-speed" id="replay-speed" aria-label="Vitesse de lecture" title="Vitesse de lecture">
      <option value="0.25">× 0,25</option><option value="0.5">× 0,5</option>
      <option value="1" selected>× 1</option><option value="2">× 2</option><option value="4">× 4</option>
    </select>
    <div class="armax-replay-menu">
      <button data-armax="replay-fold" aria-expanded="true" aria-keyshortcuts="H"
        aria-controls="replay-actions replay-timeline replay-speed" aria-label="Réduire le lecteur"
        title="Réduire le lecteur · H">${icon('fold')}<span>Réduire</span></button>
      ${back}
    </div>
    <p data-replay-result role="status"></p>
  </section>`;
}

function summary(state) {
  const { winner, reason, wins } = state.result;
  const side = state.mode === 'local' ? 'J' + (winner + 1) : winner ? 'IA' : 'J1';
  const name = state.players[winner].profile.name;
  const title = state.teams ? 'L’équipe de ' + (side === 'IA' ? 'l’IA' : side) : side + ' · ' + name;
  return `${title} remporte le duel · ${wins.join(' – ')} · ${reason === 'KO_final' ? 'KO final' : 'Temps écoulé'} · État final identique`;
}

// The caller owns the same arena, renderer and HUD as the original duel.
// Playback has its own clock. Scrubbing never invokes the live input loop.
export function mountArmaxReplay(root, clip, paint) {
  const screen = root.querySelector('.armax-match');
  screen.classList.add('armax-replay');
  screen.setAttribute('aria-label', 'Relecture du duel');
  const touch = screen.querySelector('.armax-touch');
  if (touch) touch.inert = true;
  let replay;
  try {
    replay = createArmaxReplay(clip);
  } catch (error) {
    screen.insertAdjacentHTML('beforeend',
      `<section class="armax-replay-controls armax-replay-error"><p role="alert"></p>${back}</section>`);
    screen.querySelector('.armax-replay-error p').textContent = error.message;
    screen.querySelector('.armax-replay-error button').focus();
    return { frame() {}, dispose() {} };
  }

  screen.insertAdjacentHTML('beforeend', controls(clip));
  const panel = screen.querySelector('.armax-replay-controls');
  const action = (name) => panel.querySelector('[data-armax="replay-' + name + '"]');
  const toggle = action('toggle'), step = action('step'), start = action('start');
  const prev = action('prev'), next = action('next'), fold = action('fold');
  const speed = panel.querySelector('[name="replay-speed"]');
  const cursor = panel.querySelector('[name="replay-position"]');
  const timer = panel.querySelector('[data-replay-time]');
  const position = panel.querySelector('[data-replay-position]');
  const result = panel.querySelector('[data-replay-result]');
  panel.querySelector('[data-replay-stage]').textContent = ARMAX_STAGES.find((s) => s.id === clip.selection.stage).name;
  const clock = createSimulationClock();
  const scope = new AbortController();
  const options = { signal: scope.signal };
  let playing = !document.hidden && document.hasFocus(), remainder = 0;

  function setFolded(folded) {
    panel.dataset.folded = String(folded);
    const label = folded ? 'Déployer le lecteur' : 'Réduire le lecteur';
    fold.setAttribute('aria-expanded', String(!folded));
    fold.setAttribute('aria-label', label);
    fold.title = label + ' · H';
  }

  function render() {
    if (replay.verified || replay.error) playing = false;
    const current = time(replay.position);
    const detail = `Pas ${replay.position} / ${clip.length}`;
    cursor.value = replay.position;
    cursor.setAttribute('aria-valuetext', current + ' · ' + detail);
    cursor.style.setProperty('--progress', (100 * replay.position / clip.length) + '%');
    if (timer.textContent !== current) timer.textContent = current;
    position.textContent = detail;
    const label = playing ? 'Pause' : replay.verified ? 'Relire' : 'Lire';
    if (toggle.title !== label + ' · Start') {
      toggle.setAttribute('aria-label', label);
      toggle.title = label + ' · Start';
      toggle.querySelector('path').setAttribute('d', playing ? symbols.pause : symbols.play);
    }
    step.disabled = replay.verified;
    start.disabled = !replay.position;
    prev.disabled = replay.state.round === 1;
    next.disabled = replay.state.round === clip.rounds.length;
    const status = replay.error || (replay.verified ? summary(replay.state) : '');
    if (result.textContent !== status) {
      result.textContent = status;
      if (status) setFolded(false);
    }
    if (replay.error) {
      for (const control of panel.querySelectorAll('button:not([data-armax="selection"]),input,select')) control.disabled = true;
      panel.querySelector('[data-armax="selection"]').focus();
    }
    paint(replay.state);
  }
  fold.addEventListener('click', () => {
    setFolded(panel.dataset.folded !== 'true');
    fold.focus({ preventScroll: true });
  }, options);
  document.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyH' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    fold.click();
  }, options);

  function resetClock() {
    clock.reset(performance.now());
    remainder = 0;
  }
  function pause() {
    if (!playing) return;
    playing = false;
    render();
  }
  function move(control, update) {
    playing = false;
    update();
    render();
    if (control.disabled && !replay.error) toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', () => {
    if (replay.verified) replay.seek(0);
    playing = !playing;
    resetClock();
    render();
  }, options);
  start.addEventListener('click', () => move(start, () => replay.seek(0)), options);
  step.addEventListener('click', () => move(step, replay.step), options);
  prev.addEventListener('click', () => move(prev, () => replay.round(replay.state.round - 1)), options);
  next.addEventListener('click', () => move(next, () => replay.round(replay.state.round + 1)), options);
  cursor.addEventListener('input', () => move(cursor, () => replay.seek(cursor.valueAsNumber)), options);
  speed.addEventListener('change', resetClock, options);
  window.addEventListener('blur', pause, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, options);

  function frame(now) {
    if (scope.signal.aborted || !playing) return;
    const batch = clock.advance(now);
    if (batch.interrupted || document.hidden) return pause();
    remainder += batch.steps * Number(speed.value);
    const count = Math.floor(remainder);
    if (count < 1) return;
    remainder -= count;
    replay.seek(replay.position + count);
    render();
  }
  render();
  toggle.focus({ preventScroll: true });
  return { frame, dispose() { scope.abort(); } };
}
