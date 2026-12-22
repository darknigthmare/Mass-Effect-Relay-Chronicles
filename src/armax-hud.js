import { ARMAX_RULES } from './armax-engine.js';
import { armaxResourceLabel } from './armax-moves.js';
import { TEAM_RULES, canTag } from './armax-team.js';
import { esc } from './armax-guide.js';
import { teamMarkup, paintTeamHud, teamControls } from './armax-team-ui.js';

// Normalised face centres in the original transparent plates. Only the HUD
// crops these portraits. World coordinates and the texture UVs are unchanged.
const faces = {
  nacre_mara_vey: [46, 10, 310],
  nacre_tavin_rhex: [44, 9, 285],
  nacre_ilyra_senn: [46, 9, 285],
  nacre_keela_vess: [52, 10, 275],
  nacre_ghoran_brakk: [59, 19, 205],
  nacre_neral_vesh: [62, 10, 285],
  nacre_selek_dhan: [63, 10, 270],
  nacre_varek_hesk: [49, 11, 285],
  nacre_dalo_ruun: [49, 29, 202],
  nacre_nyra_korr: [48, 10, 278],
};

export function faceCrop(profile) {
  if (faces[profile.id]) return faces[profile.id];
  const [w, h] = profile.nativeSize ?? [1, 1];
  const [x, y, r, b] = profile.visualBounds ?? [0, 0, w, h];
  const device = profile.encounter?.stationary || b - y < 0.76 * h;
  return [(50 * (x + r)) / w, (100 * (y + (b - y) * (device ? 0.48 : 0.19))) / h, device ? 113 : 168];
}

export const gaugePercent = (value, capacity) => Math.max(0, Math.min(100, (value * 100) / Math.max(1, capacity)));

export function powerState(player, team, mode) {
  const count = Math.floor(player.meter / ARMAX_RULES.superCost);
  const duo =
    canTag(mode) &&
    team?.partner.hp > 0 &&
    !team.cooldown &&
    !team.tag &&
    !team.assist &&
    !team.duo &&
    player.meter >= TEAM_RULES.duoCost;
  return { count, duo: !!duo, level: duo ? 'Duo' : count ? 'Super' : team ? 'Coordination' : 'Énergie' };
}

const shield =
  '<svg viewBox="0 0 12 14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 1 11 3V7Q10 11 6 13 2 11 1 7V3Z"/></svg>';
const cross =
  '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M4 0h4v4h4v4H8v4H4V8H0V4h4Z"/></svg>';
function gauges(state, i) {
  const p = state.players[i],
    team = state.teams?.[i];
  const tag =
    state.mode === 'local'
      ? ''
      : i === 0
        ? 'J1'
        : state.mode === 'training'
          ? 'J2'
          : p.profile.encounter
            ? 'Cible'
            : 'IA';
  return `<div class="armax-health armax-p${i}" data-player="${i}">
    <div class="armax-portrait"><div><img alt=""></div></div>
    <div class="armax-vitals">
      <div class="armax-name">${tag ? '<b>' + tag + '</b>' : ''}<strong></strong>
        <span data-wins="${i}">${Array.from({ length: state.roundsToWin }, () => '<i></i>').join('')}</span>
      </div>
      <div class="armax-life"><div class="armax-track"><u></u><i data-life="${i}"></i></div></div>
      <div class="armax-shield"><div class="armax-track"><i data-shield="${i}"></i></div></div>
      <div class="armax-values">
        <span>${cross}<b data-hp="${i}"></b></span><span>${shield}<b data-shield-value="${i}"></b></span>
      </div>
    </div>
    ${team ? teamMarkup(i) : ''}
  </div>
  <div class="armax-power armax-p${i}" data-power="${i}">
    <div class="armax-charge"><b data-level></b></div>
    <div class="armax-battery">
      <div class="armax-energy"><strong></strong><b data-meter-value="${i}"></b></div>
      <div class="armax-gauge"><i data-meter="${i}"></i></div>
      <small data-resource="${i}"></small>
    </div>
  </div>`;
}

export function hudMarkup(state) {
  return `<div class="armax-hud">${gauges(state, 0)}${gauges(state, 1)}
   <div class="armax-round-call" aria-hidden="true" hidden></div>
   <div class="armax-chrono">
    <div class="armax-clock">
     <svg class="armax-dial" viewBox="0 0 132 112" fill="none" aria-hidden="true">
      <path d="M1 2H131L114 73 94 94H38L18 73Z" fill="#041322" fill-opacity=".86" stroke="#91c3db" stroke-opacity=".7"/>
      <path d="M7 5L23 71 40 88H55" stroke="#70dfff" stroke-width="2"/>
      <path d="M125 5L109 71 92 88H77" stroke="#ffae58" stroke-width="2"/>
      <path d="M19 7H113M45 95H87M51 99H81" stroke="#8eaece" opacity=".65"/>
      <path d="M33 13H99" stroke="#afdaff" stroke-dasharray="2 4" stroke-width="3" opacity=".5"/>
     </svg>
     <strong data-clock>99</strong><span data-round></span>
    </div>
    <button type="button" class="armax-pause-key" data-armax="pause" aria-label="Pause" title="Pause · Échap"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>
   </div>
  </div>`;
}

function portrait(panel, p, baseUrl, local, i) {
  if (panel.dataset.actor === p.id) return;
  const [x, y, scale] = faceCrop(p);
  panel.dataset.actor = p.id;
  const image = panel.querySelector('.armax-portrait img');
  image.src = baseUrl + p.sprite;
  image.style.width = scale + '%';
  image.style.transform = `translate(-${x}%,-${y}%)`;
  const title = panel.querySelector('.armax-name strong');
  title.textContent = (local ? 'J' + (i + 1) + ' · ' : '') + p.name;
  title.dataset.long = String(title.textContent.length > 18);
}

export function paintGauges(root, state, baseUrl, side) {
  if (state.teams) paintTeamHud(root, state, baseUrl, side);
  state.players.forEach((p, i) => {
    const panel = root.querySelector('[data-player="' + i + '"]'),
      power = root.querySelector('[data-power="' + i + '"]');
    const swapped = panel.dataset.actor !== p.profile.id;
    portrait(panel, p.profile, baseUrl, state.mode === 'local', i);
    const health = gaugePercent(p.hp, p.profile.life),
      barrier = gaugePercent(p.shield, p.profile.shield);
    panel.dataset.ko = String(!p.hp);
    panel.dataset.critical = String(health <= 25);
    panel.dataset.protected = String(!!p.shield);
    const trail = panel.querySelector('.armax-life u');
    trail.style.transition = swapped || state.paused || root.querySelector('.armax-replay') ? 'none' : '';
    trail.style.width = health + '%';
    panel.querySelector('[data-life]').style.width = health + '%';
    panel.querySelector('[data-hp]').textContent = `${p.hp} / ${p.profile.life} PV`;
    panel.querySelector('i[data-shield]').style.width = barrier + '%';
    const reserves = p.specialCharges !== null && (!state.repertoire || p.profile.encounter);
    const protection = panel.querySelector('[data-shield-value]');
    protection.textContent = `${p.shield} protection` + (reserves ? ` · ${p.specialCharges}/2 réserves` : '');
    if (reserves) protection.dataset.brief = `${p.shield} · ${p.specialCharges}/2 rés.`;
    else delete protection.dataset.brief;
    const wins = panel.querySelector('[data-wins]');
    wins.setAttribute('aria-label', state.wins[i] + ' sur ' + state.roundsToWin + ' manches');
    wins.querySelectorAll('i').forEach((pip, n) => pip.classList.toggle('won', n < state.wins[i]));
    const { count, duo, level } = powerState(p, state.teams?.[i], state.teamMode);
    power.dataset.ready = duo ? 'duo' : count ? 'super' : 'empty';
    power.querySelector('[data-level]').textContent = count;
    power.querySelector('.armax-energy strong').textContent = level;
    power.querySelector('[data-meter]').style.width = gaugePercent(p.meter, ARMAX_RULES.maxMeter) + '%';
    power.querySelector('[data-meter-value]').textContent = `${p.meter} / ${ARMAX_RULES.maxMeter}`;
    power.querySelector('[data-resource]').textContent = armaxResourceLabel(p);
  });
  const call = root.querySelector('.armax-round-call');
  if (state.paused || state.phase !== 'playing') call.hidden = true;
  else if (call.dataset.announced !== String(state.round) && !root.querySelector('.armax-replay')) {
    call.dataset.announced = state.round;
    call.textContent = 'Manche ' + state.round;
    call.hidden = false;
  }
  const seconds = Math.ceil(state.roundFrames / ARMAX_RULES.hz);
  root.querySelector('[data-clock]').textContent = String(seconds).padStart(2, '0');
  root.querySelector('.armax-clock').dataset.hurry = String(seconds <= 10);
  root.querySelector('[data-round]').textContent = 'Manche ' + state.round;
}

const hitKeys = [
  ['L', 'Léger', 'L'],
  ['M', 'Moyen', 'M'],
  ['H', 'Lourd', 'H'],
  ['S', 'Spécial', 'S'],
];
export function touchControls(state) {
  const repertoire = state.repertoire;
  const moves = [
    ...hitKeys,
    ...(repertoire ? [2, 3, 4].map((n) => ['S' + n, 'Spécial ' + n, 'S' + n]) : []),
    ['super', 'Super', 'Super'],
    ['throw', 'Prise', 'Prise'],
  ];
  return `<div class="armax-touch" aria-label="Commandes tactiles">
   <div class="armax-dpad">
     <button data-armax-hold="left" aria-label="Se déplacer à gauche">‹</button>
     <button data-armax-hold="right" aria-label="Se déplacer à droite">›</button>
     <button data-armax-hold="down" aria-label="S’accroupir">⌄</button>
     <button data-armax="jump" aria-label="Sauter">⌃</button>
     <button data-armax-hold="guard">Garde</button>
   </div>
   <div class="armax-attacks">${moves.map(([id, label, short]) => `<button data-armax-attack="${id}" aria-label="${esc(label)}">${short}</button>`).join('')}
    <button data-armax="taunt" aria-label="Provocation">Prov.</button>
    ${teamControls(state.teamMode)}
   </div>
 </div>`;
}
