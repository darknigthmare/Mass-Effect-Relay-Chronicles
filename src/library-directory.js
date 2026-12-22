import { renderLibraryMarker } from './comic-library-markers.js';
import { buildLibraryDirectory, SHELVES } from './library-directory-data.js';
import { productionSourceURL } from './continuation-catalogue.js';

const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
function citation(source) {
  const href = productionSourceURL(source?.url);
  return href
    ? `<a data-ld-source="${esc(source.id)}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a>`
    : '';
}
const dateLabel = (iso) => (iso ? iso.split('-').reverse().join('/') : 'Date non établie');
function reading(item) {
  const { owner } = item;
  return `<article class="ld-card" data-ld-record="${esc(item.id)}">
    <div class="ld-header"><span class="ld-book" aria-hidden="true">${owner.volume}<b>${esc(item.id)}</b></span>
    <div><div class="eyebrow">Volume ${owner.volume} · ${esc(owner.range)}</div>
    <h5>${esc(item.label)}</h5></div></div>
    <p class="ld-scope">${esc(owner.locator.nature)} · ${esc(owner.locator.description)}</p>
    <h6>Édition de référence</h6>
    <p>${esc(item.format)} · ${dateLabel(item.date)}</p>
    <p>${citation(item.source)}</p>
    <dl><dt>Tranche</dt><dd>Volume ${owner.volume} · ${esc(owner.binding)} · ${owner.isbn ? 'ISBN ' + esc(owner.isbn) : 'ISBN à relever'}</dd>
    <dt>Marque-page</dt><dd>${esc(item.id)} · ${esc(owner.range)} · suivi individuel dans le sommaire</dd>
    <dt>Création</dt><dd>${esc(item.credit ?? 'Attribution du récit à vérifier')}</dd>
    <dt>Couverture</dt><dd>${esc(item.cover ?? 'Crédit à relever')}</dd>
    ${item.id === 'RED' ? '<dt>Source de couverture</dt><dd><a rel="noopener noreferrer" target="_blank" href="https://www.darkhorse.com/comics/16-421/mass-effect-redemption-1/">Dark Horse · nº 1</a></dd>' : ''}
    <dt>Fabrication du volume relié</dt><dd>Crédits et pages à relever sur l’exemplaire</dd></dl>
    <h6>Bonus du volume ${owner.volume}</h6>
    ${owner.bonuses
      .map(
        (record) => `<div class="ld-bonus" data-ld-bonus="${esc(record.id)}">
       <b>${esc(record.name)}</b> · ${esc(record.nature)}
       <p>${esc(record.description)} ${record.sources.map(citation).join(' ')}</p>
    </div>`,
      )
      .join('')}
    <p class="small">Les annonces décrivent le recueil. Elles n’attribuent ni les annotations ni la couverture de chaque numéro à un même auteur.</p>
    <button class="secondary" data-do="library-owner" data-id="${esc(item.id)}">Rejoindre le récit dans le sommaire</button>
  </article>`;
}

function occurrence(row) {
  const special = row.id === 'EVO-SC-MONOLITH-REF';
  const periods = row.periods
    .map(
      (p) =>
        `<span data-ld-period="${esc(p.id)}">${esc(p.label)}${p.uncertainty ? ` · ${esc(p.uncertainty)}` : ''}</span>`,
    )
    .join(' · ');
  const status = row.documentaryOnly ? 'Fiction interne · hors campagne · ' + row.nature : row.nature;
  const text = special ? 'Note d’auteur · John Jackson Miller, à propos du premier numéro' : row.role;
  return `<article class="ld-card" data-ld-record="${esc(row.id)}">
    <div class="eyebrow">Volume ${row.volume} · ${esc(row.title)} · ${esc(status)}</div>
    <h5>${esc(row.name)}</h5>
    <p class="ld-scope">${esc(text)}</p>
    <p>${esc(row.description)}</p>
    ${renderLibraryMarker(row.id, esc)}
    ${row.context ? `<p class="small">${esc(row.context)}</p>` : ''}
    <p class="small">${periods || esc(row.periodNote)}${periods ? ' · ' + esc(row.reference) : ''}</p>
    <p>${row.sources.map(citation).join(' · ') || 'Proposition de Relay Chronicles · aucune source primaire liée'}</p>
    <button class="secondary" data-do="library-owner" data-id="${esc(row.ownerId)}">Voir le dossier · ${esc(row.title)}</button>
  </article>`;
}

const explain = {
  reading:
    'Les dates sont celles des éditions indiquées. Les publications sans date connue restent en fin de liste. Les récits et les retours en arrière gardent leur ordre dans chaque dossier.',
  people: 'Comparez les rôles et les périodes. Les tenues, savoirs et recrutements restent propres à chaque récit.',
  worlds: 'Les lieux communs regroupent des repères de récits différents. Une date inconnue demeure à vérifier.',
  enemies:
    'Les fiches décrivent des apparitions ou des profils proposés. Le relevé ne décompte aucune espèce supplémentaire.',
  powers: 'Les règles proposées appartiennent au projet. Les sources et les périodes restent indiquées séparément.',
  lore: 'Les références et les commentaires d’auteur sont attribués à leur notice. Leur degré de certitude ne dépend jamais du résultat d’un combat.',
  dialogues:
    'Intentions de dialogue pour l’adaptation. Les répliques proposées sont distinctes des annonces éditoriales et des propos de créateurs.',
};

function controls(view) {
  const { section, volume, order, nature, list, selected } = view;
  const options = (items, chosen) =>
    items
      .map(([id, label]) => `<option value="${esc(id)}" ${id === chosen ? 'selected' : ''}>${esc(label)}</option>`)
      .join('');
  return `<div class="ld-filters">
    <label>Volume<select id="ld-volume">${options(
      [
        ['all', 'Les deux'],
        ['1', 'Volume 1'],
        ['2', 'Volume 2'],
      ],
      volume,
    )}</select></label>
    <label>Index<select id="ld-section">${options(Object.entries(SHELVES), section)}</select></label>
    ${
      section === 'reading'
        ? `<label>Classement<select id="ld-order">${options(
            [
              ['volume', 'Ordre du sommaire'],
              ['publication', 'Date de publication'],
            ],
            order,
          )}</select></label>`
        : `<label>Nature<select id="ld-nature">${options(
            [
              ['all', 'Toutes'],
              ['Établi', 'Établi'],
              ['À vérifier', 'À vérifier'],
              ['Extrapolation', 'Proposition de jeu'],
            ],
            nature,
          )}</select></label>`
    }
    <button class="secondary" data-do="library-reset">Ordre initial</button>
    </div>
    <p class="small">${esc(explain[section])}</p>
    <div class="ld-selection" role="status">${section === 'reading' ? (order === 'publication' ? 'Par publication' : 'Par volume') : section === 'people' ? 'Par personnage' : 'Par entrée'} · ${list.length} ${list.length === 1 ? 'entrée' : 'entrées'} · ${esc(selected?.label || 'Aucun résultat')}</div>
    <div class="ld-panels">
      <nav aria-label="Entrées du répertoire">${list
        .map(
          (
            item,
          ) => `<button data-do="library-entry" data-id="${esc(item.id)}" aria-pressed="${item.id === selected?.id}">
        <strong>${esc(item.label)}</strong>
        <small>${section === 'reading' ? `Vol. ${item.owner.volume} · ${dateLabel(item.date)}` : `${item.entries.length} fiche${item.entries.length > 1 ? 's' : ''}`}</small>
      </button>`,
        )
        .join('')}</nav>
      <div class="ld-files" aria-label="Détails de la sélection">${!selected ? '' : section === 'reading' ? reading(selected) : selected.entries.map(occurrence).join('')}</div>
    </div>`;
}

export function renderLibraryDirectory(index) {
  return `<details class="ld" data-library-directory>
    <summary>Répertoire croisé <span>${index.workCount} récits · lieux, personnages et crédits</span></summary>
    <div data-ld-body>${controls(buildLibraryDirectory(index))}</div>
  </details>`;
}

// Scope the refresh to the directory. Neither personal reading preferences
// nor the parent Chronicle, party, inventory or progress are written here.
export function updateLibraryDirectory(index, target) {
  const root = target.closest('[data-library-directory]');
  if (!root) return false;
  const action = target.dataset.do;
  if (action === 'library-owner') {
    const parent = root.closest('[data-comic-library]');
    const destination = [...parent.querySelectorAll('[data-comic-work]')].find(
      (el) => el.dataset.comicWork === target.dataset.id,
    );
    const link = destination?.querySelector('[data-do="comic-library-open"]');
    if (!link) return false;
    link.focus({ preventScroll: true });
    destination.scrollIntoView({ block: 'center' });
    return true;
  }
  const value = (id) => root.querySelector('#ld-' + id)?.value;
  const view = buildLibraryDirectory(
    index,
    action === 'library-reset'
      ? {}
      : {
          volume: value('volume'),
          section: value('section'),
          order: value('order'),
          nature: value('nature'),
          item:
            action === 'library-entry' ? target.dataset.id : root.querySelector('[aria-pressed="true"]')?.dataset.id,
        },
  );
  root.querySelector('[data-ld-body]').innerHTML = controls(view);
  const focusId = action === 'library-reset' ? 'ld-volume' : target.id;
  const current = root.querySelector('[aria-pressed="true"]');
  const next = (focusId && root.querySelector('#' + focusId)) || current;
  next?.focus({ preventScroll: true });
  if (current) {
    const list = current.closest('nav');
    list.scrollTop = current.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 3;
  }
  if (action === 'library-entry' && root.querySelector('.ld-files').getBoundingClientRect().top > innerHeight * 0.64) {
    root.querySelector('.ld-panels').scrollIntoView({ block: 'start' });
  }
  return true;
}
