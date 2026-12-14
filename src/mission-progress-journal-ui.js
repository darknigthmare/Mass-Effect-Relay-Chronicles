import { getJournalProgress } from './mission-progress-journal.js';
import { missionTimeLabel } from './mission-progress-ui.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g,
  c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const ratio = value => `${value.done} / ${value.total}`;
const labels = { missions: 'Missions', assignments: 'Assignations', zones: 'Zones visitées',
  encounters: 'Rencontres de campagne', supplies: 'Ravitaillements' };

function meter(id, value) {
  return `<div class="jp-meter" data-progress-kind="${id}">
    <div><span>${labels[id]}</span><strong>${ratio(value)}</strong></div>
    <progress max="${value.total}" value="${value.done}" aria-label="${labels[id]}"></progress>
  </div>`;
}

function follow(action, id, label, tracked = false) {
  const text = tracked ? 'Arrêter le suivi' : action === 'track' ? 'Repérer' : 'Suivre';
  return `<button class="jp-link" data-do="${action}" data-id="${esc(id)}"
    aria-label="${text} · ${esc(label)}"${action === 'track' ? '' : ` aria-pressed="${!!tracked}"`}>${text}</button>`;
}

function objectiveLine(view) {
  if (!view) return '';
  const duration = missionTimeLabel(view.remaining);
  return `<article class="jp-task jp-objective">
    <div><h4>${esc(view.label)}${duration ? ' · ' + duration : ''}</h4>
    <p>${esc(view.detail)}${view.target ? ' · ' + esc(view.target) : ''}</p></div>
    ${view.action ? follow(view.action, view.id, view.target || view.label, view.tracked) : ''}
  </article>`;
}

function taskLine(task) {
  const inactive = task.status === 'unavailable';
  return `<li class="jp-task" data-progress-task="${esc(task.id)}" data-status="${task.status}">
    <div><h4>${esc(task.title)}${task.steps ? ' · ' + ratio(task.steps) : ''}</h4>
    <p>${task.tracked ? 'Suivi · ' : inactive ? 'Indisponible · ' : ''}${esc(task.detail)}</p></div>
    ${task.steps && !inactive ? follow('track-operation', task.id, task.title, task.tracked) : ''}
  </li>`;
}

function exploration(progress) {
  const here = progress.visited.find(zone => zone.current);
  const offers = progress.assignments.offers;
  return `<section aria-label="Exploration">
    <h3>Exploration</h3>
    ${['zones', 'encounters', 'supplies'].map(key => meter(key, progress[key])).join('')}
    <div class="jp-here"><h4>${esc(here.label)} · Zone actuelle</h4>
      ${here.target ? `<div class="jp-task"><span>${esc(here.supplyName)}</span>${follow('track', here.target, here.supplyName)}</div>`
        : here.received ? '<p>Ravitaillement récupéré.</p>' : ''}
      ${offers.length ? `<details><summary>Pistes sur place (${offers.length})</summary>
        <ul>${offers.map(o => `<li class="jp-task"><span>${esc(o.label)}</span>${follow(o.action, o.id, o.label)}</li>`).join('')}</ul>
      </details>` : ''}
    </div>
    <details><summary>Zones visitées (${progress.visited.length})</summary>
      <ul>${progress.visited.map(zone => `<li class="jp-stop" data-zone-progress="${zone.id}">
        <h4>${esc(zone.label)}${zone.completed ? ' · Mission terminée' : ''}</h4>
        ${zone.encounters ? `<span>Rencontres ${ratio(zone.encounters)} · </span>` : ''}
        ${zone.received === null ? '' : zone.received ? 'Ravitaillement récupéré' : 'Ravitaillement à récupérer'}
      </li>`).join('')}</ul>
    </details>
    <dl>
      <div><dt>Sujets abordés</dt><dd>${progress.topics}</dd></div>
      <div><dt>Échanges en exploration</dt><dd>${progress.banter}</dd></div>
      <div><dt><button class="jp-link" data-do="codex">Consulter le codex</button></dt><dd>${progress.codex} fiches</dd></div>
    </dl>
  </section>`;
}

function history(progress) {
  if (!progress.quests.done) return '';
  const names = (label, entries) => entries.length ? `<h4>${label}</h4>
    <ul>${entries.map(title => `<li>${esc(title)}</li>`).join('')}</ul>` : '';
  return `<details class="jp-history"><summary>Quêtes terminées (${progress.quests.done})</summary>
    ${names('Missions', progress.completedMissions)}
    ${names('Assignations', progress.assignments.completed)}
  </details>`;
}

export function renderJournalProgress(state) {
  const progress = getJournalProgress(state);
  if (!progress) return '<p role="status">Progression de campagne indisponible.</p>';
  const { quests, missions, assignments: side, playedSeconds } = progress;
  const minutes = Math.floor(playedSeconds / 60);
  return `<section class="jp" aria-label="Progression de la partie" data-journal-progress>
    <header data-progress-kind="quests">
      <b style="--jp-complete:${quests.percent}%">${quests.percent} %</b>
      <div><h3>Quêtes terminées <span>· ${ratio(quests)}</span></h3>
        <p>Chaque mission et chaque assignation compte une fois. L’exploration est suivie séparément.</p>
      </div>
      <div class="jp-duration">Temps de jeu <strong>${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}</strong></div>
    </header>
    <div class="jp-columns">
      <section aria-label="Quêtes">
        <h3>Campagne</h3>${meter('missions', missions)}
        ${objectiveLine(progress.objective)}
        ${meter('assignments', side)}
        <p>En cours&nbsp;${side.active} · À découvrir&nbsp;${side.unstarted} · Indisponibles&nbsp;${side.unavailable}</p>
        ${side.unavailable ? '<p class="jp-warning">Les assignations indisponibles restent dans le total. Certains choix peuvent empêcher de toutes les terminer.</p>' : ''}
        <p>Opérations terminées ${ratio(side.operations)} · Étapes franchies ${ratio(side.steps)}</p>
        ${side.tasks.length ? `<ul>${side.tasks.map(taskLine).join('')}</ul>` : side.done === side.total
          ? '<p>Toutes les assignations de cette partie sont terminées.</p>'
          : side.unstarted ? '<p>Les pistes se révèlent au fil des rencontres.</p>' : ''}
        ${history(progress)}
      </section>
      ${exploration(progress)}
    </div>
  </section>`;
}
