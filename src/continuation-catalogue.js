import { cutSearchTerms, cutSourceNote, cutVersion, renderCutArchive } from './cut-archive.js';
import { getUniverseRecord, UNIVERSE_WORKS, UNIVERSE_RECORDS, UNIVERSE_SUMMARY } from './universe-data.js';

const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
import {
  PRODUCTION_STATUSES as statuses,
  PRODUCTION_PRIORITIES as priorities,
  PRODUCTION_CATEGORIES as categories,
  countProduction,
  productionBreakdown,
  productionTracks,
  productionRate,
} from './production-progress.js';

const breakdown = productionBreakdown(UNIVERSE_RECORDS, UNIVERSE_WORKS);
const tracks = productionTracks(UNIVERSE_RECORDS);
const integer = new Intl.NumberFormat('fr-FR').format;
const defaultProductionFilters = () => ({
  workId: 'all',
  category: '',
  priority: '',
  status: '',
  query: '',
  page: 0,
  recordId: null,
});
export function productionShortcut(type, id) {
  const filters = defaultProductionFilters();
  if (type === 'production-priority' && priorities.includes(id)) return { ...filters, status: 'open', priority: id };
  if (type === 'production-category' && Object.hasOwn(categories, id)) return { ...filters, category: id };
  if (type === 'production-work' && UNIVERSE_WORKS.some((work) => work.id === id)) return { ...filters, workId: id };
  if (type === 'production-track') {
    const track = tracks.find((track) => track.id === id);
    if (track)
      return { ...filters, workId: track.workId, category: track.category, status: track.open ? 'open' : 'Validé' };
  }
  return filters;
}
const normalize = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export function productionSourceURL(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}
export function getProductionCatalogueView(filters = {}) {
  const workId = UNIVERSE_WORKS.some((work) => work.id === filters.workId) ? filters.workId : 'all';
  const status = statuses.includes(filters.status) || filters.status === 'open' ? filters.status : '';
  const category = Object.hasOwn(categories, filters.category) ? filters.category : '';
  const priority = priorities.includes(filters.priority) ? filters.priority : '';
  const query = typeof filters.query === 'string' ? filters.query.slice(0, 300) : '';
  const needle = normalize(query.trim());
  const scope = UNIVERSE_RECORDS.filter(
    (record) =>
      (workId === 'all' || record.catalogWorkId === workId) &&
      (!category || record.category === category) &&
      (!priority || record.priority === priority),
  );
  const records = scope.filter(
    (record) =>
      (status === 'open' ? record.status !== 'Validé' : !status || record.status === status) &&
      (!needle ||
        normalize(
          [
            record.id,
            record.name,
            record.description,
            record.category,
            categories[record.category],
            ...record.sourceIds,
            cutSearchTerms(record),
          ].join(' '),
        ).includes(needle)),
  );
  const pages = Math.max(1, Math.ceil(records.length / 12));
  const page = Math.min(pages - 1, Math.max(0, Number.isSafeInteger(filters.page) ? filters.page : 0));
  const visible = records.slice(page * 12, page * 12 + 12);
  const selected = visible.find((record) => record.id === filters.recordId) || visible[0] || null;
  return {
    workId,
    status,
    category,
    priority,
    query,
    page,
    pages,
    records,
    visible,
    selected,
    counts: breakdown.overall.statuses,
    scope: scope.length === UNIVERSE_RECORDS.length ? breakdown.overall : countProduction(scope),
    total: UNIVERSE_SUMMARY.recordCount,
    sourceCount: UNIVERSE_SUMMARY.sourceCount,
  };
}
const workOptions = (selected, all = true) =>
  `${all ? '<option value="all">Toutes les œuvres</option>' : ''}${UNIVERSE_WORKS.map((work) => `<option value="${esc(work.id)}" ${work.id === selected ? 'selected' : ''}>${esc(work.title)}</option>`).join('')}`;
function sourceCards(work, ids) {
  const sources = ids ? work.sources.filter((source) => ids.includes(source.id)) : work.sources;
  if (!sources.length)
    return '<p class="small" data-production-missing-source>Aucune référence liée à cette fiche.</p>';

  return sources
    .map((source) => {
      const url = productionSourceURL(source.url);
      const alert = work.id === 'CUT' ? cutSourceNote(source) : '';
      return `<article class="production-source" data-production-source-id="${esc(source.id)}">
      <h4>${esc(source.title || source.id)}</h4>
      <p class="small" data-production-source-reference>${esc(source.id)}</p>
      ${source.kind ? `<p class="small" data-production-source-kind>${esc(source.kind)}</p>` : ''}
      ${alert ? `<p data-cut-alert>${esc(alert)}</p>` : ''}
      <p class="small" data-production-source-scope>${alert ? 'Indication du registre · ' : ''}${esc(source.scope || 'Périmètre à vérifier dans la référence.')}</p>
      ${source.note ? `<p class="small" data-production-source-note>${esc(source.note)}</p>` : ''}
      ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Consulter la référence</a>` : '<span class="small">Lien de référence non disponible.</span>'}
    </article>`;
    })
    .join('');
}

function recordSources(work, record) {
  const cards = sourceCards(work, record.sourceIds);
  if (record.sourceIds.length || !work.sources.length) return cards;
  return `${cards}
    <details data-production-work-sources>
      <summary>Sources du catalogue</summary>
      ${sourceCards(work)}
    </details>`;
}

function documentationLimits(work) {
  if (!work.canonNote || work.canonNote === work.scope) return '';
  return `<details data-production-documentation-limits>
    <summary>Limites de la documentation</summary>
    <p>${esc(work.canonNote)}</p>
  </details>`;
}
function archiveScope(work) {
  return work.locked && work.reason ? `<p class="small" data-production-archive-scope>${esc(work.reason)}</p>` : '';
}
export function renderProductionResults(filters = {}) {
  const view = getProductionCatalogueView(filters),
    record = view.selected;
  const work = record && UNIVERSE_WORKS.find((work) => work.id === record.catalogWorkId);
  const archive = work && renderCutArchive(work, record, getUniverseRecord, productionSourceURL, esc);
  return `<div class="production-selection"><p role="status" data-production-count>${view.records.length} fiche${view.records.length === 1 ? '' : 's'} · page ${view.page + 1} / ${view.pages}</p>
  <span data-production-selection>${view.scope.total ? `Périmètre avant statut et recherche · ${integer(view.scope.validated)} / ${integer(view.scope.total)} validées · ${esc(productionRate(view.scope))}` : 'Périmètre sans fiche'}</span></div><div class="production-layout"><nav class="production-records" aria-label="Fiches de production">${view.visible.map((item) => `<button class="secondary ${item.id === record?.id ? 'active' : ''}" data-do="production-record" data-id="${esc(item.id)}" aria-pressed="${item.id === record?.id}"><strong>${esc(item.name)}</strong><span>${esc(item.priority)} · ${esc(item.id)} · ${esc(item.status)}</span></button>`).join('') || '<p>Aucune fiche ne correspond aux filtres.</p>'}<div class="button-row"><button class="secondary" data-do="production-page" data-id="${view.page - 1}" ${!view.page ? 'disabled' : ''}>Précédent</button><button class="secondary" data-do="production-page" data-id="${view.page + 1}" ${view.page + 1 >= view.pages ? 'disabled' : ''}>Suivant</button></div></nav>${record ? `<article class="production-detail" data-production-record="${esc(record.id)}"><span class="pill">Fiche de production · ${esc(record.status)}</span><h3>${esc(record.name)}</h3>${archive}<p data-production-description>${record.proposal ? 'Mention du registre · ' : ''}${esc(record.description)}</p>${archiveScope(work)}<dl><dt>Priorité</dt><dd data-production-record-priority>${esc(record.priority)}</dd><dt>Catégorie</dt><dd>${esc(categories[record.category])}</dd><dt>Catalogue</dt><dd>${esc(work.title)}</dd><dt>Œuvre de référence</dt><dd>${esc(record.mediaId)}</dd><dt>Nature</dt><dd data-production-record-nature>${esc(record.nature)}</dd><dt>Périmètre</dt><dd>${esc(work.scope || work.canonNote || 'Référence documentaire')}</dd><dt>Repère</dt><dd>${esc(record.reference)}</dd></dl><p class="small" data-production-documentary>Ce statut décrit le livrable suivi. Il ne rend pas cette fiche jouable et ne débloque aucun contenu dans votre campagne.</p>${record.conditions && !record.proposal ? `<p>${esc(record.conditions)}</p>` : ''}${record.notes ? `<details><summary>Historique et limites</summary><p>${esc(record.notes)}</p></details>` : ''}${documentationLimits(work)}<h4>Références de la fiche</h4>${recordSources(work, record)}</article>` : ''}</div>`;
}
function breakdownTable(type, title, rows) {
  return `<details class="production-breakdown" data-production-breakdown="${type}">
    <summary>${title} <span>${rows.length}</span></summary>
    <div><table aria-label="${title}">
      <thead><tr><th scope="col">Périmètre</th><th scope="col">Validées</th><th scope="col">Taux</th><th scope="col">P0 ouvertes</th></tr></thead>
      <tbody>${rows
        .map(
          (
            row,
          ) => `<tr><th scope="row"><button data-do="production-${type}" data-id="${esc(row.id)}">${esc(row.title)}</button></th>
        <td>${integer(row.validated)} / ${integer(row.total)}</td><td>${esc(productionRate(row))}</td><td>${integer(row.priorities.P0.open)}</td></tr>`,
        )
        .join('')}</tbody>
    </table></div>
  </details>`;
}

function overview(view) {
  const { overall, byCatalogue, byCategory } = breakdown;
  return `<div class="production-overview" data-production-progress>
    <div class="production-validation">
      <div><div class="eyebrow">Critères validés</div><strong>${esc(productionRate(overall))}</strong>
      <div>${integer(overall.validated)} sur ${integer(overall.total)} fiches</div></div>
      <div>
        <div class="production-counts">${statuses.map((status) => `<span><strong>${view.counts[status]}</strong>${status}</span>`).join('')}</div>
        <div class="production-rail" aria-hidden="true">${statuses.map((status) => `<i style="flex-grow:${view.counts[status]}"></i>`).join('')}</div>
      </div>
    </div>
    <div class="production-backlog">
      <div><b>${integer(overall.open)}</b> à terminer</div>
      ${priorities
        .map((id) => {
          const { open, total } = overall.priorities[id];
          return `<button data-do="production-priority" data-id="${id}" aria-label="Afficher les ${open} fiches ${id} ouvertes sur ${total}">
        <b>${id}</b> <span>${integer(open)} / ${integer(total)}</span> <span aria-hidden="true">↗</span></button>`;
        })
        .join('')}
    </div>
    <div class="production-tables">
      ${breakdownTable('work', 'Par catalogue', byCatalogue)}
      ${breakdownTable('category', 'Par catégorie', byCategory)}
    </div>
    <p class="small">Par catalogue et catégorie, du taux le plus élevé au plus bas. Ouvrez une ligne pour voir les critères restants ou les validations du domaine terminé.</p>
    <div class="production-tables">
      ${breakdownTable(
        'track',
        'En route vers 100 %',
        tracks.filter((t) => t.open),
      )}
      ${breakdownTable(
        'track',
        'À 100 %',
        tracks.filter((t) => !t.open),
      )}
    </div>
    <p class="small production-disclaimer">Une fiche décrite, une adaptation jouable et une représentation fidèle sont des livrables distincts.</p>
    <details class="production-method"><summary>Lecture des chiffres · ${view.sourceCount} références</summary>
      <p>Défini indique un travail décrit, Prototype une réalisation partielle, Intégré un raccord vérifié et Validé un critère contrôlé. Chaque fiche compte une fois dans son catalogue d’origine.</p>
      <p>Le taux comprend les archives, les hypothèses et les contrôles qualité. Les registres Simulation et Armax sont suivis séparément. Pour votre partie, consultez l’onglet Progression du journal.</p>
      <p>Les raccourcis ci-dessus remplacent tous les filtres. Le taux du périmètre tient compte du catalogue, de la catégorie et de la priorité.</p>
    </details>
  </div>`;
}

export function renderProductionCatalogue(filters = {}) {
  const view = getProductionCatalogueView(filters);
  return `<section data-production-catalogue>
    ${overview(view)}
    <div class="production-filters">
      <label class="field" for="production-work">Catalogue<select id="production-work" data-production-filter="workId">${workOptions(view.workId)}</select></label>
      <label class="field" for="production-category">Catégorie<select id="production-category" data-production-filter="category"><option value="">Toutes</option>${Object.entries(
        categories,
      )
        .map(([id, name]) => `<option value="${id}" ${id === view.category ? 'selected' : ''}>${esc(name)}</option>`)
        .join('')}</select></label>
      <label class="field" for="production-priority">Priorité<select id="production-priority" data-production-filter="priority"><option value="">Toutes</option>${priorities.map((id) => `<option ${id === view.priority ? 'selected' : ''}>${id}</option>`).join('')}</select></label>
      <label class="field" for="production-status">Statut<select id="production-status" data-production-filter="status"><option value="">Tous les statuts</option><option value="open" ${view.status === 'open' ? 'selected' : ''}>À terminer</option>${statuses.map((status) => `<option ${view.status === status ? 'selected' : ''}>${status}</option>`).join('')}</select></label>
      <label class="field" for="production-search">Rechercher<input id="production-search" type="search" maxlength="300" value="${esc(view.query)}" placeholder="Nom, identifiant ou référence"></label>
      <button class="secondary" data-do="production-reset">Réinitialiser</button>
    </div>
    <div id="production-results">${renderProductionResults(filters)}</div>
  </section>`;
}
export function renderProductionCredits(workId = 'ME1') {
  const work = UNIVERSE_WORKS.find((work) => work.id === workId) || UNIVERSE_WORKS[0];
  return `<section data-production-credits><p class="brief-copy">Conception et réalisation pour Darknigthmare. Univers, personnages et noms Mass Effect : Electronic Arts et BioWare. Adaptation de fan indépendante et non officielle.</p><div class="production-scope"><article><h3>Campagne ME1</h3><p>Cartes condensées, dialogues français réécrits et règles ATB adaptées. Le codex et les connaissances suivent les événements de cette campagne.</p></article><article><h3>Chroniques</h3><p>Lectures documentaires, préparations et exercices limités à leur œuvre et leur période. Les campagnes originales complètes ne sont pas reconstituées.</p></article><article><h3>Simulation</h3><p>Études et bancs indépendants. Leurs profils, règles et résultats expérimentaux ne sont pas des acquisitions ni des victoires de votre campagne.</p></article></div><p>Code : JavaScript, Three.js, Vite et Electron. Images et atlas : créations assistées par IA, validation artistique en cours. Son : synthèse originale Web Audio.</p><h3>Sources et périmètre des références</h3><p class="small">Une source indique ce qui a été documenté ; sa présence ne certifie ni la fidélité d’un modèle ni l’achèvement de sa mission.</p><label class="field" for="production-source-work">Œuvre<select id="production-source-work" data-production-filter="workId">${workOptions(work.id, false)}</select></label><p data-production-source-count>${work.sources.length} références · ${esc(work.title)}</p>${archiveScope(work)}${work.id === 'CUT' ? cutVersion() : ''}${documentationLimits(work)}<div class="production-sources">${sourceCards(work)}</div></section>`;
}
