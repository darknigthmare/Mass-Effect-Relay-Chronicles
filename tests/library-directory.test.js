import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getComicLibraryIndex } from '../src/comic-library.js';
import { buildLibraryDirectory as build, SHELVES } from '../src/library-directory-data.js';
import { renderLibraryDirectory } from '../src/library-directory.js';
import { checkLibraryClaims } from '../scripts/library-integrity.mjs';
import { getUniverseRecord, UNIVERSE_RECORDS } from '../src/universe-data.js';
import { UNIVERSE_POWER_MAPPINGS, ACTOR_POWER_ASSIGNMENTS } from '../src/universe-powers.js';
import { createChronicle } from '../src/chronicles.js';

const index = getComicLibraryIndex();
const read = async (path) => JSON.parse(await readFile(new URL('../' + path, import.meta.url), 'utf8'));
const browse = (section, options = {}) => build(index, { section, ...options });
const items = (v) => v.list.map((x) => x.id);

test('LIB-BONUS-CREDITS et LIB-DOMAIN-CHOICES · les dates restent attachées à leur édition et les éditions non datées terminent la liste', async () => {
  const sources = await read('docs/lot29/qa/sources.json');
  const v = browse('reading', { order: 'publication' });
  assert.deepEqual(items(v), ['RED', 'EVO', 'INV', 'HOM', 'FOU', 'INC', 'INQ', 'HWB', 'CON', 'BLA']);
  assert.deepEqual(items(build(index)), ['RED', 'EVO', 'INV', 'HOM', 'INC', 'INQ', 'CON', 'FOU', 'HWB', 'BLA']);
  assert.deepEqual(items(browse('reading', { volume: '2' })), ['FOU', 'HWB', 'BLA']);
  for (const item of v.list) {
    const checked = sources.find((s) => s.url === item.source.url);
    assert.equal(checked?.code, 200, item.id);
    assert.match(checked.sha256, /^[a-f0-9]{64}$/);
    if (item.date) assert.match(item.date, /^20\d\d-\d\d-\d\d$/);
    else assert.ok(['CON', 'BLA'].includes(item.id));
    if (item.cover) assert.match(item.format, /Fascicule nº 1/);
    assert.ok(item.owner.bonuses.length);
    for (const record of item.owner.bonuses)
      assert.ok(record.nature && record.description && (record.sources.length || record.nature === 'Extrapolation'));
  }
  assert.match(v.list.find((x) => x.id === 'HWB').credit, /omnibus uniquement/);
  assert.equal(v.list.find((x) => x.id === 'CON').credit, null);
  const html = renderLibraryDirectory(index);
  for (const key of [
    'Tranche',
    'Marque-page',
    'Création',
    'Couverture',
    'Fabrication du volume relié',
    'Bonus du volume',
  ])
    assert.ok(html.includes(key), key);
});

test('LIB-DOMAIN-CHARACTERS et NPCS · les variantes de récit conservent leur rôle et leur propre contexte', () => {
  const people = browse('people').list;
  assert.deepEqual(
    people
      .filter((p) => p.label.includes('Jack'))
      .map((x) => x.label)
      .sort(),
    ['Jack / Sujet Zéro', 'Jack Harper'],
  );
  assert.equal(people.find((p) => p.id === 'RED-ACT-ARIA').entries.length, 3);
  const one = browse('people', { volume: '2', item: 'RED-ACT-MIRANDA' }).selected;
  assert.deepEqual(
    one.entries.map((x) => x.id),
    ['FOU-ACT-MIRANDA'],
  );
  for (const x of people.flatMap((p) => p.entries)) {
    const reference = getUniverseRecord(x.id);
    assert.equal(x.ownerId, reference.catalogWorkId);
    assert.equal(x.role, reference.category === 'characters' ? 'Personnage' : 'Interlocuteur');
    assert.ok(x.periods.length || x.periodNote);
    assert.equal(x.description, reference.description);
    assert.deepEqual(
      x.sources.map((s) => s.id),
      reference.sourceIds,
    );
  }
});

test('LIB-DOMAIN-WORLDS et ENEMIES · les références locales restent rattachées aux récits propriétaires', () => {
  const worlds = browse('worlds', { item: 'RED-WRL-OMEGA' }).selected.entries;
  assert.equal(worlds.length, 5);
  assert.ok(worlds.every((x) => x.periods.length || x.context));
  const before = UNIVERSE_RECORDS.filter((r) => r.category === 'enemies').length;
  const inBoth = browse('enemies', { item: 'RED-EN-SUNS' }).selected.entries;
  assert.deepEqual(inBoth.map((x) => x.ownerId).sort(), ['INC', 'RED']);
  assert.equal(UNIVERSE_RECORDS.filter((r) => r.category === 'enemies').length, before);
  assert.equal(createChronicle({ mediaId: 'LIB', periodId: 'library-1' }), null);
});

test('EVO-SC-MONOLITH-REF · notice au numéro, source du scénariste et degré de certitude contrôlés', async () => {
  const id = 'EVO-SC-MONOLITH-REF';
  const x = browse('lore', { item: id, nature: 'Établi' }).selected.entries[0];
  assert.equal(x.id, id);
  assert.equal(x.reference, 'Evolution #1');
  assert.match(x.description, /Arca Monolith/);
  assert.equal(x.sources[0].id, 'EVO-S-AUTHOR1');
  const proof = (await read('docs/lot29/qa/sources.json')).find((s) => s.id === x.sources[0].id);
  assert.equal(proof.checkedUrl, x.sources[0].url);
  assert.match(proof.observation, /Arca Monolith/);
  assert.ok(!items(browse('lore', { nature: 'À vérifier' })).includes(id));
});

test('LIB-SYS-CANON et LIB-DOMAIN-DIALOGUES · la provenance couvre chaque fiche sans importer les textes dans la campagne', () => {
  for (const section of Object.keys(SHELVES).slice(1)) {
    const all = browse(section).list.flatMap((x) => x.entries);
    const filtered = ['Établi', 'À vérifier', 'Extrapolation'].flatMap((nature) =>
      browse(section, { nature }).list.flatMap((x) => x.entries),
    );
    assert.deepEqual(filtered.map((x) => x.id).sort(), all.map((x) => x.id).sort());
    for (const x of all) {
      assert.ok(x.sources.length || x.nature === 'Extrapolation', x.id);
      if (section === 'dialogues') {
        assert.equal(x.nature, 'Extrapolation');
        assert.equal(x.role, 'Adaptation de dialogue');
      }
      assert.equal(x.nature, getUniverseRecord(x.id).nature);
    }
  }
  const local = browse('lore').list[0].entries[0];
  local.nature = 'Victoire locale';
  local.sources.length = 0;
  const other = browse('lore').list[0].entries[0];
  assert.equal(other.nature, getUniverseRecord(local.id).nature);
  assert.ok(other.sources.length);
});

test('LIB-DOMAIN-POWERS · filtrer un projet de règle ne crée aucun pouvoir, aucune attribution et aucun déblocage', () => {
  const snapshot = JSON.stringify([UNIVERSE_POWER_MAPPINGS, ACTOR_POWER_ASSIGNMENTS]);
  const powers = browse('powers', { nature: 'Extrapolation' });
  assert.equal(powers.list.length, 10);
  assert.equal(browse('powers', { nature: 'Établi' }).list.length, 0);
  assert.deepEqual(
    build(index, { section: '__proto__', volume: 1, order: 'constructor', item: '__proto__' }),
    build(index),
  );
  assert.equal(snapshot, JSON.stringify([UNIVERSE_POWER_MAPPINGS, ACTOR_POWER_ASSIGNMENTS]));
});

test('LIB-CNT-NO-CUT · un catalogue, une couverture et une auto-attestation ne suffisent jamais comme preuve primaire', async () => {
  const book = await read('docs/universe/catalogs/LIB.json');
  checkLibraryClaims(book);
  const bonus = book.entries.find((e) => e.id === 'LIB-BONUS-COVERS');
  for (const kind of ['Coupé attesté', 'Concept abandonné']) {
    for (const key of ['nature', 'canonLevel']) {
      const entry = {
        ...bonus,
        [key]: kind,
        sourceIds: [book.sources[0].id],
        primaryProof: true,
        reference: 'Couverture',
      };
      assert.throws(
        () => checkLibraryClaims({ ...book, entries: [...book.entries, entry] }),
        /Preuve primaire spécifique/,
      );
    }
  }
});
