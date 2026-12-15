import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLibraryClaims } from '../scripts/library-integrity.mjs';
import { buildUniverseRuntime } from '../scripts/build-universe-runtime.mjs';
import { getEntryContinuity } from '../src/continuity-data.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const catalog = 'docs/universe/catalogs/LIB.json';
const library = await read(catalog);
const established = library.entries.filter((e) => e.nature === 'Établi');
const unconfirmed = library.entries.filter((e) => e.nature === 'À vérifier');
const noticeError = /Notice éditoriale vérifiée requise/;
const single = (entry) => ({ ...library, entries: [entry] });

test('Library Edition · cinq annonces et notices historiques conservent leur portée documentaire', () => {
  const before = structuredClone(library);
  assert.deepEqual(established.map((e) => e.id).sort(), [
    'LIB-BONUS-ANNOTATIONS',
    'LIB-EDITION-COMPLETE',
    'LIB-EDITION-OMNI1',
    'LIB-EDITION-OMNI2',
    'LIB-REF-VOL2',
  ]);
  checkLibraryClaims(library);
  checkLibraryClaims({ ...library, sources: [...library.sources].reverse() });
  assert.deepEqual(library, before);
  for (const entry of established) {
    const result = getEntryContinuity('LIB', entry);
    assert.equal(result.fact, true);
    assert.equal(result.playable, false);
    assert.deepEqual(result.availability, []);
  }
});

test('Library Edition · ni le statut de production ni une notice tierce ne certifient les treize repères', () => {
  assert.equal(unconfirmed.length, 13);
  for (const entry of unconfirmed) {
    assert.equal(entry.status, 'Validé');
    assert.equal(getEntryContinuity('LIB', entry).fact, false);
    for (const patch of [{ nature: 'Établi' }, { nature: undefined, canonLevel: 'Confirmé' }]) {
      const claim = { ...entry, ...patch };
      assert.equal(getEntryContinuity('LIB', claim).fact, true);
      assert.throws(() => checkLibraryClaims(single(claim)), noticeError, entry.id);
    }
    const forged = { ...entry, nature: 'Établi', sourceIds: ['LIB-S-CAT2015'], primaryProof: true };
    assert.throws(() => checkLibraryClaims({ ...single(forged), notices: [forged] }), noticeError);
    assert.throws(() => checkLibraryClaims(single({ ...entry, canonLevel: 'Confirmé' })), noticeError);
  }
});

test('Library Edition · aucune annonce ne vaut preuve de pagination, de date ou de costume dans le relié', () => {
  for (const entry of established) {
    for (const patch of [
      { id: 'LIB-STORY-RED' },
      { name: 'Galerie inédite' },
      { conditions: 'Disponible depuis le 30 juin.' },
      { description: entry.description + ' Le costume figure à la page 103.' },
      { reference: 'Volume 2, p. 103' },
      { canonLevel: 'Adaptation' },
      { sourceIds: [] },
      { sourceIds: entry.sourceIds[0] },
      { sourceIds: ['LIB-S-RETAIL'] },
      { sourceIds: [...entry.sourceIds, 'LIB-S-RETAIL'] },
      { sourceId: 'LIB-S-WIKI' },
      { sourceUrl: 'https://example.invalid/edition' },
    ])
      assert.throws(() => checkLibraryClaims(single({ ...entry, ...patch })), noticeError, entry.id);
    const src = library.sources.find((s) => s.id === entry.sourceIds[0]);
    for (const key of ['id', 'url', 'title', 'scope', 'kind', 'note']) {
      assert.throws(
        () => checkLibraryClaims({ ...single(entry), sources: [{ ...src, [key]: 'Autre édition' }] }),
        noticeError,
      );
    }
    for (const patch of [{ id: 'RED' }, { title: 'Autre édition' }, { sources: [] }, { sources: [src, src] }])
      assert.throws(() => checkLibraryClaims({ ...single(entry), ...patch }), noticeError);
  }
});

test('Le constructeur des 28 catalogues refuse une annonce de l’Omnibus utilisée comme preuve du relié', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'relay-editions-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const manifestPath = 'docs/universe/manifest.json';
  const manifest = await read(manifestPath);
  const files = [manifestPath, 'docs/content-catalog.json', ...manifest.workbooks.map((w) => w.catalogPath)];
  await Promise.all(
    files.map(async (path) => {
      await mkdir(dirname(join(temp, path)), { recursive: true });
      await copyFile(join(root, path), join(temp, path));
    }),
  );
  const original = await buildUniverseRuntime(temp);
  assert.equal(original.summary.catalogCount, 28);
  const candidate = structuredClone(library);
  const target = candidate.entries.find((entry) => entry.id === 'LIB-STORY-FOU');
  Object.assign(target, { nature: 'Établi', sourceIds: ['LIB-S-OMNI2'] });
  await writeFile(join(temp, catalog), JSON.stringify(candidate));
  await assert.rejects(buildUniverseRuntime(temp), /Notice éditoriale vérifiée requise pour LIB-STORY-FOU/);
  await copyFile(join(root, catalog), join(temp, catalog));
  assert.equal((await buildUniverseRuntime(temp)).source, original.source);
});
