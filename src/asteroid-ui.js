import {
  ASTEROID_ENGINES,
  applyAsteroidAction,
  asteroidAvailable,
  asteroidReport,
  coolantCircuit,
} from './asteroid-rescue.js';

const names = { west: 'Ouest', central: 'Centre', east: 'Est' };
const options = {
  rescue: ['Évacuer les otages', 'Les trois otages survivront. Balak quittera X57.'],
  chase: ['Poursuivre Balak', 'Les trois otages mourront. Vous déciderez ensuite du sort de Balak.'],
  custody: ['Remettre Balak à l’Alliance', 'Une patrouille prendra en charge le prisonnier.'],
  abandoned: ['Laisser Balak sur X57', 'Il restera sur place sans équipe pour confirmer sa survie.'],
  dead: ['Condamner Balak à mort', 'Sa mort sera définitive.'],
};
const outcomes = {
  escaped: ['Balak en fuite', 'Balak s’est échappé. Un nouveau contact est possible.'],
  custody: ['Balak détenu', 'L’Alliance a placé Balak en détention. Il ne peut pas revenir tant qu’il y reste.'],
  abandoned: ['Sort de Balak inconnu', 'Balak est resté sur X57. Sa survie et son éventuel retour restent incertains.'],
  dead: ['Mort de Balak confirmée', 'Balak est mort. Aucun retour n’est possible.'],
};
const status = {
  cooling: 'Neutraliser les propulseurs',
  evacuation: 'Choisir la priorité',
  detention: 'Décider du sort de Balak',
  complete: 'Consulter le bilan',
};
const stages = { evacuation: ['rescue', 'chase'], detention: ['custody', 'abandoned', 'dead'] };
function button(id, text, cls = 'secondary', props = '') {
  return `<button type="button" class="${cls}" data-do="asteroid" data-id="${id}" ${props}>${text}</button>`;
}

export function renderAsteroidAccess(state) {
  if (!asteroidAvailable(state)) return '';
  const report = asteroidReport(state);
  return button(
    'open',
    `<span>DLC</span><strong>Astéroïde X57</strong><small>${report ? status[report.stage] : 'Détresse sur Terra Nova'} ›</small>`,
    'x57-link',
  );
}

function summary(r) {
  const who = r.hostages.pending
    ? '3 otages en attente'
    : r.hostages.dead
      ? '3 otages décédés · aucun survivant'
      : '3 otages secourus · aucun décès';
  const lines = [
    ['Propulseurs', r.disabled.length + ' / 3 à l’arrêt'],
    ['Terra Nova', r.orbitSafe ? 'Collision évitée' : 'Trajectoire de collision'],
    ['Bâtiment principal', who, r.hostages.dead],
    ['Balak', r.outcome ? outcomes[r.outcome][0] : r.priority ? 'Intercepté' : 'Sur X57'],
  ];
  return `<dl>${lines.map(([label, value, loss]) => `<div class="decision-fact${loss ? ' loss' : ''}"><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}

export function renderAsteroidReport(state) {
  const r = asteroidReport(state);
  if (!r) return '';
  const detail = r.outcome
    ? outcomes[r.outcome][1]
    : state.ending
      ? 'Intervention inachevée.'
      : status[r.stage] + ' depuis la carte du Normandy.';
  return `<section class="decision-report x57-report" data-asteroid-report="${r.stage}">
    <h3>Astéroïde X57 · DLC</h3><article>${summary(r)}<p>${detail}</p></article></section>`;
}

// A schematic of the approach. Its three labels share the same order as the
// engine selectors. The amber markers disappear when a circuit is online.
function map(r, selected) {
  const disabled = r?.disabled ?? [];
  const safe = !!r?.orbitSafe;
  const points = [
    [93, 149],
    [169, 85],
    [265, 150],
  ];
  const nodes = points
    .map(([x, y], i) => {
      const id = ASTEROID_ENGINES[i],
        done = disabled.includes(id);
      return `<g transform="translate(${x} ${y})" color="${done ? '#69f5d6' : '#ffb26b'}">
      ${done ? '' : `<path d="M-5 0L-4 40L0 61L4 40L5 0" fill="url(#x57-plume)"/>`}
      ${selected === id ? '<circle r="21" fill="none" stroke="#f4fbff" stroke-dasharray="6 3"/>' : ''}
      <circle r="14" fill="#081727" stroke="currentColor" stroke-width="2"/>
      <text y="5" font-size="15" font-weight="600" text-anchor="middle" fill="currentColor">${done ? '✓' : i + 1}</text>
    </g>`;
    })
    .join('');
  return `<figure class="x57-map"><svg viewBox="0 0 420 258" role="img" aria-label="Plan de X57, propulseurs à l’arrêt ${disabled.length} sur 3. ${safe ? 'Collision évitée' : 'Collision avec Terra Nova prévue'}">
    <defs>
      <pattern id="x57-grid" x="0" y="0" width="23" height="23" patternUnits="userSpaceOnUse"><path d="M0 23V0H23" stroke="#85baf0" stroke-opacity=".15" fill="none"/></pattern>
      <linearGradient id="x57-plume" x2="0" y2="1"><stop stop-color="#fff3c9"/><stop offset=".31" stop-color="#ff9759"/><stop offset="1" stop-color="#ff9759" stop-opacity="0"/></linearGradient>
      <radialGradient id="x57-planet" cx="70%" cy="60%" r="74%"><stop stop-color="#021124"/><stop offset=".83" stop-color="#0e4667"/><stop offset=".97" stop-color="#488eba"/><stop offset="1" stop-color="#befcff"/></radialGradient>
    </defs>
    <rect width="420" height="258" fill="url(#x57-grid)"/>
    <g fill="none" stroke="#699cc7" opacity=".5"><circle cx="170" cy="125" r="115"/><circle cx="170" cy="125" r="108" stroke-dasharray="1 9"/></g>
    <circle cx="477" cy="130" r="123" fill="url(#x57-planet)"/>
    <path d="M37 135L66 91L119 57L160 65L204 38L269 62L303 116L288 167L212 183L194 200L125 184L98 193L52 179Z" fill="#25425b" stroke="#8abbd2"/>
    <g stroke="#bce2ef" stroke-opacity=".18">
      <path d="M37 135L66 91L119 57L112 113L64 153Z" fill="#54829a"/>
      <path d="M119 57L160 65L204 38L166 107L112 113Z" fill="#486982"/>
      <path d="M204 38L269 62L303 116L221 95Z" fill="#7397a8"/>
      <path d="M204 38L221 95L166 107Z" fill="#84a9be"/>
      <path d="M221 95L303 116L252 130L212 183Z" fill="#486780"/>
      <path d="M64 153L112 113L166 107L125 184Z" fill="#2f5368"/>
      <path d="M125 184L166 107L221 95L212 183L194 200Z" fill="#20354b"/>
      <path d="M125 184L168 149L212 183L194 200Z" fill="#142739"/>
    </g>
    <path d="M93 149L169 85L265 150L174 139Z" stroke="#e0f7ff" stroke-dasharray="4 4" stroke-opacity=".65" fill="none"/>
    <path d="M167 132h14v14h-14z" fill="#102434" stroke="#bcf5ff" stroke-width="2"/>
    <text x="174" y="166" fill="#c6f4ff" font-size="12" text-anchor="middle">BASE</text>
    <path d="${safe ? 'M303 113Q340 97 350 17l-8 9m8-9 5 11' : 'M303 113L367 120l-9-8m9 8-11 5'}" fill="none" stroke="${safe ? '#69f5d6' : '#ffb26b'}" stroke-width="2"/>
    <text x="407" y="237" fill="#d4f1ff" font-size="13" text-anchor="end">TERRA NOVA</text>
    <text x="14" y="25" fill="#a5cbdf" font-size="13">X57</text>
    ${nodes}
  </svg><figcaption class="${safe ? 'quiet' : ''}">${safe ? 'Terra Nova hors de danger' : 'Risque de collision avec Terra Nova'}</figcaption></figure>`;
}

function cooling(data, r, id) {
  const c = coolantCircuit(id, data[id]);
  const directions = [
    [1, 'nord', '24 0'],
    [2, 'est', '48 24'],
    [4, 'sud', '24 48'],
    [8, 'ouest', '0 24'],
  ];
  const tiles = c.cells
    .map((mask, index) => {
      const edges = directions.filter(([bit]) => mask & bit);
      const port = index === c.entry ? 'entrée à l’ouest, ' : index === c.exit ? 'sortie à l’est, ' : '';
      const label = `Ligne ${1 + Math.floor(index / 4)}, colonne ${1 + (index % 4)}, ${port}${edges.map((e) => e[1]).join(' et ')}, ${c.live.includes(index) ? 'irriguée' : 'à raccorder'}. Tourner`;
      const icon = `<svg aria-hidden="true" viewBox="0 0 48 48"><path d="M${edges[0][2]}L24 24L${edges[1][2]}"/><circle cx="24" cy="24" r="4"/></svg>`;
      return button(
        'turn-' + id + '-' + index,
        icon,
        'x57-cell' + (c.live.includes(index) ? ' live' : ''),
        `aria-label="${label}"`,
      );
    })
    .join('');
  return `<div class="eyebrow">Refroidissement · ${names[id]}</div>
    <h3>Relier les douze cases</h3>
    <p>Chaque pression fait tourner un conduit d’un quart de tour vers la droite. Faites circuler le fluide de la flèche jusqu’au losange en traversant chaque case.</p>
    <div class="x57-grid">
      <span class="inlet" style="grid-row:${1 + Math.floor(c.entry / 4)}" aria-hidden="true">➜</span>
      <span class="outlet" style="grid-row:${1 + Math.floor(c.exit / 4)}" aria-hidden="true">◇</span>
      ${tiles}
    </div>
    <div class="x57-meter" role="status">${c.live.length} / 12 cases alimentées${c.live.length === 12 ? ' · raccordez la sortie' : ''}</div>`;
}

function panel(state, r, id, proposal) {
  if (!r)
    return `<div class="eyebrow">Signal de détresse · Terra Nova</div><h3>Dévier l’astéroïde</h3>
    <p>Trois propulseurs poussent X57 vers la colonie. Depuis le Normandy, détournez le fluide de refroidissement pour les arrêter.</p>
    <p>Dans le bâtiment principal, Balak retient trois personnes en otage. Une navette se tient prête.</p>${button('start', 'Prendre la liaison', 'primary')}`;
  if (r.stage === 'cooling') return cooling(state.asteroidRescue, r, id);
  if (r.stage === 'complete')
    return `<div class="eyebrow">Transmission terminée</div><h3>${r.hostages.dead ? 'Aucun otage n’a survécu' : 'Les trois otages sont à bord'}</h3>
    <p>${outcomes[r.outcome][1]}</p><div class="decision-report">${summary(r)}</div>`;
  const actions = stages[r.stage];
  if (actions.includes(proposal)) {
    const [label, consequence] = options[proposal];
    return `<div class="eyebrow">Ordre définitif</div><h3>${label}</h3><p>${consequence}</p>
      <div class="x57-confirm">${button('cancel', 'Revenir au choix')}${button('commit-' + proposal, 'Confirmer l’ordre', 'primary')}</div>`;
  }
  const route = r.stage === 'evacuation';
  return `<div class="eyebrow">${route ? 'Bâtiment principal' : 'Poursuite terminée'}</div>
    <h3>${route ? 'Une seule navette' : 'Balak est aux arrêts'}</h3>
    <p>${route ? 'La colonie est sauve. La navette peut encore atteindre le refuge des trois otages ou intercepter Balak avant son départ.' : 'La navette a intercepté Balak. Les trois otages sont morts avant l’arrivée des secours.'}</p>
    ${actions.map((action) => button('select-' + action, `<strong>${options[action][0]}</strong><span>${options[action][1]}</span>`, 'x57-choice')).join('')}`;
}

function selected(r, ui) {
  const remaining = ASTEROID_ENGINES.filter((id) => !r?.disabled.includes(id));
  return remaining.includes(ui.asteroidEngine) ? ui.asteroidEngine : remaining[0];
}

export function renderAsteroidScreen(state, ui, screen) {
  const r = asteroidReport(state);
  const id = r?.stage === 'cooling' ? selected(r, ui) : null;
  const tabs = ASTEROID_ENGINES.map((name, i) => {
    const done = r?.disabled.includes(name);
    return button(
      'view-' + name,
      `<small>0${i + 1}</small>${names[name]}<span>${done ? 'Arrêt' : 'Actif'}</span>`,
      'x57-station' + (done ? ' quiet' : ''),
      `aria-pressed="${id === name}" ${!r || done ? 'disabled' : ''}`,
    );
  }).join('');
  return screen(
    'Astéroïde X57',
    'DLC · Liaison du Normandy',
    `<div class="x57-layout" data-asteroid-stage="${r?.stage ?? 'distress'}">
      <aside>${map(r, id)}<div class="x57-tabs" role="group" aria-label="Propulseurs">${tabs}</div></aside>
      <div class="x57-console">${panel(state, r, id, ui.asteroidProposal)}</div>
    </div>`,
    `<span class="small">${r ? `${r.disabled.length} / 3 propulseurs à l’arrêt` : 'Intervention facultative'}</span>${button('back', 'Carte de la galaxie')}`,
    'x57-screen',
  );
}

export function handleAsteroid(state, ui, action, { openScreen, renderScreen, autosave, addLog, toast }) {
  if (!asteroidAvailable(state) || typeof action !== 'string') return;
  const before = asteroidReport(state);
  const focus = (id) => globalThis.document?.querySelector(`[data-do="asteroid"][data-id="${id}"]`)?.focus();
  if (ui.screen === 'galaxy' && action === 'open') {
    ui.asteroidProposal = null;
    ui.asteroidEngine = null;
    openScreen('asteroid');
    const first = stages[before?.stage]?.[0];
    if (!before) focus('start');
    else if (first) focus('select-' + first);
    else if (before.stage === 'cooling') focus('view-' + selected(before, ui));
    else focus('back');
    return;
  }
  if (ui.screen !== 'asteroid') return;
  if (action === 'back') {
    ui.asteroidProposal = null;
    openScreen('galaxy');
    focus('open');
    return;
  }
  const current = selected(before, ui);
  const choices = stages[before?.stage] ?? [];
  const suffix = action.slice(action.indexOf('-') + 1);
  let target;
  if (
    action.startsWith('view-') &&
    before?.stage === 'cooling' &&
    ASTEROID_ENGINES.includes(suffix) &&
    !before.disabled.includes(suffix)
  ) {
    ui.asteroidEngine = suffix;
    target = 'turn-' + suffix + '-0';
  } else if (action.startsWith('select-') && choices.includes(suffix)) {
    ui.asteroidProposal = suffix;
    target = 'cancel';
  } else if (action === 'cancel' && choices.includes(ui.asteroidProposal)) {
    target = 'select-' + ui.asteroidProposal;
    ui.asteroidProposal = null;
  } else {
    const choice = action.startsWith('commit-') && suffix === ui.asteroidProposal && choices.includes(suffix);
    if (!choice && action !== 'start' && !action.startsWith('turn-' + current + '-')) return;
    if (!applyAsteroidAction(state, choice ? suffix : action)) return;
    ui.asteroidProposal = null;
    const after = asteroidReport(state);
    if (after.stage === 'complete') {
      addLog(
        state,
        'X57 · Intervention terminée',
        (after.hostages.dead ? 'Trois otages ont péri. ' : 'Les trois otages sont en sécurité. ') +
          outcomes[after.outcome][1],
      );
      target = 'back';
    } else if (after.stage === 'detention') {
      addLog(state, 'X57 · Poursuite', 'Balak a été intercepté. Les trois otages ont péri.');
      target = 'select-custody';
    } else if (after.stage === 'evacuation') {
      addLog(state, 'X57 · Terra Nova', 'La trajectoire de X57 ne menace plus la colonie. La navette attend un ordre.');
      target = 'select-rescue';
    } else if (after.disabled.length > (before?.disabled.length ?? 0)) {
      target = 'view-' + selected(after, ui);
    } else target = action === 'start' ? 'turn-west-0' : action;
    if (!autosave()) toast('Sauvegarde locale indisponible. Exportez votre progression depuis la pause.', true);
  }
  renderScreen();
  focus(target);
}
