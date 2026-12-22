import { getComicField, listComicFields } from './comic-field.js';

const aspect = 1.65;

function fieldLinks(field) {
  const links = new Map();
  for (const route of field.routes) {
    for (let index = 1; index < route.path.length; index++) {
      const from = route.path[index - 1], to = route.path[index];
      const key = [from, to].sort().join('/');
      const selected = field.route?.id === route.id || links.get(key)?.selected;
      links.set(key, { from, to, selected });
    }
  }
  return [...links.values()];
}

// Original office plan. Numbered buttons and their accessible names remain
// the sole controls and retain the common map projection.
function officePlan() {
  return `<svg class="comic-office-plan" aria-hidden="true" viewBox="0 0 1000 600" preserveAspectRatio="none">
    <path fill="#132f3b" stroke="#407689" stroke-width="7" d="M30 238V114H470V24H704V150H970V450H704V576H470V486H30V362"/>
    <path fill="none" stroke="#336278" stroke-width="7" d="M220 114V217H355V114M220 486V383H355V486M810 150V224H970M810 450V376H970M470 114V175H522M470 486V425H522M704 150V185H663M704 450V415H663"/>
    <g fill="#285368" stroke="#6090a1" stroke-width="3">
      <rect x="62" y="146" width="109" height="38"/><rect x="62" y="410" width="109" height="38"/>
      <rect x="381" y="195" width="97" height="210" rx="9"/><rect x="658" y="232" width="142" height="135" rx="14"/>
    </g>
    <path fill="#8fb8c5" d="M394 216h40v21h-40zM405 224l39-3 3 23-39 3zM684 247h47v12h-47z"/>
  </svg>`;
}

function fieldCompass(field, esc) {
  const location = id => {
    const index = field.nodes.findIndex(node => node.id === id);
    return `${index + 1} · ${esc(field.nodes[index].label)}`;
  };
  const watch = field.watch;
  const hazard = field.state?.watch?.interrupted ? 'Interception' : watch?.occupied ? 'Passage surveillé' : 'Ronde';
  return `<div class="field-compass" role="status" aria-label="Orientation">
    <span data-field-here>${field.route ? 'Vous' : 'Départ'} <b>${location(field.currentNodeId || field.routes[0].path[0])}</b></span>
    <span data-field-exit>Sortie <b>${location(field.routes[0].path.at(-1))}</b></span>
    ${watch?.station ? `<span data-field-alert>${hazard} <b>${location(watch.station)}</b></span>` : ''}
  </div>`;
}

function fieldMap(field, esc) {
  const nodes = new Map(field.nodes.map(node => [node.id, node]));
  const active = !field.state?.watch?.interrupted && (field.phase === 'field' || field.phase === 'summary');
  const station = field.watch?.station;
  const needsWait = field.watch?.commands.includes('wait') && field.watch.occupied;
  const path = field.route?.path || [];
  const position = field.state?.position ?? -1;
  const lines = fieldLinks(field).map(({ from, to, selected }) => {
    const start = nodes.get(from), end = nodes.get(to), dx = end.x - start.x, dy = (end.y - start.y) / aspect;
    const width = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
    return `<span aria-hidden="true" class="comic-field-line ${selected ? 'selected' : ''}"
      style="--x:${start.x}%;--y:${start.y}%;--length:${width}%;--angle:${angle}rad"></span>`;
  }).join('');
  const markers = field.nodes.map((node, index) => {
    const step = path.indexOf(node.id), current = step >= 0 && step === position, visited = step >= 0 && step < field.state.cleared;
    const reachable = active && step >= 0 && Math.abs(step - position) === 1 && step <= field.state.cleared;
    return `<button type="button" class="comic-field-marker ${visited ? 'visited' : ''}"
      style="--x:${node.x}%;--y:${node.y}%" data-comic-node="${esc(node.id)}" ${node.id === field.routes[0].path.at(-1) ? 'data-field-destination' : ''} ${node.id === station ? 'data-field-station' : ''} data-do="comic-field-move" data-id="${esc(node.id)}"
      aria-label="${esc(`Secteur ${index + 1} · ${node.label}`)}" ${current ? 'aria-current="location"' : ''}
      title="${esc(node.label)}" ${reachable ? '' : 'disabled'}
      ${reachable && !needsWait && step === position + 1 ? 'data-field-focus' : ''}>${index + 1}</button>`;
  }).join('');
  return `${fieldCompass(field, esc)}<div class="comic-field-map" role="group" aria-label="Carte des liaisons">${field.id === 'inq-bureau-des-constats' ? officePlan() : ''}${lines}${markers}</div>
    <ol class="comic-field-legend">${field.nodes.map(node => `<li ${node.id === station ? 'data-field-station' : ''}>${esc(node.label)}${node.id === station ? ' · ronde' : ''}</li>`).join('')}</ol>`;
}

const partnerLabels = {
  together: 'à vos côtés', posted: 'en observation', covering: 'vous guide', spent: 'signal utilisé',
  returning: 'rejoint l’alcôve', rejoined: 'de retour',
};
const sealLabels = {
  pending: 'à vérifier', secured: 'scellé', sheltered: 'à l’abri, à revérifier', confirmed: 'scellé confirmé',
};

function watchPanel(field, esc) {
  const { watch: view, state, route, team } = field;
  if (!view) return '';
  const { partner, interrupted, proof, supply } = state.watch;
  const number = id => field.nodes.findIndex(node => node.id === id) + 1;
  const covered = partner === 'covering';
  const anchored = proof?.fastened;
  const blocked = view.crossing && view.occupied && !covered;
  const risk = interrupted ? 'stopped' : blocked ? 'occupied' : 'clear';
  const status = [];
  if (proof) status.push(`PT-02 · porteuse · ${sealLabels[proof.seal]}${anchored ? ' · arrimé' : ''}`);
  if (supply) {
    const used = route.id === 'interface' ? 'veille locale coupée' : '0 / 1 · utilisé';
    status.push(`${view.supplyLabel} · ${supply === 'spent' ? used : supply === 'ready' ? 'prêt' : '1 / 1'}`);
  }
  status.push(`${team[1]} · ${partnerLabels[partner]}`);
  const orders = {
    survey: 'Relever le cycle · 1 tour',
    secure: 'Arrimer PT-02 · 1 tour',
    wait: 'Attendre · 1 tour',
    cover: 'Demander un signal · 1 usage',
    recover: proof ? 'Revérifier PT-02 et repartir' : 'Retrouver le repère de départ',
  };
  let title = '', hint = '';
  if (interrupted) {
    title = anchored ? 'Passage interrompu · contrôle sur place' : 'Passage interrompu · retour au dernier abri';
    hint = proof ? 'La porteuse conserve l’original. Vérifiez son scellé avant de reprendre le trajet.'
      : 'Votre binôme vous attend au repère précédent. Vos contrôles restent acquis.';
  } else if (view.active) {
    title = `Ronde au secteur ${number(view.station)} · passage ${number(view.gate)}`;
    if (covered) hint = 'Le signal ouvre le passage pour votre prochain déplacement. Un retour en arrière utilise aussi ce signal.';
    else if (!view.crossing) hint = state.position === route.path.indexOf(view.gate)
      ? 'Passage franchi. Terminez le contrôle local.'
      : 'Chaque déplacement ou contrôle fait avancer la ronde d’un tour.';
    else if (blocked) hint = `Passage occupé. Un départ immédiat impose ${anchored ? 'un contrôle sur place' : 'un repli'}. Attendez ${view.change} tour${view.change > 1 ? 's' : ''}.`;
    else hint = `Passage libre pendant ${view.change} tour${view.change > 1 ? 's' : ''}. Déplacez-vous sur la carte.`;
  }
  const preview = view.cycle.length ? `<span>Ronde · secteurs à partir de maintenant</span>
    <ol class="field-cycle" aria-label="Secteurs de la ronde">
      ${view.cycle.map((id, index) => `<li ${!index ? 'aria-current="step"' : ''} ${id === view.gate ? 'data-blocked' : ''}>${number(id)}${id === view.gate ? ' ×' : ''}</li>`).join('')}
    </ol>` : '';
  return `<section class="field-watch" data-field-risk="${risk}" aria-label="État du passage">
    <div class="field-facts">${status.map(text => `<span>${esc(text)}</span>`).join('')}</div>
    ${title ? `<strong role="status">${esc(title)}</strong><span>${esc(hint)}</span>` : ''}
    ${preview}
    ${view.commands.includes('secure') ? '<span>Un support arrimé permet de vérifier le scellé sur place en cas d’interruption.</span>' : ''}
    ${view.commands.length ? `<div class="field-orders">${view.commands.map(id =>
      `<button class="secondary" data-do="comic-field-guard" data-id="${id}"
        ${id === 'recover' || (blocked && id === 'wait') ? 'data-field-focus' : ''}>${esc(orders[id])}</button>`).join('')}</div>` : ''}
  </section>`;
}

function notebook(field, esc) {
  if (!field.notes?.length) return '';
  return `<section class="comic-field-notes" aria-label="Carnet de l’enquête"><h5>Carnet de l’enquête</h5>
    ${field.notes.map(item => `<p data-field-note="${esc(item.id)}"><strong>${esc(item.label)}</strong> ${esc(item.text)}</p>`).join('')}
  </section>`;
}

function fieldWork(node, esc) {
  if (!node.replies) return `<button class="primary" data-field-focus data-do="comic-field-work" data-id="${esc(node.id)}">${esc(node.action)}</button>`;
  return `<fieldset class="comic-field-replies"><legend>${esc(node.action)}</legend>
    ${node.replies.map((reply, i) => `<button type="button" class="secondary" ${i ? '' : 'data-field-focus'}
      data-do="comic-field-work" data-id="${esc(reply.id)}">${esc(reply.label)}</button>`).join('')}
  </fieldset>`;
}

function exchange(result, esc) {
  return result.exchange?.map(([speaker, line]) =>
    `<p data-field-speaker="${esc(speaker)}"><strong>${esc(speaker)}</strong> ${esc(line)}</p>`).join('') || '';
}

function fieldDetails(field, esc) {
  if (field.phase === 'plan') return `<div class="comic-methods">
    ${field.routes.map((route, index) => `<button class="secondary" ${index ? '' : 'data-field-focus'} data-do="comic-field-route" data-id="${esc(route.id)}">
      <strong>${esc(route.label)}</strong><small>${esc(route.detail)}</small>
      ${field.costs[route.id] ? `<span class="field-cost">${esc(field.costs[route.id])}</span>` : ''}</button>`).join('')}</div>`;
  if (field.phase === 'resolved') return `<div class="comic-summary" data-field-result><h5>${esc(field.result.title)}</h5>
    <p>${esc(field.result.text)}</p>
    ${field.result.exchange ? `<details><summary>Relire l’échange</summary>${exchange(field.result, esc)}</details>` : ''}
    <div class="button-row">
      ${field.result.nextBriefing ? `<button class="primary" data-do="comic-briefing-open" data-id="${esc(field.result.nextBriefing)}">Ouvrir le dossier du rapport</button>` : ''}
      <button class="secondary" data-do="comic-field-restart">Rejouer l’intervention</button>
    </div></div>`;
  const node = field.nodes.find(entry => entry.id === field.currentNodeId);
  const done = field.state.position < field.state.cleared;
  return `${watchPanel(field, esc)}<div class="comic-field-location" data-field-position="${esc(node.id)}">
    <h5>${esc(node.label)}</h5>${field.state.watch?.interrupted ? '' : `<p>${esc(node.detail)}</p>`}
    <p role="status">${field.state.cleared} / ${field.route.path.length} contrôles effectués</p>
    ${done ? '' : fieldWork(node, esc)}
    ${field.notes && field.state.extra ? '' : field.state.extra ? `<p data-field-extra>${esc(field.optional.text)}</p>`
      : !field.state.watch?.interrupted && field.optional.nodeId === node.id ? `<button class="secondary" data-do="comic-field-optional">${esc(field.optional.label)} · facultatif</button>` : ''}
  </div>
  ${field.phase === 'summary' ? `<div class="comic-summary">
    <details><summary data-field-focus>${field.result.exchange ? 'Lire l’échange et le bilan' : 'Lire le bilan'}</summary>${exchange(field.result, esc)}<h5>${esc(field.result.title)}</h5><p>${esc(field.result.text)}</p></details>
    <div class="button-row"><button class="primary" data-do="comic-field-finish" data-id="archive">Classer l’intervention</button>
    <button class="secondary" data-do="comic-field-finish" data-id="skip">${field.result.exchange ? 'Passer l’échange et classer' : 'Passer le bilan et classer'}</button></div>
  </div>` : ''}`;
}

export function renderComicFieldWorkspace(context, id, progress, { esc, journal }) {
  const field = id && getComicField(context, id, progress?.[id]);
  if (field) return `<article class="comic-briefing comic-field" data-comic-field="${esc(field.id)}" data-field-phase="${field.phase}" tabindex="-1">
    <div class="comic-header"><div><span class="comic-origin">Intervention · Adaptation</span><h4>${esc(field.title)}</h4><p>${esc(field.objective)}</p></div>
      <button class="secondary" data-do="comic-field-back" ${field.phase === 'resolved' ? 'data-field-focus' : ''}>Liste des interventions</button></div>
    <div data-field-team>Équipe de l’exercice · ${esc(field.team.join(' et '))}</div>
    ${field.route ? `<p data-field-route="${esc(field.route.id)}">${esc(field.route.label)}</p>` : ''}
    <div class="field-board"><div>${fieldMap(field, esc)}${notebook(field, esc)}</div><div>${fieldDetails(field, esc)}</div></div>
    ${journal(field.anchors, true, esc, 'Intervention originale pour Relay Chronicles. Son bilan reste dans cette chronique.')}
    <div class="button-row"><button class="secondary" data-do="chronicle-export">Exporter la chronique</button></div>
  </article>`;
  const fields = listComicFields(context);
  if (!fields.length) return '';
  return `<section class="comic-field-list" data-comic-field-list><h4>Interventions de terrain</h4>
    <ul class="comic-list">${fields.map(entry => `<li><button class="secondary" data-do="comic-field-open" data-id="${esc(entry.id)}">
      <strong>${esc(entry.title)}</strong><small>${esc(entry.objective)}</small>
      ${progress?.[entry.id] ? `<span>${progress[entry.id].closed ? 'Classée' : 'En cours'}</span>` : ''}
    </button></li>`).join('')}</ul></section>`;
}
