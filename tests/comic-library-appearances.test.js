import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createComicLibraryPreferences,
  encodeComicLibraryPreferences,
  decodeComicLibraryPreferences,
  getComicLibraryIndex,
  getComicLibraryTarget,
  renderComicLibrary,
  updateComicLibraryPreferences,
} from '../src/comic-library.js';

const catalog = (id) =>
  JSON.parse(
    readFileSync(new URL('../docs/universe/catalogs/' + (id === 'CON' ? 'CONVICTION' : id) + '.json', import.meta.url)),
  );
const lib = catalog('LIB');
const record = (id) => lib.entries.find((entry) => entry.id === id);
const owners = {
  RED: [/quatre numéros/iu, 4, 'omnibus-1', 'redemption'],
  EVO: [/Evolution #1–4/u, 4, 'omnibus-1', 'evolution'],
  INV: [/Invasion #1–4/u, 4, 'omnibus-1', 'invasion'],
  HOM: [/Homeworlds #1–4/u, 4, 'omnibus-1', 'homeworlds'],
  INC: [/récit court/iu, 0, 'evolution', 'duo'],
  INQ: [/récit court/iu, 0, 'evolution', 'duo'],
  CON: [/récit court/iu, 0, 'invasion'],
  FOU: [/Foundation #1–13/u, 13, 'omnibus-2', 'foundation-1', 'foundation-2', 'foundation-3'],
  HWB: [/Free Comic Book Day 2013/u, 0, 'omnibus-2', 'fcbd'],
  BLA: [/Récit de Blasto/u, 0, 'omnibus-2', 'blasto'],
};

for (const [id, [scope, count, ...other]] of Object.entries(owners)) {
  test('LIB-QA-' + id + ' and LIB-DEDUP-' + id + ' · compare owner, unique units and editorial references', () => {
    const { volumes, report } = getComicLibraryIndex();
    const owner = catalog(id);
    const number = ['FOU', 'HWB', 'BLA'].includes(id) ? 2 : 1;
    const volume = volumes.find((entry) => entry.number === number);
    const work = volume.works.find((entry) => entry.id === id);
    const qa = record('LIB-QA-' + id);
    const story = record('LIB-STORY-' + id);
    const ownerRecord = owner.entries.find((entry) => entry.id === id + '-REF-SCOPE');
    const title = owner.title.replace(/^Mass Effect: /u, '');
    const range = count ? '#1–' + count : { HWB: 'récit FCBD 2013', BLA: 'récit autonome' }[id] || 'récit court';
    const expectedUnits = count ? Array.from({ length: count }, (_, i) => id + ':' + (i + 1)) : [id + ':single'];

    assert.equal(work.title, title);
    assert.equal(work.range.toLocaleLowerCase('fr'), range.toLocaleLowerCase('fr'));
    assert.match(owner.scope + ' ' + ownerRecord.description, scope);
    assert.equal(work.ownerRecord.id, ownerRecord.id);
    assert.equal(work.ownerRecord.nature, ownerRecord.nature);
    assert.equal(work.ownerRecord.description, ownerRecord.description);
    assert.deepEqual(
      work.ownerRecord.sources.map((source) => source.id),
      ownerRecord.sourceIds,
    );
    assert.equal(story.name, 'Volume ' + number + ' — ' + title);
    assert.equal(
      story.description,
      'Correspondance à contrôler : volume ' + number + ', ' + title + ', ' + range + '.',
    );
    assert.equal(story.nature, 'À vérifier');
    assert.equal(
      qa.description,
      'Comparer l’intitulé ' +
        title +
        ' et la portée ' +
        range +
        ' dans le volume ' +
        number +
        ' avec le catalogue propriétaire.',
    );
    assert.deepEqual(qa.dependencies, [story.id, 'LIB-DEDUP-' + id]);
    assert.deepEqual(
      work.units.map((unit) => unit.id),
      expectedUnits,
    );
    assert.ok(work.units.every((unit) => unit.page === null));

    const rows = report.rows.filter((row) => row.workId === id);
    assert.equal(rows.length, 1);
    const [{ key, title: reportedTitle, appearances }] = rows;
    assert.equal(key, 'story:' + id);
    assert.equal(reportedTitle, title);
    assert.deepEqual(
      appearances.map((entry) => entry.editionId),
      ['library-' + number, ...other],
    );
    const unique = new Set();
    for (const entry of appearances) {
      assert.equal(entry.startPage, null);
      assert.equal(entry.endPage, null);
      assert.equal(entry.linkId, 'appearance:' + entry.editionId + '/' + id);
      assert.ok(entry.sources.length > 0);
      for (const source of entry.sources) {
        const notice = catalog(source.id.split('-')[0]).sources.find((reference) => reference.id === source.id);
        assert.equal(source.title, notice.title);
        assert.equal(source.url, notice.url);
      }
      assert.deepEqual(getComicLibraryTarget(entry.linkId), getComicLibraryTarget(entry.target));
      assert.equal(getComicLibraryTarget(entry.linkId).mediaId, id);
      if (!entry.editionId.startsWith('foundation-')) assert.deepEqual(entry.unitIds, expectedUnits);
      for (const unit of entry.unitIds) {
        assert.ok(expectedUnits.includes(unit));
        assert.ok(!unique.has(entry.editionId + '/' + unit));
        unique.add(entry.editionId + '/' + unit);
      }
    }
  });
}

test('unconfirmed inclusions keep their original reservations and resolve to the same owner as the digital pair', () => {
  const { rows, appearanceCount, pendingCount, documentedCount } = getComicLibraryIndex().report;
  const all = rows.flatMap((row) => row.appearances);
  assert.equal(appearanceCount, 31);
  assert.equal(documentedCount, 15);
  assert.equal(pendingCount, 16);
  assert.equal(new Set(all.map((entry) => entry.linkId)).size, 31);
  assert.equal(all.flatMap((entry) => entry.unitIds).length, 101);
  assert.equal(new Set(all.flatMap((entry) => entry.unitIds)).size, 34);
  assert.deepEqual(
    all
      .filter((entry) => entry.check)
      .map((entry) => entry.linkId)
      .filter((id) => !id.startsWith('appearance:library-')),
    [
      'appearance:invasion/INV',
      'appearance:evolution/INC',
      'appearance:evolution/INQ',
      'appearance:invasion/CON',
      'appearance:foundation-2/FOU',
      'appearance:foundation-3/FOU',
    ],
  );
  for (const entry of all) {
    assert.equal(entry.nature, entry.check ? 'À vérifier' : 'Établi');
    if (entry.editionId.startsWith('library-')) assert.ok(entry.check);
    if (entry.editionId === 'duo') {
      assert.equal(entry.sources[0].id, entry.target + '-S-PAIR');
      assert.deepEqual(
        getComicLibraryTarget(entry.linkId),
        getComicLibraryTarget('appearance:evolution/' + entry.target),
      );
    }
    if (['INC', 'INQ', 'CON'].includes(entry.target) && ['invasion', 'evolution'].includes(entry.editionId)) {
      assert.match(entry.check, /Titre du récit court à confirmer/u);
      assert.equal(entry.sources[0].id, entry.target === 'CON' ? 'CON-S-INVBOOK' : 'INC-S-EVOBOOK');
    }
  }
  assert.equal(
    rows.some((row) => row.workId === 'DIS'),
    false,
  );
  assert.equal(
    rows.some((row) => row.workId === 'CUT'),
    false,
  );
});

test('Foundation volumes partition the same thirteen units and open the right first issue', () => {
  const { report } = getComicLibraryIndex();
  const { appearances } = report.rows.find((row) => row.workId === 'FOU');
  const [library, omnibus, ...groups] = appearances;
  assert.deepEqual(
    groups.map((group) => group.range),
    ['#1–4', '#5–8', '#9–13'],
  );
  assert.deepEqual(
    groups.flatMap((group) => group.unitIds),
    library.unitIds,
  );
  assert.deepEqual(
    groups.map((group) => group.unitIds.length),
    [4, 4, 5],
  );
  assert.deepEqual(omnibus.unitIds, library.unitIds);
  assert.deepEqual(
    groups.map((group) => group.sources.map((source) => source.id)),
    [['FOU-S-VOL1'], ['FOU-S-VOL2', 'FOU-S-SERIES'], ['FOU-S-VOL3', 'FOU-S-SERIES']],
  );
  assert.deepEqual(
    groups.map((group) => getComicLibraryTarget(group.linkId).periodId),
    ['fou-1', 'fou-5', 'fou-9'],
  );
  groups[0].unitIds.push('FOU:14');
  assert.notDeepEqual(report, getComicLibraryIndex().report);
});

test('editorial links share preferences, never migrate aliases to disk and reject false associations', () => {
  let prefs = createComicLibraryPreferences();
  const change = (command) => {
    const result = updateComicLibraryPreferences(prefs, command);
    assert.ok(result.ok);
    prefs = result.preferences;
  };
  change({ type: 'section', id: 'appearances', value: true });
  change({ type: 'bookmark', id: 'appearance:evolution/INC' });
  change({ type: 'consultation', id: 'appearance:duo/INC', value: 'consulted' });
  change({ type: 'visit', id: 'appearance:library-1/INC' });
  change({ type: 'visit', id: 'appearance:duo/INQ' });
  change({ type: 'visit', id: 'appearance:foundation-2/FOU' });
  assert.deepEqual(prefs.bookmarks, ['INC']);
  assert.deepEqual(prefs.consultation, {
    INC: 'consulted',
    INQ: 'in-progress',
    FOU: 'in-progress',
    'FOU:5': 'in-progress',
  });
  assert.equal(prefs.lastTarget, 'FOU:5');
  assert.deepEqual(decodeComicLibraryPreferences(encodeComicLibraryPreferences(prefs)), prefs);
  assert.match(renderComicLibrary({ preferences: prefs }), /data-library-section="appearances" open/u);
  for (const id of [
    'appearance:library-2/INC',
    'appearance:complete-comics/DIS',
    'appearance:duo/EVO',
    'appearance:foundation-2/FOU:9',
    'appearance:invasion/INQ',
    'appearance:evolution/CON',
    'appearance:__proto__',
  ]) {
    assert.equal(getComicLibraryTarget(id), null);
    assert.equal(updateComicLibraryPreferences(prefs, { type: 'visit', id }).ok, false);
  }
  const alias = 'appearance:evolution/INC';
  assert.equal(encodeComicLibraryPreferences({ ...prefs, lastTarget: alias }), null);
  assert.equal(encodeComicLibraryPreferences({ ...prefs, bookmarks: [alias] }), null);
});

test('the visible report keeps exactly 34 unit rows and separates the four bonus notices and their original provenance', () => {
  const html = renderComicLibrary();
  const { volumes, report } = getComicLibraryIndex();
  const units = volumes.flatMap((volume) => volume.works.flatMap((work) => work.units));
  assert.equal(units.length, 34);
  assert.deepEqual(
    [...html.matchAll(/data-comic-unit="([^"]+)"/gu)].map((match) => match[1]),
    units.map((unit) => unit.id),
  );
  assert.equal([...html.matchAll(/data-library-unit-editions=/gu)].length, 34);
  assert.equal([...html.matchAll(/data-library-owner=/gu)].length, 10);
  assert.equal([...html.matchAll(/data-library-appearance=/gu)].length, report.appearanceCount);
  assert.equal([...html.matchAll(/data-library-certainty="À vérifier"/gu)].length, report.pendingCount);
  assert.deepEqual(
    volumes.map((volume) => volume.bonuses.map((entry) => entry.id)),
    [['LIB-BONUS-VOL1BONUS'], ['LIB-BONUS-ANNOTATIONS', 'LIB-BONUS-COVERS', 'LIB-BONUS-SKETCHES']],
  );
  for (const bonus of volumes.flatMap((volume) => volume.bonuses)) {
    const source = record(bonus.id);
    assert.equal(bonus.nature, source.nature);
    assert.deepEqual(
      bonus.sources.map((entry) => entry.id),
      source.sourceIds,
    );
    assert.equal(bonus.page, null);
  }
});
