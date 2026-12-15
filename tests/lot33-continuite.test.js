import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkComicClaims, comicClaimWorks, matchesComicReview } from '../src/comic-integrity.js';
import { getEntryContinuity } from '../src/continuity-data.js';
import { buildUniverseRuntime } from '../scripts/build-universe-runtime.mjs';
import { universeJsonFilename } from '../scripts/universe-paths.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const booksDir = 'docs/universe/catalogs';
const cases = ['RED', 'EVO', 'INV', 'HOM', 'FOU', 'INC', 'INQ', 'CON', 'BLA', 'HWB', 'DIS'];
const cuts = ['Coupé attesté', 'Concept abandonné'];
const proofError = /Preuve primaire spécifique requise/;

test('Les onze catalogues de récits incluent les anthologies et la fiction interne', () => {
  assert.deepEqual(comicClaimWorks, cases);
  assert.equal(universeJsonFilename('CON'), 'CONVICTION.json');
  assert.ok(Object.isFrozen(comicClaimWorks));
});

for (const id of cases)
  test(id + '-CNT-NO-CUT · catalogue contrôlé et quatre tentatives sans preuve refusées', async () => {
    const book = await read(join(booksDir, universeJsonFilename(id)));
    const rule = book.entries.find((e) => e.id === id + '-CNT-NO-CUT');
    assert.equal(rule.nature, 'Extrapolation');
    assert.equal(rule.category, 'continuity');
    const before = JSON.stringify(book);
    checkComicClaims(id, book);
    assert.equal(JSON.stringify(book), before);
    const source = book.sources[0];
    for (const nature of cuts)
      for (const key of ['nature', 'canonLevel']) {
        const fake = {
          id: id + '-TEST-CLAIM',
          name: 'Plan de test',
          description: 'Une conclusion de plus.',
          nature: 'Établi',
          [key]: nature,
          sourceIds: [source.id],
          sourceUrl: source.url,
          reference: 'Volume 1, p. 99',
          primaryProof: true,
        };
        const forged = {
          ...book,
          kind: 'game',
          entries: [...book.entries, fake],
          reviews: [{ ...fake, primary: source }],
        };
        assert.throws(() => checkComicClaims(id, forged), proofError);
      }
  });

const source = {
  id: 'RED-S-TEST',
  title: 'Entretien fictif, édition de test',
  scope: 'Commentaire de la planche 12',
  kind: 'Témoignage de la dessinatrice',
  url: 'https://example.invalid/entretien',
};
function sample(nature) {
  const entry = {
    id: 'RED-TEST',
    nature,
    name: 'Essai',
    description: 'Une variante de planche.',
    sourceIds: [source.id],
    reference: 'Planche 12, case 3',
  };
  const book = { id: 'RED', title: 'Mass Effect: Redemption', entries: [entry], sources: [source] };
  const review = {
    workId: 'RED',
    workTitle: book.title,
    id: entry.id,
    nature,
    name: entry.name,
    description: entry.description,
    locator: entry.reference,
    primary: { ...source },
  };
  return { book, entry, review };
}

for (const nature of cuts)
  test(nature + ' · un visa fictif ne correspond qu’à sa fiche, sa publication et son passage', () => {
    const { book, entry, review } = sample(nature);
    assert.equal(matchesComicReview(book, entry, review), true);
    assert.throws(
      () => checkComicClaims('RED', { ...book, reviews: [review], entries: [{ ...entry, primaryProof: review }] }),
      proofError,
    );
    const continuity = getEntryContinuity('RED', entry);
    assert.equal(continuity.fact, false);
    assert.equal(continuity.playable, false);
    assert.deepEqual(continuity.availability, []);
    for (const patch of [
      { id: 'RED-OTHER' },
      { nature: cuts.find((n) => n !== nature) },
      { nature: 'Établi' },
      { name: 'Autre' },
      { description: 'Autre version.' },
      { reference: 'Planche 12, case 4' },
      { sourceIds: [] },
      { sourceIds: source.id },
      { sourceId: 'RED-S-COVER' },
      { sourceUrl: 'https://example.invalid/other' },
      { canonLevel: 'Établi' },
    ]) {
      assert.equal(matchesComicReview(book, { ...entry, ...patch }, review), false, JSON.stringify(patch));
    }
    for (const patch of [{ id: 'INV' }, { title: 'Autre édition' }, { sources: [] }, { sources: [source, source] }])
      assert.equal(matchesComicReview({ ...book, ...patch }, entry, review), false);
    for (const field of ['id', 'title', 'scope', 'kind', 'url']) {
      assert.equal(matchesComicReview({ ...book, sources: [{ ...source, [field]: 'Autre' }] }, entry, review), false);
      const empty = { ...source, [field]: ' ' };
      assert.equal(matchesComicReview({ ...book, sources: [empty] }, entry, { ...review, primary: empty }), false);
    }
    const http = { ...source, url: 'http://example.invalid/entretien' };
    assert.equal(matchesComicReview({ ...book, sources: [http] }, entry, { ...review, primary: http }), false);
    assert.equal(matchesComicReview(book, { ...entry, reference: ' ' }, { ...review, locator: ' ' }), false);
  });

test('Une affirmation explicite reste contrôlée sous un classement contradictoire ou détourné', async () => {
  const { book, entry } = sample('Établi');
  for (const patch of [
    { nature: 'Coupé attesté ' },
    { nature: 'concept abandonné' },
    { nature: null },
    { name: 'Scène coupée' },
    { description: 'Une SCÈNE—SUPPRIMÉE à rétablir' },
    { conditions: 'Voir le concept abandonné' },
    { notes: 'Deleted scene' },
    { reference: 'Cut content' },
  ]) {
    assert.throws(() => checkComicClaims('RED', { ...book, entries: [{ ...entry, ...patch }] }), proofError);
  }
  assert.throws(() => checkComicClaims('INV', book), /incohérent/);
  assert.throws(() => checkComicClaims('RED', { ...book, entries: [{ ...entry, id: 'INV-TEST' }] }), /étrangère/);
  const real = await read(join(booksDir, 'RED.json'));
  const rule = real.entries.find((e) => e.id === 'RED-CNT-NO-CUT');
  rule.description += ' Mais cette scène est confirmée.';
  assert.throws(() => checkComicClaims('RED', real), proofError);
  // A broken signal is not a removed scene.
  checkComicClaims('RED', {
    ...book,
    entries: [{ ...entry, description: 'Communication coupée, matériel abandonné.' }],
  });
});

test('Le constructeur du registre refuse le reclassement dans une copie isolée des 28 catalogues', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'relay-BD-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  await mkdir(join(temp, booksDir), { recursive: true });
  const manifestPath = 'docs/universe/manifest.json';
  const manifest = await read(manifestPath);
  const paths = [manifestPath, 'docs/content-catalog.json', ...manifest.workbooks.map((w) => w.catalogPath)];
  await Promise.all(paths.map((p) => copyFile(join(root, p), join(temp, p))));
  const original = await buildUniverseRuntime(temp);
  assert.equal(original.summary.catalogCount, 28);
  const name = join(booksDir, 'CONVICTION.json');
  const book = await read(name);
  const target = book.entries.find((e) => e.nature === 'À vérifier');
  target.canonLevel = 'Concept abandonné';
  await writeFile(join(temp, name), JSON.stringify(book));
  await assert.rejects(buildUniverseRuntime(temp), new RegExp('Preuve primaire spécifique requise pour ' + target.id));
  await copyFile(join(root, name), join(temp, name));
  assert.equal((await buildUniverseRuntime(temp)).source, original.source);
});
