import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ARMAX_CANONICAL_ENTRIES as entries, ARMAX_CANONICAL_META as meta } from '../src/armax-canonical-data.js';
import {
  filterCanonicalEntries, canonicalSelection, stepCanonicalSelection, canonicalAssetUrl, canonicalDetailMarkup,
} from '../src/armax-canonical-archive.js';
import { canonicalRecords, canonicalAssetPath, buildCanonicalModule } from '../scripts/build-armax-canonical.mjs';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { armaxArchive } from '../src/armax-archive.js';

test('la collection reprend les 216 identités et les fichiers sélectionnés du catalogue courant', () => {
  const bytes = readFileSync(new URL('../' + meta.source, import.meta.url));
  const catalogue = JSON.parse(bytes.toString('utf8'));
  const expected = catalogue.entries.filter(entry => !entry.id.startsWith('nacre_'));
  assert.equal(entries.length, 216);
  assert.equal(new Set(entries.map(entry => entry.id)).size, 216);
  assert.equal(meta.sourceSha256, createHash('sha256').update(bytes).digest('hex'));
  assert.equal(meta.withImage + meta.withoutImage, 216);
  assert.equal(meta.withImage, entries.filter(entry => entry.images.length).length);
  assert.deepEqual(entries.map(entry => entry.id), expected.map(entry => entry.id));
  for (const entry of entries) {
    const source = expected.find(row => row.id === entry.id);
    assert.deepEqual(entry.images, [...new Set(source.assetFiles)].map(path => path.replace(/^public\//, '')));
    assert.equal(entry.variant, source.variant);
    assert.equal(entry.fidelityValidated, source.fidelity1to1Validated === true);
  }
  assert.equal(readFileSync(new URL('../src/armax-canonical-data.js', import.meta.url), 'utf8'),
    buildCanonicalModule(catalogue, meta.source, meta.sourceSha256));
});

test('la consultation conserve les 110 originaux et les dix combattants jouables de Nacre', () => {
  const originals = armaxArchive().flatMap(group => group.items);
  assert.equal(originals.length, 110);
  assert.equal(new Set(originals.map(entry => entry.id)).size, 110);
  assert.equal(ARMAX_FIGHTERS.length, 10);
  assert.ok(originals.every(entry => entry.id.startsWith('nacre_')));
  assert.ok(ARMAX_FIGHTERS.every(entry => entry.id.startsWith('nacre_')));
  assert.ok(entries.every(entry => !Object.hasOwn(entry, 'life') && !Object.hasOwn(entry, 'specialKind')));
});

test('la recherche accepte accents, apostrophes, ponctuation des armes et plusieurs termes', () => {
  const find = query => filterCanonicalEntries(entries, { query });
  assert.ok(find('general recolteur').some(entry => entry.name === 'Général récolteur'));
  assert.ok(find('M920 Cain').some(entry => entry.id === 'wpn_me2_m920_cain'));
  assert.ok(find('paw').some(entry => entry.id === 'wpn_mea_paw'));
  assert.ok(find('Thane loyauté').some(entry => entry.id === 'cst_me2_thane_loyalty'));
  assert.ok(find('Thane loyauté').every(entry => entry.name.includes('Thane') && entry.variant.includes('loyauté')));
  assert.equal(find('introuvable galactique 704982').length, 0);
});

test('opus, catégorie et disponibilité se combinent sans modifier les données ni confondre les variantes', () => {
  const before = JSON.stringify(entries);
  const me1 = filterCanonicalEntries(entries, { work: 'ME1' });
  assert.ok(me1.some(entry => entry.work === 'ME1 original'));
  assert.ok(me1.every(entry => entry.workKey === 'ME1'));
  const mea = filterCanonicalEntries(entries, { work: 'MEA' });
  assert.ok(mea.some(entry => entry.work === 'Andromeda'));
  assert.ok(mea.every(entry => entry.workKey === 'MEA'));
  for (const presence of ['present', 'missing']) {
    const matches = filterCanonicalEntries(entries, { work: 'ME2', category: 'costume', presence });
    assert.ok(matches.length);
    assert.ok(matches.every(entry => entry.workKey === 'ME2' && entry.category === 'costume'
      && Boolean(entry.images.length) === (presence === 'present')));
  }
  assert.equal(JSON.stringify(entries), before);
});

test('changer de filtre conserve une sélection compatible, et la navigation boucle sur les résultats seuls', () => {
  const matches = filterCanonicalEntries(entries, { category: 'arme' });
  const middle = matches[Math.floor(matches.length / 2)];
  assert.equal(canonicalSelection(matches, middle.id), middle);
  assert.equal(canonicalSelection(matches, 'absent'), matches[0]);
  assert.equal(stepCanonicalSelection(matches, matches[0].id, -1), matches.at(-1));
  assert.equal(stepCanonicalSelection(matches, matches.at(-1).id, 1), matches[0]);
  assert.equal(stepCanonicalSelection([middle], middle.id, 1), middle);
  assert.equal(canonicalSelection([], middle.id), null);
  assert.equal(stepCanonicalSelection([], middle.id, -1), null);
});

test('les vues debout et assise de l’Homme Trouble restent liées à leur même identité', () => {
  const man = entries.find(entry => entry.id === 'chr_me2_illusive_man');
  assert.equal(man.images.length, 2);
  assert.match(man.images[0], /standing/);
  assert.match(man.images[1], /seated/);
  assert.equal(entries.filter(entry => entry.id === man.id).length, 1);
});

test('les liens de visuel respectent la base de déploiement et rejettent les traversées ou URL externes', () => {
  assert.equal(canonicalAssetUrl('/relay/', 'assets/armax/lot32/a.png'), '/relay/assets/armax/lot32/a.png');
  assert.equal(canonicalAssetUrl('./', 'assets/armax/a b.png'), './assets/armax/a%20b.png');
  assert.equal(canonicalAssetUrl('/relay', 'assets/armax/a.png'), '/relay/assets/armax/a.png');
  for (const path of ['../a.png', 'assets/../a.png', 'assets//a.png', 'https://example.test/a.png', 'assets/a.png?x=1']) {
    assert.equal(canonicalAssetUrl('/', path), null);
  }
  assert.throws(() => canonicalAssetPath('docs/armax/a.png'));
  assert.throws(() => canonicalAssetPath('public/assets/../a.png'));
});

test('une fiche absente garde son état explicite et les métadonnées restent du texte', () => {
  const missing = entries.find(entry => !entry.images.length);
  assert.ok(missing);
  assert.match(canonicalDetailMarkup(missing), /Illustration à produire/);
  const candidate = entries.find(entry => entry.images.length && !entry.fidelityValidated);
  assert.match(canonicalDetailMarkup(candidate), /Image candidate/);
  const injected = canonicalDetailMarkup({
    ...candidate, name: '<img src=x onerror=alert(1)>', review: '<script>bad()</script>',
    sources: ['javascript:alert(1)', 'https://example.test/reference'],
  });
  assert.ok(!injected.includes('<img src=x') && !injected.includes('<script>') && !injected.includes('href="javascript:'));
  assert.ok(injected.includes('&lt;img') && injected.includes('https://example.test/reference'));
});

test('le générateur conserve les réserves explicites et élimine les sources non navigables', () => {
  const row = {
    id: 'chr_test', category: 'personnage', name: 'Test', work: 'ME1 original', variant: 'Tenue exacte',
    assetFiles: ['public/assets/test.png'], fidelity1to1Validated: false,
    archiveNote: 'Les chaussures restent à comparer.', referenceGap: 'Ancien journal technique.',
    sourceUrls: ['javascript:bad()', 'https://example.test/reference', 'invalide'],
    latestReferenceReview: { sourceUrls: ['https://example.test/reference', 'https://example.test/detail'] },
  };
  const [entry] = canonicalRecords({ entries: [row] });
  assert.equal(entry.review, row.archiveNote);
  assert.equal(entry.workKey, 'ME1');
  assert.deepEqual(entry.sources, ['https://example.test/reference', 'https://example.test/detail']);
  assert.throws(() => canonicalRecords({ entries: [row, row] }), /Duplicate/);
});
