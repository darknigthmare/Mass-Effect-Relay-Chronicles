import { getUniverseWork } from './universe-data.js';
import { productionSourceURL } from './continuation-catalogue.js';

// Only the two Library volumes supply story IDs. A publication can point to
// existing units, including an unconfirmed match, but cannot create a story.
const titleToCheck = 'Titre du récit court à confirmer';
const rangeToCheck = 'Numéros à confirmer';
const collections = [
  { id: 'redemption', label: 'Recueil Redemption', work: 'RED', sources: ['RED-S-BOOK'] },
  { id: 'evolution', label: 'Recueil Evolution', work: 'EVO', sources: ['EVO-S-BOOK'] },
  { id: 'evolution', label: 'Recueil Evolution', work: 'INC', sources: ['INC-S-EVOBOOK'], check: titleToCheck },
  { id: 'evolution', label: 'Recueil Evolution', work: 'INQ', sources: ['INC-S-EVOBOOK'], check: titleToCheck },
  { id: 'invasion', label: 'Recueil Invasion', work: 'INV', sources: ['INV-S-BOOK'], check: rangeToCheck },
  { id: 'invasion', label: 'Recueil Invasion', work: 'CON', sources: ['CON-S-INVBOOK'], check: titleToCheck },
  { id: 'homeworlds', label: 'Recueil Homeworlds', work: 'HOM', sources: ['HOM-S-BOOK'] },
  { id: 'duo', label: 'Duo numérique Incursion / Inquisition', work: 'INC', sources: ['INC-S-PAIR'] },
  { id: 'duo', label: 'Duo numérique Incursion / Inquisition', work: 'INQ', sources: ['INQ-S-PAIR'] },
  { id: 'foundation-1', label: 'Recueil Foundation 1', work: 'FOU', sources: ['FOU-S-VOL1'], issues: [1, 4] },
  {
    id: 'foundation-2',
    label: 'Recueil Foundation 2',
    work: 'FOU',
    sources: ['FOU-S-VOL2', 'FOU-S-SERIES'],
    issues: [5, 8],
    check: rangeToCheck,
  },
  {
    id: 'foundation-3',
    label: 'Recueil Foundation 3',
    work: 'FOU',
    sources: ['FOU-S-VOL3', 'FOU-S-SERIES'],
    issues: [9, 13],
    check: rangeToCheck,
  },
  { id: 'fcbd', label: 'Free Comic Book Day 2013', work: 'HWB', sources: ['HWB-S-OMNI2'] },
  { id: 'blasto', label: 'Parution autonome', work: 'BLA', sources: ['BLA-S-BOOK'] },
];

function sourceById(id) {
  const owner = getUniverseWork(id.split('-')[0]);
  const source = owner?.sources.find((entry) => entry.id === id);
  return source ? { id: source.id, title: source.title, url: productionSourceURL(source.url) } : null;
}

function indexStory(work, volume, relatedEditions) {
  const appearances = [];
  function add({ id, label, sources, check, issues }, units = work.units) {
    const selected = issues ? units.filter((unit) => unit.issue >= issues[0] && unit.issue <= issues[1]) : units;
    const notices = sources.map(sourceById).filter(Boolean);
    if (!selected.length || notices.length !== sources.length || !notices.length) return;
    appearances.push({
      editionId: id,
      label,
      sources: notices,
      check: check || '',
      nature: check ? 'À vérifier' : 'Établi',
      linkId: `appearance:${id}/${work.id}`,
      // Partial collections open the first included issue and preserve that
      // issue for resume. Full editions keep the owner's choice of period.
      target: issues ? selected[0].id : work.id,
      range: issues ? `#${issues[0]}–${issues[1]}` : work.range,
      unitIds: selected.map((unit) => unit.id),
      startPage: null,
      endPage: null,
    });
  }
  add({
    id: `library-${volume.number}`,
    label: `Library Edition ${volume.number}`,
    sources: work.locator.sources.map((source) => source.id),
    check: 'Sommaire à contrôler sur exemplaire',
  });
  for (const edition of relatedEditions) {
    const reference = edition.works.find((entry) => entry.id === work.id);
    if (!reference) continue;
    add(
      {
        id: edition.id,
        label: edition.publication.name.split(' :')[0],
        sources: edition.publication.sources.map((source) => source.id),
      },
      work.units.filter((unit) => reference.unitIds.includes(unit.id)),
    );
  }
  for (const edition of collections) if (edition.work === work.id) add(edition);
  return { key: `story:${work.id}`, workId: work.id, title: work.title, appearances };
}

export function comicLibraryReport(volumes, relatedEditions) {
  const rows = volumes.flatMap((volume) => volume.works.map((work) => indexStory(work, volume, relatedEditions)));
  const appearances = rows.flatMap((row) => row.appearances);
  const pendingCount = appearances.filter((appearance) => appearance.check).length;
  return {
    rows,
    appearanceCount: appearances.length,
    pendingCount,
    documentedCount: appearances.length - pendingCount,
  };
}

function noticeLink(source, esc) {
  const text = source.id === 'FOU-S-SERIES' ? 'Répartition' : 'Notice';
  return source.url
    ? `<a data-library-source="${esc(source.id)}" href="${esc(source.url)}" target="_blank"
    rel="noopener noreferrer" aria-label="${esc(text + ' · ' + source.title)}">${text}</a>`
    : esc(source.title);
}

function appearanceItem(appearance, title, esc) {
  const { editionId, label, nature, range, check, sources, linkId, target } = appearance;
  const opening = target.includes(':') ? ` · Ouvrir #${target.split(':')[1]}` : '';
  const text = `${label} · ${range}${opening}`;
  return `<li data-library-appearance="${esc(editionId)}" data-library-certainty="${esc(nature)}">
    <button class="secondary comic-library-link" data-do="comic-library-open" data-id="${esc(linkId)}"
      aria-label="${esc(title + ' · ' + text + ' · ' + nature)}">${esc(text)}</button>
    <small class="comic-library-sources"><strong>${esc(nature)}</strong>${check ? ' · ' + esc(check) : ''}
      · ${sources.map((source) => noticeLink(source, esc)).join(' · ')}</small>
  </li>`;
}

export function renderComicLibraryReport(report, section, esc) {
  const { rows, appearanceCount, documentedCount, pendingCount } = report;
  return `<details ${section} data-library-appearance-count="${appearanceCount}"
    data-library-documented-count="${documentedCount}" data-library-pending-count="${pendingCount}">
    <summary>Apparitions par récit · ${appearanceCount} renvois</summary>
    <p><strong>${documentedCount} renvois documentés · ${pendingCount} à vérifier</strong></p>
    <p class="small">Chaque récit compte une fois par édition repérée. Les renvois partagent le même dossier.
      Le détail des deux sommaires et les pages restent à contrôler sur les exemplaires.</p>
    <div class="comic-library-works">${rows
      .map(
        (row) => `<article class="comic-library-work"
      data-library-story="${esc(row.key)}"><h5>${esc(row.title)} · ${row.appearances.length} renvois</h5>
      <ul>${row.appearances.map((entry) => appearanceItem(entry, row.title, esc)).join('')}</ul>
    </article>`,
      )
      .join('')}</div>
    <p class="small">Discovery figure dans les éditions liées, hors du décompte de Library Edition.</p>
  </details>`;
}

export function renderUnitEditions(appearances, unitId, esc) {
  const editions = appearances.filter((entry) => entry.unitIds.includes(unitId));
  return `<small data-library-unit-editions="${esc(editions.map((entry) => entry.editionId).join(' '))}">
    ${editions.map((entry) => esc(entry.label) + (entry.check ? ' (à vérifier)' : '')).join(' · ')}</small>`;
}
