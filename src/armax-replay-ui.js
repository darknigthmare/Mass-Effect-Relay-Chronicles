import { ARMAX_RULES } from './armax-engine.js';
import { createSimulationClock } from './simulation-clock.js';
import { createArmaxReplay } from './armax-replay.js';

const format = { solo: 'Solo', tag: 'Relais', assist: 'Assistance', hybrid: 'Hybride' };
const difficulty = { easy: 'Découverte', standard: 'Standard', veteran: 'Vétéran' };

function time(position) {
  const seconds = Math.floor(position / ARMAX_RULES.hz);
  return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

function controls(clip) {
  const setup = clip.selection;
  const rival = setup.mode === 'local' ? 'J1 contre J2' : 'IA · ' + (difficulty[setup.difficulty] ?? 'Standard');
  return `<section class="armax-replay-controls" aria-label="Commandes de relecture">
    <div class="armax-replay-timeline">
      <span data-replay-time></span>
      <input type="range" name="replay-position" aria-label="Position dans le duel" min="0" max="${clip.length}" value="0" step="1">
      <span>${time(clip.length)}</span>
    </div>
    <div class="armax-replay-actions">
      <button class="primary" data-armax="replay-toggle">Pause</button>
      <button class="secondary" data-armax="replay-start">Début</button>
      <button class="secondary" data-armax="replay-step">+ 1 pas</button>
      <button class="secondary" data-armax="replay-prev" aria-label="Manche précédente">← Manche</button>
      <button class="secondary" data-armax="replay-next" aria-label="Manche suivante">Manche →</button>
      <select name="replay-speed" aria-label="Vitesse de lecture">
        <option value="0.25">× 0,25</option><option value="0.5">× 0,5</option>
        <option value="1" selected>× 1</option><option value="2">× 2</option><option value="4">× 4</option>
      </select>
    </div>
    <p class="armax-replay-meta">
      <span>${rival} · ${format[setup.teamMode]} · ${setup.rules === 'classic' ? 'Classique' : 'Répertoire'}</span>
      <span data-replay-position></span>
    </p>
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
  const title = screen.querySelector('.armax-header h1');
  title.textContent = 'Relecture · ' + title.textContent;
  screen.querySelector('.armax-touch').inert = true;
  let replay;
  try {
    replay = createArmaxReplay(clip);
  } catch (error) {
    const message = document.createElement('p');
    message.setAttribute('role', 'alert');
    message.textContent = error.message;
    screen.append(message);
    screen.querySelector('[data-armax="selection"]').focus();
    return { frame() {}, dispose() {} };
  }

  screen.insertAdjacentHTML('beforeend', controls(clip));
  const panel = screen.querySelector('.armax-replay-controls');
  const action = (name) => panel.querySelector('[data-armax="replay-' + name + '"]');
  const toggle = action('toggle'), step = action('step'), start = action('start');
  const prev = action('prev'), next = action('next');
  const speed = panel.querySelector('[name="replay-speed"]');
  const cursor = panel.querySelector('[name="replay-position"]');
  const timer = panel.querySelector('[data-replay-time]');
  const position = panel.querySelector('[data-replay-position]');
  const result = panel.querySelector('[data-replay-result]');
  const clock = createSimulationClock();
  const scope = new AbortController();
  const options = { signal: scope.signal };
  let playing = !document.hidden && document.hasFocus(), remainder = 0;

  function render() {
    if (replay.verified || replay.error) playing = false;
    const current = time(replay.position);
    const detail = `Pas ${replay.position} / ${clip.length}`;
    cursor.value = replay.position;
    cursor.setAttribute('aria-valuetext', current + ' · ' + detail);
    timer.textContent = current;
    position.textContent = detail;
    const label = playing ? 'Pause' : replay.verified ? 'Relire' : 'Lire';
    if (toggle.textContent !== label) toggle.textContent = label;
    step.disabled = replay.verified;
    start.disabled = !replay.position;
    prev.disabled = replay.state.round === 1;
    next.disabled = replay.state.round === clip.rounds.length;
    const status = replay.error || (replay.verified ? summary(replay.state) : '');
    if (result.textContent !== status) result.textContent = status;
    if (replay.error) {
      for (const control of panel.querySelectorAll('button,input,select')) control.disabled = true;
      screen.querySelector('[data-armax="selection"]').focus();
    }
    paint(replay.state);
  }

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
  // The view resizes the WebGL buffer even when the playback clock is paused.
  // Repaint that same pose after resizing instead of advancing the simulation.
  const resize = new ResizeObserver(() => {
    if (!scope.signal.aborted && !playing) paint(replay.state);
  });
  resize.observe(screen.querySelector('.armax-arena'));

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
  return { frame, dispose() { scope.abort(); resize.disconnect(); } };
}
