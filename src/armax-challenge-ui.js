import { activeBeacon, challengePrompt, challenges } from './armax-challenges.js';
import { esc } from './armax-guide.js';
import { ARMAX_RULES } from './armax-engine.js';

const time = (frames) => Math.floor((frames * 100) / ARMAX_RULES.hz) / 100;

export function challengeMarkup(game) {
  return `<div class="armax-trial-bar">
    <div class="armax-trial-info"><div><span class="armax-kicker">${esc(game.spec.name)}</span>
    <strong data-trial-prompt role="status"></strong></div>
    <div class="armax-trial-count"><b data-trial-score></b> / ${game.spec.count}</div></div>
    <div class="armax-trial-outcomes">${Array.from({ length: game.spec.count }, () => '<i></i>').join('')}</div>
    <progress data-trial-progress aria-label="Temps disponible" max="${game.spec.seconds * ARMAX_RULES.hz}"></progress>
  </div>`;
}

// Same centred 16:9 camera and floor as the simulation, including on tall screens.
export function challengeMarkers(game) {
  if (game.spec.id !== 'escape') return '';
  return `<svg data-beacon viewBox="-8 0 16 9" aria-hidden="true">
    <g class="armax-route-anchor">
      <ellipse cy="7.2" rx=".7" ry=".16" fill="#8beaff44" stroke="#b6ebfc" stroke-width=".04"/>
      <line y1="7.2" x1="0" x2="0" stroke="#d2f6ff" stroke-width=".04" stroke-dasharray=".09 .06"/>
      <g class="armax-route-marker">
        <path d="M0 -.66 L.57 -.32 V.32 L0 .66 L-.57 .32 V-.32 Z" stroke="#aeecff" stroke-width=".065" fill="#092339"/>
        <text y=".19" text-anchor="middle" font-size=".55" font-weight="700" fill="#f1c681"></text>
      </g>
    </g></svg>`;
}

export function paintChallenge(root, game, state) {
  const { spec, index, completed, score, outcomes, transition } = game;
  const panel = root.querySelector('.armax-trial-bar');
  const prompt = panel.querySelector('[data-trial-prompt]');
  const text = challengePrompt(game, state);
  if (prompt.textContent !== text) prompt.textContent = text;
  panel.querySelector('[data-trial-score]').textContent = score;
  panel.querySelector('progress').value = state.roundFrames;
  panel.querySelectorAll('.armax-trial-outcomes i').forEach((pip, i) => {
    pip.dataset.state = i < index ? (outcomes[i] ? 'hit' : 'miss') : i === index ? 'active' : 'pending';
  });
  if (spec.id === 'relay') {
    root.querySelector('[data-armax="assist"]').disabled = index !== 0;
    root.querySelector('[data-armax="partner"]').disabled = index !== 1;
    for (const button of root.querySelectorAll('[data-armax-attack]')) button.disabled = index !== 2;
  }
  if (spec.id === 'escape') {
    const svg = root.querySelector('[data-beacon]'),
      marker = activeBeacon(game);
    svg.hidden = !marker || state.paused;
    svg.style.display = svg.hidden ? 'none' : '';
    if (marker) {
      const y = marker.high ? 5.45 : 6.5;
      svg.querySelector('.armax-route-anchor').setAttribute('transform', 'translate(' + marker.x + ' 0)');
      svg.querySelector('line').setAttribute('y2', y);
      svg.querySelector('.armax-route-marker').setAttribute('transform', 'translate(0 ' + y + ')');
      svg.querySelector('text').textContent = index === 3 ? '✓' : index + 1;
    }
  }
  root.querySelector('[data-round]').textContent =
    spec.id === 'moving' || spec.id === 'guard'
      ? Math.min(spec.count, index + (transition || completed !== null ? 0 : 1)) + ' / ' + spec.count
      : 'Défi';
}

export function challengeResult(game) {
  const { spec, completed, score, feedback, elapsed } = game;
  const next = challenges[(challenges.indexOf(spec) + 1) % challenges.length];
  return `<div><p class="armax-eyebrow">${esc(spec.name)}</p>
    <h2>${completed ? 'Défi réussi' : 'Défi manqué'} · ${score}/${spec.count}</h2>
    <p>Objectif · ${spec.required}/${spec.count} · Temps actif · ${time(elapsed).toFixed(2).replace('.', ',')} s</p>
    <p>${esc(completed ? feedback : spec.tip)}</p>
    <button class="primary" data-armax="restart">Réessayer</button>
    <button class="secondary" data-armax="challenge-next">Défi suivant · ${esc(next.name)}</button>
    <button class="secondary" data-armax="selection">Sélection</button>
    <button class="secondary" data-armax="exit">Quitter Armax</button></div>`;
}
