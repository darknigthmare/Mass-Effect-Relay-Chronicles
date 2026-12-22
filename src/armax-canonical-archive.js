import { ARMAX_CANONICAL_ENTRIES, ARMAX_CANONICAL_META } from './armax-canonical-data.js';
import { esc } from './armax-guide.js';

export const CANONICAL_CATEGORIES = Object.freeze([
  ['personnage', 'Personnages et créatures'],
  ['costume', 'Tenues et armures'],
  ['stage', 'Lieux'],
  ['arme', 'Armes'],
  ['accessoire', 'Accessoires'],
  ['projectile', 'Projectiles'],
  ['effet', 'Effets visuels'],
]);
export const CANONICAL_WORKS = Object.freeze([
  ['ME1', 'Mass Effect'],
  ['ME2', 'Mass Effect 2'],
  ['ME3', 'Mass Effect 3'],
  ['MEA', 'Andromeda'],
  ['trilogy', 'Trilogie / guide EA'],
]);
const categoryLabel = id => CANONICAL_CATEGORIES.find(([key]) => key === id)?.[1] || id;
const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

export function canonicalSearchText(value) {
  return String(value || '').normalize('NFKD').replace(/\p{M}/gu, '')
    .toLowerCase().replace(/['’.\-–—]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function filterCanonicalEntries(entries, { query = '', category = '', work = '', presence = '' } = {}) {
  const terms = canonicalSearchText(query).split(/\s+/).filter(Boolean);
  return entries.filter(entry => {
    if (category && entry.category !== category) return false;
    if (work && entry.workKey !== work) return false;
    if (presence === 'present' && !entry.images.length) return false;
    if (presence === 'missing' && entry.images.length) return false;
    const text = canonicalSearchText([entry.name, entry.variant, entry.work, entry.dlc, entry.id].join(' '));
    return terms.every(term => text.includes(term));
  }).sort((a, b) => collator.compare(a.name, b.name) || collator.compare(a.work, b.work)
    || collator.compare(a.variant, b.variant) || collator.compare(a.id, b.id));
}

export function canonicalSelection(entries, selectedId) {
  return entries.find(entry => entry.id === selectedId) || entries[0] || null;
}

export function stepCanonicalSelection(entries, selectedId, direction) {
  if (!entries.length) return null;
  const index = Math.max(0, entries.findIndex(entry => entry.id === selectedId));
  return entries[(index + Math.sign(direction) + entries.length) % entries.length];
}

export function canonicalAssetUrl(baseUrl, image) {
  if (!/^assets\/.+\.(png|webp|jpe?g)$/i.test(image)
    || image.split('/').some(part => !part || part === '.' || part === '..')
    || /[\\\u0000-\u001f?#%]/.test(image)) return null;
  const base = baseUrl && !baseUrl.endsWith('/') ? baseUrl + '/' : baseUrl || '';
  return base + image.split('/').map(encodeURIComponent).join('/');
}

function options(rows, all) {
  return `<option value="">${esc(all)}</option>`
    + rows.map(([value, name]) => `<option value="${esc(value)}">${esc(name)}</option>`).join('');
}

function sourceMarkup(sources) {
  if (!sources.length) return '<p class="armax-canonical-muted">Référence visuelle à compléter.</p>';
  return `<details class="armax-canonical-disclosure">
    <summary>Sources consignées · ${sources.length}</summary>
    <ul>${sources.map((url, index) => {
      try {
        const source = new URL(url);
        if (!['https:', 'http:'].includes(source.protocol)) return '';
        return `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Référence ${index + 1} · ${esc(source.hostname.replace(/^www\./, ''))}<span class="armax-canonical-sr">, ouvre un nouvel onglet</span></a></li>`;
      } catch {
        return '';
      }
    }).join('')}</ul>
  </details>`;
}

export function canonicalDetailMarkup(entry) {
  if (!entry) return '';
  const present = entry.images.length > 0;
  const status = present ? (entry.fidelityValidated ? 'Comparaison validée' : 'Image candidate') : 'Illustration à produire';
  return `<div class="armax-canonical-title">
    <p class="armax-kicker">${esc(entry.work)}${entry.dlc ? ' · ' + esc(entry.dlc) : ''}</p>
    <h2 id="armax-canonical-name">${esc(entry.name)}</h2>
    <p class="armax-canonical-variant">${esc(entry.variant)}</p>
    <span class="armax-canonical-status" data-visual-status="${present ? 'present' : 'missing'}">${status}</span>
  </div>
  <p class="armax-canonical-scope">${present
    ? 'Collection « ' + esc(categoryLabel(entry.category)) + ' ». ' + (entry.fidelityValidated
      ? 'La validation concerne le visuel sélectionné.'
      : 'La fidélité au modèle ou au lieu d’origine reste à vérifier.')
    : 'Cette variante est identifiée dans la collection. Son illustration reste à produire et à comparer aux références.'}</p>
  ${entry.review ? `<details class="armax-canonical-disclosure" data-canonical-review>
    <summary>Réserves de fidélité</summary>
    <div>${entry.review.split(/\n+/).filter(Boolean).map(line => `<p>${esc(line)}</p>`).join('')}</div>
  </details>` : ''}
  ${sourceMarkup(entry.sources)}`;
}

export function mountArmaxCanonicalArchive(root, baseUrl, { initial = {}, onChange = () => {} } = {}) {
  const initialEntry = ARMAX_CANONICAL_ENTRIES.find(entry => entry.images.length
    && entry.imageLot === ARMAX_CANONICAL_META.revisionLot)
    || ARMAX_CANONICAL_ENTRIES.find(entry => entry.images.length);
  const state = {
    query: '', category: '', work: '', presence: '',
    selectedId: initialEntry?.id || '', imageIndex: 0, ...initial,
  };
  root.innerHTML = `<section class="armax-screen armax-canonical" role="dialog" aria-modal="true" aria-labelledby="armax-canonical-title">
    <header class="armax-header">
      <div><p class="armax-eyebrow">ARMAX · COLLECTION DE LA SAGA</p>
        <h1 id="armax-canonical-title">Archives canoniques</h1>
        <p>Personnages, équipements et lieux · illustrations candidates</p></div>
      <button class="secondary" data-armax="selection">Retour</button>
    </header>
    <div class="armax-canonical-body">
      <div class="armax-canonical-overview">
        <p><strong>${ARMAX_CANONICAL_META.total}</strong> fiches
          <span>${ARMAX_CANONICAL_META.withImage} avec visuel · ${ARMAX_CANONICAL_META.withoutImage} à illustrer</span></p>
        <p class="armax-canonical-muted">Consultation des variantes par opus, tenue et lieu.</p>
      </div>
      <div class="armax-canonical-filters" role="search" aria-label="Filtrer les archives">
        <label class="armax-canonical-search">Rechercher
          <input type="search" name="canonical-query" placeholder="Nom, tenue, lieu…" autocomplete="off" spellcheck="false">
        </label>
        <label>Catégorie<select name="canonical-category">${options(CANONICAL_CATEGORIES, 'Toutes les catégories')}</select></label>
        <label>Opus<select name="canonical-work">${options(CANONICAL_WORKS, 'Tous les opus')}</select></label>
        <label>Visuel<select name="canonical-presence">${options([['present', 'Avec image'], ['missing', 'À illustrer']], 'Tous les états')}</select></label>
      </div>
      <div class="armax-canonical-results">
        <p role="status" aria-live="polite" aria-atomic="true" data-canonical-count></p>
        <button class="secondary" data-canonical-action="reset">Effacer les filtres</button>
      </div>
      <div class="armax-canonical-picker">
        <label>Fiche<select name="canonical-item"></select></label>
        <nav aria-label="Parcourir les fiches filtrées">
          <button class="secondary" data-canonical-action="prev" aria-label="Fiche précédente">← Précédent</button>
          <button class="secondary" data-canonical-action="next" aria-label="Fiche suivante">Suivant →</button>
        </nav>
      </div>
      <p class="armax-canonical-empty" data-canonical-empty hidden>Aucune fiche ne correspond à ces filtres. Modifiez la recherche ou effacez les filtres.</p>
      <div class="armax-canonical-sheet" data-canonical-sheet>
        <div class="armax-canonical-art">
          <figure class="armax-canonical-visual" aria-label="Aperçu de l’illustration" aria-busy="false"></figure>
          <p class="armax-canonical-caption" data-canonical-caption aria-live="polite"></p>
          <label class="armax-canonical-image-picker" hidden>Image<select name="canonical-image"></select></label>
          <div class="armax-canonical-downloads" data-canonical-downloads hidden>
            <a class="secondary" data-canonical-download download>Télécharger en pleine résolution</a>
            <a data-canonical-open target="_blank" rel="noopener noreferrer">Ouvrir en taille réelle<span class="armax-canonical-sr">, ouvre un nouvel onglet</span></a>
          </div>
        </div>
        <article class="armax-canonical-details" aria-labelledby="armax-canonical-name" data-canonical-details></article>
      </div>
      <p class="armax-canonical-sr" role="status" aria-live="polite" aria-atomic="true" data-canonical-selection></p>
    </div>
  </section>`;
  const panel = root.querySelector('.armax-canonical');
  const fields = Object.fromEntries(['query', 'category', 'work', 'presence', 'item', 'image']
    .map(name => [name, panel.querySelector('[name="canonical-' + name + '"]')]));
  const figure = panel.querySelector('figure');
  const details = panel.querySelector('[data-canonical-details]');
  const sheet = panel.querySelector('[data-canonical-sheet]');
  const count = panel.querySelector('[data-canonical-count]');
  const caption = panel.querySelector('[data-canonical-caption]');
  const downloadGroup = panel.querySelector('[data-canonical-downloads]');
  const download = panel.querySelector('[data-canonical-download]');
  const open = panel.querySelector('[data-canonical-open]');
  const imagePicker = fields.image.parentElement;
  const scope = new AbortController();
  const doc = root.ownerDocument;
  let matches = [], currentImage = null, disposed = false;
  for (const key of ['query', 'category', 'work', 'presence']) {
    fields[key].value = state[key];
    state[key] = fields[key].value;
  }
  const remember = () => onChange({ ...state });
  const clearImage = () => {
    if (currentImage) currentImage.onload = currentImage.onerror = null;
    currentImage = null;
    figure.replaceChildren();
    figure.setAttribute('aria-busy', 'false');
    downloadGroup.hidden = true;
    download.removeAttribute('href');
    open.removeAttribute('href');
  };

  function showImage(entry) {
    clearImage();
    const imagePath = entry.images[state.imageIndex];
    const url = imagePath && canonicalAssetUrl(baseUrl, imagePath);
    if (!url) {
      const empty = doc.createElement('p');
      empty.className = 'armax-canonical-placeholder';
      empty.textContent = 'Illustration à produire';
      figure.append(empty);
      caption.textContent = 'Aucun visuel sélectionné pour cette variante.';
      return;
    }
    const img = doc.createElement('img');
    currentImage = img;
    img.alt = entry.name + ' — ' + entry.variant;
    img.decoding = 'async';
    const active = () => !disposed && currentImage === img && figure.contains(img);
    figure.setAttribute('aria-busy', 'true');
    caption.textContent = 'Chargement de l’illustration…';
    img.onload = () => {
      if (!active()) return;
      figure.setAttribute('aria-busy', 'false');
      caption.textContent = img.naturalWidth + ' × ' + img.naturalHeight + ' px · image ' + (state.imageIndex + 1)
        + ' / ' + entry.images.length;
      download.href = open.href = url;
      download.download = imagePath.split('/').at(-1);
      downloadGroup.hidden = false;
    };
    img.onerror = () => {
      if (!active()) return;
      figure.setAttribute('aria-busy', 'false');
      const message = doc.createElement('p');
      message.className = 'armax-canonical-placeholder';
      message.textContent = 'L’illustration n’a pas pu être chargée.';
      const retry = doc.createElement('button');
      retry.className = 'secondary';
      retry.textContent = 'Réessayer';
      retry.dataset.canonicalAction = 'retry';
      figure.replaceChildren(message, retry);
      caption.textContent = 'La fiche reste consultable.';
      downloadGroup.hidden = true;
    };
    figure.append(img);
    img.src = url;
  }

  function showEntry() {
    const entry = canonicalSelection(matches, state.selectedId);
    sheet.hidden = !entry;
    panel.querySelector('[data-canonical-empty]').hidden = !!entry;
    panel.querySelector('.armax-canonical-picker').hidden = !entry;
    if (!entry) {
      clearImage();
      details.replaceChildren();
      delete panel.dataset.canonicalId;
      delete panel.dataset.category;
      state.selectedId = '';
      panel.querySelector('[data-canonical-selection]').textContent = '';
      remember();
      return;
    }
    if (state.selectedId !== entry.id) state.imageIndex = 0;
    state.selectedId = entry.id;
    if (!Number.isInteger(state.imageIndex) || state.imageIndex < 0 || state.imageIndex >= entry.images.length) state.imageIndex = 0;
    fields.item.value = entry.id;
    panel.dataset.category = entry.category;
    panel.dataset.canonicalId = entry.id;
    details.innerHTML = canonicalDetailMarkup(entry);
    imagePicker.hidden = entry.images.length < 2;
    fields.image.replaceChildren(...entry.images.map((image, index) => {
      const option = doc.createElement('option');
      option.value = String(index);
      option.textContent = image.includes('-seated') ? 'Pose assise'
        : image.includes('-standing') ? 'Pose debout' : 'Image ' + (index + 1);
      return option;
    }));
    fields.image.value = String(state.imageIndex);
    panel.querySelector('[data-canonical-selection]').textContent = entry.name + ' · ' + entry.variant
      + ' · fiche ' + (matches.indexOf(entry) + 1) + ' sur ' + matches.length;
    for (const action of ['prev', 'next']) panel.querySelector('[data-canonical-action="' + action + '"]').disabled = matches.length < 2;
    showImage(entry);
    remember();
  }

  function applyFilters() {
    for (const key of ['query', 'category', 'work', 'presence']) state[key] = fields[key].value;
    matches = filterCanonicalEntries(ARMAX_CANONICAL_ENTRIES, state);
    const illustrated = matches.filter(entry => entry.images.length).length;
    count.textContent = matches.length + (matches.length === 1 ? ' fiche' : ' fiches')
      + ' · ' + illustrated + ' avec visuel · ' + (matches.length - illustrated) + ' à illustrer';
    fields.item.replaceChildren(...matches.map(entry => {
      const option = doc.createElement('option');
      option.value = entry.id;
      option.textContent = entry.name + ' · ' + entry.work + ' — ' + entry.variant
        + (entry.images.length ? '' : ' · à illustrer');
      return option;
    }));
    showEntry();
  }

  fields.query.addEventListener('input', applyFilters, { signal: scope.signal });
  for (const key of ['category', 'work', 'presence']) fields[key].addEventListener('change', applyFilters, { signal: scope.signal });
  fields.item.addEventListener('change', () => {
    state.selectedId = fields.item.value;
    state.imageIndex = 0;
    showEntry();
  }, { signal: scope.signal });
  fields.image.addEventListener('change', () => {
    state.imageIndex = Number(fields.image.value);
    showImage(canonicalSelection(matches, state.selectedId));
    remember();
  }, { signal: scope.signal });
  panel.addEventListener('click', event => {
    const action = event.target.closest('[data-canonical-action]')?.dataset.canonicalAction;
    if (action === 'reset') {
      for (const key of ['query', 'category', 'work', 'presence']) fields[key].value = '';
      applyFilters();
      fields.query.focus();
    } else if (action === 'prev' || action === 'next') {
      const next = stepCanonicalSelection(matches, state.selectedId, action === 'prev' ? -1 : 1);
      if (next) {
        state.selectedId = next.id;
        state.imageIndex = 0;
        showEntry();
      }
    } else if (action === 'retry') {
      const entry = canonicalSelection(matches, state.selectedId);
      if (entry) {
        showImage(entry);
        fields.item.focus();
      }
    }
  }, { signal: scope.signal });
  applyFilters();
  fields.query.focus();
  return () => {
    disposed = true;
    scope.abort();
    clearImage();
  };
}
