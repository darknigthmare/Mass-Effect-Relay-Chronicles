import { ARMAX_RULES } from './armax-engine.js';
import { esc } from './armax-guide.js';
import { gamepadFocusNeighbor, gamepadFocusables } from './gamepad-controls.js';

const symbols = {
  resume: 'M7 4 19 12 7 20Z',
  guide: 'M3 5 12 7 21 5V18L12 20 3 18ZM12 7V20',
  'guide-p2': 'M3 5 12 7 21 5V18L12 20 3 18ZM12 7V20',
  'practice-panel': 'M4 7H11M15 7H20M13 5V9M4 17H8M12 17H20M10 15V19',
  restart: 'M4 5V11H10M4 11A8 8 0 1 1 6 18',
  'tournament-forfeit': 'M5 21V4H19L16 9 19 14H5',
  fullscreen: 'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
  'toggle-touch': 'M3 6H21V18H3ZM7 10V14M5 12H9M15 13H15.5M18 11H18.5',
  selection: 'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z',
  exit: 'M11 4H4V20H11M10 12H21M16 7 21 12 16 17',
};

function action(name, label, toggle) {
  const pressed = toggle == null ? '' : ` aria-pressed="${Boolean(toggle)}"`;
  return `<button type="button" data-armax="${name}"${pressed}>
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[name]}"/></svg>
    <span>${label}</span>
  </button>`;
}

function combatant(state, side, baseUrl) {
  const { profile, hp, shield } = state.players[side];
  const title = !side ? 'J1' : state.mode === 'local' ? 'J2' : state.mode === 'training' ? 'Cible' : 'IA';
  const reserve = state.teams?.[side]?.partner;
  const points = state.wins?.[side] ?? 0;
  const life = Math.min(100, Math.max(0, (hp * 100) / profile.life));
  return `<div class="armax-pause-side">
    <div class="armax-pause-art"><img alt="" src="${esc(baseUrl + profile.sprite)}"></div>
    <div class="armax-pause-info">
      <small>${title} · ${points} manche${points > 1 ? 's' : ''}</small>
      <strong>${esc(profile.name)}</strong>
      <div class="armax-pause-life" aria-hidden="true"><i style="width:${life}%"></i></div>
      <span>${hp} PV · ${shield} prot.</span>
      ${reserve ? `<span class="armax-pause-partner">${esc(reserve.profile.name)} · ${reserve.hp ? reserve.hp + ' PV' : 'KO'}</span>` : ''}
    </div>
  </div>`;
}

export function pauseMarkup(
  state,
  { rush, tournament, challenge, stageName, touch, fullscreen, fullscreenAvailable, baseUrl = './' } = {},
) {
  const local = state.mode === 'local';
  const training = state.mode === 'training' && !challenge;
  const mode = rush ? 'Série de boss' : tournament ? 'Tournoi' : challenge ? 'Défi' :
    training ? 'Entraînement' : local ? 'Duel local' : state.players[1].profile.encounter ? 'Affrontement' : 'Duel contre l’IA';
  const format = { assist: 'Assistance', tag: 'Relais', hybrid: 'Hybride' }[state.teamMode];
  const time = Math.ceil(state.roundFrames / ARMAX_RULES.hz);
  const subtitle = challenge?.spec?.name || stageName;
  const commands = [
    action('resume', 'Reprendre'),
    action('guide', local ? 'Guide de J1' : 'Guide des coups'),
    local && action('guide-p2', 'Guide de J2'),
    training && action('practice-panel', 'Laboratoire'),
    !rush && !tournament && action('restart', challenge ? 'Rejouer le défi' : 'Recommencer'),
    tournament && action('tournament-forfeit', 'Déclarer forfait'),
    action('toggle-touch', touch ? 'Masquer les commandes' : 'Afficher les commandes', touch),
    fullscreenAvailable && action('fullscreen', fullscreen ? 'Quitter le plein écran' : 'Plein écran', fullscreen),
    action('selection', 'Sélection'),
    action('exit', 'Quitter Armax'),
  ];
  return `<div class="armax-pause-menu" role="dialog" aria-modal="true" aria-labelledby="armax-pause-title">
    <header>
      <div><span class="armax-pause-mode">${mode}${format ? ' · ' + format : ''}</span><h2 id="armax-pause-title">Pause</h2></div>
      <div class="armax-pause-stage">${subtitle ? `<strong>${esc(subtitle)}</strong>` : ''}
        <span>${state.repertoire ? 'Répertoire' : 'Classique'} · Manche ${state.round} · ${time} s</span>
      </div>
    </header>
    <nav aria-label="Actions de pause">${commands.filter(Boolean).join('')}</nav>
    <section class="armax-pause-versus" aria-label="État du duel">
      ${combatant(state, 0, baseUrl)}${combatant(state, 1, baseUrl)}
    </section>
    <footer>
      ${rush ? '<strong role="status">Quitter ce duel coûte une tentative.</strong>' : ''}
      <span>Échap ou Start pour reprendre</span>
    </footer>
  </div>`;
}

// The frame is replaced when a setting changes. Scope the keyboard handler
// to that frame so there is no listener left behind after resuming.
export function bindPause(panel) {
  const menu = panel.querySelector('.armax-pause-menu');
  menu.addEventListener('keydown', (event) => {
    const directions = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    const direction = directions[event.key];
    if (!direction && event.key !== 'Home' && event.key !== 'End') return;
    const controls = gamepadFocusables(menu);
    const target = direction ? gamepadFocusNeighbor(controls, event.target, direction)
      : event.key === 'End' ? controls.at(-1) : controls[0];
    if (!target) return;
    event.preventDefault();
    target.focus();
  });
}
